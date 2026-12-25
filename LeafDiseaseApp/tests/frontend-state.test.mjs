import assert from "node:assert/strict";
import test from "node:test";
import { INITIAL_SCAN,scanReducer,scanErrorKey,confidenceTier } from "../src/lg/scannerState.js";
import { resolveTheme,nextTheme } from "../src/lg/theme.js";
import { t,translationKeys } from "../src/lg/i18n.js";
const file={name:"leaf.png"};
test("capture → checking → analysing → result, retake discards prior data",()=>{
  let s=scanReducer(INITIAL_SCAN,{type:"capture",file});
  assert.equal(s.phase,"captured");assert.equal(s.file,file);
  s=scanReducer(s,{type:"check"});assert.equal(s.phase,"checking");
  s=scanReducer(s,{type:"analyse"});assert.equal(s.phase,"analysing");
  s=scanReducer(s,{type:"result",result:{success:true,confidence_level:"High"}});assert.equal(s.phase,"result");assert.equal(s.result.success,true);
  assert.deepEqual(scanReducer(s,{type:"reset"}),INITIAL_SCAN);
});
test("decode or API error supports retry without dropping the photo",()=>{
  let s=scanReducer(INITIAL_SCAN,{type:"capture",file});s=scanReducer(s,{type:"check"});
  s=scanReducer(s,{type:"error",error:{key:"predict_decode"}});assert.equal(s.phase,"error");assert.equal(s.file,file);
  s=scanReducer(s,{type:"check"});s=scanReducer(s,{type:"analyse"});
  s=scanReducer(s,{type:"error",error:{key:"predict_503"}});assert.equal(s.phase,"error");assert.equal(s.result,null);
});
test("ignores invalid or stale transitions after a reset",()=>{
  assert.equal(scanReducer(INITIAL_SCAN,{type:"check"}),INITIAL_SCAN);
  assert.equal(scanReducer(INITIAL_SCAN,{type:"result",result:{}}),INITIAL_SCAN);
});
test("HTTP and decoder errors map to localized recovery messages",()=>{
  for(const status of [400,503,504])assert.equal(scanErrorKey({response:{status}}),"predict_"+status);
  assert.equal(scanErrorKey({code:"ECONNABORTED"}),"predict_504");
  assert.equal(scanErrorKey({},true),"predict_decode");assert.equal(scanErrorKey({}),"predict_network");
});
test("trust server confidence tier instead of overriding with a guessed metric",()=>{
  assert.equal(confidenceTier({confidence:90,confidence_level:"Low"}),"Low");
  assert.equal(confidenceTier({confidence:85}),"High");assert.equal(confidenceTier({confidence:65}),"Medium");
});
test("theme defaults to system, explicit saved choice wins, toggle reverses",()=>{
  assert.equal(resolveTheme(null,true),"dark");assert.equal(resolveTheme(undefined,false),"light");
  assert.equal(resolveTheme("light",true),"light");assert.equal(resolveTheme("dark",false),"dark");
  assert.equal(nextTheme(nextTheme("light")),"light");assert.equal(nextTheme("dark"),"light");
});
test("English and Tamil translation keys match, strings are populated",()=>{
  const en=translationKeys("en"),ta=translationKeys("ta");assert.deepEqual(en,ta);
  for(const key of en){assert.ok(t("en",key).trim());assert.ok(t("ta",key).trim());assert.notEqual(t("ta",key),key);}
});
