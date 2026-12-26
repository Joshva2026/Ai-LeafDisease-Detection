import assert from 'node:assert/strict';
import test from 'node:test';
import {safeEvidenceUrl} from '../src/lg/evidenceLinks.js';
import {findDiseaseKey,localAnswer} from '../src/lg/knowledge.js';
import {t} from '../src/lg/i18n.js';

test('only trusted HTTPS evidence links rendered',()=>{
  assert.equal(safeEvidenceUrl('https://extension.umn.edu/agriculture'),'https://extension.umn.edu/agriculture');
  for(const value of ['javascript:alert(1)','http://agritech.tnau.ac.in','https://extension.umn.edu.fake.invalid/','https://user@extension.umn.edu/path','https://extension.umn.edu:444']) assert.equal(safeEvidenceUrl(value),null);
});
test('guest guide cannot diagnose from crop name or vague symptoms',()=>{
  for(const question of ['tomato','apple leaves','potato spot','rose powdery mildew']) assert.equal(findDiseaseKey(question),null);
  assert.equal(findDiseaseKey('tomatoes early blight symptoms'),'Tomato___Early_blight');
  assert.match(localAnswer('tomato healthy'),/not a diagnosis/);
  assert.match(localAnswer('தக்காளி','ta'),/உள்நுழையவும்/);
});
test('new evidence strings translated without fallback',()=>{
  for(const key of ['confidence_uncalibrated','crop_reference_warning','needs_verification','evidence_sources','evidence_uncited']) {
    assert.notEqual(t('en',key),key);
    assert.match(t('ta',key),/[\u0B80-\u0BFF]/);
  }
});
