from groups import member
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
 FROM friends f JOIN names a ON a.id=CASE WHEN f.sender=%s THEN f.recipient ELSE f.sender END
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
    community_id: int | None = None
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
    if data.community_id is not None:
        member(db, user, data.community_id)
    photo = normalize(data.photo) if data.photo is not None else None
    fingerprint = sha256(data.text.encode() + b"\x00" + (photo or b"")).hexdigest()
    row = db.execute(
        """INSERT INTO posts(author,text,photo,request_id,fingerprint,community_id)
 VALUES(%s,%s,%s,%s,%s,%s)
 ON CONFLICT(author,request_id) DO UPDATE SET request_id=excluded.request_id
 WHERE posts.fingerprint=excluded.fingerprint AND posts.community_id IS NOT DISTINCT FROM excluded.community_id RETURNING id""",
        (user, data.text, photo, data.key, fingerprint, data.community_id),
    ).fetchone()
    if not row:
        raise HTTPException(409, "Запись уже отправлена с другим содержимым")
    return row


@router.get("/feed")
def feed(
    user: User,
    db: DB,
    before: int | None = None,
    mine: bool = False,
    community_id: int | None = None,
):
    if community_id is not None:
        member(db, user, community_id)
    rows = db.execute(
        """SELECT p.id,p.text,p.photo,p.created_at,a.name,p.author=v.viewer AS owned,
 (SELECT count(*) FROM likes WHERE post=p.id) AS likes,
 EXISTS(SELECT FROM likes WHERE post=p.id AND author=%s) AS liked,
 ARRAY(SELECT json_build_object('id',c.id,'name',u.name,'text',c.text) FROM comments c
 JOIN names u ON u.id=c.author WHERE c.post=p.id ORDER BY c.id) AS comments
 FROM post_access v JOIN posts p ON p.id=v.post_id JOIN names a ON p.author=a.id
 WHERE v.viewer=%s AND p.community_id IS NOT DISTINCT FROM %s AND p.id<%s AND (NOT %s OR p.author=v.viewer)
 ORDER BY p.id DESC LIMIT 10""",
        (user, user, community_id, before if before is not None else 2147483648, mine),
    ).fetchall()
    for row in rows:
        if row["photo"]:
            row["photo"] = base64.b64encode(row["photo"]).decode()
    return rows


def visible(db, user, pid):
    if (
        db.execute(
            "SELECT 1 FROM posts p JOIN post_access v ON p.id=v.post_id WHERE viewer=%s AND p.id=%s FOR KEY SHARE OF p",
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
        """SELECT c.id,a.name,c.text FROM comments c JOIN names a ON c.author=a.id
    WHERE c.post=%s ORDER BY c.id""",
        (pid,),
    ).fetchall()


@router.post("/posts/{pid}/comments", status_code=201)
def comment(pid: int, data: Message, user: User, db: DB):
    visible(db, user, pid)
    return db.execute(
        """WITH added AS (
        INSERT INTO comments(post,author,text) VALUES(%s,%s,%s) RETURNING id,author,text)
        SELECT c.id,a.name,c.text FROM added c JOIN names a ON a.id=c.author""",
        (pid, user, data.text),
    ).fetchone()


@router.get("/people")
def people(q: str, user: User, db: DB):
    terms = q.casefold().split()
    if not terms or len(q) > 125:
        return []
    # The local PostgreSQL cluster uses C collation. Fold Cyrillic explicitly.
    return db.execute(
        """SELECT a.id,a.name,
        CASE WHEN f.accepted THEN 'friends' WHEN f.sender=%s THEN 'sent'
        WHEN f.recipient=%s THEN 'incoming' END AS relation
        FROM names a LEFT JOIN friends f ON
        (f.sender=%s AND f.recipient=a.id) OR (f.recipient=%s AND f.sender=a.id)
        WHERE a.id<>%s AND NOT EXISTS (
          SELECT FROM unnest(%s::text[]) word WHERE strpos(
            translate(lower(a.name),'АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯ','абвгдеёжзийклмнопрстуфхцчшщъыьэюя'),word)=0)
        ORDER BY a.name,a.id LIMIT 20""",
        (user, user, user, user, user, terms),
    ).fetchall()


@router.post("/people/{uid}/invite", status_code=201)
def invite_person(uid: int, user: User, db: DB):
    result = db.execute(
        """INSERT INTO friends(sender,recipient)
        SELECT %s,id FROM accounts WHERE id=%s AND id<>%s
        ON CONFLICT DO NOTHING RETURNING id""",
        (user, uid, user),
    ).fetchone()
    if not result:
        raise HTTPException(409, "Заявка уже существует или недоступна")
    return result


class Story(BaseModel):
    text: str = Field(default="", max_length=280)
    photo: str | None = Field(default=None, max_length=8000000)


@router.post("/stories", status_code=201)
def add_story(data: Story, db: DB, user: User):
    if not data.text.strip() and not data.photo:
        raise HTTPException(422, "Добавьте фото или текст")
    db.execute("DELETE FROM stories WHERE expires<=now()")
    return db.execute(
        "INSERT INTO stories(author,text,photo) VALUES(%s,%s,%s) RETURNING id",
        (user, data.text.strip(), normalize(data.photo) if data.photo else None),
    ).fetchone()


@router.get("/stories")
def stories(db: DB, user: User):
    return db.execute(
        """SELECT s.id,n.name,s.author=%s AS owned,s.text,s.expires,s.photo IS NOT NULL AS has_photo
    FROM stories s JOIN audience v USING(author) JOIN names n ON n.id=s.author
    WHERE v.viewer=%s AND s.expires>now() ORDER BY s.id DESC""",
        (user, user),
    ).fetchall()


@router.get("/stories/{sid}/photo")
def story_photo(sid: int, user: User, db: DB):
    row = db.execute(
        """SELECT s.photo FROM stories s JOIN audience v USING(author)
        WHERE s.id=%s AND v.viewer=%s AND s.expires>now() AND s.photo IS NOT NULL""",
        (sid, user),
    ).fetchone()
    if not row:
        raise HTTPException(404, "История недоступна")
    return base64.b64encode(row["photo"]).decode()


@router.delete("/stories/{sid}", status_code=204)
def remove_story(sid: int, user: User, db: DB):
    if not db.execute(
        "DELETE FROM stories WHERE id=%s AND author=%s", (sid, user)
    ).rowcount:
        raise HTTPException(403, "Удалять можно только свои истории")
