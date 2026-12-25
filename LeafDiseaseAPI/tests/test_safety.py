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


def test_production_secret_fail_closed(app_module, monkeypatch):
    monkeypatch.setattr(app_module, "PRODUCTION", True)
    monkeypatch.delenv("LEAFGUARD_SECRET", raising=False)
    with pytest.raises(RuntimeError, match="LEAFGUARD_SECRET"):
        app_module._load_signing_key()


def test_production_cors(app_module):
    origins = app_module.cors_origins(" https://example.com/ ", True)
    assert "https://example.com" in origins and "https://localhost" in origins
    for invalid in ("*", "http://example.com", "https://*.example.com", "https://example.com/foo"):
        with pytest.raises(ValueError):
            app_module.cors_origins(invalid, True)


def test_ai_payload_budget(api_client, app_module):
    headers = {"Authorization": "Bearer " + app_module.issue_token("fixture")}
    res = api_client.post("/api/chat", headers=headers, json={"message": "x" * 131072})
    assert res.status_code == 413
    assert "no-store" in res.headers["Cache-Control"]


def test_readiness(api_client, app_module, monkeypatch):
    assert api_client.get("/ready").status_code == 200
    monkeypatch.setattr(app_module, "_model_load_error", "private detail")
    response = api_client.get("/ready")
    assert response.status_code == 503 and "private detail" not in response.text
    assert api_client.get("/health").status_code == 200


def test_leaf_distance(app_module):
    import novelty
    import numpy as np
    assert novelty.resembles_leaf(novelty._references[0])
    assert not novelty.resembles_leaf(np.zeros(1280))
    assert not novelty.resembles_leaf(np.full(1280, np.nan))
    assert not novelty.resembles_leaf(-novelty._references[0])


def test_unfamiliar_embedding_cannot_be_overridden_by_confidence(api_client, app_module, monkeypatch, tmp_path):
    import numpy as np
    monkeypatch.setattr(app_module, "UPLOAD_FOLDER", str(tmp_path))
    monkeypatch.setattr(app_module, "is_likely_leaf", lambda img: (True, ""))
    api_client.set_probs([1.0])
    monkeypatch.setattr(app_module, "_predict_features", lambda batch: (np.ones((1,1)), None, np.zeros(1280)))
    res = api_client.post("/predict", data={"image": (photo(), "photo.png")})
    assert res.status_code == 400 and "leaf examples" in res.json["error"]
    assert not list(tmp_path.iterdir())


def test_translation_rate_limit_stops_fanout(monkeypatch):
    from services import google_translate as translation
    calls = []

    def limited(*args, **kwargs):
        calls.append(1)
        return None, "HTTP 429"

    monkeypatch.setattr(translation, "google_translate", limited)
    result, failed, _ = translation.translate_report_to_tamil({"steps": ["item"] * 10})
    assert result is None and failed == ["steps"] and len(calls) == 1


def test_tiff_not_accepted_as_jpeg(api_client):
    response = api_client.post("/predict", data={"image": (photo("TIFF"), "photo.jpg")})
    assert response.status_code == 400
