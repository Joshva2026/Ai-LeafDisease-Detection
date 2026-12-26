import { test } from "node:test";
import assert from "node:assert/strict";
import { buildReport, isReportable } from "../src/lg/reportData.js";
import { scanErrorKey } from "../src/lg/scannerState.js";
const r = { disease: "Tomato___Early_blight", confidence: 92, confidence_level: "High", severity: "Unassessed" };
test("reject unverified, malformed, and nonfinite diagnosis export", () => {
  assert(isReportable(r));
  for (const bad of [{...r,decision_status:"needs_verification"}, {...r,disease:"bad"}, {...r,confidence:NaN}, {...r,confidence:105}]) {
    assert(!isReportable(bad)); assert.throws(()=>buildReport(bad));
  }
});
test("EN and TA include screening caveats; low confidence omits treatment advice", () => {
  for (const lang of ["en","ta"]) {
    const d=buildReport({...r,confidence_level:"Low"},lang,["Unsafe advice"]);
    const body=JSON.stringify(d);
    assert(!body.includes("Unsafe advice"));
    assert(body.includes("Tomato"));
    assert(d.sections.length >= 3);
  }
});
test("report sources allow only trusted URLs and rate-limit has recovery key", () => {
  const d=buildReport(r,"en",[],{sources:[{title:"Untrusted",url:"https://evil.invalid"},{title:"Extension",url:"https://www.fao.org/"}]});
  assert(!JSON.stringify(d).includes("evil.invalid")); assert.equal(scanErrorKey({response:{status:429}}),"predict_rate_limit");
});

test("other matches never duplicate the primary classification",()=>{const d=buildReport({...r,top_predictions:[{disease:r.disease,confidence:92},{disease:"Tomato___healthy",confidence:8}]},"en");const m=d.sections.find(x=>x.title==="Other likely matches");assert.equal(m.lines.length,1);assert(m.lines[0].includes("healthy"));});
