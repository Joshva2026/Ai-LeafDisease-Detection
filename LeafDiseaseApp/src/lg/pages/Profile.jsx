import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { UserRound, MapPin, Save, Trash2, Leaf, ScanLine, CalendarDays, Gauge } from "lucide-react";
import { useApp } from "../useApp";
import { getScans, clearScans } from "../../services/historyService";
import { updateProfile } from "../../services/authService";
import { getSession } from "../../services/session";

const prettyName = (key = "") => key.replace(/___/g, " · ").replace(/_/g, " ");

export default function Profile() {
  const { user, historyUser, signedIn } = useApp();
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
      lastScan: scans[0] ? new Date(scans[0].createdAt).toLocaleString() : "—",
    };
  }, [scans]);

  if (!user) {
    return (
      <div className="lg-card lg-pad" style={{ maxWidth: 520, margin: "24px auto", textAlign: "center" }}>
        <UserRound size={36} className="lg-muted" />
        <h2 className="lg-h1" style={{ fontSize: 22 }}>Sign in to see your profile</h2>
        <p className="lg-muted">Your details and scan summary appear here once you sign in. Guest scans are still kept on this device.</p>
        <Link className="lg-btn" to="/login" style={{ marginTop: 12 }}>Sign in</Link>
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
      setStatus({ ok: true, text: "Profile saved." });
    } catch (err) {
      setStatus({ ok: false, text: err.message });
    } finally {
      setSaving(false);
    }
  };

  const clearAll = () => {
    if (!window.confirm("Delete all scan records saved on this device for this account?")) return;
    clearScans(historyUser);
    setVersion((v) => v + 1);
  };

  return (
    <div className="lg-profile">
      <section className="lg-card lg-pad lg-profile-head">
        <div className="lg-avatar">{user.username.charAt(0).toUpperCase()}</div>
        <div>
          <h1 className="lg-h1" style={{ fontSize: 24, margin: 0 }}>{user.username}</h1>
          <div className="lg-muted lg-row" style={{ gap: 6 }}><MapPin size={14} /> {user.location || "Location not set"}</div>
        </div>
      </section>

      <section className="lg-profile-stats">
        <div className="lg-card lg-stat"><ScanLine size={18} /><strong>{stats.total}</strong><span>Scans</span></div>
        <div className="lg-card lg-stat"><Leaf size={18} /><strong>{stats.healthy}</strong><span>Healthy leaves</span></div>
        <div className="lg-card lg-stat"><Gauge size={18} /><strong>{stats.avgConfidence}%</strong><span>Avg. confidence</span></div>
        <div className="lg-card lg-stat"><CalendarDays size={18} /><strong style={{ fontSize: 13 }}>{stats.lastScan}</strong><span>Last scan</span></div>
      </section>

      <section className="lg-card lg-pad" style={{ marginTop: 16 }}>
        <h2 className="lg-section-title" style={{ marginTop: 0 }}>Account details</h2>
        <form onSubmit={saveLocation} className="lg-profile-form">
          <label className="lg-field">
            <span>Username</span>
            <input className="lg-input" value={user.username} disabled />
          </label>
          <label className="lg-field">
            <span><MapPin size={15} /> Location (district or village)</span>
            <input className="lg-input" value={location} onChange={(e) => setLocation(e.target.value)} maxLength={120} placeholder="e.g. Thanjavur" />
          </label>
          <button className="lg-btn" type="submit" disabled={saving}><Save size={16} /> {saving ? "Saving…" : "Save profile"}</button>
          {status && <div className={`lg-alert ${status.ok ? "lg-alert-info" : "lg-alert-error"}`}>{status.text}</div>}
        </form>
        <p className="lg-muted" style={{ fontSize: 13, marginTop: 10 }}>Scan history stays on this device and is not uploaded.</p>
      </section>

      <section className="lg-card lg-pad" style={{ marginTop: 16 }}>
        <div className="lg-row" style={{ justifyContent: "space-between" }}>
          <h2 className="lg-section-title" style={{ marginTop: 0 }}>Recent scans</h2>
          {scans.length > 0 && <button className="lg-btn lg-btn-danger" onClick={clearAll}><Trash2 size={15} /> Clear history</button>}
        </div>
        {scans.length === 0 ? (
          <p className="lg-muted">No scans yet. Scan a leaf and it will appear here.</p>
        ) : (
          <ul className="lg-recent">
            {scans.slice(0, 5).map((s) => (
              <li key={s.id}>
                {s.thumb && <img src={s.thumb} alt="" width={44} height={44} />}
                <div>
                  <strong>{prettyName(s.disease)}</strong>
                  <div className="lg-muted" style={{ fontSize: 12 }}>{new Date(s.createdAt).toLocaleString()} · {s.confidence}%</div>
                </div>
              </li>
            ))}
          </ul>
        )}
        {scans.length > 0 && <p className="lg-muted" style={{ fontSize: 13 }}>Most common: {stats.topDisease} · Diseased scans: {stats.diseased}</p>}
      </section>
    </div>
  );
}
