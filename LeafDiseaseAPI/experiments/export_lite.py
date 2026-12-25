"""Create isolated LiteRT feature extractors and an exact float classifier head."""
import hashlib
import json
from pathlib import Path
import sys

import numpy as np
import tensorflow as tf

source = Path("model/leaf_disease_model.keras")
sha = hashlib.sha256(source.read_bytes()).hexdigest()
if sha != "ce15074d9295b68d016af5d3f2dd1ae4a33b73a23d9346b3e01b6fd14148f658":
    raise ValueError("Unexpected source model")
out = Path(sys.argv[1])
out.mkdir(exist_ok=False, parents=True)
model = tf.keras.models.load_model(source, compile=False)
features = tf.keras.Model(model.input, model.get_layer("Conv_1").output)
bn = model.get_layer("Conv_1_bn")
gamma, beta, mean, var = bn.get_weights()
scale = gamma / np.sqrt(var + bn.epsilon)
weights = dict(scale=scale, bias=beta-mean*scale)
for i, name in enumerate(["dense", "dense_1", "dense_2"]):
    weights[f"w{i}"], weights[f"b{i}"] = model.get_layer(name).get_weights()
np.savez(out / "head.npz", **weights)
@tf.function(input_signature=[tf.TensorSpec([1,224,224,3], tf.float32)])
def forward(x):
    return features(x, training=False)

from tensorflow.python.framework.convert_to_constants import convert_variables_to_constants_v2
frozen = convert_variables_to_constants_v2(forward.get_concrete_function())
for mode in ["fp32", "fp16", "dynamic"]:
    converter = tf.lite.TFLiteConverter.from_concrete_functions([frozen])
    if mode != "fp32":
        converter.optimizations = [tf.lite.Optimize.DEFAULT]
    if mode == "fp16":
        converter.target_spec.supported_types = [tf.float16]
    (out / (mode + ".tflite")).write_bytes(converter.convert())
    print(mode,flush=True)
files = {p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in out.iterdir()}
(out/"manifest.json").write_text(json.dumps(dict(source=sha, files=files),indent=2))
