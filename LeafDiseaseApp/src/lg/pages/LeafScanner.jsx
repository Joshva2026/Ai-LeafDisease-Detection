import CameraCapture from "../CameraCapture";
import EvidenceSources from "../EvidenceSources";
import { useRef, useState, useEffect } from "react";
import { ImagePlus, Loader2, RotateCcw, CheckCircle2, AlertTriangle, Save, Sun, Focus, Scan, Leaf } from "lucide-react";
import api, { API_BASE_URL, errorMessage } from "../../api/api";
import diseaseData from "../../data/diseaseData";
import { addScan } from "../../services/historyService";
import { resizeToCanvas, canvasToBlob } from "../../utils/imageTools";
import { parseClass } from "../../utils/classNames";
import { useApp } from "../useApp";
import { t, CONFIDENCE_KEYS } from "../i18n";

const STAGES = ["checking", "analysing"];
const STAGE_KEYS = { checking: "stage_checking", analysing: "stage_analysing" };

// Server gives the tier; fall back to the same thresholds for older servers.
function confidenceTier(result) {
  if (result.confidence_level) return result.confidence_level;
  if (result.confidence >= 85) return "High";
  if (result.confidence >= 65) return "Medium";
  return "Low";
}

export default function LeafScanner() {
  const { lang, historyUser } = useApp();
  const fileInput = useRef(null);
  const [preview, setPreview] = useState("");
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [stage, setStage] = useState("");
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);
  const [view, setView] = useState("heatmap");
  const [aiReport, setAiReport] = useState(null);
  const [reportLoading, setReportLoading] = useState(false);
  const reportRequest = useRef(0);
  const [saved, setSaved] = useState(false);

  useEffect(() => () => preview && URL.revokeObjectURL(preview), [preview]);

  const pickFile = (picked) => {
    if (!picked) return;
    reportRequest.current++;
    setReportLoading(false);
    setError("");
    setResult(null);
    setAiReport(null);
    setSaved(false);
    setFile(picked);
    setPreview(URL.createObjectURL(picked));
  };

  const reset = () => {
    reportRequest.current++;
    setReportLoading(false);
    setFile(null);
    setPreview("");
    setResult(null);
    setAiReport(null);
    setError("");
    setSaved(false);
    if (fileInput.current) fileInput.current.value = "";
  };

  const analyse = async () => {
    if (!file) return;
    reportRequest.current++;
    setReportLoading(false);
    setLoading(true);
    setStage("checking");
    setError("");
    setSaved(false);
    setResult(null);
    setAiReport(null);
    try {
      // Resize on the device first: smaller upload, same input size the model uses.
      const canvas = await resizeToCanvas(file, 1024);
      const blob = await canvasToBlob(canvas, 0.85);
      const form = new FormData();
      form.append("image", blob, "leaf.jpg");

      setStage("analysing");
      const { data } = await api.post("/predict", form, { headers: { "Content-Type": "multipart/form-data" } });
      if (!data.success) {
        setError(data.error || "The leaf could not be analysed.");
        return;
      }
      setView("heatmap");
      setResult(data);

      // Signed-in users get an advisory written for this exact disease (NVIDIA route, local data as fallback).
      if (historyUser && data.decision_status !== "needs_verification") {
        const requestId = ++reportRequest.current;
        setReportLoading(true);
        api.post("/api/ai/farmer-report", { plant: data.plant, disease: data.disease, confidence: data.confidence, lang })
          .then(({ data: r }) => {
            if (requestId === reportRequest.current && r.success && r.structured_report) setAiReport(r);
          })
          .catch(() => {})
          .finally(() => {
            if (requestId === reportRequest.current) setReportLoading(false);
          });
      }

      // A reference disagreement is not a confirmed diagnosis. Require a retake
      // rather than storing a misleading disease record.
      if (data.decision_status === "needs_verification") return;
      // Keep a small thumbnail on this device so the record survives without the server copy.
      const thumbCanvas = await resizeToCanvas(file, 240);
      const thumb = thumbCanvas.toDataURL("image/jpeg", 0.6);
      const record = addScan(historyUser, {
        disease: data.disease,
        plant: data.plant,
        health_status: data.health_status,
        severity: data.severity,
        confidence: data.confidence,
        top_predictions: data.top_predictions,
        thumb,
      });
      setSaved(Boolean(record));
    } catch (err) {
      const id = err.response?.headers?.["x-request-id"];
      const message = err.response ? errorMessage(err) : t(lang, "scan_failed");
      setError(id ? `${message} (${id})` : message);
    } finally {
      setLoading(false);
      setStage("");
    }
  };

  const info = result && result.decision_status !== "needs_verification" ? diseaseData[result.disease] : null;
  const parsed = result ? parseClass(result.disease) : null;
  const tier = result ? confidenceTier(result) : "";
  const gradcamSrc = result?.gradcam_url ? `${API_BASE_URL}${result.gradcam_url}` : "";
  // Heatmap view needs the server Grad-CAM image; otherwise show the photo the user picked.
  const photoSrc = view === "heatmap" && gradcamSrc ? gradcamSrc : preview;

  return (
    <div className="lg-scanner">
      <h1 className="lg-h1">{t(lang, "scanner_title")}</h1>
      <p className="lg-sub">{t(lang, "scanner_help")}</p>

      <div className="lg-grid-2">
        {/* Capture card */}
        <section className="lg-card lg-card-pad">
          {!preview ? (
            <>
              <div className="lg-sources">
                <CameraCapture lang={lang} onPhoto={pickFile} />
                <button className="lg-drop" onClick={() => fileInput.current?.click()} type="button">
                  <ImagePlus size={30} color="var(--lg-green)" />
                  <strong>{t(lang, "upload")}</strong>
                  <span className="lg-muted">{t(lang, "upload_hint")}</span>
                </button>
              </div>
              <PhotoTips lang={lang} />
            </>
          ) : (
            <img src={preview} alt={t(lang, "scanner_title")} className="lg-preview" />
          )}

          <input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp" hidden
            onChange={(e) => pickFile(e.target.files?.[0])} />

          {preview && (
            <div className="lg-row" style={{ marginTop: 14 }}>
              <button className="lg-btn" onClick={analyse} disabled={loading} style={{ flex: 1 }}>
                {loading ? <><Loader2 size={18} className="lg-spin" /> {t(lang, "analysing")}</> : <>{t(lang, "analyse")}</>}
              </button>
              <button className="lg-btn lg-btn-ghost" onClick={reset} disabled={loading}>
                <RotateCcw size={16} /> {t(lang, "try_again")}
              </button>
            </div>
          )}

          {loading && <Progress lang={lang} stage={stage} />}

          {error && (
            <div className="lg-alert lg-alert-error" style={{ marginTop: 14 }}>
              <div className="lg-row"><AlertTriangle size={18} /> <strong>{t(lang, "error_title")}</strong></div>
              <p style={{ margin: "6px 0 0" }}>{error}</p>
              <PhotoTips lang={lang} />
            </div>
          )}
        </section>

        {/* Result card */}
        <section className={`lg-card lg-card-pad ${result ? "" : "lg-awaiting"}`} aria-live="polite">
          {!result ? (
            <div className="lg-empty">
              <Leaf3D />
              <p style={{ marginTop: 12 }}>{t(lang, "scanner_placeholder")}</p>
            </div>
          ) : (
            <>
              <div className="lg-row" style={{ justifyContent: "space-between", flexWrap: "wrap" }}>
                <span className="lg-muted">{parsed.plant}</span>
                <span className={`lg-badge ${result.health_status === "Healthy" && result.decision_status !== "needs_verification" ? "" : "lg-badge-warn"}`}>
                  {result.health_status === "Healthy" && result.decision_status !== "needs_verification" ? <CheckCircle2 size={14} /> : <AlertTriangle size={14} />}
                  {result.decision_status === "needs_verification" ? t(lang,"needs_verification") : result.health_status === "Healthy" ? t(lang, "healthy") : t(lang, "diseased")}
                </span>
              </div>
              <h2 className="lg-h1" style={{ fontSize: 22, marginTop: 6 }}>
                {parsed.healthy ? t(lang, "healthy") : parsed.condition}
              </h2>
              <p className="lg-alert lg-alert-warn">{t(lang, "verify_crop")}</p>
              {result.decision_status === "needs_verification" && <p className="lg-alert lg-alert-warn">{t(lang,"crop_reference_warning")}</p>}
              {!parsed.healthy && <p className="lg-muted" style={{ margin: "4px 0 0" }}>{t(lang, "unassessed")}</p>}

              <div style={{ marginTop: 14 }}>
                <div className="lg-row" style={{ justifyContent: "space-between" }}>
                  <span className="lg-muted">{t(lang, "confidence")}</span>
                  <strong>
                    {t(lang, CONFIDENCE_KEYS[tier])} · {result.confidence}%
                  </strong>
                </div>
                {result.confidence_type === "uncalibrated_softmax" && <p className="lg-muted">{t(lang,"confidence_uncalibrated")}</p>}
                <div className="lg-bar" style={{ marginTop: 6 }}><span style={{ width: `${Math.min(100, result.confidence)}%` }} /></div>
                {tier === "Low" && (
                  <div className="lg-alert lg-alert-warn" style={{ marginTop: 10 }}>{t(lang, "confidence_hint_low")}</div>
                )}
              </div>

              {reportLoading && (
                <div className="lg-alert lg-alert-info" style={{ marginTop: 14 }}>
                  <Loader2 size={15} className="lg-spin" /> {t(lang, "advice_loading")}
                </div>
              )}

              {result.decision_status !== "needs_verification" && aiReport?.structured_report && (() => {
                const r = aiReport.structured_report;
                const list = (v) => (Array.isArray(v) ? v : [v]).filter((item) => typeof item === "string" && item.trim());
                return (
                  <>
                    <div className="lg-advisory-title">
                      {parsed.healthy ? `${result.plant}: ${t(lang, "healthy_leaf")}` : `${result.plant}: ${parsed.condition}`}
                    </div>
                    <div className="lg-badge" style={{ marginTop: 10 }}>
                      {aiReport.provider === "nvidia_ai" ? `${t(lang, "ai_advisory")} (NVIDIA)` : aiReport.provider === "gemini_ai" ? `${t(lang, "ai_advisory")} (Gemini)` : t(lang, "advisory")}
                    </div>
                    {typeof r.summary === "string" && <p style={{ marginTop: 10 }}>{r.summary}</p>}
                    <EvidenceSources lang={lang} data={aiReport} />
                    {!parsed.healthy && list(r.immediate_actions).length > 0 && (
                      <>
                        <div className="lg-section-title">{t(lang, "do_today")}</div>
                        <ul className="lg-list">{list(r.immediate_actions).map((x) => <li key={x}>{x}</li>)}</ul>
                      </>
                    )}
                    {list(r.symptoms).length > 0 && (
                      <>
                        <div className="lg-section-title">{t(lang, "symptoms")}</div>
                        <ul className="lg-list">{list(r.symptoms).map((x) => <li key={x}>{x}</li>)}</ul>
                      </>
                    )}
                    {!parsed.healthy && list(r.treatment).length > 0 && (
                      <>
                        <div className="lg-section-title">{t(lang, "treatment")}</div>
                        <ul className="lg-list">{list(r.treatment).map((x) => <li key={x}>{x}</li>)}</ul>
                      </>
                    )}
                    {list(r.prevention).length > 0 && (
                      <>
                        <div className="lg-section-title">{t(lang, "prevention")}</div>
                        <ul className="lg-list">{list(r.prevention).map((x) => <li key={x}>{x}</li>)}</ul>
                      </>
                    )}
                    {list(r.farmer_advice).length > 0 && (
                      <>
                        <div className="lg-section-title">{t(lang, "farmer_advice")}</div>
                        <ul className="lg-list">{list(r.farmer_advice).map((x) => <li key={x}>{x}</li>)}</ul>
                      </>
                    )}
                  </>
                );
              })()}

              {!aiReport && info && (
                <>
                  <p style={{ marginTop: 14 }}>{info.description}</p>
                  {!parsed.healthy && (
                    <>
                      <div className="lg-section-title">{t(lang, "do_today")}</div>
                      <div className="lg-advice">{info.treatment}</div>
                    </>
                  )}
                  <div className="lg-section-title">{t(lang, "prevention")}</div>
                  <div className="lg-advice">{info.prevention}</div>
                </>
              )}

              {result.top_predictions?.length > 1 && (
                <>
                  <div className="lg-section-title">{t(lang, "top_matches")}</div>
                  <ul className="lg-matches">
                    {result.top_predictions.slice(1).map((p) => (
                      <li key={p.disease}>
                        <span>{p.formatted_name}</span>
                        <span className="lg-muted">{p.confidence}%</span>
                        <div className="lg-bar lg-bar-thin"><span style={{ width: `${Math.min(100, p.confidence)}%` }} /></div>
                      </li>
                    ))}
                  </ul>
                </>
              )}

              {gradcamSrc && (
                <>
                  <div className="lg-section-title">{t(lang, "gradcam")}</div>
                  <div className="lg-seg" role="group" aria-label={t(lang, "gradcam")}>
                    <button type="button" className={view === "heatmap" ? "active" : ""} onClick={() => setView("heatmap")}>
                      {t(lang, "heatmap_tab")}
                    </button>
                    <button type="button" className={view === "original" ? "active" : ""} onClick={() => setView("original")}>
                      {t(lang, "original_tab")}
                    </button>
                  </div>
                  <img src={photoSrc} alt={t(lang, "gradcam")} className="lg-thumb" style={{ aspectRatio: "auto", marginTop: 8 }} />
                  {view === "heatmap" && <p className="lg-muted" style={{ fontSize: 13, marginTop: 6 }}>{t(lang, "heatmap_note")}</p>}
                </>
              )}

              {!saved && !loading && result.decision_status !== "needs_verification" && <p role="alert">{t(lang, "storage_failed")}</p>}
              {saved && (
                <p className="lg-muted lg-row" style={{ marginTop: 14 }}><Save size={14} /> {t(lang, "saved_locally")}</p>
              )}
              <div className="lg-alert lg-alert-warn" style={{ marginTop: 14 }}>{t(lang, "disclaimer")}</div>
              <button className="lg-btn lg-btn-ghost" onClick={reset} type="button" style={{ marginTop: 12, width: "100%" }}>
                <RotateCcw size={16} /> {t(lang, "try_again")}
              </button>
            </>
          )}
        </section>
      </div>
    </div>
  );
}

function PhotoTips({ lang }) {
  const items = [
    { Icon: Scan, text: t(lang, "tip_one") },
    { Icon: Sun, text: t(lang, "tip_light") },
    { Icon: Focus, text: t(lang, "tip_focus") },
    { Icon: Leaf, text: t(lang, "tip_plain") },
  ];
  return (
    <div className="lg-tips">
      <div className="lg-section-title" style={{ marginTop: 0 }}>{t(lang, "tips_title")}</div>
      <ul className="lg-tip-list">
        {items.map(({ Icon, text }) => (
          <li key={text}><Icon size={18} color="var(--lg-green)" /><span>{text}</span></li>
        ))}
      </ul>
    </div>
  );
}

function Progress({ lang, stage }) {
  const current = STAGES.indexOf(stage);
  return (
    <ol className="lg-steps" aria-live="polite" style={{ marginTop: 14 }}>
      {STAGES.map((s, i) => (
        <li key={s} className={i < current ? "done" : i === current ? "current" : ""}>
          {i < current ? <CheckCircle2 size={16} /> : i === current ? <Loader2 size={16} className="lg-spin" /> : <span className="lg-dot" />}
          <span>{t(lang, STAGE_KEYS[s])}</span>
        </li>
      ))}
    </ol>
  );
}

function Leaf3D() {
  return (
    <svg width="72" height="72" viewBox="0 0 24 24" fill="none" stroke="#15803d" strokeWidth="1.5" style={{ margin: "0 auto" }}>
      <path d="M11 20A7 7 0 0 1 9.8 6.9C15.5 4.9 17 3.5 19 2c1 2 2 4.5 2 8 0 5.5-4.78 10-10 10Z" />
      <path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12" />
    </svg>
  );
}
