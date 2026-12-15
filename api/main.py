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

app = FastAPI(title="SocialApp")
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
        "SELECT owner_id FROM sessions WHERE digest=%s AND expires>now()",
        (digest(auth.credentials),),
    ).fetchone()
    if not row:
        raise HTTPException(401, "Войдите снова")
    return row["owner_id"]


User = Annotated[int, Depends(current)]


class Credentials(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)


class Profile(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)
    name: str = Field(min_length=1, max_length=60)
    bio: str = Field(max_length=400)


def session(db, uid):
    token = token_urlsafe(32)
    db.execute(
        "INSERT INTO sessions(digest,owner_id) VALUES(%s,%s)", (digest(token), uid)
    )
    return dict(token=token, id=uid)


@app.post("/register", status_code=201)
def register(data: Credentials, db: DB):
    record = db.execute(
        "INSERT INTO accounts(email,password_hash) VALUES(%s,%s) ON CONFLICT DO NOTHING RETURNING id",
        (data.email.lower(), hasher.hash(data.password)),
    ).fetchone()
    if not record:
        raise HTTPException(409, "Этот email уже зарегистрирован")
    return session(db, record["id"])


@app.post("/login")
def login(data: Credentials, db: DB):
    record = db.execute(
        "SELECT id,password_hash FROM accounts WHERE email=%s", (data.email.lower(),)
    ).fetchone()
    if not record or not hasher.verify(data.password, record["password_hash"]):
        raise HTTPException(401, "Проверьте email и пароль")
    return session(db, record["id"])


@app.post("/logout")
def logout(db: DB, auth: Auth, user: User):
    db.execute("DELETE FROM sessions WHERE digest=%s", (digest(auth.credentials),))


def owner(uid: int, user: User):
    if user != uid:
        raise HTTPException(403, "Доступ только владельцу")
    return user


Owner = Annotated[int, Depends(owner)]


@app.get("/profiles/{uid}")
def profile(db: DB, user: Owner):
    return db.execute("SELECT name,bio FROM accounts WHERE id=%s", (user,)).fetchone()


@app.put("/profiles/{uid}")
def update(data: Profile, db: DB, user: Owner):
    db.execute(
        "UPDATE accounts SET name=%s,bio=%s WHERE id=%s", (data.name, data.bio, user)
    )
    return data
