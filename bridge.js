/* TRAILGUARD local cross-tab bridge. Demo only; same browser origin required. */
(function(){
 const CHANNEL="trailguard-demo-v1";let channel=null;
 try{if("BroadcastChannel" in window)channel=new BroadcastChannel(CHANNEL);}catch(e){}
 if(channel)channel.onmessage=e=>{const m=e.data;if(!m||m.source!=="trailguard-bridge")return;const p=m.payload||{};window.dispatchEvent(new CustomEvent("trailguard:bridge-inbound",{detail:p}));window.dispatchEvent(new CustomEvent("trailguard:inbound",{detail:p}));};
 window.TG_BRIDGE={mode:"LOCAL_DEMO",available:!!channel,send(payload){if(!channel)return false;channel.postMessage({source:"trailguard-bridge",payload,at:new Date().toISOString()});return true;}};
})();