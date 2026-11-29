import { Link } from "react-router-dom";
import { ScanLine, MessageCircle, BookOpen, CloudSun, ClipboardList, ArrowUpRight } from "lucide-react";
import { useApp } from "../useApp";
import { getScans } from "../../services/historyService";

const ROWS = [
  { to: "/guide", title: "Disease guide", text: "Symptoms, treatment and prevention for 38 leaf conditions.", Icon: BookOpen },
  { to: "/advisory", title: "Spray and weather", text: "Spray windows and fungal risk for your district.", Icon: CloudSun },
  { to: "/records", title: "Your scans", text: "Past leaves you scanned, kept on this device.", Icon: ClipboardList },
];

export default function Home() {
  const { user, historyUser } = useApp();
  const last = getScans(historyUser)[0];

  return (
    <div className="lg-home">
      <section className="lg-hero">
        <div className="lg-hero-copy">
          <h1 className="lg-hero-title">Find the leaf disease before it spreads.</h1>
          <p className="lg-hero-lede">
            Photograph one leaf. Get the likely disease, what to do today, and what to avoid.
          </p>
          <p className="lg-hero-ta">இலையை படம் எடுங்கள். நோயை உடனே அறியுங்கள்.</p>
          <div className="lg-hero-actions">
            <Link className="lg-btn lg-btn-lg" to="/scan"><ScanLine size={18} /> Scan a leaf</Link>
            <Link className="lg-btn lg-btn-ghost lg-btn-lg" to="/chat"><MessageCircle size={18} /> Ask the assistant</Link>
          </div>
          {user && last && (
            <p className="lg-home-last">
              Last scan: <strong>{last.disease.replace(/___/g, " · ").replace(/_/g, " ")}</strong>
              {" "}({new Date(last.createdAt).toLocaleDateString()})
            </p>
          )}
        </div>
        <div className="lg-hero-photo" role="img" aria-label="Close-up of a green leaf" />
      </section>

      <nav className="lg-rows" aria-label="Tools">
        {ROWS.map(({ to, title, text, Icon }) => (
          <Link key={to} to={to} className="lg-row-link">
            <Icon size={22} />
            <span>
              <strong>{title}</strong>
              <span className="lg-muted">{text}</span>
            </span>
            <ArrowUpRight size={18} />
          </Link>
        ))}
      </nav>
    </div>
  );
}
