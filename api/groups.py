import contract as c
from typing import Literal
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field, ConfigDict
from photos import profile_image
from core import User, DB

router = APIRouter(prefix="/communities")


Posting = Literal["all", "staff", "owner"]


class Community(BaseModel):
    posting: Posting | None = None
    model_config = ConfigDict(str_strip_whitespace=True)
    title: str = Field(min_length=1, max_length=60)
    avatar: str | None = Field(default=None, max_length=8000000)
    description: str = Field(min_length=1, max_length=500)


def member(db, user, cid):
    # Lock the parent before the membership, in the same order as removal.
    db.execute("SELECT id FROM communities WHERE id=%s FOR SHARE", (cid,))
    if not db.execute(
        "SELECT 1 FROM memberships WHERE community_id=%s AND member_id=%s FOR SHARE",
        (cid, user),
    ).fetchone():
        raise HTTPException(403, "Вступите в сообщество")


@router.get(
    "",
    **c.operation(
        "Сообщества",
        "Каталог сообществ",
        list[c.Group],
        description="Число подписчиков включает администратора. can_post показывает права текущего пользователя.",
    )
)
def catalog(db: DB, user: User):
    return db.execute(
        """SELECT c.id,c.title,c.description,c.avatar,c.posting,c.owner_id=%s AS owned,
    coalesce(bool_or(m.can_post AND m.member_id=%s),false) AS can_post,
    count(m.member_id) AS members,bool_or(m.member_id=%s) AS joined
    FROM communities c JOIN wall_permissions m ON m.community_id=c.id
    GROUP BY c.id ORDER BY joined DESC,c.id DESC""",
        (user, user, user),
    ).fetchall()


@router.post(
    "",
    status_code=201,
    **c.operation(
        "Сообщества",
        "Создать сообщество",
        c.Identifier,
        description="Создатель становится администратором и подписчиком. По умолчанию пишут все участники.",
    )
)
def create(data: Community, db: DB, user: User):
    row = db.execute(
        "INSERT INTO communities(title,description,owner_id,avatar,posting) VALUES(%s,%s,%s,%s,%s) RETURNING id",
        (
            data.title,
            data.description,
            user,
            profile_image(data.avatar, 192),
            data.posting or "all",
        ),
    ).fetchone()
    db.execute("INSERT INTO memberships VALUES(%s,%s)", (row["id"], user))
    return row


@router.put(
    "/{cid}",
    status_code=204,
    **c.operation(
        "Сообщества",
        "Изменить сообщество и режим публикаций",
        None,
        403,
        description="Только администратор. all — все, кроме ограниченных, staff — администратор и модераторы, owner — только администратор.",
    )
)
def change(cid: int, data: Community, db: DB, user: User):
    if not db.execute(
        "UPDATE communities SET title=%s,description=%s,posting=coalesce(%s,posting),avatar=CASE WHEN %s THEN %s ELSE avatar END WHERE id=%s AND owner_id=%s",
        (
            data.title,
            data.description,
            data.posting,
            "avatar" in data.model_fields_set,
            profile_image(data.avatar, 192),
            cid,
            user,
        ),
    ).rowcount:
        raise HTTPException(403, "Только создатель может изменить сообщество")


@router.put(
    "/{cid}/membership",
    status_code=204,
    **c.operation("Сообщества", "Вступить в сообщество", None, 404)
)
def join(cid: int, db: DB, user: User):
    if not db.execute(
        "SELECT id FROM communities WHERE id=%s FOR KEY SHARE", (cid,)
    ).fetchone():
        raise HTTPException(404, "Сообщество не найдено")
    db.execute(
        "INSERT INTO memberships VALUES(%s,%s) ON CONFLICT DO NOTHING", (cid, user)
    )


@router.delete(
    "/{cid}/membership",
    status_code=204,
    **c.operation(
        "Сообщества",
        "Выйти из сообщества",
        None,
        403,
        description="Администратор не может выйти. Модератор при выходе теряет роль, запрет публикаций сохраняется.",
    )
)
def leave(cid: int, db: DB, user: User):
    db.execute("SELECT id FROM communities WHERE id=%s FOR UPDATE", (cid,))
    if not db.execute(
        """DELETE FROM memberships m USING communities c
        WHERE c.id=m.community_id AND c.id=%s AND m.member_id=%s AND c.owner_id<>%s""",
        (cid, user, user),
    ).rowcount:
        raise HTTPException(403, "Создатель остаётся участником сообщества")

    db.execute(
        "DELETE FROM wall_roles WHERE community_id=%s AND user_id=%s AND role='moderator'",
        (cid, user),
    )


class Role(BaseModel):
    role: Literal["moderator", "member", "blocked"]


@router.put(
    "/{cid}/members/{uid}",
    status_code=204,
    **c.operation(
        "Сообщества",
        "Изменить права подписчика",
        None,
        403,
        404,
        description="Только администратор. moderator — модератор, blocked — запрет публикаций, member — обычный участник. Ограничение не запрещает чтение и комментарии.",
    )
)
def set_role(cid: int, uid: int, data: Role, db: DB, user: User):
    if (
        uid == user
        or not db.execute(
            "SELECT id FROM communities WHERE id=%s AND owner_id=%s FOR UPDATE",
            (cid, user),
        ).fetchone()
    ):
        raise HTTPException(
            403, "Только администратор может менять права других участников"
        )
    if not db.execute(
        "SELECT 1 FROM memberships WHERE community_id=%s AND member_id=%s", (cid, uid)
    ).fetchone():
        raise HTTPException(404, "Участник не найден")
    if data.role == "member":
        db.execute(
            "DELETE FROM wall_roles WHERE community_id=%s AND user_id=%s", (cid, uid)
        )
    else:
        db.execute(
            """INSERT INTO wall_roles(community_id,user_id,role) VALUES(%s,%s,%s)
        ON CONFLICT(community_id,user_id) DO UPDATE SET role=excluded.role""",
            (cid, uid, data.role),
        )


def require_publisher(db, user, cid):
    member(db, user, cid)
    if not db.execute(
        "SELECT 1 FROM wall_permissions WHERE community_id=%s AND member_id=%s AND can_post",
        (cid, user),
    ).fetchone():
        raise HTTPException(
            403, "Вам недоступна публикация на этой стене. Обновите сообщество."
        )


@router.get(
    "/{cid}/members",
    **c.operation(
        "Сообщества",
        "Посмотреть подписчиков",
        list[c.Member],
        403,
        description="Только участники. Персональный запрет виден администратору.",
    )
)
def members(cid: int, db: DB, user: User):
    member(db, user, cid)
    return db.execute(
        """SELECT n.id,n.name,n.avatar,n.id=c.owner_id AS admin,
        CASE WHEN c.owner_id=%s OR m.role='moderator' THEN m.role ELSE 'member' END AS role
        FROM communities c JOIN wall_permissions m ON m.community_id=c.id
        JOIN names n ON n.id=m.member_id WHERE c.id=%s
        ORDER BY admin DESC,n.name,n.id""",
        (user, cid),
    ).fetchall()


@router.delete(
    "/{cid}",
    status_code=204,
    **c.operation(
        "Сообщества",
        "Удалить сообщество со стеной",
        None,
        403,
        description="Только администратор. Удаляет все записи, комментарии, лайки и подписки группы.",
    )
)
def remove(cid: int, db: DB, user: User):
    if not db.execute(
        "SELECT id FROM communities WHERE id=%s AND owner_id=%s FOR UPDATE",
        (cid, user),
    ).fetchone():
        raise HTTPException(403, "Удалить сообщество может только администратор")
    # Block new wall posts and reactions while removing the wall in one transaction.
    db.execute("DELETE FROM memberships WHERE community_id=%s", (cid,))
    db.execute("SELECT id FROM posts WHERE community_id=%s FOR UPDATE", (cid,))
    db.execute(
        "DELETE FROM comments USING posts WHERE comments.post=posts.id AND posts.community_id=%s",
        (cid,),
    )
    db.execute(
        "DELETE FROM likes USING posts WHERE likes.post=posts.id AND posts.community_id=%s",
        (cid,),
    )
    db.execute("DELETE FROM posts WHERE community_id=%s", (cid,))
    db.execute("DELETE FROM communities WHERE id=%s", (cid,))
