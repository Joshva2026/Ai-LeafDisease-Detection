import { motion, useReducedMotion } from "framer-motion";

// Cartoon village farmer. He walks in when the sign-in page opens, stands while you sign in,
// and walks off to the right after a successful sign-in (onLeft then opens the app).
// phase: "enter" | "idle" | "busy" | "leave"
export default function FarmerWalker({ phase, onEntered, onLeft }) {
  const reduce = useReducedMotion();
  const walking = !reduce && phase !== "idle";

  const legSwing = walking
    ? { rotate: [-22, 22, -22], transition: { duration: 0.7, repeat: Infinity, ease: "easeInOut" } }
    : { rotate: 0, transition: { duration: 0.3 } };
  const armSwing = walking
    ? { rotate: [18, -18, 18], transition: { duration: 0.7, repeat: Infinity, ease: "easeInOut" } }
    : { rotate: 0, transition: { duration: 0.3 } };
  const bob = walking ? { y: [0, -4, 0], transition: { duration: 0.35, repeat: Infinity, ease: "easeInOut" } } : { y: 0 };

  return (
    <div className="lg-stage" aria-hidden="true">
      <motion.div
        className="lg-farmer"
        initial={{ x: -260 }}
        animate={{ x: phase === "leave" ? 420 : 0 }}
        transition={
          reduce ? {duration: 0} : phase === "leave"
            ? { duration: 1.6, ease: "easeIn" }
            : { duration: 1.8, ease: [0.22, 1, 0.36, 1] }
        }
        onAnimationComplete={() => {
          if (phase === "leave") onLeft?.();
          else if (phase === "enter") onEntered?.();
        }}
      >
        <motion.svg viewBox="0 0 160 200" width="120" height="150" animate={bob}>
          {/* shadow */}
          <ellipse cx="80" cy="196" rx="42" ry="5" fill="rgba(23,38,28,0.18)" />

          {/* back leg */}
          <motion.g animate={legSwing} style={{ transformOrigin: "70px 136px", transformBox: "view-box" }}>
            <rect x="62" y="132" width="16" height="50" rx="7" fill="#f8fafc" />
            <rect x="60" y="176" width="22" height="10" rx="4" fill="#7c4a22" />
          </motion.g>

          {/* dhoti (white cloth with a green border) */}
          <path d="M50 108 H110 L122 150 H38 Z" fill="#ffffff" stroke="#2f6b3f" strokeWidth="3" />
          <path d="M80 118 L80 148" stroke="#2f6b3f" strokeWidth="2" strokeDasharray="3 4" />

          {/* kurta */}
          <path d="M52 66 Q80 56 108 66 L114 112 Q80 120 46 112 Z" fill="#f3e3bf" stroke="#b7791f" strokeWidth="2" />
          <path d="M80 62 L80 112" stroke="#b7791f" strokeWidth="2" />
          <circle cx="80" cy="74" r="1.6" fill="#b7791f" />
          <circle cx="80" cy="86" r="1.6" fill="#b7791f" />

          {/* front leg */}
          <motion.g animate={{ ...legSwing, rotate: walking ? [22, -22, 22] : 0 }} style={{ transformOrigin: "92px 136px", transformBox: "view-box" }}>
            <rect x="82" y="132" width="16" height="50" rx="7" fill="#f8fafc" />
            <rect x="80" y="176" width="22" height="10" rx="4" fill="#7c4a22" />
          </motion.g>

          {/* back arm (empty hand) */}
          <motion.g animate={{ ...armSwing, rotate: walking ? [-18, 18, -18] : 0 }} style={{ transformOrigin: "52px 74px", transformBox: "view-box" }}>
            <rect x="40" y="72" width="12" height="40" rx="6" fill="#c68642" />
          </motion.g>

          {/* head */}
          <circle cx="80" cy="46" r="22" fill="#c68642" />
          <circle cx="73" cy="46" r="2.4" fill="#2b1b0e" />
          <circle cx="87" cy="46" r="2.4" fill="#2b1b0e" />
          <path d="M70 56 Q80 63 90 56" stroke="#2b1b0e" strokeWidth="2.2" fill="none" strokeLinecap="round" />
          <path d="M72 52 Q80 55 88 52" stroke="#2b1b0e" strokeWidth="2.6" fill="none" strokeLinecap="round" />

          {/* turban (turmeric with folds) */}
          <path d="M56 40 Q80 10 104 40 Q96 30 80 32 Q64 30 56 40 Z" fill="#d9a21b" />
          <path d="M57 42 Q80 22 103 42" stroke="#b7791f" strokeWidth="2.4" fill="none" />
          <path d="M60 36 Q80 18 100 36" stroke="#b7791f" strokeWidth="1.6" fill="none" />

          {/* front arm holding a sprouting leaf */}
          <motion.g animate={armSwing} style={{ transformOrigin: "108px 74px", transformBox: "view-box" }}>
            <rect x="106" y="72" width="12" height="40" rx="6" fill="#c68642" />
            <line x1="118" y1="86" x2="134" y2="60" stroke="#7c4a22" strokeWidth="3" strokeLinecap="round" />
            <path d="M134 60 Q144 44 128 36 Q120 52 134 60 Z" fill="#4ade80" stroke="#2f6b3f" strokeWidth="1.5" />
          </motion.g>
        </motion.svg>
      </motion.div>
      <div className="lg-stage-ground" />
    </div>
  );
}
