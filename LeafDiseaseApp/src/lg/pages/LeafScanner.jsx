import { useRef, useState, useEffect, useReducer, lazy, Suspense } from "react";
import { Camera, ImagePlus, Loader2, RotateCcw, CheckCircle2, AlertTriangle, Save, Sun, Focus, Scan, Leaf, ScanLine, ChevronRight, ClipboardList } from "lucide-react";
import api, { API_BASE_URL } from "../../api/api";
import EvidenceSources from "../EvidenceSources";
import ReportDownload from "../ReportDownload";
import diseaseData from "../../data/diseaseData";
import { addScan, getScans } from "../../services/historyService";
import { resizeToCanvas, canvasToBlob } from "../../utils/imageTools";
import { parseClass } from "../../utils/classNames";
import { useApp } from "../useApp";
import { t, CONFIDENCE_KEYS } from "../i18n";
import { INITIAL_SCAN, scanReducer, scanErrorKey, confidenceTier } from "../scannerState";

const LiveCamera = lazy(() => import("./LiveCamera"));
const STAGES = ["checking", "analysing"];
const items = v => Array.isArray(v) ? v.filter(x => typeof x === "string" && x.trim()) : typeof v === "string" && v.trim() ? [v] : [];
const percent = v => Math.max(0, Math.min(100, Number(v) || 0));

export default function LeafScanner() {
  const { lang, historyUser, registry } = useApp();
  const [crop, setCrop] = useState("");
  const crops = [...new Set((registry?.classes ?? Object.keys(diseaseData).map(id => parseClass(id))).map(item => item.plant))].sort();
  const cropMatched = value => value?.crop_constraint?.status === "matched" && value.crop_constraint.selected_crop === crop;
  const fileInput = useRef(null), nativeInput = useRef(null), cameraTrigger = useRef(null), controller = useRef(null), sequence = useRef(0), reportSeq = useRef(0);
  const [scan, dispatch] = useReducer(scanReducer, INITIAL_SCAN);
  const [preview, setPreview] = useState("");
  const [live, setLive] = useState(false);
  const [view, setView] = useState("heatmap");
  const [aiReport, setAiReport] = useState(null);
  const [reportLoading, setReportLoading] = useState(false);
  const [saved, setSaved] = useState(false);
  const [storageFailed, setStorageFailed] = useState(false);
  const loading = STAGES.includes(scan.phase), result = scan.result, file = scan.file;

  useEffect(() => () => { controller.current?.abort(); sequence.current++; reportSeq.current++; }, []);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  const cancel = () => { controller.current?.abort(); controller.current = null; sequence.current++; reportSeq.current++; setReportLoading(false); };
  const clean = () => { setAiReport(null); setSaved(false); setStorageFailed(false); setView("heatmap"); };
  const choose = picked => { if (!picked) return; cancel(); clean(); setPreview(URL.createObjectURL(picked)); dispatch({ type: "capture", file: picked }); };
  const reset = () => { cancel(); clean(); dispatch({ type: "reset" }); setPreview(""); setLive(false); if (fileInput.current) fileInput.current.value = ""; if (nativeInput.current) nativeInput.current.value = ""; };
  const closeCamera = () => { setLive(false); cameraTrigger.current?.focus(); };
  const stopAnalysis = () => { cancel(); clean(); dispatch({ type: "capture", file }); };

  const analyse = async () => {
    if (!file || loading) return;
    cancel(); clean();
    const id = ++sequence.current;
    const abort = new AbortController();
    controller.current = abort;
    dispatch({ type: "check" });
    let decoding = true;
    try {
      const canvas = await resizeToCanvas(file, 1024), blob = await canvasToBlob(canvas, 0.85);
      if (!blob) throw new Error("unreadable");
      if (id !== sequence.current) return;
      decoding = false;
      const form = new FormData();
      form.append("image", blob, "leaf.jpg");
      if (crop) form.append("crop", crop);
      dispatch({ type: "analyse" });
      const { data } = await api.post("/predict", form, { headers: { "Content-Type": "multipart/form-data" }, signal: abort.signal });
      if (id !== sequence.current) return;
      if (!data?.success) {
        dispatch({ type: "error", error: { key: scanErrorKey({response:{status:400,data}}), detail: data?.error } });
        return;
      }
      dispatch({ type: "result", result: data });
      setView(data.gradcam_url ? "heatmap" : "original");

      const needsVerification = data.decision_status === "needs_verification" || Boolean(crop && !cropMatched(data));
      if (historyUser && !needsVerification && confidenceTier(data) !== "Low") {
        const reportId = ++reportSeq.current;
        setReportLoading(true);
        api.post("/api/ai/farmer-report", { plant: data.plant, disease: data.disease, confidence: data.confidence, lang }, { signal: abort.signal })
          .then(({ data: r }) => { if (reportId === reportSeq.current && r?.success && r.structured_report && typeof r.structured_report === "object" && !Array.isArray(r.structured_report)) setAiReport(r); })
          .catch(() => {})
          .finally(() => { if (reportId === reportSeq.current) setReportLoading(false); });
      }

      // A reference disagreement is not a confirmed diagnosis. Require a retake
      // rather than storing a misleading disease record.
      if (needsVerification) return;

      try {
        const thumbCanvas = await resizeToCanvas(file, 240);
        if (id !== sequence.current) return;
        const entry = addScan(historyUser, {
          disease: data.disease,
          plant: data.plant,
          health_status: data.health_status,
          severity: data.severity,
          confidence: data.confidence,
          confidence_level: data.confidence_level,
          confidence_type: data.confidence_type,
          decision_status: data.decision_status,
          top_predictions: data.top_predictions,
          thumb: thumbCanvas.toDataURL("image/jpeg", 0.6),
        });
        const ok = Boolean(entry) && getScans(historyUser).some(s => s.id === entry?.id);
        setSaved(ok);
        setStorageFailed(!ok);
      } catch {
        setStorageFailed(true);
      }
    } catch (e) {
      if (id === sequence.current && !abort.signal.aborted) {
        const reqId = e?.response?.headers?.["x-request-id"];
        const detail = e?.response?.data?.error;
        dispatch({ type: "error", error: { key: scanErrorKey(e, decoding), detail: reqId && detail ? `${detail} (${reqId})` : detail } });
      }
    }
  };

  const needsVerification = result?.decision_status === "needs_verification" || Boolean(result && crop && !cropMatched(result));
  const info = result && !needsVerification ? diseaseData[result.disease] : null;
  const parsed = result ? parseClass(result.disease) : null;
  const report = !needsVerification ? aiReport?.structured_report : null;
  const tier = result ? confidenceTier(result) : null;
  const gradcam = result?.gradcam_url ? `${API_BASE_URL}${result.gradcam_url}` : "";
  const doToday = result
    ? (needsVerification
        ? [t(lang, "crop_reference_warning"), t(lang, "disclaimer")]
        : tier === "Low"
          ? [t(lang, "confidence_hint_low"), t(lang, "disclaimer")]
          : parsed.healthy
            ? [t(lang, "action_healthy")]
            : items(report?.immediate_actions).length
              ? items(report.immediate_actions)
              : items(result.immediate_actions).length
                ? items(result.immediate_actions)
                : items(result.treatment).length
                  ? items(result.treatment)
                  : items(info?.treatment).length
                    ? items(info.treatment)
                    : [t(lang, "action_unavailable")])
    : [];

  return (
    <div className="lg-scanner">
      <header className="lg-scan-heading">
        <div>
          <span className="lg-kicker"><ScanLine size={15} />{t(lang, "scanner_step")}</span>
          <h1 className="lg-h1">{t(lang, "scanner_title")}</h1>
          <p className="lg-sub">{t(lang, "scanner_help")}</p>
        </div>
      </header>
      <div className={`lg-grid-2 field-scan-grid${result ? " has-result" : ""}`}>
        <section className="lg-card lg-card-pad lg-scan-capture" aria-label={t(lang, "scanner_pick")}>
          <div className="field-panel-label">{t(lang,"field_capture_label")}</div>
          <div className="lg-capture-top">
            <h2 className="lg-h2">{file ? t(lang, "scanner_preview") : t(lang, "scanner_pick")}</h2>
            {file && <span className="lg-badge"><CheckCircle2 size={15} />{t(lang, "scanner_ready")}</span>}
          </div>
          <label className="lg-field field-crop-field"><span id="scan-crop-label"><Leaf size={16} />{t(lang,"scan_known_crop")}</span><select className="lg-select" aria-labelledby="scan-crop-label" aria-describedby="scan-crop-note" value={crop} disabled={loading} onChange={e=>{setCrop(e.target.value); if(file){cancel();clean();dispatch({type:"capture",file});}}}><option value="">{t(lang,"scan_crop_unspecified")}</option>{crops.map(name=><option key={name} value={name}>{name}</option>)}</select><small id="scan-crop-note" className="lg-muted">{t(lang,"scan_crop_hint")}</small></label>
          {!file ? (
            <>
              <div className="field-capture-demo"><img src="/assets/field-specimen.webp" alt="" aria-hidden="true"/><div className="field-photo-shade" aria-hidden="true"/><div className="field-focus" aria-hidden="true"><i/><i/><i/><i/><b/></div><div className="field-capture-caption"><ScanLine size={21}/><strong>{t(lang,"field_capture_prompt")}</strong><small>{t(lang,"field_illustration_note")}</small></div></div>
              <button ref={cameraTrigger} className="lg-btn lg-camera-primary" type="button" onClick={() => setLive(true)}>
                <Camera size={21} />{t(lang, "camera_live")}<ChevronRight size={18} />
              </button>
              <div className="lg-split">
                <button className="lg-drop" type="button" onClick={() => fileInput.current?.click()}>
                  <ImagePlus size={28} /><strong>{t(lang, "upload")}</strong><span className="lg-muted">{t(lang, "upload_hint")}</span>
                </button>
                <button className="lg-drop" type="button" onClick={() => nativeInput.current?.click()}>
                  <Camera size={28} /><strong>{t(lang, "scanner_camera_device")}</strong><span className="lg-muted">{t(lang, "camera_hint")}</span>
                </button>
              </div>
              <PhotoTips lang={lang} />
              <p className="lg-muted field-scan-note">{t(lang,"field_capture_note")}</p>
            </>
          ) : (
            <>
              {preview && <img className="lg-preview" src={preview} alt={t(lang, "scanner_preview")} />}
              <div className="lg-scan-actions">
                <button className="lg-btn" type="button" onClick={analyse} disabled={loading}>
                  {loading ? <><Loader2 size={18} className="lg-spin" />{t(lang, "analysing")}</> : <><ScanLine size={18} />{t(lang, "analyse")}</>}
                </button>
                <button className="lg-btn lg-btn-ghost" type="button" onClick={reset}>
                  <RotateCcw size={17} />{t(lang, "scanner_retake")}
                </button>
                {loading && <button className="lg-btn lg-btn-ghost" type="button" onClick={stopAnalysis}>{t(lang, "scan_cancel")}</button>}
              </div>
            </>
          )}
          <input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={e => choose(e.target.files?.[0])} />
          <input ref={nativeInput} type="file" accept="image/*" capture="environment" hidden onChange={e => choose(e.target.files?.[0])} />
          {loading && <Progress key={scan.phase} lang={lang} stage={scan.phase} />}
          {scan.error && (
            <div className="lg-alert lg-alert-error" role="alert" style={{ marginTop: 14 }}>
              <div className="lg-row"><AlertTriangle size={19} /><strong>{t(lang, "error_title")}</strong></div>
              <p>{t(lang, scan.error.key)}</p>
              {typeof scan.error.detail === "string" && <details><summary>{t(lang, "predict_details")}</summary><p>{scan.error.detail}</p></details>}
              <PhotoTips lang={lang} />
            </div>
          )}
        </section>

        <section className="lg-card lg-card-pad lg-result-card" aria-labelledby="result-title" aria-busy={loading}>
          <div className="field-panel-label">{t(lang,"field_report_label")}</div>
          <div className="lg-result-top"><h2 className="lg-h2" id="result-title">{t(lang, "scanner_result_eyebrow")}</h2><ClipboardList size={20} aria-hidden="true" /></div>
          {!result ? (
            <div className="lg-empty" role="status">
              <span className="lg-empty-mark">{loading ? <Loader2 size={48} className="lg-spin" /> : <Leaf size={48} />}</span>
              <h3 className="lg-h2">{loading ? t(lang, "analysing") : t(lang, "scanner_pending")}</h3>
              <p className="lg-muted">{t(lang, "scanner_pending_text")}</p>
            </div>
          ) : (
            <>
              <div className="field-diagnosis-summary">
              <div className="lg-report-identity" aria-live="polite"><span className="field-panel-label">{t(lang,"field_model_estimate")}</span>
                <div className="lg-row">
                  <span className="lg-muted">{parsed.plant}</span>
                  <span className={`lg-badge ${parsed.healthy && !needsVerification ? "" : "lg-badge-warn"}`}>
                    {parsed.healthy && !needsVerification ? <CheckCircle2 size={15} /> : <AlertTriangle size={15} />}
                    {needsVerification ? t(lang, "needs_verification") : t(lang, parsed.healthy ? "healthy" : "diseased")}
                  </span>
                </div>
                <h2 className="lg-h1" style={{ fontSize: 26, marginTop: 8 }}>{parsed.healthy ? t(lang, "healthy") : parsed.condition}</h2>
                {crop && cropMatched(result) && <p className="field-crop-observation"><Leaf size={17}/><span><strong>{t(lang,"crop_constraint_match")}: {crop}</strong><small>{t(lang,"crop_constraint_match_note")}</small></span></p>}
                {!parsed.healthy && <p className="lg-muted">{t(lang, "severity")}: {result.severity && result.severity !== "Unassessed" ? result.severity : t(lang, "unassessed")}</p>}
              </div>
              <div className="field-confidence-block">
                <div className="lg-row" style={{ justifyContent: "space-between" }}>
                  <span>{t(lang, "confidence")}</span>
                  <strong>{t(lang, CONFIDENCE_KEYS[tier])} · {percent(result.confidence)}%</strong>
                </div>
                {result.confidence_type === "uncalibrated_softmax" && <p className="lg-muted">{t(lang, "confidence_uncalibrated")}</p>}
                <div className="lg-bar" role="meter" aria-label={t(lang, "confidence")} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent(result.confidence)}>
                  <span style={{ width: `${percent(result.confidence)}%` }} />
                </div>
              </div>
              </div>
              <div className="field-verification-notes"><p className="lg-alert lg-alert-warn"><AlertTriangle size={17}/>{t(lang,"verify_crop")}</p>{needsVerification && <p className="lg-alert lg-alert-warn">{t(lang,crop&&!cropMatched(result)?"crop_constraint_unconfirmed":"crop_reference_warning")}</p>}{tier === "Low" && <p className="lg-alert lg-alert-warn">{t(lang,"confidence_hint_low")}</p>}</div>
              <div className="lg-do-today">
                <h3 className="lg-section-title">{t(lang, "do_today")}</h3>
                <ul className="lg-list">{doToday.map((x, i) => <li key={i}>{x}</li>)}</ul>
              </div>
              {gradcam && (
                <>
                  <h3 className="lg-section-title">{t(lang, "gradcam")}</h3>
                  <div className="lg-seg" role="group" aria-label={t(lang, "gradcam")}>
                    {["heatmap", "original"].map(v => (
                      <button key={v} className={v === view ? "active" : ""} aria-pressed={v === view} type="button" onClick={() => setView(v)}>
                        {t(lang, v + "_tab")}
                      </button>
                    ))}
                  </div>
                  <img className="lg-preview" style={{ marginTop: 10 }} alt={t(lang, view === "heatmap" ? "gradcam" : "original_tab")} src={view === "heatmap" ? gradcam : preview} />
                  {view === "heatmap" && <p className="lg-muted">{t(lang, "heatmap_note")}</p>}
                </>
              )}
              {Array.isArray(result.top_predictions) && result.top_predictions.length > 1 && (
                <>
                  <h3 className="lg-section-title">{t(lang, "top_matches")}</h3>
                  <ul className="lg-matches">
                    {result.top_predictions.slice(1).map((p, i) => (
                      <li key={p.disease ?? i}>
                        <span>{p.formatted_name ?? p.disease}</span>
                        <span className="lg-muted">{percent(p.confidence)}%</span>
                        <div className="lg-bar lg-bar-thin"><span style={{ width: `${percent(p.confidence)}%` }} /></div>
                      </li>
                    ))}
                  </ul>
                </>
              )}
              {reportLoading && <div className="lg-alert lg-alert-info" role="status" style={{ marginTop: 14 }}><Loader2 size={15} className="lg-spin" /> {t(lang, "advice_loading")}</div>}
              {report ? (
                <>
                  <h3 className="lg-section-title" data-testid="scan-advisory">{t(lang, "advisory")}</h3>
                  <span className="lg-badge">
                    {aiReport.provider === "nvidia_ai" ? t(lang, "ai_advisory") + " (NVIDIA)" : aiReport.provider === "gemini_ai" ? t(lang, "ai_advisory") + " (Gemini)" : t(lang, "advisory")}
                  </span>
                  {items(report.summary).map((summary, index) => <p key={index}>{summary}</p>)}
                  <EvidenceSources lang={lang} data={aiReport} />
                  {[["symptoms", report.symptoms], ["treatment", report.treatment], ["prevention", report.prevention], ["farmer_advice", report.farmer_advice]]
                    .filter(([k]) => k !== "treatment" || !parsed.healthy)
                    .map(([key, value]) => items(value).length > 0 && (
                      <div key={key}>
                        <h3 className="lg-section-title">{t(lang, key)}</h3>
                        <ul className="lg-list">{items(value).map((x, i) => <li key={i}>{x}</li>)}</ul>
                      </div>
                    ))}
                </>
              ) : info && (
                <>
                  {info.description && <p>{info.description}</p>}
                  <h3 className="lg-section-title">{t(lang, "prevention")}</h3>
                  <div className="lg-advice">{info.prevention}</div>
                </>
              )}
              {lang === "ta" && <p className="lg-muted">{t(lang, "data_language_note")}</p>}
              {storageFailed && !loading && !needsVerification && <p role="alert">{t(lang, "storage_failed")}</p>}
              {saved && <p className="lg-row lg-muted"><Save size={16} />{t(lang, "saved_locally")}</p>}
              <p className="lg-alert lg-alert-warn">{t(lang, "disclaimer")}</p>
              {!needsVerification && <ReportDownload result={result} lang={lang} guidance={doToday} evidence={aiReport} photo={preview} />}
              <button className="lg-btn lg-btn-ghost lg-btn-block" type="button" onClick={reset}><RotateCcw size={17} />{t(lang, "scanner_retake")}</button>
            </>
          )}
        </section>
      </div>
      {live && (
        <Suspense fallback={<div className="lg-alert lg-alert-info" role="status">{t(lang, "camera_opening")}</div>}>
          <LiveCamera lang={lang} onClose={closeCamera} onCapture={f => { closeCamera(); choose(f); }} onUpload={() => { closeCamera(); fileInput.current?.click(); }} />
        </Suspense>
      )}
    </div>
  );
}

function PhotoTips({ lang }) {
  return (
    <section className="lg-tips" aria-label={t(lang, "tips_title")}>
      <h3 className="lg-section-title" style={{ marginTop: 0 }}>{t(lang, "tips_title")}</h3>
      <ul className="lg-tip-list">
        {[[Scan, "tip_one"], [Sun, "tip_light"], [Focus, "tip_focus"], [Leaf, "tip_plain"]].map(([Icon, key]) => (
          <li key={key}><Icon size={18} /><span>{t(lang, key)}</span></li>
        ))}
      </ul>
    </section>
  );
}

function Progress({ lang, stage }) {
  const current = STAGES.indexOf(stage);
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), 8000);
    return () => clearTimeout(timer);
  }, []);
  return (
    <>
    <ol className="lg-steps" aria-live="polite" style={{ marginTop: 14 }}>
      {STAGES.map((s, i) => (
        <li key={s} className={i < current ? "done" : i === current ? "current" : ""}>
          {i < current ? <CheckCircle2 size={18} /> : i === current ? <Loader2 size={18} className="lg-spin" /> : <span className="lg-dot" />}
          <span>{t(lang, "stage_" + s)}</span>
        </li>
      ))}
    </ol>
    {slow && stage === "analysing" && <p className="lg-alert lg-alert-info" role="status">{t(lang, "scan_slow_network")}</p>}
    </>
  );
}
