import { t } from "./i18n";

import { safeEvidenceUrl } from "./evidenceLinks";

export default function EvidenceSources({ lang, data }) {
  if (!data?.evidence_status) return null;
  const sources = Array.isArray(data.sources) ? data.sources.slice(0, 4).map(s => ({ title: s?.title, url: safeEvidenceUrl(s?.url) })).filter(s => typeof s.title === "string" && s.url) : [];
  const limitations = Array.isArray(data.limitations) ? data.limitations.slice(0, 3).filter(x => typeof x === "string") : [];
  return <div className="lg-evidence" style={{marginTop:12,overflowWrap:"anywhere"}}>
    {sources.length > 0 ? <><strong>{t(lang,"evidence_sources")}</strong><ul className="lg-list">{sources.map(s => <li key={s.url}><a href={s.url} target="_blank" rel="noopener noreferrer">{s.title}</a></li>)}</ul></> : <p className="lg-muted">{t(lang,"evidence_uncited")}</p>}
    {limitations.map((item,i) => <p className="lg-muted" key={i}>{item}</p>)}
  </div>;
}
