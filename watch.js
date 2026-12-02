const $=s=>document.querySelector(s);const screens=[...document.querySelectorAll(".screen")];let watchMap=null,myMarker=null,myTrail=null,lastGps=null;const trailPoints=[];function openScreen(name){screens.forEach(x=>x.classList.toggle("active",x.dataset.screen===name));if(name==="map"){initWatchMap();setTimeout(()=>watchMap&&watchMap.invalidateSize(),120);}}
document.querySelectorAll("[data-open]").forEach(b=>b.addEventListener("click",()=>openScreen(b.dataset.open)));document.querySelectorAll("[data-home]").forEach(b=>b.addEventListener("click",()=>openScreen("home")));
const time=()=>new Date().toLocaleTimeString("id-ID",{hour:"2-digit",minute:"2-digit",hour12:false});const dateLabel=()=>new Date().toLocaleDateString("id-ID",{day:"2-digit",month:"short",year:"numeric"}).toUpperCase();function updateClock(){ $("#watchTime").textContent=time(); $("#watchDate").textContent=dateLabel(); }setInterval(updateClock,1000);updateClock();

const watchMapLayers={},watcherMarkers={},watcherTrails={};let watchMapReady=false;
const BASECAMP_DEMO_HIKERS=[
{id:"TG-017",pos:[-7.932,112.444],status:"LIVE",kind:"",label:"P1"},
{id:"TG-008",pos:[-7.918,112.448],status:"DELAYED",kind:"delayed",label:"P2"},
{id:"TG-024",pos:[-7.925,112.455],status:"ALERT",kind:"alert",label:"P3"},
{id:"TG-031",pos:[-7.941,112.438],status:"LIVE",kind:"",label:"P4"},
{id:"TG-032",pos:[-7.936,112.442],status:"LIVE",kind:"",label:"P5"},
{id:"TG-033",pos:[-7.929,112.452],status:"DELAYED",kind:"delayed",label:"P6"},
{id:"TG-034",pos:[-7.921,112.457],status:"LIVE",kind:"",label:"P7"},
{id:"TG-035",pos:[-7.913,112.469],status:"LIVE",kind:"",label:"P8"},
{id:"TG-036",pos:[-7.905,112.477],status:"LIVE",kind:"",label:"P9"}
];
const BASECAMP_DEMO_RELAYS=[{id:"R-01",pos:[-7.939,112.438]},{id:"R-02",pos:[-7.930,112.449]},{id:"R-03",pos:[-7.919,112.461]},{id:"R-04",pos:[-7.908,112.474]}];
const BASECAMP_DEMO_GATEWAY={id:"BASECAMP GW",pos:[-7.947,112.425]};
let selectedHikerId="TG-024";
const hikerTelemetry=Object.fromEntries(BASECAMP_DEMO_HIKERS.map((h,i)=>[h.id,{status:h.status,heart_rate_bpm:[88,105,null,94,81,null,102,90,86][i],body_temperature_c:[36.5,37.2,null,36.7,36.4,null,37.0,36.6,36.5][i],activity:["Walking","Resting","Inactivity","Walking","Resting","Unknown","Climbing","Walking","Walking"][i],lat:h.pos[0],lon:h.pos[1],altitude_m:1680+i*12,battery_pct:[91,18,82,88,76,42,69,93,81][i],fix_time:"DEMO DATA",source:"illustrative"}]));
function renderSelectedHiker(){
 const h=BASECAMP_DEMO_HIKERS.find(x=>x.id===selectedHikerId),d=hikerTelemetry[selectedHikerId];if(!h||!d)return;
 $("#selectedHikerName").textContent=h.id+" · "+h.label;
 const state=$("#selectedHikerStatus");state.textContent=(d.status||h.status)+(d.source==="illustrative"?" · DEMO":"");state.className="hiker-state "+String(d.status||h.status).toLowerCase();
 $("#selectedHikerHr").textContent=d.heart_rate_bpm==null?"-- bpm":d.heart_rate_bpm+" bpm";
 $("#selectedHikerTemp").textContent=d.body_temperature_c==null?"-- °C":Number(d.body_temperature_c).toFixed(1)+" °C";
 $("#selectedHikerActivity").textContent=d.activity||"--";
 $("#selectedHikerLat").textContent=Number.isFinite(Number(d.lat))?Number(d.lat).toFixed(5):"--";
 $("#selectedHikerLon").textContent=Number.isFinite(Number(d.lon))?Number(d.lon).toFixed(5):"--";
 $("#selectedHikerAlt").textContent=d.altitude_m==null?"-- mdpl":Math.round(d.altitude_m)+" mdpl";
 $("#selectedHikerFix").textContent=d.fix_time?("GPS / paket: "+(d.fix_time==="DEMO DATA"?"DEMO":new Date(d.fix_time).toLocaleTimeString("id-ID"))):"Belum ada data sensor";
 $("#selectedHikerBattery").textContent="BAT "+(d.battery_pct==null?"--":d.battery_pct+"%");
}
function selectHiker(id){if(!hikerTelemetry[id])return;selectedHikerId=id;renderSelectedHiker();const marker=watcherMarkers[id];if(marker&&watchMap)watchMap.panTo(marker.getLatLng(),{animate:true,duration:.35});Object.entries(watcherMarkers).forEach(([key,m])=>m.setZIndexOffset(key===id?1000:0));}
function updateHikerTelemetry(m){
 const id=m.device_id||m.hiker_id;if(!id||!hikerTelemetry[id])return;
 const v=m.vitals||{},loc=m.location||m.gps||m,d=hikerTelemetry[id];
 d.status=m.device_state==="offline"?"OFFLINE":m.device_state==="delayed"?"DELAYED":(m.alert||m.emergency||m.sos?"ALERT":"LIVE");
 if(v.heart_rate_bpm!=null)d.heart_rate_bpm=v.heart_rate_bpm;if(v.body_temperature_c!=null)d.body_temperature_c=v.body_temperature_c;if(m.motion?.state)d.activity=m.motion.state;
 if(loc.lat!=null||loc.latitude!=null)d.lat=Number(loc.lat??loc.latitude);if(loc.lon!=null||loc.lng!=null||loc.longitude!=null)d.lon=Number(loc.lon??loc.lng??loc.longitude);
 if(loc.altitude_m!=null||loc.altitude!=null)d.altitude_m=Number(loc.altitude_m??loc.altitude);if(m.battery_pct!=null)d.battery_pct=m.battery_pct;
 d.fix_time=loc.fix_time||m.timestamp||new Date().toISOString();d.source="live";
 if(d.lat!=null&&d.lon!=null)applyWatchGps({...loc,device_id:id,lat:d.lat,lon:d.lon});if(selectedHikerId===id)renderSelectedHiker();
}
function watchIcon(kind,label){return L.divIcon({className:"watch-map-icon",html:'<div class="watch-map-pin '+kind+'">'+label+'</div>',iconSize:[25,25],iconAnchor:[12,12]});}
function initWatchMap(){
 if(watchMap||!window.L)return;
 const cfg=window.TG_MAP_CONFIG||{};
 watchMap=L.map("watchMap",{zoomControl:false,attributionControl:true,preferCanvas:true}).setView([-7.925,112.455],13);
 L.control.zoom({position:"bottomleft"}).addTo(watchMap);
 watchMapLayers.topo=L.tileLayer(cfg.topoUrl||"https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png",{maxZoom:17,attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> · Tiles © OpenTopoMap'});
 watchMapLayers.street=L.tileLayer(cfg.streetUrl||"https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:19,attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'});
 watchMapLayers.satellite=L.tileLayer(cfg.satelliteUrl||"https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",{maxZoom:18,attribution:"Tiles © Esri"});
 watchMapLayers.topo.addTo(watchMap);
 document.querySelectorAll("[data-watch-layer]").forEach(btn=>btn.addEventListener("click",()=>{const key=btn.dataset.watchLayer;Object.entries(watchMapLayers).forEach(([name,layer])=>{if(watchMap.hasLayer(layer))watchMap.removeLayer(layer);if(name===key)layer.addTo(watchMap);});document.querySelectorAll("[data-watch-layer]").forEach(x=>x.classList.toggle("active",x===btn));}));
 const route=[[-7.947,112.425],[-7.941,112.438],[-7.933,112.444],[-7.929,112.452],[-7.921,112.457],[-7.913,112.469],[-7.905,112.477]];
 L.polyline(route,{color:"#52d9b2",weight:2,opacity:.85,dashArray:"5 6"}).addTo(watchMap);
 L.polyline(route.slice(2,5),{color:"#ff6472",weight:3,opacity:.8}).addTo(watchMap);
 BASECAMP_DEMO_HIKERS.forEach(h=>{
  const marker=L.marker(h.pos,{icon:watchIcon(h.kind,h.kind==="alert"?"!":"H"),title:h.id}).addTo(watchMap).bindTooltip(h.id+" · "+h.status,{direction:"top"});
  watcherMarkers[h.id]=marker;marker.on("click",()=>selectHiker(h.id));
  watcherTrails[h.id]=L.polyline([],{color:h.kind==="alert"?"#ff6472":h.kind==="delayed"?"#e8b34f":"#52d9b2",weight:2,opacity:.7,dashArray:"4 5"}).addTo(watchMap);
 });
 BASECAMP_DEMO_RELAYS.forEach(r=>L.marker(r.pos,{icon:watchIcon("relay","R"),title:r.id}).addTo(watchMap).bindTooltip(r.id+" · LoRa relay"));
 L.marker(BASECAMP_DEMO_GATEWAY.pos,{icon:watchIcon("gateway","GW"),title:BASECAMP_DEMO_GATEWAY.id}).addTo(watchMap).bindTooltip("BASECAMP GATEWAY");
 L.circle([-7.925,112.455],{radius:280,color:"#ff6472",weight:1,fillColor:"#ff6472",fillOpacity:.06,dashArray:"4 5"}).addTo(watchMap);
 const bounds=L.latLngBounds([...BASECAMP_DEMO_HIKERS.map(h=>h.pos),...BASECAMP_DEMO_RELAYS.map(r=>r.pos),BASECAMP_DEMO_GATEWAY.pos]);
 watchMap.fitBounds(bounds.pad(.12),{padding:[8,8],maxZoom:14});
 watchMapReady=true;
 if(lastGps)applyWatchGps(lastGps);
}
function applyWatchGps(g){
 if(!g)return;
 const lat=Number(g.lat??g.latitude),lon=Number(g.lon??g.lng??g.longitude);
 if(!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180)return;
 const point=[lat,lon],deviceId=g.device_id||g.hiker_id||"TG-024";
 lastGps={...g,lat,lon,device_id:deviceId};
 if(hikerTelemetry[deviceId]){hikerTelemetry[deviceId].lat=lat;hikerTelemetry[deviceId].lon=lon;if(g.altitude_m!=null||g.altitude!=null)hikerTelemetry[deviceId].altitude_m=Number(g.altitude_m??g.altitude);if(selectedHikerId===deviceId)renderSelectedHiker();}
 if(deviceId==="TG-024"){
  const altitude=g.altitude_m??g.altitude;
  $("#alt").textContent=altitude!=null?Math.round(altitude)+" mdpl":"-- mdpl";
  $("#homeAltitude").textContent=altitude!=null?Math.round(altitude)+" mdpl":"-- mdpl";
  $("#lat").textContent=lat.toFixed(6);$("#lon").textContent=lon.toFixed(6);
  const fixTime=g.fix_time||g.timestamp||new Date().toISOString();
  $("#mapUpdated").textContent="GPS "+new Date(fixTime).toLocaleTimeString("id-ID",{hour:"2-digit",minute:"2-digit",second:"2-digit"});
  $("#gpsAge").textContent=new Date(fixTime).toLocaleTimeString("id-ID",{hour:"2-digit",minute:"2-digit",second:"2-digit"});
  $("#mapStatus").textContent="POSISI TG-024 DIPERBARUI";$("#mapLiveState").textContent="GPS LIVE";$("#mapLiveState").style.color="#72e6b9";$(".map-overlay")?.classList.add("live");
 }
 if(!watchMap)initWatchMap();
 const marker=watcherMarkers[deviceId];
 if(marker){
  const from=marker.getLatLng(),start=performance.now(),duration=700;
  function move(now){const t=Math.min(1,(now-start)/duration);marker.setLatLng([from.lat+(lat-from.lat)*t,from.lng+(lon-from.lng)*t]);if(t<1)requestAnimationFrame(move);}
  requestAnimationFrame(move);
  const trail=watcherTrails[deviceId];if(trail){const pts=trail.getLatLngs();pts.push(point);if(pts.length>80)pts.shift();trail.setLatLngs(pts);}
 }else if(deviceId==="TG-024"&&!myMarker){
  myMarker=L.marker(point,{icon:watchIcon("","H"),title:"Posisi smartwatch"}).addTo(watchMap);
 }else if(deviceId==="TG-024"&&myMarker)myMarker.setLatLng(point);
 if(deviceId==="TG-024"&&watchMap)watchMap.panTo(point,{animate:true,duration:.5});
}
const DEVICE_ID="TG-024";
let demoTimer=null,demoIndex=0;
const demoRoute=[[-7.9320,112.4440],[-7.9314,112.4448],[-7.9307,112.4455],[-7.9300,112.4462],[-7.9292,112.4470],[-7.9285,112.4478]];
function sendDemoTelemetry(){const p=demoRoute[demoIndex%demoRoute.length];demoIndex++;const payload={type:"telemetry",schema_version:1,device_id:DEVICE_ID,packet_id:DEVICE_ID+"-SIM-"+Date.now(),timestamp_device:new Date().toISOString(),timestamp:new Date().toISOString(),vitals:{heart_rate_bpm:84+Math.round(Math.random()*18),body_temperature_c:Number((36.4+Math.random()*.5).toFixed(1)),spo2_pct:96+Math.round(Math.random()*3)},environment:{weather_label:"Cerah berawan · DEMO",source:"simulated"},motion:{state:demoIndex%5===0?"resting":"walking",accel_magnitude_g:Number((.9+Math.random()*.3).toFixed(2)),fall_candidate:false},location:{lat:p[0],lon:p[1],altitude_m:1680+demoIndex,accuracy_m:5,fix_time:new Date().toISOString()},battery_pct:78,network:{transport:"local-demo",rssi_dbm:-82,snr_db:9,hop_count:2,packet_state:"delivered"},device_state:"live",demo:true};emit(payload);updateHikerTelemetry(payload);applyWatchGps({...payload.location,device_id:DEVICE_ID});$("#hr").textContent=payload.vitals.heart_rate_bpm;$("#temp").textContent=payload.vitals.body_temperature_c;$("#oxygen").textContent=(payload.vitals.spo2_pct??"--")+" %";$("#weather").textContent=payload.environment?.weather_label||"Tidak tersedia";$("#motionState").textContent=payload.motion.state.toUpperCase();$("#battery").textContent=payload.battery_pct+"%";$("#lastPacket").textContent=time();$("#serverState").textContent="LOCAL DEMO LINK";}
function toggleDemoFeed(){const btn=$("#demoFeedToggle");if(demoTimer){clearInterval(demoTimer);demoTimer=null;btn.textContent="START LIVE DEMO FEED";}else{sendDemoTelemetry();demoTimer=setInterval(sendDemoTelemetry,2500);btn.textContent="STOP LIVE DEMO FEED";}}
document.addEventListener("DOMContentLoaded",()=>$("#demoFeedToggle")?.addEventListener("click",toggleDemoFeed));
function emit(payload){window.dispatchEvent(new CustomEvent("trailguard:outbound",{detail:payload}));if(window.TG_TRANSPORT&&typeof window.TG_TRANSPORT.send==="function")return window.TG_TRANSPORT.send(payload);return false;}
if(window.TG_BRIDGE?.available)window.TG_TRANSPORT={send:payload=>window.TG_BRIDGE.send(payload)};
$("#watchChatForm").addEventListener("submit",e=>{e.preventDefault();const input=$("#watchChatInput"),text=input.value.trim();if(!text)return;const msg={type:"chat.message",device_id:DEVICE_ID,message_id:crypto.randomUUID?crypto.randomUUID():String(Date.now()),text,timestamp:new Date().toISOString()};emit(msg);const row=document.createElement("div");row.className="bubble outgoing";const meta=document.createElement("small");meta.textContent="YOU · "+time();const p=document.createElement("p");p.textContent=text;row.append(meta,p);$("#watchChat").append(row);input.value="";});
let holdTimer,holdStarted=false;const sos=$("#sosConfirm");function beginHold(){holdStarted=true;sos.textContent="KEEP HOLDING...";holdTimer=setTimeout(()=>{const p={type:"sos.trigger",device_id:DEVICE_ID,event_id:crypto.randomUUID?crypto.randomUUID():String(Date.now()),timestamp:new Date().toISOString(),source:"manual"};const sent=emit(p);$("#sosResult").textContent=sent?"SOS sent to connected transport; awaiting ACK.":"SOS prepared in demo UI. No gateway transport connected.";sos.textContent=sent?"SOS SENT":"SOS DEMO REQUESTED";},2000);}function cancelHold(){if(holdTimer)clearTimeout(holdTimer);if(holdStarted&&sos.textContent==="KEEP HOLDING...")sos.textContent="HOLD 2 SEC TO SEND";holdStarted=false;}sos.addEventListener("pointerdown",beginHold);["pointerup","pointerleave","pointercancel"].forEach(ev=>sos.addEventListener(ev,cancelHold));
function sendVoiceCall(target,targetType){const requestId=crypto.randomUUID?crypto.randomUUID():String(Date.now());window.TG_ACTIVE_CALL=requestId;const p={type:"call.request",device_id:DEVICE_ID,request_id:requestId,call_id:requestId,target,target_type:targetType,mode:"voice",timestamp:new Date().toISOString()};const sent=emit(p);$("#callResult").textContent=sent?"Memanggil "+(targetType==="basecamp"?"Basecamp":target)+" · menunggu jawaban.":"Gateway belum terhubung. Panggilan belum terkirim.";return sent;}
$("#callRequest").addEventListener("click",()=>sendVoiceCall("basecamp","basecamp"));
document.querySelectorAll("[data-call-hiker]").forEach(btn=>btn.addEventListener("click",()=>{const target=btn.dataset.callHiker;document.querySelectorAll("[data-call-hiker]").forEach(x=>x.classList.toggle("selected",x===btn));sendVoiceCall(target,"hiker");}));
const GROUP_HIKERS=["TG-017","TG-008","TG-024","TG-031","TG-032","TG-033","TG-034","TG-035","TG-036"];
let activeGroupCallId=null;
function groupCallStatus(text){$("#groupCallResult").textContent=text;}
function groupCallControls(join,leave){$("#groupCallJoin").hidden=!join;$("#groupCallLeave").hidden=!leave;}
$("#groupCallRequest").addEventListener("click",()=>{const callId="TG-GROUP-"+Date.now();activeGroupCallId=callId;const p={type:"group.call.request",call_id:callId,device_id:DEVICE_ID,initiator_id:DEVICE_ID,target:"all_hikers",recipient_ids:GROUP_HIKERS,mode:"voice",timestamp:new Date().toISOString()};const sent=emit(p);groupCallStatus(sent?"Undangan panggilan grup dikirim ke server. Menunggu peserta bergabung.":"Gateway belum terhubung. Undangan grup belum terkirim.");});
$("#groupCallJoin").addEventListener("click",()=>{if(!activeGroupCallId)return;const sent=emit({type:"group.call.join",call_id:activeGroupCallId,device_id:DEVICE_ID,timestamp:new Date().toISOString()});groupCallStatus(sent?"Permintaan bergabung dikirim. Menunggu koneksi audio.":"Gateway belum terhubung.");});
$("#groupCallLeave").addEventListener("click",()=>{if(!activeGroupCallId)return;emit({type:"group.call.leave",call_id:activeGroupCallId,device_id:DEVICE_ID,timestamp:new Date().toISOString()});activeGroupCallId=null;groupCallControls(false,false);groupCallStatus("Anda keluar dari kanal grup.");});

$("#syncBtn").addEventListener("click",()=>{const sent=emit({type:"telemetry.request",device_id:DEVICE_ID,timestamp:new Date().toISOString()});$("#serverState").textContent=sent?"CONNECTED":"DEMO MODE";$("#lastPacket").textContent=time();});
window.addEventListener("trailguard:inbound",e=>{const m=e.detail||{};if(m.type==="gateway.ping"){emit({type:"gateway.pong",device_id:DEVICE_ID,timestamp:new Date().toISOString(),device_state:"online"});$("#connection").textContent="CONNECTED · SIM GATEWAY";$("#serverState").textContent="GATEWAY LINKED";} if(m.type==="tracking.position"||m.type==="gps.update"||m.type==="location.update")applyWatchGps({...((m.location||m.gps)||m),device_id:m.device_id||DEVICE_ID});if(m.type==="telemetry"&&(m.location||m.gps))applyWatchGps({...((m.location||m.gps)),device_id:m.device_id||DEVICE_ID});if(m.type==="chat.message"&&(!m.device_id||m.device_id===DEVICE_ID)){const row=document.createElement("div");row.className="bubble incoming";const meta=document.createElement("small");meta.textContent=(m.sender||"BASECAMP")+" · "+time();const p=document.createElement("p");p.textContent=m.text||"";row.append(meta,p);$("#watchChat").append(row);$("#unread").textContent="NEW";}if(m.type==="sos.ack")$("#sosResult").textContent=m.accepted?"Basecamp acknowledged SOS.":"SOS rejected: "+(m.reason||"unknown");if(m.type==="call.request"&&(!m.device_id||m.device_id===DEVICE_ID)){window.TG_INCOMING_CALL=m;$("#incomingCallFrom").textContent=m.sender_name||"BASECAMP RESCUE DESK";$("#incomingCallModal").style.display="flex";}if(m.type==="call.accept"){if(window.TG_ACTIVE_CALL)startPeer(true);}if(m.type==="call.reject")$("#callResult").textContent="Panggilan ditolak.";if(m.type==="call.status")$("#callResult").textContent=m.status||"Call status updated.";if(m.type==="group.call.invite"&&(!m.recipient_ids||m.recipient_ids.includes(DEVICE_ID))){activeGroupCallId=m.call_id;groupCallStatus("Panggilan grup dari "+(m.initiator_id||"pendaki lain")+". Pilih GABUNG untuk ikut.");groupCallControls(true,false);openScreen("call");}if(m.type==="group.call.started"&&m.call_id===activeGroupCallId){groupCallStatus("Kanal grup aktif · "+(m.participant_count||"") +" peserta. Audio menunggu layanan WebRTC.");groupCallControls(false,true);}if(m.type==="group.call.ended"&&(!m.call_id||m.call_id===activeGroupCallId)){activeGroupCallId=null;groupCallControls(false,false);groupCallStatus("Panggilan grup telah berakhir.");}if(m.type==="group.call.participant"&&m.call_id===activeGroupCallId)groupCallStatus((m.participant_id||"Peserta")+" bergabung · "+(m.participant_count||"")+" peserta.");if(m.type==="telemetry"){updateHikerTelemetry(m);if(m.location||m.gps)applyWatchGps({...((m.location||m.gps)),device_id:m.device_id||DEVICE_ID});$("#hr").textContent=m.vitals?.heart_rate_bpm??"--";$("#temp").textContent=m.vitals?.body_temperature_c??"--";$("#oxygen").textContent=(m.vitals?.spo2_pct??"--")+" %";$("#weather").textContent=m.environment?.weather_label||m.environment?.weather||"Tidak tersedia";$("#motionState").textContent=(m.motion?.state||"UNKNOWN").toUpperCase();$("#motionVal").textContent=(m.motion?.accel_magnitude_g??"--")+" g";$("#battery").textContent=(m.battery_pct??"--")+"%";}});

/* Announce wearable presence to the local simulated gateway. */
setTimeout(()=>emit({type:"wearable.hello",device_id:DEVICE_ID,timestamp:new Date().toISOString(),device_state:"online"}),700);
setInterval(()=>emit({type:"wearable.hello",device_id:DEVICE_ID,timestamp:new Date().toISOString(),device_state:"online"}),5000);

/* Incoming call controls and caller-side WebRTC offer. */
$("#acceptIncomingCall")?.addEventListener("click",()=>{const m=window.TG_INCOMING_CALL;if(!m)return;const id=m.call_id||m.request_id||String(Date.now());window.TG_ACTIVE_CALL=id;emit({type:"call.accept",device_id:DEVICE_ID,call_id:id,target:m.device_id||"basecamp",timestamp:new Date().toISOString()});$("#incomingCallModal").style.display="none";$("#callResult").textContent="Panggilan diterima · menghubungkan audio…";openScreen("call");startPeer(true);});
$("#rejectIncomingCall")?.addEventListener("click",()=>{const m=window.TG_INCOMING_CALL;if(m)emit({type:"call.reject",device_id:DEVICE_ID,call_id:m.call_id||m.request_id,target:m.device_id||"basecamp",timestamp:new Date().toISOString()});$("#incomingCallModal").style.display="none";$("#callResult").textContent="Panggilan ditolak.";window.TG_INCOMING_CALL=null;});
window.addEventListener("trailguard:transport-status",e=>{const d=e.detail||{};$("#connection").textContent=d.ready?"CONNECTED · REALTIME":"REALTIME CONNECTING";$("#serverState").textContent=d.ready?"REALTIME ONLINE":"CONNECTING";});
