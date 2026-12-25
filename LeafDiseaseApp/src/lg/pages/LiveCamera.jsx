import { useEffect, useRef, useState } from "react";
import { Camera, X, ImagePlus, Loader2 } from "lucide-react";
import { t } from "../i18n";
export default function LiveCamera({lang,onClose,onCapture,onUpload}) {
  const dialog = useRef(null), video = useRef(null), streamRef = useRef(null), activeRef = useRef(true);
  const [status,setStatus] = useState("opening"), [error,setError] = useState(null);
  useEffect(() => {
    const el=dialog.current; el.showModal(); activeRef.current=true;
    return () => { activeRef.current=false; if(el.open) el.close(); };
  },[]);
  useEffect(() => {
    let active=true;
    async function begin() {
      if (!navigator.mediaDevices?.getUserMedia) { setError("camera_unsupported"); setStatus("error"); return; }
      try {
        const stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:"environment"}},audio:false});
        if (!active) { stream.getTracks().forEach(track=>track.stop()); return; }
        streamRef.current=stream;
        if (!video.current) { stream.getTracks().forEach(track=>track.stop()); return; }
        video.current.srcObject=stream;
        await video.current.play().catch(()=>{});
      } catch (e) {
        if(!active) return;
        setError(e?.name==="NotAllowedError"||e?.name==="SecurityError"?"camera_denied":e?.name==="NotFoundError"||e?.name==="OverconstrainedError"?"camera_none":"camera_error");
        setStatus("error");
      }
    }
    begin();
    return ()=>{active=false;streamRef.current?.getTracks().forEach(track=>track.stop());streamRef.current=null;};
  },[]);
  const take=()=>{
    const v=video.current;
    if(!v?.videoWidth){setError("camera_capture_unavailable");return;}
    const c=document.createElement("canvas");c.width=v.videoWidth;c.height=v.videoHeight;
    try {
      c.getContext("2d").drawImage(v,0,0);
      c.toBlob(blob=>{if(!activeRef.current)return;if(blob)onCapture(new File([blob],"camera.jpg",{type:"image/jpeg"}));else setError("camera_photo_failed");},"image/jpeg",.92);
    } catch {setError("camera_photo_failed");}
  };
  return <dialog className="lg-camera-modal" ref={dialog} aria-labelledby="camera-heading" onCancel={e=>{e.preventDefault();onClose();}}>
    <div className="lg-dialog-heading"><h2 className="lg-h2" id="camera-heading">{t(lang,"camera_dialog")}</h2><button className="lg-chip-btn" type="button" onClick={onClose} aria-label={t(lang,"camera_close_dialog")} autoFocus><X size={20}/></button></div>
    <div className="lg-live" hidden={status==="error"}><video ref={video} className="lg-live-video" playsInline muted autoPlay aria-label={t(lang,"camera_frame_hint")} onCanPlay={()=>setStatus("ready")}/><div className="lg-live-frame" aria-hidden="true"/><p className="lg-live-hint">{t(lang,"camera_frame_hint")}</p></div>
    {status==="opening"&&<div className="lg-row" role="status"><Loader2 className="lg-spin" size={19}/>{t(lang,"camera_opening")}</div>}
    {error&&<div className="lg-alert lg-alert-error" role="alert">{t(lang,error)}</div>}
    <div className="lg-scan-actions"><button className="lg-btn" type="button" disabled={status!=="ready"} onClick={take}><Camera size={17}/>{t(lang,"camera_capture")}</button><button className="lg-btn lg-btn-ghost" type="button" onClick={onUpload}><ImagePlus size={17}/>{t(lang,"camera_fallback")}</button></div>
  </dialog>;
}
