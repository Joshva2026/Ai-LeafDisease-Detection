import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowRight, Leaf } from "lucide-react";
import { t } from "./i18n";
import { useApp } from "./useApp";
import LeafReveal from "./LeafReveal";
import "./intro.css";

// A brief cinematic, dimensional leaf reveal; no media download or waiting for
// GPU initialization. Continue and Escape are available immediately.
const TOTAL_MS = 1840;
export default function Intro({ onDone }) {
  const { lang } = useApp();
  const reduce = useReducedMotion();
  const [show, setShow] = useState(true);
  useEffect(() => {
    const timer = setTimeout(() => setShow(false), reduce ? 0 : TOTAL_MS);
    return () => clearTimeout(timer);
  }, [reduce]);

  return (
    <AnimatePresence onExitComplete={onDone}>
      {show && (
        <motion.div
          key="intro"
          className="lg-intro"
          role="dialog" aria-modal="true" aria-label={t(lang,"brand")}
          onKeyDown={e => {
            if (e.key === "Escape") setShow(false);
            if (e.key === "Tab") { e.preventDefault(); e.currentTarget.querySelector("button")?.focus(); }
          }}
          initial={{opacity:1}}
          animate={{opacity:1}}
          exit={{opacity:0}}
          transition={{duration:reduce?0:.28,ease:[.22,.72,.24,1]}}
        >
          <div className="lg-intro-landscape" aria-hidden="true"/>
          <header className="lg-intro-top">
            <span className="lg-intro-top-mark"><Leaf size={19}/></span>
            <span>{t(lang,"hero_eyebrow")}</span>
          </header>
          <div className="lg-intro-stage">
            <div className="lg-intro-light" aria-hidden="true"/>
            <LeafReveal enabled={!reduce}/>
          </div>
          <div className="lg-intro-brand">
            <h1>{t(lang,"brand")}</h1>
            <p>{t(lang,"tagline")}</p>
          </div>
          <footer className="lg-intro-bottom">
            <span>{t(lang,"hero_caption")}</span>
            <button type="button" className="lg-intro-skip" autoFocus onClick={() => setShow(false)}>
              {t(lang,"intro_skip")} <ArrowRight size={18} aria-hidden="true"/>
            </button>
          </footer>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
