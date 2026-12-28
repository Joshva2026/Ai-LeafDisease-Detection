import { useState } from "react";
import { Link } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import { ScanLine, MessageCircle, BookOpen, CloudSun, ClipboardList, ArrowUpRight, ArrowRight, Camera, Brain, ShieldCheck, Leaf, CheckCircle2, AlertTriangle, Crosshair, FlaskConical, Eye, Lock, Languages } from "lucide-react";
import { useApp } from "../useApp";
import { getScans } from "../../services/historyService";
import { parseClass } from "../../utils/classNames";
import { t } from "../i18n";

const TOOLS = [
  { to: "/guide", key: "nav_encyclopedia", text: "field_guide_note", Icon: BookOpen, tone: "guide" },
  { to: "/advisory", key: "nav_advisory", text: "field_weather_note", Icon: CloudSun, tone: "weather" },
  { to: "/chat", key: "nav_chat", text: "field_chat_note", Icon: MessageCircle, tone: "chat" },
  { to: "/records", key: "nav_records", text: "field_record_note", Icon: ClipboardList, tone: "journal" },
];
const WORKFLOW = [
  { Icon: Camera, title: "wf_1_title", text: "wf_1_text" },
  { Icon: ShieldCheck, title: "wf_2_title", text: "wf_2_text" },
  { Icon: Brain, title: "wf_3_title", text: "wf_3_text" },
  { Icon: CheckCircle2, title: "wf_4_title", text: "wf_4_text" },
];
const CROPS = [
  { id: "tomato", name: "Tomato", label: "cmp_crop_tomato", healthy: "cmp_tomato_h", diseased: "cmp_tomato_d" },
  { id: "apple", name: "Apple", label: "cmp_crop_apple", healthy: "cmp_apple_h", diseased: "cmp_apple_d" },
  { id: "potato", name: "Potato", label: "cmp_crop_potato", healthy: "cmp_potato_h", diseased: "cmp_potato_d" },
];
const EVIDENCE = [
  { value: "95.54%", label: "ev_stat_acc", note: "ev_stat_acc_note" },
  { value: "94.32%", label: "ev_stat_f1", note: "ev_stat_f1_note" },
  { value: "54,284", label: "ev_stat_data", note: "ev_stat_data_note" },
  { value: "38", label: "ev_stat_classes", note: "ev_stat_classes_note" },
];
function SectionTitle({ lang, eyebrow, title, desc, Icon = Leaf }) {
  return <div className="field-section-title"><span className="field-eyebrow"><Icon size={16} />{t(lang, eyebrow)}</span><h2 className="lg-h1">{t(lang, title)}</h2>{desc && <p className="lg-sub">{t(lang, desc)}</p>}</div>;
}
export default function Home() {
  const { lang, historyUser } = useApp();
  const reduced = useReducedMotion();
  const [cropId, setCropId] = useState("tomato");
  const last = getScans(historyUser).find(item => typeof item?.disease === "string" && item.disease.trim() && Number.isFinite(new Date(item.createdAt).getTime()));
  const parsed = last && parseClass(last.disease);
  const crop = CROPS.find(c => c.id === cropId) ?? CROPS[0];
  const reveal = reduced || typeof IntersectionObserver === "undefined" ? {} : {initial: {opacity: 0, y: 16}, whileInView: {opacity: 1, y: 0}, viewport: {once: true, amount: .1}, transition: {duration: .5}};
  return <div className="lg-home field-home">
    <section className="field-hero" aria-labelledby="hero-title">
      <motion.div className="field-hero-copy" initial={!reduced && {opacity: 0, y: 15}} animate={{opacity: 1, y: 0}} transition={{duration: .5}}>
        <span className="field-eyebrow"><span className="field-status-dot" />{t(lang,"hero_eyebrow")}</span>
        <h1 id="hero-title">{t(lang,"field_hero_one")}<br/><em>{t(lang,"field_hero_two")}</em></h1>
        <p>{t(lang,"hero_lede")}</p>
        <div className="field-hero-actions"><Link className="lg-btn field-primary" to="/scan"><ScanLine size={20}/>{t(lang,"scan_cta")}<ArrowRight size={18}/></Link><Link className="lg-btn lg-btn-ghost" to="/guide">{t(lang,"nav_encyclopedia")}<ArrowUpRight size={17}/></Link></div>
        <div className="field-hero-note"><ShieldCheck size={18}/>{t(lang,"home_tip")}</div>
        <div className="field-facts">{[["38","field_conditions"],["14","field_crops"],["EN / TA","language"]].map(([value,key])=><div key={key}><strong>{value}</strong><span>{t(lang,key)}</span></div>)}</div>
      </motion.div>
      <figure className="field-hero-art"><img src="/assets/field-specimen.webp" alt={t(lang,"field_specimen_alt")} fetchPriority="high"/><div className="field-photo-shade" aria-hidden="true"/><div className="field-art-head"><span><Crosshair size={15}/>{t(lang,"hero_specimen")}</span><span>LG / 01</span></div><div className="field-focus" aria-hidden="true"><i/><i/><i/><i/><b/></div><figcaption className="field-art-caption"><span><strong>{t(lang,"hero_caption")}</strong><small>{t(lang,"field_illustration_note")}</small></span><span className="field-art-mark"><Leaf size={25}/></span></figcaption></figure>
    </section>
    <section className="field-tool-section" aria-labelledby="tools-title"><div className="field-section-bar"><h2 id="tools-title" className="lg-h2">{t(lang,"home_tools_title")}</h2><span className="lg-muted">{t(lang,"field_tool_note")}</span></div><div className="field-tool-grid">{TOOLS.map(({to,key,text,Icon,tone})=><Link key={to} className={`field-tool field-tool-${tone}`} to={to}><span className="field-tool-icon"><Icon size={22}/></span><ArrowUpRight className="field-tool-arrow" size={19}/><strong>{t(lang,key)}</strong><span>{t(lang,text)}</span></Link>)}</div></section>
    <motion.section {...reveal} className="field-library"><div className="field-library-copy"><SectionTitle lang={lang} eyebrow="field_library_label" title="field_library_title" desc="field_library_intro" Icon={BookOpen}/><div className="field-crop-select" role="group" aria-label={t(lang,"guide_crop_label")}>{CROPS.map(c=><button key={c.id} type="button" aria-pressed={c.id===cropId} className={c.id===cropId?"active":""} onClick={()=>setCropId(c.id)}>{t(lang,c.label)}</button>)}</div><div className="field-crop-details" aria-live="polite"><div><span><CheckCircle2 size={17}/>{t(lang,"cmp_healthy_label")}</span><p>{t(lang,crop.healthy)}</p></div><div><span><AlertTriangle size={17}/>{t(lang,"cmp_diseased_label")}</span><p>{t(lang,crop.diseased)}</p></div></div><Link to={`/guide?crop=${encodeURIComponent(crop.name)}`} className="lg-btn lg-btn-ghost">{t(lang,"nav_encyclopedia")}<ArrowUpRight size={17}/></Link></div><figure className="field-crop-plate"><img key={crop.id} src={`/assets/plant_guide/${crop.id}_leaf.jpg`} alt={t(lang,crop.label)} loading="lazy"/><figcaption><span><small>{t(lang,"field_reference_label")}</small><strong>{t(lang,crop.label)}</strong></span><span className="lg-muted">{t(lang,"field_reference_note")}</span></figcaption></figure></motion.section>
    <motion.section {...reveal} className="field-method"><SectionTitle lang={lang} eyebrow="wf_eyebrow" title="wf_title" Icon={ScanLine}/><ol className="field-method-grid">{WORKFLOW.map(({Icon,title,text},i)=><li key={title}><div className="field-method-step"><span>{String(i+1).padStart(2,"0")}</span><Icon size={25}/></div><strong>{t(lang,title)}</strong><p>{t(lang,text)}</p></li>)}</ol></motion.section>
    <motion.section {...reveal} className="field-research"><SectionTitle lang={lang} eyebrow="ev_eyebrow" title="ev_title" desc="ev_sub" Icon={FlaskConical}/><div className="field-evidence-grid">{EVIDENCE.map(({value,label,note})=><div key={label}><strong>{value}</strong><span>{t(lang,label)}</span><small>{t(lang,note)}</small></div>)}</div><p className="field-research-note"><AlertTriangle size={18}/>{t(lang,"ev_caveat")}</p></motion.section>
    <motion.section {...reveal} className="field-closing"><Link className="field-journal" to="/records"><div><span className="field-eyebrow"><ClipboardList size={16}/>{t(lang,"hero_journal")}</span><h2 className="lg-h2">{t(lang,"last_scan")}</h2></div>{last?.thumb?<img src={last.thumb} alt=""/>:<span className="field-empty-leaf"><Leaf size={27}/></span>}<div><strong>{parsed?parsed.healthy?t(lang,"healthy"):parsed.condition:t(lang,"hero_last_empty")}</strong><p className="lg-muted">{last?new Intl.DateTimeFormat(lang==="ta"?"ta-IN":"en-IN").format(new Date(last.createdAt)):t(lang,"hero_last_desc")}</p></div><ArrowUpRight size={20}/></Link><div className="field-safe">{[[Eye,"feat_2_title","feat_2_text"],[Languages,"feat_3_title","feat_3_text"],[Lock,"feat_4_title","feat_4_text"]].map(([Icon,key,text])=><div key={key}><Icon size={20}/><span><strong>{t(lang,key)}</strong><small>{t(lang,text)}</small></span></div>)}</div></motion.section>
  </div>;
}
