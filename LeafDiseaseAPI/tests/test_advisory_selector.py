import pytest
import json
from services import advisory_selector as a
from services.evidence import BY_CLASS
from services.provider_gateway import provider_order

def valid_answer(lang="en"):
    return json.dumps({"sections":["symptoms"],"excerpts":[BY_CLASS["Tomato___Early_blight"][lang]["symptoms"]]}),None

@pytest.fixture
def settings(monkeypatch):
    a._CALLS.clear()
    for key,value in {'LEAFGUARD_AI_TEST_ACCOUNTS':'owner-test','LEAFGUARD_AI_ENABLED':'true','LEAFGUARD_AI_PROVIDER':'nvidia','LEAFGUARD_AI_FREE_ONLY':'true','LEAFGUARD_NVIDIA_FREE_ENTITLEMENT_CONFIRMED':'true','LEAFGUARD_AI_GROUNDED_SELECTION_ENABLED':'true','NVIDIA_API_KEY':'placeholder-for-unit-test','NVIDIA_MODEL':'test-model','LEAFGUARD_AI_ACCOUNT_DAILY_LIMIT':'2','LEAFGUARD_AI_GLOBAL_DAILY_LIMIT':'3'}.items(): monkeypatch.setenv(key,value)
    yield
    a._CALLS.clear()

def test_only_authenticated_prototype_can_use_provider(settings):
    assert provider_order()==()
    called=[]
    def mock(*args,**kwargs):
        called.append(args)
        fmt=kwargs['response_format']
        assert fmt['type']=='json_schema' and fmt['json_schema']['strict'] is True
        props=fmt['json_schema']['schema']['properties']
        assert 'symptoms' in props['sections']['items']['enum']
        assert BY_CLASS['Tomato___Early_blight']['en']['symptoms'] in props['excerpts']['items']['enum']
        return valid_answer()
    assert a.select_sections('public-user','q','Tomato___Early_blight','en',mock) is None
    assert not called
    assert a.select_sections('owner-test','q','Tomato___Early_blight','en',mock)['sections']==['symptoms']
    assert 'owner-test' not in called[0][0]
    assert a.status('owner-test')['remaining']==1
    assert a.select_sections('owner-test','q','Tomato___Early_blight','en',mock)['sections']==['symptoms']
    assert a.status('owner-test')['state']=='quota_exhausted'
    assert a.select_sections('owner-test','q','Tomato___Early_blight','en',mock) is None and len(called)==2

def test_malformed_and_untrusted_prose_fail_closed(settings):
    assert a.select_sections('owner-test','q','Tomato___Early_blight','ta',lambda *a,**k:('{"sections":["invented"]}',None)) is None
    assert a.select_sections('owner-test','q','Tomato___Early_blight','ta',lambda *a,**k:('Invented advice',None)) is None
    assert a.status('owner-test')['remaining']==0
    row=BY_CLASS['Tomato___Early_blight'];answer=a.render_selected(row,'Tomato___Early_blight','ta',['symptoms'])
    assert row['ta']['symptoms'] in answer and a.LIMITATIONS['ta'] in answer

def test_route_consent_and_honest_provenance(settings,api_client,app_module,monkeypatch):
    from routes import ai
    calls=[]
    def mock(*a,**k): calls.append(a);return valid_answer()
    monkeypatch.setattr(ai,'call_nvidia_ai_service',mock)
    headers={'Authorization':'Bearer '+app_module.issue_token('owner-test')}
    question={'question':'Tomato early blight symptoms','lang':'en'}
    assert api_client.post('/api/chat',headers=headers,json=question).json['provider']=='offline_knowledge_base'
    assert not calls
    response=api_client.post('/api/chat',headers=headers,json={**question,'use_ai':True}).json
    assert response['provider']=='nvidia_ai' and response['provider_role']=='validated_evidence_extract' and response['sources']
    assert len(calls)==1
    assert api_client.get('/api/ai/status',headers=headers).json['remaining']==1


def test_unverified_extract_rejected(settings):
    result=a.select_sections('owner-test','q','Tomato___Early_blight','en',lambda *args,**kwargs: (json.dumps({'sections':['symptoms'],'excerpts':['Invented dosage.']}),None))
    assert result is None
    assert a.status('owner-test')['remaining']==1


def test_legacy_demo_code_never_grants_access(settings, api_client, app_module, monkeypatch):
    from routes import ai
    code='test-demo-code-with-random-placeholder'
    monkeypatch.setenv('LEAFGUARD_AI_DEMO_CODE', code)
    def fail(*args, **kwargs):
        pytest.fail('Unauthorized provider dispatch')
    monkeypatch.setattr(ai,'call_nvidia_ai_service',fail)
    auth={'Authorization':'Bearer '+app_module.issue_token('public-user')}
    headers={**auth,'X-LeafGuard-Demo-Code':code}
    assert api_client.get('/api/ai/status', headers=headers).json['eligible'] is False
    assert api_client.post('/api/chat', headers=headers, json={'question':'Tomato early bright symptoms','lang':'en','use_ai':True}).json['provider']=='offline_knowledge_base'
    assert provider_order()==()
    assert a.enabled('owner-test')
    monkeypatch.setenv('LEAFGUARD_AI_FREE_ONLY','false')
    assert not a.enabled('owner-test')
    assert provider_order()==()
    monkeypatch.setenv('LEAFGUARD_AI_FREE_ONLY','true')
    monkeypatch.setenv('LEAFGUARD_NVIDIA_FREE_ENTITLEMENT_CONFIRMED','false')
    assert not a.enabled('owner-test')


def test_account_and_global_quota(settings, monkeypatch):
    monkeypatch.setenv('LEAFGUARD_AI_TEST_ACCOUNTS','owner-test,reviewer-test')
    monkeypatch.setenv('LEAFGUARD_AI_GLOBAL_DAILY_LIMIT','1')
    assert a.select_sections('owner-test','q','Tomato___Early_blight','en',lambda *a,**k:valid_answer())
    assert a.status('reviewer-test')['state']=='quota_exhausted'
    assert a.select_sections('reviewer-test','q','Tomato___Early_blight','en',lambda *a,**k:pytest.fail('Quota bypass')) is None


def test_owner_25_request_quota(settings, monkeypatch):
    monkeypatch.setenv('LEAFGUARD_AI_ACCOUNT_DAILY_LIMIT','25')
    monkeypatch.setenv('LEAFGUARD_AI_GLOBAL_DAILY_LIMIT','25')
    calls=[]
    def mock(*args, **kwargs):
        calls.append(1)
        return valid_answer()
    assert a.status('owner-test')['remaining']==25
    assert not a.status('public-user')['eligible']
    for i in range(25):
        assert a.select_sections('owner-test','q','Tomato___Early_blight','en',mock)
        assert a.status('owner-test')['remaining']==24-i
    assert a.select_sections('owner-test','q','Tomato___Early_blight','en',mock) is None
    assert a.status('owner-test')['state']=='quota_exhausted'
    assert len(calls)==25
    # Larger values cannot remove the bounded owner cap.
    monkeypatch.setenv('LEAFGUARD_AI_ACCOUNT_DAILY_LIMIT','1000')
    assert a._account_cap('owner-test')==25
