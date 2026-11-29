// Offline answers from the built-in guide (the 38 model classes). Used when the server is unreachable.
import diseaseData from "../data/diseaseData";
import { parseClass } from "../utils/classNames";

const norm = (s) => s.toLowerCase().replace(/[^a-z\s]/g, " ");

export function findDiseaseKey(question) {
  const q = norm(question);
  let best = null;
  let bestScore = 0;
  for (const key of Object.keys(diseaseData)) {
    const { plant, condition } = parseClass(key);
    const words = norm(`${plant} ${condition}`).split(/\s+/).filter((w) => w.length > 2);
    const score = words.reduce((n, w) => (q.includes(w) ? n + 1 : n), 0);
    if (score > bestScore) {
      best = key;
      bestScore = score;
    }
  }
  return bestScore > 0 ? best : null;
}

export function localAnswer(question) {
  const key = findDiseaseKey(question);
  if (!key) {
    return "I could not match that to one of the 38 conditions LeafGuard detects. Try naming the crop and the symptom, for example: \"tomato leaves with dark spots\" or \"apple scab\". You can also browse the Disease Guide.";
  }
  const info = diseaseData[key];
  const { plant, condition, healthy } = parseClass(key);
  if (healthy) {
    return `${plant}: the leaf looks healthy.\n\n${info.description}\n\nKeep it healthy: ${info.prevention}`;
  }
  return `${plant} — ${condition}\n\n${info.description}\n\nSymptoms:\n• ${info.symptoms.join("\n• ")}\n\nTreatment: ${info.treatment}\n\nPrevention: ${info.prevention}\n\nConfirm with a local agriculture officer before spraying chemicals.`;
}
