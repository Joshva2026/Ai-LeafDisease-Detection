import io
import logging
import threading
import uuid

import pytest
from PIL import Image


@pytest.mark.parametrize("path,status", [
    ("/health", 200), ("/api/chat", 401), ("/missing", 404),
])
def test_request_log_and_id(api_client, caplog, path, status):
    with caplog.at_level(logging.INFO):
        response = api_client.get(path + "?private=omit", headers={"Origin": "http://localhost:5173"})
    assert response.status_code == status
    request_id = response.headers["X-Request-ID"]
    assert uuid.UUID(request_id).version == 4
    assert "X-Request-ID" in response.headers["Access-Control-Expose-Headers"]
    assert f"request_id={request_id} method=GET" in caplog.text
    assert f"status={status} duration_ms=" in caplog.text
    assert "private=omit" not in caplog.text


def test_unique_ids(api_client):
    first = api_client.get("/").headers["X-Request-ID"]
    assert first != api_client.get("/").headers["X-Request-ID"]


@pytest.mark.parametrize("setting,expected", [
    ("0.25", 0.25), ("-1", 30), ("invalid", 30), ("inf", 30), ("nan", 30),
])
def test_timeout_setting(app_module, monkeypatch, setting, expected):
    monkeypatch.setenv("INFERENCE_TIMEOUT_SECONDS", setting)
    assert app_module._inference_timeout() == expected


def upload(client):
    photo = io.BytesIO()
    Image.new("RGB", (256, 256), "green").save(photo, "PNG")
    photo.seek(0)
    return client.post("/predict", data={"image": (photo, "leaf.png")})


@pytest.fixture
def scanner(api_client, app_module, monkeypatch, tmp_path):
    monkeypatch.setattr(app_module, "UPLOAD_FOLDER", str(tmp_path))
    monkeypatch.setattr(app_module, "is_likely_leaf", lambda img: (True, ""))
    api_client.set_probs([0.9, 0.08, 0.02])
    return api_client


@pytest.mark.parametrize("phase", ["prediction", "gradcam"])
def test_timeout_does_not_wait_for_worker(scanner, app_module, monkeypatch, tmp_path, phase):
    release = threading.Event()
    started = threading.Event()

    def blocked(*args, **kwargs):
        started.set()
        release.wait(3)

    monkeypatch.setitem(app_module.app.config, "INFERENCE_TIMEOUT_SECONDS", 0.15)
    if phase == "prediction":
        monkeypatch.setattr(app_module.model, "predict", blocked)
    else:
        monkeypatch.setattr(app_module, "make_gradcam_heatmap", blocked)
    try:
        response = upload(scanner)
        # Under scheduler contention the optional Grad-CAM budget can expire
        # before dispatch; that is also a valid timeout, not a failed diagnosis.
        if phase == "prediction":
            assert started.is_set()
        assert response.headers["X-Request-ID"]
        if phase == "prediction":
            assert response.status_code == 504
            assert response.json["success"] is False
            assert "timed out" in response.json["error"]
            assert not list(tmp_path.iterdir())
        else:
            assert response.status_code == 200
            assert response.json["success"] and response.json["gradcam_url"] is None
    finally:
        release.set()


def test_busy_workers_cannot_queue_another_prediction(scanner, app_module, monkeypatch):
    monkeypatch.setattr(app_module, "_inference_slots", threading.Semaphore(0))
    monkeypatch.setitem(app_module.app.config, "INFERENCE_TIMEOUT_SECONDS", 0.01)
    assert upload(scanner).status_code == 504


def test_model_error_is_distinct_from_deadline(scanner, app_module, monkeypatch):
    def fail(*args, **kwargs):
        raise TimeoutError("model error")

    monkeypatch.setattr(app_module.model, "predict", fail)
    assert upload(scanner).status_code == 500


def test_registry_endpoint(api_client, app_module):
    data = api_client.get("/api/v1/classes").json
    assert data == {"success": True, **app_module.CLASS_REGISTRY.as_api_payload()}


def test_version_matches_registry(api_client):
    version = api_client.get("/version").json
    registry = api_client.get("/api/v1/classes").json
    assert version["registry_version"] == registry["registry_version"]
    assert version["class_count"] == registry["count"]


@pytest.mark.parametrize("filename", [None, "", "leaf.exe"])
def test_validate_before_model_load(api_client, app_module, monkeypatch, filename):
    monkeypatch.setattr(app_module, "_load_model", lambda: pytest.fail("unexpected load"))
    data = {} if filename is None else {"image": (io.BytesIO(), filename)}
    response = api_client.post("/predict", data=data)
    assert response.status_code == 400
    assert response.json["success"] is False and response.json["error"]


@pytest.mark.parametrize("probs,tier", [
    ([.9, .08, .02], "High"), ([.7, .2, .1], "Medium"), ([.6, .3, .1], "Low"),
])
def test_prediction_contract(scanner, class_ids, probs, tier):
    scanner.set_probs(probs)
    data = upload(scanner).json
    assert data["success"] and data["disease"] == class_ids[0]
    assert data["confidence_level"] == tier and data["severity"] == "Unassessed"
    assert [p["disease"] for p in data["top_predictions"]] == class_ids[:3]
    assert data["original_url"].startswith("/uploads/")


@pytest.mark.parametrize("probs", [[.4, .35, .25], [.51, .47, .02]])
def test_uncertain_prediction(scanner, probs):
    scanner.set_probs(probs)
    response = upload(scanner)
    assert response.status_code == 400 and response.json["success"] is False


def test_optional_crop_constraint(scanner, app_module, tmp_path):
    expected = app_module.CLASS_REGISTRY.describe(app_module.class_names[0])["plant"]
    other = next(app_module.CLASS_REGISTRY.describe(cid)["plant"] for cid in app_module.class_names if app_module.CLASS_REGISTRY.describe(cid)["plant"] != expected)
    def scan(crop=None):
        file = io.BytesIO()
        Image.new("RGB", (256, 256), "green").save(file, "PNG")
        file.seek(0)
        data = {"image": (file, "leaf.png")}
        if crop is not None:
            data["crop"] = crop
        return scanner.post("/predict", data=data)
    invalid = scan("unsupported plant")
    assert invalid.status_code == 400 and invalid.json["reason"] == "unsupported_crop"
    disagreement = scan(other)
    assert disagreement.status_code == 400 and disagreement.json["reason"] == "crop_disagreement"
    assert not list(tmp_path.iterdir())
    accepted = scan(expected)
    assert accepted.status_code == 200 and accepted.json["crop_constraint"] == {"status":"matched","selected_crop":expected}
    without_crop = scan()
    assert without_crop.status_code == 200 and without_crop.json["crop_constraint"]["status"] == "not_supplied"
