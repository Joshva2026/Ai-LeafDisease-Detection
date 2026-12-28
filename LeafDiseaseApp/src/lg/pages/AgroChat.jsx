import { useState, useRef, useEffect } from "react";
import { Send, Leaf } from "lucide-react";
import api from "../../api/api";
import { useApp } from "../useApp";
import { t } from "../i18n";
import { localAnswer } from "../knowledge";
import EvidenceSources from "../EvidenceSources";
import { VoicePanel, ReadResponse } from "../voice/VoicePanel";
import { getScans } from "../../services/historyService";

// The label is translated; the query stays English because the knowledge base matches English terms.
const SUGGESTIONS = [
  { key: "chat_suggest_1", query: "Tomato early blight" },
  { key: "chat_suggest_2", query: "Apple scab symptoms" },
  { key: "chat_suggest_3", query: "Corn gray leaf spot treatment" },
  { key: "chat_suggest_4", query: "Potato late blight prevention" },
];

export default function AgroChat() {
  const { lang, user, historyUser } = useApp();
  const [statusRecord, setStatusRecord] = useState(null);
  const eligibility = user && statusRecord?.username === user.username ? statusRecord.data : null;
  const [aiConsentAccount, setAiConsentAccount] = useState(null);
  const useAi = Boolean(user && aiConsentAccount === user.username);
  const [useScan, setUseScan] = useState(false);
  const scan = getScans(historyUser).find(item=>item.decision_status!=="needs_verification" && typeof item.disease === "string");
  const refresh = () => user && api.get("/api/ai/status",{timeout:8000}).then(({data})=>setStatusRecord({username:user.username,data})).catch(()=>setStatusRecord({username:user.username,data:null}));
  useEffect(()=>{let active=true;if(!user)return undefined;api.get("/api/ai/status",{timeout:8000}).then(({data})=>{if(active)setStatusRecord({username:user.username,data})}).catch(()=>{if(active)setStatusRecord({username:user.username,data:null})});return()=>{active=false};},[user]);
  const [messages, setMessages] = useState([{ from: "bot", key: "chat_intro" }]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const endRef = useRef(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "end" });
  }, [messages]);

  const send = async (text) => {
    const question = (text ?? input).trim();
    if (!question || busy) return;
    setInput("");
    setAiConsentAccount(null);
    setMessages((m) => [...m, { from: "user", text: question }]);
    setBusy(true);

    let reply = null;
    let source = "guide";
    let evidence = null;
    // Signed-in users use the server's grounded route (optional AI provider + local cited guidance).
    if (user) {
      try {
        const history=messages.filter(m=>typeof m.text==="string").slice(-8).map(m=>({role:m.from==="user"?"user":"assistant",content:m.text.slice(0,500)}));
        const { data } = await api.post("/api/chat", { question, lang, history, disease:useScan&&scan?scan.disease:"", use_ai:useAi&&eligibility?.eligible===true });
        refresh();
        if (data.success && data.reply) {
          reply = data.reply;
          evidence = data;
          source = data.provider === "nvidia_ai" || data.provider === "gemini_ai" ? "ai" : "guide";
        }
      } catch {
        reply = null;
      }
    }
    if (!reply) {
      reply = localAnswer(question, lang);
      evidence = { evidence_status: "bundled_guide_unverified", sources: [] };
    }

    setMessages((m) => [...m, { from: "bot", text: reply, source, evidence }]);
    setBusy(false);
  };

  return (
    <div className="field-chat">
      <h1 className="lg-h1">{t(lang, "chat_title")}</h1>
      <p className="lg-sub">{t(lang, "chat_intro")}</p>

      <section className="lg-card lg-card-pad field-chat-box">
        <div className="field-ai-status"><div className="field-ai-status-head"><strong>{t(lang,"ai_status_heading")}</strong>{user&&<button type="button" className="lg-chip-btn" onClick={refresh}>{t(lang,"ai_status_refresh")}</button>}</div><p>{!user?t(lang,"ai_status_guest"):eligibility?.eligible?`${t(lang,"ai_status_eligible")} · ${eligibility.remaining ?? 0} ${lang==="ta"?"மீதமுள்ள சோதனைகள்":"prototype requests left"}`:eligibility?t(lang,"ai_status_offline"):t(lang,"ai_status_unknown")}</p>{eligibility?.eligible&&<label><input type="checkbox" checked={useAi} onChange={e=>setAiConsentAccount(e.target.checked?user.username:null)} disabled={busy||!eligibility.remaining}/> {lang==="ta"?"இந்தக் கேள்விக்கு NVIDIA சோதனையை அனுமதி (கேள்வி மட்டும் அனுப்பப்படும்).":"Allow a bounded NVIDIA prototype call for this question (question text only)."}</label>}<p className="lg-muted">{t(lang,"ai_status_note")}</p>{scan&&<label><input type="checkbox" checked={useScan} onChange={e=>setUseScan(e.target.checked)}/>{lang==="ta"?"சமீபத்திய இலை மதிப்பீட்டைப் பயன்படுத்து":"Use latest leaf estimate as context"} · {scan.disease.replaceAll("_"," ")}</label>}</div>
        <div className="lg-chat" role="log" aria-label={t(lang, "chat_message_log")} aria-live="polite" style={{ minHeight: 290 }}>
          {messages.map((m, i) => (
            <div key={i} className={`lg-msg ${m.from === "user" ? "lg-msg-user" : "lg-msg-bot"}`}>
              {m.from === "bot" && <span className="lg-row lg-muted"><Leaf size={16} />{t(lang, "chat_assistant")}</span>}
              {m.key ? t(lang, m.key) : m.text}
              {m.from === "bot" && m.evidence && <EvidenceSources lang={lang} data={m.evidence} />}
              {m.source === "ai" && <span className="lg-msg-tag">NVIDIA · {m.evidence?.provider_role === "evidence_selection_only" ? (lang==="ta"?"ஆதாரத் தேர்வு":"Evidence selection") : t(lang, "msg_tag_ai")}</span>}
              {m.from === "bot" && m.text && <ReadResponse text={m.text} lang={lang}/>}
              {m.source === "guide" && m.from === "bot" && i > 0 && <span className="lg-msg-tag">{t(lang, "msg_tag_guide")}</span>}
            </div>
          ))}
          {busy && <div className="lg-msg lg-msg-bot lg-muted" role="status">{t(lang, "chat_busy")}</div>}
          <div ref={endRef} />
        </div>

        <div className="lg-pill-row" style={{ marginTop: 14 }}>
          {SUGGESTIONS.map((s) => (
            <button key={s.key} className="lg-chip-btn" onClick={() => send(s.query)} type="button">{t(lang, s.key)}</button>
          ))}
        </div>

        <VoicePanel lang={lang} disabled={busy} onTranscript={value=>setInput(value.slice(0,1500))}/>
        <form className="lg-composer" onSubmit={(e) => { e.preventDefault(); send(); }} style={{ marginTop: 12 }}>
          <input className="lg-input" value={input} maxLength={1500} onChange={(e) => setInput(e.target.value)}
            placeholder={t(lang, "chat_placeholder")} aria-label={t(lang, "chat_placeholder")} />
          <button className="lg-btn" type="submit" disabled={busy || !input.trim()}>
            <Send size={16} /> {t(lang, "chat_send")}
          </button>
        </form>
      </section>
    </div>
  );
}
