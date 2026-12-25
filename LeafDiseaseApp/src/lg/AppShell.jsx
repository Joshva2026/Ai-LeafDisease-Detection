import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { Home, Leaf, ScanLine, MessageCircle, BookOpen, CloudSun, ClipboardList, LogIn, LogOut, UserRound, Sun, Moon } from "lucide-react";
import { useApp } from "./useApp";
import { t } from "./i18n";
import { useTheme } from "./theme";
import { useRegistry } from "./registry";
import "@fontsource/literata/400.css";
import "@fontsource/literata/700.css";
import "@fontsource/atkinson-hyperlegible/400.css";
import "@fontsource/atkinson-hyperlegible/700.css";
import "./leafguard.css";

const NAV = [
  { to: "/", key: "nav_home", Icon: Home, end: true },
  { to: "/scan", key: "nav_scanner", Icon: ScanLine },
  { to: "/chat", key: "nav_chat", Icon: MessageCircle },
  { to: "/guide", key: "nav_encyclopedia", Icon: BookOpen },
  { to: "/advisory", key: "nav_advisory", Icon: CloudSun },
  { to: "/records", key: "nav_records", Icon: ClipboardList },
];

export default function AppShell({ children }) {
  const { lang, setLang, user, signOut } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const { theme, toggle: toggleTheme } = useTheme();
  const registry = useRegistry();

  const handleSignOut = () => {
    signOut();
    navigate("/");
  };

  return (
    <div>
      <div className="lg-bg" aria-hidden="true" />
      <header className="lg-header">
        <div className="lg-header-inner">
          <NavLink to="/" className="lg-brand" aria-label="LeafGuard AI home">
            <span className="lg-brand-mark"><Leaf size={20} /></span>
            <span>
              <div className="lg-brand-name">{t(lang, "brand")}</div>
              <div className="lg-brand-tag">{t(lang, "tagline")}</div>
            </span>
          </NavLink>

          <nav className="lg-nav" aria-label="Main">
            {NAV.map(({ to, key, end }) => (
              <NavLink key={to} to={to} end={end}>{t(lang, key)}</NavLink>
            ))}
          </nav>

          <div className="lg-header-actions">
            <button className="lg-chip-btn" type="button" onClick={toggleTheme}
              aria-label={t(lang, theme === "dark" ? "theme_to_light" : "theme_to_dark")}
              title={t(lang, theme === "dark" ? "theme_to_light" : "theme_to_dark")}>
              {theme === "dark" ? <Sun size={15} /> : <Moon size={15} />}
            </button>
            <div className="lg-tabs" role="group" aria-label="Language">
              <button className={lang === "en" ? "active" : ""} onClick={() => setLang("en")}>English</button>
              <button className={lang === "ta" ? "active" : ""} onClick={() => setLang("ta")}>தமிழ்</button>
            </div>
            {user ? (
              <>
                <NavLink className="lg-chip-btn" to="/profile" title="Profile">
                  <UserRound size={15} /> <span className="lg-hide-mobile">{user.username}</span>
                </NavLink>
                <button className="lg-chip-btn" onClick={handleSignOut} title={t(lang, "sign_out")}>
                  <LogOut size={15} />
                </button>
              </>
            ) : (
              <NavLink className="lg-chip-btn" to="/login"><LogIn size={15} /> {t(lang, "sign_in")}</NavLink>
            )}
          </div>
        </div>
      </header>

      <main className="lg-main">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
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
            <div className="lg-credit">Background photos: Bence Balla-Schottner, Dreamy Robin, Nandhu Kumar on Unsplash</div>
            {registry && (
              <div className="lg-muted" style={{ fontSize: 12 }}>
                {t(lang, "registry_info").replace("{count}", registry.count).replace("{version}", registry.version)}
              </div>
            )}
            <div>© {new Date().getFullYear()} LeafGuard AI</div>
          </div>
        </div>
      </footer>

      <nav className="lg-bottom-nav" aria-label="Mobile">
        {NAV.map(({ to, key, Icon, end }) => (
          <NavLink key={to} to={to} end={end}>
            <Icon size={20} />
            <span>{t(lang, key).split(" ")[0]}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
