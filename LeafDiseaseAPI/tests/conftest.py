"""Shared test setup.

The real TensorFlow model is not needed for these tests. The Flask app is
imported with temporary upload and database paths, and a stub model is
injected by the `api_client` fixture.
"""
import os
import sys
import tempfile
import secrets

import pytest

BACKEND_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

_TMP = tempfile.mkdtemp(prefix="leafguard-test-")
os.environ["UPLOAD_FOLDER"] = os.path.join(_TMP, "uploads")
os.environ["DATABASE_PATH"] = os.path.join(_TMP, "test.db")
os.environ["LEAFGUARD_DATABASE_URL"] = ""
os.environ["LEAFGUARD_REQUIRE_PERSISTENT_DB"] = "0"
os.environ["LEAFGUARD_SECRET"] = secrets.token_hex(32)
os.chdir(BACKEND_DIR)  # app.py resolves model/ and registry paths from the working directory


class StubModel:
    """Stands in for the Keras model: returns a fixed softmax vector."""

    def __init__(self, probs):
        import numpy as np
        self._probs = np.asarray(probs, dtype="float32")[None, :]

    def predict(self, _batch, verbose=0):
        return self._probs


@pytest.fixture(scope="session")
def app_module():
    import numpy as np
    from PIL import Image
    import cv2
    import app as backend

    # predict() reads these module globals, which are normally set by _load_model().
    backend.np = np
    backend.Image = Image
    backend.cv2 = cv2
    backend.grad_model = None  # Grad-CAM is skipped; the route tolerates this
    return backend


@pytest.fixture
def api_client(app_module):
    app_module.app.config["TESTING"] = True
    # Isolate per-IP rate limits between independent test scenarios.
    app_module.limiter.reset()
    app_module.model = None

    def set_probs(probs):
        app_module.model = StubModel(probs)

    client = app_module.app.test_client()
    client.set_probs = set_probs
    yield client
    app_module.model = None


@pytest.fixture
def class_ids(app_module):
    return list(app_module.class_names)
