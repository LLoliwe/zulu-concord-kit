// app.mjs
import { LANG,RULE,TILES,practice,initialPractice,community,initialCommunity,AVAIL,SCOPES } from "./core.mjs";
import { makeArtwork } from "./motion.mjs";
import { makePrivacy } from "./privacy.mjs";
export function makeApp(React, mountRive) {
  const {createElement:h,useState,useEffect,useReducer,useRef}=React;
  const Art=makeArtwork(React,mountRive);
  const {PrivacyPanel,usePrivacy}=makePrivacy(React);
  const el=(tag,props,...children)=>h(tag,props,...children);
  const button=(label,onClick,props={})=>el("button",{type:"button",onClick,...props},label);
  const page=(...children)=>el("section",{className:"page"},...children);
  const title=(label)=>el("h1",{tabIndex:-1,"data-page-title":true},label);
  const badge=()=>el("p",{className:"badge"},"Draft · not speaker-checked");
  const badgeP=()=>el("p",{className:"badge"},"Planned, not built. Sample preview only.");
  const note=(s)=>el("p",{className:"note"},s);
  const select=(id, label, values, props={})=>el("label",{htmlFor:id},label,
    el("select",{id,...props},...values.map(([value,text])=>el("option",{key:value,value},text))));
  const action=(s,f,props={})=>button(s,f,{className:"primary",...props});
  function Welcome({go}) {
    return page(el("div",{className:"welcome"},
      el("p",{className:"step"},"Step 1 of 3"),
      title(el("span",{lang:"zu"},"Sawubona")),
      el("p",{className:"intro"},"Hello, in isiZulu."),
      badge(),el(Art,{surface:"welcome",state:"arrive"}),
      action("Choose a language",()=>go("picker"))));
  }
  function Picker({go}) {
    const planned=LANG.filter(l=>!l.playable);
    return page(el("p",{className:"step"},"Step 2 of 3"),title("Choose your language"),
      el("p",{className:"intro"},"1 of 12 playable"),
      el("div",{className:"languageHero"},el("strong",{lang:"zu"},"isiZulu"),el("span",null,"Playable")),
      el(Art,{surface:"picker",state:"selected"}),
      el("details",null,el("summary",null,"11 planned languages"),
        el("ul",{className:"index"},...planned.map(l=>el("li",{key:l.id},
          el("span",null,l.name),el("span",{className:"tag"},"Planned"))))),
      el("div",{className:"actions"}, action("Continue in isiZulu",()=>go("practice")),
        button("Back",()=>go("welcome"))));
  }
  function Lesson({go}) {
    const [p,send]=useReducer(practice,null,initialPractice);
    const [hint,setHint]=useState(false);
    const textFor=id=>TILES.find(t=>t.id===id)?.text;
    const move=(type,id)=>send({type,id});
    return page(el("p",{className:"step"},"Step 3 of 3"),title("Build the start"),
      el("p",{className:"word",lang:"zu"},RULE.noun),note(RULE.gloss),badge(),
      el("p",null,"Choose two tiles to build the subject prefix for this word."),
      el("section",{className:"bench","aria-label":"Answer workspace"},
        el("div",{className:"benchTop"},
          button(hint?"Hide hint":"Hint",()=>setHint(!hint),{"aria-expanded":hint,"aria-controls":"hint"})),
        el("p",{id:"hint",hidden:!hint},"This noun uses the draft class 11 rule. Build the subject prefix, not the noun's opening."),
        el("ol",{className:"slots","aria-label":"Answer slots"},...[0,1].map(i=>
          el("li",{key:i},p.ids[i] ? button(textFor(p.ids[i]),()=>move("remove",p.ids[i]),
            {disabled:p.checked,"aria-label":"Remove "+textFor(p.ids[i])+" from slot "+(i+1)}) :
            el("span",{"aria-label":"Empty slot "+(i+1)},"·")))),
        el("div",{className:"rack",role:"group","aria-label":"Tiles"},...TILES.map(t=>
          button(t.text,()=>move("tile",t.id),{key:t.id,lang:"zu",disabled:p.checked||p.ids.length===2||p.ids.includes(t.id)}))),
        el("p",{role:"status",className:"feedback"},p.checked ? (p.correct ?
          "Correct. Class 11 takes "+RULE.subject+"- in this draft rule." : "Not this pair. Try building it again.") : ""),
        el(Art,{surface:"practice",state:p.checked?(p.correct?"correct":"retry"):p.ids.length?"tile":"idle"}),
        p.checked ? button("Reset tiles",()=>{move("reset");setHint(false);}) :
          action("Check answer",()=>move("check"),{disabled:p.ids.length!==2})),
      button("Back to languages",()=>go("picker")));
  }
  function Community() {
    const [c,send]=useReducer(community,null,initialCommunity);
    const change=(type,value)=>send({type,value});
    const ready=c.mode==="ready";
    const msg={
      loading:{discover:"Loading communities…",circle:"Loading circle…",goal:"Loading the group goal…",invites:"Loading invitations…"},
      offline:{discover:"Offline. Discovery is unavailable.",circle:"Offline. No membership changes can be made.",goal:"Offline. No confirmed goal snapshot.",invites:"Offline. Invitations cannot be issued or redeemed."},
      error:{discover:"Could not load this view.",circle:"Could not load membership.",goal:"Could not load the goal.",invites:"Could not load invitations."}
    };
    let panel;
    if(!ready) panel=el("div",{className:"panel","aria-busy":c.mode==="loading"},
      el("p",{role:"status"},msg[c.mode][c.tab]),
      c.mode==="error" ? button("Reset preview to ready",()=>change("mode","ready")) : null);
    else if(c.tab==="discover") panel=el("div",{className:"panel"},
      el("div",{className:"switch",role:"group","aria-label":"Discovery scope"},...SCOPES.map(s=>
        button(s,()=>change("scope",s),{key:s,"aria-pressed":c.scope===s}))),
      el("h2",null,c.scope==="Regional"?"Find a community near you":"Find a community anywhere"),
      note("No live communities are shown in this preview."));
    else if(c.tab==="circle") panel=el("div",{className:"panel"},
      el("h2",null,c.title||"Make room for your people"),
      !c.title ? el("div",null,note("Start a private circle or preview asking to join. From family circles to national groups."),
        el("div",{className:"actions"},action("Create a sample circle",()=>change("create")),
          button("Preview a join request",()=>change("join")))) :
        el("div",null,el("p",{role:"status"},{
          created:"Sample circle created in this preview only.",
          pending:"Sample join request pending. Nothing was sent.",
          approved:"Sample request approved. No live membership changed.",
          declined:"Sample request declined."
        }[c.phase]),
        c.phase==="pending" ? el("div",{className:"actions"},
          button("Simulate approval",()=>change("review","approved")),
          button("Simulate decline",()=>change("review","declined"))) : null));
    else if(c.tab==="goal") panel=el("div",{className:"panel"},el("h2",null,"Group goal"),
      c.goal ? el("div",null,el("label",{htmlFor:"goal-progress"},c.goal.done+" of "+c.goal.total+" sample rounds"),
        el("progress",{id:"goal-progress",max:c.goal.total,value:c.goal.done}),
        note("This is a sample target, not tracked activity.")) :
        el("div",null,note("No group goal yet."),c.phase==="created" ?
          action("Preview a three-round goal",()=>change("setGoal")) : null));
    else panel=el("div",{className:"panel"},el("h2",null,"Invites and approvals"),
      el("p",{role:"status"},{
        none:"No invitations yet.",created:"Sample invitation prepared. No link was issued.",revoked:"Sample invitation revoked."
      }[c.invite]),
      c.phase==="created" && c.invite==="none" ? action("Preview an invite",()=>change("issue")) : null,
      c.invite==="created" ? button("Revoke sample invite",()=>change("revoke")) : null,
      c.phase==="pending" ? button("Review sample request",()=>change("tab","circle")) : null);
    return page(title("Find your people"),badgeP(),note("Local demo only. No accounts, messages or public profiles."),
      el("nav",{className:"switch","aria-label":"Community views"},...[
        ["discover","Discover"],["circle","My circle"],["goal","Group goal"],["invites","Invites"]
      ].map(([id,label])=>button(label,()=>change("tab",id),{key:id,"aria-pressed":c.tab===id}))),
      el(Art,{surface:"community",state:ready ? (c.tab==="discover"?c.scope.toLowerCase():
        c.tab==="invites"?c.invite:c.tab==="goal"?(c.goal?"goal":"empty"):c.phase) : c.mode,
        amount:c.tab==="goal"&&ready&&c.goal ? c.goal.done/c.goal.total : 0}),
      panel,
      select("demo-state","Preview a connection state",AVAIL.map(s=>[s,s==="ready"?"Ready / empty if no sample exists":s]),
        {value:c.mode,onChange:e=>change("mode",e.currentTarget.value)}));
  }
  function Business() {
    const [name,setName]=useState("");
    const [region,setRegion]=useState("");
    const [language,setLanguage]=useState("");
    const [preview,setPreview]=useState(false);
    const edit=(fn)=>e=>{fn(e.currentTarget.value);setPreview(false);};
    return page(title("List your business"),badgeP(),note("Form preview. Choose sample details only. Nothing is saved or sent."),
      el(Art,{surface:"business",state:preview?"preview":"editing"}),
      el("form",{className:"panel",onSubmit:e=>{e.preventDefault();if(name&&region&&language)setPreview(true);}},
        select("business-name","Business name",[["","Choose a sample name"],["Sample bakery","Sample bakery"],["Sample repair shop","Sample repair shop"]],
          {required:true,value:name,onChange:edit(setName)}),
        select("business-region","Region",[["","Choose a sample region"],["Durban","Durban"],["Gqeberha","Gqeberha"]],
          {required:true,value:region,onChange:edit(setRegion)}),
        select("business-language","Service language",[["","Choose a sample language"],["isiZulu","isiZulu"]],
          {required:true,value:language,onChange:edit(setLanguage)}),
        el("button",{type:"submit",className:"primary"},"Preview listing")),
      el("div",{role:"status"},preview ? el("div",{className:"panel"},
        el("h2",null,"Sample listing"),el("p",null,name+" · "+region+" · "+language),
        note("Preview only. Not submitted or published.")) : null));
  }
  const views={welcome:Welcome,picker:Picker,practice:Lesson,community:Community,business:Business};
  return function App(){
    const [view,go]=useState("welcome");
    const [policy,sendPolicy]=usePrivacy();
    const gated=view==="community"||view==="business";
    const screen=el(views[view],{go});
    const content=gated
      ? el(PrivacyPanel,{key:view,state:policy,send:sendPolicy,surface:view},screen)
      : screen;
    const main=useRef(null), first=useRef(true);
    useEffect(()=>{
      if(first.current){first.current=false;return;}
      main.current?.querySelector("[data-page-title]")?.focus();
    },[view,policy.stage]);
    return el("div",{className:"shell"},
      el("header",{className:"masthead"},el("p",null,"Language workshop"),
        el("nav",{className:"switch","aria-label":"Main navigation"},
          button("Learn",()=>go("welcome"),{"aria-current":(["welcome","picker","practice"].includes(view))?"page":undefined}),
          button("Community · Planned",()=>go("community"),{"aria-current":view==="community"?"page":undefined}),
          button("Business · Planned",()=>go("business"),{"aria-current":view==="business"?"page":undefined}))),
      el("main",{ref:main,id:"main"},content));
  };
}
