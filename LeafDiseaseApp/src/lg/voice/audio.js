export const MAX_AUDIO_BYTES = 10 * 1024 * 1024;
export const MAX_AUDIO_SECONDS = 30;
export const voiceLanguage = lang => lang === 'ta' ? 'ta-IN' : 'en-IN';
export function validateAudio(file) {
  if (!file || !Number.isFinite(file.size) || file.size <= 0 || file.size > MAX_AUDIO_BYTES) return false;
  return /^audio\//i.test(file.type ?? '') || /\.(wav|mp3|m4a|ogg|webm|aac|flac)$/i.test(file.name ?? '');
}
export async function decodeAudio(file) {
  if (!validateAudio(file)) throw new Error('size_or_format');
  const Context=globalThis.AudioContext || globalThis.webkitAudioContext;
  const Offline=globalThis.OfflineAudioContext || globalThis.webkitOfflineAudioContext;
  if (!Context || !Offline) throw new Error('unsupported');
  const audio=new Context();
  try {
    const data=await audio.decodeAudioData(await file.arrayBuffer());
    if (!Number.isFinite(data.duration) || data.duration <= 0 || data.duration>MAX_AUDIO_SECONDS) throw new Error('duration');
    const render=new Offline(1,Math.ceil(data.duration*16000),16000);
    const input=render.createBufferSource(); input.buffer=data;input.connect(render.destination); input.start();
    const output=await render.startRendering();return new Float32Array(output.getChannelData(0));
  } finally { await audio.close().catch(()=>{}); }
}
export function matchingVoice(voices,lang) {
  const target=voiceLanguage(lang).toLowerCase();
  return voices.find(v=>v.lang.toLowerCase()===target) ?? voices.find(v=>v.lang.toLowerCase().startsWith(target.slice(0,2))) ?? null;
}
// A repeated hallucination is not a reliable transcript. Do not auto-send it.
export function usableTranscript(text,lang) {
  if(typeof text!=='string'||!text.trim())return false;
  if(lang==='ta'&&!/[\u0B80-\u0BFF]/u.test(text))return false;
  const words=text.trim().toLocaleLowerCase().split(/\s+/u);
  for(let i=3;i<words.length;i++)if(words.slice(i-3,i+1).every(w=>w===words[i]))return false;
  for(let i=5;i<words.length;i++)if(words[i]===words[i-2]&&words[i]===words[i-4]&&words[i-1]===words[i-3]&&words[i-1]===words[i-5])return false;
  return true;
}
