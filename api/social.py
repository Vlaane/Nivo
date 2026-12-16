import base64
from io import BytesIO
from uuid import UUID
from PIL import Image, ImageOps
from fastapi import HTTPException, APIRouter
from pydantic import BaseModel, Field, EmailStr, ConfigDict
from core import DB, User
from hashlib import sha256

router = APIRouter()


class Invite(BaseModel):
    email: EmailStr


@router.post("/friends")
def invite(data: Invite, user: User, db: DB):
    row = db.execute(
        """INSERT INTO friends(sender,recipient)
 SELECT %s,id FROM accounts WHERE email=%s AND id<>%s
 ON CONFLICT DO NOTHING RETURNING id""",
        (user, data.email.lower(), user),
    ).fetchone()
    if not row:
        raise HTTPException(409, "Проверьте адрес и список заявок")
    return row


@router.get("/friends")
def friends(user: User, db: DB):
    return db.execute(
        """SELECT f.id,a.name,f.accepted,f.recipient=%s AS incoming
 FROM friends f JOIN accounts a ON a.id=CASE WHEN f.sender=%s THEN f.recipient ELSE f.sender END
 WHERE %s IN(f.sender,f.recipient) ORDER BY f.id DESC""",
        (user, user, user),
    ).fetchall()


@router.put("/friends/{fid}")
def accept(fid: int, user: User, db: DB):
    if not db.execute(
        "UPDATE friends SET accepted=true WHERE id=%s AND recipient=%s", (fid, user)
    ).rowcount:
        raise HTTPException(403, "Нужна входящая заявка")


@router.delete("/friends/{fid}", status_code=204)
def dismiss_request(fid: int, user: User, db: DB):
    removed = db.execute(
        """DELETE FROM friends
        WHERE id=%s AND %s IN (sender,recipient) AND NOT accepted""",
        (fid, user),
    )
    if not removed.rowcount:
        raise HTTPException(404, "Заявка уже недоступна. Обновите список")


class Message(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)
    text: str = Field(min_length=1, max_length=2000)


class Post(Message):
    key: UUID
    photo: str | None = Field(default=None, max_length=8000000)


def normalize(photo):
    try:
        with Image.open(
            BytesIO(base64.b64decode(photo, validate=True)), formats=["JPEG", "PNG"]
        ) as img:
            if img.width * img.height > 20000000:
                raise ValueError()
            img.thumbnail((1280, 1280))
            out = BytesIO()
            ImageOps.exif_transpose(img).convert("RGB").save(out, "JPEG", quality=82)
            return out.getvalue()
    except (OSError, ValueError, Image.DecompressionBombError):
        raise HTTPException(422, "Не удалось открыть фото")


@router.post("/posts")
def publish(data: Post, user: User, db: DB):
    photo = normalize(data.photo) if data.photo is not None else None
    fingerprint = sha256(data.text.encode() + b"\x00" + (photo or b"")).hexdigest()
    row = db.execute(
        """INSERT INTO posts(author,text,photo,request_id,fingerprint)
 VALUES(%s,%s,%s,%s,%s)
 ON CONFLICT(author,request_id) DO UPDATE SET request_id=excluded.request_id
 WHERE posts.fingerprint=excluded.fingerprint RETURNING id""",
        (user, data.text, photo, data.key, fingerprint),
    ).fetchone()
    if not row:
        raise HTTPException(409, "Запись уже отправлена с другим содержимым")
    return row


@router.get("/feed")
def feed(user: User, db: DB, before: int | None = None, mine: bool = False):
    rows = db.execute(
        """SELECT p.id,p.text,p.photo,p.created_at,a.name,p.author=v.viewer AS owned,
 (SELECT count(*) FROM likes WHERE post=p.id) AS likes,
 EXISTS(SELECT FROM likes WHERE post=p.id AND author=%s) AS liked,
 ARRAY(SELECT json_build_object('id',c.id,'name',u.name,'text',c.text) FROM comments c
 JOIN accounts u ON u.id=c.author WHERE c.post=p.id ORDER BY c.id) AS comments
 FROM audience v JOIN posts p ON p.author=v.author JOIN accounts a ON p.author=a.id
 WHERE v.viewer=%s AND p.id<%s AND (NOT %s OR p.author=v.viewer)
 ORDER BY p.id DESC LIMIT 10""",
        (user, user, before if before is not None else 2147483648, mine),
    ).fetchall()
    for row in rows:
        if row["photo"]:
            row["photo"] = base64.b64encode(row["photo"]).decode()
    return rows


def visible(db, user, pid):
    if (
        db.execute(
            "SELECT 1 FROM posts JOIN audience USING(author) WHERE viewer=%s AND id=%s FOR KEY SHARE OF posts",
            (user, pid),
        ).fetchone()
        is None
    ):
        raise HTTPException(403, "Запись недоступна")


@router.put("/posts/{pid}/like")
def like(pid: int, user: User, db: DB):
    visible(db, user, pid)
    db.execute("INSERT INTO likes VALUES(%s,%s) ON CONFLICT DO NOTHING", (pid, user))


@router.delete("/posts/{pid}/like")
def unlike(pid: int, user: User, db: DB):
    visible(db, user, pid)
    db.execute("DELETE FROM likes WHERE post=%s AND author=%s", (pid, user))


@router.delete("/posts/{pid}", status_code=204)
def delete_post(pid: int, user: User, db: DB):
    owned = db.execute(
        "SELECT id FROM posts WHERE id=%s AND author=%s FOR UPDATE", (pid, user)
    ).fetchone()
    if not owned:
        raise HTTPException(403, "Удалять можно только свои публикации")
    db.execute("DELETE FROM comments WHERE post=%s", (pid,))
    db.execute("DELETE FROM likes WHERE post=%s", (pid,))
    db.execute("DELETE FROM posts WHERE id=%s AND author=%s", (pid, user))


@router.get("/posts/{pid}/comments")
def thread(pid: int, user: User, db: DB):
    visible(db, user, pid)
    return db.execute(
        """SELECT c.id,a.name,c.text FROM comments c JOIN accounts a ON c.author=a.id
    WHERE c.post=%s ORDER BY c.id""",
        (pid,),
    ).fetchall()


@router.post("/posts/{pid}/comments", status_code=201)
def comment(pid: int, data: Message, user: User, db: DB):
    visible(db, user, pid)
    return db.execute(
        """WITH added AS (
        INSERT INTO comments(post,author,text) VALUES(%s,%s,%s) RETURNING id,author,text)
        SELECT c.id,a.name,c.text FROM added c JOIN accounts a ON a.id=c.author""",
        (pid, user, data.text),
    ).fetchone()
