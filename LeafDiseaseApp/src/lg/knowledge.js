// Uncited offline guide for guest/offline use. Text alone must not diagnose a leaf.
import diseaseData from "../data/diseaseData.js";
import curated from "../data/offlineAdvisoryEvidence.js";
import { parseClass } from "../utils/classNames.js";

const words = s => s.toLowerCase().match(/[a-z]+/g) || [];
const generic = new Set(["leaf", "leaves", "disease", "including", "two", "spotted"]);
const plurals = { tomatoes: "tomato", potatoes: "potato", peppers: "pepper", apples: "apple", grapes: "grape" };

export function findDiseaseKey(question) {
  const q = new Set(words(question).map(word => plurals[word] || word));
  let bestScore = 0;
  let best = [];
  for (const key of Object.keys(diseaseData)) {
    const { plant, condition } = parseClass(key);
    const crop = words(plant).filter(w => !generic.has(w));
    if (!crop.some(w => q.has(w))) continue;
    const terms = words(condition).filter(w => !generic.has(w) && !crop.includes(w));
    // Crop alone, or a nonspecific symptom, cannot choose a trained condition.
    const matched = terms.filter(w => q.has(w));
    if (!matched.length || matched.length < Math.min(terms.length, 2)) continue;
    const score = matched.length;
    if (score > bestScore) { bestScore = score; best = [key]; }
    else if (score === bestScore) best.push(key);
  }
  return best.length === 1 ? best[0] : null;
}

const cropAliases = {
  Tomato:["tomato","tomatoes","தக்காளி"], Potato:["potato","potatoes","உருளைக்கிழங்கு"],
  "Pepper,_bell":["bell pepper","bell peppers","pepper","peppers","குடைமிளகாய்"], Squash:["squash","பூசணி"],
  Apple:["apple","ஆப்பிள்"], "Cherry_(including_sour)":["cherry","செர்ரி"], Peach:["peach","பீச்"],
  Grape:["grape","திராட்சை"], "Corn_(maize)":["corn","maize","மக்காச்சோளம்"], Orange:["orange","ஆரஞ்சு"],
  Strawberry:["strawberry","ஸ்ட்ராபெர்ரி"], Blueberry:["blueberry","புளூபெர்ரி"], Raspberry:["raspberry","ராஸ்பெர்ரி"], Soybean:["soybean","soy bean","சோயாபீன்"]
};
const limitations = {
  en:"Educational guidance only; not independent diagnosis or approved pesticide directions. Confirm with a local agriculture officer.",
  ta:"இது பொதுவான கல்வி வழிகாட்டல் மட்டுமே; தனித்த நோய் உறுதிப்படுத்தல் அல்லது மருந்து பரிந்துரை அல்ல. உள்ளூர் வேளாண்மை அலுவலரிடம் உறுதி செய்யவும்."
};
const scopes = {Tomato:"tomato",Potato:"potato","Pepper,_bell":"bell pepper",Squash:"squash"};
const matchAlias=(text,alias)=>/^[a-z ]+$/i.test(alias)
  ? (" "+words(text).join(" ")+" ").includes(" "+alias+" ")
  : text.normalize("NFC").includes(alias.normalize("NFC"));

export function localAdvisoryForClass(key, lang="en") {
  lang=lang==="ta"?"ta":"en";
  const row=curated.find(record=>record.classes.includes(key));
  if(!row)return null;
  const crop=key.split("___",1)[0];
  const facts=row[lang];
  const sources=row.sources.filter(source=>scopes[crop] && matchAlias(source.scope,scopes[crop]));
  return {success:true,language:lang,provider:"offline_knowledge_base",evidence_status:"local_bundled_cited_summary",
    sources,limitations:[limitations[lang]],structured_report:{symptoms:[facts.symptoms],causes:[facts.causes],immediate_actions:[facts.action],prevention:[facts.prevention]}};
}
export function localCitedAnswer(question,lang="en") {
  lang=lang==="ta"?"ta":"en";
  const crops=Object.entries(cropAliases).filter(([,aliases])=>aliases.some(alias=>matchAlias(question,alias))).map(([crop])=>crop);
  if(crops.length!==1)return null;
  const matching=curated.filter(record=>record.aliases.some(alias=>matchAlias(question,alias)));
  // Keep crop + specific condition matching strict; aliases must not guess a class.
  if(matching.length!==1)return null;
  const row=matching[0], candidates=row.classes.filter(key=>key.startsWith(crops[0]+"___"));
  if(candidates.length!==1)return null;
  const key=candidates[0],data=localAdvisoryForClass(key,lang),facts=row[lang];
  const headings=lang==="ta"?["அறிகுறிகள்","காரணங்கள்","இன்று செய்யவேண்டியது","தடுப்பு"]:["Symptoms","Causes","Actions","Prevention"];
  const heading=lang==="ta"?"உள்ளூர் ஆதாரக் குறிப்பு — நோய் உறுதிப்படுத்தல் அல்ல":"Bundled reference — not a diagnosis";
  const reply=[heading,parseClass(key).label,...[facts.symptoms,facts.causes,facts.action,facts.prevention].map((fact,i)=>headings[i]+": "+fact),limitations[lang]].join("\n\n");
  return {reply,evidence:data};
}

export function localAnswer(question, lang = "en") {
  const cited=localCitedAnswer(question,lang);
  if(cited)return cited.reply;
  const key = findDiseaseKey(question);
  if (!key) {
    return lang === "ta"
      ? "ஒரு பயிரையும் குறிப்பிட்ட நோயையும் குறிப்பிடவும். உரையை மட்டும் வைத்து நோயைக் கண்டறிய முடியாது. மேற்கோள்களுடன் தமிழில் வழிகாட்டல் பெற உள்நுழையவும்."
      : "Please name a crop and a specific disease, for example tomato early blight or apple scab. A text question is not a leaf diagnosis; use the scanner or Disease Guide.";
  }
  const info = diseaseData[key];
  const { plant, condition, healthy } = parseClass(key);
  const note = lang === "ta"
    ? "உள்ளமைந்த ஆங்கில வழிகாட்டி. இது நோய் உறுதிப்படுத்தல் அல்ல. உள்நுழைந்து தமிழில் ஆதார வழிகாட்டலைப் பெறவும்.\n\n"
    : "Bundled English guide entry (not a diagnosis).\n\n";
  const details = healthy
    ? `${plant} — ${condition}\n\n${info.prevention}`
    : `${plant} — ${condition}\n\n${info.description}\n\nSymptoms:\n• ${info.symptoms.join("\n• ")}\n\nPrevention: ${info.prevention}`;
  return note + details + "\n\nConsult your local agriculture officer for confirmation and control measures.";
}
