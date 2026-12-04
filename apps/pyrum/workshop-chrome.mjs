// workshop-chrome.mjs
export function workshopChrome(React){
  const {createElement:h}=React;
  const copy={
    community:["Find your people","Join or start a circle when Community opens."],
    business:["List your business","Local business listings are not open yet."]
  };
  function PlannedSurface({surface,reviewBuild=false,ReviewDemo}){
    const [title,body]=copy[surface]||["Not available","This section is not open."];
    return h("section",{className:"ws-screen ws-planned"},
      h("h1",{tabIndex:-1,"data-page-title":true},title),
      h("p",{className:"ws-draft"},"Planned"),
      reviewBuild===true && typeof ReviewDemo==="function" ?
        h(ReviewDemo) : h("p",null,body));
  }
  function WelcomeArt(){
    return h("svg",{className:"ws-door",viewBox:"0 0 390 260","aria-hidden":true,focusable:"false"},
      h("path",{fill:"#1d1915",d:"M28 260V40h276v220h-40V78H70v182z"}),
      h("path",{fill:"#9c281e",d:"M70 78h139v182H70z"}),
      h("path",{fill:"#e4d7c6",d:"M209 78h55v182h-55z"}),
      h("path",{fill:"none",stroke:"#1d1915",strokeWidth:3,d:"M112 260 260 181h130 M180 260l116-67h94 M248 260l83-54h59"}));
  }
  function PrivacyActions({notice,settings,report}){
    return h("nav",{className:"ws-privacy-actions","aria-label":"Privacy and safety"},
      ...[["Privacy notice",notice],["Privacy settings",settings],["Report abuse or request removal",report]]
        .filter(([,fn])=>typeof fn==="function").map(([text,fn])=>
          h("button",{type:"button",key:text,onClick:fn},text,
            h("span",{"aria-hidden":true},"↗"))));
  }
  return {PlannedSurface,WelcomeArt,PrivacyActions};
}
