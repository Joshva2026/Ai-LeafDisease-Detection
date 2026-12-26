"""Open-set screening helpers. Softmax tiers are not calibrated probabilities."""
import math
import numpy as np


def probability_assessment(probs):
    """Validate model values and preserve existing confidence thresholds.

    The production loader verifies the 38-class dimensionality independently.
    """
    vector = np.asarray(probs, dtype=np.float64)
    if vector.ndim != 1 or not 2 <= len(vector) <= 38:
        raise ValueError("Unexpected probability vector")
    if (not np.isfinite(vector).all() or np.any(vector < 0) or np.any(vector > 1)
            or not math.isclose(float(vector.sum()), 1.0, abs_tol=0.01)):
        raise ValueError("Invalid probability distribution")
    ranked = np.argsort(vector)[::-1][:3]
    confidence = round(float(vector[ranked[0]] * 100), 2)
    margin = float((vector[ranked[0]] - vector[ranked[1]]) * 100)
    tier = "High" if confidence >= 85 else "Medium" if confidence >= 65 else "Low"
    reason = "low_confidence" if confidence < 50 else "ambiguous" if confidence < 60 and margin < 7.5 else None
    # Report-only diagnostic; do not threshold entropy without independent data.
    positive = vector[vector > 0] / vector.sum()
    entropy = float(-(positive * np.log(positive)).sum() / np.log(len(vector)))
    return {"indices": ranked, "confidence": confidence, "tier": tier,
            "margin": margin, "entropy": entropy, "reason": reason}
