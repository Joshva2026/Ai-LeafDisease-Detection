// Browser-rendered report pages preserve Tamil shaping and use no remote image fetches.
import { buildReport } from "./reportData.js";

const W = 1240, H = 1754, M = 76, BODY = H - 110;
const stack = '"LG Tamil", system-ui, sans-serif';

function wrap(ctx, value, width) {
  const words = String(value).split(/\s+/).filter(Boolean);
  const out = [];
  let line = "";
  for (const word of words) {
    if (line && ctx.measureText(line + " " + word).width > width) {
      out.push(line); line = "";
    }
    if (ctx.measureText(word).width > width) {
      const graphemes = typeof Intl.Segmenter === "function"
        ? [...new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(word)].map(x => x.segment)
        : Array.from(word);
      for (const g of graphemes) {
        if (line && ctx.measureText(line + g).width > width) { out.push(line); line = ""; }
        line += g;
      }
    } else line += (line ? " " : "") + word;
  }
  if (line) out.push(line);
  return out;
}

async function localPhoto(url) {
  if (typeof url !== "string" || !/^(blob:|data:image\/(jpeg|png|webp);base64,)/i.test(url)) return null;
  const image = new Image();
  image.src = url;
  let timer;
  try {
    await Promise.race([image.decode(), new Promise((_, reject) => { timer = setTimeout(() => reject(new Error("Image timeout")), 3500); })]);
    return image.naturalWidth && image.naturalHeight ? image : null;
  } catch { return null; }
  finally { clearTimeout(timer); }
}

export async function downloadScanReport(result, lang, guidance, evidence, photo, fullReport) {
  // Callers pass only the validated, rendered local chat report. Default remains the scan report builder.
  const report = fullReport ?? buildReport(result, lang, guidance, evidence);
  if (lang === "ta") {
    const fonts = await document.fonts.load('30px "LG Tamil"', "\u0BA4\u0BAE\u0BBF\u0BB4\u0BCD");
    if (!fonts.length) throw new Error("Tamil font unavailable");
  }
  const { jsPDF } = await import("jspdf");
  const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4", compress: true });
  const canvas = document.createElement("canvas"); canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable");
  let y = 0, page = 0;
  function begin() {
    ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "#092f23"; ctx.fillRect(0, 0, W, 240);
    ctx.font = 'bold 46px ' + stack; ctx.fillStyle = "#d6edb3"; ctx.fillText("LeafGuard AI", M, 78);
    ctx.font = '32px ' + stack; ctx.fillStyle = "#fff";
    let headerY = 126;
    for (const line of wrap(ctx, report.title, W - 2 * M)) { ctx.fillText(line, M, headerY); headerY += 38; }
    ctx.font = '23px ' + stack; ctx.fillText(report.date, M, 218);
    y = 292; page++;
  }
  function finish() {
    ctx.strokeStyle = "#dbe5de"; ctx.beginPath(); ctx.moveTo(M, H - 80); ctx.lineTo(W - M, H - 80); ctx.stroke();
    ctx.fillStyle = "#416052"; ctx.font = '23px ' + stack; ctx.fillText("LeafGuard AI  /  " + page, M, H - 38);
    if (page > 1) pdf.addPage();
    pdf.addImage(canvas.toDataURL("image/jpeg", 0.92), "JPEG", 0, 0, 210, 297);
  }
  const room = height => { if (y + height > BODY) { finish(); begin(); } };
  begin();
  const image = await localPhoto(photo);
  if (image) {
    const factor = Math.min(380 / image.naturalWidth, 300 / image.naturalHeight);
    const iw = image.naturalWidth * factor, ih = image.naturalHeight * factor;
    ctx.drawImage(image, M, y, iw, ih); y += ih + 42;
  }
  for (const group of report.sections) {
    ctx.font = 'bold 32px ' + stack;
    const headings = wrap(ctx, group.title, W - 2 * M);
    room(headings.length * 46 + 56);
    ctx.fillStyle = "#176044";
    for (const line of headings) { ctx.font = 'bold 32px ' + stack; ctx.fillText(line, M, y); y += 46; }
    for (const paragraph of group.lines) {
      ctx.font = '27px ' + stack;
      const wrapped = wrap(ctx, paragraph, W - 2 * M - 28);
      for (const line of wrapped) {
        room(40); ctx.fillStyle = "#1d3028"; ctx.font = '27px ' + stack;
        ctx.fillText(line, M + 12, y); y += 40;
      }
      y += 12;
    }
    y += 30;
  }
  finish();
  pdf.save("LeafGuard-screening-report.pdf");
}
