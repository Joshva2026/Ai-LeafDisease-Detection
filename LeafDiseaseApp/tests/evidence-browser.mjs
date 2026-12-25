// Local-only built-app smoke via Chromium DevTools, no additional browser package.
// Start synthetic Flask API at 127.0.0.1:10051 and static dist at 127.0.0.1:5188.
// Start headless Chromium isolated profile with --remote-debugging-port=9231.
// All non-local browser requests are blocked, and only LeafGuard registry/chat
// requests are relayed to the local backend via an explicit allowlist.
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
if (process.env.LEAFGUARD_BROWSER_QA !== '1') throw new Error('Explicit isolated synthetic QA setup required (LEAFGUARD_BROWSER_QA=1)');
const WEB='http://127.0.0.1:5188', API='http://127.0.0.1:10051';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn,seconds=20){const stop=Date.now()+seconds*1000;while(Date.now()<stop){const v=await fn();if(v)return v;await sleep(150);}throw Error('timeout waiting for browser state');}
const creds={username:'qa_'+randomBytes(5).toString('hex'),password:'Qa2!'+randomBytes(18).toString('hex')};
async function post(path,payload){let res=await fetch(API+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});assert.equal(res.status,200);return res.json();}
await post('/api/auth/register',creds);
const session=await post('/api/auth/login',creds);assert(session.token);
const pages=await (await fetch('http://127.0.0.1:9231/json/list')).json();
const page=pages.find(p=>p.type==='page');assert(page);
const ws=new WebSocket(page.webSocketDebuggerUrl);await new Promise((resolve,reject)=>{ws.onopen=resolve;ws.onerror=reject;});
let seq=0;const pending=new Map();
function cdp(method,params={}){return new Promise((resolve,reject)=>{const id=++seq;pending.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}));});}
const external=[];let actualChat=0;let errorCount=0;
ws.onmessage=async event=>{const m=JSON.parse(event.data);if(m.id){const p=pending.get(m.id);if(p){pending.delete(m.id);m.error?p.reject(Error(m.error.message)):p.resolve(m.result);}return;}
 if(m.method==='Runtime.exceptionThrown'){errorCount++;return;}
 if(m.method!=='Fetch.requestPaused')return;
 const p=m.params, request=p.request;try{const u=new URL(request.url);if(u.origin===WEB || ['data:','blob:','about:'].includes(u.protocol)){await cdp('Fetch.continueRequest',{requestId:p.requestId});return;}
  if(u.hostname==='ai-leafdisease-detection.onrender.com'&&['/api/v1/classes','/api/chat'].includes(u.pathname)){
   const headers=[{name:'Access-Control-Allow-Origin',value:WEB},{name:'Access-Control-Allow-Methods',value:'GET,POST,OPTIONS'},{name:'Access-Control-Allow-Headers',value:'authorization,content-type'},{name:'Content-Type',value:'application/json'}];
   if(request.method==='OPTIONS'){await cdp('Fetch.fulfillRequest',{requestId:p.requestId,responseCode:204,responseHeaders:headers});return;}
   const auth=request.headers.Authorization||request.headers.authorization;
   let local=await fetch(API+u.pathname,{method:request.method,headers:{'Content-Type':'application/json',...(auth?{Authorization:auth}:{})},body:request.method==='POST'?request.postData:undefined});
   const body=await local.text();if(u.pathname==='/api/chat'&&local.status===200)actualChat++;
   await cdp('Fetch.fulfillRequest',{requestId:p.requestId,responseCode:local.status,responseHeaders:headers,body:Buffer.from(body).toString('base64')});return;
  }
  external.push(u.hostname);await cdp('Fetch.failRequest',{requestId:p.requestId,errorReason:'BlockedByClient'});
 }catch{await cdp('Fetch.failRequest',{requestId:p.requestId,errorReason:'Failed'}).catch(()=>{});}};
async function evalJs(expression){const result=await cdp('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(result.exceptionDetails)throw Error('page expression failed');return result.result.value;}
await cdp('Runtime.enable');await cdp('Page.enable');await cdp('Fetch.enable',{patterns:[{urlPattern:'*'}]});
const results=[];
try{
 for(const [width,height,lang,auth] of [[360,780,'ta',true],[1280,800,'en',true],[360,780,'ta',false]]){
  await cdp('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<500});
  await cdp('Page.navigate',{url:WEB+'/#/chat'});await until(()=>evalJs('document.readyState==="complete"&&location.origin==="'+WEB+'"'));
  await evalJs(`localStorage.setItem('lg_lang',${JSON.stringify(lang)});${auth?`localStorage.setItem('leafguard_session',${JSON.stringify(JSON.stringify(session))})`:"localStorage.removeItem('leafguard_session')"};true`);
  await cdp('Page.reload',{ignoreCache:true});await until(()=>evalJs('!!document.querySelector(".lg-chip-btn")&&!document.querySelector(".lg-intro")'));
  await evalJs('document.querySelector(".lg-pill-row .lg-chip-btn").click();true');
  await until(()=>evalJs('!!document.querySelector(".lg-evidence")'));
  const info=await evalJs('({width:window.innerWidth,scrollWidth:document.documentElement.scrollWidth,links:document.querySelectorAll(".lg-evidence a").length,body:document.querySelector(".lg-chat").innerText})');
  assert(info.scrollWidth<=info.width+1,`horizontal overflow ${width}: ${info.scrollWidth}`);
  if(auth){assert.equal(info.links,2);assert.match(info.body,lang==='ta'?/இலை/:/leaf/i);}else assert.equal(info.links,0);
  results.push({width,height,lang,authenticated:auth,scrollWidth:info.scrollWidth,sourceLinks:info.links});
 }
 assert.equal(actualChat,2);assert.equal(errorCount,0);
 console.log(JSON.stringify({cases:results,localAuthenticatedChatCalls:actualChat,blockedExternalHosts:[...new Set(external)],pageExceptions:errorCount}));
}finally{ws.close();}
