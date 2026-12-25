"""Versioned class registry for LeafGuard.

The registry is the single backend source of truth for which disease classes the
released model predicts. Index order equals the model's output index.
Only classes listed with status "trained" are returned by the API.
"""
import json
import os

_BASE_DIR = os.path.dirname(os.path.abspath(__file__))
REGISTRY_PATH = os.path.join(_BASE_DIR, "registry", "class_registry.json")


def load_registry(path=REGISTRY_PATH):
    with open(path, encoding="utf-8") as f:
        return json.load(f)


def _split(class_id):
    parts = class_id.split("___")
    plant = parts[0].replace("_", " ").strip()
    condition = parts[1].replace("_", " ").strip() if len(parts) > 1 else ""
    return plant, condition


def build_index(registry):
    """Return (ordered class ids, alias -> canonical id map)."""
    ids = []
    aliases = {}
    for entry in registry["classes"]:
        if entry.get("status") != "trained":
            continue
        ids.append(entry["id"])
        for alias in entry.get("aliases", []):
            aliases[alias] = entry["id"]
    return ids, aliases


def describe(class_id, entry=None):
    plant, condition = _split(class_id)
    healthy = "healthy" in condition.lower()
    out = {
        "id": class_id,
        "plant": plant,
        "condition": "Healthy" if healthy else condition,
        "healthy": healthy,
    }
    if entry:
        out["weak_class"] = bool(entry.get("weak_class", False))
    return out


class ClassRegistry:
    def __init__(self, registry=None):
        self.data = registry or load_registry()
        self.version = self.data["registry_version"]
        self.ids, self.aliases = build_index(self.data)
        self._entries = {e["id"]: e for e in self.data["classes"]}

    def canonical(self, class_id):
        """Map a legacy or alias label to the trained id, or return it unchanged."""
        return self.aliases.get(class_id, class_id)

    def describe(self, class_id):
        cid = self.canonical(class_id)
        return describe(cid, self._entries.get(cid))

    def as_api_payload(self):
        return {
            "registry_version": self.version,
            "count": len(self.ids),
            "classes": [self.describe(cid) for cid in self.ids],
        }
