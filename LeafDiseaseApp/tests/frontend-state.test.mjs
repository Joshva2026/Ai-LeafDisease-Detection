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

test("field-journal text and controls meet WCAG AA contrast for token pairs", async()=>{
  const {readFile}=await import("node:fs/promises");
  const source=await readFile(new URL("../src/lg/leafguard.css",import.meta.url),"utf8");
  const parse=block=>Object.fromEntries([...block.matchAll(/(--lg-[\w-]+)\s*:\s*(#[\da-f]{6})(?=\s*;)/gi)].map(m=>[m[1],m[2]]));
  const light=parse(source.split("/* Field Journal")[1].split('[data-theme="dark"]')[0]);
  const dark=parse(source.split("/* Field Journal")[1].split('[data-theme="dark"]')[1].split("}")[0]);
  const luminance=hex=>{const values=hex.slice(1).match(/../g).map(v=>parseInt(v,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);return .2126*values[0]+.7152*values[1]+.0722*values[2]};
  const contrast=(a,b)=>{const l=[luminance(a),luminance(b)].sort((x,y)=>y-x);return (l[0]+.05)/(l[1]+.05)};
  const pairs=[["ink","card"],["ink","bg"],["muted","card"],["muted","bg"],["green-dark","card"],["green-dark","green-soft"],["on-green","green"],["warn","warn-soft"],["danger","danger-soft"],["film","forest"],["hero-muted","forest"]];
  for(const [theme,tokens] of [["light",light],["dark",dark]])for(const [fg,bg] of pairs)assert.ok(contrast(tokens["--lg-"+fg],tokens["--lg-"+bg])>=4.5,`${theme}: ${fg} on ${bg}`);
});
