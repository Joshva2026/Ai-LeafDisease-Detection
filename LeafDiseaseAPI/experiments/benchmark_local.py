"""CPU smoke/latency comparison on repository fixtures only (not field accuracy).
Run from LeafDiseaseAPI of either revision: python /path/to/benchmark_local.py.
Never uses an external API or real database. Model weights and images unchanged.
"""
from pathlib import Path
import hashlib
import io
import json
import os
import resource
import secrets
import statistics
import sys
import tempfile
import time

# Import application from current checkout, not script's own directory.
sys.path.insert(0,str(Path.cwd()))
os.environ.pop('NVIDIA_API_KEY',None)
os.environ.pop('GEMINI_API_KEY',None)
os.environ.pop('LEAFGUARD_LITE_DIR',None)
os.environ['LEAFGUARD_AI_PROVIDER']='offline'
os.environ['TF_NUM_INTRAOP_THREADS']='2'
os.environ['TF_NUM_INTEROP_THREADS']='1'
os.environ['OPENBLAS_NUM_THREADS']='1'


def main():
    with tempfile.TemporaryDirectory(prefix='leafguard-evaluation-') as directory:
        os.environ.update(LEAFGUARD_SECRET=secrets.token_hex(32),LEAFGUARD_DATABASE_URL="", LEAFGUARD_REQUIRE_PERSISTENT_DB="0", DATABASE_PATH=f'{directory}/test.db',UPLOAD_FOLDER=f'{directory}/images')
        started=time.monotonic()
        import app
        from PIL import Image
        from novelty import _references, resembles_leaf
        import numpy as np
        imported=time.monotonic()
        assert hashlib.sha256(Path(app.MODEL_PATH).read_bytes()).hexdigest()=='ce15074d9295b68d016af5d3f2dd1ae4a33b73a23d9346b3e01b6fd14148f658'
        assert app._load_model(), app._model_load_error
        loaded=time.monotonic()
        samples=[]
        photos=Path('../LeafDiseaseApp/public/assets/plant_guide')
        known=sorted(photos.glob('*.jpg'))
        probes=[Path(f'test_{name}.jpg') for name in ['car','face','scattered','sky','soil']]
        with app.app.test_client() as client:
            for kind,files in [('known_crop_photo',known),('named_nonleaf_probe',probes),('warm_repeat',[photos/'apple_leaf.jpg']*5)]:
                for photo in files:
                    app.limiter.reset()  # no production rate-limit changes
                    s=time.monotonic()
                    with photo.open('rb') as stream:
                        res=client.post('/predict',data={'image':(stream,photo.name)})
                    duration=time.monotonic()-s
                    d=res.get_json() or {}
                    heat_ok=False
                    if res.status_code==200 and d.get('gradcam_url'):
                        overlay=client.get(d['gradcam_url'])
                        if overlay.status_code==200:
                            with Image.open(io.BytesIO(overlay.data)) as img:
                                img.verify()
                            heat_ok=True
                    samples.append({'group':kind,'file':photo.name,'http':res.status_code,'elapsed_s':round(duration,4),'label':d.get('disease'), 'confidence':d.get('confidence'),'reason':d.get('reason'),'heatmap_valid':heat_ok,'response_bytes':len(res.data)})
        warm=[x['elapsed_s'] for x in samples if x['group']=='warm_repeat' and x['http']==200]
        print('BENCHMARK '+json.dumps({'import_s':round(imported-started,4),'load_s':round(loaded-imported,4),'peak_rss_mib':round(resource.getrusage(resource.RUSAGE_SELF).ru_maxrss/1024,1),'warm_median_s':round(statistics.median(warm),4) if warm else None,'warm_n':len(warm),'samples':samples},ensure_ascii=False),flush=True)


if __name__=='__main__':
    main()
