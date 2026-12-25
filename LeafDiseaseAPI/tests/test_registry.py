import json
import os

from registry import ClassRegistry, load_registry

BACKEND_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LABEL_FILE = os.path.join(BACKEND_DIR, "model", "class_names.json")


def test_registry_matches_model_label_file_exactly():
    with open(LABEL_FILE, encoding="utf-8") as f:
        trained_labels = json.load(f)
    assert ClassRegistry().ids == trained_labels


def test_registry_has_38_unique_trained_classes():
    reg = ClassRegistry()
    assert len(reg.ids) == 38
    assert len(set(reg.ids)) == 38


def test_common_rust_uses_trained_label_and_legacy_alias_resolves():
    reg = ClassRegistry()
    assert "Corn_(maize)___Common_rust_" in reg.ids
    assert reg.canonical("Corn_(maize)___Common_rust") == "Corn_(maize)___Common_rust_"


def test_describe_splits_plant_and_condition_and_flags_healthy():
    reg = ClassRegistry()
    healthy = reg.describe("Apple___healthy")
    assert healthy["plant"] == "Apple"
    assert healthy["healthy"] is True
    assert healthy["condition"] == "Healthy"

    disease = reg.describe("Potato___Late_blight")
    assert disease["healthy"] is False
    assert disease["condition"] == "Late blight"
    assert disease["weak_class"] is True


def test_untrained_entries_are_excluded():
    data = load_registry()
    data["classes"].append({"id": "Future___Not_trained_yet", "status": "planned"})
    reg = ClassRegistry(data)
    assert "Future___Not_trained_yet" not in reg.ids
    assert len(reg.ids) == 38


def test_payload_reports_version_and_count():
    payload = ClassRegistry().as_api_payload()
    assert payload["registry_version"] == load_registry()["registry_version"]
    assert payload["count"] == len(payload["classes"]) == 38
