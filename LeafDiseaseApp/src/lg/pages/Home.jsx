import { Link } from "react-router-dom";
import { ScanLine, MessageCircle, BookOpen, CloudSun, ClipboardList, ArrowUpRight, Camera, Brain, ShieldCheck, Leaf, ChevronRight } from "lucide-react";
import { useApp } from "../useApp";
import { getScans } from "../../services/historyService";
import { parseClass } from "../../utils/classNames";
import { t } from "../i18n";

const TOOLS = [
  { to: "/guide", key: "nav_encyclopedia", text: "row_guide", Icon: BookOpen, tone: "guide" },
  { to: "/advisory", key: "nav_advisory", text: "row_advisory", Icon: CloudSun, tone: "weather" },
  { to: "/records", key: "nav_records", text: "row_records", Icon: ClipboardList, tone: "journal" },
  { to: "/chat", key: "nav_chat", text: "chat_intro", Icon: MessageCircle, tone: "chat" },
];
const STEPS = [
  { Icon: Camera, title: "how_1_title", text: "how_1_text" },
  { Icon: Brain, title: "how_2_title", text: "how_2_text" },
  { Icon: ShieldCheck, title: "how_3_title", text: "how_3_text" },
];

export default function Home() {
  const { lang, historyUser } = useApp();
  const last = getScans(historyUser)[0], parsed = last && parseClass(last.disease);
  return (
    <div className="lg-home">
      <section className="lg-hero" aria-labelledby="hero-title">
        <div className="lg-hero-copy">
          <span className="lg-kicker"><Leaf size={15} aria-hidden="true" />{t(lang, "hero_eyebrow")}</span>
          <h1 className="lg-hero-title" id="hero-title">{t(lang, "hero_title")}</h1>
          <p className="lg-hero-lede">{t(lang, "hero_lede")}</p>
          <div className="lg-hero-actions">
            <Link className="lg-btn lg-btn-lg" to="/scan"><ScanLine size={20} /> {t(lang, "scan_cta")}<ChevronRight size={17} /></Link>
            <Link className="lg-btn lg-btn-ghost lg-btn-lg" to="/chat"><MessageCircle size={18} /> {t(lang, "chat_cta")}</Link>
          </div>
          <p className="lg-field-note"><ShieldCheck size={17} aria-hidden="true" />{t(lang, "home_tip")}</p>
        </div>
        <div className="lg-hero-photo">
          <img src="/assets/farmer_hero.jpg" alt={t(lang, "hero_photo_alt")} fetchPriority="high" />
          <div className="lg-photo-fade" aria-hidden="true" />
          <div className="lg-photo-label"><span>{t(lang, "hero_caption")}</span><small>{t(lang, "hero_specimen")}</small></div>
          <div className="lg-hero-frame" aria-hidden="true"><i /><i /><i /><i /><span /></div>
        </div>
      </section>
      <section className="lg-field-dashboard" aria-labelledby="journal-title">
        <div className="lg-how">
          <div className="lg-section-header"><h2 className="lg-h2" id="how-title">{t(lang, "how_title")}</h2><ScanLine size={20} aria-hidden="true" /></div>
          <ol className="lg-how-steps" aria-labelledby="how-title">
            {STEPS.map(({ Icon, title, text }, i) => (
              <li key={title} className="lg-how-step">
                <span className="lg-how-num">{String(i + 1).padStart(2, "0")}</span>
                <span className="lg-how-icon"><Icon size={23} aria-hidden="true" /></span>
                <strong>{t(lang, title)}</strong><span className="lg-muted">{t(lang, text)}</span>
              </li>
            ))}
          </ol>
        </div>
        <Link className="lg-journal-card" to="/records">
          <div className="lg-section-header"><h2 id="journal-title" className="lg-h2">{t(lang, "hero_journal")}</h2><ArrowUpRight size={19} /></div>
          <div className="lg-journal-inner">
            {last?.thumb ? <img src={last.thumb} alt="" className="lg-journal-thumb" /> : <div className="lg-journal-empty"><Leaf size={33} /></div>}
            <div><span className="lg-muted">{t(lang, "last_scan")}</span><strong>{parsed ? (parsed.healthy ? t(lang, "healthy") : parsed.condition) : t(lang, "hero_last_empty")}</strong>
            <span className="lg-muted">{last ? new Intl.DateTimeFormat(lang === "ta" ? "ta-IN" : "en-IN").format(new Date(last.createdAt)) : t(lang, "hero_last_desc")}</span></div>
          </div>
        </Link>
      </section>
      <section className="lg-tools"><h2 className="lg-h2">{t(lang, "home_tools_title")}</h2>
        <nav className="lg-rows" aria-label={t(lang, "nav_tools")}>
          {TOOLS.map(({ to, key, text, Icon, tone }) => (
            <Link key={to} to={to} className={"lg-row-link lg-tone-" + tone}>
              <span className="lg-tool-icon"><Icon size={24} /></span>
              <span><strong>{t(lang, key)}</strong><span className="lg-muted">{t(lang, text)}</span></span><ArrowUpRight size={18} />
            </Link>
          ))}
        </nav>
      </section>
    </div>
  );
}
