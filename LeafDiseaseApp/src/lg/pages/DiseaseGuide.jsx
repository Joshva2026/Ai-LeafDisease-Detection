import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Search, Leaf, BookOpen } from "lucide-react";
import diseaseData from "../../data/diseaseData";
import { parseClass } from "../../utils/classNames";
import { useApp } from "../useApp";
import { useRegistry } from "../registry";
import { t } from "../i18n";

const fallback = Object.keys(diseaseData).map(id => ({ id, ...parseClass(id) }));
const photos = { Apple: "apple", Blueberry: "blueberry", Cherry: "cherry", Corn: "corn", Grape: "grape", Orange: "orange", Peach: "peach", Pepper: "pepper", Potato: "potato", Raspberry: "raspberry", Soybean: "soybean", Squash: "squash", Strawberry: "strawberry", Tomato: "tomato" };

export default function DiseaseGuide() {
  const { lang, registry: ctxRegistry } = useApp();
  const hookRegistry = useRegistry();
  const registry = ctxRegistry ?? hookRegistry;
  const [searchParams] = useSearchParams();
  const [query, setQuery] = useState(""), [plant, setPlant] = useState(searchParams.get("crop") || "all"), [status, setStatus] = useState("all");
  const entries = useMemo(() => (registry?.classes ?? fallback).map(e => ({ ...e, info: diseaseData[e.id] })), [registry]);
  const plants = useMemo(() => [...new Set(entries.map(e => e.plant))].sort(), [entries]);
  const selected = plants.includes(plant) ? plant : "all";
  const list = useMemo(() => {
    const q = query.trim().toLocaleLowerCase();
    return entries.filter(e =>
      (selected === "all" || e.plant === selected)
      && (status === "all" || e.healthy === (status === "healthy"))
      && (!q || [e.plant, e.condition, e.info?.description, t(lang, e.healthy ? "healthy" : "disease_badge")].filter(Boolean).join(" ").toLocaleLowerCase().includes(q))
    );
  }, [entries, query, selected, status, lang]);

  return (
    <div className="field-guide">
      <span className="lg-kicker"><BookOpen size={15} />{t(lang, registry ? "source_registry" : "source_bundled")}</span>
      <h1 className="lg-h1">{t(lang, "enc_title")}</h1>
      <div className="lg-guide-meta">
        <span className="lg-muted" role="status">{t(lang, "enc_showing")} {list.length} {t(lang, "enc_of")} {entries.length}</span>
        {registry && <span className="lg-badge">{t(lang, "registry_info").replace("{count}", registry.count ?? registry.classes.length).replace("{version}", registry.version ?? registry.registry_version)}</span>}
      </div>
      <div className="lg-toolbar">
        <label className="lg-row" style={{ position: "relative" }}>
          <Search size={19} style={{ position: "absolute", left: 14, color: "var(--lg-muted)" }} />
          <input className="lg-input" value={query} onChange={e => setQuery(e.target.value)} style={{ paddingLeft: 42 }} placeholder={t(lang, "enc_search")} aria-label={t(lang, "enc_search")} />
        </label>
        <select className="lg-select" value={selected} onChange={e => setPlant(e.target.value)} aria-label={t(lang, "guide_crop_label")}>
          <option value="all">{t(lang, "enc_all")}</option>
          {plants.map(p => <option key={p} value={p}>{p}</option>)}
        </select>
        <select className="lg-select" value={status} onChange={e => setStatus(e.target.value)} aria-label={t(lang, "guide_status")}>
          <option value="all">{t(lang, "guide_all_status")}</option>
          <option value="healthy">{t(lang, "healthy")}</option>
          <option value="diseased">{t(lang, "disease_badge")}</option>
        </select>
      </div>
      {lang === "ta" && <p className="lg-muted">{t(lang, "data_language_note")}</p>}
      {list.length === 0 && <div className="lg-card lg-empty">{t(lang, "guide_no_match")}</div>}
      <div className="lg-stats lg-guide-grid">
        {list.map(e => {
          const photo = photos[e.plant.split(" ")[0]];
          return (
            <article className="lg-card lg-card-pad lg-guide-card" key={e.id}>
              <div className="lg-guide-card-top">
                {photo ? <img src={`/assets/plant_guide/${photo}_leaf.jpg`} alt="" loading="lazy" width="70" height="70" /> : <Leaf size={34} />}
                <div>
                  <span className="lg-muted">{e.plant}</span>
                  <h2 className="lg-h2">{e.healthy ? t(lang, "healthy") : e.condition}</h2>
                  <span className={`lg-badge ${e.healthy ? "" : "lg-badge-warn"}`}>{t(lang, e.healthy ? "healthy" : "disease_badge")}</span>
                </div>
              </div>
              {e.info ? (
                <>
                  <p className="lg-muted">{e.info.description}</p>
                  {!e.healthy && (
                    <>
                      <h3 className="lg-section-title">{t(lang, "enc_symptoms")}</h3>
                      <ul className="lg-list">{e.info.symptoms.map((v, i) => <li key={i}>{v}</li>)}</ul>
                    </>
                  )}
                  <h3 className="lg-section-title">{t(lang, "treatment")}</h3>
                  <div className="lg-advice">{e.info.treatment}</div>
                  <h3 className="lg-section-title">{t(lang, "prevention")}</h3>
                  <div className="lg-advice">{e.info.prevention}</div>
                </>
              ) : (
                <p className="lg-muted">{t(lang, "guide_no_info")}</p>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}
