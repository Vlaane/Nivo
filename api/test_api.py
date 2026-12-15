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
