import assert from 'node:assert/strict';
import test from 'node:test';
import {safeEvidenceUrl} from '../src/lg/evidenceLinks.js';
import {findDiseaseKey,localAnswer,localCitedAnswer,localAdvisoryForClass} from '../src/lg/knowledge.js';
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

test("offline bilingual evidence stays crop-specific and carries actual source references",()=>{
 const data=localCitedAnswer("தக்காளி முன்பருவ இலைக்கருகல் அறிகுறி", "ta");
 assert.match(data.reply,/அறிகுறிகள்/);
 assert.equal(data.evidence.language,"ta");
 assert.equal(data.evidence.provider,"offline_knowledge_base");
 assert.ok(data.evidence.sources.length>0);
 assert.equal(localCitedAnswer("ஆப்பிள் முன்பருவ இலைக்கருகல்", "ta"),null);
 assert.equal(localCitedAnswer("தக்காளி உருளைக்கிழங்கு முன்பருவ இலைக்கருகல்", "ta"),null);
 assert.equal(localAdvisoryForClass("Unknown___Disease","ta"),null);
});

test("Tamil language detection and report intent remain independent of interface language",async()=>{
  const {replyLanguage,requestsScanReport,reportRequestPayload,scanReportContent}=await import("../src/lg/chatReport.js");
  assert.equal(replyLanguage("தக்காளி இலை","en"),"ta");
  assert.equal(replyLanguage("tomato leaf","ta"),"ta");
  assert.equal(replyLanguage("tomato leaf","en"),"en");
  assert.equal(replyLanguage("Tomato early bright details in Tamil","en"),"ta");
  assert.equal(requestsScanReport("எனது சமீபத்திய இலை ஸ்கேனின் முழு அறிக்கை"),true);
  assert.equal(requestsScanReport("Create a full report from my latest scan"),true);
  assert.equal(requestsScanReport("What are tomato early blight symptoms?"),false);
  const scan={disease:"Tomato___Early_blight",confidence:91,confidence_level:"High",thumb:"PRIVATE",createdAt:"2026-12-28T00:00:00Z"};
  assert.deepEqual(reportRequestPayload(scan,"ta"),{disease:scan.disease,plant:"Tomato",confidence:91,lang:"ta"});
  const report=scanReportContent(scan,"ta",localAdvisoryForClass(scan.disease,"ta"));
  assert.match(report.text,/அறிகுறிகள்/);
  assert.equal(report.advisory.provider,"offline_knowledge_base");
  assert(!report.text.includes("PRIVATE"));
  assert.equal(reportRequestPayload({...scan,confidence_level:"Low"},"ta"),null);
  assert.equal(reportRequestPayload({...scan,decision_status:"needs_verification"},"ta"),null);
});

test("offline advisory snapshot remains identical to authored backend registry", async()=>{
  const {readFile}=await import("node:fs/promises");
  const {default:snapshot}=await import("../src/data/offlineAdvisoryEvidence.js");
  const actual=JSON.parse(await readFile(new URL("../../LeafDiseaseAPI/registry/advisory_evidence.json",import.meta.url),"utf8"));
  assert.deepEqual(snapshot,actual);
});
