import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ChevronDown, Leaf } from "lucide-react";
import { t } from "./i18n";
import { useApp } from "./useApp";
import LeafReveal from "./LeafReveal";
import "./intro.css";

// A brief cinematic, dimensional leaf reveal; no media download or waiting for
// GPU initialization. Opening is always an explicit action; Escape is available immediately.
const SETTLE_MS = 1540;
export default function Intro({ onDone }) {
  const { lang } = useApp();
  const reduce = useReducedMotion();
  const [show, setShow] = useState(true);
  const [ready, setReady] = useState(Boolean(reduce));
  const button = useRef(null);
  const dialog = useRef(null);
  useEffect(() => {
    const timer = setTimeout(() => setReady(true), reduce ? 0 : SETTLE_MS);
    return () => clearTimeout(timer);
  }, [reduce]);
  useEffect(() => { (ready ? button.current : dialog.current)?.focus({preventScroll:true}); }, [ready]);

  return (
    <AnimatePresence onExitComplete={onDone}>
      {show && (
        <motion.div
          key="intro" ref={dialog}
          className="lg-intro"
          role="dialog" aria-modal="true" aria-label={t(lang,"brand")} tabIndex={-1}
          onKeyDown={e => {
            if (e.key === "Escape") setShow(false);
            if (e.key === "Tab") { e.preventDefault(); if (ready) button.current?.focus(); }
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
            <div className="lg-intro-specimen">
              <LeafReveal enabled={!reduce}/>
              <button type="button" className="lg-intro-skip" ref={button} disabled={!ready} aria-hidden={!ready} data-ready={ready} onClick={() => setShow(false)}>
                {t(lang,"intro_skip")} <ChevronDown size={14} aria-hidden="true"/>
              </button>
            </div>
          </div>
          <div className="lg-intro-brand">
            <h1>{t(lang,"brand")}</h1>
            <p>{t(lang,"tagline")}</p>
          </div>
          <footer className="lg-intro-bottom">
            <span>{t(lang,"hero_caption")}</span>
          </footer>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
