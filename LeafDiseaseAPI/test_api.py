"""Run from LeafDiseaseAPI with python test_api.py. No server or dataset required."""
import hashlib
import io
import os
from pathlib import Path
import secrets
import tempfile
import time


def smoke():
    from PIL import Image, ImageFilter
    import app

    model = Path(app.MODEL_PATH)
    digest = hashlib.sha256(model.read_bytes()).hexdigest()
    assert digest == "ce15074d9295b68d016af5d3f2dd1ae4a33b73a23d9346b3e01b6fd14148f658"
    photos = Path("../LeafDiseaseApp/public/assets/plant_guide")
    with app.app.test_client() as client:
        assert client.get("/ready").status_code == 200
        for filename in ("squash_leaf.jpg", "apple_leaf.jpg"):
            start = time.monotonic()
            with (photos / filename).open("rb") as image:
                response = client.post("/predict", data={"image": (image, filename)})
            result = response.get_json()
            assert response.status_code == 200, result
            assert result["disease"] in app.class_names and len(result["top_predictions"]) == 3
            assert result["severity"] in ("Healthy", "Unassessed")
            sizes = []
            for field in ("original_url", "gradcam_url"):
                photo = client.get(result[field])
                assert photo.status_code == 200
                with Image.open(io.BytesIO(photo.data)) as decoded:
                    sizes.append(decoded.size)
                    decoded.verify()
            assert sizes[0] == sizes[1]
            print(filename, result["disease"], round(time.monotonic()-start, 3), "seconds")
        with Image.open(photos / "apple_leaf.jpg") as photo:
            blurred = photo.filter(ImageFilter.GaussianBlur(min(photo.size) / 10))
        for invalid in (blurred, Image.new("RGB", (224, 224), "green")):
            stream = io.BytesIO()
            invalid.save(stream, "PNG")
            stream.seek(0)
            assert client.post("/predict", data={"image": (stream, "photo.png")}).status_code == 400
    print("Model smoke passed", digest)


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as tmp:
        os.environ.update(LEAFGUARD_SECRET=secrets.token_hex(32), LEAFGUARD_DATABASE_URL="", LEAFGUARD_REQUIRE_PERSISTENT_DB="0", DATABASE_PATH=f"{tmp}/test.db",
                          UPLOAD_FOLDER=f"{tmp}/photos")
        smoke()
