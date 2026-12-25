"""Screen for photographs far from reference leaves. This cannot identify species."""
from pathlib import Path

import numpy as np

# Conservative margin below the fifth percentile (0.541) on 40 calibration
# leaves. See the release report for sampling, attribution and limitations.
MIN_SIMILARITY = 0.51
BANK = Path(__file__).with_name("registry") / "leaf_features.npz"
with np.load(BANK, allow_pickle=False) as data:
    _references = data["features"].astype(np.float32)


def resembles_leaf(embedding):
    vector = np.asarray(embedding, dtype=np.float32).reshape(1280)
    norm = np.linalg.norm(vector)
    if not np.isfinite(norm) or norm == 0:
        return False
    return bool(np.max(_references @ (vector / norm)) >= MIN_SIMILARITY)
