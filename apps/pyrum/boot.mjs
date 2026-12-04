import {makeApp} from "./app.mjs";
function start(){
  if(!globalThis.React || !globalThis.ReactDOM?.createRoot) return;
  const App=makeApp(globalThis.React);
  globalThis.ReactDOM.createRoot(document.getElementById("root"))
    .render(globalThis.React.createElement(App));
}
if(document.readyState==="loading") document.addEventListener("DOMContentLoaded",start,{once:true});
else start();
