import { useState, useRef, useEffect } from "react";
import { Leaf, FileText } from "lucide-react";
import { Link } from "react-router-dom";
import api from "../../api/api";
import { useApp } from "../useApp";
import { t } from "../i18n";
import { localAnswer, localCitedAnswer, localAdvisoryForClass } from "../knowledge";
import EvidenceSources from "../EvidenceSources";
import ReportDownload from "../ReportDownload";
import { VoicePanel, ReadResponse } from "../voice/VoicePanel";
import { getScans } from "../../services/historyService";
import { isReportable } from "../reportData";
import { chatCopy, replyLanguage, reportRequestPayload, requestsScanReport, scanReportContent } from "../chatReport";
import { parseClass } from "../../utils/classNames";

export default function AgroChat() {
  const { lang, user, historyUser } = useApp();
  // Account transitions must not show another account’s conversation or scan report.
  return <ChatWorkspace key={JSON.stringify([historyUser,user?.username])} lang={lang} user={user} historyUser={historyUser}/>;
}
function ChatWorkspace({lang,user,historyUser}) {
  const copy = chatCopy(lang);
  const [statusRecord, setStatusRecord] = useState(null);
  const [demoDraft,setDemoDraft]=useState("");
  const [demoCode,setDemoCode]=useState("");
  const [demoMessage,setDemoMessage]=useState("");
  const demoHeaders=code=>code?{"X-LeafGuard-Demo-Code":code}:undefined;
  const eligibility = user && statusRecord?.username === user.username ? statusRecord.data : null;
  const [aiConsentAccount, setAiConsentAccount] = useState(null);
  const useAi = Boolean(user && aiConsentAccount === user.username);
  const [scanContextId, setScanContextId] = useState(null);
  const latest = getScans(historyUser)[0];
  const scan = isReportable(latest) ? latest : null;
  const useScan = Boolean(scan && reportRequestPayload(scan,lang) && scanContextId && scanContextId === scan.id);
  const refresh = (code=demoCode) => user && api.get("/api/ai/status",{timeout:8000,...(code?{headers:demoHeaders(code)}:{})}).then(({data})=>{setStatusRecord({username:user.username,data});return data;}).catch(()=>{setStatusRecord({username:user.username,data:null});return null;});
  const unlockDemo=async()=>{const code=demoDraft.trim();if(!code||busy)return;setAiConsentAccount(null);const data=await refresh(code);if(data?.eligible){setDemoCode(code);setDemoDraft("");setDemoMessage(lang==="ta"?"AI டெமோ தயார்":"AI demo ready");}else{setDemoCode("");setDemoMessage(lang==="ta"?"டெமோ குறியீட்டை சரிபார்க்கவும்":"Demo code not accepted");}};
  useEffect(()=>{let active=true;if(!user)return undefined;api.get("/api/ai/status",{timeout:8000}).then(({data})=>{if(active)setStatusRecord({username:user.username,data})}).catch(()=>{if(active)setStatusRecord({username:user.username,data:null})});return()=>{active=false};},[user]);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [speechLang, setSpeechLang] = useState(null);
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);
  const request = useRef(null);
  const scrollRef=useRef(null);
  useEffect(()=>{if(!messages.length)return;const el=scrollRef.current;if(el)el.scrollTop=el.scrollHeight;},[messages,busy]);
  useEffect(()=>()=>request.current?.abort(),[]);

  const send = async (text, preferredLang) => {
    const question = (text ?? input).trim();
    if (!question || inFlight.current) return;
    const answerLang = replyLanguage(question, preferredLang ?? speechLang ?? lang);
    const answerCopy = chatCopy(answerLang);
    const isReport = requestsScanReport(question);
    inFlight.current = true;
    const abort = new AbortController();
    request.current = abort;
    setInput("");
    setSpeechLang(null);
    setAiConsentAccount(null);
    setScanContextId(null);
    setMessages(m => [...m, { from: "user", text: question, lang: answerLang, contextual: !isReport }]);
    setBusy(true);
    let message = { from: "bot", lang: answerLang, source: "guide" };
    try {
      if (isReport) {
        if (!scan) message.text = answerCopy.noScan;
        else {
          const payload = reportRequestPayload(scan, answerLang);
          let advisory = null;
          // Request only the existing screening metadata, with an explicit user report request.
          // The report endpoint uses the backend's bounded/disabled provider gateway, not a second AI request.
          if (user && payload) {
            try {
              const { data } = await api.post("/api/ai/farmer-report", payload, {signal:abort.signal, timeout:25000});
              if (data?.success) advisory=data;
            } catch { /* Saved screening report is still available locally. */ }
          }
          const content = scanReportContent(scan, answerLang, advisory || (payload ? localAdvisoryForClass(scan.disease,answerLang) : null));
          if (content) message = {...message, text: content.text, report: content.report, scan, evidence: content.advisory, source: content.source, contextual:false};
          else message.text = answerCopy.noScan;
        }
      } else {
        let reply = null;
        let evidence = null;
        if (user) {
          try {
            const history = messages.filter(m=>m.contextual!==false && typeof m.text==="string").slice(-8).map(m=>({role:m.from==="user"?"user":"assistant",content:m.text.slice(0,500)}));
            const { data } = await api.post("/api/chat", { question, lang:answerLang, history, disease:useScan&&scan?scan.disease:"", use_ai:useAi&&eligibility?.eligible===true&&(eligibility?.remaining??0)>0 }, {signal:abort.signal, timeout:25000,...(demoCode&&useAi?{headers:demoHeaders(demoCode)}:{})});
            if (!abort.signal.aborted) refresh(demoCode);
            if(data?.success&&typeof data.reply === "string"&&data.reply.trim()) {
              reply = data.reply;
              evidence = data;
              message.source = ["nvidia_ai","gemini_ai"].includes(data.provider) ? data.provider : "guide";
            }
          } catch { /* Explicit local fallback. */ }
        }
        if (!reply) {
          const cited=localCitedAnswer(question,answerLang);
          reply = cited?.reply ?? localAnswer(question, answerLang);
          evidence = cited?.evidence ?? { evidence_status: "bundled_guide_unverified", sources: [] };
        }
        message.text = reply;
        message.evidence = evidence;
      }
      if (!abort.signal.aborted) setMessages(m=>[...m,message]);
    } finally {
      if(!abort.signal.aborted) setBusy(false);
      if(request.current===abort){inFlight.current=false;request.current=null;}
    }
  };
  const reportLatest = () => send(copy.reportRequest,lang);
  const aiStatus = !user ? t(lang,"ai_status_guest") : eligibility?.eligible ? `${t(lang,"ai_status_eligible")} · ${eligibility.remaining ?? 0} ${lang==="ta"?"மீதமுள்ள சோதனைகள்":"prototype requests left"}` : eligibility ? t(lang,"ai_status_offline") : t(lang,"ai_status_unknown");

  return (
    <div className="field-chat field-chat-standard">
      <header className="field-chat-heading">
        <h1 className="lg-h1">{t(lang,"chat_title")}</h1>
        <p className="lg-sub">{t(lang,"chat_intro")}</p>
      </header>
      <section className="field-chat-box" aria-label={t(lang,"chat_title")}>
        <div className="field-chat-scroll" ref={scrollRef} tabIndex={0} aria-label={lang==="ta"?"உரையாடலை உருட்டு":"Scroll conversation"}>
        <div className="field-chat-context">
          <div className="field-chat-scan">
            <div>
              <strong>{copy.scanReport}</strong>
              <p className="lg-muted">{scan ? parseClass(scan.disease).label + " · " + scan.confidence.toFixed(1) + "%" : copy.noScan}</p>
            </div>
            {scan ? <button type="button" className="lg-btn lg-btn-ghost field-report-action" disabled={busy} onClick={reportLatest}><FileText size={18}/>{copy.scanReport}</button> : <Link className="lg-chip-btn" to="/scan">{t(lang,"nav_scanner")}</Link>}
          </div>
          {scan && <p className="lg-muted field-chat-small">{copy.reportConsent}</p>}
          {scan && user && reportRequestPayload(scan,lang) && <label className="field-chat-consent"><input type="checkbox" checked={useScan} disabled={busy} onChange={e=>setScanContextId(e.target.checked?scan.id:null)}/><span>{copy.scanContext}</span></label>}
          <details className="field-ai-details">
            <summary>{copy.consentStatus} <span>{aiStatus}</span></summary>
            <p className="lg-muted">{t(lang,"ai_status_note")}</p>
            {user&&<><div className="field-demo-access"><label htmlFor="leaf-demo-code">{lang==="ta"?"AI டெமோ குறியீடு":"AI demo code"}</label><div><input className="lg-input" id="leaf-demo-code" type="password" autoComplete="off" maxLength={128} value={demoDraft} onChange={e=>setDemoDraft(e.target.value)} placeholder={lang==="ta"?"குறியீட்டை உள்ளிடு":"Enter demo code"}/><button className="lg-chip-btn" type="button" disabled={busy||!demoDraft.trim()} onClick={unlockDemo}>{lang==="ta"?"இயக்கு":"Unlock AI"}</button></div>{demoMessage&&<span role="status">{demoMessage}</span>}</div><button type="button" className="lg-chip-btn" onClick={()=>refresh()} disabled={busy}>{t(lang,"ai_status_refresh")}</button></>}
          </details>

        </div>
        <div className="lg-chat" role="log" aria-label={t(lang, "chat_message_log")} aria-live="polite">
          {messages.length===0 && <div className="field-chat-welcome"><span className="lg-row"><Leaf size={20}/>{t(lang,"chat_assistant")}</span><p>{t(lang,"chat_intro")}</p><p className="lg-muted">{copy.replyLanguage}</p><div className="lg-pill-row">{[["chat_suggest_1","Tomato early blight"],["chat_suggest_2","Apple scab symptoms"]].map(([key,query])=><button key={key} className="lg-chip-btn" disabled={busy} onClick={()=>send(query,lang)} type="button">{t(lang,key)}</button>)}</div></div>}
          {messages.map((m,i) => {
            const messageCopy=chatCopy(m.lang);
            const isAI=["nvidia_ai","gemini_ai"].includes(m.source);
            return <article key={i} lang={m.lang} className={`lg-msg ${m.from==="user"?"lg-msg-user":"lg-msg-bot"} ${m.report?"field-report-message":""}`}>
              {m.from==="bot"&&<span className="lg-row lg-muted"><Leaf size={16}/>{t(m.lang,"chat_assistant")}</span>}
              {m.report ? <div className="field-chat-report"><p className="lg-muted">{messageCopy.referenceOnly} · {m.report.date}</p>{m.report.sections.filter(section=>!m.evidence||section.title!==t(m.lang,"evidence_sources")).map((section,index)=><section key={index}><h3>{section.title}</h3><ul>{section.lines.map((line,n)=><li key={n}>{line}</li>)}</ul></section>)}</div> : <div>{m.text}</div>}
              {m.from==="bot"&&m.evidence&&<EvidenceSources lang={m.lang} data={m.evidence}/>}
              {m.from==="bot"&&<span className="lg-msg-tag">{isAI ? (["evidence_selection_only","validated_evidence_extract"].includes(m.evidence?.provider_role)? messageCopy.sourceAI : (m.source==="gemini_ai"?"Gemini":"NVIDIA") + " · "+t(m.lang,"msg_tag_ai")) : messageCopy.reportGuide}</span>}
              {m.report&&<ReportDownload result={m.scan} lang={m.lang} guidance={[]} evidence={m.evidence} report={m.report}/>}
              {m.from==="bot"&&m.text&&<ReadResponse text={m.text} lang={m.lang}/>}
            </article>;
          })}
          {busy&&<div className="lg-msg lg-msg-bot lg-muted" role="status">{t(lang,"chat_busy")}</div>}
        </div>
        </div>
        <div className="field-chat-dock">
        {eligibility?.eligible && <label className="field-chat-consent field-provider-consent"><input type="checkbox" checked={useAi} onChange={e=>setAiConsentAccount(e.target.checked?user.username:null)} disabled={busy||!eligibility.remaining}/><span>{copy.providerConsent} · {eligibility.remaining ?? 0}</span></label>}
        <VoicePanel lang={lang} disabled={busy} value={input} onChange={value=>{setInput(value);if(!value.trim())setSpeechLang(null);}} onSend={mode=>send(undefined,speechLang??mode)} onTranscript={(value,mode)=>{setInput(value.slice(0,1500));setSpeechLang(mode);}}/>
        </div>
      </section>
    </div>
  );
}
