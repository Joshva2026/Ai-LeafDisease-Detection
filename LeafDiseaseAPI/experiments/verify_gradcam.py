"""Compare the new deferred Grad-CAM to original Grad-CAM on same actual input.
Run locally with constrained dependencies, no external requests, no native camera.
"""
import os
import json
import sys
import tempfile
import secrets
from pathlib import Path
sys.path.insert(0,str(Path.cwd()))
os.environ['TF_NUM_INTRAOP_THREADS']='2'
os.environ['TF_NUM_INTEROP_THREADS']='1'
os.environ['OPENBLAS_NUM_THREADS']='1'
os.environ['LEAFGUARD_DEFER_GRADCAM']='true'
os.environ['LEAFGUARD_CROP_SCREEN']='warn'
os.environ['LEAFGUARD_AI_ENABLED']='false'
os.environ.pop('LEAFGUARD_LITE_DIR',None)


def main():
    with tempfile.TemporaryDirectory() as temp:
        os.environ.update(LEAFGUARD_SECRET=secrets.token_hex(32),LEAFGUARD_DATABASE_URL="", LEAFGUARD_REQUIRE_PERSISTENT_DB="0", DATABASE_PATH=f'{temp}/test.db',UPLOAD_FOLDER=f'{temp}/photos')
        import app
        import numpy as np
        from PIL import Image
        from inference_cam import DeferredGradcam
        from test_api import smoke
        assert app._load_model(),app._model_load_error
        photos=Path('../LeafDiseaseApp/public/assets/plant_guide')
        batch=np.asarray(Image.open(photos/'apple_leaf.jpg').convert('RGB').resize((224,224)))[None]/255.0
        probabilities,tape,_=app._predict_features(batch)
        assert isinstance(tape,DeferredGradcam)
        optimized=tape.evaluate()
        reference=app.make_gradcam_heatmap(batch,app.grad_model,int(probabilities[0].argmax()))
        delta=float(np.max(np.abs(optimized-reference)))
        assert np.allclose(optimized,reference,rtol=1e-4,atol=1e-4),delta
        print('GRADCAM_PARITY',json.dumps({'shape':list(optimized.shape),'worst_abs_diff':delta,'finite':bool(np.isfinite(optimized).all())}))
        smoke()
        with app.app.test_client() as client:
            for filename in ('raspberry_leaf.jpg','soybean_leaf.jpg'):
                with (photos/filename).open('rb') as photo:
                    res=client.post('/predict',data={'image':(photo,filename)})
                d=res.get_json()
                assert res.status_code==200 and d['decision_status']=='needs_verification', d
                assert d['reference_screen']['status']=='crop_reference_disagreement'
                print('WARN_MODE',filename,res.status_code,d['decision_status'])
if __name__=='__main__':main()
