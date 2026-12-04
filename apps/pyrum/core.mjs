// core.mjs
export const LANG = Object.freeze([
  ["zu","isiZulu"], ["xh","isiXhosa"], ["ss","siSwati"], ["nr","isiNdebele"],
  ["nso","Sepedi"], ["st","Sesotho"], ["tn","Setswana"], ["ts","Xitsonga"],
  ["ve","Tshivenda"], ["af","Afrikaans"], ["en","English"], ["sasl","South African Sign Language"]
].map(([id,name])=>Object.freeze({id,name,playable:id==="zu"})));
export const RULE = Object.freeze({
  revision:"7119357364e076c8e1a80922b4cf73d4b9658cde",
  noun:"uphaphe", gloss:"feather", nounClass:11, subject:"lu"
});
export const TILES = Object.freeze([
  {id:"t0",text:"zi"},{id:"t1",text:"bu"},{id:"t2",text:"l"},{id:"t3",text:"u"}
].map(Object.freeze));
const index = Object.fromEntries(TILES.map(t=>[t.id,t.text]));
export function grade(ids) {
  if(!Array.isArray(ids) || ids.length!==2 || new Set(ids).size!==2 ||
     ids.some(id=>typeof id!=="string" || !Object.hasOwn(index,id))) return false;
  return ids.map(id=>index[id]).join("")===RULE.subject;
}
export function practice(p,action) {
  switch(action.type) {
    case "tile":
      if(p.checked || p.ids.length>=2 || p.ids.includes(action.id) ||
          !Object.hasOwn(index,action.id)) return p;
      return {...p,ids:[...p.ids,action.id]};
    case "remove":
      return p.checked ? p : {...p,ids:p.ids.filter(id=>id!==action.id)};
    case "check":
      return p.checked || p.ids.length!==2 ? p : {...p,checked:true,correct:grade(p.ids)};
    case "reset": return initialPractice();
    default: return p;
  }
}
export const initialPractice=()=>({ids:[],checked:false,correct:false});
export const SCOPES=Object.freeze(["Regional","Global"]);
export const AVAIL=Object.freeze(["ready","loading","offline","error"]);
export function initialCommunity() {
  return {scope:"Regional",mode:"ready",tab:"discover",phase:"none",title:"",
          invite:"none",goal:null};
}
export function community(c,a) {
  if(a.type==="mode" && AVAIL.includes(a.value)) return {...c,mode:a.value};
  if(a.type==="scope" && SCOPES.includes(a.value)) return {...c,scope:a.value,tab:"discover"};
  if(a.type==="tab" && ["discover","circle","goal","invites"].includes(a.value))
    return {...c,tab:a.value};
  if(c.mode!=="ready") return c;
  switch(a.type) {
    case "create":
      return c.phase==="none" ? {...c,title:"Sample community",phase:"created",tab:"circle"} : c;
    case "join":
      return c.phase==="none" ? {...c,title:"Sample community",phase:"pending",tab:"circle"} : c;
    case "review":
      return c.phase==="pending" && ["approved","declined"].includes(a.value) ?
        {...c,phase:a.value} : c;
    case "issue":
      return c.phase==="created" && c.invite==="none" ? {...c,invite:"created"} : c;
    case "revoke":
      return c.invite==="created" ? {...c,invite:"revoked"} : c;
    case "setGoal":
      return c.phase==="created" && !c.goal ? {...c,goal:{done:0,total:3}} : c;
    default: return c;
  }
}
