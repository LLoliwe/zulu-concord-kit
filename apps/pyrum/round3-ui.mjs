// round3-ui.mjs
const TABS=[
  ["home","Home","M3 11l9-7 9 7v9H3z M9 20v-6h6v6"],
  ["friends","Friends","M8 12a3 3 0 1 0 0-6 3 3 0 0 0 0 6z M16 12a3 3 0 1 0 0-6 3 3 0 0 0 0 6z M2 20c0-7 12-7 12 0 M15 15c4-1 7 1 7 5"],
  ["versus","Versus","M4 7h15l-4-4 M20 17H5l4 4"],
  ["me","Me","M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M4 21c0-9 16-9 16 0"]
];
const integer=v=>Number.isSafeInteger(v)&&v>=0;
const counts=(a,b)=>integer(a)&&integer(b)&&a<=b;
const localRoute=x=>typeof x==="string" && /^\/(?!\/)[^\\\s]*$/.test(x);
export function makeRound3(React){
  const {createElement:h}=React;
  const b=(text,onClick,props={})=>h("button",{type:"button",onClick,...props},text);
  const stat=(label,value,key=label)=>h("div",{key},h("dt",null,label),h("dd",null,value));
  function Shell({active,routes={},children}){
    return h("div",{className:"r3-shell"},
      h("a",{className:"r3-skip",href:"#r3-main"},"Skip to content"),
      h("main",{id:"r3-main",className:"r3-main",tabIndex:-1},children),
      h("nav",{className:"r3-tabs","aria-label":"Main navigation"},...TABS.map(([id,name,d])=>{
        const href=routes[id];
        const ch=[h("svg",{viewBox:"0 0 24 24",fill:"none",stroke:"currentColor",strokeWidth:1.7,
          "aria-hidden":true,focusable:"false",key:"icon"},h("path",{d,strokeLinejoin:"round",strokeLinecap:"round"})),
          h("span",{key:"label"},name)];
        return localRoute(href)?h("a",{key:id,href,"aria-current":active===id?"page":undefined},...ch):
          h("span",{key:id,className:"r3-tab-off"},...ch,h("small",null,"Planned"));
      })));
  }
  function Home({due,session,onStart,onReview,onResume}){
    const valid=counts(session?.done,session?.total)&&session.total>0&&session.done<session.total&&typeof onResume==="function";
    const reviewing=!valid&&integer(due)&&due>0&&typeof onReview==="function";
    const go=valid?onResume:reviewing?onReview:onStart;
    return h("section",{className:"r3-page r3-home"},
      h("header",{className:"r3-title"},h("h1",{tabIndex:-1},"Practise isiZulu"),
        h("p",null,"Pick a prefix or build it from parts.")),
      h("section",{className:"r3-home-lead","aria-labelledby":"r3-home-next"},
        h("h2",{id:"r3-home-next"},reviewing?"Ready for review":valid?"Continue your round":"Start a practice round"),
        h("p",null,reviewing?due+" "+(due===1?"word":"words")+" due":valid?
          session.done+" of "+session.total+" complete":
          integer(due)&&due===0?"Nothing due for review. You can still practise.":null),
        typeof go==="function"?b(reviewing?"Review due words":valid?"Continue":"Start practice",go,{className:"r3-primary"}):null),
      h("span",{className:"r3-draft"},"Draft · not speaker-checked"));
  }
  function Results({summary={},onContinue}){
    const {correct,graded,skipped,mode,streakDays,xpEarned,level,wordsDue}=summary;
    const activity=[
      integer(streakDays)?stat("Streak",streakDays+" "+(streakDays===1?"day":"days")):null,
      integer(xpEarned)?stat("XP earned this round","+"+xpEarned):null,
      integer(level)?stat("Current level",String(level)):null,
      integer(wordsDue)?stat("Words due",String(wordsDue)):null
    ].filter(Boolean);
    return h("section",{className:"r3-page r3-results"},
      h("header",{className:"r3-title"},h("h1",{tabIndex:-1},"Round results"),
        h("p",{className:"r3-score"},counts(correct,graded)&&graded>0?correct+" / "+graded:"No score available"),
        counts(correct,graded)&&graded>0?h("p",null,"Correct out of graded answers"):null,
        h("span",{className:"r3-draft"},"Draft · not speaker-checked")),
      h("dl",{className:"r3-ledger","aria-label":"This round"},
        ["pick","build","review"].includes(mode)?stat("Mode",{pick:"Pick",build:"Build",review:"Spaced review"}[mode]):null,
        integer(skipped)?stat("Skipped",String(skipped)):null),
      activity.length?h("section",{"aria-labelledby":"r3-activity-heading"},
        h("h2",{id:"r3-activity-heading"},"Your practice activity"),
        h("dl",{className:"r3-ledger"},...activity)):null,
      typeof onContinue==="function"?b("Back to Home",onContinue,{className:"r3-primary"}):null);
  }
  function PracticeMeta({letterMark=true,audio,onListen}){
    // The host owns the audio asset, rights and playback, pinned to this item.
    const playable=audio?.status==="ready" && typeof audio.itemRevision==="string" &&
      !!audio.itemRevision && audio.assetRevision===audio.itemRevision &&
      audio.localPlayable===true && typeof onListen==="function";
    return h("div",{className:"r3-practice-meta"},
      letterMark?h("span",{className:"r3-letter","aria-hidden":true},"Q"):null,
      h("span",{className:"r3-draft"},"Draft · not speaker-checked"),
      playable?b("Listen",()=>onListen(audio.itemRevision),{className:"r3-listen"}):
        h("span",{className:"r3-audio-off"},"Audio unavailable"));
  }
  function RuleReason({item,rule}){
    const pinned=!!item?.id && !!item?.noun && !!item?.revision &&
      rule?.itemId===item.id && rule?.itemRevision===item.revision &&
      !!rule?.ruleRevision && !!rule?.subject && !!rule?.classLabel;
    return pinned ? h("p",{className:"r3-rule"},"For ",h("span",{lang:"zu"},item.noun),
      ", this draft "+rule.classLabel+" rule expects ",h("strong",{lang:"zu"},rule.subject),".") :
      h("p",{className:"r3-rule"},"No rule explanation is available for this item.");
  }
  function WelcomeLower(){
    return h("svg",{viewBox:"0 0 370 195",className:"r3-entrance","aria-hidden":true,focusable:"false"},
      h("path",{fill:"#1d1915",d:"M20 195V20h230v175h-32V49H52v146z"}),
      h("path",{fill:"#9c281e",d:"M52 49l106 21v125H52z"}),
      h("path",{fill:"none",stroke:"#1d1915",strokeWidth:3,d:"M155 195l64-44h151 M203 195l54-29h113 M250 195l43-16h77"}));
  }
  function LanguageIndex({planned}){
    return h("details",{className:"r3-picker"},
      h("summary",null,planned.length+" planned languages"),
      h("ul",null,...planned.map((item,i)=>h("li",{key:item.id},
        h("span",{className:"r3-index-no","aria-hidden":true},String(i+1).padStart(2,"0")),
        h("span",{className:"r3-index-name"},item.name),
        h("span",{className:"r3-index-status"},"Planned")))));
  }
  return {Shell,Home,Results,PracticeMeta,RuleReason,WelcomeLower,LanguageIndex};
}
