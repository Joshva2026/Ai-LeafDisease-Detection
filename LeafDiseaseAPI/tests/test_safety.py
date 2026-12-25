import io
import os
import secrets
import time

from PIL import Image
import pytest


def photo(fmt="PNG"):
    output = io.BytesIO()
    Image.new("RGB", (48, 48), "green").save(output, fmt)
    output.seek(0)
    return output


@pytest.mark.parametrize("reason", ["type", "pixels", "corrupt", "size"])
def test_rejected_before_loading(api_client, app_module, monkeypatch, tmp_path, reason):
    monkeypatch.setattr(app_module, "UPLOAD_FOLDER", str(tmp_path))
    monkeypatch.setattr(app_module, "_load_model", lambda: pytest.fail("unexpected load"))
    stream = photo("JPEG" if reason == "type" else "PNG")
    if reason == "pixels":
        monkeypatch.setattr(app_module.images, "MAX_PIXELS", 100)
    if reason == "corrupt":
        stream = io.BytesIO(b"unreadable")
    if reason == "size":
        monkeypatch.setitem(app_module.app.config, "MAX_CONTENT_LENGTH", 64)
    response = api_client.post("/predict", data={"image": (stream, "leaf.png")})
    assert response.status_code == (413 if reason == "size" else 400)
    assert not response.json["success"] and response.headers["X-Request-ID"]
    assert not list(tmp_path.iterdir())


def test_result_lifetime_and_privacy(api_client, app_module, monkeypatch, tmp_path):
    monkeypatch.setattr(app_module, "UPLOAD_FOLDER", str(tmp_path))
    monkeypatch.setattr(app_module, "is_likely_leaf", lambda img: (True, ""))
    api_client.set_probs([.98, .01, .01])
    response = api_client.post("/predict", data={"image": (photo(), "private.png")})
    url = response.json["original_url"]
    assert "private" not in url
    result = api_client.get(url)
    assert result.status_code == 200 and "no-store" in result.headers["Cache-Control"]
    name = url.split("/")[-1]
    encoded = "/api/image/get_base64/" + name
    assert api_client.get(encoded).json["success"]
    past = time.time() - 3601
    os.utime(tmp_path / name, (past, past))
    assert api_client.get(encoded).status_code == api_client.get(url).status_code == 404
    assert not (tmp_path / name).exists()


@pytest.mark.parametrize("status", [False, True])
def test_cors_allowlist(api_client, status):
    origin = "https://localhost" if status else "https://unconfigured.invalid"
    res = api_client.options("/predict", headers={"Origin": origin, "Access-Control-Request-Method": "POST"})
    assert (res.headers.get("Access-Control-Allow-Origin") == origin) is status


def test_profile_owner_and_chat(api_client):
    auth = {"username": secrets.token_hex(5), "password": secrets.token_urlsafe(18) + "aZ2!"}
    assert api_client.post("/api/auth/register", json=auth).status_code == 200
    result = api_client.post("/api/auth/login", json=auth)
    assert "password" not in result.text and "no-store" in result.headers["Cache-Control"]
    headers = {"Authorization": "Bearer " + result.json["token"]}
    for name, status in [(auth["username"], 200), ("different-user", 401)]:
        r = api_client.post("/api/auth/update", headers=headers, json={"username": name, "location": "Test"})
        assert r.status_code == status
    assert api_client.post("/api/chat", json={}).status_code == 401
    assert api_client.post("/api/chat", headers=headers, json={"history": [None]}).status_code == 400


def test_wrong_json_shape(api_client):
    assert api_client.post("/api/auth/login", json=["invalid"]).status_code == 400


@pytest.mark.parametrize("value", ["edge-A_1.2", "bad id", "x" * 65])
def test_request_id_propagation(api_client, value):
    result = api_client.get("/health", headers={"X-Request-ID": value})
    actual = result.headers["X-Request-ID"]
    if value == "edge-A_1.2":
        assert actual == value
    else:
        assert actual != value and len(actual) == 32


def test_timeout_names(app_module, monkeypatch):
    monkeypatch.delenv("INFERENCE_TIMEOUT_SECONDS", raising=False)
    monkeypatch.setenv("INFERENCE_TIMEOUT_S", "12")
    assert app_module._inference_timeout() == 12
    monkeypatch.setenv("INFERENCE_TIMEOUT_SECONDS", "18")
    assert app_module._inference_timeout() == 18
