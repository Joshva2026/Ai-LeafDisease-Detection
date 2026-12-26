// Uncited offline guide for guest/offline use. Text alone must not diagnose a leaf.
import diseaseData from "../data/diseaseData.js";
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

export function localAnswer(question, lang = "en") {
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
