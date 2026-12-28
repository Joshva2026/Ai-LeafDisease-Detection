import { useState } from "react";
import "./Login.css";
import { useNavigate } from "react-router-dom";
import { Eye, EyeOff, LoaderCircle, ArrowRight, UserRound, KeyRound, MapPin } from "lucide-react";
import { login, register } from "../../services/authService";
import { getSession } from "../../services/session";
import { useApp } from "../useApp";
import { t } from "../i18n";

export default function Login() {
  const { lang, signedIn } = useApp();
  const navigate = useNavigate();
  const [mode, setMode] = useState("login");
  const [form, setForm] = useState({ username: "", password: "", location: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [visible, setVisible] = useState(false);

  const update = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");

    try {
      if (mode === "login") await login(form.username.trim(), form.password);
      else await register({ username: form.username.trim(), password: form.password, location: form.location.trim() });
      signedIn(getSession());
      navigate("/", { replace: true });
    } catch {
      setError(mode === "login" ? "auth_error_login" : "auth_error_register");

    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="orchard">
      <aside className="orchard-art" aria-hidden="true">
        <img src="/assets/farmer_hero.jpg" alt=""/><div className="field-login-scrim" aria-hidden="true"/><span className="field-login-label">{t(lang,"hero_eyebrow")}</span><div className="field-login-copy"><h2>{t(lang,"field_hero_one")}<br/><em>{t(lang,"field_hero_two")}</em></h2><p>{t(lang,"hero_lede")}</p></div>
      </aside>
      <div className="orchard-panel"><span className="field-eyebrow">{t(lang,"field_account_label")}</span>
        <h1>{t(lang, mode === "login" ? "auth_welcome" : "create_account")}</h1>
        <p>{t(lang, mode === "login" ? "login_sub" : "register_sub")}</p>
        <div className="lg-auth-tabs" role="group" aria-label={t(lang,"sign_in") + " / " + t(lang,"create_account")}>
          <button disabled={busy} aria-pressed={mode === "login"} className={mode === "login" ? "active" : ""}
            onClick={() => { setVisible(false); setMode("login"); setError(""); }}>{t(lang, "sign_in")}</button>
          <button disabled={busy} aria-pressed={mode === "register"} className={mode === "register" ? "active" : ""}
            onClick={() => { setVisible(false); setMode("register"); setError(""); }}>{t(lang, "create_account")}</button>
        </div>

        <form aria-busy={busy} onSubmit={submit} className="lg-auth-form">
          <label className="lg-field">
            <span><UserRound size={15} /> {t(lang, "username")}</span>
            <input className="lg-input" value={form.username} onChange={update("username")} autoComplete="username" required />
          </label>
          <div className="lg-field">
            <label htmlFor="auth-password"><KeyRound size={15} /> {t(lang, "password")}</label>
            <div className="orchard-password">
            <input className="lg-input" id="auth-password" type={visible ? "text" : "password"} aria-describedby={mode === "register" ? "password-guide" : undefined} value={form.password} onChange={update("password")}
              autoComplete={mode === "login" ? "current-password" : "new-password"} required minLength={mode === "register" ? 8 : undefined}
              pattern={mode === "register" ? "(?=.*[a-z])(?=.*[A-Z])(?=.*\\d)(?=.*[^A-Za-z0-9]).{8,128}" : undefined}
              title={t(lang, "password_hint")} />
              <button type="button" aria-label={t(lang, visible ? "hide_password" : "show_password")} onClick={() => setVisible(!visible)}>
                {visible ? <EyeOff size={19}/> : <Eye size={19}/>}
              </button>
            </div>
            {mode === "register" && <small id="password-guide">{t(lang,"password_hint")}</small>}
          </div>
          {mode === "register" && (
            <label className="lg-field">
              <span><MapPin size={15} /> {t(lang, "location")}</span>
              <input className="lg-input" value={form.location} onChange={update("location")} />
            </label>
          )}
          {error && <div className="lg-alert lg-alert-error" role="alert">{t(lang,error)}</div>}
          <button className="lg-btn lg-btn-block lg-auth-submit" type="submit" disabled={busy}>
            {mode === "login" ? t(lang, "sign_in") : t(lang, "create_account")} {busy ? <LoaderCircle className="orchard-spin" size={18}/> : <ArrowRight size={18} />}
          </button>
        </form>

        <button disabled={busy} className="lg-auth-guest" type="button" onClick={() => navigate("/")}>{t(lang, "continue_guest")}</button>
        <p className="orchard-note">{t(lang, "guest_note")}</p>
      </div>
    </section>
  );
}
