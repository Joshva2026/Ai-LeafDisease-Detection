import { useState } from "react";
import FarmerWalker from "../FarmerWalker";
import { useNavigate } from "react-router-dom";
import { Camera, CloudSun, ShieldCheck, Leaf, ArrowRight, UserRound, KeyRound, MapPin } from "lucide-react";
import { login, register } from "../../services/authService";
import { getSession } from "../../services/session";
import { useApp } from "../useApp";
import { t } from "../i18n";

const FEATURES = [
  { Icon: Camera, title: "Scan in seconds", text: "Photo of one leaf, 38 crop conditions." },
  { Icon: Leaf, title: "Clear treatment advice", text: "Symptoms, treatment and prevention." },
  { Icon: CloudSun, title: "Spray-window forecast", text: "Weather-based timing for your district." },
  { Icon: ShieldCheck, title: "Your records stay on your device", text: "History is saved locally, not on a cloud server." },
];

export default function Login() {
  const { lang, signedIn } = useApp();
  const navigate = useNavigate();
  const [mode, setMode] = useState("login");
  const [form, setForm] = useState({ username: "", password: "", location: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [phase, setPhase] = useState("enter");

  const update = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    setPhase("busy");
    try {
      if (mode === "login") await login(form.username.trim(), form.password);
      else await register({ username: form.username.trim(), password: form.password, location: form.location.trim() });
      signedIn(getSession());
      setPhase("leave"); // the farmer walks off; navigation happens when he has gone
    } catch (err) {
      setError(err.message);
      setPhase("idle");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="lg-auth">
      <aside className="lg-auth-hero">
        <div className="lg-auth-badge"><Leaf size={14} /> {t(lang, "tagline")}</div>
        <h1 className="lg-auth-title">{t(lang, "login_title")}</h1>
        <p className="lg-auth-sub">{t(lang, "login_sub")}</p>
        <ul className="lg-auth-features">
          {FEATURES.map(({ Icon, title, text }, i) => (
            <li key={title} style={{ animationDelay: `${0.15 * i + 0.2}s` }}>
              <span className="lg-auth-icon"><Icon size={20} /></span>
              <span><strong>{title}</strong><br /><span className="lg-auth-muted">{text}</span></span>
            </li>
          ))}
        </ul>
      </aside>

      <div className="lg-auth-card">
        <FarmerWalker
          phase={phase}
          onEntered={() => setPhase((p) => (p === "enter" ? "idle" : p))}
          onLeft={() => navigate("/", { replace: true })}
        />
        <div className="lg-auth-tabs" role="tablist">
          <button role="tab" aria-selected={mode === "login"} className={mode === "login" ? "active" : ""}
            onClick={() => { setMode("login"); setError(""); }}>{t(lang, "sign_in")}</button>
          <button role="tab" aria-selected={mode === "register"} className={mode === "register" ? "active" : ""}
            onClick={() => { setMode("register"); setError(""); }}>{t(lang, "create_account")}</button>
        </div>

        <form onSubmit={submit} className="lg-auth-form">
          <label className="lg-field">
            <span><UserRound size={15} /> {t(lang, "username")}</span>
            <input className="lg-input" value={form.username} onChange={update("username")} autoComplete="username" required />
          </label>
          <label className="lg-field">
            <span><KeyRound size={15} /> {t(lang, "password")}</span>
            <input className="lg-input" type="password" value={form.password} onChange={update("password")}
              autoComplete={mode === "login" ? "current-password" : "new-password"} required minLength={mode === "register" ? 8 : undefined}
              pattern={mode === "register" ? "(?=.*[a-z])(?=.*[A-Z])(?=.*\\d)(?=.*[^A-Za-z0-9]).{8,128}" : undefined}
              title="At least 8 characters: uppercase, lowercase, a number and a special character." />
          </label>
          {mode === "register" && (
            <label className="lg-field">
              <span><MapPin size={15} /> {t(lang, "location")}</span>
              <input className="lg-input" value={form.location} onChange={update("location")} />
            </label>
          )}
          {error && <div className="lg-alert lg-alert-error">{error}</div>}
          <button className="lg-btn lg-btn-block lg-auth-submit" type="submit" disabled={busy}>
            {mode === "login" ? t(lang, "sign_in") : t(lang, "create_account")} <ArrowRight size={18} />
          </button>
        </form>

        <button className="lg-auth-guest" type="button" onClick={() => navigate("/")}>{t(lang, "continue_guest")}</button>
        <p className="lg-auth-muted" style={{ fontSize: 12, textAlign: "center", margin: "12px 0 0" }}>{t(lang, "guest_note")}</p>
      </div>
    </section>
  );
}
