import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { UserRound, MapPin, Save, Trash2, Leaf, ScanLine, CalendarDays, Gauge } from "lucide-react";
import { useApp } from "../useApp";
import { getScans, clearScans } from "../../services/historyService";
import { updateProfile } from "../../services/authService";
import { getSession } from "../../services/session";
import { t } from "../i18n";

const prettyName = (key = "") => key.replace(/___/g, " · ").replace(/_/g, " ");

export default function Profile() {
  const { lang, user, historyUser, signedIn } = useApp();
  const [version, setVersion] = useState(0);
  const [location, setLocation] = useState(user?.location || "");
  const [status, setStatus] = useState(null);
  const [saving, setSaving] = useState(false);

  const scans = useMemo(() => getScans(historyUser), [historyUser, version]); // eslint-disable-line react-hooks/exhaustive-deps

  const stats = useMemo(() => {
    const healthy = scans.filter((s) => String(s.disease || "").toLowerCase().includes("healthy")).length;
    const avgConfidence = scans.length
      ? Math.round(scans.reduce((sum, s) => sum + (Number(s.confidence) || 0), 0) / scans.length)
      : 0;
    const counts = {};
    scans.forEach((s) => { if (s.disease) counts[s.disease] = (counts[s.disease] || 0) + 1; });
    const top = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
    return {
      total: scans.length,
      healthy,
      diseased: scans.length - healthy,
      avgConfidence,
      topDisease: top ? prettyName(top[0]) : "—",
      lastScan: scans[0] ? new Date(scans[0].createdAt).toLocaleString(lang==="ta"?"ta-IN":"en-IN") : "—",
    };
  }, [scans,lang]);

  if (!user) {
    return (
      <div className="lg-card lg-pad" style={{ maxWidth: 520, margin: "24px auto", textAlign: "center" }}>
        <UserRound size={36} className="lg-muted" />
        <h2 className="lg-h1" style={{ fontSize: 22 }}>{t(lang, "prof_signin_title")}</h2>
        <p className="lg-muted">{t(lang, "prof_signin_text")}</p>
        <Link className="lg-btn" to="/login" style={{ marginTop: 12 }}>{t(lang, "sign_in")}</Link>
      </div>
    );
  }

  const saveLocation = async (e) => {
    e.preventDefault();
    setSaving(true);
    setStatus(null);
    try {
      await updateProfile({ location: location.trim() });
      signedIn(getSession());
      setStatus({ ok: true, text: t(lang, "prof_saved") });
    } catch {
      setStatus({ ok: false, text: t(lang,"account_error") });
    } finally {
      setSaving(false);
    }
  };

  const clearAll = () => {
    if (!window.confirm(t(lang, "prof_confirm_delete"))) return;
    if (!clearScans(historyUser)) return setStatus({ ok: false, text: t(lang, "storage_failed") });
    setVersion((v) => v + 1);
  };

  return (
    <div className="lg-profile">
      <section className="lg-card lg-pad lg-profile-head">
        <div className="lg-avatar">{user.username.charAt(0).toUpperCase()}</div>
        <div>
          <h1 className="lg-h1" style={{ fontSize: 24, margin: 0 }}>{user.username}</h1>
          <div className="lg-muted lg-row" style={{ gap: 6 }}><MapPin size={14} /> {user.location || t(lang, "prof_location_not_set")}</div>
        </div>
      </section>

      <section className="lg-profile-stats">
        <div className="lg-card lg-stat"><ScanLine size={18} /><strong>{stats.total}</strong><span>{t(lang, "prof_stat_scans")}</span></div>
        <div className="lg-card lg-stat"><Leaf size={18} /><strong>{stats.healthy}</strong><span>{t(lang, "prof_stat_healthy")}</span></div>
        <div className="lg-card lg-stat"><Gauge size={18} /><strong>{stats.avgConfidence}%</strong><span>{t(lang, "prof_stat_avg")}</span></div>
        <div className="lg-card lg-stat"><CalendarDays size={18} /><strong style={{ fontSize: 13 }}>{stats.lastScan}</strong><span>{t(lang, "last_scan")}</span></div>
      </section>

      <section className="lg-card lg-pad" style={{ marginTop: 16 }}>
        <h2 className="lg-section-title" style={{ marginTop: 0 }}>{t(lang, "prof_account")}</h2>
        <form onSubmit={saveLocation} className="lg-profile-form">
          <label className="lg-field">
            <span>{t(lang, "username")}</span>
            <input className="lg-input" value={user.username} disabled />
          </label>
          <label className="lg-field">
            <span><MapPin size={15} /> {t(lang, "prof_location_label")}</span>
            <input className="lg-input" value={location} onChange={(e) => setLocation(e.target.value)} maxLength={120} placeholder={t(lang, "prof_location_placeholder")} />
          </label>
          <button className="lg-btn" type="submit" disabled={saving}><Save size={16} /> {saving ? t(lang, "prof_saving") : t(lang, "prof_save")}</button>
          {status && <div className={`lg-alert ${status.ok ? "lg-alert-info" : "lg-alert-error"}`}>{status.text}</div>}
        </form>
        <p className="lg-muted" style={{ fontSize: 13, marginTop: 10 }}>{t(lang, "prof_local_note")}</p>
      </section>

      <section className="lg-card lg-pad" style={{ marginTop: 16 }}>
        <div className="lg-row" style={{ justifyContent: "space-between" }}>
          <h2 className="lg-section-title" style={{ marginTop: 0 }}>{t(lang, "prof_recent")}</h2>
          {scans.length > 0 && <button className="lg-btn lg-btn-danger" onClick={clearAll}><Trash2 size={15} /> {t(lang, "prof_clear")}</button>}
        </div>
        {scans.length === 0 ? (
          <p className="lg-muted">{t(lang, "prof_no_scans")}</p>
        ) : (
          <ul className="lg-recent">
            {scans.slice(0, 5).map((s) => (
              <li key={s.id}>
                {s.thumb && <img src={s.thumb} alt="" width={44} height={44} />}
                <div>
                  <strong>{prettyName(s.disease)}</strong>
                  <div className="lg-muted" style={{ fontSize: 12 }}>{new Date(s.createdAt).toLocaleString(lang==="ta"?"ta-IN":"en-IN")} · {s.confidence}%</div>
                </div>
              </li>
            ))}
          </ul>
        )}
        {scans.length > 0 && (
          <p className="lg-muted" style={{ fontSize: 13 }}>
            {t(lang, "prof_most_common")}: {stats.topDisease} · {t(lang, "prof_diseased_scans")}: {stats.diseased}
          </p>
        )}
      </section>
    </div>
  );
}
