// core.test.mjs
import { LANG,RULE,TILES,grade,practice,initialPractice,community,initialCommunity,AVAIL } from "./core.mjs";
let n=0;
function ok(x,label) { if(!x) throw Error(label); console.log("PASS "+label); n++; }
const ids=TILES.map(x=>x.id);
const pairs=ids.flatMap(a=>ids.filter(b=>b!==a).map(b=>[a,b]));
ok(LANG.length===12 && new Set(LANG.map(x=>x.id)).size===12 &&
   LANG.filter(x=>x.playable).map(x=>x.id).join(",")==="zu","12 unique languages, only isiZulu playable");
ok(pairs.length===12 && JSON.stringify(pairs.filter(grade))==='[["t2","t3"]]',"12 ordered pairs, exactly one accepted");
ok(RULE.nounClass===11 && RULE.subject==="lu" && !grade(["t3","t2"]) &&
   !grade(["t2","t2"]) && !grade(["__proto__","t3"]) && !grade(["t2"]),"invalid, reverse and incomplete inputs rejected");
let p=initialPractice();
p=practice(p,{type:"tile",id:"t2"});
ok(practice(p,{type:"check"})===p && practice(p,{type:"tile",id:"t2"})===p,"partial check and double tap ignored");
p=practice(practice(p,{type:"tile",id:"t3"}),{type:"check"});
ok(p.checked && p.correct && practice(p,{type:"check"})===p &&
  practice(p,{type:"remove",id:"t2"})===p,"correct result locks until reset");
const base=initialCommunity();
const joined=community(base,{type:"join"});
ok(joined.phase==="pending" && community(base,{type:"review",value:"approved"})===base &&
   community(joined,{type:"review",value:"approved"}).phase==="approved","approval follows pending request");
const created=community(base,{type:"create"});
const withInvite=community(created,{type:"issue"});
ok(community(base,{type:"issue"})===base && withInvite.invite==="created" &&
   community(withInvite,{type:"revoke"}).invite==="revoked","invite issue/revocation confined to owner preview");
ok(community(created,{type:"setGoal"}).goal.done===0,"sample goal starts at zero; no fabricated contributions");
for(const value of AVAIL.filter(x=>x!=="ready")) {
  const unavailable=community(base,{type:"mode",value});
  ok(community(unavailable,{type:"create"})===unavailable &&
    community(unavailable,{type:"join"})===unavailable,value+" blocks create and join");
}
ok(community(joined,{type:"scope",value:"Global"}).scope==="Global" &&
   community(joined,{type:"scope",value:"Global"}).tab==="discover","scope change returns to discovery");
console.log(n+" checks passed");
