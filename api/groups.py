from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field, ConfigDict
from core import User, DB

router = APIRouter(prefix="/communities")


class Community(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)
    title: str = Field(min_length=1, max_length=60)
    description: str = Field(min_length=1, max_length=500)


def member(db, user, cid):
    if not db.execute(
        "SELECT 1 FROM memberships WHERE community_id=%s AND member_id=%s FOR SHARE",
        (cid, user),
    ).fetchone():
        raise HTTPException(403, "Вступите в сообщество")


@router.get("")
def catalog(db: DB, user: User):
    return db.execute(
        """SELECT c.id,c.title,c.description,c.owner_id=%s AS owned,
    count(m.member_id) AS members,bool_or(m.member_id=%s) AS joined
    FROM communities c JOIN memberships m ON m.community_id=c.id
    GROUP BY c.id ORDER BY joined DESC,c.id DESC""",
        (user, user),
    ).fetchall()


@router.post("", status_code=201)
def create(data: Community, db: DB, user: User):
    row = db.execute(
        "INSERT INTO communities(title,description,owner_id) VALUES(%s,%s,%s) RETURNING id",
        (data.title, data.description, user),
    ).fetchone()
    db.execute("INSERT INTO memberships VALUES(%s,%s)", (row["id"], user))
    return row


@router.put("/{cid}", status_code=204)
def change(cid: int, data: Community, db: DB, user: User):
    if not db.execute(
        "UPDATE communities SET title=%s,description=%s WHERE id=%s AND owner_id=%s",
        (data.title, data.description, cid, user),
    ).rowcount:
        raise HTTPException(403, "Только создатель может изменить сообщество")


@router.put("/{cid}/membership", status_code=204)
def join(cid: int, db: DB, user: User):
    if not db.execute("SELECT id FROM communities WHERE id=%s", (cid,)).fetchone():
        raise HTTPException(404, "Сообщество не найдено")
    db.execute(
        "INSERT INTO memberships VALUES(%s,%s) ON CONFLICT DO NOTHING", (cid, user)
    )


@router.delete("/{cid}/membership", status_code=204)
def leave(cid: int, db: DB, user: User):
    if not db.execute(
        """DELETE FROM memberships m USING communities c
        WHERE c.id=m.community_id AND c.id=%s AND m.member_id=%s AND c.owner_id<>%s""",
        (cid, user, user),
    ).rowcount:
        raise HTTPException(403, "Создатель остаётся участником сообщества")
