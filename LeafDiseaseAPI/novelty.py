"""Screen photographs against a fixed reference bank; not a species classifier."""
import hashlib
import json
from pathlib import Path
import numpy as np

MIN_SIMILARITY = 0.51  # Existing development threshold, not field-calibrated.
BANK = Path(__file__).with_name("registry") / "leaf_features.npz"
LABELS = BANK.with_name("leaf_reference_labels.json")
with np.load(BANK, allow_pickle=False) as data:
    _references = data["features"].astype(np.float32)


def _load_crops():
    meta = json.loads(LABELS.read_text(encoding="utf-8"))
    if hashlib.sha256(BANK.read_bytes()).hexdigest() != meta["bank_sha256"]:
        raise ValueError("Reference labels do not match feature bank")
    labels = meta["labels"]
    if len(labels) != len(_references) or not all(isinstance(v, str) and "___" in v for v in labels):
        raise ValueError("Invalid reference labels")
    return np.array([label.split("___", 1)[0] for label in labels])


_crops = _load_crops()


def development_disagreement_margin(references, crops):
    """95th percentile leave-one-out other-crop minus same-crop nearest gap.

    Uses the positive development bank only, excluding each query itself. This
    is not independent calibration or a validated false reject rate.
    """
    similarities = references @ references.T
    np.fill_diagonal(similarities, -np.inf)
    gaps = []
    for i, crop in enumerate(crops):
        same = crops == crop
        if same.sum() < 3 or not (~same).any():
            continue
        gaps.append(float(similarities[i, ~same].max() - similarities[i, same].max()))
    if not gaps:
        raise ValueError("No eligible crop development examples")
    return max(0.0, float(np.quantile(gaps, .95)))


CROP_GAP = development_disagreement_margin(_references, _crops)


def reference_support(embedding, predicted_class=None):
    vector = np.asarray(embedding, dtype=np.float32).reshape(1280)
    norm = np.linalg.norm(vector)
    if not np.isfinite(norm) or norm == 0:
        return {"accepted": False, "reason": "invalid_embedding", "similarity": None, "crop_checked": False}
    scores = _references @ (vector / norm)
    nearest = float(scores.max())
    result = {"accepted": nearest >= MIN_SIMILARITY, "reason": None if nearest >= MIN_SIMILARITY else "unfamiliar_leaf",
              "similarity": nearest, "crop_checked": False}
    # Do not penalize crops underrepresented or absent from this bank.
    crop = (predicted_class or "").split("___", 1)[0]
    same = _crops == crop
    if result["accepted"] and same.sum() >= 3 and (~same).any():
        gap = float(scores[~same].max() - scores[same].max())
        result.update(crop_checked=True, crop_gap=gap)
        if gap > CROP_GAP:
            result.update(accepted=False, reason="crop_reference_disagreement")
    return result


def resembles_leaf(embedding):
    """Compatibility helper for global similarity checks."""
    return reference_support(embedding)["accepted"]
