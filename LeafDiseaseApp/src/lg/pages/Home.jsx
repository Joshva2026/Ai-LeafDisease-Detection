import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { motion, useScroll, useTransform, useReducedMotion } from "framer-motion";
import {
  ScanLine, MessageCircle, BookOpen, CloudSun, ClipboardList, ArrowUpRight,
  Camera, Brain, ShieldCheck, Leaf, ChevronRight, Sparkles, Eye, Lock,
  Languages, CheckCircle2, AlertTriangle, FlaskConical, Smartphone, Monitor,
} from "lucide-react";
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

const WORKFLOW = [
  { Icon: Camera, title: "wf_1_title", text: "wf_1_text" },
  { Icon: ShieldCheck, title: "wf_2_title", text: "wf_2_text" },
  { Icon: Brain, title: "wf_3_title", text: "wf_3_text" },
  { Icon: CheckCircle2, title: "wf_4_title", text: "wf_4_text" },
];

const COMPARISONS = [
  {
    id: "tomato",
    labelKey: "cmp_crop_tomato",
    healthyImg: "/assets/plant_guide/dataset/Tomato___healthy.jpg",
    diseasedImg: "/assets/plant_guide/dataset/Tomato___Early_blight.jpg",
    healthyDescKey: "cmp_tomato_h",
    diseasedDescKey: "cmp_tomato_d",
  },
  {
    id: "apple",
    labelKey: "cmp_crop_apple",
    healthyImg: "/assets/plant_guide/dataset/Apple___healthy.jpg",
    diseasedImg: "/assets/plant_guide/dataset/Apple___Black_rot.jpg",
    healthyDescKey: "cmp_apple_h",
    diseasedDescKey: "cmp_apple_d",
  },
  {
    id: "potato",
    labelKey: "cmp_crop_potato",
    healthyImg: "/assets/plant_guide/dataset/Potato___healthy.jpg",
    diseasedImg: "/assets/plant_guide/dataset/Potato___Late_blight.jpg",
    healthyDescKey: "cmp_potato_h",
    diseasedDescKey: "cmp_potato_d",
  },
];

const EVIDENCE = [
  { value: "95.54%", labelKey: "ev_stat_acc", noteKey: "ev_stat_acc_note" },
  { value: "94.32%", labelKey: "ev_stat_f1", noteKey: "ev_stat_f1_note" },
  { value: "54,284", labelKey: "ev_stat_data", noteKey: "ev_stat_data_note" },
  { value: "38", labelKey: "ev_stat_classes", noteKey: "ev_stat_classes_note" },
];

const fadeUp = {
  hidden: { opacity: 0, y: 22 },
  show: (delay = 0) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.55, delay, ease: [0.22, 1, 0.36, 1] },
  }),
};

export default function Home() {
  const { lang, historyUser } = useApp();
  const reduce = useReducedMotion();
  const [cropId, setCropId] = useState("tomato");
  const heroRef = useRef(null);
  const { scrollYProgress } = useScroll({ target: heroRef, offset: ["start start", "end start"] });
  const leafParallaxY = useTransform(scrollYProgress, [0, 1], [0, reduce ? 0 : -46]);
  const phoneParallaxY = useTransform(scrollYProgress, [0, 1], [0, reduce ? 0 : 28]);

  const last = getScans(historyUser)[0];
  const parsed = last && parseClass(last.disease);
  const activeCrop = COMPARISONS.find((c) => c.id === cropId) ?? COMPARISONS[0];
  const revealProps = reduce
    ? {}
    : { initial: "hidden", whileInView: "show", viewport: { once: true, amount: 0.16 } };

  return (
    <div className="lg-home">
      {/* 1. Cinematic Editorial Hero */}
      <section className="lg-hero lg-hero-editorial" ref={heroRef} aria-labelledby="hero-title">
        <motion.div className="lg-hero-botanical" aria-hidden="true" style={{ y: leafParallaxY }}>
          <svg viewBox="0 0 260 340" fill="none">
            <path d="M130 20C210 60 238 170 198 258C178 302 146 312 130 322C114 312 82 302 62 258C22 170 50 60 130 20Z" fill="currentColor" opacity="0.14" />
            <path d="M130 320V60M130 132L188 102M130 176L76 144M130 226L182 198M130 264L86 240" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" opacity="0.32" />
          </svg>
        </motion.div>

        <div className="lg-hero-copy">
          <motion.span className="lg-kicker" initial={reduce ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45 }}>
            <Leaf size={15} aria-hidden="true" />{t(lang, "hero_eyebrow")}
            <span className="lg-kicker-dot" aria-hidden="true" />
            <span>{t(lang, "hero_badge_classes")}</span>
          </motion.span>
          <motion.h1
            className="lg-hero-title"
            id="hero-title"
            initial={reduce ? false : { opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.08 }}
          >
            {t(lang, "hero_title")}
          </motion.h1>
          <motion.p
            className="lg-hero-lede"
            initial={reduce ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.16 }}
          >
            {t(lang, "hero_lede")}
          </motion.p>
          <motion.div
            className="lg-hero-actions"
            initial={reduce ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.24 }}
          >
            <Link className="lg-btn lg-btn-lg" to="/scan">
              <ScanLine size={20} /> {t(lang, "scan_cta")} <ChevronRight size={17} />
            </Link>
            <Link className="lg-btn lg-btn-ghost lg-btn-lg" to="/guide">
              <BookOpen size={18} /> {t(lang, "nav_encyclopedia")}
            </Link>
          </motion.div>
          <p className="lg-field-note">
            <ShieldCheck size={17} aria-hidden="true" />
            {t(lang, "home_tip")}
          </p>
        </div>

        {/* Layered real LeafGuard scan preview */}
        <div className="lg-hero-stage">
          <div className="lg-hero-backdrop-photo">
            <img src="/assets/farmer_hero.jpg" alt={t(lang, "hero_photo_alt")} fetchPriority="high" />
            <div className="lg-photo-fade" aria-hidden="true" />
          </div>
          <motion.div className="lg-phone-mock" style={{ y: phoneParallaxY }}>
            <div className="lg-phone-notch" aria-hidden="true" />
            <div className="lg-phone-screen">
              <div className="lg-phone-top">
                <span className="lg-phone-brand"><Leaf size={13} /> {t(lang, "brand")}</span>
                <span className="lg-phone-pill">{t(lang, "hero_preview_label")}</span>
              </div>
              <div className="lg-phone-img-wrap">
                <img src="/assets/plant_guide/dataset/Tomato___Early_blight.jpg" alt={t(lang, "hero_preview_crop")} />
                <div className="lg-hero-frame lg-phone-frame" aria-hidden="true"><i /><i /><i /><i /><span /></div>
              </div>
              <div className="lg-phone-card">
                <div className="lg-phone-card-row">
                  <strong>{t(lang, "hero_preview_crop")}</strong>
                  <span className="lg-phone-warn"><AlertTriangle size={12} /> {t(lang, "hero_preview_status")}</span>
                </div>
                <p className="lg-phone-note">{t(lang, "hero_preview_note")}</p>
                <Link to="/scan" className="lg-phone-cta">{t(lang, "hero_preview_cta")} <ChevronRight size={14} /></Link>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* 2. Asymmetric Features Bento Panel */}
      <motion.section className="lg-bento-section" aria-labelledby="feat-title" {...revealProps} variants={fadeUp}>
        <div className="lg-section-intro">
          <span className="lg-kicker"><Sparkles size={14} aria-hidden="true" />{t(lang, "feat_eyebrow")}</span>
          <h2 className="lg-h1 lg-display-sm" id="feat-title">{t(lang, "feat_title")}</h2>
        </div>
        <div className="lg-bento-grid">
          <article className="lg-bento-card lg-bento-wide lg-bento-forest">
            <span className="lg-bento-icon"><Leaf size={24} /></span>
            <h3 className="lg-h2">{t(lang, "feat_1_title")}</h3>
            <p>{t(lang, "feat_1_text")}</p>
            <div className="lg-bento-strip">
              <img src="/assets/plant_guide/tomato_leaf.jpg" alt="" loading="lazy" />
              <img src="/assets/plant_guide/apple_leaf.jpg" alt="" loading="lazy" />
              <img src="/assets/plant_guide/corn_leaf.jpg" alt="" loading="lazy" />
              <img src="/assets/plant_guide/grape_leaf.jpg" alt="" loading="lazy" />
            </div>
          </article>
          <article className="lg-bento-card lg-bento-ivory">
            <span className="lg-bento-icon"><Eye size={22} /></span>
            <h3 className="lg-h2">{t(lang, "feat_2_title")}</h3>
            <p className="lg-muted">{t(lang, "feat_2_text")}</p>
          </article>
          <article className="lg-bento-card lg-bento-sage">
            <span className="lg-bento-icon"><Languages size={22} /></span>
            <h3 className="lg-h2">{t(lang, "feat_3_title")}</h3>
            <p className="lg-muted">{t(lang, "feat_3_text")}</p>
          </article>
          <article className="lg-bento-card lg-bento-ivory lg-bento-wide">
            <div className="lg-bento-row">
              <div>
                <span className="lg-bento-icon"><Lock size={22} /></span>
                <h3 className="lg-h2">{t(lang, "feat_4_title")}</h3>
                <p className="lg-muted">{t(lang, "feat_4_text")}</p>
              </div>
              <Link className="lg-btn lg-btn-ghost" to="/records">{t(lang, "nav_records")} <ArrowUpRight size={16} /></Link>
            </div>
          </article>
        </div>
      </motion.section>

      {/* 3. Genuine Healthy vs Diseased Comparison */}
      <motion.section className="lg-compare-section" aria-labelledby="cmp-title" {...revealProps} variants={fadeUp}>
        <div className="lg-compare-head">
          <div>
            <span className="lg-kicker"><FlaskConical size={14} aria-hidden="true" />{t(lang, "cmp_eyebrow")}</span>
            <h2 className="lg-h1 lg-display-sm" id="cmp-title">{t(lang, "cmp_title")}</h2>
            <p className="lg-sub">{t(lang, "cmp_sub")}</p>
          </div>
          <div className="lg-crop-tabs" role="tablist" aria-label={t(lang, "guide_crop_label")}>
            {COMPARISONS.map((c) => (
              <button
                key={c.id}
                type="button"
                role="tab"
                aria-selected={c.id === activeCrop.id}
                className={c.id === activeCrop.id ? "active" : ""}
                onClick={() => setCropId(c.id)}
              >
                {t(lang, c.labelKey)}
              </button>
            ))}
          </div>
        </div>
        <div className="lg-compare-grid">
          <article className="lg-compare-card">
            <div className="lg-compare-img-wrap">
              <img src={activeCrop.healthyImg} alt={`${t(lang, activeCrop.labelKey)} — ${t(lang, "cmp_healthy_label")}`} loading="lazy" />
              <span className="lg-badge"><CheckCircle2 size={14} /> {t(lang, "cmp_healthy_label")}</span>
            </div>
            <p>{t(lang, activeCrop.healthyDescKey)}</p>
          </article>
          <article className="lg-compare-card lg-compare-card-warn">
            <div className="lg-compare-img-wrap">
              <img src={activeCrop.diseasedImg} alt={`${t(lang, activeCrop.labelKey)} — ${t(lang, "cmp_diseased_label")}`} loading="lazy" />
              <span className="lg-badge lg-badge-warn"><AlertTriangle size={14} /> {t(lang, "cmp_diseased_label")}</span>
            </div>
            <p>{t(lang, activeCrop.diseasedDescKey)}</p>
          </article>
        </div>
      </motion.section>

      {/* 4. Four-Step Workflow */}
      <motion.section className="lg-wf-section" aria-labelledby="wf-title" {...revealProps} variants={fadeUp}>
        <div className="lg-section-intro">
          <span className="lg-kicker"><ScanLine size={14} aria-hidden="true" />{t(lang, "wf_eyebrow")}</span>
          <h2 className="lg-h1 lg-display-sm" id="wf-title">{t(lang, "wf_title")}</h2>
        </div>
        <ol className="lg-wf-grid" aria-labelledby="wf-title">
          {WORKFLOW.map(({ Icon, title, text }, i) => (
            <motion.li key={title} className="lg-wf-card" variants={fadeUp} custom={i * 0.08}>
              <span className="lg-how-num">{String(i + 1).padStart(2, "0")}</span>
              <span className="lg-how-icon"><Icon size={23} aria-hidden="true" /></span>
              <strong>{t(lang, title)}</strong>
              <span className="lg-muted">{t(lang, text)}</span>
            </motion.li>
          ))}
        </ol>
      </motion.section>

      {/* 5. Mobile & Web Showcase */}
      <motion.section className="lg-showcase-section" aria-labelledby="sc-title" {...revealProps} variants={fadeUp}>
        <div className="lg-showcase-copy">
          <span className="lg-kicker"><Smartphone size={14} aria-hidden="true" />{t(lang, "sc_eyebrow")}</span>
          <h2 className="lg-h1 lg-display-sm" id="sc-title">{t(lang, "sc_title")}</h2>
          <p className="lg-sub">{t(lang, "sc_sub")}</p>
          <div className="lg-showcase-chips">
            <span className="lg-badge"><Smartphone size={14} /> {t(lang, "sc_mob_tag")}</span>
            <span className="lg-badge"><Monitor size={14} /> {t(lang, "sc_web_caption")}</span>
          </div>
          <Link className="lg-btn" to="/scan" style={{ alignSelf: "flex-start" }}>
            <ScanLine size={18} /> {t(lang, "scan_cta")}
          </Link>
        </div>
        <div className="lg-showcase-frames" aria-hidden="true">
          <div className="lg-web-frame">
            <div className="lg-web-bar"><i /><i /><i /><span>leafguard</span></div>
            <img src="/assets/agronomy_lab.jpg" alt="" loading="lazy" />
            <div className="lg-web-caption">{t(lang, "sc_web_caption")}</div>
          </div>
          <div className="lg-mini-phone">
            <img src="/assets/plant_guide/dataset/Apple___Black_rot.jpg" alt="" loading="lazy" />
            <span>{t(lang, "sc_mob_caption")}</span>
          </div>
        </div>
      </motion.section>

      {/* 6. Verified Research Evidence */}
      <motion.section className="lg-evidence-panel" aria-labelledby="ev-title" {...revealProps} variants={fadeUp}>
        <div className="lg-section-intro">
          <span className="lg-kicker"><FlaskConical size={14} aria-hidden="true" />{t(lang, "ev_eyebrow")}</span>
          <h2 className="lg-h1 lg-display-sm" id="ev-title">{t(lang, "ev_title")}</h2>
          <p className="lg-sub">{t(lang, "ev_sub")}</p>
        </div>
        <div className="lg-evidence-grid">
          {EVIDENCE.map((item) => (
            <div key={item.labelKey} className="lg-evidence-stat">
              <strong>{item.value}</strong>
              <span>{t(lang, item.labelKey)}</span>
              <small>{t(lang, item.noteKey)}</small>
            </div>
          ))}
        </div>
        <p className="lg-evidence-caveat"><AlertTriangle size={16} aria-hidden="true" /> {t(lang, "ev_caveat")}</p>
      </motion.section>

      {/* 7. Last Scan Journal & Field Tools */}
      <section className="lg-field-dashboard lg-bottom-dashboard" aria-labelledby="journal-title">
        <Link className="lg-journal-card" to="/records">
          <div className="lg-section-header"><h2 id="journal-title" className="lg-h2">{t(lang, "hero_journal")}</h2><ArrowUpRight size={19} /></div>
          <div className="lg-journal-inner">
            {last?.thumb ? <img src={last.thumb} alt="" className="lg-journal-thumb" /> : <div className="lg-journal-empty"><Leaf size={33} /></div>}
            <div>
              <span className="lg-muted">{t(lang, "last_scan")}</span>
              <strong>{parsed ? (parsed.healthy ? t(lang, "healthy") : parsed.condition) : t(lang, "hero_last_empty")}</strong>
              <span className="lg-muted">{last ? new Intl.DateTimeFormat(lang === "ta" ? "ta-IN" : "en-IN").format(new Date(last.createdAt)) : t(lang, "hero_last_desc")}</span>
            </div>
          </div>
        </Link>
        <nav className="lg-rows lg-rows-compact" aria-label={t(lang, "nav_tools")}>
          {TOOLS.map(({ to, key, text, Icon, tone }) => (
            <Link key={to} to={to} className={"lg-row-link lg-tone-" + tone}>
              <span className="lg-tool-icon"><Icon size={22} /></span>
              <span><strong>{t(lang, key)}</strong><span className="lg-muted">{t(lang, text)}</span></span>
              <ArrowUpRight size={18} />
            </Link>
          ))}
        </nav>
      </section>
    </div>
  );
}
