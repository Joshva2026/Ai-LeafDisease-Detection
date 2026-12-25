import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import diseaseData from "../../data/diseaseData";
import { parseClass } from "../../utils/classNames";
import { useApp } from "../useApp";
import { t } from "../i18n";

const ENTRIES = Object.keys(diseaseData).map((key) => ({ key, ...parseClass(key), info: diseaseData[key] }));
const PLANTS = [...new Set(ENTRIES.map((e) => e.plant))].sort();

export default function DiseaseGuide() {
  const { lang } = useApp();
  const [query, setQuery] = useState("");
  const [plant, setPlant] = useState("all");

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ENTRIES.filter((e) => {
      if (plant !== "all" && e.plant !== plant) return false;
      if (!q) return true;
      return `${e.plant} ${e.condition} ${e.info.description}`.toLowerCase().includes(q);
    });
  }, [query, plant]);

  return (
    <div>
      <h1 className="lg-h1">{t(lang, "enc_title")}</h1>
      <p className="lg-sub">{t(lang, "enc_showing")} {list.length} {t(lang, "enc_of")} {ENTRIES.length}</p>

      <div className="lg-toolbar">
        <label className="lg-row" style={{ position: "relative" }}>
          <Search size={16} style={{ position: "absolute", left: 14, color: "#6b7b70" }} />
          <input className="lg-input" style={{ paddingLeft: 40 }} value={query} onChange={(e) => setQuery(e.target.value)}
            placeholder={t(lang, "enc_search")} aria-label={t(lang, "enc_search")} />
        </label>
        <select className="lg-select" value={plant} onChange={(e) => setPlant(e.target.value)} aria-label={t(lang, "guide_crop_label")}>
          <option value="all">{t(lang, "enc_all")}</option>
          {PLANTS.map((p) => <option key={p} value={p}>{p}</option>)}
        </select>
      </div>

      {list.length === 0 && <div className="lg-empty lg-card">{t(lang, "guide_no_match")}</div>}

      <div className="lg-stats" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))" }}>
        {list.map((e) => (
          <article key={e.key} className="lg-card lg-card-pad">
            <div className="lg-row" style={{ justifyContent: "space-between" }}>
              <span className="lg-muted">{e.plant}</span>
              <span className={`lg-badge ${e.healthy ? "" : "lg-badge-warn"}`}>{e.healthy ? t(lang, "healthy") : t(lang, "disease_badge")}</span>
            </div>
            <h2 className="lg-h2" style={{ marginTop: 6 }}>{e.condition}</h2>
            <p className="lg-muted" style={{ margin: "0 0 10px" }}>{e.info.description}</p>
            {!e.healthy && (
              <>
                <div className="lg-section-title">{t(lang, "enc_symptoms")}</div>
                <ul className="lg-list">{e.info.symptoms.map((s) => <li key={s}>{s}</li>)}</ul>
              </>
            )}
            <div className="lg-section-title">{t(lang, "treatment")}</div>
            <div className="lg-advice">{e.info.treatment}</div>
          </article>
        ))}
      </div>
    </div>
  );
}
