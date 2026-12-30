// The schedule lives here. Only someone who can edit these files (the owner) can change it.
// Everyone shares these holidays. Each person's birthday is slotted in from their own profile.
const BASE=[["New Year","2026-12-27","2027-01-03","ny","#8f7cf0"],["Lunar New Year","2027-02-01","2027-02-18","lny","#f0483a"],["Easter","2027-03-22","2027-04-06","ea","#57c79c"],["Halloween","2027-10-20","2027-11-01","hw","#f47a2a"],["Thanksgiving","2027-11-20","2027-11-29","tg","#c98a52"],["Christmas","2027-12-01","2027-12-26","xm","#e4525f"],["New Year","2027-12-27","2028-01-03","ny","#8f7cf0"]];
const S=[...BASE];
const $=i=>document.getElementById(i);
let bdName="Your Birthday";
const iso=t=>new Date(t).toISOString().slice(0,10);
// The birthday theme runs from the day before to the day after, and splits any holiday it lands in.
function setProfile(saved){
  const[name,md]=String(saved||"").split("|");
  bdName=name?name+"'s Birthday":"Your Birthday";$("uname").value=name||"";
  const ok=/^\d\d-\d\d$/.test(md||"");$("bday").value=ok?"2028-"+md:"";
  let list=[...BASE];
  if(ok)for(const y of[2027,2028]){
    const[m,day]=md.split("-"),t=Date.UTC(y,m-1,day),a=iso(t-864e5),b=iso(t+864e5);
    if(b<BASE[0][1]||a>BASE[BASE.length-1][2])continue;
    list=list.flatMap(e=>{if(e[2]<a||e[1]>b)return[e];const out=[];
      if(e[1]<a)out.push([e[0],e[1],iso(Date.parse(a)-864e5),e[3],e[4]]);
      if(e[2]>b)out.push([e[0],iso(Date.parse(b)+864e5),e[2],e[3],e[4]]);
      return out});
    list.push([bdName,a,b,"bd","#f26aa3"]);
  }
  S.splice(0,S.length,...list.sort((x,y)=>x[1]<y[1]?-1:1));
}
const say=t=>$("msg").textContent=t||"";
const d=s=>{const[y,m,a]=s.split("-");return Date.UTC(y,m-1,a)};
const f=s=>new Date(d(s)).toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric",timeZone:"UTC"});
const safe=u=>typeof u==="string"&&u.startsWith("data:image/jpeg;base64,")?u:"";
if("serviceWorker" in navigator)navigator.serviceWorker.register("sw.js");

if(!firebaseConfig.apiKey){say("Setup needed: the owner has to fill in config.js.")}else{
firebase.initializeApp(firebaseConfig);
const auth=firebase.auth(),db=firebase.firestore();
let me=null,pics={};
const doc=()=>db.collection("users").doc(me.uid);
const fail=e=>say(e.message);

$("auth").onsubmit=e=>{e.preventDefault();say("");
  const fn=e.submitter&&e.submitter.value==="in"?"signInWithEmailAndPassword":"createUserWithEmailAndPassword";
  auth[fn]($("email").value,$("pass").value).catch(fail)};
$("reset").onclick=()=>auth.sendPasswordResetEmail($("email").value).then(()=>say("Check your email for a reset link.")).catch(fail);
$("google").onclick=()=>auth.signInWithPopup(new firebase.auth.GoogleAuthProvider()).catch(fail);
$("out").onclick=()=>auth.signOut();

auth.onAuthStateChanged(async u=>{
  me=u;pics={};$("auth").hidden=!!u;$("app").hidden=!u;$("admin").hidden=true;$("account").hidden=!u;$("out").hidden=!u;$("users").replaceChildren();$("ig").value="";showIg("");
  setProfile(u&&u.displayName);
  if(!u){EW.user(null,S);return}
  $("who").textContent="Signed in as "+u.email;
  try{
    const p=await doc().get(),ig=(p.exists&&p.data().instagram)||"";
    await doc().set({email:u.email,instagram:ig});
    $("ig").value=ig;showIg(ig);
    (await doc().collection("pfps").get()).forEach(x=>pics[x.id]=safe(x.data().img));
    draw();EW.user(u.uid,S);
    $("admin").hidden=!(await db.collection("admins").doc(u.uid).get()).exists;
  }catch(e){fail(e)}
});

function showIg(n){const a=$("mine");a.hidden=!n;a.textContent="Open @"+n;a.href="https://www.instagram.com/"+encodeURIComponent(n)+"/"}
$("saveig").onclick=()=>{const n=$("ig").value.trim().replace(/^@/,"");
  if(!/^[A-Za-z0-9._]{0,30}$/.test(n))return say("That is not a valid Instagram username.");
  const name=$("uname").value.replace(/\|/g,"").trim().slice(0,30),saved=name+"|"+$("bday").value.slice(5);
  Promise.all([doc().set({email:me.email,instagram:n}),me.updateProfile({displayName:saved})]).then(()=>{showIg(n);setProfile(saved);draw();EW.tick();say("Saved.")}).catch(fail)};

async function upload(key,file){
  try{
    say("Saving...");
    const img=await createImageBitmap(file),c=document.createElement("canvas"),z=Math.min(img.width,img.height);
    c.width=c.height=600;
    c.getContext("2d").drawImage(img,(img.width-z)/2,(img.height-z)/2,z,z,0,0,600,600);
    let q=.85,url=c.toDataURL("image/jpeg",q);
    while(url.length>290000&&q>.3)url=c.toDataURL("image/jpeg",q-=.1);
    await doc().collection("pfps").doc(key).set({img:url});
    pics[key]=url;say("Saved.");draw();
  }catch(e){fail(e)}
}

function row(src,title,sub){
  const r=document.createElement("div");r.className="row";
  const i=document.createElement(src?"img":"span");if(src){i.src=src;i.alt=""}else i.className="ph";
  const t=document.createElement("div"),s=document.createElement("small");
  t.textContent=title;s.textContent=sub;t.append(s);r.append(i,t);return r;
}

function draw(){
  const n=new Date(),t=Date.UTC(n.getFullYear(),n.getMonth(),n.getDate());
  const cur=S.find(e=>t>=d(e[1])&&t<=d(e[2])),nx=S.find(e=>d(e[1])>t),e=cur||nx;
  if(e){
    document.documentElement.style.setProperty("--c",e[4]);
    $("tag").textContent=cur?"Your pfp for today":"No theme today. Coming next:";
    $("name").textContent=e[0];$("when").textContent=f(e[1])+" to "+f(e[2]);
    $("pic").hidden=!pics[e[3]];if(pics[e[3]])$("pic").src=pics[e[3]];
    $("hint").textContent=pics[e[3]]?"Press and hold the picture to save it.":"Add your picture for this theme below.";
  }else{$("name").textContent="Schedule finished";$("pic").hidden=true}
  $("next").textContent=nx?"Next change: "+nx[0]+" on "+f(nx[1]):"";
  const seen=new Set();
  const slots=S.filter(e=>!seen.has(e[3])&&seen.add(e[3]));
  if(!seen.has("bd"))slots.splice(2,0,[bdName,"","","bd","#f26aa3"]);
  $("list").replaceChildren(...slots.map(e=>{
    const dates=S.filter(x=>x[3]===e[3]).map(x=>f(x[1])+" to "+f(x[2])).join(", ")||"Set your date in Settings";
    const r=row(pics[e[3]],e[0],dates),l=document.createElement("label"),i=document.createElement("input");
    l.textContent=pics[e[3]]?"Change":"Add";i.type="file";i.accept="image/*";
    i.onchange=()=>i.files[0]&&upload(e[3],i.files[0]);
    l.append(i);r.append(l);return r}));
}
setInterval(()=>me&&draw(),60000);

$("ics").onclick=()=>{
  const today=new Date().toLocaleDateString("en-CA").replace(/-/g,"");
  const ev=S.filter(e=>e[1].replace(/-/g,"")>=today).flatMap(e=>{const day=e[1].replace(/-/g,"");
    return [["0900","Change Instagram pfp: "+e[0]],["0930","Hey, my good boy… mommy is waiting for you~"],["1000","Mimi is waiting for your new pfp"]]
      .map(([time,title])=>["BEGIN:VEVENT","UID:everwhim-"+day+"-"+time+"@everwhim","DTSTAMP:"+today+"T000000Z","DTSTART:"+day+"T"+time+"00","DURATION:PT5M","SUMMARY:"+title,"BEGIN:VALARM","ACTION:DISPLAY","DESCRIPTION:"+title,"TRIGGER:PT0M","END:VALARM","END:VEVENT"].join("\r\n"))});
  const a=document.createElement("a");
  a.href=URL.createObjectURL(new Blob([["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//everwhim//EN",...ev,"END:VCALENDAR"].join("\r\n")],{type:"text/calendar"}));
  a.download="everwhim.ics";a.click();
};

$("load").onclick=async()=>{
  try{
    const all=await db.collection("users").get(),out=[];
    for(const u of all.docs){
      const v=u.data(),box=row("",v.email,v.instagram?"@"+v.instagram:"No Instagram added");
      const imgs=await u.ref.collection("pfps").get(),strip=document.createElement("div");
      imgs.forEach(x=>{const i=document.createElement("img");i.src=safe(x.data().img);i.alt=x.id;i.style.cssText="width:48px;height:48px;border-radius:8px;margin:2px";strip.append(i)});
      const b=document.createElement("button");b.textContent="Delete data";
      b.onclick=async()=>{if(!confirm("Delete all saved data for "+v.email+"?"))return;
        try{for(const x of imgs.docs)await x.ref.delete();await u.ref.delete();box.remove();strip.remove()}catch(e){fail(e)}};
      box.append(b);out.push(box,strip);
    }
    const h=document.createElement("p");h.textContent=all.size+" user(s)";
    $("users").replaceChildren(h,...out);
  }catch(e){fail(e)}
};
}
