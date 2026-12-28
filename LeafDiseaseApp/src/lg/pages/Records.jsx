import { useState } from "react";
import { Trash2 } from "lucide-react";
import { getScans, deleteScan, clearScans } from "../../services/historyService";
import { parseClass } from "../../utils/classNames";
import { useApp } from "../useApp";
import { t } from "../i18n";
import ReportDownload from "../ReportDownload";

export default function Records() {
  const { lang, historyUser, user } = useApp();
  const [scans, setScans] = useState(() => getScans(historyUser));
  const [failed, setFailed] = useState(false);

  const remove = (id) => {
    setFailed(!deleteScan(historyUser, id));
    setScans(getScans(historyUser));
  };
  const clearAll = () => {
    if (!window.confirm(t(lang, "record_confirm_clear"))) return;
    if (!clearScans(historyUser)) return setFailed(true);
    setFailed(false);
    setScans([]);
  };

  return (
    <div className="field-records">
      <h1 className="lg-h1">{t(lang, "rec_title")}</h1>
      <p className="lg-sub">{user ? user.username : t(lang, "guest")} · {t(lang, "records_local_note")}</p>

      {failed && <p role="alert">{t(lang, "storage_failed")}</p>}
      {scans.length === 0 ? (
        <div className="lg-card lg-empty">{t(lang, "rec_empty")}</div>
      ) : (
        <>
          <div className="lg-row" style={{ justifyContent: "flex-end", marginBottom: 12 }}>
            <button className="lg-btn lg-btn-danger" onClick={clearAll}>{t(lang, "rec_clear")}</button>
          </div>
          <div className="lg-stats lg-guide-grid">
            {scans.map((s) => {
              const p = parseClass(s.disease);
              return (
                <article key={s.id} className="lg-card lg-record">
                  {s.thumb ? <img src={s.thumb} alt={p.plant} /> : <div />}
                  <div>
                    <div className="lg-muted">{new Date(s.createdAt).toLocaleString(lang === "ta" ? "ta-IN" : "en-IN")}</div>
                    <strong>{p.healthy ? `${p.plant} — ${t(lang, "healthy")}` : `${p.plant} — ${p.condition}`}</strong>
                    <div className="lg-muted">{s.confidence}%</div>
                    <ReportDownload result={s} lang={lang} photo={s.thumb} />
                    <button className="lg-chip-btn" style={{ marginTop: 6 }} onClick={() => remove(s.id)}>
                      <Trash2 size={14} /> {t(lang, "rec_delete")}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
