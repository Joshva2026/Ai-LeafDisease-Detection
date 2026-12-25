// Offline answers from the built-in guide (the 38 model classes). Used when the server is unreachable.
import { t } from "./i18n";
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

export function localAnswer(question,lang="en") {
  const key = findDiseaseKey(question);
  if (!key) {
    return t(lang,"chat_guide_no_match");
  }
  const info = diseaseData[key];
  const { plant, condition, healthy } = parseClass(key);
  if (healthy) {
    return `${plant}: ${t(lang,"chat_guide_healthy")}\n\n${info.description}\n\n${t(lang,"prevention")}: ${info.prevention}${lang==="ta"? "\n\n"+t(lang,"chat_guide_lang"):""}`;
  }
  return `${plant} — ${condition}\n\n${info.description}\n\n${t(lang,"symptoms")}:\n• ${info.symptoms.join("\n• ")}\n\n${t(lang,"treatment")}: ${info.treatment}\n\n${t(lang,"prevention")}: ${info.prevention}\n\n${t(lang,"chat_guide_confirm")}${lang==="ta"? "\n\n"+t(lang,"chat_guide_lang"):""}`;
}
