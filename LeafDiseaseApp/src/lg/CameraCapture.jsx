import { useEffect, useRef, useState } from "react";
import { Camera } from "lucide-react";
import { canvasToBlob } from "../utils/imageTools";
import { t } from "./i18n";

function stop(stream) {
  stream?.getTracks().forEach((track) => track.stop());
}

export default function CameraCapture({ lang, onPhoto }) {
  const video = useRef(null);
  const nativeInput = useRef(null);
  const stream = useRef(null);
  const attempt = useRef(0);
  const [open, setOpen] = useState(false);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => () => {
    attempt.current++;
    stop(stream.current);
  }, []);

  function close(message = "") {
    attempt.current++;
    stop(stream.current);
    stream.current = null;
    setReady(false);
    setOpen(false);
    setError(message);
  }

  async function start() {
    if (!navigator.mediaDevices?.getUserMedia) {
      nativeInput.current.click();
      return;
    }
    const id = ++attempt.current;
    setError("");
    setOpen(true);
    try {
      const media = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" } }, audio: false,
      });
      if (id !== attempt.current) return stop(media);
      stream.current = media;
      media.getVideoTracks()[0].onended = () => {
        if (id === attempt.current) close("camera_failed");
      };
      video.current.srcObject = media;
      await video.current.play();
    } catch (err) {
      if (id === attempt.current) close(err.name === "NotAllowedError" ? "camera_denied" : "camera_failed");
    }
  }

  async function capture() {
    const id = attempt.current;
    const source = video.current;
    setReady(false);
    try {
      const frame = document.createElement("canvas");
      frame.width = source.videoWidth;
      frame.height = source.videoHeight;
      frame.getContext("2d").drawImage(source, 0, 0);
      const blob = await canvasToBlob(frame, 0.95);
      if (id !== attempt.current) return;
      if (!blob) return close("camera_failed");
      close();
      onPhoto(blob);
    } catch {
      if (id === attempt.current) close("camera_failed");
    }
  }

  return (
    <>
      <input ref={nativeInput} type="file" accept="image/*" capture="environment" hidden
        onChange={(event) => onPhoto(event.target.files?.[0])} />
      <video ref={video} hidden={!open} className="lg-preview" muted playsInline
        onCanPlay={() => setReady(true)} aria-label={t(lang, "camera")} />
      {open ? (
        <div className="lg-row">
          <button type="button" className="lg-btn" disabled={!ready} onClick={capture}>{t(lang, "capture")}</button>
          <button type="button" className="lg-btn lg-btn-ghost" onClick={() => close()}>{t(lang, "cancel_camera")}</button>
        </div>
      ) : (
        <button className="lg-drop" onClick={start} type="button">
          <Camera size={30} color="var(--lg-green)" />
          <strong>{t(lang, "camera")}</strong>
          <span className="lg-muted">{t(lang, "camera_hint")}</span>
        </button>
      )}
      {error && <div role="alert" className="lg-alert lg-alert-error">{t(lang, error)}</div>}
    </>
  );
}
