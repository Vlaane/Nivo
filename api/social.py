import contract as c
from groups import member, require_publisher
import base64
from photos import normalize
from uuid import UUID
from fastapi import HTTPException, APIRouter, Query
from pydantic import BaseModel, Field, EmailStr, ConfigDict
from core import DB, User
from hashlib import sha256

router = APIRouter()


class Invite(BaseModel):
    email: EmailStr


@router.post(
    "/friends",
    **c.operation(
        "Друзья",
        "Отправить заявку по email",
        c.Identifier,
        409,
        description="Возвращает идентификатор заявки.",
    )
)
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


@router.get(
    "/friends/incoming-count",
    **c.operation("Друзья", "Посчитать входящие заявки", c.Count)
)
def incoming_count(user: User, db: DB):
    return db.execute(
        "SELECT count(*) AS pending FROM friends WHERE recipient=%s AND NOT accepted",
        (user,),
    ).fetchone()


@router.get(
    "/friends",
    **c.operation(
        "Друзья",
        "Список друзей и заявок",
        list[c.Request],
        description="id — идентификатор связи, user_id — профиль. Входящая заявка имеет incoming=true и accepted=false.",
    )
)
def friends(user: User, db: DB):
    return db.execute(
        """SELECT f.id,a.id AS user_id,a.name,a.avatar,f.accepted,f.recipient=%s AS incoming
 FROM friends f JOIN names a ON a.id=CASE WHEN f.sender=%s THEN f.recipient ELSE f.sender END
 WHERE %s IN(f.sender,f.recipient) ORDER BY f.id DESC""",
        (user, user, user),
    ).fetchall()


@router.put(
    "/friends/{fid}",
    **c.operation("Друзья", "Принять входящую заявку", type(None), 403)
)
def accept(fid: int, user: User, db: DB):
    if not db.execute(
        "UPDATE friends SET accepted=true WHERE id=%s AND recipient=%s", (fid, user)
    ).rowcount:
        raise HTTPException(403, "Нужна входящая заявка")


@router.delete(
    "/friends/{fid}",
    status_code=204,
    **c.operation(
        "Друзья",
        "Отменить или отклонить заявку",
        None,
        404,
        description="Только до принятия заявки.",
    )
)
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


@router.post(
    "/posts",
    **c.operation(
        "Записи",
        "Создать запись",
        c.Identifier,
        403,
        409,
        description="Обязательный текст и одно необязательное фото JPEG или PNG в Base64. key — UUID черновика для повторной отправки. community_id задаёт стену группы.",
    )
)
def publish(data: Post, user: User, db: DB):
    if data.community_id is not None:
        require_publisher(db, user, data.community_id)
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


@router.get(
    "/feed",
    **c.operation(
        "Записи",
        "Получить ленту или стену",
        list[c.Entry],
        403,
        description="До 10 записей по убыванию id. По умолчанию свои записи и записи друзей. Для следующей страницы передайте before с последним id. author_id задаёт личную стену и несовместим с mine=true и community_id. Закрытая стена постороннему возвращает пустой список.",
    )
)
def feed(
    user: User,
    db: DB,
    before: int | None = Query(
        None, description="Вернуть записи с id меньше этого значения"
    ),
    mine: bool = Query(False, description="Только собственные публикации"),
    community_id: int | None = Query(
        None, description="Стена сообщества для участников"
    ),
    q: str = Query("", description="Фрагмент текста записи без учёта регистра"),
    author_id: int | None = Query(None, description="Личная стена пользователя"),
):
    if author_id is not None and (community_id is not None or mine):
        raise HTTPException(422, "Укажите одну стену")
    if community_id is not None:
        member(db, user, community_id)
    rows = db.execute(
        """SELECT p.id,p.text,p.photo,p.created_at,p.author,a.name,a.avatar,p.author=%s AS owned,
 (SELECT count(*) FROM likes WHERE post=p.id) AS likes,
 EXISTS(SELECT FROM likes WHERE post=p.id AND author=%s) AS liked,
 ARRAY(SELECT json_build_object('id',c.id,'name',u.name,'avatar',u.avatar,'text',c.text) FROM comments c
 JOIN names u ON u.id=c.author WHERE c.post=p.id ORDER BY c.id) AS comments
 FROM posts p JOIN names a ON p.author=a.id
 LEFT JOIN post_access v ON v.post_id=p.id AND v.viewer=%s
 WHERE p.community_id IS NOT DISTINCT FROM %s AND p.id<%s AND (NOT %s OR p.author=%s)
 AND (%s::int IS NULL OR p.author=%s)
 AND (v.viewer IS NOT NULL OR (p.author=%s AND p.community_id IS NULL
      AND EXISTS(SELECT FROM accounts WHERE id=p.author AND public_profile)))
 AND (%s='' OR strpos(translate(lower(p.text),'АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯ','абвгдеёжзийклмнопрстуфхцчшщъыьэюя'),%s)>0)
 ORDER BY p.id DESC LIMIT 10""",
        (
            user,
            user,
            user,
            community_id,
            before if before is not None else 2147483648,
            mine,
            user,
            author_id,
            author_id,
            author_id,
            q.strip(),
            q.strip().lower(),
        ),
    ).fetchall()
    for row in rows:
        if row["photo"]:
            row["photo"] = base64.b64encode(row["photo"]).decode()
    return rows


def visible(db, user, pid):
    if (
        db.execute(
            """SELECT 1 FROM posts p LEFT JOIN post_access v ON p.id=v.post_id AND v.viewer=%s
            WHERE p.id=%s AND (v.viewer IS NOT NULL OR (p.community_id IS NULL
            AND EXISTS(SELECT FROM accounts WHERE id=p.author AND public_profile)))
            FOR KEY SHARE OF p""",
            (user, pid),
        ).fetchone()
        is None
    ):
        raise HTTPException(403, "Запись недоступна")


@router.put(
    "/posts/{pid}/like",
    **c.operation(
        "Записи",
        "Поставить лайк",
        type(None),
        403,
        description="Повторный запрос не увеличивает счётчик.",
    )
)
def like(pid: int, user: User, db: DB):
    visible(db, user, pid)
    db.execute("INSERT INTO likes VALUES(%s,%s) ON CONFLICT DO NOTHING", (pid, user))


@router.delete(
    "/posts/{pid}/like", **c.operation("Записи", "Убрать свой лайк", type(None), 403)
)
def unlike(pid: int, user: User, db: DB):
    visible(db, user, pid)
    db.execute("DELETE FROM likes WHERE post=%s AND author=%s", (pid, user))


@router.delete(
    "/posts/{pid}",
    status_code=204,
    **c.operation(
        "Записи",
        "Удалить свою запись",
        None,
        403,
        description="Вместе с записью удаляются комментарии и лайки.",
    )
)
def delete_post(pid: int, user: User, db: DB):
    owned = db.execute(
        "SELECT id FROM posts WHERE id=%s AND author=%s FOR UPDATE", (pid, user)
    ).fetchone()
    if not owned:
        raise HTTPException(403, "Удалять можно только свои публикации")
    db.execute("DELETE FROM comments WHERE post=%s", (pid,))
    db.execute("DELETE FROM likes WHERE post=%s", (pid,))
    db.execute("DELETE FROM posts WHERE id=%s AND author=%s", (pid, user))


@router.get(
    "/posts/{pid}/comments",
    **c.operation(
        "Записи",
        "Показать обсуждение записи",
        list[c.Comment],
        403,
        description="В порядке добавления.",
    )
)
def thread(pid: int, user: User, db: DB):
    visible(db, user, pid)
    return db.execute(
        """SELECT c.id,a.name,a.avatar,c.text FROM comments c JOIN names a ON c.author=a.id
    WHERE c.post=%s ORDER BY c.id""",
        (pid,),
    ).fetchall()


@router.post(
    "/posts/{pid}/comments",
    status_code=201,
    **c.operation("Записи", "Добавить комментарий", c.Comment, 403)
)
def comment(pid: int, data: Message, user: User, db: DB):
    visible(db, user, pid)
    return db.execute(
        """WITH added AS (
        INSERT INTO comments(post,author,text) VALUES(%s,%s,%s) RETURNING id,author,text)
        SELECT c.id,a.name,a.avatar,c.text FROM added c JOIN names a ON a.id=c.author""",
        (pid, user, data.text),
    ).fetchone()


@router.get(
    "/people",
    **c.operation(
        "Друзья",
        "Найти людей по имени и фамилии",
        list[c.Person],
        description="Поиск по частям имени и фамилии в любом порядке. Не более 20 результатов, без адресов почты.",
    )
)
def people(q: str, user: User, db: DB):
    terms = q.casefold().split()
    if not terms or len(q) > 125:
        return []
    # The local PostgreSQL cluster uses C collation. Fold Cyrillic explicitly.
    return db.execute(
        """SELECT a.id,a.name,a.avatar,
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


@router.get(
    "/people/{uid}",
    **c.operation(
        "Профиль",
        "Посмотреть профиль пользователя",
        c.Visitor,
        404,
        description="Сведения закрытого профиля доступны только друзьям и владельцу.",
    )
)
def person(uid: int, user: User, db: DB):
    row = db.execute(
        """SELECT a.id,n.name,n.avatar,f.id AS request_id,
        CASE WHEN f.accepted THEN 'friends' WHEN f.sender=%s THEN 'sent'
             WHEN f.recipient=%s THEN 'incoming' END AS relation,
        CASE WHEN a.public_profile OR f.accepted OR a.id=%s THEN
          json_build_object('cover',a.cover,'bio',a.bio,'city',a.city,
          'occupation',a.occupation,'interests',a.interests) END AS details
        FROM accounts a JOIN names n ON a.id=n.id LEFT JOIN friends f ON
        (f.sender=%s AND f.recipient=a.id) OR (f.recipient=%s AND f.sender=a.id)
        WHERE a.id=%s AND a.verified_at IS NOT NULL""",
        (user, user, user, user, user, uid),
    ).fetchone()
    if not row:
        raise HTTPException(404, "Профиль не найден")
    return row


@router.post(
    "/people/{uid}/invite",
    status_code=201,
    **c.operation("Друзья", "Отправить заявку по ID пользователя", c.Identifier, 409)
)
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
    photo: str = Field(min_length=1, max_length=8000000)


@router.post(
    "/stories",
    status_code=201,
    **c.operation(
        "Истории",
        "Опубликовать фото на 24 часа",
        c.Identifier,
        description="JPEG или PNG в Base64 без префикса. Просмотр доступен автору и друзьям.",
    )
)
def add_story(data: Story, db: DB, user: User):
    photo = normalize(data.photo)
    db.execute("DELETE FROM stories WHERE expires<=now()")
    return db.execute(
        "INSERT INTO stories(author,text,photo) VALUES(%s,'',%s) RETURNING id",
        (user, photo),
    ).fetchone()


@router.get(
    "/stories",
    **c.operation(
        "Истории",
        "Список активных историй",
        list[c.Story],
        description="Для изображения используйте GET /stories/{sid}/photo.",
    )
)
def stories(db: DB, user: User):
    return db.execute(
        """SELECT s.id,n.name,n.avatar,s.author=%s AS owned,s.expires
    FROM stories s JOIN audience v USING(author) JOIN names n ON n.id=s.author
    WHERE v.viewer=%s AND s.expires>now() AND s.photo IS NOT NULL ORDER BY s.id DESC""",
        (user, user),
    ).fetchall()


@router.get(
    "/stories/{sid}/photo",
    **c.operation(
        "Истории",
        "Загрузить фотографию истории",
        c.Photo,
        404,
        description="Ответ — строка JPEG в Base64.",
    )
)
def story_photo(sid: int, user: User, db: DB):
    row = db.execute(
        """SELECT s.photo FROM stories s JOIN audience v USING(author)
        WHERE s.id=%s AND v.viewer=%s AND s.expires>now() AND s.photo IS NOT NULL""",
        (sid, user),
    ).fetchone()
    if not row:
        raise HTTPException(404, "История недоступна")
    return base64.b64encode(row["photo"]).decode()


@router.delete(
    "/stories/{sid}",
    status_code=204,
    **c.operation("Истории", "Удалить свою историю", None, 403)
)
def remove_story(sid: int, user: User, db: DB):
    if not db.execute(
        "DELETE FROM stories WHERE id=%s AND author=%s", (sid, user)
    ).rowcount:
        raise HTTPException(403, "Удалять можно только свои истории")
