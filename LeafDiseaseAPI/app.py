# ==========================================
# app.py : Leaf Disease Detection API
# Production-ready for Render + Vercel deployment
# ==========================================

import os
import sys

# Load .env file FIRST before any other imports
try:
    from dotenv import load_dotenv
    load_dotenv()
except ImportError:
    pass  # python-dotenv not installed, rely on system env vars

# TensorFlow CPU configuration - MUST be set before importing tensorflow
os.environ.setdefault('TF_CPP_MIN_LOG_LEVEL', '2')  # Suppress INFO and WARNING logs
os.environ.setdefault('TF_ENABLE_ONEDNN_OPTS', '0')  # Disable oneDNN optimizations
os.environ.setdefault('CUDA_VISIBLE_DEVICES', '-1')  # Force CPU-only mode

import sys
import re
import sqlite3
import secrets
import uuid
import datetime
import traceback
import logging
import math
import time
from concurrent.futures import ThreadPoolExecutor, wait
from threading import BoundedSemaphore, Lock

from flask import Flask, g, request, jsonify, send_from_directory
from flask_cors import CORS
from itsdangerous import URLSafeTimedSerializer, BadSignature, SignatureExpired
import images
from flask_limiter import Limiter
from flask_limiter.util import get_remote_address

# Lazy TensorFlow import — only load when prediction is actually needed.
# This prevents cold-start failures on serverless platforms (Vercel/Render)
# where the model file may exceed size limits or cause timeouts.
tf = None
np = None
Image = None
cv2 = None
_load_lock = Lock()
model = None
grad_model = None
feature_model = None
combined_model = None
last_conv_layer_name = None
_model_loading = False
_model_load_error = None

app = Flask(__name__)
app.logger.setLevel(os.getenv("LOG_LEVEL", "INFO").upper())
_REQUEST_ID_RE = re.compile(r"[A-Za-z0-9._-]{1,64}")


@app.before_request
def start_request():
    incoming = request.headers.get("X-Request-ID", "")
    g.request_id = incoming if _REQUEST_ID_RE.fullmatch(incoming) else uuid.uuid4().hex
    g.started_at = time.monotonic()


@app.after_request
def log_request(response):
    if request.path.startswith("/api/ai/") or request.path == "/api/chat" or request.endpoint in {"serve_upload", "get_image_base64", "login", "update_profile", "predict"}:
        response.headers["Cache-Control"] = "private, no-store"
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Request-ID"] = g.request_id
    # Log the route template only. Paths and query strings may contain user data.
    app.logger.info(
        "request_id=%s method=%s route=%s status=%d duration_ms=%.1f",
        g.request_id, request.method, request.url_rule or "unmatched",
        response.status_code, (time.monotonic() - g.started_at) * 1000,
    )
    return response


# ── CORS ──────────────────────────────────────────────────────────────────
PRODUCTION = os.getenv("LEAFGUARD_ENV") == "production" or os.getenv("RENDER") == "true"


def cors_origins(configured, production):
    from urllib.parse import urlsplit
    origins = ["https://localhost", "capacitor://localhost"]
    if not production:
        origins.extend(["http://localhost:5173", "http://localhost:4173", "http://localhost"])
    for item in configured.split(","):
        origin = item.strip().rstrip("/")
        if not origin:
            continue
        if origin == "*" and not production:
            return "*"
        url = urlsplit(origin)
        if (not url.hostname or url.username is not None or url.path or url.query or url.fragment
                or url.scheme not in ({"https"} if production else {"https", "http", "capacitor"})
                or re.search(r"[^a-zA-Z0-9.:_-]", url.netloc)):
            raise ValueError("CORS_ORIGINS must contain exact web origins")
        origins.append(origin)
    return origins


CORS(app, expose_headers=["X-Request-ID"], origins=cors_origins(os.getenv("CORS_ORIGINS", ""), PRODUCTION))

# ── Register AI blueprint ─────────────────────────────────────────────────
from routes.ai import ai_bp
app.register_blueprint(ai_bp)

# ── Rate Limiter ──────────────────────────────────────────────────────────
limiter = Limiter(
    get_remote_address,
    app=app,
    default_limits=["100 per minute"],
    storage_uri="memory://"
)

@app.errorhandler(429)
def ratelimit_handler(e):
    return jsonify({
        "success": False,
        "error": "Rate limit exceeded. Please wait a moment before sending more requests."
    }), 429

@app.errorhandler(413)
def request_entity_too_large(e):
    return jsonify({
        "success": False,
        "error": "File too large."
    }), 413

# ── Configuration ─────────────────────────────────────────────────────────
MODEL_PATH = os.getenv("MODEL_PATH", "model/leaf_disease_model.keras")
UPLOAD_FOLDER = os.getenv("UPLOAD_FOLDER", "uploads")
DATABASE_PATH = os.getenv("DATABASE_PATH", "database.db")

# Max content length: 16 MB (override via env if needed)
try:
    app.config["MAX_CONTENT_LENGTH"] = int(os.getenv("MAX_CONTENT_LENGTH", "16777216"))
except ValueError:
    app.config["MAX_CONTENT_LENGTH"] = 16777216

os.makedirs(UPLOAD_FOLDER, exist_ok=True)

# ── Ensure database tables exist ──────────────────────────────────────────
def init_db():
    try:
        conn = sqlite3.connect(DATABASE_PATH)
        cursor = conn.cursor()
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                username TEXT UNIQUE NOT NULL,
                password_hash TEXT NOT NULL,
                location TEXT,
                profile_image TEXT
            )
        """)
        for col_def in ["location TEXT", "profile_image TEXT"]:
            try:
                cursor.execute(f"ALTER TABLE users ADD COLUMN {col_def}")
            except sqlite3.OperationalError:
                pass
        conn.commit()
        conn.close()
        print("[OK] Database initialized")
    except Exception as e:
        if PRODUCTION:
            raise RuntimeError("Account database unavailable") from e
        print(f"[WARN] Database init failed: {e}")

init_db()

# ── Lazy model loader ────────────────────────────────────────────────────
def _load_model():
    """Load the selected runtime lazily on the first eligible prediction."""
    global tf, np, Image, cv2, model, grad_model, feature_model, combined_model, last_conv_layer_name, _model_loading, _model_load_error

    if model is not None:
        return True
    if not _registry_valid:
        _model_load_error = "Class registry does not match model labels"
        return False
    if _model_load_error:
        return False
    if not _load_lock.acquire(blocking=False):
        return False  # Already loading, wait

    _model_loading = True
    try:
        if model is not None:
            return True
        import numpy as np_mod
        from PIL import Image as Image_mod
        import cv2 as cv2_mod

        np = np_mod
        Image = Image_mod
        cv2 = cv2_mod

        if not os.path.exists(MODEL_PATH):
            _model_load_error = f"Model file not found at {MODEL_PATH}"
            print(f"[WARN] {_model_load_error}")
            return False

        if directory := os.getenv("LEAFGUARD_LITE_DIR"):
            from lite import LiteModel
            model = LiteModel(directory, MODEL_PATH)
            return True

        import tensorflow as tf_mod
        tf = tf_mod
        candidate = tf.keras.models.load_model(MODEL_PATH, compile=False)
        if candidate.input_shape != (None, 224, 224, 3) or candidate.output_shape != (None, len(class_names)):
            raise ValueError("Unexpected model input or registry size")
        print(f"[OK] Model loaded from {MODEL_PATH}")

        last_conv_layer_name = _find_last_conv_layer(candidate)
        grad_model = tf.keras.models.Model(
            inputs=candidate.input,
            outputs=[candidate.get_layer(last_conv_layer_name).output, candidate.output]
        )
        feature_model = tf.keras.Model(
            candidate.input, [candidate.output, candidate.get_layer("global_average_pooling2d").output]
        )
        if os.getenv("LEAFGUARD_DEFER_GRADCAM", "true").lower() in {"1", "true", "yes"}:
            combined_model = tf.keras.Model(
                candidate.input, [candidate.get_layer(last_conv_layer_name).output,
                                  candidate.output, candidate.get_layer("global_average_pooling2d").output]
            )
        model = candidate
        print("[OK] Grad-CAM explainability model initialized")
        return True
    except Exception as e:
        _model_load_error = str(e)
        print(f"[WARN] Model loading failed: {e}")
        traceback.print_exc()
        return False
    finally:
        _model_loading = False
        _load_lock.release()

def _find_last_conv_layer(model_obj):
    for layer in reversed(model_obj.layers):
        if isinstance(layer, tf.keras.layers.Conv2D):
            return layer.name
    for layer in reversed(model_obj.layers):
        name = layer.name.lower()
        if 'conv' in name and 'bn' not in name and 'batch' not in name:
            return layer.name
    for layer in reversed(model_obj.layers):
        if len(layer.output_shape) == 4:
            return layer.name
    raise ValueError("No convolutional layer found in the model.")

# ── Class names: from the versioned registry (index = model output order) ──
# The registry replaces the old hard-coded list. It fixes the label
# "Corn_(maize)___Common_rust" -> "Corn_(maize)___Common_rust_", which is the
# label the model was trained and evaluated with.
import json
from registry import ClassRegistry

CLASS_REGISTRY = ClassRegistry()
class_names = CLASS_REGISTRY.ids

def _check_registry_against_model_labels():
    label_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "model", "class_names.json")
    try:
        with open(label_path, encoding="utf-8") as f:
            trained_labels = json.load(f)
    except (OSError, ValueError):
        print("[WARN] Model labels unavailable; inference disabled")
        return False
    if trained_labels != class_names:
        print("[WARN] Class registry does not match model labels; inference disabled")
        return False
    return True

_registry_valid = _check_registry_against_model_labels()

# ── Routes ────────────────────────────────────────────────────────────────

@app.route("/")
def home():
    return jsonify({
        "message": "🌿 Leaf Disease Detection API Running",
        "status": "ok",
        "model_loaded": model is not None,
        "model_path": MODEL_PATH
    })

@app.route("/ready")
@limiter.exempt
def ready():
    # Check prerequisites without forcing a TensorFlow cold start.
    ok = not _model_load_error and os.path.isfile(MODEL_PATH)
    try:
        with db_conn() as conn:
            conn.execute("SELECT id FROM users LIMIT 1")
    except sqlite3.Error:
        ok = False
    return jsonify(ready=ok, model_loaded=model is not None), 200 if ok else 503


@app.route("/health")
@limiter.exempt
def health_check():
    return jsonify({
        "status": "healthy",
        "model_loaded": model is not None,
        "model_loading_error": "Model load failed" if _model_load_error else None
    })

_model_fingerprint = None

def _model_fingerprint_info():
    """Size and SHA-256 of the released model file, computed once and cached."""
    global _model_fingerprint
    if _model_fingerprint is None:
        import hashlib
        info = {"file": MODEL_PATH, "exists": os.path.exists(MODEL_PATH)}
        if info["exists"]:
            digest = hashlib.sha256()
            with open(MODEL_PATH, "rb") as f:
                for chunk in iter(lambda: f.read(1 << 20), b""):
                    digest.update(chunk)
            info["size_bytes"] = os.path.getsize(MODEL_PATH)
            info["sha256"] = digest.hexdigest()
        _model_fingerprint = info
    return _model_fingerprint

@app.route("/version")
def version_info():
    return jsonify({
        "api_version": "1",
        "registry_version": CLASS_REGISTRY.version,
        "class_count": len(class_names),
        "model": _model_fingerprint_info(),
    })

@app.route("/api/v1/classes")
def list_classes():
    return jsonify({"success": True, **CLASS_REGISTRY.as_api_payload()})

# ── Leaf quality gate ────────────────────────────────────────────────────

def is_likely_leaf(img):
    """Validate that the uploaded image is actually a plant leaf."""
    import cv2 as cv2_mod
    import numpy as np_mod

    img_small = img.resize((224, 224))
    img_cv = cv2_mod.cvtColor(np_mod.array(img_small), cv2_mod.COLOR_RGB2BGR)
    gray = cv2_mod.cvtColor(img_cv, cv2_mod.COLOR_BGR2GRAY)

    # 1. Exposure / Luminance
    mean_lum = float(np_mod.mean(gray))
    if mean_lum < 22.0:
        return False, "The image is too dark. Please take a photo with adequate lighting. / படம் மிகவும் இருட்டாக உள்ளது. போதுமான வெளிச்சத்தில் படம் எடுக்கவும்."
    if mean_lum > 248.0:
        return False, "The image is washed out by glare. Please retake the photo without direct flash. / படம் அதிக வெளிச்சமாக உள்ளது."

    # 2. Blur detection
    variance = float(cv2_mod.Laplacian(gray, cv2_mod.CV_64F).var())
    if variance < 25.0:
        return False, "The image is too blurry. Please hold steady and focus on the leaf. / படம் மிகவும் மங்கலாக உள்ளது. தெளிவாகப் படமெடுக்கவும்."

    # 3. Human skin / face detection
    ycrcb = cv2_mod.cvtColor(img_cv, cv2_mod.COLOR_BGR2YCrCb)
    skin_mask = cv2_mod.inRange(ycrcb, np_mod.array([0, 133, 77]), np_mod.array([255, 173, 127]))
    skin_ratio = cv2_mod.countNonZero(skin_mask) / (224 * 224)

    hsv = cv2_mod.cvtColor(img_cv, cv2_mod.COLOR_BGR2HSV)
    lower_green = np_mod.array([25, 35, 35])
    upper_green = np_mod.array([95, 255, 255])
    mask_green = cv2_mod.inRange(hsv, lower_green, upper_green)

    lower_yellow = np_mod.array([14, 70, 50])
    upper_yellow = np_mod.array([35, 255, 255])
    mask_yellow = cv2_mod.inRange(hsv, lower_yellow, upper_yellow)

    lower_dark_brown = np_mod.array([8, 60, 25])
    upper_dark_brown = np_mod.array([24, 255, 160])
    mask_dark_brown = cv2_mod.inRange(hsv, lower_dark_brown, upper_dark_brown)

    mask_plant = cv2_mod.bitwise_or(mask_green, cv2_mod.bitwise_or(mask_yellow, mask_dark_brown))
    total_pixels = 224 * 224
    plant_ratio = cv2_mod.countNonZero(mask_plant) / total_pixels

    if skin_ratio > 0.45 and np_mod.mean(mask_green) < 0.05 and plant_ratio < 0.15:
        return False, "The image appears to contain human skin or a portrait rather than plant foliage. Please photograph only the crop leaf. / இது மனிதர் அல்லது தோல் படமாக உள்ளது. பயிர் இலையை மட்டும் படம் எடுக்கவும்."

    if plant_ratio < 0.06:
        return False, "🌿 No plant foliage detected. Please capture a clear, close-up photo of the affected plant leaf. / 🌿 இது இலை படம் போல தெரியவில்லை. நோய் பாதிக்கப்பட்ட அல்லது ஆரோக்கியமான தாவர இலையை மட்டும் தெளிவாக படம் எடுத்து மீண்டும் முயற்சி செய்யுங்கள்."

    num_labels, labels, stats, centroids = cv2_mod.connectedComponentsWithStats(mask_plant, connectivity=8)
    if num_labels > 1:
        max_area = max(stats[1:, cv2_mod.CC_STAT_AREA])
        if max_area / total_pixels < 0.025:
            return False, "🌿 The detected foliage is too small or scattered. Please position the leaf centrally in the frame. / 🌿 இலை மிகச்சிறியதாக உள்ளது. இலையை மையத்தில் வைத்து தெளிவாக படம் எடுக்கவும்."

    return True, "Valid leaf"

# ── Grad-CAM ─────────────────────────────────────────────────────────────

def make_gradcam_heatmap(img_array, grad_model, pred_index=None):
    if grad_model is None:
        raise ValueError("Missing Grad-CAM model")
    import tensorflow as tf_mod
    with tf_mod.GradientTape() as tape:
        last_conv_layer_output, preds = grad_model(img_array)
        if pred_index is None:
            pred_index = tf_mod.argmax(preds[0])
        class_channel = preds[:, pred_index]
    grads = tape.gradient(class_channel, last_conv_layer_output)
    pooled_grads = tf_mod.reduce_mean(grads, axis=(0, 1, 2))
    last_conv_layer_output = last_conv_layer_output[0]
    heatmap = last_conv_layer_output @ pooled_grads[..., tf_mod.newaxis]
    heatmap = tf_mod.squeeze(heatmap)
    heatmap = tf_mod.maximum(heatmap, 0)
    max_val = tf_mod.math.reduce_max(heatmap)
    if max_val > 0:
        heatmap = heatmap / max_val
    return heatmap.numpy()

def save_and_display_gradcam(img_path, heatmap, cam_path, alpha=0.4):
    import cv2 as cv2_mod
    import numpy as np_mod
    img = cv2_mod.imread(img_path)
    colorized_heatmap = cv2_mod.applyColorMap(np_mod.uint8(255 * heatmap), cv2_mod.COLORMAP_JET)
    colorized_heatmap = cv2_mod.resize(colorized_heatmap, (img.shape[1], img.shape[0]))
    superimposed_img = colorized_heatmap * alpha + img
    superimposed_img = np_mod.clip(superimposed_img, 0, 255).astype(np_mod.uint8)
    if not cv2_mod.imwrite(cam_path, superimposed_img):
        raise OSError("Cannot write heatmap")

# ── Prediction endpoint ──────────────────────────────────────────────────

def _inference_timeout():
    try:
        seconds = float(os.getenv("INFERENCE_TIMEOUT_SECONDS", os.getenv("INFERENCE_TIMEOUT_S", "30")))
    except ValueError:
        seconds = 0
    return seconds if math.isfinite(seconds) and seconds > 0 else 30.0


app.config["INFERENCE_TIMEOUT_SECONDS"] = _inference_timeout()
# A running TensorFlow call cannot be interrupted safely. Hold its slot until
# completion, even after the HTTP response, so no unbounded queue accumulates.
_inference_pool = ThreadPoolExecutor(max_workers=1, thread_name_prefix="inference")
_inference_slots = BoundedSemaphore(1)
_decode_slot = BoundedSemaphore(1)


class InferenceTimeout(Exception):
    pass


def _run_inference(deadline, fn, *args, **kwargs):
    slots = _inference_slots
    remaining = deadline - time.monotonic()
    if remaining <= 0 or not slots.acquire(timeout=remaining):
        raise InferenceTimeout
    try:
        future = _inference_pool.submit(fn, *args, **kwargs)
    except Exception:
        slots.release()
        raise
    future.add_done_callback(lambda _: slots.release())
    done, _ = wait([future], timeout=max(0, deadline - time.monotonic()))
    if not done:
        future.cancel()
        raise InferenceTimeout
    return future.result()


def _predict_features(batch):
    # One forward pass per classification. Keep all model calls inside the
    # existing single-slot worker, including the LiteRT interpreter.
    if hasattr(model, "evaluate_leaf"):
        return model.evaluate_leaf(batch)
    if combined_model is not None:
        from inference_cam import forward_with_tape
        return forward_with_tape(tf, combined_model, batch)
    if feature_model is not None:
        probabilities, embedding = feature_model(batch, training=False)
        return probabilities.numpy(), None, embedding.numpy()
    return model.predict(batch, verbose=0), None, None


@app.route("/predict", methods=["POST"])
@limiter.limit("20 per minute")
def predict():
    # Validate the request before loading the model, so a bad upload gets a 400
    # even when the model is unavailable.
    if "image" not in request.files:
        return jsonify({"success": False, "error": "No image uploaded"}), 400

    file = request.files["image"]
    if file.filename == '':
        return jsonify({"success": False, "error": "No image selected"}), 400

    ext = os.path.splitext(file.filename)[1].lower()
    if ext not in images.FORMATS:
        return jsonify({"success": False, "error": "Unsupported file format. Please upload JPG, PNG, or WEBP."}), 400

    try:
        # Limit simultaneous full-resolution buffers, independently of inference.
        with _decode_slot:
            img = images.decode(file.stream, ext)
    except (OSError, ValueError, SyntaxError, images.Image.DecompressionBombError):
        return jsonify({"success": False, "error": "Invalid or corrupted image file."}), 400

    safe_filename = f"{uuid.uuid4().hex}{ext}"
    filepath = os.path.join(UPLOAD_FOLDER, safe_filename)
    try:
        images.sweep(UPLOAD_FOLDER)
        is_leaf, leaf_msg = is_likely_leaf(img)
        if not is_leaf:
            return jsonify({"success": False, "error": leaf_msg}), 400

        if not _load_model():
            return jsonify({
                "success": False,
                "error": "AI model is not available on this server. Please contact support."
            }), 503

        img_resized = img.resize((224, 224))
        img_array = np.array(img_resized) / 255.0
        img_array = np.expand_dims(img_array, axis=0)

        deadline = time.monotonic() + app.config["INFERENCE_TIMEOUT_SECONDS"]
        prediction, heatmap, embedding = _run_inference(deadline, _predict_features, img_array)
        # Reject unfamiliar photos before accepting any label, however confident.
        support = None
        if embedding is None and (feature_model is not None or combined_model is not None or hasattr(model, "evaluate_leaf")):
            return jsonify(success=False, error="Reference screening unavailable; retry after the model is ready.", reason="missing_embedding"), 503
        if embedding is not None:
            from novelty import reference_support
            support = reference_support(embedding)
            if not support["accepted"]:
                return jsonify(success=False, reason=support["reason"], error=(
                    "This photo does not resemble the supported leaf examples. Try a clear close-up. / "
                    "படம் ஆதரிக்கப்படும் இலை மாதிரிகளுடன் பொருந்தவில்லை. இலையை அருகில் தெளிவாகப் படம் எடுக்கவும்."
                )), 400
        from decision import probability_assessment
        assessment = probability_assessment(prediction[0])
        top_indices = assessment["indices"]
        if support is not None:
            support = reference_support(embedding, class_names[top_indices[0]])
            if not support["accepted"] and os.getenv("LEAFGUARD_CROP_SCREEN", "warn").lower() == "reject":
                return jsonify(success=False, reason=support["reason"], error=(
                    "The predicted crop disagrees with the reference leaf features. Please retake or seek expert advice. / "
                    "கணிக்கப்பட்ட பயிர் இலை மாதிரிகளுடன் பொருந்தவில்லை. மீண்டும் படம் எடுக்கவும் அல்லது நிபுணரை அணுகவும்."
                )), 400
        top_predictions = []
        for idx in top_indices:
            raw_class = class_names[idx]
            parts = raw_class.split('___')
            plant_name = parts[0].replace('_', ' ') if len(parts) > 1 else raw_class
            condition_name = parts[1].replace('_', ' ') if len(parts) > 1 else ""
            top_predictions.append({
                "disease": raw_class,
                "formatted_name": f"{plant_name} — {condition_name}" if condition_name else plant_name,
                "confidence": round(float(prediction[0][idx] * 100), 2)
            })

        primary_match = top_predictions[0]
        confidence = primary_match["confidence"]
        disease_raw = primary_match["disease"]

        parts = disease_raw.split('___')
        plant = parts[0].replace('_', ' ') if len(parts) > 1 else disease_raw
        disease_formatted = parts[1].replace('_', ' ') if len(parts) > 1 else ""
        is_healthy = "healthy" in disease_formatted.lower()
        health_status = "Healthy" if is_healthy else "Diseased"

        # Softmax confidence says how sure the model is, not how bad the infection is,
        # so no severity grade is inferred from it. Report confidence as a tier instead.
        severity = "Healthy" if is_healthy else "Unassessed"
        confidence_level = assessment["tier"]

        if assessment["reason"] == "low_confidence":
            return jsonify({
                "success": False,
                "error": f"Low prediction confidence ({confidence}%). The image might not clearly match any of the 38 supported crop leaf conditions, or may be out of focus. / போதுமான உறுதியுடன் இலை நோயை கண்டறிய முடியவில்லை ({confidence}%). ஆதரிக்கப்படும் தாவர இலையை தெளிவாக படம் எடுக்கவும்."
            }), 400

        if assessment["reason"] == "ambiguous":
            return jsonify({
                "success": False,
                "error": f"Ambiguous condition detected between {top_predictions[0]['formatted_name']} ({confidence}%) and {top_predictions[1]['formatted_name']} ({top_predictions[1]['confidence']}%). Please capture the leaf closer under uniform lighting."
            }), 400

        # Persist only a resized, metadata-free rendering after acceptance.
        img.save(filepath, format=images.FORMATS[ext], quality=95)
        gradcam_url = None
        try:
            from inference_cam import DeferredGradcam
            if isinstance(heatmap, DeferredGradcam):
                heatmap = _run_inference(deadline, heatmap.evaluate)
            if heatmap is None:
                heatmap = _run_inference(
                    deadline, make_gradcam_heatmap, img_array, grad_model, pred_index=int(top_indices[0])
                )
            gradcam_filename = f"gradcam_{safe_filename}"
            gradcam_path = os.path.join(UPLOAD_FOLDER, gradcam_filename)
            save_and_display_gradcam(filepath, heatmap, gradcam_path)
            gradcam_url = f"/uploads/{gradcam_filename}"
        except InferenceTimeout:
            app.logger.warning("request_id=%s Grad-CAM timed out", g.request_id)
        except Exception as cam_err:
            print("Grad-CAM generation failed:", cam_err)

        return jsonify({
            "success": True,
            "disease": disease_raw,
            "plant": plant,
            "health_status": health_status,
            "disease_formatted": disease_formatted if not is_healthy else "No disease detected",
            "severity": severity,
            "confidence": confidence,
            "confidence_level": confidence_level,
            "confidence_type": "uncalibrated_softmax",
            "decision_status": "needs_verification" if support is not None and not support["accepted"] else "model_estimate",
            "top_two_margin": round(assessment["margin"], 2),
            "normalized_entropy": round(assessment["entropy"], 4),
            "reference_screen": {"status": "unavailable"} if support is None else {
                "similarity": round(support["similarity"], 4), "crop_checked": support["crop_checked"],
                "status": "development_screen_only" if support["accepted"] else support["reason"]
            },
            "top_predictions": top_predictions,
            "gradcam_url": gradcam_url,
            "original_url": f"/uploads/{safe_filename}"
        })

    except InferenceTimeout:
        app.logger.warning("inference_timeout request_id=%s", g.request_id)
        return jsonify({"success": False, "error": "Inference timed out. Please try again."}), 504
    except Exception:
        app.logger.exception("request_id=%s processing failed", g.request_id)
        return jsonify({"success": False, "error": "Error processing image."}), 500


@app.route("/uploads/<filename>")
def serve_upload(filename):
    path = images.result_path(UPLOAD_FOLDER, filename)
    if not path:
        return jsonify({"success": False, "error": "File not found"}), 404
    return send_from_directory(path.parent.resolve(), path.name)


@app.route("/api/image/get_base64/<filename>")
def get_image_base64(filename):
    import base64
    path = images.result_path(UPLOAD_FOLDER, filename)
    if path:
        try:
            with open(path, "rb") as f:
                encoded = base64.b64encode(f.read()).decode('utf-8')
                ext = os.path.splitext(filename)[1].lower().replace('.', '')
                mime = f"image/{ext}" if ext in ['png', 'jpg', 'jpeg', 'webp'] else "image/jpeg"
                return jsonify({"success": True, "base64": f"data:{mime};base64,{encoded}"})
        except Exception as e:
            return jsonify({"success": False, "error": "Request could not be completed."}), 500
    return jsonify({"success": False, "error": "File not found"}), 404


# ── Auth & Database (same as before, with init_db already called) ─────────

from werkzeug.security import generate_password_hash, check_password_hash

# ── Session tokens ───────────────────────────────────────────────────────
# Signed, expiring tokens (itsdangerous ships with Flask, no extra service needed).
# The signing key comes from LEAFGUARD_SECRET, or is generated once into instance/secret.key
# (git-ignored), so tokens survive restarts without being hard-coded in the repo.
TOKEN_MAX_AGE = 60 * 60 * 24 * 30  # 30 days
USERNAME_RE = re.compile(r"^[A-Za-z0-9_@.\-]{3,32}$")
PASSWORD_RE = re.compile(r"^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,128}$")
PASSWORD_HINT = "Password must be at least 8 characters with an uppercase letter, a lowercase letter, a number and a special character."


def _load_signing_key():
    env_key = os.getenv("LEAFGUARD_SECRET", "").strip()
    if PRODUCTION and len(env_key) < 32:
        raise RuntimeError("Provide a strong LEAFGUARD_SECRET of at least 32 characters")
    if env_key:
        return env_key
    key_dir = os.path.join(os.path.dirname(os.path.abspath(__file__)), "instance")
    key_path = os.path.join(key_dir, "secret.key")
    os.makedirs(key_dir, exist_ok=True)
    if not os.path.exists(key_path):
        with os.fdopen(os.open(key_path, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600), "w") as fh:
            fh.write(secrets.token_hex(32))
    with open(key_path) as fh:
        key = fh.read().strip()
        if not key:
            raise RuntimeError("Empty signing key")
        return key


_token_serializer = URLSafeTimedSerializer(_load_signing_key(), salt="leafguard-session")


def issue_token(username):
    return _token_serializer.dumps({"u": username})


def username_from_request():
    """Return the username encoded in a valid 'Authorization: Bearer <token>' header, else None."""
    header = request.headers.get("Authorization", "")
    if not header.startswith("Bearer "):
        return None
    try:
        data = _token_serializer.loads(header[7:], max_age=TOKEN_MAX_AGE)
        return data.get("u")
    except (BadSignature, SignatureExpired):
        return None


@app.before_request
def require_login_for_ai_routes():
    """AI report and chat endpoints are only for signed-in users."""
    if request.path.startswith("/api/ai/") or request.path == "/api/chat":
        if request.method != "OPTIONS" and not username_from_request():
            return jsonify({"success": False, "error": "Please sign in to use this feature."}), 401
    if request.method == "POST" and request.path.startswith("/api/"):
        if request.path.startswith("/api/ai/") or request.path == "/api/chat":
            request.max_content_length = min(app.config["MAX_CONTENT_LENGTH"], 128 * 1024)
        data = request.get_json(silent=True)
        if not isinstance(data, dict):
            return jsonify(success=False, error="Expected a JSON object."), 400
        if request.path.startswith("/api/auth/"):
            fields = ("username", "password", "location", "profile_image")
        else:
            fields = ("question", "message", "prompt", "plant", "disease", "context", "lang", "language")
        if any(not isinstance(data.get(k, ""), str) for k in fields):
            return jsonify(success=False, error="Invalid text field."), 400
        if request.path == "/api/chat":
            history = data.get("history", [])
            if not isinstance(history, list) or len(history) > 100 or any(
                not isinstance(item, dict) or not isinstance(item.get("content", ""), str)
                or not isinstance(item.get("role", ""), str) for item in history
            ):
                return jsonify(success=False, error="Invalid chat history."), 400
    return None


from contextlib import contextmanager


@contextmanager
def db_conn():
    """One SQLite connection per request: waits for locks, rolls back on error, always closes."""
    conn = sqlite3.connect(DATABASE_PATH, timeout=15)
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


@app.route("/api/auth/register", methods=["POST"])
@limiter.limit("5 per minute")
def register():
    data = request.json or {}
    username = (data.get("username") or "").strip()
    password = data.get("password") or ""
    location = (data.get("location") or "")[:120]
    profile_image = data.get("profile_image", "")

    if not username or not password:
        return jsonify({"success": False, "error": "Username and password required"}), 400
    if not USERNAME_RE.match(username):
        return jsonify({"success": False, "error": "Username must be 3-32 characters: letters, numbers, _, @, . or -."}), 400
    if not PASSWORD_RE.fullmatch(password):
        return jsonify({"success": False, "error": PASSWORD_HINT}), 400

    hashed_pw = generate_password_hash(password)

    try:
        with db_conn() as conn:
            conn.execute(
                "INSERT INTO users (username, password_hash, location, profile_image) VALUES (?, ?, ?, ?)",
                (username, hashed_pw, location, profile_image)
            )
        return jsonify({"success": True, "message": "User registered successfully"})
    except sqlite3.IntegrityError:
        return jsonify({"success": False, "error": "Username already exists"}), 400
    except Exception as e:
        return jsonify({"success": False, "error": "Request could not be completed."}), 500


@app.route("/api/auth/login", methods=["POST"])
@limiter.limit("10 per minute")
def login():
    data = request.json or {}
    username = data.get("username")
    password = data.get("password")

    if not username or not password:
        return jsonify({"success": False, "error": "Username and password required"}), 400
    if len(username) > 32 or len(password) > 128:
        return jsonify(success=False, error="Invalid username or password"), 401

    try:
        with db_conn() as conn:
            user = conn.execute(
                "SELECT id, password_hash, location, profile_image FROM users WHERE username = ?", (username,)
            ).fetchone()

        if user and check_password_hash(user[1], password):
            return jsonify({
                "success": True,
                "token": issue_token(username),
                "user": {
                    "id": user[0],
                    "username": username,
                    "location": user[2] or "",
                    "profile_image": user[3] or ""
                }
            })
        return jsonify({"success": False, "error": "Invalid username or password"}), 401
    except Exception as e:
        return jsonify({"success": False, "error": "Request could not be completed."}), 500


@app.route("/api/auth/update", methods=["POST"])
def update_profile():
    data = request.json or {}
    username = data.get("username")
    location = (data.get("location") or "")[:120]
    profile_image = data.get("profile_image", "")

    if not username:
        return jsonify({"success": False, "error": "Username is required"}), 400
    # Users may only change their own profile.
    if username_from_request() != username:
        return jsonify({"success": False, "error": "Please sign in again to update your profile."}), 401

    try:
        with db_conn() as conn:
            if profile_image:
                conn.execute(
                    "UPDATE users SET location = ?, profile_image = ? WHERE username = ?",
                    (location, profile_image, username)
                )
            else:
                conn.execute("UPDATE users SET location = ? WHERE username = ?", (location, username))
            user_row = conn.execute(
                "SELECT id, location, profile_image FROM users WHERE username = ?", (username,)
            ).fetchone()

        if not user_row:
            return jsonify({"success": False, "error": "Account not found. Please sign in again."}), 404
        return jsonify({
            "success": True,
            "user": {
                "id": user_row[0],
                "username": username,
                "location": user_row[1] or "",
                "profile_image": user_row[2] or ""
            }
        })
    except Exception as e:
        return jsonify({"success": False, "error": "Request could not be completed."}), 500


if __name__ == "__main__":
    port = int(os.environ.get("PORT", 10000))
    print(f"[OK] Starting Leaf Disease API Server on http://0.0.0.0:{port}")
    app.run(
        host="0.0.0.0",
        port=port,
        debug=False
    )
