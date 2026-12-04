// workshop-skin.mjs
// Presentation only. Pass the current engine snapshot and one dispatcher.
// round = {id, mode, noun, gloss?, classLabel, options:[{id,text,disabled?}],
//   slots?:[null|{id,text}], selectedId?, integrity:"one-accepted", canCheck,
//   verdict? : {kind:"correct"|"incorrect"|"outside", expected?, reason?},
//   hint?, review?, draft?}. Engine owns all those values.
// active = {done,total}; results = {correct,answered,draft?, rows:[{id,label,correct,answered}]}
// Events carry roundId so the engine can reject stale events and duplicate commits.
export function canRenderRound(r){
  if(!r || !r.id || !["pick","build"].includes(r.mode) ||
     r.integrity!=="one-accepted" || !Array.isArray(r.options) || r.options.length<2) return false;
  const texts=r.options.map(o=>typeof o?.text==="string"?o.text.normalize("NFC").trim().toLowerCase():"");
  return r.options.every(o=>typeof o?.id==="string" && o.id.length>0) &&
    new Set(r.options.map(o=>o.id)).size===r.options.length &&
    texts.every(Boolean) && (r.mode!=="pick" || new Set(texts).size===texts.length) &&
    (r.mode==="pick" || (Array.isArray(r.slots) && r.slots.length>0));
}
export function workshopSkin(React){
  const {createElement:h}=React;
  const button=(label,onClick,props={})=>h("button",{type:"button",onClick,...props},label);
  const badge=(draft)=>draft?h("span",{className:"ws-draft"},"Draft · not speaker-checked"):null;
  function Drill({round:r,active,dispatch,firstLesson=false}) {
    const ev=(type,extra={})=>dispatch({type,roundId:r?.id,...extra});
    if(!canRenderRound(r))return h("section",{className:"ws-screen"},
      h("h1",null,"Round unavailable"),h("p",null,"This round could not be checked."),
      button("Back to practice",()=>ev("leave")));
    const verdict=r.verdict;
    const visibleCount=Number.isInteger(active?.done) && Number.isInteger(active?.total) &&
      active.total>0 && active.done>=0 && active.done<=active.total;
    return h("section",{className:"ws-screen","aria-labelledby":"ws-drill-title"},
      h("header",{className:"ws-meta"},
        h("span",null,r.review?"Spaced review":r.mode==="pick"?"Pick mode":"Build mode"),
        firstLesson?h("span",null,"Step 3 of 3"):
          visibleCount?h("span",null,active.done+" of "+active.total+" complete"):null),
      h("div",{className:"ws-wordblock"},
        h("h1",{id:"ws-drill-title",className:"ws-word",lang:"zu"},r.noun),
        r.gloss?h("p",null,r.gloss):null,badge(r.draft)),
      h("section",{className:"ws-work", "aria-label":"Answer workspace"},
        h("div",{className:"ws-workhead"},
          h("h2",null,r.mode==="pick"?"Choose the subject prefix":"Build the subject prefix"),
          r.hint?h("details",{className:"ws-hint",key:r.id},h("summary",null,"Hint"),h("p",null,r.hint)):null),
        r.mode==="build"?h("ol",{className:"ws-bench","aria-label":"Answer slots"},
          ...r.slots.map((slot,i)=>h("li",{key:i},slot?
            button(slot.text,()=>ev("remove",{index:i}),{disabled:!!verdict,
              "aria-label":"Remove "+slot.text+" from slot "+(i+1)}):
            h("span",{"aria-label":"Empty slot "+(i+1)}," ")))):null,
        h("div",{className:"ws-choices "+(r.mode==="build"?"ws-tiles":"ws-options"),role:"group",
          "aria-label":r.mode==="build"?"Available tiles":"Answer choices"},
          ...r.options.map(o=>button(o.text,()=>ev(r.mode==="build"?"tile":"pick",{id:o.id}),
            {key:o.id,lang:"zu",disabled:!!verdict||!!o.disabled,
             "aria-pressed":r.mode==="pick"?r.selectedId===o.id:undefined}))),
        h("div",{role:"status","aria-atomic":true},
          verdict?h("div",{className:"ws-verdict",key:r.id+verdict.kind,"data-kind":verdict.kind},
            h("strong",null,{correct:"Correct",incorrect:"Not quite",outside:"Outside coverage"}[verdict.kind]||"Not graded"),
            verdict.expected?h("p",null,"Expected: ",h("span",{lang:"zu"},verdict.expected)):null,
            r.classLabel?h("p",null,r.classLabel):null,
            verdict.reason?h("p",null,verdict.reason):null):null),
        verdict?button("Continue",()=>ev("next"),{className:"ws-primary"}):
          button("Check answer",()=>ev("check"),{className:"ws-primary",disabled:!r.canCheck})),
      button("Exit round",()=>ev("leave"),{className:"ws-link"}));
  }
  function ClassIndex({classes,onChoose}){
    // A filter, not a mastery map. Use the actual catalog and supported modes.
    return h("section",{className:"ws-screen"},h("h1",null,"Practise by class"),
      h("ul",{className:"ws-index"},...classes.map(c=>h("li",{key:c.id},
        h("span",null,c.label),c.modes?.length?
          h("div",{className:"ws-index-actions"},...c.modes.map(m=>
            button(m==="pick"?"Pick":"Build",()=>onChoose(c.id,m),{key:m,"aria-label":m+" "+c.label}))):
          h("small",null,"Not available")))));
  }
  function Results({results,onDone}){
    return h("section",{className:"ws-screen"},
      h("header",{className:"ws-wordblock"},h("h1",{className:"ws-word"},"Round results"),badge(results.draft)),
      h("p",{className:"ws-score"},results.answered?results.correct+" / "+results.answered:"No graded answers"),
      results.answered?h("p",null,"Correct out of graded answers."):null,
      results.rows.length?h("table",{className:"ws-results"},
        h("caption",null,"This session by class"),
        h("thead",null,h("tr",null,h("th",{scope:"col"},"Class"),h("th",{scope:"col"},"Correct / graded"))),
        h("tbody",null,...results.rows.map(row=>h("tr",{key:row.id},
          h("th",{scope:"row"},row.label),h("td",null,row.correct+" / "+row.answered))))):null,
      button("Back to practice",onDone,{className:"ws-primary"}));
  }
  return {Drill,ClassIndex,Results};
}
