"""Opt-in, single-worker LiteRT backbone with the original float classification head."""
import hashlib
import json
from pathlib import Path

import numpy as np

SOURCE = "ce15074d9295b68d016af5d3f2dd1ae4a33b73a23d9346b3e01b6fd14148f658"


def classify(features, h):
    """Run Conv_1_bn through softmax and differentiate the winning probability."""
    u = features * h['scale'] + h['bias']
    embedding = u.clip(0, 6).mean((0, 1))
    a = (embedding @ h['w0'] + h['b0']).clip(0)
    b = (a @ h['w1'] + h['b1']).clip(0)
    logits = b @ h['w2'] + h['b2']
    p = np.exp(logits - logits.max())
    p /= p.sum()
    i = p.argmax()
    gradient = -p * p[i]
    gradient[i] += p[i]
    gradient = (h['w2'] @ gradient) * (b > 0)
    gradient = (h['w1'] @ gradient) * (a > 0)
    # Global average pooling contributes 1/N. Grad-CAM averages again spatially.
    active = ((u > 0) & (u < 6)).mean((0, 1), dtype=np.float32)
    pooled = (h['w0'] @ gradient) * h['scale'] * active / np.prod(u.shape[:2]).item()
    heat = (features @ pooled).clip(0)
    if heat.max() > 0:
        heat /= heat.max()
    if not (np.isfinite(p).all() and np.isfinite(heat).all()):
        raise ValueError("Non-finite LiteRT output")
    return p[None, :], heat, embedding


class LiteModel:
    def __init__(self, directory, source):
        root = Path(directory)
        manifest = json.loads((root / "manifest.json").read_text())
        if manifest["source"] != SOURCE or hashlib.sha256(Path(source).read_bytes()).hexdigest() != SOURCE:
            raise ValueError("Source model mismatch")
        for name in ("fp32.tflite", "head.npz"):
            if hashlib.sha256((root / name).read_bytes()).hexdigest() != manifest["files"][name]:
                raise ValueError("Corrupt LiteRT export")
        with np.load(root / "head.npz", allow_pickle=False) as head:
            self.head = dict(head)
        from ai_edge_litert.interpreter import Interpreter
        self.engine = Interpreter(model_path=str(root / "fp32.tflite"), num_threads=1)
        self.engine.allocate_tensors()
        self.input, = self.engine.get_input_details()
        self.output, = self.engine.get_output_details()
        self.infer(np.zeros((1, 224, 224, 3), dtype=np.float32))

    def evaluate_leaf(self, batch):
        self.engine.set_tensor(self.input["index"], np.asarray(batch, dtype=np.float32))
        self.engine.invoke()
        features = self.engine.get_tensor(self.output["index"])
        if features.shape != (1, 7, 7, 1280):
            raise ValueError("Unexpected LiteRT feature dimensions")
        return classify(features[0], self.head)

    def infer(self, batch):
        probabilities, cam, _ = self.evaluate_leaf(batch)
        if probabilities.shape != (1, 38):
            raise ValueError("Unexpected classifier size")
        return probabilities, cam
