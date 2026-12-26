import { t, CONFIDENCE_KEYS } from "./i18n.js";
import { confidenceTier } from "./scannerState.js";
import { parseClass } from "../utils/classNames.js";
import { safeEvidenceUrl } from "./evidenceLinks.js";

const score = value => typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 100;
const text = value => typeof value === "string" ? value.trim().slice(0, 800) : "";
const list = value => Array.isArray(value) ? value.map(text).filter(Boolean).slice(0, 8) : [];

export function isReportable(result) {
  return !!result && result.decision_status !== "needs_verification" &&
    typeof result.disease === "string" && /^[^_]+.*___[^_]+/.test(result.disease) &&
    score(result.confidence);
}

export function buildReport(result, lang = "en", guidance = [], evidence = null) {
  if (!isReportable(result)) throw new Error("Invalid or unverified scan");
  const parsed = parseClass(result.disease);
  const tier = confidenceTier(result);
  const stamp = new Date(result.createdAt || Date.now());
  const sections = [
    { title: t(lang, "report_screening"), lines: [
      parsed.plant + " / " + (parsed.healthy ? t(lang, "healthy") : parsed.condition),
      t(lang, "confidence") + ": " + t(lang, CONFIDENCE_KEYS[tier]) + " / " + result.confidence.toFixed(1) + "%",
      t(lang, "confidence_uncalibrated"),
      t(lang, "verify_crop"),
      t(lang, "severity") + ": " + (text(result.severity) && result.severity !== "Unassessed" ? text(result.severity) : t(lang, "unassessed")),
    ] },
  ];
  if (tier === "Low") sections.push({ title: t(lang, "report_tentative"), lines: [t(lang, "confidence_hint_low")] });
  else if (list(guidance).length) sections.push({ title: t(lang, "do_today"), lines: list(guidance) });
  const matches = (Array.isArray(result.top_predictions) ? result.top_predictions : [])
    .filter(p => p && p.disease !== result.disease && text(p.disease) && score(p.confidence)).slice(0, 5)
    .map(p => parseClass(p.disease).label + " / " + p.confidence.toFixed(1) + "%");
  if (matches.length) sections.push({ title: t(lang, "top_matches"), lines: matches });
  if (tier !== "Low" && evidence) {
    const sources = Array.isArray(evidence.sources) ? evidence.sources.slice(0, 4)
      .map(s => ({ title: text(s?.title), url: safeEvidenceUrl(s?.url) }))
      .filter(s => s.title && s.url).map(s => s.title + ": " + s.url) : [];
    sections.push({ title: t(lang, "evidence_sources"), lines: [...(sources.length ? sources : [t(lang, "evidence_uncited")]), ...list(evidence.limitations)] });
  }
  sections.push({ title: t(lang, "report_limitations"), lines: [t(lang, "disclaimer"), t(lang, "report_privacy_note")] });
  return {
    title: t(lang, "report_title"),
    date: Number.isNaN(stamp.getTime()) ? "" : stamp.toLocaleString(lang === "ta" ? "ta-IN" : "en-IN"),
    sections,
  };
}
