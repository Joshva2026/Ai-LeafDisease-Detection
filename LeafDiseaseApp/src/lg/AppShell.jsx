import { useEffect, useState } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Sun, Moon, Home, Leaf, ScanLine, MessageCircle, BookOpen, CloudSun, ClipboardList, LogIn, LogOut, UserRound } from "lucide-react";
import { useApp } from "./useApp";
import { t } from "./i18n";
import "@fontsource/literata/400.css";
import "@fontsource/literata/700.css";
import "@fontsource/atkinson-hyperlegible/400.css";
import "@fontsource/atkinson-hyperlegible/700.css";
import "./leafguard.css";

function ThemeToggle({ lang }) {
  const [choice, setChoice] = useState(() => {
    try {
      const saved = localStorage.getItem("lg_theme") ?? localStorage.getItem("leafguard-theme");
      if (saved === "light" || saved === "dark") return saved;
    } catch { /* Storage may be disabled. */ }
    return null;
  });
  const [system, setSystem] = useState(() => window.matchMedia("(prefers-color-scheme: dark)").matches);
  const dark = choice ? choice === "dark" : system;

  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const update = () => setSystem(media.matches);
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
  }, [dark]);

  function toggle() {
    const next = dark ? "light" : "dark";
    setChoice(next);
    try { localStorage.setItem("lg_theme", next); } catch { /* Keep the in-memory choice. */ }
  }

  return (
    <button
      className="lg-chip-btn"
      type="button"
      onClick={toggle}
      title={dark ? t(lang, "theme_to_light") : t(lang, "theme_to_dark")}
      aria-pressed={dark}
      aria-label={t(lang, dark ? "theme_to_light" : "theme_to_dark")}
    >
      {dark ? <Sun size={18} /> : <Moon size={18} />}
    </button>
  );
}

const NAV = [
  { to: "/", short: "nav_short_home", key: "nav_home", Icon: Home, end: true },
  { to: "/scan", short: "nav_short_scan", key: "nav_scanner", Icon: ScanLine },
  { to: "/chat", short: "nav_short_chat", key: "nav_chat", Icon: MessageCircle },
  { to: "/guide", short: "nav_short_guide", key: "nav_encyclopedia", Icon: BookOpen },
  { to: "/advisory", short: "nav_short_advisory", key: "nav_advisory", Icon: CloudSun },
  { to: "/records", short: "nav_short_records", key: "nav_records", Icon: ClipboardList },
];

export default function AppShell({ children }) {
  const { registry, lang, setLang, user, signOut } = useApp();
  useEffect(() => { document.documentElement.lang = lang; }, [lang]);
  const navigate = useNavigate();
  const location = useLocation();
  const reduce = useReducedMotion();

  const handleSignOut = () => {
    signOut();
    navigate("/");
  };

  return (
    <div className={location.pathname === "/login" && !user ? "lg-shell orchard-shell" : "lg-shell"}>
      <a href="#main-content" className="lg-skip" onClick={(e) => { e.preventDefault(); document.getElementById("main-content")?.focus(); }}>{t(lang, "skip_main")}</a>
      <div className="lg-bg" aria-hidden="true" />
      <header className="lg-header">
        <div className="lg-header-inner">
          <NavLink to="/" className="lg-brand" aria-label={t(lang, "brand") + " · " + t(lang, "nav_home")}>
            <span className="lg-brand-mark"><Leaf size={20} /></span>
            <span>
              <div className="lg-brand-name">{t(lang, "brand")}</div>
              <div className="lg-brand-tag">{t(lang, "tagline")}</div>
            </span>
          </NavLink>

          <nav className="lg-nav" aria-label={t(lang, "nav_primary")}>
            {NAV.map(({ to, key, end }) => (
              <NavLink key={to} to={to} end={end}>{t(lang, key)}</NavLink>
            ))}
          </nav>

          <div className="lg-header-actions">
            <div className="lg-tabs" role="group" aria-label={t(lang, "nav_language")}>
              <button aria-pressed={lang === "en"} className={lang === "en" ? "active" : ""} onClick={() => setLang("en")}>{t(lang, "language_en")}</button>
              <button aria-pressed={lang === "ta"} className={lang === "ta" ? "active" : ""} onClick={() => setLang("ta")}>{t(lang, "language_ta")}</button>
            </div>
            <ThemeToggle lang={lang} />
            {user ? (
              <>
                <NavLink className="lg-chip-btn" to="/profile" title={t(lang, "nav_profile")} aria-label={t(lang, "nav_profile")}>
                  <UserRound size={15} /> <span className="lg-hide-mobile">{user.username}</span>
                </NavLink>
                <button className="lg-chip-btn" onClick={handleSignOut} title={t(lang, "sign_out")} aria-label={t(lang, "sign_out")}>
                  <LogOut size={15} />
                </button>
              </>
            ) : (
              location.pathname !== "/login" && (
                <NavLink className="lg-chip-btn lg-login" aria-label={t(lang, "sign_in")} to="/login">
                  <LogIn size={15} /> <span>{t(lang, "sign_in")}</span>
                </NavLink>
              )
            )}
          </div>
        </div>
      </header>

      <main className="lg-main" id="main-content" tabIndex={-1}>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={location.pathname}
            initial={reduce ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduce ? { opacity: 1 } : { opacity: 0, y: -5 }}
            transition={{ duration: reduce ? 0 : 0.22, ease: [0.22, 1, 0.36, 1] }}
          >
            {children}
          </motion.div>
        </AnimatePresence>
      </main>

      <footer className="lg-footer">
        <div className="lg-footer-inner">
          <div>
            <strong>{t(lang, "brand")}</strong>
            <div>{t(lang, "footer_disclaimer")}</div>
          </div>
          <div>
            {!user && <div>{t(lang, "guest_note")}</div>}
            <div className="lg-credit">{t(lang, "photo_credit")} · Bence Balla-Schottner, Dreamy Robin, Nandhu Kumar on Unsplash</div>
            {registry && (
              <div className="lg-muted" style={{ fontSize: 12 }}>
                {t(lang, "registry_info").replace("{count}", registry.count ?? registry.classes.length).replace("{version}", registry.version ?? registry.registry_version)}
              </div>
            )}
            <div>© {new Date().getFullYear()} {t(lang, "footer_copyright")}</div>
          </div>
        </div>
      </footer>

      <nav className="lg-bottom-nav" aria-label={t(lang, "nav_mobile")}>
        {NAV.map(({ to, short, Icon, end }) => (
          <NavLink key={to} to={to} end={end}>
            <Icon size={20} />
            <span>{t(lang, short)}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
