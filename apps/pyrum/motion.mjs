// motion.mjs
export function motionSnapshot(state,amount) {
  return Object.freeze({
    state:typeof state==="string" ? state : "idle",
    amount:Number.isFinite(amount) ? Math.min(1,Math.max(0,amount)) : 0
  });
}
// mountRive(node, surface) returns a handle (or Promise of one):
// { update(snapshot), dispose() }. It must use local/preloaded bytes.
export function makeArtwork(React,mountRive) {
  const {createElement:h,useEffect,useRef,useState}=React;
  return function Artwork({surface,state,amount=0}) {
    const layer=useRef(null), handle=useRef(null), latest=useRef(null), applied=useRef(null);
    const [ready,setReady]=useState(false);
    const [reduce,setReduce]=useState(true);
    useEffect(()=>{
      if(!globalThis.matchMedia) return;
      const q=globalThis.matchMedia("(prefers-reduced-motion: reduce)");
      const change=()=>setReduce(q.matches);
      change();
      q.addEventListener?.("change",change);
      return ()=>q.removeEventListener?.("change",change);
    },[]);
    useEffect(()=>{
      latest.current=motionSnapshot(state,amount);
      const active=handle.current;
      if(!active) return;
      try{
        if(applied.current?.state!==latest.current.state || applied.current?.amount!==latest.current.amount){
          active.update(latest.current);applied.current=latest.current;
        }
      }catch{
        handle.current=null;
        try{active.dispose();}catch{}
        setReady(false);
      }
    },[state,amount]);
    useEffect(()=>{
      setReady(false);
      if(reduce || !mountRive || !layer.current) return;
      let cancelled=false;
      // Isolate each load so a stale adapter cannot touch a newer canvas.
      const target=layer.current.ownerDocument.createElement("div");
      target.className="rive-target";
      layer.current.append(target);
      Promise.resolve().then(()=>cancelled?null:mountRive(target,surface)).then(active=>{
        if(!active) return;
        if(cancelled){active.dispose();return;}
        if(typeof active.update!=="function" || typeof active.dispose!=="function"){
          active.dispose?.();throw Error("Incomplete motion adapter");
        }
        handle.current=active;
        active.update(latest.current||motionSnapshot("idle",0));applied.current=latest.current;
        setReady(true);
      }).catch(()=>{
        if(cancelled) return;
        try{handle.current?.dispose();}catch{}
        handle.current=null;setReady(false);
      });
      return ()=>{
        cancelled=true;
        try{handle.current?.dispose();}catch{}
        handle.current=null;applied.current=null;target.remove();
      };
    },[surface,reduce]);
    const mark=surface==="community" ? "M4 28h44m8 0h44m8 0h44m8 0h44" :
      surface==="practice" ? "M4 28h34m14 0h34" : "M4 28h178m10 0h24";
    return h("div",{className:"art","aria-hidden":true},
      h("div",{className:"mark","data-ready":ready&&!reduce},
        h("svg",{viewBox:"0 0 320 48",focusable:"false"},
          h("path",{d:mark,stroke:"currentColor",strokeWidth:3,fill:"none",strokeLinecap:"round"}))),
      h("div",{className:"rive-layer","data-ready":ready&&!reduce,ref:layer}));
  };
}
