import io
import numpy as np
from PIL import Image
import pytest
from decision import probability_assessment
import novelty


def test_probability_screen_preserves_tier_and_exposes_uncalibrated_metrics():
    result = probability_assessment([.9,.08,.02])
    assert result['tier'] == 'High' and result['reason'] is None
    assert result['margin'] == pytest.approx(82)
    assert 0 < result['entropy'] < 1
    assert probability_assessment([.51,.47,.02])['reason'] == 'ambiguous'
    assert probability_assessment([.45,.28,.27])['reason'] == 'low_confidence'


@pytest.mark.parametrize('bad', [[float('nan'),.1],[-.2,1.2],[.2,.3],[1.],[[.5,.5]]])
def test_invalid_model_output_never_gets_a_label(bad):
    with pytest.raises(ValueError):
        probability_assessment(bad)


def fake_crops(monkeypatch):
    refs = np.zeros((6,1280), dtype='float32')
    refs[:3,0] = 1  # group A
    refs[3:,1] = 1  # group B
    crops = np.array(['Tomato']*3 + ['Potato']*3)
    monkeypatch.setattr(novelty,'_references',refs)
    monkeypatch.setattr(novelty,'_crops',crops)
    monkeypatch.setattr(novelty,'CROP_GAP', novelty.development_disagreement_margin(refs,crops))
    return refs


def test_cross_crop_disagreement_rejects_even_globally_similar(monkeypatch):
    refs = fake_crops(monkeypatch)
    assert novelty.reference_support(refs[0])['accepted']
    assert novelty.reference_support(refs[0], 'Tomato___healthy')['accepted']
    assessment = novelty.reference_support(refs[0], 'Potato___healthy')
    assert assessment['reason'] == 'crop_reference_disagreement' and not assessment['accepted']
    # No support for absent crop, so no false assertion about species.
    assert not novelty.reference_support(refs[0], 'Apple___healthy')['crop_checked']


def test_opt_in_route_rejects_crop_disagreement_before_writing(api_client,app_module,monkeypatch,tmp_path):
    monkeypatch.setenv("LEAFGUARD_CROP_SCREEN", "reject")
    refs = fake_crops(monkeypatch)
    monkeypatch.setattr(app_module, 'UPLOAD_FOLDER', str(tmp_path))
    monkeypatch.setattr(app_module,'is_likely_leaf',lambda image:(True,''))
    scores = np.zeros((1,38)); scores[0,app_module.class_names.index('Potato___healthy')]=1
    api_client.set_probs(scores[0])
    monkeypatch.setattr(app_module,'_predict_features', lambda batch:(scores,None,refs[0]))
    stream=io.BytesIO(); Image.new('RGB',(48,48),'green').save(stream,'PNG');stream.seek(0)
    resp=api_client.post('/predict',data={'image':(stream,'photo.png')})
    assert resp.status_code==400 and resp.json['reason']=='crop_reference_disagreement'
    assert not list(tmp_path.iterdir())


def test_route_blocks_nonfinite_probability_contract(api_client,app_module,monkeypatch,tmp_path):
    monkeypatch.setattr(app_module,'UPLOAD_FOLDER',str(tmp_path))
    monkeypatch.setattr(app_module,'is_likely_leaf',lambda image:(True,''))
    api_client.set_probs([float('nan'), .5, .5])
    stream=io.BytesIO(); Image.new('RGB',(48,48),'green').save(stream,'PNG');stream.seek(0)
    response=api_client.post('/predict',data={'image':(stream,'photo.png')})
    assert response.status_code == 500 and response.json['success'] is False
    assert not list(tmp_path.iterdir())


def test_reference_label_manifest_stays_aligned_with_existing_bank():
    assert len(novelty._crops)==len(novelty._references)==156
    assert np.isfinite(novelty.CROP_GAP) and novelty.CROP_GAP>=0


def test_default_mismatch_warns_instead_of_overrejecting(api_client,app_module,monkeypatch,tmp_path):
    monkeypatch.delenv('LEAFGUARD_CROP_SCREEN',raising=False)
    refs=fake_crops(monkeypatch)
    monkeypatch.setattr(app_module,'UPLOAD_FOLDER',str(tmp_path))
    monkeypatch.setattr(app_module,'is_likely_leaf',lambda img:(True,''))
    scores=np.zeros((1,38));scores[0,app_module.class_names.index('Potato___healthy')]=1
    api_client.set_probs(scores[0]);monkeypatch.setattr(app_module,'_predict_features',lambda batch:(scores,None,refs[0]))
    stream=io.BytesIO();Image.new('RGB',(48,48),'green').save(stream,'PNG');stream.seek(0)
    resp=api_client.post('/predict',data={'image':(stream,'photo.png')})
    assert resp.status_code==200 and resp.json['decision_status']=='needs_verification'
    assert resp.json['reference_screen']['status']=='crop_reference_disagreement'


def test_optional_heatmap_deadline_preserves_prediction(api_client,app_module,monkeypatch,tmp_path):
    monkeypatch.setattr(app_module,'UPLOAD_FOLDER',str(tmp_path))
    monkeypatch.setattr(app_module,'is_likely_leaf',lambda image:(True,''))
    api_client.set_probs([.9,.08,.02])
    original=app_module._run_inference
    calls=[]
    def expires_before_heatmap(deadline, fn, *args, **kwargs):
        if fn is app_module.make_gradcam_heatmap:
            calls.append('optional_timeout')
            raise app_module.InferenceTimeout()
        return original(deadline,fn,*args,**kwargs)
    monkeypatch.setattr(app_module,'_run_inference',expires_before_heatmap)
    stream=io.BytesIO();Image.new('RGB',(48,48),'green').save(stream,'PNG');stream.seek(0)
    response=api_client.post('/predict',data={'image':(stream,'photo.png')})
    assert calls==['optional_timeout'] and response.status_code==200
    assert response.json['success'] and response.json['gradcam_url'] is None
