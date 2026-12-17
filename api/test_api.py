from fastapi.testclient import TestClient
from main import app
from uuid import uuid4

import pytest
import core

client = TestClient(app)
codes = {}


@pytest.fixture(autouse=True)
def capture(monkeypatch):
    codes.clear()
    monkeypatch.setattr(
        core, "deliver", lambda email, code: codes.update({email: code})
    )


def test_challenge():
    data = dict(email=f"{uuid4()}@example.org", password="test-pass")
    start = client.post("/register", json=data)
    assert start.status_code == 202 and "token" not in start.json()
    assert client.post("/register", json=data).status_code == 429
    assert client.post("/login", json=data).status_code == 401
    code = codes[data["email"]]
    wrong = "000000" if code != "000000" else "111111"
    for _ in range(5):
        assert (
            client.post("/verify", json=dict(start.json(), code=wrong)).status_code
            == 400
        )
    assert client.post("/verify", json=dict(start.json(), code=code)).status_code == 400


def test_mail_failure(monkeypatch):
    def offline(*args):
        raise core.HTTPException(503, "offline")

    data = dict(email=f"{uuid4()}@example.org", password="test-pass")
    monkeypatch.setattr(core, "deliver", offline)
    assert client.post("/register", json=data).status_code == 503
    assert client.post("/login", json=data).status_code == 401


def account():
    data = dict(email=f"{uuid4()}@example.org", password="test-pass")
    result = client.post("/register", json=data)
    assert result.status_code == 202, result.text
    payload = dict(result.json(), code=codes[data["email"]])
    result = client.post("/verify", json=payload)
    assert result.is_success, result.text
    assert client.post("/verify", json=payload).status_code == 400
    return (
        data,
        {"Authorization": "Bearer " + result.json()["token"]},
        result.json()["id"],
    )


def test_profile():
    data, a, uid = account()
    _, b, _ = account()
    path = f"/profiles/{uid}"
    assert (
        client.post(
            "/register", json=dict(data, email=data["email"].upper())
        ).status_code
        == 409
    )
    assert (
        client.post("/login", json=dict(data, password="incorrect")).status_code == 401
    )
    assert client.get(path).status_code == 401
    profile = dict(
        name="Анна",
        bio="Привет",
        city="Калининград",
        occupation="Дизайнер",
        interests="Кино",
        surname="Соколова",
        avatar=None,
        cover=None,
    )
    assert client.put(path, json=profile, headers=a).is_success
    assert client.put(path, json=dict(profile, name="Б"), headers=b).status_code == 403
    assert client.get(path, headers=b).status_code == 403
    assert client.post("/logout", headers=a).is_success
    assert client.get(path, headers=a).status_code == 401
    token = client.post("/login", json=data).json()["token"]
    assert (
        client.get(path, headers={"Authorization": "Bearer " + token}).json() == profile
    )


def test_social():
    from PIL import Image
    from io import BytesIO
    import base64

    data, a, uid = account()
    _, b, _ = account()
    _, c, _ = account()
    buf = BytesIO()
    Image.new("RGB", (5, 5)).save(buf, "JPEG")
    post = dict(
        text="Парк", key=str(uuid4()), photo=base64.b64encode(buf.getvalue()).decode()
    )
    assert (
        client.post(
            "/posts", headers=a, json=dict(post, photo=post["photo"][:50])
        ).status_code
        == 422
    )
    assert client.get("/feed", headers=a).json() == []
    pid = client.post("/posts", headers=a, json=post).json()["id"]
    assert client.post("/posts", headers=a, json=post).json()["id"] == pid
    assert (
        client.post("/posts", headers=a, json=dict(post, text="zzz")).status_code == 409
    )
    assert len(client.get("/feed", headers=a).json()) == 1
    assert client.get("/feed", headers=b).json() == []
    path = f"/posts/{pid}"
    assert client.put(path + "/like", headers=b).status_code == 403
    assert (
        client.post(path + "/comments", headers=b, json=dict(text="!")).status_code
        == 403
    )
    fid = client.post(f"/people/{uid}/invite", headers=b).json()["id"]
    assert client.put(f"/friends/{fid}", headers=b).status_code == 403
    assert client.get("/feed", headers=b).json() == []
    assert client.get("/friends/incoming-count", headers=a).json()["pending"] == 1
    assert client.get("/friends/incoming-count", headers=b).json()["pending"] == 0
    assert client.get("/friends", headers=a).json()[0]["incoming"]
    assert client.put(f"/friends/{fid}", headers=a).is_success
    assert client.get("/friends/incoming-count", headers=a).json()["pending"] == 0
    assert client.get("/feed", headers=b).json()[0]["photo"]
    for i in range(2):
        assert client.put(path + "/like", headers=b).is_success
    client.delete(path + "/like", headers=a)
    assert client.post(
        path + "/comments", headers=b, json=dict(text="Красиво")
    ).is_success
    item = client.get("/feed", headers=a).json()[0]
    assert item["likes"] == 1 and item["comments"][0]["text"] == "Красиво"
    assert client.get("/feed", headers=c).json() == []
    assert client.post(
        "/posts", headers=b, json=dict(text="Привет", key=str(uuid4()))
    ).is_success
    assert len(client.get("/feed", headers=a).json()) == 2
    own = client.get("/feed?mine=true", headers=a).json()
    assert [entry["id"] for entry in own] == [pid]
    assert own[0]["created_at"] and own[0]["owned"]
    assert not client.get("/feed", headers=b).json()[1]["owned"]
    assert client.delete(path, headers=b).status_code == 403
    assert client.get(path + "/comments", headers=c).status_code == 403
    assert (
        client.post(path + "/comments", headers=b, json={"text": "  "}).status_code
        == 422
    )
    added = client.post(path + "/comments", headers=b, json={"text": "Второй"})
    assert added.status_code == 201
    assert client.get(path + "/comments", headers=a).json() == item["comments"] + [
        added.json()
    ]
    assert client.delete(path, headers=a).status_code == 204
    assert client.get("/feed?mine=true", headers=a).json() == []
    assert all(row["id"] != pid for row in client.get("/feed", headers=b).json())
    assert (
        client.post(path + "/comments", headers=b, json={"text": "Ещё"}).status_code
        == 403
    )
    assert client.get(f"/feed?mine=true&before={pid}", headers=a).json() == []


def test_dismiss_pending_request():
    _, a, uid = account()
    _, b, _ = account()
    _, other, _ = account()

    def request_path():
        response = client.post(f"/people/{uid}/invite", headers=b)
        return f"/friends/{response.json()['id']}"

    path = request_path()
    assert client.delete(path, headers=other).status_code == 404
    assert client.delete(path, headers=a).status_code == 204
    assert client.get("/friends", headers=b).json() == []
    path = request_path()
    assert client.delete(path, headers=b).status_code == 204
    assert client.get("/friends", headers=a).json() == []
    assert client.put(path, headers=a).status_code == 403
    path = request_path()
    assert client.put(path, headers=a).is_success
    assert client.delete(path, headers=b).status_code == 404
    assert client.get("/friends", headers=a).json()[0]["accepted"]


def test_expiry_resend_and_existing_account():
    import os
    import psycopg

    data, headers, uid = account()

    def sql(query, param):
        with psycopg.connect(os.environ["DATABASE_URL"]) as db:
            db.execute(query, (param,))

    sql("UPDATE accounts SET verified_at=NULL WHERE id=%s", uid)
    assert client.get(f"/profiles/{uid}", headers=headers).status_code == 401
    first = client.post("/login", json=data).json()
    payload = dict(first, code=codes[data["email"]])
    sql(
        "UPDATE email_challenges SET issued=now()-interval '11 minutes' WHERE email=%s",
        data["email"],
    )
    assert client.post("/verify", json=payload).status_code == 400
    second = client.post("/login", json=data).json()
    assert first["challenge"] != second["challenge"]
    assert client.post("/verify", json=payload).status_code == 400
    valid = client.post("/verify", json=dict(second, code=codes[data["email"]]))
    assert valid.json()["id"] == uid
    assert client.get(f"/profiles/{uid}", headers=headers).status_code == 401


def test_community_wall():
    _, a, _ = account()
    _, b, _ = account()
    group = dict(title="Клуб", description="Город")
    cid = client.post("/communities", headers=a, json=group).json()["id"]
    path = f"/communities/{cid}"
    membership = path + "/membership"
    wall = f"/feed?community_id={cid}"
    post = dict(key=str(uuid4()), text="Информация", community_id=cid)
    assert client.get(wall, headers=b).status_code == 403
    assert client.post("/posts", headers=b, json=post).status_code == 403
    assert client.put(path, headers=b, json=group).status_code == 403
    assert (
        client.put(
            path, headers=a, json=dict(group, description="Наш клуб")
        ).status_code
        == 204
    )
    assert client.get(path + "/members", headers=b).status_code == 403
    assert client.put(membership, headers=b).status_code == 204
    members = client.get(path + "/members", headers=b).json()
    assert [m["admin"] for m in members] == [True, False]
    assert client.delete(path, headers=b).status_code == 403
    assert client.delete(membership, headers=a).status_code == 403
    pid = client.post("/posts", headers=a, json=post).json()["id"]
    assert client.get("/feed", headers=a).json() == []
    assert client.get(wall, headers=b).json()[0]["id"] == pid
    assert client.put(f"/posts/{pid}/like", headers=b).is_success
    assert client.get(wall + "&q=ФОРМ", headers=b).json()[0]["id"] == pid
    assert not client.get(wall + "&q=Море", headers=b).json()
    assert client.post(
        f"/posts/{pid}/comments", headers=b, json={"text": "Привет"}
    ).is_success
    assert client.delete(membership, headers=b).is_success
    assert client.get(f"/posts/{pid}/comments", headers=b).status_code == 403

    assert client.delete(path, headers=a).status_code == 204
    assert client.get(wall, headers=a).status_code == 403
    assert all(g["id"] != cid for g in client.get("/communities", headers=a).json())


def test_search_and_story():
    import base64, io, os, psycopg
    from PIL import Image

    _, a, uid = account()
    _, b, _ = account()
    suffix = uuid4().hex[:8]
    profile = dict(name="Алёна", surname="Озёрова" + suffix, bio="Секрет")
    assert client.put(f"/profiles/{uid}", headers=a, json=profile).is_success
    result = client.get(
        "/people", headers=b, params={"q": "ОЗЁРОВА" + suffix + " алё"}
    ).json()
    assert result == [
        dict(id=uid, name="Алёна Озёрова" + suffix, avatar=None, relation=None)
    ]
    buf = io.BytesIO()
    Image.new("RGB", (4, 3)).save(buf, "JPEG")
    assert client.post("/stories", headers=a, json={"text": "hello"}).status_code == 422
    sid = client.post(
        "/stories",
        headers=a,
        json=dict(photo=base64.b64encode(buf.getvalue()).decode()),
    ).json()["id"]
    path = f"/stories/{sid}"
    assert client.get("/stories", headers=b).json() == []
    assert client.get(path + "/photo", headers=b).status_code == 404
    fid = client.post(f"/people/{uid}/invite", headers=b).json()["id"]
    assert client.put(f"/friends/{fid}", headers=a).is_success
    assert client.get(path + "/photo", headers=b).is_success
    assert client.get("/stories", headers=b).json()[0]["id"] == sid
    assert client.delete(path, headers=b).status_code == 403
    with psycopg.connect(os.environ["DATABASE_URL"]) as db:
        db.execute("UPDATE stories SET expires=now() WHERE id=%s", (sid,))
    assert client.get(path + "/photo", headers=b).status_code == 404
    assert client.get("/stories", headers=a).json() == []
    assert client.delete(path, headers=a).is_success


def test_visiting_profiles():
    data, a, uid = account()
    _, b, _ = account()
    profile = f"/people/{uid}"
    wall = f"/feed?author_id={uid}"
    client.put(
        f"/profiles/{uid}",
        headers=a,
        json=dict(name="Анна", surname="Иванова", bio="О себе"),
    )
    pid = client.post(
        "/posts", headers=a, json=dict(text="Стена", key=str(uuid4()))
    ).json()["id"]
    path = f"/posts/{pid}"

    def visit():
        return client.get(profile, headers=b).json()

    assert visit()["details"] is None
    assert visit()["name"] == "Анна Иванова"
    assert client.get(wall, headers=b).json() == []
    assert client.patch(
        "/settings", headers=a, json={"public_profile": True}
    ).is_success
    assert client.patch("/settings", headers=a, json={"light_theme": True}).is_success
    assert client.post("/login", json=data).json()["settings"] == dict(
        public_profile=True, light_theme=True
    )
    assert visit()["details"]["bio"] == "О себе"
    assert "email" not in visit() and "settings" not in visit()
    assert client.get(wall, headers=b).json()[0]["author"] == uid
    assert client.get("/feed", headers=b).json() == []
    assert client.put(path + "/like", headers=b).is_success
    assert client.post(
        path + "/comments", headers=b, json={"text": "Привет"}
    ).is_success
    assert client.patch(
        "/settings", headers=a, json={"public_profile": False}
    ).is_success
    assert client.get(path + "/comments", headers=b).status_code == 403
    assert client.put(path + "/like", headers=b).status_code == 403
    assert client.post(profile + "/invite", headers=b).is_success
    assert visit()["details"] is None and visit()["relation"] == "sent"
    assert client.get(wall, headers=b).json() == []
    assert client.put("/friends/" + str(visit()["request_id"]), headers=a).is_success
    assert visit()["relation"] == "friends" and visit()["details"]["bio"] == "О себе"
    assert client.get(wall, headers=b).json()[0]["id"] == pid


def test_wall_roles():
    _, owner, oid = account()
    _, guest, uid = account()
    _, other, other_id = account()
    group = dict(title="Новости", description="Анонсы", posting="staff")
    cid = client.post("/communities", headers=owner, json=group).json()["id"]
    path = f"/communities/{cid}"
    membership = path + "/membership"
    role = path + f"/members/{uid}"

    def post(who):
        return client.post(
            "/posts",
            headers=who,
            json=dict(text="Запись", community_id=cid, key=str(uuid4())),
        )

    def allowed():
        return next(
            g
            for g in client.get("/communities", headers=guest).json()
            if g["id"] == cid
        )["can_post"]

    def mode(value):
        assert client.put(
            path, headers=owner, json=dict(group, posting=value)
        ).is_success

    assert client.put(membership, headers=guest).is_success
    assert client.put(membership, headers=other).is_success
    assert not allowed() and post(guest).status_code == 403
    assert (
        client.put(role, headers=guest, json={"role": "moderator"}).status_code == 403
    )
    assert client.put(role, headers=owner, json={"role": "moderator"}).is_success
    assert allowed() and post(guest).is_success
    assert (
        client.put(
            path + f"/members/{other_id}", headers=guest, json={"role": "moderator"}
        ).status_code
        == 403
    )
    assert (
        client.put(
            path + f"/members/{oid}", headers=owner, json={"role": "blocked"}
        ).status_code
        == 403
    )
    mode("owner")
    assert not allowed() and post(guest).status_code == 403
    pid = post(owner).json()["id"]
    assert client.post(
        f"/posts/{pid}/comments", headers=guest, json={"text": "Ок"}
    ).is_success
    assert client.delete(membership, headers=guest).is_success
    assert client.put(membership, headers=guest).is_success
    mode("staff")
    assert not allowed()
    mode("all")
    assert allowed()
    assert client.put(role, headers=owner, json={"role": "blocked"}).is_success
    assert client.delete(membership, headers=guest).is_success
    assert client.put(membership, headers=guest).is_success
    assert not allowed() and post(guest).status_code == 403 and post(other).is_success
    assert client.put(role, headers=owner, json={"role": "member"}).is_success
    assert allowed() and post(guest).is_success
    assert client.delete(path, headers=owner).is_success


def test_swagger_contract():
    import json
    from export_spec import destination

    spec = client.get("/openapi.json").json()
    assert spec == json.loads(destination.read_text(encoding="utf-8"))
    assert client.get("/docs").is_success
    operations = [op for methods in spec["paths"].values() for op in methods.values()]
    assert len(operations) == 33
    for path, methods in spec["paths"].items():
        for op in methods.values():
            assert op["tags"] and op["summary"]
            if path not in ("/register", "/verify", "/login"):
                assert op["security"] == [{"HTTPBearer": []}]
                assert "401" in op["responses"]
            for code, response in op["responses"].items():
                if code == "204":
                    assert "content" not in response
                else:
                    assert response["content"]["application/json"]["schema"]


def test_smtpbz_https(monkeypatch):
    import delivery
    import httpx

    monkeypatch.setenv("NIVO_ENV", "production")
    monkeypatch.setenv("SMTPBZ_API_KEY", "test-only")

    def send(url, *, headers, files, **options):
        assert url == "https://api.smtp.bz/v1/smtp/send"
        assert headers["Authorization"] == "test-only"
        assert files["to"] == (None, "user@example.org")
        assert files["from"] == (None, "login@nivoapp.space")
        assert "028412" in files["text"][1] and "028412" in files["html"][1]
        return httpx.Response(200, request=httpx.Request("POST", url))

    monkeypatch.setattr(delivery.httpx, "post", send)
    delivery.deliver("user@example.org", "028412")

    def offline(*args, **kwargs):
        raise httpx.ConnectError("unavailable")

    monkeypatch.setattr(delivery.httpx, "post", offline)
    with pytest.raises(core.HTTPException) as error:
        delivery.deliver("user@example.org", "028412")
    assert error.value.status_code == 503


def test_registration_paused(monkeypatch):
    monkeypatch.setenv("NIVO_MAIL_DISABLED", "1")
    data = dict(email=f"{uuid4()}@example.org", password="test-pass")
    assert client.post("/register", json=data).status_code == 503
    assert not codes
    assert client.post("/login", json=data).status_code == 401


def test_temporary_gmail(monkeypatch):
    import base64
    import delivery
    import hmac
    import httpx
    import json

    secret = "a" * 64
    monkeypatch.setenv("NIVO_GMAIL_SECRET", secret)
    monkeypatch.setenv("NIVO_GMAIL_URL", "https://script.google.com/macros/s/test/exec")
    monkeypatch.setenv("NIVO_GMAIL_UNTIL", "500")
    monkeypatch.setattr(delivery, "time", type("Clock", (), {"time": lambda: 400}))
    result = "sent"

    def handler(request):
        if request.method == "POST":
            body = json.loads(request.content)
            signature = hmac.digest(secret.encode(), body["payload"].encode(), "sha256")
            assert base64.b64decode(body["signature"]) == signature
            assert json.loads(body["payload"])["code"] == "001234"
            return httpx.Response(
                302, headers={"location": "https://script.googleusercontent.com/result"}
            )
        return httpx.Response(200, text=result)

    client = httpx.Client
    monkeypatch.setattr(
        delivery.httpx,
        "Client",
        lambda **kw: client(transport=httpx.MockTransport(handler)),
    )
    assert delivery.temporary_gmail("user@example.org", "001234")
    result = "limit"
    with pytest.raises(core.HTTPException):
        delivery.temporary_gmail("user@example.org", "001234")
    monkeypatch.setenv("NIVO_GMAIL_UNTIL", "400")
    assert not delivery.temporary_gmail("user@example.org", "001234")


def test_mail_provider_switch(monkeypatch):
    import delivery
    import httpx

    monkeypatch.setenv("NIVO_ENV", "production")
    monkeypatch.setenv("SMTPBZ_API_KEY", "test-only")
    monkeypatch.setenv("NIVO_GMAIL_UNTIL", "500")
    monkeypatch.setenv("NIVO_GMAIL_SECRET", "a" * 64)
    monkeypatch.setenv("NIVO_GMAIL_URL", "https://script.google.com/macros/s/test/exec")
    monkeypatch.setattr(delivery, "time", type("Clock", (), {"time": lambda: 400}))
    calls = []

    def gmail(request):
        calls.append(request.url.host)
        return httpx.Response(200, text="sent")

    def smtpbz(url, **kwargs):
        calls.append(httpx.URL(url).host)
        return httpx.Response(200, request=httpx.Request("POST", url))

    client = httpx.Client
    monkeypatch.setattr(
        delivery.httpx,
        "Client",
        lambda **kw: client(transport=httpx.MockTransport(gmail)),
    )
    monkeypatch.setattr(delivery.httpx, "post", smtpbz)
    delivery.deliver("user@example.org", "123456")
    monkeypatch.setenv("NIVO_GMAIL_UNTIL", "0")
    delivery.deliver("user@example.org", "234567")
    monkeypatch.setenv("NIVO_GMAIL_UNTIL", "400")
    delivery.deliver("user@example.org", "345678")
    assert calls == ["script.google.com", "api.smtp.bz", "api.smtp.bz"]
