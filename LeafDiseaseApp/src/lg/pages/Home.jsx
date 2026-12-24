import { Link } from "react-router-dom";
import { ScanLine, MessageCircle, BookOpen, CloudSun, ClipboardList, ArrowUpRight, Camera, Brain, ShieldCheck } from "lucide-react";
import { useApp } from "../useApp";
import { getScans } from "../../services/historyService";
import { t } from "../i18n";

export default function Home() {
  const { lang, user, historyUser } = useApp();
  const last = getScans(historyUser)[0];

  const ROWS = [
    { to: "/guide", key: "nav_encyclopedia", text: t(lang, "row_guide"), Icon: BookOpen },
    { to: "/advisory", key: "nav_advisory", text: t(lang, "row_advisory"), Icon: CloudSun },
    { to: "/records", key: "nav_records", text: t(lang, "row_records"), Icon: ClipboardList },
  ];

  const STEPS = [
    { Icon: Camera, title: t(lang, "how_1_title"), text: t(lang, "how_1_text") },
    { Icon: Brain, title: t(lang, "how_2_title"), text: t(lang, "how_2_text") },
    { Icon: ShieldCheck, title: t(lang, "how_3_title"), text: t(lang, "how_3_text") },
  ];

  return (
    <div className="lg-home">
      <section className="lg-hero">
        <div className="lg-hero-copy">
          <h1 className="lg-hero-title">{t(lang, "hero_title")}</h1>
          <p className="lg-hero-lede">{t(lang, "hero_lede")}</p>
          <p className="lg-hero-ta">இலையை படம் எடுங்கள். நோயை உடனே அறியுங்கள்.</p>
          <div className="lg-hero-actions">
            <Link className="lg-btn lg-btn-lg" to="/scan"><ScanLine size={18} /> {t(lang, "scan_cta")}</Link>
            <Link className="lg-btn lg-btn-ghost lg-btn-lg" to="/chat"><MessageCircle size={18} /> {t(lang, "chat_cta")}</Link>
          </div>
          {user && last && (
            <p className="lg-home-last">
              {t(lang, "last_scan")}: <strong>{last.disease.replace(/___/g, " · ").replace(/_/g, " ")}</strong>
              {" "}({new Date(last.createdAt).toLocaleDateString()})
            </p>
          )}
        </div>
        <div className="lg-hero-photo" role="img" aria-label="Close-up of a green leaf" />
      </section>

      <section className="lg-how" aria-labelledby="how-title">
        <h2 id="how-title" className="lg-h2">{t(lang, "how_title")}</h2>
        <ol className="lg-how-steps">
          {STEPS.map(({ Icon, title, text }, i) => (
            <li key={title} className="lg-how-step">
              <span className="lg-how-num">{i + 1}</span>
              <Icon size={22} color="#15803d" />
              <strong>{title}</strong>
              <span className="lg-muted">{text}</span>
            </li>
          ))}
        </ol>
      </section>

      <nav className="lg-rows" aria-label="Tools">
        {ROWS.map(({ to, key, text, Icon }) => (
          <Link key={to} to={to} className="lg-row-link">
            <Icon size={22} />
            <span>
              <strong>{t(lang, key)}</strong>
              <span className="lg-muted">{text}</span>
            </span>
            <ArrowUpRight size={18} />
          </Link>
        ))}
      </nav>
    </div>
  );
}
