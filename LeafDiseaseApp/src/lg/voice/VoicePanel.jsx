import { useEffect,useRef,useState,useId } from 'react';
import { Mic,MicOff,FileAudio,StopCircle,Volume2,Paperclip,Send,X,Copy } from 'lucide-react';
import { t } from '../i18n';
import { voiceLanguage,decodeAudio,validateAudio,matchingVoice } from './audio';

const extra={en:{upload:'Transcribe an audio file',consent:'I agree to download the free speech model. Tamil uses a larger model (about 80 MB plus runtime); English uses a smaller model. Review the transcript for errors. Audio remains on this device.',choose:'Choose audio, then transcribe',selected:'Audio file selected',working:'Transcribing locally…',download:'Downloading speech model',invalid:'Choose a supported audio file up to 10 MB.',duration:'Audio must be 30 seconds or shorter.',failed:'Unable to transcribe this audio on this device. Try a shorter clip or type your question.',empty:'No speech was recognized. Try again.',cancel:'Cancel transcription',read:'Read response',stop:'Stop reading',noVoice:'No matching speech voice is installed. Read the text instead.'},ta:{upload:'ஒலிக் கோப்பை உரையாக மாற்று',consent:'இலவச குரல் மாதிரியைப் பதிவிறக்க ஒப்புக்கொள்கிறேன். தமிழ் மாதிரி சுமார் 80 MB மற்றும் இயக்கக் கோப்புகள்; ஆங்கில மாதிரி சிறியது. உரையைச் சரிபார்க்கவும். ஒலி இந்தச் சாதனத்திலேயே இருக்கும்.',choose:'ஒலிக் கோப்பைத் தேர்ந்தெடுத்து உரையாக்கவும்',selected:'ஒலிக் கோப்பு தேர்ந்தெடுக்கப்பட்டது',working:'சாதனத்தில் உரையாக்கப்படுகிறது…',download:'குரல் மாதிரி பதிவிறக்கம்',invalid:'10 MB வரை ஆதரிக்கப்படும் ஒலிக் கோப்பைத் தேர்ந்தெடுக்கவும்.',duration:'ஒலி 30 விநாடிகளுக்குள் இருக்க வேண்டும்.',failed:'இந்தச் சாதனத்தில் ஒலியை உரையாக்க முடியவில்லை. சிறிய ஒலியை முயற்சிக்கவும் அல்லது தட்டச்சு செய்யவும்.',empty:'பேச்சு கண்டறியப்படவில்லை. மீண்டும் முயற்சிக்கவும்.',cancel:'உரையாக்கத்தை ரத்து செய்',read:'பதிலை வாசி',stop:'வாசிப்பை நிறுத்து',noVoice:'இந்த மொழிக்கான குரல் நிறுவப்படவில்லை. உரையைப் படிக்கவும்.'}};
export function VoicePanel({lang,onTranscript,disabled,value="",onChange,onSend}){
  const [mode,setMode]=useState(lang),[mic,setMic]=useState(false),[status,setStatus]=useState(''),[file,setFile]=useState(null),[consent,setConsent]=useState(false),[busy,setBusy]=useState(false),[progress,setProgress]=useState('');
  const [attachments,setAttachments]=useState(false),[quality,setQuality]=useState('standard'); const attachmentId=useId();
  const recognition=useRef(null),worker=useRef(null),timer=useRef(null),sequence=useRef(0); const x=extra[lang==='ta'?'ta':'en'];
  const stopWorker=()=>{sequence.current++;clearTimeout(timer.current);worker.current?.terminate();worker.current=null;};
  useEffect(()=>()=>{sequence.current++;clearTimeout(timer.current);worker.current?.terminate();recognition.current?.abort();},[]);
  const micToggle=()=>{
    if(mic){recognition.current?.stop();setMic(false);setStatus(t(lang,'voice_finishing'));return;}
    const Speech=globalThis.SpeechRecognition||globalThis.webkitSpeechRecognition;
    if(!Speech){setStatus(t(lang,'voice_unsupported'));return;}
    const rec=new Speech(); recognition.current=rec;rec.lang=voiceLanguage(mode);rec.continuous=false;rec.interimResults=false;rec.maxAlternatives=1;
    rec.onstart=()=>{if(recognition.current===rec){setMic(true);setStatus(t(lang,'voice_listening'));}};
    rec.onresult=event=>{if(recognition.current!==rec)return;const heard=Array.from(event.results).filter(r=>r.isFinal).map(r=>r[0]?.transcript??'').join(' ').trim();if(heard){onTranscript(heard.slice(0,1500),mode);setStatus(t(lang,'voice_transcript_ready'));}};
    rec.onerror=event=>{if(recognition.current!==rec)return;const keys={'not-allowed':'voice_mic_denied','audio-capture':'voice_mic_unavailable','no-speech':'voice_no_speech','language-not-supported':'voice_language_unavailable',network:'voice_network_error'};setMic(false);setStatus(t(lang,keys[event.error]||'voice_recognition_error'));};
    rec.onend=()=>{if(recognition.current===rec){setMic(false);recognition.current=null;}};
    try{rec.start();setMic(true);setStatus(t(lang,'voice_starting'));}catch{recognition.current=null;setMic(false);setStatus(t(lang,'voice_recognition_error'));}
  };
  const transcribe=async()=>{
    if(!consent||!validateAudio(file)||busy)return; stopWorker();const id=sequence.current;setBusy(true);setProgress(x.working);setStatus('');
    const finish=(text)=>{if(id!==sequence.current)return;stopWorker();setBusy(false);setProgress('');setStatus(text);};
    try {const audio=await decodeAudio(file);if(id!==sequence.current)return;const w=new Worker(new URL('./asr.worker.js',import.meta.url),{type:'module'});worker.current=w;timer.current=setTimeout(()=>finish(x.failed),mode==='ta'&&quality==='enhanced'?300000:180000);
      w.onmessage=({data})=>{if(id!==sequence.current)return;switch(data.type){case 'progress':setProgress(`${x.download} ${Math.min(100,Math.max(0,data.percent))}%`);break;case 'working':setProgress(x.working);break;case 'result':onTranscript(data.transcript,mode);finish(t(lang,'voice_transcript_ready'));break;case 'empty':finish(x.empty);break;case 'error':finish(x.failed);break;}};
      w.onerror=()=>finish(x.failed);w.postMessage({type:'transcribe',lang:mode,quality,audio},[audio.buffer]);
    } catch(error){finish(error.message==='duration'?x.duration:x.failed);}
  };
  const isTamil=lang==='ta';
  const attachLabel=isTamil?'ஒலிக் கோப்பு இணை':'Attach audio';
  const stopTranscription=()=>{stopWorker();setBusy(false);setProgress('');setStatus(t(lang,'voice_stopped'));};
  return <section className="field-voice-panel" aria-label={t(lang,'voice_heading')}>
    {attachments&&<div className="field-attachment-panel" id={attachmentId}>
      <div className="field-attachment-title"><strong><FileAudio size={18}/>{x.upload}</strong><button className="field-icon-btn" type="button" aria-label={isTamil?'மூடு':'Close attachment'} disabled={busy} onClick={()=>setAttachments(false)}><X size={18}/></button></div>
      <input className="lg-input" type="file" accept="audio/*,.wav,.mp3,.m4a,.ogg,.webm,.flac" aria-label={isTamil?'ஒலிக் கோப்பைத் தேர்ந்தெடு':'Choose audio file'} disabled={busy||mic||disabled} onChange={e=>{const f=e.target.files?.[0];setFile(validateAudio(f)?f:null);setStatus(validateAudio(f)?x.selected:x.invalid);}}/>
      {file&&<span className="field-file-name">{file.name}</span>}
      {mode==='ta'&&<label className="field-quality-choice"><span>{isTamil?'தமிழ் உரையாக்கத் தரம்':'Tamil transcription quality'}</span><select aria-label={isTamil?'தமிழ் உரையாக்கத் தரம்':'Tamil transcription quality'} value={quality} disabled={busy||mic} onChange={e=>{setQuality(e.target.value);setConsent(false);}}><option value="standard">{isTamil?'வழக்கமானது (~80 MB)':'Standard (~80 MB)'}</option><option value="enhanced">{isTamil?'மேம்பட்டது (~250 MB)':'Enhanced (~250 MB)'}</option></select></label>}
      <label className="field-consent"><input type="checkbox" checked={consent} disabled={busy} onChange={e=>setConsent(e.target.checked)}/>{mode==='ta'&&quality==='enhanced'?(isTamil?'மேம்பட்ட குரல் மாதிரியைப் பதிவிறக்க ஒப்புக்கொள்கிறேன் (~250 MB மற்றும் இயக்கக் கோப்புகள்). அதிக நினைவகமும் நேரமும் தேவைப்படலாம். ஒலி சாதனத்தில் இருக்கும்; உரையைச் சரிபார்க்கவும்.':'I agree to download the enhanced Tamil speech model (~250 MB plus runtime). It may need more memory and time. Audio stays on this device; review the transcript.'):x.consent}</label>
      <div className="field-attachment-actions"><button className="lg-btn lg-btn-ghost" type="button" disabled={!consent||!file||busy||mic||disabled} onClick={transcribe}>{isTamil?'உரையாக மாற்று':'Transcribe audio'}</button>{busy&&<button className="lg-btn lg-btn-ghost" type="button" onClick={stopTranscription}><StopCircle size={16}/>{x.cancel}</button>}</div>
    </div>}
    <form className="field-composer" onSubmit={e=>{e.preventDefault();if(!busy&&!mic&&!disabled&&value.trim())onSend?.(mode);}}>
      {onChange&&<textarea className="field-composer-input" value={value} rows={2} maxLength={1500} onChange={e=>onChange(e.target.value)} placeholder={t(lang,'chat_placeholder')} aria-label={t(lang,'chat_placeholder')}/>}
      <div className="field-composer-tools">
        <div className="field-tool-group">
          <button className="field-icon-btn" type="button" disabled={disabled||busy||mic} aria-label={attachLabel} aria-expanded={attachments} aria-controls={attachments?attachmentId:undefined} title={attachLabel} onClick={()=>setAttachments(v=>!v)}><Paperclip size={20}/></button>
          <button className={`field-icon-btn field-mic-button ${mic?'is-listening':''}`} type="button" disabled={disabled||busy} aria-label={t(lang,mic?'voice_stop_mic':'voice_start_mic')} title={t(lang,mic?'voice_stop_mic':'voice_start_mic')} onClick={micToggle}>{mic?<MicOff size={20}/>:<Mic size={20}/>}</button>
          <div className="field-voice-language" role="group" aria-label={isTamil?"குரல் மற்றும் பதில் மொழி":"Voice and response language"}><button disabled={mic||busy||disabled} type="button" aria-pressed={mode==='en'} onClick={()=>{setMode('en');setConsent(false);}}>English</button><button disabled={mic||busy||disabled} type="button" aria-pressed={mode==='ta'} onClick={()=>{setMode('ta');setConsent(false);}}>தமிழ்</button></div>
        </div>
        {onSend&&<button className="field-send-button" aria-label={t(lang,'chat_send')} title={t(lang,'chat_send')} type="submit" disabled={disabled||busy||mic||!value.trim()}><Send size={19}/><span>{t(lang,'chat_send')}</span></button>}
      </div>
    </form>
    <p className="lg-muted field-voice-privacy">{t(lang,'voice_privacy')}</p>
    <p className="field-voice-status" role="status" aria-live="polite">{progress||status}</p>
  </section>;

}
const readCopy = {
  en: {copy:"Copy reply", copied:"Reply copied.", copyFailed:"Select the reply text and copy it manually.", help:"Voice help", noVoice:"A matching on-device voice is unavailable. You can copy the reply, or install the matching speech voice in your device’s language or text-to-speech settings, then reopen the app.", pending:"Preparing voice…", failed:"Playback unavailable. Copy the reply or check your device's speech settings.", stop:"Stop reading", read:"Read response"},
  ta: {copy:"பதிலை நகலெடு", copied:"பதில் நகலெடுக்கப்பட்டது.", copyFailed:"பதில் உரையைத் தேர்ந்தெடுத்து நகலெடுக்கவும்.", help:"குரல் உதவி", noVoice:"பொருந்தும் சாதனக் குரல் இல்லை. பதிலை நகலெடுக்கலாம் அல்லது சாதனத்தின் மொழி / உரையிலிருந்து பேச்சு அமைப்பில் தமிழ் குரலை நிறுவிப் பயன்பாட்டை மீண்டும் திறக்கவும்.", pending:"குரல் தயாராகிறது…", failed:"வாசிப்பு கிடைக்கவில்லை. பதிலை நகலெடுக்கவும் அல்லது சாதனத்தின் பேச்சு அமைப்பைச் சரிபார்க்கவும்.", stop:"வாசிப்பை நிறுத்து", read:"பதிலை வாசி"}
};
let stopActiveRead;
const readVoice = lang => {
  const synth = globalThis.speechSynthesis;
  if (!synth || !globalThis.SpeechSynthesisUtterance) return null;
  try { return matchingVoice(synth.getVoices().filter(voice=>voice.localService===true),lang); }
  catch { return null; }
};
function chunksForSpeech(text) {
  const result=[];
  let current="";
  for(const word of String(text).split(/\s+/u).filter(Boolean)){
    if(current.length+word.length>900&&current){result.push(current);current="";}
    current+= (current?" ":"")+word;
  }
  if(current)result.push(current);
  return result;
}
export function ReadResponse({text,lang}){
  const x=readCopy[lang==="ta"?"ta":"en"];
  const [voiceAvailable,setVoiceAvailable]=useState(()=>!!readVoice(lang)),[speaking,setSpeaking]=useState(false),[preparing,setPreparing]=useState(false),[status,setStatus]=useState("");
  const s=useRef(null);
  useEffect(()=>{
    const synth=globalThis.speechSynthesis;
    const update=()=>setVoiceAvailable(!!readVoice(lang));
    synth?.addEventListener?.("voiceschanged",update);
    const timer=setTimeout(update,0);
    return ()=>{
      clearTimeout(timer);
      synth?.removeEventListener?.("voiceschanged",update);
      if(s.current){const active=s.current;s.current=null;clearTimeout(active.timer);if(stopActiveRead===active.stop)stopActiveRead=undefined;synth?.cancel();}
    };
  },[lang]);
  const copyText=async()=>{
    try{if(!navigator.clipboard?.writeText)throw new Error("clipboard");await navigator.clipboard.writeText(String(text));setStatus(x.copied);}
    catch{setStatus(x.copyFailed);}
  };
  const toggle=()=>{
    const synth=globalThis.speechSynthesis;
    if(s.current){s.current.stop();return;}
    const voice=readVoice(lang);
    setVoiceAvailable(!!voice);
    if(!voice){setStatus(x.noVoice);return;}
    stopActiveRead?.();
    const chunks=chunksForSpeech(text);
    if(!chunks.length)return;
    const active={timer:null,stop:()=>{
      if(s.current!==active)return;
      s.current=null;clearTimeout(active.timer);
      if(stopActiveRead===active.stop)stopActiveRead=undefined;
      synth?.cancel();setSpeaking(false);setPreparing(false);
    }};
    s.current=active;stopActiveRead=active.stop;
    let index=0;
    const playNext=()=>{
      if(s.current!==active)return;
      clearTimeout(active.timer);
      if(index>=chunks.length){s.current=null;if(stopActiveRead===active.stop)stopActiveRead=undefined;setSpeaking(false);setPreparing(false);return;}
      try{
        const utterance=new SpeechSynthesisUtterance(chunks[index++]);
        utterance.voice=voice;utterance.lang=voice.lang;
        utterance.onstart=()=>{if(s.current===active){clearTimeout(active.timer);setPreparing(false);setSpeaking(true);}};
        utterance.onend=playNext;
        utterance.onerror=()=>{if(s.current===active){active.stop();setStatus(x.failed);}};
        active.timer=setTimeout(()=>{if(s.current===active){active.stop();setStatus(x.failed);}},7000);
        synth.speak(utterance);
      }catch{active.stop();setStatus(x.failed);}
    };
    setStatus("");setPreparing(true);playNext();
  };
  return <div className="field-speech-actions">
    {(voiceAvailable||speaking||preparing)&&<button className="lg-chip-btn field-read-button" type="button" onClick={toggle}>{speaking||preparing?<StopCircle size={16}/>:<Volume2 size={16}/>} {speaking||preparing?x.stop:x.read}</button>}
    <button className="lg-chip-btn field-read-button" type="button" onClick={copyText}><Copy size={15}/>{x.copy}</button>
    {!voiceAvailable&&!speaking&&!preparing&&<details className="field-voice-info"><summary>{x.help}</summary><p>{x.noVoice}</p></details>}
    {(preparing||status)&&<span className="field-read-status" role="status">{preparing?x.pending:status}</span>}
  </div>;
}
