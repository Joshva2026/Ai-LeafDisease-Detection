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
  const [alternate, setAlternate] = useState(null);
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
    setAlternate(null);
    setOpen(false);
    setError(message);
  }

  async function start(deviceId) {
    if (!navigator.mediaDevices?.getUserMedia) {
      setError("camera_unsupported");
      nativeInput.current.click();
      return;
    }
    // Some mobile devices require releasing the first camera before switching.
    stop(stream.current);
    stream.current = null;
    setAlternate(null);
    setReady(false);
    const id = ++attempt.current;
    setError("");
    setOpen(true);
    try {
      const media = await navigator.mediaDevices.getUserMedia({
        video: deviceId ? { deviceId: { exact: deviceId } } : { facingMode: { ideal: "environment" } },
        audio: false,
      });
      if (id !== attempt.current) return stop(media);
      stream.current = media;
      media.getVideoTracks()[0].onended = () => {
        if (id === attempt.current) close("camera_failed");
      };
      video.current.srcObject = media;
      await video.current.play();
      const current = media.getVideoTracks()[0].getSettings?.().deviceId;
      if (current && navigator.mediaDevices.enumerateDevices) {
        const devices = await navigator.mediaDevices.enumerateDevices().catch(() => []);
        const cameras = devices.filter((item) => item.kind === "videoinput" && item.deviceId);
        const index = cameras.findIndex((item) => item.deviceId === current);
        if (id === attempt.current && index >= 0 && cameras.length > 1) {
          setAlternate(cameras[(index + 1) % cameras.length].deviceId);
        }
      }
    } catch (err) {
      if (id !== attempt.current) return;
      if (["NotAllowedError", "SecurityError"].includes(err.name)) close("camera_denied");
      else if (["NotFoundError", "OverconstrainedError"].includes(err.name)) close("camera_none");
      else close("camera_error");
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
      <div className="lg-live" hidden={!open}>
        <video ref={video} className="lg-preview" muted playsInline
          onCanPlay={() => setReady(true)} aria-label={t(lang, "camera")} />
        {ready && <div className="lg-live-frame" aria-hidden="true" />}
        <p className="lg-live-hint">{t(lang, "camera_frame_hint")}</p>
      </div>
      {open ? (
        <div className="lg-row">
          <button type="button" className="lg-btn" disabled={!ready} onClick={capture}>{t(lang, "capture")}</button>
          {alternate && (
            <button type="button" className="lg-btn lg-btn-ghost" disabled={!ready} onClick={() => start(alternate)}>
              {t(lang, "switch_camera")}
            </button>
          )}
          <button type="button" className="lg-btn lg-btn-ghost" onClick={() => close()}>{t(lang, "cancel_camera")}</button>
        </div>
      ) : (
        <button className="lg-drop" onClick={() => start()} type="button">
          <Camera size={30} color="var(--lg-green)" />
          <strong>{t(lang, "camera")}</strong>
          <span className="lg-muted">{t(lang, "camera_hint")}</span>
        </button>
      )}
      {error && <div role="alert" className="lg-alert lg-alert-error">{t(lang, error)}</div>}
    </>
  );
}
