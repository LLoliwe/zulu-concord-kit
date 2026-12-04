// Standards' crawl (Chrome DevTools protocol, no dependencies). Usage: node scripts/crawl-404-check.mjs URL SCREENSHOT.png ; exits 1 on any bad request or exception.
import { spawn } from "node:child_process";
const url = process.argv[2], shot = process.argv[3];
const ch = spawn("google-chrome", ["--headless=new","--no-sandbox","--disable-gpu","--use-gl=swiftshader","--window-size=390,844","--remote-debugging-port=9333","about:blank"],{stdio:"ignore"});
await new Promise(r=>setTimeout(r,2500));
const tabs = await (await fetch("http://127.0.0.1:9333/json")).json();
const ws = new WebSocket(tabs.find(t=>t.type==="page").webSocketDebuggerUrl);
await new Promise(r=>ws.onopen=r);
let id=0; const pend=new Map(); const reqs=new Map(); const bad=[]; const seen=new Set();
ws.onmessage=(m)=>{const d=JSON.parse(m.data); if(d.id&&pend.has(d.id)){pend.get(d.id)(d.result);pend.delete(d.id);return;}
 if(d.method==="Network.requestWillBeSent") reqs.set(d.params.requestId,d.params.request.url);
 if(d.method==="Network.responseReceived"){const u=d.params.response.url;seen.add(u); if(d.params.response.status>=400) bad.push(d.params.response.status+" "+u);}
 if(d.method==="Network.loadingFailed"){bad.push("FAILED "+(reqs.get(d.params.requestId)||"?")+" "+d.params.errorText);}
 if(d.method==="Runtime.exceptionThrown") bad.push("EXC "+JSON.stringify(d.params.exceptionDetails.text+" "+(d.params.exceptionDetails.exception?.description||"")).slice(0,200));
};
const send=(method,params={})=>new Promise(r=>{const i=++id;pend.set(i,r);ws.send(JSON.stringify({id:i,method,params}));});
await send("Network.enable");await send("Runtime.enable");await send("Page.enable");
await send("Emulation.setDeviceMetricsOverride",{width:390,height:844,deviceScaleFactor:1,mobile:true});
await send("Page.navigate",{url});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
await sleep(3500);
const ev=async(e)=>(await send("Runtime.evaluate",{expression:e,returnByValue:true})).result?.value;
const tabsList=["TODAY","FRIENDS","PRACTICE","VERSUS","ME"];
for(const t of tabsList){ await ev(`(()=>{const b=[...document.querySelectorAll('button,a,[role=tab]')].find(x=>x.textContent.trim().toUpperCase()==='${t}');if(b)b.click();return !!b})()`); await sleep(1500);
  if(t==="ME"){const s=await send("Page.captureScreenshot",{format:"png"});await (await import("node:fs/promises")).writeFile(shot,Buffer.from(s.data,"base64"));}
}
const imgs=await ev(`[...document.images].map(i=>i.currentSrc.split('/').slice(-2).join('/')+':'+i.naturalWidth).join(' ')`);
console.log("IMGS",imgs);
console.log("SEEN images:",[...seen].filter(u=>/\.(jpg|png|webp)/.test(u)).map(u=>u.split('/').slice(-2).join('/')).join(' '));
console.log("BAD",bad.length);bad.forEach(b=>console.log(b));
ch.kill();process.exit(bad.length?1:0);
