// @vitest-environment jsdom
import { afterEach,beforeEach,describe,expect,it,vi } from "vitest";
import { render,screen,fireEvent,act,waitFor,cleanup } from "@testing-library/react";
import { HashRouter } from "react-router-dom";
import { AppContext } from "../src/lg/context";
import LeafScanner from "../src/lg/pages/LeafScanner";
import AppShell from "../src/lg/AppShell";
import { translationKeys,t } from "../src/lg/i18n";

const mocks=vi.hoisted(()=>({post:vi.fn(),resize:vi.fn(),blob:vi.fn(),add:vi.fn(),registry:null}));
vi.mock("../src/api/api",()=>({default:{post:mocks.post},API_BASE_URL:""}));
vi.mock("../src/utils/imageTools",()=>({resizeToCanvas:mocks.resize,canvasToBlob:mocks.blob}));
vi.mock("../src/services/historyService",()=>({addScan:mocks.add,getScans:()=>[{id:"1"}]}));
vi.mock("../src/lg/registry",()=>({useRegistry:()=>mocks.registry}));
const context={lang:"en",setLang:vi.fn(),user:null,historyUser:null,signOut:vi.fn()};
const result={success:true,plant:"Tomato",disease:"Tomato___Early_blight",health_status:"Diseased",severity:"Unassessed",confidence:91,confidence_level:"High",top_predictions:[{disease:"Tomato___Early_blight",confidence:91},{disease:"Tomato___Late_blight",formatted_name:"Late blight",confidence:9}]};
const defer=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b});return {promise,resolve,reject};};
const wrapper=(node)=>render(<AppContext.Provider value={context}><HashRouter>{node}</HashRouter></AppContext.Provider>);
beforeEach(()=>{
  mocks.registry=null;localStorage.clear();document.documentElement.removeAttribute("data-theme");
  vi.stubGlobal("matchMedia",vi.fn(()=>({matches:false,addEventListener:vi.fn(),removeEventListener:vi.fn(),addListener:vi.fn(),removeListener:vi.fn()})));
  URL.createObjectURL=vi.fn(()=> "blob:leaf");URL.revokeObjectURL=vi.fn();
  mocks.post.mockReset();mocks.resize.mockReset();mocks.blob.mockReset();mocks.add.mockReset();
  mocks.blob.mockResolvedValue(new Blob(["data"],{type:"image/jpeg"}));mocks.add.mockReturnValue({id:"1"});
});
afterEach(()=>{cleanup();vi.unstubAllGlobals();});
describe("Leaf scanner component",()=>{
  it("renders idle, captured, checking, analysing and result, with diagnosis summary before actions",async()=>{
    const resized=defer(),pending=defer();mocks.resize.mockReturnValueOnce(resized.promise).mockResolvedValue({toDataURL:()=>"data:image/jpeg;base64,AA"});
    mocks.post.mockReturnValueOnce(pending.promise);
    const {container}=wrapper(<LeafScanner/>);
    expect(screen.getByRole("heading",{name:"Waiting for an image"})).toBeTruthy();
    const file=new File(["leaf"],"leaf.png",{type:"image/png"});fireEvent.change(container.querySelector('input[type="file"]'),{target:{files:[file]}});
    expect(screen.getByRole("heading",{name:"Photo ready"})).toBeTruthy();
    fireEvent.click(screen.getByRole("button",{name:"Analyse leaf"}));
    expect(screen.getByText(t("en","stage_checking"))).toBeTruthy();
    await act(async()=>resized.resolve({}));
    await waitFor(()=>expect(mocks.post).toHaveBeenCalledWith("/predict",expect.any(FormData),expect.objectContaining({signal:expect.any(AbortSignal)})));
    expect(screen.getByText(t("en","stage_analysing"))).toBeTruthy();
    await act(async()=>pending.resolve({data:result}));
    expect(await screen.findByRole("heading",{name:"Early blight"})).toBeTruthy();
    expect(screen.getByRole("button",{name:t("en","report_download")})).toBeTruthy();
    expect(screen.getByText("High · 91%")).toBeTruthy();
    const action=screen.getByRole("heading",{name:t("en","do_today")});
    expect(screen.getByRole("heading",{name:"Early blight"}).compareDocumentPosition(action)&Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    fireEvent.click(screen.getAllByRole("button",{name:"Retake / reset"})[0]);
    expect(screen.getByRole("heading",{name:"Waiting for an image"})).toBeTruthy();
  });
  it("withholds history and PDF when a selected crop is not confirmed by the backend",async()=>{
    mocks.resize.mockResolvedValue({toDataURL:()=>"data:image/jpeg;base64,AA"});
    mocks.post.mockResolvedValueOnce({data:result});
    const {container}=wrapper(<LeafScanner/>);
    fireEvent.change(screen.getByRole("combobox"),{target:{value:"Tomato"}});
    fireEvent.change(container.querySelector('input[type="file"]'),{target:{files:[new File(["leaf"],"leaf.jpg",{type:"image/jpeg"})]}});
    fireEvent.click(screen.getByRole("button",{name:"Analyse leaf"}));
    expect(await screen.findByText(t("en","crop_constraint_unconfirmed"))).toBeTruthy();
    expect(mocks.post.mock.calls[0][1].get("crop")).toBe("Tomato");
    expect(mocks.add).not.toHaveBeenCalled();
    expect(screen.queryByRole("button",{name:t("en","report_download")})).toBeNull();
  });
  it("reports a 503 and retries without losing the selected photo",async()=>{
    mocks.resize.mockResolvedValue({toDataURL:()=>"data:image/jpeg;base64,AA"});
    mocks.post.mockRejectedValueOnce({response:{status:503,data:{error:"Service unavailable"}}}).mockResolvedValueOnce({data:result});
    const {container}=wrapper(<LeafScanner/>);
    fireEvent.change(container.querySelector('input[type="file"]'),{target:{files:[new File(["leaf"],"leaf.jpg",{type:"image/jpeg"})]}});
    fireEvent.click(screen.getByRole("button",{name:"Analyse leaf"}));
    expect(await screen.findByText(t("en","predict_503"))).toBeTruthy();
    expect(screen.getByRole("button",{name:"Retake / reset"})).toBeTruthy();
    fireEvent.click(screen.getByRole("button",{name:"Analyse leaf"}));
    expect(await screen.findByRole("heading",{name:"Early blight"})).toBeTruthy();
  });
  it("cancel analysis retains the selected photo and ignores stale response",async()=>{
    const req=defer();mocks.resize.mockResolvedValue({});mocks.post.mockReturnValueOnce(req.promise);
    const {container}=wrapper(<LeafScanner/>);
    fireEvent.change(container.querySelector('input[type="file"]'),{target:{files:[new File(["leaf"],"leaf.jpg",{type:"image/jpeg"})]}});
    fireEvent.click(screen.getByRole("button",{name:"Analyse leaf"}));await waitFor(()=>expect(mocks.post).toHaveBeenCalled());
    fireEvent.click(screen.getByRole("button",{name:t("en","scan_cancel")}));
    await act(async()=>req.resolve({data:result}));
    expect(screen.queryByRole("heading",{name:"Early blight"})).toBeNull();
    expect(screen.getByRole("heading",{name:"Photo ready"})).toBeTruthy();
    expect(screen.getByRole("button",{name:"Analyse leaf"})).toBeTruthy();
  });
  it("ignores malformed advisory summary and keeps valid advice",async()=>{
    context.historyUser="fixture";
    try {
      mocks.resize.mockResolvedValue({toDataURL:()=>"data:image/jpeg;base64,AA"});
      mocks.post.mockResolvedValueOnce({data:result}).mockResolvedValueOnce({data:{success:true,provider:"nvidia_ai",structured_report:{summary:{bad:"not text"},immediate_actions:"Single action",symptoms:[null,{}],treatment:{bad:"not text"}}}});
      const {container}=wrapper(<LeafScanner/>);
      fireEvent.change(container.querySelector('input[type="file"]'),{target:{files:[new File(["leaf"],"leaf.jpg",{type:"image/jpeg"})]}});
      fireEvent.click(screen.getByRole("button",{name:"Analyse leaf"}));
      expect(await screen.findByText("Single action")).toBeTruthy();
      expect(screen.getByTestId("scan-advisory")).toBeTruthy();
      expect(container.textContent).not.toContain("[object Object]");
      expect(screen.getByRole("meter")).toBeTruthy();
    } finally { context.historyUser=null; }
  });
  it("retake cancels pending work and ignores a late result",async()=>{
    const req=defer();mocks.resize.mockResolvedValue({});mocks.post.mockReturnValueOnce(req.promise);
    const {container}=wrapper(<LeafScanner/>);
    fireEvent.change(container.querySelector('input[type="file"]'),{target:{files:[new File(["leaf"],"leaf.jpg",{type:"image/jpeg"})]}});
    fireEvent.click(screen.getByRole("button",{name:"Analyse leaf"}));await waitFor(()=>expect(mocks.post).toHaveBeenCalled());
    fireEvent.click(screen.getByRole("button",{name:"Retake / reset"}));
    await act(async()=>req.resolve({data:result}));
    expect(screen.queryByRole("heading",{name:"Early blight"})).toBeNull();
    expect(screen.getByRole("heading",{name:"Waiting for an image"})).toBeTruthy();
  });
});
describe("App shell theme and language",()=>{
  it("toggles light/dark and persists on remount",()=>{
    const {unmount}=wrapper(<AppShell><div>Test</div></AppShell>);
    expect(document.documentElement.dataset.theme).toBe("light");
    fireEvent.click(screen.getByRole("button",{name:t("en","theme_to_dark")}));
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(localStorage.getItem("leafguard-theme")).toBe("dark");unmount();
    wrapper(<AppShell><div>Test</div></AppShell>);
    expect(document.documentElement.dataset.theme).toBe("dark");
    fireEvent.click(screen.getByRole("button",{name:t("en","theme_to_light")}));
    expect(document.documentElement.dataset.theme).toBe("light");
  });
  it("English and Tamil have identical interface keys",()=>expect(translationKeys("en")).toEqual(translationKeys("ta")));
});

describe("Lazy camera component",()=>{
  it("shows a translated permission-denied state and offers upload fallback",async()=>{
    const {default:LiveCamera}=await import("../src/lg/pages/LiveCamera.jsx");
    const show=HTMLDialogElement.prototype.showModal,close=HTMLDialogElement.prototype.close;
    HTMLDialogElement.prototype.showModal=function(){this.open=true};
    HTMLDialogElement.prototype.close=function(){this.open=false};
    const original=Object.getOwnPropertyDescriptor(navigator,"mediaDevices");
    Object.defineProperty(navigator,"mediaDevices",{configurable:true,value:{getUserMedia:vi.fn().mockRejectedValue({name:"NotAllowedError"})}});
    const upload=vi.fn();
    try{
      wrapper(<LiveCamera lang="en" onClose={vi.fn()} onCapture={vi.fn()} onUpload={upload}/>);
      expect(await screen.findByRole("alert")).toHaveProperty("textContent",t("en","camera_denied"));
      fireEvent.click(screen.getByRole("button",{name:t("en","camera_fallback")}));
      expect(upload).toHaveBeenCalledOnce();
    }finally{
      cleanup();HTMLDialogElement.prototype.showModal=show;HTMLDialogElement.prototype.close=close;
      if(original)Object.defineProperty(navigator,"mediaDevices",original);else delete navigator.mediaDevices;
    }
  });
});

describe("Disease guide component",()=>{
  it("renders registry-defined classes, including unknown local entries, and filters results",async()=>{
    mocks.registry={version:"fixture",count:2,classes:[{id:"Tomato___Early_blight",plant:"Tomato",condition:"Early blight",healthy:false},{id:"NewCrop___healthy",plant:"NewCrop",condition:"Healthy",healthy:true}]};
    const {default:DiseaseGuide}=await import("../src/lg/pages/DiseaseGuide.jsx");
    wrapper(<DiseaseGuide/>);
    expect(screen.getByText("Showing 2 of 2")).toBeTruthy();
    expect(screen.getByText(t("en","guide_no_info"))).toBeTruthy();
    fireEvent.change(screen.getByRole("textbox",{name:t("en","enc_search")}),{target:{value:"tomato"}});
    expect(screen.getByText("Showing 1 of 2")).toBeTruthy();
    expect(screen.queryByText(t("en","guide_no_info"))).toBeNull();
  });
  it("uses bundled fallback when registry is not available",async()=>{
    const {default:DiseaseGuide}=await import("../src/lg/pages/DiseaseGuide.jsx");
    wrapper(<DiseaseGuide/>);
    expect(screen.getByText(t("en","source_bundled"))).toBeTruthy();
    expect(screen.getAllByRole("heading",{name:"Early blight",exact:true}).length).toBeGreaterThan(0);
  });
});

describe("Account access", () => {
  it("keeps registration rules and masks the password when switching modes", async () => {
    const {default: Login} = await import("../src/lg/pages/Login");
    wrapper(<Login />);
    const password = screen.getByLabelText(t("en","password"));
    fireEvent.click(screen.getByLabelText(t("en","show_password")));
    expect(password.type).toBe("text");
    fireEvent.click(screen.getByText(t("en","create_account")));
    expect(password.type).toBe("password");
    expect(password.autocomplete).toBe("new-password");
    expect(password.minLength).toBe(8);
    expect(screen.getByText(t("en","password_hint"))).toBeTruthy();
    expect(screen.getByLabelText(t("en","location")).required).toBe(false);
  });
});

describe("Voice controls",()=>{
  it("starts recording only after a mic click and returns editable Tamil transcript",async()=>{
    const {VoicePanel}=await import("../src/lg/voice/VoicePanel.jsx");
    const heard=vi.fn();let instance;
    class FakeSpeech { constructor(){instance=this;} start(){this.onstart?.();} stop(){this.onend?.();} abort(){this.onend?.();} }
    vi.stubGlobal("SpeechRecognition",FakeSpeech);
    render(<VoicePanel lang="en" onTranscript={heard} disabled={false}/>);
    expect(instance).toBeUndefined();
    fireEvent.click(screen.getByRole("button",{name:"தமிழ்"}));
    fireEvent.click(screen.getByRole("button",{name:t("en","voice_start_mic")}));
    expect(instance.lang).toBe("ta-IN");
    act(()=>instance.onresult({results:[Object.assign([{transcript:"தக்காளி இலை"}],{isFinal:true})]}));
    expect(heard).toHaveBeenCalledWith("தக்காளி இலை");
    expect(screen.getByText(t("en","voice_transcript_ready"))).toBeTruthy();
  });
  it("requires explicit model download consent before file transcription",async()=>{
    const {VoicePanel}=await import("../src/lg/voice/VoicePanel.jsx");
    render(<VoicePanel lang="en" onTranscript={vi.fn()}/>);
    expect(screen.queryByLabelText("Choose audio file")).toBeNull();
    fireEvent.click(screen.getByRole("button",{name:"Attach audio"}));
    const input=screen.getByLabelText("Choose audio file");
    fireEvent.change(input,{target:{files:[new File(["wav"],"clip.wav",{type:"audio/wav"})]}});
    const transcribe=screen.getByRole("button",{name:"Transcribe audio"});
    expect(transcribe.disabled).toBe(true);
    fireEvent.click(screen.getByRole("checkbox"));
    expect(transcribe.disabled).toBe(false);
    fireEvent.click(screen.getByRole("button",{name:"தமிழ்"}));
    expect(transcribe.disabled).toBe(true);
    fireEvent.click(screen.getByRole("checkbox"));
    expect(transcribe.disabled).toBe(false);
    fireEvent.change(screen.getByLabelText("Tamil transcription quality"),{target:{value:"enhanced"}});
    expect(transcribe.disabled).toBe(true);
    expect(screen.getByText(/enhanced Tamil speech model/)).toBeTruthy();
    fireEvent.click(screen.getByRole("checkbox"));
    expect(transcribe.disabled).toBe(false);
    fireEvent.click(screen.getByRole("button",{name:"Close attachment"}));
    expect(screen.queryByRole("button",{name:"Transcribe audio"})).toBeNull();
  });
});
