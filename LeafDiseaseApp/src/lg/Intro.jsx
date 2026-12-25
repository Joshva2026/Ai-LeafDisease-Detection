import { useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { Leaf, ScanLine, Sparkles } from "lucide-react";
import { t } from "./i18n";
import { useApp } from "./useApp";
import "./intro.css";

const TOTAL_MS = 3600;

// Cinematic splash: a leaf draws itself, a scan beam sweeps across it, the name resolves,
// then the whole frame lifts away. Pure CSS/SVG + framer-motion: works offline, no video file.
export default function Intro({ onDone }) {
  // The intro leaves through its own exit animation; onDone runs only after that finishes.
  const { lang } = useApp();
  const reduce = useReducedMotion();
  const [show, setShow] = useState(true);
  const particles = useMemo(
    () => Array.from({ length: 18 }, (_, i) => ({
      id: i,
      left: `${(i * 37) % 100}%`,
      size: 4 + ((i * 13) % 7),
      delay: (i % 6) * 0.35,
      duration: 6 + (i % 5),
    })),
    []
  );

  useEffect(() => {
    const timer = setTimeout(() => setShow(false), reduce ? 0 : TOTAL_MS);
    return () => clearTimeout(timer);
  }, [reduce]);

  const name = t(lang, "brand").split("");

  return (
    <AnimatePresence onExitComplete={onDone}>
      {show && (
      <motion.div
        key="intro"
        className="lg-intro"
        role="dialog" aria-modal="true" aria-label={t(lang, "brand")}
        onClick={() => setShow(false)}
        onKeyDown={e => { if (e.key === "Escape") setShow(false); if (e.key === "Tab") { e.preventDefault(); e.currentTarget.querySelector(".lg-intro-skip")?.focus(); } }}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0, scale: 1.02, filter: "blur(10px)" }}
        transition={{ duration: reduce ? 0 : 1.1, ease: [0.4, 0, 0.2, 1] }}
      >
        <div className="lg-intro-glow" aria-hidden="true" />
        {particles.map((p) => (
          <span
            key={p.id}
            className="lg-intro-particle"
            style={{ left: p.left, width: p.size, height: p.size, animationDelay: `${p.delay}s`, animationDuration: `${p.duration}s` }}
            aria-hidden="true"
          />
        ))}

        <div className="lg-intro-stage">
          <motion.div
            className="lg-intro-mark"
            initial={{ scale: 0.6, rotate: -12, opacity: 0 }}
            animate={{ scale: 1, rotate: 0, opacity: 1 }}
            transition={{ duration: 1.1, ease: [0.16, 1, 0.3, 1] }}
          >
            <svg viewBox="0 0 120 120" className="lg-intro-svg" aria-hidden="true">
              <motion.path
                d="M60 14 C92 26 104 62 92 92 C84 110 70 106 60 98 C48 106 34 110 28 92 C16 62 28 26 60 14 Z"
                fill="none" stroke="#86efac" strokeWidth="3" strokeLinecap="round"
                initial={{ pathLength: 0 }} animate={{ pathLength: 1 }}
                transition={{ duration: 1.4, ease: "easeInOut" }}
              />
              <motion.path
                d="M60 104 L60 34 M60 70 L44 56 M60 56 L76 44"
                fill="none" stroke="#4ade80" strokeWidth="3" strokeLinecap="round"
                initial={{ pathLength: 0 }} animate={{ pathLength: 1 }}
                transition={{ duration: 0.9, delay: 1.2, ease: "easeOut" }}
              />
            </svg>
            <motion.span
              className="lg-intro-beam"
              initial={{ top: "-10%", opacity: 0 }}
              animate={{ top: ["-10%", "110%"], opacity: [0, 1, 0] }}
              transition={{ duration: 1.3, delay: 1.5, ease: "easeInOut" }}
              aria-hidden="true"
            />
            <motion.span
              className="lg-intro-ring"
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: [0.8, 1.35], opacity: [0.6, 0] }}
              transition={{ duration: 1.6, delay: 2.4, repeat: 0 }}
              aria-hidden="true"
            />
          </motion.div>

          <h1 className="lg-intro-name" aria-label={t(lang, "brand")}>
            {name.map((ch, i) => (
              <motion.span
                key={i}
                initial={{ opacity: 0, y: 24, filter: "blur(8px)" }}
                animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                transition={{ duration: 0.5, delay: 1.9 + i * 0.045, ease: "easeOut" }}
                style={{ display: "inline-block", whiteSpace: ch === " " ? "pre" : "normal" }}
              >
                {ch}
              </motion.span>
            ))}
          </h1>

          <motion.p
            className="lg-intro-tagline"
            initial={{ opacity: 0, letterSpacing: "0.6em" }}
            animate={{ opacity: 1, letterSpacing: "0.12em" }}
            transition={{ duration: 1.2, delay: 2.7 }}
          >
            <Sparkles size={14} /> {t(lang, "tagline")} <Sparkles size={14} />
          </motion.p>

          <motion.div className="lg-intro-icons" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 3.0, duration: 0.6 }}>
            <span><ScanLine size={16} /> {t(lang, "intro_scan")}</span>
            <span><Leaf size={16} /> {t(lang, "intro_diagnose")}</span>
            <span><Sparkles size={16} /> {t(lang, "intro_advise")}</span>
          </motion.div>
        </div>

        <button type="button" className="lg-intro-skip" autoFocus onClick={() => setShow(false)}>{t(lang, "intro_skip")}</button>
      </motion.div>
      )}
    </AnimatePresence>
  );
}
