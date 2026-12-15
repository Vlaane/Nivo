from fastapi.testclient import TestClient
from main import app
from uuid import uuid4

client = TestClient(app)


def account():
    data = dict(email=f"{uuid4()}@example.org", password="test-pass")
    result = client.post("/register", json=data)
    assert result.status_code == 201, result.text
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
    profile = dict(name="Анна", bio="Калининград")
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
    fid = client.post("/friends", headers=b, json=dict(email=data["email"])).json()[
        "id"
    ]
    assert client.put(f"/friends/{fid}", headers=b).status_code == 403
    assert client.get("/feed", headers=b).json() == []
    assert client.get("/friends", headers=a).json()[0]["incoming"]
    assert client.put(f"/friends/{fid}", headers=a).is_success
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
