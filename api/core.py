import contract as c
from photos import profile_image
from secrets import randbelow
from uuid import UUID, uuid4
from fastapi.responses import JSONResponse
from delivery import deliver
import os
from hashlib import sha256
from secrets import token_urlsafe
from typing import Annotated
import psycopg
from psycopg.rows import dict_row
from fastapi import FastAPI, Depends, HTTPException
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from pwdlib import PasswordHash
from pydantic import BaseModel, EmailStr, Field, ConfigDict

app = FastAPI(
    title="Nivo API",
    version="1.0.0",
    summary="Профили, дружба, публикации, истории и сообщества",
    description="""Выполните POST /register и POST /verify или войдите через POST /login.
Вставьте значение token в **Authorize** без префикса Bearer. Сессия действует семь дней.
При регистрации введите код из письма Nivo.
Конструктор фотографий и оформление выполняются в клиенте. Сервер получает итоговый снимок.
Даты передаются в ISO 8601. Параметры uid, pid, cid, sid, fid обозначают пользователя, запись, сообщество, историю и связь дружбы.""",
    swagger_ui_parameters={
        "displayRequestDuration": True,
        "filter": True,
        "docExpansion": "list",
    },
)
hasher = PasswordHash.recommended()


def connection():
    with psycopg.connect(os.environ["DATABASE_URL"], row_factory=dict_row) as db:
        yield db


DB = Annotated[psycopg.Connection, Depends(connection, scope="function")]
Auth = Annotated[HTTPAuthorizationCredentials, Depends(HTTPBearer())]


def digest(token):
    return sha256(token.encode()).hexdigest()


def current(auth: Auth, db: DB):
    row = db.execute(
        "SELECT owner_id FROM sessions JOIN accounts ON accounts.id=sessions.owner_id WHERE verified_at IS NOT NULL AND digest=%s AND expires>now()",
        (digest(auth.credentials),),
    ).fetchone()
    if not row:
        raise HTTPException(401, "Войдите снова")
    return row["owner_id"]


User = Annotated[int, Depends(current)]


class Credentials(BaseModel):
    email: EmailStr
    password: str = Field(
        min_length=8,
        max_length=128,
        json_schema_extra={"format": "password", "writeOnly": True},
    )


class Profile(BaseModel):
    avatar: str | None = Field(default=None, max_length=8000000)
    cover: str | None = Field(default=None, max_length=8000000)
    model_config = ConfigDict(str_strip_whitespace=True)
    name: str = Field(min_length=1, max_length=60)
    bio: str = Field(max_length=400)
    city: str = Field(default="", max_length=80)
    occupation: str = Field(default="", max_length=100)
    surname: str = Field(default="", max_length=60)
    interests: str = Field(default="", max_length=200)


def session(db, uid):
    token = token_urlsafe(32)
    db.execute(
        "INSERT INTO sessions(digest,owner_id) VALUES(%s,%s)", (digest(token), uid)
    )
    settings = db.execute(
        "SELECT public_profile,light_theme FROM accounts WHERE id=%s", (uid,)
    ).fetchone()
    return dict(token=token, id=uid, settings=settings)


def challenge(db, email, password_hash):
    key = uuid4()
    code = f"{randbelow(1000000):06d}"
    row = db.execute(
        """INSERT INTO email_challenges(email,challenge,password_hash,code_hash)
    VALUES(%s,%s,%s,%s) ON CONFLICT(email) DO UPDATE SET
    challenge=excluded.challenge,password_hash=excluded.password_hash,code_hash=excluded.code_hash,issued=now(),attempts=0
    WHERE email_challenges.issued <= now()-interval '60 seconds'
    RETURNING challenge""",
        (email, key, password_hash, hasher.hash(code)),
    ).fetchone()
    if not row:
        raise HTTPException(429, "Повторите запрос через минуту")
    deliver(email, code)
    return {"challenge": str(key)}


@app.post(
    "/register",
    status_code=202,
    **c.operation(
        "Вход",
        "Запросить код регистрации",
        c.Challenge,
        409,
        429,
        503,
        description="Письмо с кодом действует 10 минут. Повторный запрос через 60 секунд заменяет старый код.",
        public=True,
    ),
)
def register(data: Credentials, db: DB):
    if os.getenv("NIVO_MAIL_DISABLED") == "1":
        raise HTTPException(503, "Регистрация временно недоступна. Попробуйте позже.")
    email = data.email.lower()
    if db.execute("SELECT id FROM accounts WHERE email=%s", (email,)).fetchone():
        raise HTTPException(409, "Этот email уже зарегистрирован. Выберите вход.")
    return challenge(db, email, hasher.hash(data.password))


class Confirmation(BaseModel):
    challenge: UUID
    code: str = Field(pattern=r"^[0-9]{6}$")


@app.post(
    "/verify",
    **c.operation(
        "Вход",
        "Подтвердить адрес и открыть сессию",
        c.Session,
        400,
        409,
        description="Передайте challenge и шестизначный код из письма. Доступно пять попыток.",
        public=True,
    ),
)
def verify(data: Confirmation, db: DB):
    row = db.execute(
        """UPDATE email_challenges SET attempts=attempts+1
        WHERE challenge=%s AND issued>now()-interval '10 minutes' AND attempts<5
        RETURNING email,password_hash,code_hash""",
        (data.challenge,),
    ).fetchone()
    if not row:
        raise HTTPException(400, "Запросите новый код")
    if not hasher.verify(data.code, row["code_hash"]):
        # Keep the attempt count on a rejected confirmation.
        return JSONResponse(status_code=400, content={"detail": "Неверный код"})
    account = db.execute(
        """INSERT INTO accounts(email,password_hash,verified_at)
        VALUES(%s,%s,now()) ON CONFLICT(email) DO UPDATE SET verified_at=now()
        WHERE accounts.verified_at IS NULL AND accounts.password_hash=excluded.password_hash
        RETURNING id""",
        (row["email"], row["password_hash"]),
    ).fetchone()
    if not account:
        raise HTTPException(409, "Войдите заново")
    db.execute("DELETE FROM email_challenges WHERE challenge=%s", (data.challenge,))
    db.execute("DELETE FROM sessions WHERE owner_id=%s", (account["id"],))
    return session(db, account["id"])


@app.post(
    "/login",
    **c.operation(
        "Вход",
        "Войти по email и паролю",
        c.Session | c.Challenge,
        401,
        429,
        503,
        description="Для старого аккаунта без подтверждения возвращается challenge. Завершите вход через POST /verify.",
        public=True,
    ),
)
def login(data: Credentials, db: DB):
    record = db.execute(
        "SELECT id,password_hash,verified_at FROM accounts WHERE email=%s",
        (data.email.lower(),),
    ).fetchone()
    if not record or not hasher.verify(data.password, record["password_hash"]):
        raise HTTPException(401, "Проверьте email и пароль")
    if not record["verified_at"]:
        return challenge(db, data.email.lower(), record["password_hash"])
    return session(db, record["id"])


@app.post("/logout", **c.operation("Вход", "Завершить текущую сессию", type(None)))
def logout(db: DB, auth: Auth, user: User):
    db.execute(
        "DELETE FROM sessions WHERE digest=%s",
        (digest(auth.credentials),),
    )


def owner(uid: int, user: User):
    if user != uid:
        raise HTTPException(403, "Доступ только владельцу")
    return user


Owner = Annotated[int, Depends(owner)]


@app.get(
    "/profiles/{uid}",
    **c.operation(
        "Профиль",
        "Получить свой профиль",
        c.OwnProfile,
        403,
        description="Для чужой страницы используйте GET /people/{uid}.",
    ),
)
def profile(db: DB, user: Owner):
    return db.execute(
        "SELECT name,bio,city,occupation,interests,surname,avatar,cover FROM accounts WHERE id=%s",
        (user,),
    ).fetchone()


@app.put(
    "/profiles/{uid}",
    **c.operation(
        "Профиль",
        "Сохранить свой профиль",
        c.OwnProfile,
        403,
        description="Не передавайте avatar и cover для сохранения изображений. Передайте null для удаления. JPEG или PNG в Base64 без префикса.",
    ),
)
def update(data: Profile, db: DB, user: Owner):
    db.execute(
        """UPDATE accounts SET name=%s,bio=%s,city=%s,occupation=%s,interests=%s,surname=%s,
        avatar=CASE WHEN %s THEN %s ELSE avatar END,
        cover=CASE WHEN %s THEN %s ELSE cover END WHERE id=%s""",
        (
            data.name,
            data.bio,
            data.city,
            data.occupation,
            data.interests,
            data.surname,
            "avatar" in data.model_fields_set,
            profile_image(data.avatar, 192),
            "cover" in data.model_fields_set,
            profile_image(data.cover, 1280),
            user,
        ),
    )
    return profile(db, user)


class Settings(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    public_profile: bool | None = None
    light_theme: bool | None = None


@app.patch(
    "/settings",
    **c.operation(
        "Профиль",
        "Изменить тему или видимость профиля",
        c.Preferences,
        description="Пропущенные поля не изменяются. Открытая стена видна всем вошедшим, истории остаются доступны только друзьям.",
    ),
)
def preferences(data: Settings, db: DB, user: User):
    return db.execute(
        """UPDATE accounts SET public_profile=coalesce(%s,public_profile),
        light_theme=coalesce(%s,light_theme) WHERE id=%s RETURNING public_profile,light_theme""",
        (data.public_profile, data.light_theme, user),
    ).fetchone()
