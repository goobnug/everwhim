"use strict";
// Mimi, reminders, night scenery, daily scenes and sound. The PFP schedule stays in app.js.
const EW=(()=>{
const $=i=>document.getElementById(i);
const read=(k,v)=>{try{return JSON.parse(localStorage.getItem(k))||v}catch(e){return v}};
const write=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
const DUE_HOUR=9,CALL=30*60000,GRACE=60*60000; // 9 AM reminder, Mommy at +30 min, Mimi at +60 min
const at=(s,h=0)=>{const[y,m,a]=s.split("-");return new Date(+y,m-1,+a,h)};
const LINE="Hey, my good boy… mommy is waiting for you~";

// ---- Mimi, drawn from the same shapes as the app icon ----
const O="#7a4424",F="#e89e52",T="#c47032",CR="#faecd4",PK="#e89696";
const el=(x,y,rx,ry,fill,line=true)=>`<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}" ${line?`stroke="${O}" stroke-width="10"`:""}/>`;
const p=(d,c,w)=>`<path d="${d}" stroke="${c}" stroke-width="${w}" fill="none" stroke-linecap="round"/>`;
const ear=(s,c)=>`<g class="ear ${c}"><path d="M${1024+s*225} 1460L${1024+s*262} 1125L${1024+s*60} 1335Z" fill="${F}" stroke="${O}" stroke-width="10"/><path d="M${1024+s*195} 1400L${1024+s*228} 1200L${1024+s*110} 1340Z" fill="${PK}"/></g>`;
const side=fn=>[-1,1].map(fn).join("");
const art=`<ellipse cx="1024" cy="1880" rx="420" ry="80" fill="#5a3b42"/><g class="body">${el(1024,1700,310,175,F)}
${p("M1300 1780Q1180 1900 820 1830",O,92)}${p("M1300 1780Q1180 1900 820 1830",F,70)}${ear(-1,"l")}${ear(1,"r")}${el(1024,1500,245,200,F)}
${[-62,0,62].map(x=>p(`M${1024+x} 1312L${1024+x*.7} 1390`,T,24)).join("")}
${side(s=>p(`M${1024+s*238} 1500L${1024+s*168} 1512M${1024+s*238} 1552L${1024+s*168} 1552`,T,20))}
${el(1024,1592,142,92,CR,false)}
<g class="asleep">${side(s=>p(`M${1024+s*105-48} 1495Q${1024+s*105} 1540 ${1024+s*105+48} 1495`,O,15))}</g>
<g class="awake">${side(s=>el(1024+s*105,1500,44,48,"#d9c25a")+`<ellipse class="pupil" cx="${1024+s*105}" cy="1502" rx="14" ry="36" fill="#1d130c"/>`)}</g>
<g class="tears">${side(s=>el(1024+s*125,1565,17,28,"#9fc3cf",false))}</g>
${side(s=>el(1024+s*165,1562,38,24,"#f0aa8c",false)+p(`M${1024+s*95} 1600L${1024+s*285} 1630M${1024+s*95} 1585L${1024+s*285} 1570`,"#fffaf0",6))}
<path d="M996 1548H1052L1024 1580Z" fill="${PK}" stroke="${O}" stroke-width="6"/>${p("M964 1594Q994 1640 1024 1594Q1054 1640 1084 1594",O,10)}
${side(s=>el(1024+s*105,1745,80,52,CR))}</g>`;

// ---- state ----
let uid=null,sched=[],timers=[],active=null,busy=false;
const key=()=>"everwhim:"+uid;
const id=e=>e[3]+"@"+e[1];
const state=e=>read(key(),{})[id(e)]||{};
const patch=(e,v)=>{const all=read(key(),{});all[id(e)]={...all[id(e)],...v};write(key(),all)};
const cfg=()=>({muted:false,vol:.3,...read("everwhim:settings",{})});
const setCfg=v=>{write("everwhim:settings",{...cfg(),...v});applyAudio()};
const mood=m=>$("mimi").setAttribute("class",m);
const later=(fn,ms)=>timers.push(setTimeout(fn,ms));
const current=now=>sched.find(e=>now>=at(e[1])&&now<at(e[2],24));

// ---- sound: only real files are used ----
const sound={music:null,swipe:null,voice:null};
async function loadAudio(){
  for(const[k,file]of[["music","mimis_midnight_nap_bg_music.wav"],["swipe","mimis_angry_paw_swipe.wav"],["voice","mommy_voice.wav"]]){
    try{const r=await fetch(file,{method:"HEAD"});
      if(r.ok&&/audio|octet/.test(r.headers.get("content-type")||"")){sound[k]=new Audio(file);if(k==="music")sound[k].loop=true}}catch(e){}
  }
  const missing=[!sound.music&&"music",!sound.swipe&&"paw swipe",!sound.voice&&"Mommy's voice"].filter(Boolean);
  $("audionote").textContent=missing.length?"Not added yet: "+missing.join(" and ")+" sound.":"";
  $("music").hidden=!sound.music;applyAudio();
}
function applyAudio(){const c=cfg();for(const a of[sound.music,sound.swipe,sound.voice])if(a){a.muted=c.muted;a.volume=c.vol}
  $("mute").textContent=c.muted?"Unmute sounds":"Mute sounds";$("vol").value=c.vol}
// One reminder sound at a time. If the phone blocks it, the latest one plays on the next tap.
let waiting=null;
function alarm(a){if(!a)return;for(const o of[sound.swipe,sound.voice])o&&o!==a&&o.pause();a.currentTime=0;
  a.play().catch(()=>{if(!waiting)addEventListener("click",()=>{const w=waiting;waiting=null;w.play().catch(()=>{})},{once:true});waiting=a})}

// ---- reminder ----
function card(text,buttons){
  const t=document.createElement("p");t.textContent=text;
  $("remind").replaceChildren(t,...buttons.map(([label,fn,main])=>{const b=document.createElement("button");b.type="button";b.textContent=label;if(main)b.className="main";b.onclick=fn;return b}));
  $("remind").hidden=false;
}
const done=e=>["I have changed my pfp",()=>{patch(e,{done:Date.now()});busy=false;mood("");tick()},true];
const info=e=>["Show my "+e[0]+" picture",()=>($("pic").hidden?$("list"):$("pic")).scrollIntoView({behavior:"smooth"})];
function watching(e){mood("watch");card("are you going to change your pfp???",[info(e),done(e)])}
function angry(e){
  busy=true;patch(e,{shown:Date.now()});mood("angry");
  alarm(sound.swipe);
  // If the 9:30 call was missed, Mommy speaks after the swipe
  if(!state(e).mom)later(()=>{if(!document.hidden&&!state(e).done){patch(e,{mom:Date.now()});alarm(sound.voice)}},6200);
  for(let n=0;n<3;n++)later(()=>{
    const ns="http://www.w3.org/2000/svg",svg=document.createElementNS(ns,"svg");
    svg.setAttribute("class","claw");svg.setAttribute("viewBox","0 0 100 100");svg.setAttribute("preserveAspectRatio","none");
    const x=[18,58,34][n],y=[14,30,52][n];
    for(let i=0;i<3;i++){const q=document.createElementNS(ns,"path");q.setAttribute("d",`M${x+i*9} ${y}q6 14 ${n===1?-16:18} 30`);q.setAttribute("pathLength","100");svg.append(q)}
    document.body.append(svg);$("app").classList.add("shake");
    later(()=>{svg.remove();$("app").classList.remove("shake")},600);
  },n*700);
  later(()=>card("Hmph. Your "+e[0]+" pfp is still waiting. Change it, please.",[
    ["okie",()=>{patch(e,{ack:"okie"});busy=false;watching(e)},true],
    ["noeps",()=>{patch(e,{ack:"noeps"});mood("sad");card("mimi waited for you... and this is what i get? 😿",[done(e)]);later(()=>{busy=false;mood("");tick()},5000)}]]),2100);
}
// one phone notification per stage
function notify(e,stage,body){
  if(!("Notification"in window)||Notification.permission!=="granted"||state(e)[stage]||!navigator.serviceWorker)return;
  patch(e,{[stage]:Date.now()});
  navigator.serviceWorker.ready.then(r=>r.showNotification("everwhim: "+e[0],{body,icon:"icon-192.png",tag:id(e)+stage,vibrate:[200,100,200]}));
}
function call(e){
  if(!document.hidden&&!state(e).mom){patch(e,{mom:Date.now()});alarm(sound.voice)}
  card(LINE,[info(e),done(e)]);
}

// ---- night scenery: decoration only, first match wins ----
const DECOR=[["*02-14","*02-14","#251519","#b5626f","leaf"],                               // Valentine's Day
 ["*12-27","*01-03","#10152a","#e6c877","spark"],["*12-01","*12-26","#101a1c","#eef0e6","snow"],
 ["2027-02-01","2027-02-18","#221412","#d9a04e","spark"],["2027-03-22","2027-04-06","#17211c","#d8b4bd","leaf"],
 ["*10-20","*11-01","#19141c","#d2782f","fog"],["2027-11-20","2027-11-29","#1f1812","#b8743a","leaf"]];
const NIGHTS=[["#141a16","#9aa58f","fog"],["#121822","#8fa6b5","rain"],["#161a24","#e8dfc0","spark"]];
function scenery(now){
  const iso=now.toLocaleDateString("en-CA"),md=iso.slice(5);
  const mine=current(now),hit=mine&&mine[3]==="bd"?[0,0,"#24161f","#d98aa0","spark"]:DECOR.find(([a,b])=>a[0]==="*"?(a.slice(1)<=b.slice(1)?md>=a.slice(1)&&md<=b.slice(1):md>=a.slice(1)||md<=b.slice(1)):iso>=a&&iso<=b);
  const[bg,dot,fx]=hit?hit.slice(2):NIGHTS[now.getDate()%3],s=$("sky");
  if(s.dataset.k===bg+fx)return;s.dataset.k=bg+fx;s.dataset.fx=fx;s.style.setProperty("--sky",bg);s.style.setProperty("--dot",dot);
  s.replaceChildren(...Array.from({length:18},(_,i)=>{const d=document.createElement("i");d.style.cssText=`left:${(i*37+7)%100}%;top:${fx==="spark"?(i*53)%90:0}%;animation-delay:-${(i*1.7)%15}s`;return d}));
}
const SCENES=["Mirelle reads by the lamp while Mimi naps on her shawl. “One more page,” she whispers. Mimi's ear says no.",
"Tea on the windowsill. Mirelle pours one cup, and Mimi inspects it very seriously.",
"Mirelle waters the night flowers. Mimi supervises from a warm stone.",
"Rain taps the glass. “Stay a while,” says Mirelle. Mimi was never leaving.",
"Mirelle tucks the blanket around Mimi. “Sleep well, little one.” A tiny purr answers.",
"They watch the stars. “That one is yours,” Mirelle says. Mimi yawns at it.",
"Mirelle drops her yarn. Mimi pretends not to notice, for almost a minute."];

// ---- one update loop ----
function tick(){
  const now=new Date();
  $("today").textContent=now.toLocaleDateString("en-IN",{weekday:"long",day:"numeric",month:"long",year:"numeric"});
  scenery(now);
  $("scene").textContent=SCENES[Math.floor(Date.UTC(now.getFullYear(),now.getMonth(),now.getDate())/864e5)%SCENES.length];
  if(!uid)return;
  const nx=sched.find(e=>at(e[1],DUE_HOUR)>now);
  if(nx){const m=Math.ceil((at(nx[1],DUE_HOUR)-now)/60000),d=Math.floor(m/1440),h=Math.floor(m%1440/60);
    $("count").textContent=(d?d+" days ":"")+h+" h "+m%60+" min";$("countfor").textContent="until "+nx[0]}
  else{$("count").textContent="No more changes";$("countfor").textContent=""}
  const e=current(now);
  if((e&&id(e))!==active){active=e?id(e):null;busy=false;timers.forEach(clearTimeout);timers=[];mood("");$("remind").hidden=true}
  if(!e||busy)return;
  const s=state(e),late=now-at(e[1],DUE_HOUR);
  if(s.done){card("Done. Your "+e[0]+" pfp is changed. ♡",[]);mood("");return}
  if(late>=GRACE)notify(e,"n60","Mimi is waiting for your new pfp.");
  else if(late>=CALL)notify(e,"n30",LINE);
  else if(late>=0)notify(e,"n0","Time to change your pfp.");
  if(late<CALL)card(e[0]+" is on. Change your pfp when you are ready.",[info(e),done(e)]);
  else if(late<GRACE)call(e);
  else if(document.hidden||(!s.shown&&$("home").hidden))return;
  else if(!s.shown)angry(e);
  else if(s.ack==="okie")watching(e);
  else card("Your "+e[0]+" pfp is still waiting.",[info(e),done(e)]);
}

$("mimi").innerHTML=art;
$("mimi").onclick=()=>{const m=$("mimi"),was=m.getAttribute("class")||"";if(was&&was!=="wake")return;
  mood("tap");later(()=>mood("wake"),500);later(()=>{if($("mimi").getAttribute("class")==="wake")mood("")},4000)};
$("mute").onclick=()=>setCfg({muted:!cfg().muted});
$("vol").oninput=e=>setCfg({vol:+e.target.value});
$("music").onclick=()=>{if(!sound.music)return;sound.music.paused?sound.music.play().catch(()=>{}):sound.music.pause();
  $("music").textContent=sound.music.paused?"Play Mimi's Midnight Nap":"Pause music"};
const label=r=>$("allow").textContent=r==="granted"?"Notifications are on":r==="denied"?"Notifications are blocked in phone settings":"Allow notifications";
if("Notification"in window)label(Notification.permission);
$("allow").onclick=()=>"Notification"in window?Notification.requestPermission().then(r=>{label(r);tick()}):($("allow").textContent="Not supported on this phone");
$("gear").onclick=()=>{const open=$("settings").hidden;$("settings").hidden=!open;$("home").hidden=open;
  $("gear").textContent=open?"← Back":"⚙ Settings";$("gear").setAttribute("aria-expanded",open);scrollTo(0,0);tick()};
document.addEventListener("visibilitychange",()=>{if("Notification"in window)label(Notification.permission);if(document.hidden)for(const a of[sound.swipe,sound.voice])a&&a.pause();tick()});
setInterval(tick,30000);
applyAudio();loadAudio();tick();

return{user(u,s){uid=u;sched=s;active=null;busy=false;timers.forEach(clearTimeout);timers=[];$("remind").hidden=true;mood("");if(!u&&sound.music)sound.music.pause();tick()},tick};
})();
