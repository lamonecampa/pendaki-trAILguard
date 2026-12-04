/* TRAILGUARD cross-origin realtime bridge. Supabase Broadcast is the shared transport. */
(function () {
 const cfg=window.TG_SUPABASE_CONFIG||{},room=cfg.channel||"trailguard-rescue-v1";
 let client=null,channel=null,ready=false,local=null;
 const dispatch=payload=>{if(!payload||typeof payload!=="object")return;window.dispatchEvent(new CustomEvent("trailguard:bridge-inbound",{detail:payload}));window.dispatchEvent(new CustomEvent("trailguard:inbound",{detail:payload}));};
 try{if("BroadcastChannel"in window){local=new BroadcastChannel("trailguard-demo-v1");local.onmessage=e=>{const m=e.data;if(m&&m.source==="trailguard-bridge")dispatch(m.payload);};}}catch(_){}
 if(cfg.url&&cfg.anonKey&&window.supabase?.createClient){try{client=window.supabase.createClient(cfg.url,cfg.anonKey);channel=client.channel(room,{config:{broadcast:{self:false}}});channel.on("broadcast",{event:"message"},({payload})=>dispatch(payload));channel.subscribe(status=>{ready=status==="SUBSCRIBED";window.dispatchEvent(new CustomEvent("trailguard:transport-status",{detail:{ready,status,transport:"supabase-realtime"}}));});}catch(e){console.error("TRAILGUARD realtime init failed",e);}}
 window.TG_BRIDGE={mode:client?"SUPABASE_REALTIME":"LOCAL_FALLBACK",get available(){return ready||!!local;},get realtimeReady(){return ready;},send(payload){if(ready&&channel){channel.send({type:"broadcast",event:"message",payload}).catch(e=>console.error("Broadcast failed",e));return true;}if(local){local.postMessage({source:"trailguard-bridge",payload,at:new Date().toISOString()});return true;}return false;}};
})();