// privacy.mjs
const KEYS=["marketing","training","partners"];
const blank=()=>({marketing:false,training:false,partners:false});
export const initialPrivacy=()=>({stage:"age",prefs:blank()});
export function privacy(s,a){
  if(a.type==="reset" || (a.type==="delete" && s.stage==="ready"))return initialPrivacy();
  if(a.type==="age" && ["age","blocked"].includes(s.stage)){
    if(a.value==="adult")return {...s,stage:"notice"};
    if(a.value==="under18")return {...s,stage:"blocked"};
  }
  if(a.type==="continue" && s.stage==="notice")return {...s,stage:"ready"};
  if(["notice","ready"].includes(s.stage) && a.type==="pref" && KEYS.includes(a.key) && typeof a.value==="boolean")
    return {...s,prefs:{...s.prefs,[a.key]:a.value}};
  if(s.stage==="ready" && a.type==="withdraw")return {...s,prefs:blank()};
  return s;
}
export function makePrivacy(React){
  const {createElement:h,useReducer,useState,useEffect,useRef}=React;
  function Panel({state,send,children,surface}){
    const [panel,setPanel]=useState("");
    const [reason,setReason]=useState("");
    const [result,setResult]=useState("");
    // Integration fix (engineering): close the open panel and reason when the stage changes; keep the result only for a delete from the ready stage.
    const prevStage=useRef(state.stage);
    useEffect(()=>{
      const from=prevStage.current; prevStage.current=state.stage;
      if(from===state.stage) return;
      setPanel("");setReason("");
      if(from!=="ready") setResult("");
    },[state.stage]);
    const selectPanel=x=>{setPanel(x);setReason("");setResult("");};
    const b=(name,f)=>h("button",{type:"button",onClick:f},name);
    const p=(s)=>h("p",null,s);
    const heading=(s)=>h("h1",{tabIndex:-1,"data-page-title":true},s);
    const launchNotice=()=>h("div",null,
      p("Planned signup: name for your account, and phone to verify it and recover access. Other fields are optional. This preview asks for neither."),
      p("Planned access: authorised support staff and service providers required to run the account. Account phone numbers are not for display to members. Any listing fields intended to be public must be shown before publishing."),
      p("Change or withdraw optional permissions in Privacy settings. Core access does not require any optional opt-in."),
      h("dl",null,
        h("dt",null,"Responsible party and contact"),h("dd",null,"Pending owner confirmation"),
        h("dt",null,"Hosting, vendors and countries (including AI vendors)"),h("dd",null,"Pending verified data and vendor map"),
        h("dt",null,"Retention by data type"),h("dd",null,"Pending owner decision"),
        h("dt",null,"Information Officer and contact"),h("dd",null,"Pending owner confirmation")),
      p("Demo only. No account, moderation request or data transfer takes place here."));
    const prefs=()=>h("fieldset",null,h("legend",null,"Optional permissions · preview only"),
      ...[["marketing","Send me marketing"],["training","Use my posts or voice to train a model"],
        ["partners","Share my information with named partners for optional purposes"]].map(([key,label])=>
        h("label",{key},h("input",{type:"checkbox",checked:state.prefs[key],
          onChange:e=>send({type:"pref",key,value:e.currentTarget.checked})})," "+label)));
    const ready=state.stage==="ready";
    const context=surface==="community"?"Community":"Business";
    let body;
    if(state.stage==="age")body=h("section",{className:"page"},
      heading(context+" is for adults"),p("You must be 18 or older. No date of birth or ID is collected in this preview."),
      h("div",{className:"actions"},b("I am 18 or older",()=>send({type:"age",value:"adult"})),
        b("I am under 18",()=>send({type:"age",value:"under18"}))));
    if(state.stage==="blocked")body=h("section",{className:"page"},heading("Not available to under-18s"),
      p("No sample account was started. You can still read the notice or see how reporting works."),
      b("Back to age check",()=>send({type:"reset"})));
    if(state.stage==="notice")body=h("section",{className:"page"},heading("How your information would be used"),
      launchNotice(),prefs(),b("Continue to the preview",()=>send({type:"continue"})));
    if(ready)body=children;
    return h(React.Fragment,null,body,
      h("section",{className:"page","aria-label":"Privacy and safety"},
        h("nav",{className:"switch","aria-label":"Privacy and safety controls"},
          b("Privacy notice",()=>selectPanel("notice")),
          ready?b("Privacy settings",()=>selectPanel("settings")):null,
          b("Report abuse or request removal",()=>selectPanel("report"))),
        panel?h("section",{className:"panel","aria-label":"Selected privacy or safety option"},
          b("Close",()=>selectPanel("")),
          panel==="notice"?launchNotice():null,
          panel==="settings" && ready?h(React.Fragment,null,prefs(),
            b("Withdraw all optional permissions",()=>{
              send({type:"withdraw"});setResult("All optional permissions are off in this preview.");
            }),
            b("Request access to my data",()=>setResult("Access request preview only. Nothing was sent.")),
            b("Request a correction",()=>setResult("Correction request preview only. Nothing was sent.")),
            b("Delete my account",()=>selectPanel("delete"))):null,
          panel==="delete" && ready?h(React.Fragment,null,
            p("This clears the sample account and resets the gated screens. No live account exists."),
            b("Confirm preview reset",()=>{
              send({type:"delete"});selectPanel("");setResult("Sample account and optional permissions reset.");
            })):null,
          panel==="report"?h(React.Fragment,null,
            p(context+" · No message, user details or attachments are collected in this preview."),
            h("label",{htmlFor:"report-reason"},"Choose a sample reason"),
            h("select",{id:"report-reason",value:reason,onChange:e=>{setReason(e.currentTarget.value);setResult("");}},
              h("option",{value:""},"Choose a reason"),
              h("option",{value:"abuse"},"Abuse or harassment"),
              h("option",{value:"privacy"},"Personal information exposed"),
              h("option",{value:"removal"},"Request content removal")),
            h("button",{type:"button",disabled:!reason,
              onClick:()=>setResult("Report preview only. Nothing went to a moderator.")},"Preview report")):null
        ):null,
        h("p",{role:"status"},result)));
  }
  return {PrivacyPanel:Panel,usePrivacy:()=>useReducer(privacy,null,initialPrivacy)};
}
