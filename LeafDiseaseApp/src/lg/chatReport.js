import { buildReport, isReportable } from "./reportData.js";
import { confidenceTier } from "./scannerState.js";
import { parseClass } from "../utils/classNames.js";
import { t } from "./i18n.js";

export const replyLanguage = (question, preference) =>
  /\b(?:in|reply in|answer in)\s+english\b/i.test(question || "") ? "en" : /[\u0B80-\u0BFF]/u.test(question || "") || /\b(?:in|reply in|answer in)\s+tamil\b/i.test(question || "") ? "ta" : preference === "ta" ? "ta" : "en";

export const requestsScanReport = (question) => (
  /\b(?:report|analysis|details)\b/i.test(question || "") && /\b(?:my|last|latest|this|scan|scanned|result)\b/i.test(question || "")
) || (/அறிக்கை|முழு விவரம்/u.test(question || "") && /என்|கடைசி|சமீப|ஸ்கேன்|இந்த|ஆய்வு|இலை/u.test(question || ""));

const bilingual = {
  en: {
    scanReport: "Latest scan report", reportRequest: "Create a detailed report from my latest scan.", noScan: "No eligible scan is saved. Scan a leaf first, then open its report here.",
    reportConsent: "Report uses the saved condition and model score. For signed-in users, these fields are sent to LeafGuard for cited guidance. No photo is uploaded.",
    referenceOnly: "Saved screening result · no new diagnosis", lowConfidence: "This estimate is uncertain. Retake the photo before seeking treatment guidance.",
    noGuidance: "Detailed advisory is unavailable. This report contains only the saved screening result and limitations. Consult a local agriculture officer.",
    englishReport: "Detailed guidance for this condition is currently available in English only. Tamil screening details are shown above.",
    reportGuide: "Local / bundled reference", reportServer: "Server reference", reportSource: "Advisory source",
    description: "Summary", causes: "Causes", monitoring: "Monitoring", scanContext: "Use this scan in my next message",
    consentStatus: "Advisory settings", providerConsent: "Allow one free-tier NVIDIA test for this message (question text only).",
    sourceAI: "NVIDIA · validated evidence extract", replyFallback: "Local guide", replyLanguage: "Response language follows the message or selected voice language.",
  },
  ta: {
    scanReport: "சமீபத்திய ஸ்கேன் அறிக்கை", reportRequest: "எனது சமீபத்திய இலை ஸ்கேனின் முழு அறிக்கையைத் தயார் செய்யவும்.", noScan: "பொருத்தமான ஸ்கேன் பதிவாகவில்லை. முதலில் இலையை ஸ்கேன் செய்து அதன் அறிக்கையை இங்கே பார்க்கவும்.",
    reportConsent: "சேமித்த நோய் மதிப்பீடும் மாதிரி மதிப்பெண்ணும் மட்டுமே அறிக்கையில் பயன்படுத்தப்படும். உள்நுழைந்தால் ஆதார வழிகாட்டலுக்கு இவை LeafGuard சேவைக்கு அனுப்பப்படும்; படம் அனுப்பப்படாது.",
    referenceOnly: "சேமித்த மதிப்பீடு · புதிய நோய் உறுதிப்படுத்தல் அல்ல", lowConfidence: "இந்த மதிப்பீடு உறுதியற்றது. சிகிச்சை வழிகாட்டலுக்கு முன் மீண்டும் படம் எடுக்கவும்.",
    noGuidance: "விரிவான ஆலோசனை இப்போது கிடைக்கவில்லை. சேமித்த மதிப்பீடும் அதன் வரம்புகளும் மட்டுமே உள்ளன. உள்ளூர் வேளாண்மை அலுவலரை அணுகவும்.",
    englishReport: "இந்த நிலைக்கான விரிவான வழிகாட்டல் தற்போது ஆங்கிலத்தில் மட்டுமே கிடைக்கிறது. தமிழ் மதிப்பீட்டு விவரங்கள் மேலே உள்ளன.",
    reportGuide: "உள்ளூர் / உள்ளமைந்த குறிப்பு", reportServer: "சேவை குறிப்பு", reportSource: "ஆலோசனை ஆதாரம்",
    description: "சுருக்கம்", causes: "காரணங்கள்", monitoring: "கண்காணிப்பு", scanContext: "அடுத்த கேள்வியில் இந்த ஸ்கேனைப் பயன்படுத்தவும்",
    consentStatus: "ஆலோசனை அமைப்புகள்", providerConsent: "இந்தக் கேள்விக்கு ஒரு இலவச NVIDIA சோதனையை அனுமதி (கேள்வி மட்டும்).",
    sourceAI: "NVIDIA · சரிபார்க்கப்பட்ட ஆதாரத் தேர்வு", replyFallback: "உள்ளூர் வழிகாட்டி", replyLanguage: "கேள்வி அல்லது தேர்ந்தெடுத்த குரல் மொழியில் பதில் வழங்கப்படும்.",
  }
};
export const chatCopy = (lang) => bilingual[lang === "ta" ? "ta" : "en"];
const cleanLines = value => (Array.isArray(value) ? value : [value])
  .filter(x => typeof x === "string").map(x => x.trim().slice(0, 800)).filter(Boolean).slice(0, 8);

// The only requestable report data is the existing saved class, crop and finite score.
// Never send a thumbnail, username or an unverified/low-confidence result to the advisory.
export function reportRequestPayload(scan, lang) {
  if (!isReportable(scan) || confidenceTier(scan) === "Low") return null;
  return { plant: parseClass(scan.disease).plant, disease: scan.disease, confidence: scan.confidence, lang };
}
export function scanReportContent(scan, lang, advisory) {
  if (!isReportable(scan)) return null;
  const copy = chatCopy(lang);
  const low = confidenceTier(scan) === "Low";
  const report = buildReport(scan, lang, [], low ? null : advisory);
  const source = advisory?.provider === "nvidia_ai" || advisory?.provider === "gemini_ai" ? advisory.provider : "guide";
  const details = advisory?.success && advisory?.structured_report && typeof advisory.structured_report === "object" && !Array.isArray(advisory.structured_report) ? advisory.structured_report : null;
  const sectionKeys = [
    ["summary", copy.description], ["symptoms", t(lang, "symptoms")],
    ["causes", copy.causes], ["immediate_actions", t(lang, "do_today")],
    ["treatment", t(lang, "treatment")], ["prevention", t(lang, "prevention")],
    ["monitoring", copy.monitoring], ["farmer_advice", t(lang, "farmer_advice")],
  ];
  // Keep the model's saved identity as the only diagnosis label; discard provider diagnosis strings.
  const detailSections = low || !details ? [] : sectionKeys
    .filter(([key]) => key !== "treatment" || !parseClass(scan.disease).healthy)
    .map(([key,title]) => ({title,lines:cleanLines(details[key])})).filter(section=>section.lines.length);
  const messages = [];
  if (low) messages.push(copy.lowConfidence);
  else if (!detailSections.length) messages.push(copy.noGuidance);
  else if (lang === "ta" && advisory.language !== "ta") messages.push(copy.englishReport);
  const insert = report.sections.findIndex(section=>section.title === t(lang,"report_limitations"));
  report.sections.splice(insert < 0 ? report.sections.length : insert, 0,...detailSections);
  if (messages.length) report.sections.splice(1,0,{title:copy.reportSource,lines:messages});
  const text = [copy.referenceOnly,report.date,...report.sections.flatMap(s=>[s.title,...s.lines.map(line=>`• ${line}`)])].filter(Boolean).join("\n\n");
  return {report,text,source:detailSections.length ? source : "guide", advisory:detailSections.length ? advisory : null};
}
