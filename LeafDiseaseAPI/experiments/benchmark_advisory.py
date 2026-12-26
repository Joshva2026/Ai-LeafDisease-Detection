"""Deterministic local retrieval smoke evaluation on 14 authored query fixtures.
Not an independent agricultural quality corpus or LLM benchmark.
Run from LeafDiseaseAPI of either revision: python /path/to/benchmark_advisory.py.
"""
import json
import os
from pathlib import Path
import secrets
import statistics
import sys
import tempfile
import time
sys.path.insert(0,str(Path.cwd()))
for key in ('NVIDIA_API_KEY','GEMINI_API_KEY'):
    os.environ.pop(key,None)
os.environ['LEAFGUARD_AI_PROVIDER']='offline'
os.environ['LEAFGUARD_AI_ENABLED']='false'

QUERIES=[
 ('tomato early blight symptoms','en','Tomato___Early_blight'),
 ('potato early blight symptoms','en','Potato___Early_blight'),
 ('தக்காளி முன்பருவ இலைக்கருகல் அறிகுறி','ta','Tomato___Early_blight'),
 ('உருளைக்கிழங்கு பின்பருவ அழுகல் அறிகுறி','ta','Potato___Late_blight'),
 ('squash powdery mildew treatment','en','Squash___Powdery_mildew'),
 ('blueberry powdery mildew symptoms','en',''),
 ('rose powdery mildew symptoms','en',''),
 ('early blight symptoms','en',''),
 ('apple late blight symptoms','en',''),
 ('tomato mosaic symptoms','en','Tomato___Tomato_mosaic_virus'),
 ('bell pepper bacterial spot treatment','en','Pepper,_bell___Bacterial_spot'),
 ('தக்காளி பாக்டீரியா புள்ளி அறிகுறி','ta','Tomato___Bacterial_spot'),
 ('tomato early blight or tomato late blight','en',''),
 ('price of airplane ticket','en',''),
]


def main():
    with tempfile.TemporaryDirectory() as path:
        os.environ.update(LEAFGUARD_SECRET=secrets.token_hex(32),LEAFGUARD_DATABASE_URL="", LEAFGUARD_REQUIRE_PERSISTENT_DB="0", DATABASE_PATH=f'{path}/test.db',UPLOAD_FOLDER=f'{path}/photos')
        import app
        rows=[]
        auth={'Authorization':'Bearer '+app.issue_token('synthetic-qa')}
        with app.app.test_client() as client:
            for q,lang,expected in QUERIES:
                started=time.monotonic(); response=client.post('/api/chat',json={'question':q,'lang':lang},headers=auth);elapsed=time.monotonic()-started
                data=response.get_json() or {}
                observed=data.get('resolved_disease') or ''
                rows.append({'query':q,'expected':expected,'observed':observed,'match':response.status_code==200 and observed==expected,'cited':bool(data.get('sources')),'evidence_status':data.get('evidence_status'),'elapsed_ms':round(elapsed*1000,3)})
        print('RESULT '+json.dumps({'n':len(rows),'exact_or_abstain':sum(r['match'] for r in rows),'cited':sum(r['cited'] for r in rows),'median_ms':statistics.median(r['elapsed_ms'] for r in rows),'rows':rows},ensure_ascii=False))
if __name__=='__main__':main()
