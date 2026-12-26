"""Rebuild the reference bank from hash-named PlantDoc files and a local FP32 export.

Run from LeafDiseaseAPI with PYTHONPATH=. python experiments/reference_bank.py
ARTIFACT_DIR PHOTO_DIR NEW_OUTPUT.npz. No model is trained or changed.
"""
import hashlib
import json
from pathlib import Path
import sys

import numpy as np

import images
from lite import LiteModel


def build(directory, photos, output):
    data = json.loads(Path(__file__).with_name("plantdoc.json").read_text())
    model = LiteModel(directory, "model/leaf_disease_model.keras")
    features = []
    for record in data:
        path = photos / record["file"]
        if hashlib.sha256(path.read_bytes()).hexdigest() != path.stem:
            raise ValueError(f"Unexpected reference image {path.name}")
        with path.open("rb") as stream:
            image = images.decode(stream, path.suffix)
        batch = np.asarray(image.resize((224, 224)), dtype=np.float32)[None] / 255
        vector = model.evaluate_leaf(batch)[2]
        features.append(vector / np.linalg.norm(vector))
    features = np.stack(features)
    scores = np.max(features[:40] @ features[40:].T, axis=1)
    print("Calibration fifth percentile", np.quantile(scores, 0.05))
    with output.open("xb") as dest:
        np.savez_compressed(dest, features=features[40:].astype("float16"))


if __name__ == "__main__":
    build(*map(Path, sys.argv[1:]))
