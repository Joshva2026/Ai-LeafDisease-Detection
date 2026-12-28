import { useState } from "react";
import { Download, Loader2 } from "lucide-react";
import { t } from "./i18n";
import { isReportable } from "./reportData";

export default function ReportDownload({ result, lang, guidance, evidence, photo, report }) {
  const [busy, setBusy] = useState(false), [failed, setFailed] = useState(false);
  if (!isReportable(result)) return null;
  const download = async () => {
    if (busy) return;
    setBusy(true); setFailed(false);
    try {
      const { downloadScanReport } = await import("./reportPdf");
      await downloadScanReport(result, lang, guidance, evidence, photo, report);
    } catch { setFailed(true); }
    finally { setBusy(false); }
  };
  return <div className="lg-report-download">
    <button type="button" className="lg-btn lg-btn-ghost" onClick={download} disabled={busy}>
      {busy ? <Loader2 size={16} className="lg-spin" /> : <Download size={16} />}
      {t(lang, busy ? "report_preparing" : "report_download")}
    </button>
    {failed && <p className="lg-muted" role="alert">{t(lang, "report_download_error")}</p>}
  </div>;
}
