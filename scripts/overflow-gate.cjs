const puppeteer=require("puppeteer-core");const sl=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{const b=await puppeteer.launch({executablePath:process.env.CHROME||"/usr/bin/google-chrome",args:["--no-sandbox"],headless:"new"});let bad=0;
const scan=()=>{const W=document.documentElement.clientWidth,o=[];document.querySelectorAll("body *").forEach(e=>{const cs=getComputedStyle(e);if(cs.display==="none"||cs.visibility==="hidden")return;const r=e.getBoundingClientRect();if(!r.width||!r.height)return;
 if(r.right>W+1||r.left<-1)o.push("OFF "+e.tagName+"."+e.className+" "+Math.round(r.left)+".."+Math.round(r.right));
 if(e.textContent.trim()&&e.scrollWidth>e.clientWidth+1&&(e.children.length===0||cs.overflowX!=="visible"))o.push("CLIP "+e.tagName+"."+e.className+" "+e.scrollWidth+">"+e.clientWidth+" "+e.textContent.trim().slice(0,30))});return o.slice(0,6)};
for(const W of [195,390]){const H=W==390?844:640;
 for(const [n,q,tab] of [["home_pub","","home"],["practice_pub","","practice"],["me_pub","","me"],["home","?review=1&demo=friends","home"],["friends","?review=1&demo=friends","friends"],["practice","?review=1&demo=friends","practice"],["versus","?review=1&demo=friends","ranks"],["me","?review=1&demo=friends","me"],["me0","?review=1","me"],["pub-home","","home"],["langs","?review=1&demo=languages",null],["langs2","?review=1&demo=languages2",null],["onb","?review=1&demo=onboarding",null]]){
 const p=await b.newPage();await p.setViewport({width:W,height:H});if(n.endsWith("_pub"))await p.evaluateOnNewDocument(()=>{localStorage.setItem("zck-habit-v1",JSON.stringify({onb:1,xp:0}))});await p.goto((process.env.BASE||"http://localhost:8731")+"/iqhoshambazo/index.html"+q,{waitUntil:"networkidle0"});await sl(500);
 if(tab==="LANGS"){await p.evaluate(()=>{const e=document.querySelector("[data-l],.lxopen,#langbtn");const all=[...document.querySelectorAll("button,a")].find(x=>/language|isiZulu/i.test(x.textContent)&&x.id!=="startd");if(all)all.click()})}
 else if(tab)await p.evaluate(t=>{const h=document.querySelector("[data-t="+t+"]");if(h)h.click()},tab);await sl(600);
 const o=await p.evaluate(scan);if(o.length){bad++;console.log(W,n,o.join(" | "))}await p.close()}}
console.log("overflow findings:",bad);await b.close();process.exit(bad?1:0)})()
