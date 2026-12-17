"""Public response types used both for FastAPI validation and Swagger UI."""

from datetime import datetime
from typing import Annotated, Literal
from uuid import UUID

from pydantic import BaseModel, Field

Photo = Annotated[
    str,
    Field(
        description="JPEG в Base64 без префикса data URI",
        json_schema_extra={
            "contentEncoding": "base64",
            "contentMediaType": "image/jpeg",
        },
    ),
]
Relation = Literal["friends", "sent", "incoming"]


class Error(BaseModel):
    detail: str


class InvalidInput(BaseModel):
    detail: str | list[dict]


class Identifier(BaseModel):
    id: int


class Challenge(BaseModel):
    challenge: UUID


class Preferences(BaseModel):
    public_profile: bool
    light_theme: bool


class Session(Identifier):
    token: str = Field(description="Токен Bearer. Действует 7 дней или до выхода.")
    settings: Preferences


class Details(BaseModel):
    bio: str
    interests: str
    occupation: str
    city: str
    cover: Photo | None


class OwnProfile(Details):
    name: str
    surname: str
    avatar: Photo | None


class Named(BaseModel):
    name: str
    avatar: Photo | None


class Person(Named, Identifier):
    relation: Relation | None


class Visitor(Person):
    request_id: int | None
    details: Details | None = Field(
        description="Для закрытого профиля сведения получают только владелец и друзья."
    )


class Request(Named, Identifier):
    user_id: int
    incoming: bool
    accepted: bool


class Count(BaseModel):
    pending: int


class Comment(Named, Identifier):
    text: str


class Entry(Named, Identifier):
    author: int
    text: str
    photo: Photo | None
    created_at: datetime | None
    owned: bool
    likes: int
    liked: bool
    comments: list[Comment]


class Story(Named, Identifier):
    owned: bool
    expires: datetime


class Group(Identifier):
    title: str
    description: str
    avatar: Photo | None
    posting: Literal["all", "staff", "owner"]
    can_post: bool
    owned: bool
    members: int
    joined: bool


class Member(Named, Identifier):
    admin: bool
    role: Literal["member", "moderator", "blocked"]


MESSAGES = {
    400: "Неверный или просроченный код, либо исчерпаны попытки",
    401: "Требуется вход или указаны неверные данные",
    403: "Действие недоступно этому пользователю",
    404: "Объект не найден или недоступен",
    409: "Конфликт данных или повторное действие",
    422: "Проверьте параметры, тело запроса и формат фотографии",
    429: "Повторную отправку можно запросить через минуту",
    503: "Почтовый сервис недоступен",
}


def operation(tag, summary, model, *errors, description="", public=False):
    statuses = set(errors)
    if not public:
        statuses.add(401)
    statuses.add(422)
    return dict(
        tags=[tag],
        summary=summary,
        response_model=model,
        description=description,
        responses={
            code: dict(
                model=InvalidInput if code == 422 else Error, description=MESSAGES[code]
            )
            for code in sorted(statuses)
        },
    )
