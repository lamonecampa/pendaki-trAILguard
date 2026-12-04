/* Wearable-side AI Safety Assistant. Receives assessments from the shared Basecamp AI engine. */
(() => {
  const $ = id => document.getElementById(id);
  const set=(id,value)=>{const el=$(id);if(el)el.textContent=value;};
  let latest=null;
  function badge(id,text,status="neutral"){const el=$(id);if(!el)return;el.textContent=text;el.className="watch-ai-badge "+status;}
  function render(result){
    if(!result)return;latest=result;
    const status=String(result.status||"UNKNOWN").toUpperCase();
    const tone=status==="NORMAL"?"normal":status==="WARNING"?"warning":status==="EMERGENCY"?"emergency":"neutral";
    badge("watchAiBadge",status,tone);badge("watchSafetyBadge",status,tone);
    set("watchAiHeadline",status==="NORMAL"?"Aktivitas terpantau normal":status==="WARNING"?"Perlu konfirmasi kondisi":"Perhatian keselamatan diperlukan");
    set("watchAiSummary",result.explanation||"AI mengirim pembaruan status keselamatan.");
    set("watchAiUpdated",(result.model_status||"MODEL STATUS UNKNOWN")+" · "+new Date(result.timestamp||Date.now()).toLocaleTimeString("id-ID"));
    set("watchActivityAnomaly",result.anomaly_score==null?"Tidak tersedia":Number(result.anomaly_score).toFixed(3));
    set("watchActivityClass",result.classification||"Belum diklasifikasikan");
    set("watchActivityEvidence",(result.evidence||[]).map(x=>(x.sensor||"Sensor")+": "+(x.finding||x.status||"")).join(" · ")||"Tidak ada evidence.");
    set("watchSafetyTitle",status==="NORMAL"?"Kondisi Anda terpantau":status==="WARNING"?"Apakah kondisi Anda baik?":"Permintaan bantuan diperlukan");
    set("watchSafetyMessage",result.explanation||"Periksa kondisi Anda. Jika membutuhkan bantuan, gunakan SOS.");
    set("watchSafetyEvidence",(result.evidence||[]).map(x=>(x.sensor||"Sensor")+": "+(x.finding||x.status||"")).join("\n")||"Belum ada bukti sensor.");
    if(status==="WARNING"||status==="EMERGENCY") { const card=$("watchAiCard"); if(card)card.style.borderColor=status==="EMERGENCY"?"#b84a5a":"#a77a35"; }
  }
  function confirm(response){
    const payload={type:"safety.confirmation",device_id:"TG-024",response,event_id:latest?.event_id||null,timestamp:new Date().toISOString()};
    const sent=window.TG_BRIDGE?.send?.(payload) || false;
    set("watchSafetyResult",sent?"Respons dikirim ke basecamp.":"Transport belum tersedia. Respons belum terkirim.");
  }
  document.addEventListener("DOMContentLoaded",()=>{
    $("safetyOk")?.addEventListener("click",()=>confirm("safe"));
    $("safetyHelp")?.addEventListener("click",()=>confirm("help"));
    $("watchAiCard")?.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();document.querySelector('[data-open="safety"]')?.click();}});
  });
  window.addEventListener("trailguard:inbound",event=>{
    const message=event.detail||{};
    if(message.type==="ai.assessment"&&(!message.device_id||message.device_id==="TG-024"))render(message.assessment||message);
  });
  window.TG_WEARABLE_AI={render,latest:()=>latest};
})();