import { useRef, useState, useEffect } from "react";
import { Camera, ImagePlus, Loader2, RotateCcw, CheckCircle2, AlertTriangle, Save } from "lucide-react";
import api, { API_BASE_URL, errorMessage } from "../../api/api";
import diseaseData from "../../data/diseaseData";
import { addScan } from "../../services/historyService";
import { resizeToCanvas, canvasToBlob } from "../../utils/imageTools";
import { parseClass } from "../../utils/classNames";
import { useApp } from "../useApp";
import { t, SEVERITY_KEYS } from "../i18n";

export default function LeafScanner() {
  const { lang, historyUser } = useApp();
  const fileInput = useRef(null);
  const cameraInput = useRef(null);
  const [preview, setPreview] = useState("");
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);
  const [aiReport, setAiReport] = useState(null);
  const [reportLoading, setReportLoading] = useState(false);
  const reportRequest = useRef(0);
  const [saved, setSaved] = useState(false);

  useEffect(() => () => preview && URL.revokeObjectURL(preview), [preview]);

  const pickFile = (picked) => {
    if (!picked) return;
    setError("");
    setResult(null);
    setAiReport(null);
    setSaved(false);
    setFile(picked);
    setPreview(URL.createObjectURL(picked));
  };

  const reset = () => {
    setFile(null);
    setPreview("");
    setResult(null);
    setAiReport(null);
    setError("");
    setSaved(false);
    if (fileInput.current) fileInput.current.value = "";
    if (cameraInput.current) cameraInput.current.value = "";
  };

  const analyse = async () => {
    if (!file) return;
    setLoading(true);
    setError("");
    setSaved(false);
    try {
      // Resize on the device first: smaller upload, same input size the model uses.
      const canvas = await resizeToCanvas(file, 1024);
      const blob = await canvasToBlob(canvas, 0.85);
      const form = new FormData();
      form.append("image", blob, "leaf.jpg");

      const { data } = await api.post("/predict", form, { headers: { "Content-Type": "multipart/form-data" } });
      if (!data.success) {
        setError(data.error || "The leaf could not be analysed.");
        return;
      }
      setResult(data);

      // Signed-in users get an advisory written for this exact disease (NVIDIA route, local data as fallback).
      if (historyUser) {
        const requestId = ++reportRequest.current;
        setReportLoading(true);
        api.post("/api/ai/farmer-report", { plant: data.plant, disease: data.disease, confidence: data.confidence })
          .then(({ data: r }) => {
            if (requestId === reportRequest.current && r.success && r.structured_report) setAiReport(r);
          })
          .catch(() => {})
          .finally(() => {
            if (requestId === reportRequest.current) setReportLoading(false);
          });
      }

      // Keep a small thumbnail on this device so the record survives without the server copy.
      const thumbCanvas = await resizeToCanvas(file, 240);
      const thumb = thumbCanvas.toDataURL("image/jpeg", 0.6);
      addScan(historyUser, {
        disease: data.disease,
        plant: data.plant,
        health_status: data.health_status,
        severity: data.severity,
        confidence: data.confidence,
        top_predictions: data.top_predictions,
        thumb,
      });
      setSaved(true);
    } catch (err) {
      setError(err.message && !err.response ? err.message : errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const info = result ? diseaseData[result.disease] : null;
  const parsed = result ? parseClass(result.disease) : null;
  const severityLabel = result ? t(lang, SEVERITY_KEYS[result.severity] || "severity") : "";
  const severityText = result?.severity === "Healthy" ? t(lang, "healthy") : severityLabel;
  const gradcamSrc = result?.gradcam_url ? `${API_BASE_URL}${result.gradcam_url}` : "";

  return (
    <div>
      <h1 className="lg-h1">{t(lang, "scanner_title")}</h1>
      <p className="lg-sub">{t(lang, "scanner_help")}</p>

      <div className="lg-grid-2">
        {/* Capture card */}
        <section className="lg-card lg-card-pad">
          {!preview ? (
            <div className="lg-split" style={{ marginBottom: 10 }}>
              <button className="lg-drop" onClick={() => fileInput.current?.click()} type="button">
                <ImagePlus size={30} color="#15803d" />
                <strong>{t(lang, "upload")}</strong>
                <span className="lg-muted">JPG, PNG, WEBP</span>
              </button>
              <button className="lg-drop" onClick={() => cameraInput.current?.click()} type="button">
                <Camera size={30} color="#15803d" />
                <strong>{t(lang, "camera")}</strong>
                <span className="lg-muted">Phone / tablet</span>
              </button>
            </div>
          ) : (
            <img src={preview} alt="Selected leaf" className="lg-preview" />
          )}

          <input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp" hidden
            onChange={(e) => pickFile(e.target.files?.[0])} />
          <input ref={cameraInput} type="file" accept="image/*" capture="environment" hidden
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

          {error && (
            <div className="lg-alert lg-alert-error lg-row" style={{ marginTop: 14 }}>
              <AlertTriangle size={18} /> <span>{error}</span>
            </div>
          )}
        </section>

        {/* Result card */}
        <section className="lg-card lg-card-pad" aria-live="polite">
          {!result ? (
            <div className="lg-empty">
              <Leaf3D />
              <p style={{ marginTop: 12 }}>{t(lang, "result_title")}: —</p>
            </div>
          ) : (
            <>
              <div className="lg-row" style={{ justifyContent: "space-between" }}>
                <span className="lg-muted">{parsed.plant}</span>
                <span className={`lg-badge ${result.health_status === "Healthy" ? "" : result.severity === "Severe" ? "lg-badge-danger" : "lg-badge-warn"}`}>
                  {result.health_status === "Healthy" ? <CheckCircle2 size={14} /> : <AlertTriangle size={14} />}
                  {result.health_status === "Healthy" ? t(lang, "healthy") : t(lang, "diseased")} · {severityText}
                </span>
              </div>
              <h2 className="lg-h1" style={{ fontSize: 22, marginTop: 6 }}>
                {parsed.healthy ? t(lang, "healthy") : parsed.condition}
              </h2>

              <div style={{ marginTop: 14 }}>
                <div className="lg-row" style={{ justifyContent: "space-between" }}>
                  <span className="lg-muted">{t(lang, "confidence")}</span>
                  <strong>{result.confidence}%</strong>
                </div>
                <div className="lg-bar" style={{ marginTop: 6 }}><span style={{ width: `${Math.min(100, result.confidence)}%` }} /></div>
              </div>

              {reportLoading && (
                <div className="lg-alert lg-alert-info" style={{ marginTop: 14 }}>
                  <Loader2 size={15} /> Preparing an advisory for this leaf…
                </div>
              )}

              {aiReport?.structured_report && (() => {
                const r = aiReport.structured_report;
                const list = (v) => (Array.isArray(v) ? v : v ? [v] : []);
                return (
                  <>
                    <div className="lg-advisory-title">
                      {parsed.healthy ? `${result.plant}: healthy leaf` : `${result.plant}: ${parsed.condition}`}
                    </div>
                    <div className="lg-badge" style={{ marginTop: 10 }}>
                      {aiReport.provider === "nvidia_ai" ? "AI advisory (NVIDIA)" : aiReport.provider === "gemini_ai" ? "AI advisory (Gemini)" : "Advisory"}
                    </div>
                    {r.summary && <p style={{ marginTop: 10 }}>{r.summary}</p>}
                    {list(r.symptoms).length > 0 && (<><div className="lg-section-title">Symptoms</div><ul className="lg-list">{list(r.symptoms).map((x) => <li key={x}>{x}</li>)}</ul></>)}
                    {!parsed.healthy && list(r.immediate_actions).length > 0 && (<><div className="lg-section-title">Immediate actions</div><ul className="lg-list">{list(r.immediate_actions).map((x) => <li key={x}>{x}</li>)}</ul></>)}
                    {!parsed.healthy && list(r.treatment).length > 0 && (<><div className="lg-section-title">{t(lang, "treatment")}</div><ul className="lg-list">{list(r.treatment).map((x) => <li key={x}>{x}</li>)}</ul></>)}
                    {list(r.prevention).length > 0 && (<><div className="lg-section-title">{t(lang, "prevention")}</div><ul className="lg-list">{list(r.prevention).map((x) => <li key={x}>{x}</li>)}</ul></>)}
                    {list(r.farmer_advice).length > 0 && (<><div className="lg-section-title">Farmer advice</div><ul className="lg-list">{list(r.farmer_advice).map((x) => <li key={x}>{x}</li>)}</ul></>)}
                  </>
                );
              })()}

              {!aiReport && info && (
                <>
                  <p style={{ marginTop: 14 }}>{info.description}</p>
                  {!parsed.healthy && (
                    <>
                      <div className="lg-section-title">{t(lang, "treatment")}</div>
                      <div className="lg-advice">{info.treatment}</div>
                      <div className="lg-section-title">{t(lang, "prevention")}</div>
                      <div className="lg-advice">{info.prevention}</div>
                    </>
                  )}
                  {parsed.healthy && (
                    <div className="lg-section-title">{t(lang, "prevention")}</div>
                  )}
                  {parsed.healthy && <div className="lg-advice">{info.prevention}</div>}
                </>
              )}

              {result.top_predictions?.length > 1 && (
                <>
                  <div className="lg-section-title">{t(lang, "top_matches")}</div>
                  <ul className="lg-list">
                    {result.top_predictions.slice(1).map((p) => (
                      <li key={p.disease}>{p.formatted_name} — {p.confidence}%</li>
                    ))}
                  </ul>
                </>
              )}

              {gradcamSrc && (
                <>
                  <div className="lg-section-title">{t(lang, "gradcam")}</div>
                  <img src={gradcamSrc} alt="Grad-CAM heatmap of model attention" className="lg-thumb" style={{ aspectRatio: "auto" }} />
                </>
              )}

              {saved && (
                <p className="lg-muted lg-row" style={{ marginTop: 14 }}><Save size={14} /> {t(lang, "saved_locally")}</p>
              )}
              <div className="lg-alert lg-alert-warn" style={{ marginTop: 14 }}>{t(lang, "disclaimer")}</div>
            </>
          )}
        </section>
      </div>
    </div>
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
