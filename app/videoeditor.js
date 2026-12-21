/* Country Motion - Video Editor (self-contained). Open with VideoEditor.open() */
(function(){
"use strict";
const $=(s,r)=>(r||document).querySelector(s),$$=(s,r)=>[...(r||document).querySelectorAll(s)];
const esc=t=>String(t).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),sleep=ms=>new Promise(r=>setTimeout(r,ms));
const nid=()=>"i"+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const OK_NAME=n=>/countrymotion/i.test(n)&&/\.(mp4|webm)$/i.test(n);   /* only Country Motion videos may be added */
const TRK=[{id:"v3",label:"Overlay 2",k:"v"},{id:"v2",label:"Overlay 1",k:"v"},{id:"v1",label:"Video",k:"v"},{id:"tx",label:"Text",k:"t"},{id:"a1",label:"Audio",k:"a"},{id:"a2",label:"Voice",k:"a"}];
const ZORD={v1:0,v2:1,v3:2,tx:3};
const TT=[["none","None"],["fade","Fade"],["slideL","Slide from left"],["slideR","Slide from right"],["slideU","Slide from top"],["slideD","Slide from bottom"],["zoomIn","Zoom in"],["zoomOut","Zoom out"],["wipeL","Wipe from left"],["wipeR","Wipe from right"],["spin","Spin"],["pop","Pop"],["blur","Blur in"],["type","Typewriter (text)"]];
const FONTS=["Trebuchet MS","Arial","Impact","Georgia","Comic Sans MS","Courier New","Segoe UI","Times New Roman"];
const RES={h:{540:[960,540],720:[1280,720],1080:[1920,1080],1440:[2560,1440]},v:{540:[540,960],720:[720,1280],1080:[1080,1920],1440:[1440,2560]}};

/* ---------------- storage (IndexedDB cm_ve) ---------------- */
let _db;const DB=()=>_db||(_db=new Promise((res,rej)=>{const r=indexedDB.open("cm_ve",1);r.onupgradeneeded=()=>{const d=r.result;["assets","projects","anim"].forEach(s=>d.objectStoreNames.contains(s)||d.createObjectStore(s,{keyPath:"id"}))};r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)}));
async function tx(store,mode,fn){const d=await DB();return new Promise((res,rej)=>{const t=d.transaction(store,mode),q=fn(t.objectStore(store));t.oncomplete=()=>res(q&&q.result);t.onerror=()=>rej(t.error)})}
const all=async s=>((await tx(s,"readonly",o=>o.getAll()))||[]);
const put=(s,r)=>tx(s,"readwrite",o=>o.put(r)),del=(s,id)=>tx(s,"readwrite",o=>o.delete(id)),get=(s,id)=>tx(s,"readonly",o=>o.get(id));
async function flagsDB(){return new Promise(res=>{try{const r=indexedDB.open("cm_flags");r.onsuccess=()=>{const d=r.result;if(!d.objectStoreNames.contains("f")){d.close();return res([])}const q=d.transaction("f").objectStore("f").getAll();q.onsuccess=()=>{d.close();res((q.result||[]).sort((a,b)=>b.time-a.time))};q.onerror=()=>res([])};r.onerror=()=>res([])}catch{res([])}})}
function probe(blob,isVideo){return new Promise(res=>{const u=URL.createObjectURL(blob),m=document.createElement(isVideo?"video":"audio");m.preload="metadata";m.muted=true;let done=0;const fin=o=>{if(done)return;done=1;URL.revokeObjectURL(u);res(o)};
 m.onerror=()=>fin({dur:0,w:0,h:0,thumb:""});m.onloadedmetadata=()=>{const dur=isFinite(m.duration)?m.duration:0;if(!isVideo)return fin({dur,w:0,h:0,thumb:""});m.currentTime=Math.min(.1,dur/2||0)};
 m.onseeked=()=>{try{const c=document.createElement("canvas");c.width=160;c.height=Math.max(1,Math.round(160*(m.videoHeight||9)/(m.videoWidth||16)));c.getContext("2d").drawImage(m,0,0,c.width,c.height);fin({dur:m.duration,w:m.videoWidth,h:m.videoHeight,thumb:c.toDataURL("image/jpeg",.6)})}catch{fin({dur:m.duration,w:m.videoWidth,h:m.videoHeight,thumb:""})}};
 setTimeout(()=>fin({dur:m.duration||0,w:m.videoWidth||0,h:m.videoHeight||0,thumb:""}),8000);m.src=u})}
/* every exported animation video is also kept here: the "animations folder" of the video editor */
async function keep(name,blob){try{if(!OK_NAME(name))return;const list=await all("anim");if(list.some(r=>r.name===name&&r.blob.size===blob.size))return;const p=await probe(blob,true);await put("anim",{id:"v"+nid(),name,time:Date.now(),blob,dur:p.dur,w:p.w,h:p.h,thumb:p.thumb})}catch(e){console.warn("keep",e)}}

/* ---------------- settings (Fish Audio) ---------------- */
const gs=k=>{try{if(typeof SET!=="undefined"&&SET[k]!=null)return SET[k]}catch{}try{return localStorage.getItem("cm_"+k)||""}catch{return""}};
const ss=(k,v)=>{try{if(typeof SET!=="undefined"){SET[k]=v;typeof saveSet==="function"&&saveSet()}}catch{}try{localStorage.setItem("cm_"+k,v)}catch{}};
const fishId=v=>{v=String(v||"").trim();const m=v.match(/[0-9a-f]{32}/i);return m?m[0].toLowerCase():v.replace(/[^\w-]/g,"")};
async function fishTTS(key,ref,text){if(window.desktop&&window.desktop.fishTTS){const r=await window.desktop.fishTTS({key,ref,text});if(!r||!r.ok)throw new Error(r&&r.error||"Fish Audio request failed");return new Uint8Array(r.data).buffer}
 const res=await fetch("https://api.fish.audio/v1/tts",{method:"POST",headers:{Authorization:"Bearer "+key,"Content-Type":"application/json",model:"s1"},body:JSON.stringify({text,reference_id:ref,format:"mp3",mp3_bitrate:128,normalize:true,latency:"normal"})});
 if(!res.ok)throw new Error("Fish Audio error "+res.status+(res.status==401?" (API key was rejected)":res.status==402?" (not enough Fish Audio credit)":""));return res.arrayBuffer()}

/* ---------------- state ---------------- */
let el,cv,g,P=null,sel=null,t=0,playing=false,pt0=0,pb0=0,pxs=80,dirty=false,undo=[],redo=[],exporting=false,raf=0,tab="anim",snapOn=true,toastT=0;
const AS={},MEDIA={},IMGS={};   /* asset cache, media elements, image elements */
const trackDefaults=()=>Object.fromEntries(TRK.map(r=>[r.id,{name:r.label,locked:false,hidden:false}]));
const newProject=(o)=>({id:null,name:"My video",orient:"h",res:720,fps:30,bg:"#000000",clips:[],tracks:trackDefaults(),...o});
function ensureTracks(){if(!P)return;P.tracks=P.tracks||{};TRK.forEach(r=>{const q=P.tracks[r.id]||{};P.tracks[r.id]={name:q.name||r.label,locked:!!q.locked,hidden:!!q.hidden}})}
const trackInfo=id=>(ensureTracks(),P.tracks[id]);
const projDur=()=>Math.max(1,...P.clips.map(c=>c.start+c.dur));
const dims=()=>RES[P.orient][P.res];
const clipBy=id=>P&&P.clips.find(c=>c.id===id);
function toast(m,bad){const e=$("#vest");if(!e)return;e.textContent=m;e.style.color=bad?"#ff8a80":"#9aa3b2";clearTimeout(toastT)}
const mark=()=>{dirty=true};
function snapU(){mark();undo.push(JSON.stringify(P));if(undo.length>60)undo.shift();redo=[]}
function restoreU(j){const s=JSON.parse(j);const id=P.id;P=s;P.id=id;ensureTracks();sel=P.clips.some(c=>c.id===sel)?sel:null;sizeCv();tlRender();insp();draw0()}
function doUndo(){if(!undo.length)return;redo.push(JSON.stringify(P));restoreU(undo.pop());mark()}
function doRedo(){if(!redo.length)return;undo.push(JSON.stringify(P));restoreU(redo.pop());mark()}

/* ---------------- assets ---------------- */
async function asset(id){if(AS[id])return AS[id];let rec=null;try{rec=id[0]=="a"&&id[1]==":"?await get("anim",id.slice(2)):await get("assets",id)}catch{}if(!rec)return null;
 return AS[id]={rec,url:URL.createObjectURL(rec.blob),dur:rec.dur||0,w:rec.w||0,h:rec.h||0,type:rec.type||"video"}}
function mediaEl(c){let m=MEDIA[c.id];if(m)return m;const a=AS[c.src];if(!a)return null;m=document.createElement(c.kind==="audio"?"audio":"video");m.src=a.url;m.preload="auto";m.playsInline=true;m.addEventListener("seeked",()=>{playing||draw0()});if(c.kind==="video")m.style.display="none";MEDIA[c.id]=m;return m}
function imgEl(c){let i=IMGS[c.src];if(i)return i;const a=AS[c.src];if(!a)return null;i=new Image;i.onload=()=>draw0();i.src=a.url;return IMGS[c.src]=i}
async function loadAll(){const ids=[...new Set(P.clips.map(c=>c.src).filter(Boolean))];await Promise.all(ids.map(asset));P.clips.forEach(c=>{if(c.kind==="video"||c.kind==="audio")mediaEl(c);else if(c.kind==="image")imgEl(c)});tlRender();draw0()}
function dropMedia(){for(const k in MEDIA){try{MEDIA[k].pause();MEDIA[k].removeAttribute("src");MEDIA[k].load()}catch{}delete MEDIA[k]}for(const k in IMGS)delete IMGS[k];for(const k in AS){try{URL.revokeObjectURL(AS[k].url)}catch{}delete AS[k]}}

/* ---------------- transitions ---------------- */
function tfx(type,p){const o={a:1,dx:0,dy:0,s:1,r:0,cl:null,bl:0,ty:1};if(p>=1||!type||type==="none")return o;p=clamp(p,0,1);const e=1-(1-p)*(1-p);
 switch(type){case"fade":o.a=p;break;case"slideL":o.dx=-(1-e);break;case"slideR":o.dx=1-e;break;case"slideU":o.dy=-(1-e);break;case"slideD":o.dy=1-e;break;
 case"zoomIn":o.s=.3+.7*e;o.a=p;break;case"zoomOut":o.s=1+(1-e)*1.2;o.a=p;break;case"wipeL":o.cl=[0,e];break;case"wipeR":o.cl=[1-e,1];break;
 case"spin":o.r=(1-e)*360;o.s=.2+.8*e;o.a=p;break;case"pop":o.s=p<.7?p/.7*1.15:1.15-.15*((p-.7)/.3);o.a=Math.min(1,p*3);break;case"blur":o.bl=(1-p)*20;o.a=p;break;case"type":o.ty=p;break}
 return o}
function mixFx(a,b){const cl=a.cl&&b.cl?[Math.max(a.cl[0],b.cl[0]),Math.min(a.cl[1],b.cl[1])]:a.cl||b.cl;return{a:a.a*b.a,dx:a.dx+b.dx,dy:a.dy+b.dy,s:a.s*b.s,r:a.r+b.r,cl,bl:a.bl+b.bl,ty:Math.min(a.ty,b.ty)}}
const fxAt=(c,tt)=>{const ti=c.tin&&c.tin.type!=="none"&&c.tin.dur>0?(tt-c.start)/c.tin.dur:1,to=c.tout&&c.tout.type!=="none"&&c.tout.dur>0?(c.start+c.dur-tt)/c.tout.dur:1;return mixFx(tfx(c.tin&&c.tin.type,ti),tfx(c.tout&&c.tout.type,to))};
function vol(c,tt){let v=c.mute?0:(c.vol==null?1:c.vol);if(c.fadeIn>0)v*=clamp((tt-c.start)/c.fadeIn,0,1);if(c.fadeOut>0)v*=clamp((c.start+c.dur-tt)/c.fadeOut,0,1);return v}

/* ---------------- drawing ---------------- */
function filt(c,k,extraBlur){const f=c.f||{},a=[];if(f.br!=null&&f.br!=1)a.push(`brightness(${f.br})`);if(f.ct!=null&&f.ct!=1)a.push(`contrast(${f.ct})`);if(f.sat!=null&&f.sat!=1)a.push(`saturate(${f.sat})`);if(f.hue)a.push(`hue-rotate(${f.hue}deg)`);if(f.gray)a.push(`grayscale(${f.gray})`);if(f.sep)a.push(`sepia(${f.sep})`);const bl=(f.bl||0)*k+(extraBlur||0)*k;if(bl>.1)a.push(`blur(${bl.toFixed(1)}px)`);return a.length?a.join(" "):"none"}
function textLines(c,vis){let s=String(c.text||"");if(vis<1)s=s.slice(0,Math.floor(s.length*vis));return s.split("\n")}
function drawClip(x,c,tt,W,H){const k=H/720,f=fxAt(c,tt);if(f.a<=0)return;let w,h,src=null;
 if(c.kind==="text"){x.font=`${c.bold?"bold ":""}${(c.fs||48)*k}px "${c.font||"Trebuchet MS"}",sans-serif`;const full=String(c.text||"").split("\n");w=Math.max(10,...full.map(l=>x.measureText(l).width));h=full.length*(c.fs||48)*k*1.2}
 else{if(c.kind==="video"){src=MEDIA[c.id];if(!src||!src.videoWidth)return;w=src.videoWidth;h=src.videoHeight}else{src=imgEl(c);if(!src||!src.naturalWidth)return;w=src.naturalWidth;h=src.naturalHeight}const fit=Math.min(W/w,H/h);w*=fit;h*=fit}
 x.save();x.globalAlpha=clamp((c.op==null?1:c.op)*f.a,0,1);x.translate(c.x*W+f.dx*W,c.y*H+f.dy*H);x.rotate(((c.rot||0)+f.r)*Math.PI/180);x.scale((c.sc||1)*f.s*(c.flip?-1:1),(c.sc||1)*f.s);
 if(f.cl){x.beginPath();x.rect(-w/2+f.cl[0]*w-2,-h/2-2,(f.cl[1]-f.cl[0])*w+4,h+4);x.clip()}
 if(c.kind==="text"){const L=textLines(c,f.ty),lh=(c.fs||48)*k*1.2,pad=(c.fs||48)*k*.35;x.textBaseline="middle";x.textAlign=c.align||"center";
  const ax=c.align==="left"?-w/2:c.align==="right"?w/2:0;
  if(c.box){x.fillStyle=c.boxc||"#000000aa";x.beginPath();x.roundRect?x.roundRect(-w/2-pad,-h/2-pad*.6,w+pad*2,h+pad*1.2,pad*.6):x.rect(-w/2-pad,-h/2-pad*.6,w+pad*2,h+pad*1.2);x.fill()}
  if(f.bl>.1)x.filter=`blur(${f.bl*k}px)`;
  L.forEach((l,i)=>{const y=-h/2+lh*(i+.5);if(c.sw>0){x.lineJoin="round";x.lineWidth=c.sw*k;x.strokeStyle=c.sc2||"#000000";x.strokeText(l,ax,y)}x.fillStyle=c.color||"#ffffff";x.fillText(l,ax,y)})}
 else{x.filter=filt(c,k,f.bl);try{x.drawImage(src,-w/2,-h/2,w,h)}catch{}}
 x.restore();x.filter="none"}
function render(x,tt,W,H){x.setTransform(1,0,0,1,0,0);x.filter="none";x.globalAlpha=1;x.fillStyle=P.bg||"#000";x.fillRect(0,0,W,H);
 const cs=P.clips.filter(c=>c.kind!=="audio"&&!trackInfo(c.track).hidden&&tt>=c.start-1e-6&&tt<c.start+c.dur).sort((a,b)=>(ZORD[a.track]-ZORD[b.track])||(a.start-b.start));cs.forEach(c=>drawClip(x,c,tt,W,H))}
function draw0(){if(!cv||!P||exporting)return;render(g,t,cv.width,cv.height);const tm=$("#vetm");tm&&(tm.textContent=fmt(t)+" / "+fmt(projDur()));movePH()}
const fmt=s=>{s=Math.max(0,s);const m=Math.floor(s/60),r=s-m*60;return m+":"+(r<10?"0":"")+r.toFixed(2)}

/* ---------------- playback ---------------- */
function syncMedia(tt,play){for(const c of P.clips){if(c.kind!=="video"&&c.kind!=="audio")continue;const m=MEDIA[c.id];if(!m)continue;const on=!trackInfo(c.track).hidden&&tt>=c.start&&tt<c.start+c.dur;
  if(on){const want=(c.in||0)+(tt-c.start)*(c.speed||1);m.playbackRate=clamp(c.speed||1,.0625,16);m.volume=clamp(vol(c,tt),0,1);
   if(play){if(m.paused){try{m.currentTime=want}catch{}m.play().catch(()=>{})}else if(Math.abs(m.currentTime-want)>.35)try{m.currentTime=want}catch{}}
   else{m.pause();if(Math.abs(m.currentTime-want)>.03)try{m.currentTime=want}catch{}}}
  else if(!m.paused)m.pause()}}
function setT(v,keep){t=clamp(v,0,projDur());if(!playing)syncMedia(t,false);draw0();if(!keep)scrollTo()}
function play(){if(playing||exporting)return;if(t>=projDur()-.01)t=0;playing=true;pt0=performance.now();pb0=t;$("#vepl").textContent="⏸";syncMedia(t,true);loop()}
function pause(){if(!playing)return;playing=false;cancelAnimationFrame(raf);$("#vepl").textContent="▶";P.clips.forEach(c=>{const m=MEDIA[c.id];m&&m.pause()});draw0()}
function loop(){raf=requestAnimationFrame(()=>{if(!playing)return;t=pb0+(performance.now()-pt0)/1000;if(t>=projDur()){t=projDur();pause();return}syncMedia(t,true);draw0();loop()})}

/* ---------------- clips ---------------- */
function mk(kind,track,o){return{id:nid(),kind,track,start:0,dur:3,in:0,speed:1,vol:1,fadeIn:0,fadeOut:0,x:.5,y:.5,sc:1,rot:0,op:1,flip:0,f:{},tin:{type:"none",dur:.5},tout:{type:"none",dur:.5},...o}}
const free=(tr,s,d,ex)=>!P.clips.some(c=>c.track===tr&&c.id!==ex&&c.start<s+d-1e-6&&c.start+c.dur>s+1e-6);
function pickTrack(order,s,d){return order.find(tr=>free(tr,s,d))||order[0]}
async function addVideo(rec){const a=await asset("a:"+rec.id);if(!a)return;const d=a.dur||rec.dur||5,tr=pickTrack(["v1","v2","v3"],t,d);snapU();const c=mk("video",tr,{start:t,dur:d,src:"a:"+rec.id,name:rec.name.replace(/\.CountryMotion\.\w+$/i,""),sc:tr==="v1"?1:.5});if(tr!=="v1"){c.x=.72;c.y=.3}P.clips.push(c);mediaEl(c);sel=c.id;pushed(c)}
async function addImage(rec){const a=await asset(rec.id);if(!a)return;const tr=pickTrack(["v2","v3","v1"],t,4);snapU();const c=mk("image",tr,{start:t,dur:4,src:rec.id,name:rec.name,sc:tr==="v1"?1:.5});imgEl(c);P.clips.push(c);sel=c.id;pushed(c)}
async function addAudio(rec,tr){const a=await asset(rec.id);if(!a)return;const d=a.dur||rec.dur||3;tr=tr||pickTrack(["a1","a2"],t,d);snapU();const c=mk("audio",tr,{start:t,dur:d,src:rec.id,name:rec.name});mediaEl(c);P.clips.push(c);sel=c.id;pushed(c)}
function addText(kind){const T={title:{text:"Your title",fs:96,bold:1,y:.5,sw:6},sub:{text:"Subtitle",fs:56,bold:0,y:.62,sw:4},lower:{text:"Name\nRole",fs:44,bold:1,x:.28,y:.82,box:1,align:"left"},cap:{text:"Caption text",fs:44,bold:1,y:.88,box:1}}[kind]||{text:"Text"};snapU();const c=mk("text",pickTrack(["tx"],t,3),{start:t,dur:3,name:"Text",color:"#ffffff",font:"Trebuchet MS",tin:{type:"fade",dur:.4},tout:{type:"fade",dur:.4},...T});P.clips.push(c);sel=c.id;pushed(c)}
function pushed(c){tlRender();insp();draw0();toast("Added "+(c.name||c.kind)+" at "+fmt(c.start))}
function delClip(id){const c=clipBy(id);if(!c)return;snapU();const m=MEDIA[c.id];if(m){m.pause();delete MEDIA[c.id]}P.clips=P.clips.filter(x=>x.id!==id);sel=null;tlRender();insp();draw0()}
function dupClip(id){const c=clipBy(id);if(!c)return;snapU();const n=JSON.parse(JSON.stringify(c));n.id=nid();n.start=c.start+c.dur;if(!free(n.track,n.start,n.dur))n.track=pickTrack(TRK.filter(r=>r.k===TRK.find(q=>q.id===c.track).k).map(r=>r.id),n.start,n.dur);if(n.kind==="video"||n.kind==="audio")mediaEl(n);P.clips.push(n);sel=n.id;tlRender();insp();draw0()}
function splitAt(){const list=sel?[clipBy(sel)]:P.clips.filter(c=>t>c.start+.05&&t<c.start+c.dur-.05);const cs=list.filter(c=>c&&t>c.start+.05&&t<c.start+c.dur-.05);if(!cs.length)return toast("Move the playhead over a clip to split it.",1);snapU();
 cs.forEach(c=>{const n=JSON.parse(JSON.stringify(c)),d=t-c.start;n.id=nid();n.start=t;n.dur=c.dur-d;n.in=(c.in||0)+d*(c.speed||1);n.tin={type:"none",dur:.5};c.dur=d;c.tout={type:"none",dur:.5};c.fadeOut=0;n.fadeIn=0;if(n.kind==="video"||n.kind==="audio")mediaEl(n);P.clips.push(n)});tlRender();draw0();toast("Split at "+fmt(t))}

/* ---------------- timeline ---------------- */
const LW=78,RH=44;
function tlRender(){const inn=$("#vein");if(!inn||!P)return;const D=Math.max(projDur()+6,66);inn.style.width=(LW+D*pxs)+"px";inn.style.height=(22+TRK.length*RH)+"px";
 let h=`<div class=veru id=veru>`;const step=pxs>=160?.5:pxs>=60?1:pxs>=30?5:10;for(let s=0;s<=D;s+=step){h+=`<span style="left:${LW+s*pxs}px">${Math.floor(s/60)}:${String(Math.floor(s%60)).padStart(2,"0")}</span>`}h+=`</div>`;
 TRK.forEach((r,i)=>{const q=trackInfo(r.id);h+=`<div class="verow${q.hidden?" muted":""}" data-tr=${r.id} style="top:${22+i*RH}px;height:${RH}px"><div class=velab title="Double-click to rename"><button class=trctl data-track=${r.id} data-tra=visible title="${q.hidden?"Show":"Hide"} track">${q.hidden?"◌":"◉"}</button><button class=trctl data-track=${r.id} data-tra=locked title="${q.locked?"Unlock":"Lock"} track">${q.locked?"🔒":"🔓"}</button><span data-track=${r.id} data-tra=rename>${esc(q.name)}</span></div>`;
  P.clips.filter(c=>c.track===r.id).forEach(c=>{const a=AS[c.src],bad=c.src&&!a&&c.kind!=="text",bg=c.kind==="image"&&a?`background-image:url(${a.url});background-size:auto 100%`:"";
   h+=`<div class="vcl k-${c.kind}${c.id===sel?" on":""}${bad?" bad":""}" data-id=${c.id} style="left:${LW+c.start*pxs}px;width:${Math.max(8,c.dur*pxs)}px;${bg}"><i class=lh></i><span>${esc(c.kind==="text"?String(c.text||"").split("\n")[0]:c.name||c.kind)}</span><i class=rh></i></div>`});h+=`</div>`});
 h+=`<div class=veph id=veph></div>`;inn.innerHTML=h;movePH()}
function movePH(){const p=$("#veph");if(p)p.style.left=(LW+t*pxs)+"px"}
function scrollTo(){const sc=$("#vesc");if(!sc||!playing)return;const x=LW+t*pxs;if(x>sc.scrollLeft+sc.clientWidth-40||x<sc.scrollLeft+LW)sc.scrollLeft=Math.max(0,x-sc.clientWidth/3)}
let drag=null,rq=0;
const edges=(ex)=>{const e=[0,t];P.clips.forEach(c=>{if(c.id!==ex){e.push(c.start,c.start+c.dur)}});return e};
function tlDown(e){if(e.target.closest("[data-tra]"))return;const cl=e.target.closest(".vcl");
 if(!cl){if(e.target.closest("#veru")||e.target.closest(".verow")){const sc=$("#vesc"),r=sc.getBoundingClientRect();setT((e.clientX-r.left+sc.scrollLeft-LW)/pxs,1);const mv=ev=>setT((ev.clientX-r.left+sc.scrollLeft-LW)/pxs,1),up=()=>{removeEventListener("pointermove",mv);removeEventListener("pointerup",up)};addEventListener("pointermove",mv);addEventListener("pointerup",up);sel=null;tlRender();insp()}return}
 e.preventDefault();const c=clipBy(cl.dataset.id);if(!c)return;if(trackInfo(c.track).locked)return toast("Unlock this track before editing its clips.",1);if(sel!==c.id){sel=c.id;insp()}snapU();
 drag={id:c.id,mode:e.target.classList.contains("lh")?"l":e.target.classList.contains("rh")?"r":"m",x0:e.clientX,s0:c.start,i0:c.in||0,d0:c.dur,tr0:c.track,moved:0};tlRender();
 addEventListener("pointermove",tlMove);addEventListener("pointerup",tlUp)}
function tlMove(e){if(!drag)return;const c=clipBy(drag.id);if(!c)return;drag.moved=1;const dx=(e.clientX-drag.x0)/pxs,sp=c.speed||1,th=8/pxs,E=snapOn?edges(c.id):[],a=AS[c.src],maxSrc=(c.kind==="video"||c.kind==="audio")&&a&&a.dur?a.dur:Infinity;
 const sn=v=>{if(!snapOn)return v;let b=v,bd=th;E.forEach(q=>{if(Math.abs(q-v)<bd){bd=Math.abs(q-v);b=q}});return b};
 if(drag.mode==="m"){let s=Math.max(0,drag.s0+dx);const s1=sn(s),s2=sn(s+c.dur)-c.dur;s=Math.abs(s1-s)<=Math.abs(s2-s)?s1:s2;c.start=Math.max(0,s);
  const row=(document.elementFromPoint(e.clientX,e.clientY)||{}).closest&&document.elementFromPoint(e.clientX,e.clientY).closest(".verow");
  if(row){const r=TRK.find(q=>q.id===row.dataset.tr),ok=c.kind==="audio"?r.k==="a":c.kind==="text"?r.k==="t":r.k==="v";if(ok&&!trackInfo(r.id).locked)c.track=r.id}}
 else if(drag.mode==="r"){let d=sn(drag.s0+drag.d0+dx)-drag.s0;d=Math.max(.1,d);d=Math.min(d,(maxSrc-drag.i0)/sp);c.dur=d}
 else{let d=sn(drag.s0+dx)-drag.s0;d=clamp(d,-drag.s0,drag.d0-.1);if(drag.i0+d*sp<0)d=-drag.i0/sp;c.start=drag.s0+d;c.in=drag.i0+d*sp;c.dur=drag.d0-d}
 if(!rq){rq=requestAnimationFrame(()=>{rq=0;tlRender();draw0()})}}
function tlUp(){removeEventListener("pointermove",tlMove);removeEventListener("pointerup",tlUp);if(drag&&!drag.moved)undo.pop();drag=null;tlRender();insp();syncMedia(t,false);draw0()}

/* ---------------- inspector ---------------- */
const gp=(o,k)=>k.split(".").reduce((a,b)=>a==null?a:a[b],o),sp=(o,k,v)=>{const ks=k.split(".");let a=o;ks.slice(0,-1).forEach(q=>a=a[q]=a[q]||{});a[ks[ks.length-1]]=v};
const R_=(l,k,a,b,s,d,o)=>`<label>${l}<span class=vv></span><input type=range data-k="${k}" min=${a} max=${b} step=${s} data-d=${d}></label>`;
const N_=(l,k,s)=>`<label>${l}<input type=number data-k="${k}" step=${s||.1} style="width:84px"></label>`;
const S_=(l,k,opts)=>`<label>${l}<select data-k="${k}">${opts.map(o=>`<option value="${o[0]}">${o[1]}</option>`).join("")}</select></label>`;
const C_=(l,k)=>`<label>${l}<input type=color data-k="${k}"></label>`,K_=(l,k)=>`<label><input type=checkbox data-k="${k}"> ${l}</label>`;
function insp(){const d=$("#veside");if(!d||!P)return;const c=sel&&clipBy(sel);let h="";
 if(!c){const[W,H]=dims();h=`<h4>Project</h4><label>Name<input data-p=name value="${esc(P.name)}" maxlength=40 style="width:140px"></label>
 <label>Shape<select data-p=orient><option value=h ${P.orient=="h"?"selected":""}>Horizontal (16:9)</option><option value=v ${P.orient=="v"?"selected":""}>Vertical (9:16)</option></select></label>
 <label>Quality<select data-p=res>${[540,720,1080,1440].map(r=>`<option value=${r} ${P.res==r?"selected":""}>${r}p</option>`).join("")}</select></label>
 <label>Frame rate<select data-p=fps>${[24,30,60].map(r=>`<option value=${r} ${P.fps==r?"selected":""}>${r} fps</option>`).join("")}</select></label>
 <label>Background<input type=color data-p=bg value="${P.bg}"></label><p class=h>${W} x ${H}, length ${fmt(projDur())}. Click a clip on the timeline to edit it.</p>
 <h4>Fish Audio voice</h4><label>API key<input type=password data-s=fka value="${esc(gs("fka"))}" placeholder="Fish Audio API key" style="width:150px"></label><label>Voice ID<input data-s=fkv value="${esc(gs("fkv"))}" placeholder="Voice ID" style="width:150px"></label>
 <p class=h>Add a Text clip, select it and press "Generate voice". Shared with the animation editor's Fish Audio settings.</p>`}
 else{const vis=c.kind==="video"||c.kind==="image"||c.kind==="text",med=c.kind==="video"||c.kind==="audio";
  h=`<h4>${c.kind[0].toUpperCase()+c.kind.slice(1)} clip</h4><div class=r><button data-act=split>Split</button><button data-act=dup>Duplicate</button><button data-act=del>Delete</button></div>`+N_("Start (s)","start")+N_("Length (s)","dur");
  if(c.kind==="text")h+=`<label>Text<textarea data-k=text rows=3 style="width:100%">${esc(c.text||"")}</textarea></label>`+S_("Font","font",FONTS.map(f=>[f,f]))+R_("Size","fs",12,200,1,0)+C_("Colour","color")+K_("Bold","bold")+S_("Align","align",[["center","Centre"],["left","Left"],["right","Right"]])+K_("Background box","box")+C_("Box colour","boxc")+R_("Outline","sw",0,20,1,0)+C_("Outline colour","sc2")+`<h4>Fish Audio voice</h4><label>API key<input type=password data-s=fka value="${esc(gs("fka"))}" placeholder="Fish Audio API key" style="width:150px"></label><label>Voice ID<input data-s=fkv value="${esc(gs("fkv"))}" placeholder="Voice ID" style="width:150px"></label><div class=r><button data-act=tts class=pri>🎤 Generate voice</button></div><p class=h id=vetts>Speaks this text with Fish Audio and adds it on the Voice track.</p>`;
  if(vis)h+=`<h4>Position</h4>`+R_("X","x",-.5,1.5,.005,2)+R_("Y","y",-.5,1.5,.005,2)+R_("Scale","sc",.05,4,.01,2)+R_("Turn","rot",-180,180,1,0)+R_("Opacity","op",0,1,.01,2)+K_("Flip","flip")+`<div class=r><button data-act=center>Centre</button><button data-act=fit>Reset</button></div>`;
  if(med)h+=`<h4>Sound and speed</h4>`+R_("Volume","vol",0,2,.01,2)+K_("Mute","mute")+R_("Fade in (s)","fadeIn",0,5,.05,2)+R_("Fade out (s)","fadeOut",0,5,.05,2)+(c.kind==="video"?"":"")+R_("Speed","speed",.25,4,.05,2)+`<p class=h>Speed also changes the pitch of the sound.</p>`;
  if(c.kind==="video"||c.kind==="image")h+=`<h4>Look</h4>`+R_("Brightness","f.br",0,2,.01,2)+R_("Contrast","f.ct",0,2,.01,2)+R_("Colour","f.sat",0,3,.01,2)+R_("Hue","f.hue",-180,180,1,0)+R_("Black and white","f.gray",0,1,.01,2)+R_("Sepia","f.sep",0,1,.01,2)+R_("Blur","f.bl",0,30,.5,1);
  if(vis)h+=`<h4>Transitions</h4>`+S_("In","tin.type",TT.filter(x=>c.kind==="text"||x[0]!=="type"))+R_("In length (s)","tin.dur",.1,3,.05,2)+S_("Out","tout.type",TT.filter(x=>c.kind==="text"||x[0]!=="type"))+R_("Out length (s)","tout.dur",.1,3,.05,2)+`<p class=h>Overlap two clips to make a cross-fade, slide or wipe between them.</p>`;
  if(c.kind==="audio")h+=""}
 d.innerHTML=h;fill()}
const DEF={vol:1,speed:1,sc:1,op:1,"f.br":1,"f.ct":1,"f.sat":1,"f.hue":0,"f.gray":0,"f.sep":0,"f.bl":0,fadeIn:0,fadeOut:0,rot:0,sw:0,fs:48,x:.5,y:.5};
function fill(){const c=sel&&clipBy(sel);if(!c)return;$$("#veside [data-k]").forEach(i=>{let v=gp(c,i.dataset.k);if(v==null)v=DEF[i.dataset.k];if(i.type==="checkbox")i.checked=!!v;else if(i.type==="color"){i.value=/^#[0-9a-f]{6}$/i.test(v||"")?v:(i.dataset.k==="boxc"?"#000000":i.dataset.k==="sc2"?"#000000":"#ffffff")}else if(v!=null)i.value=v;
  const s=i.previousElementSibling;if(s&&s.className==="vv"&&v!=null)s.textContent=(+v).toFixed(+i.dataset.d||0)})}
let sn1=0;
function inspInput(e){const i=e.target;if(i.dataset.p){const k=i.dataset.p;if(!sn1){snapU();sn1=1}let v=i.value;if(k==="res"||k==="fps")v=+v;P[k]=v;if(k==="orient"||k==="res"){sizeCv();insp()}if(k==="fps"||k==="name")mark();draw0();return}
 if(i.dataset.s){ss(i.dataset.s,i.value.trim());return}
 const c=sel&&clipBy(sel);if(!c||!i.dataset.k)return;if(!sn1){snapU();sn1=1}const k=i.dataset.k;let v=i.type==="checkbox"?(i.checked?1:0):i.type==="range"||i.type==="number"?+i.value:i.value;
 if(k==="dur"){const a=AS[c.src];if((c.kind==="video"||c.kind==="audio")&&a&&a.dur)v=Math.min(v,(a.dur-(c.in||0))/(c.speed||1));v=Math.max(.1,v)}if(k==="start")v=Math.max(0,v);
 sp(c,k,v);if(k==="speed"&&(c.kind==="video"||c.kind==="audio")){const a=AS[c.src];if(a&&a.dur)c.dur=Math.min(c.dur,(a.dur-(c.in||0))/c.speed)}
 const s=i.previousElementSibling;if(s&&s.className==="vv")s.textContent=(+v).toFixed(+i.dataset.d||0);
 if(k==="text"||k==="start"||k==="dur"||k==="speed"||k==="track")tlRender();if(k==="speed"||k==="dur")fill();syncMedia(t,false);draw0()}

async function genTTS(){const c=sel&&clipBy(sel),m=$("#vetts"),b=$('[data-act=tts]');if(!c||c.kind!=="text")return;const say=(s,bad)=>{if(m){m.textContent=s;m.style.color=bad?"#ff8a80":""}};
 const key=gs("fka").trim(),ref=fishId(gs("fkv")),text=String(c.text||"").replace(/\s+/g," ").trim();if(!key)return say("Paste your Fish Audio API key above first.",1);if(!ref)return say("Paste your Fish Audio voice ID above first.",1);if(!text)return say("This text clip is empty.",1);
 b.disabled=true;say("Generating voice...");try{const ab=await fishTTS(key,ref,text),ac=new(window.AudioContext||window.webkitAudioContext)();let buf;try{buf=await ac.decodeAudioData(ab.slice(0))}catch{throw new Error("Fish Audio sent audio this app could not decode.")}ac.close&&ac.close();
  const rec={id:"s"+nid(),name:"Voice - "+text.slice(0,28),type:"audio",blob:new Blob([ab],{type:"audio/mpeg"}),dur:buf.duration,time:Date.now()};await put("assets",rec);await asset(rec.id);
  snapU();const a=mk("audio",pickTrack(["a2","a1"],c.start,buf.duration),{start:c.start,dur:buf.duration,src:rec.id,name:rec.name});mediaEl(a);P.clips.push(a);if(c.dur<buf.duration)c.dur=Math.round((buf.duration+.2)*100)/100;tlRender();insp();say("Voice added on the Voice track.");fillBin()}catch(err){say(err.message||String(err),1)}finally{b.disabled=false}}

/* ---------------- media bin ---------------- */
async function fillBin(){const d=$("#vebin");if(!d)return;$$("#vetabs button").forEach(b=>b.classList.toggle("on",b.dataset.tab==tab));let h="";
 if(tab==="anim"){const l=(await all("anim")).sort((a,b)=>b.time-a.time);h=`<button class=pri data-bin=addvid style="width:100%">＋ Add video file...</button><p class=h>Only videos exported by Country Motion (named <b>Name.CountryMotion.mp4</b>) can be added. Every video you export from the animation editor or this editor also appears below automatically.</p><div class=vgrid>${l.map(r=>`<div class=vit data-vid="${r.id}" title="Click to add at the playhead"><img src="${r.thumb||""}" alt=""><span>${esc(r.name.replace(/\.CountryMotion\.\w+$/i,""))}</span><small>${r.dur?fmt(r.dur):""}</small><button class=x data-vdel="a:${r.id}" title="Remove from library">&times;</button></div>`).join("")||"<p class=h>No videos yet. Export an animation, or add a file.</p>"}</div>`}
 else if(tab==="photo"){const l=(await all("assets")).filter(r=>r.type==="image").sort((a,b)=>b.time-a.time);const urls=l.map(r=>URL.createObjectURL(r.blob));h=`<div class=r><button class=pri data-bin=addimg>＋ Photo...</button><button data-bin=addflag>🏳️ Custom flag...</button></div><div class=vgrid>${l.map((r,i)=>`<div class=vit data-img="${r.id}"><img src="${urls[i]}" alt=""><span>${esc(r.name)}</span><button class=x data-vdel="${r.id}" title="Remove">&times;</button></div>`).join("")||"<p class=h>Import a photo, or pick a flag you made in the Flag editor.</p>"}</div>`}
 else if(tab==="audio"){const l=(await all("assets")).filter(r=>r.type==="audio").sort((a,b)=>b.time-a.time);h=`<button class=pri data-bin=addaud style="width:100%">＋ Audio file...</button><div class=vgrid>${l.map(r=>`<div class=vit data-aud="${r.id}"><div class=vico>🎵</div><span>${esc(r.name)}</span><small>${r.dur?fmt(r.dur):""}</small><button class=x data-vdel="${r.id}" title="Remove">&times;</button></div>`).join("")||"<p class=h>Add music or sound effects. Voices you generate appear here too.</p>"}</div>`}
 else h=`<div class=vgrid><div class=vit data-txt=title><div class=vico style="font-size:26px;font-weight:900">Aa</div><span>Title</span></div><div class=vit data-txt=sub><div class=vico style="font-size:20px">Aa</div><span>Subtitle</span></div><div class=vit data-txt=lower><div class=vico style="font-size:16px">▭</div><span>Lower third</span></div><div class=vit data-txt=cap><div class=vico style="font-size:16px">▬</div><span>Caption</span></div></div><p class=h>Select a text clip to change its words, font, colours and transitions. Use Generate voice to make it speak with Fish Audio.</p>`;
 d.innerHTML=h}
async function importFiles(files,type){for(const f of files){
 if(type==="video"){if(!OK_NAME(f.name)){toast("\""+f.name+"\" was not added. Only videos exported by Country Motion (named like Name.CountryMotion.mp4) can be added.",1);continue}
  const list=await all("anim");if(list.some(r=>r.name===f.name&&r.blob.size===f.size)){toast("That video is already in your library.");continue}await keep(f.name,f);toast("Added "+f.name+" to your library.")}
 else if(type==="image"){if(!/^image\//.test(f.type)&&!/\.svg$/i.test(f.name)){toast("That is not a picture.",1);continue}await put("assets",{id:"p"+nid(),name:f.name.replace(/\.[^.]+$/,""),type:"image",blob:f,time:Date.now()})}
 else if(type==="audio"){if(!/^audio\//.test(f.type)&&!/\.(mp3|wav|ogg|m4a|aac|flac)$/i.test(f.name)){toast("That is not an audio file.",1);continue}const p=await probe(f,false);await put("assets",{id:"s"+nid(),name:f.name.replace(/\.[^.]+$/,""),type:"audio",blob:f,dur:p.dur,time:Date.now()})}}
 fillBin()}
function pickFile(accept,type,multi){const i=document.createElement("input");i.type="file";i.accept=accept;i.multiple=!!multi;i.onchange=()=>importFiles([...i.files],type);i.click()}
async function pickFlag(){const l=await flagsDB(),m=document.createElement("div");m.className="vemod";m.innerHTML=`<div><button class=cl>Close</button><h3>Add a custom made flag</h3><div class=vgrid>${l.map(r=>`<div class=vit data-fl="${esc(r.id)}"><img src="${r.thumb}" alt=""><span>${esc(r.name)}</span></div>`).join("")||"<p class=h>No saved flags yet. Make one in the Flag editor and press Save.</p>"}</div></div>`;
 m.onclick=async e=>{if(e.target===m||e.target.classList.contains("cl"))return m.remove();const c=e.target.closest("[data-fl]");if(!c)return;const r=l.find(x=>String(x.id)===c.dataset.fl);m.remove();if(!r)return;const bl=await (await fetch(r.img)).blob();const rec={id:"p"+nid(),name:r.name,type:"image",blob:bl,time:Date.now()};await put("assets",rec);fillBin();addImage(rec)};
 m.addEventListener("keydown",e=>e.stopPropagation());el.append(m)}

/* ---------------- export ---------------- */
async function exportVideo(){if(exporting)return;pause();if(!P.clips.length)return toast("Add something to the timeline first.",1);
 if(!window.VideoEncoder||!window.VideoFrame||!window.Mp4Muxer)return toast("This device cannot export video (needs WebCodecs).",1);
 await loadAll();const[W,H]=dims(),fps=P.fps,total=projDur(),N=Math.max(1,Math.round(total*fps)),bps=Math.round(W*H*fps*.14);
 let vc=null;for(const cc of["avc1.640034","avc1.640028","avc1.4d0028","vp09.00.50.08"]){try{const s=await VideoEncoder.isConfigSupported({codec:cc,width:W,height:H,bitrate:bps,framerate:fps});if(s&&s.supported){vc=cc;break}}catch{}}
 if(!vc)return toast("No video encoder is available for "+W+"x"+H+". Try a lower quality.",1);
 const box=document.createElement("div");box.className="vemod";box.innerHTML=`<div style="width:min(420px,100%)"><h3>Exporting video</h3><div class=vbar><i id=vebar></i></div><p class=h id=veexs>Preparing audio...</p><button class=cl id=vecan style="float:none">Cancel</button></div>`;el.append(box);
 let cancel=false;$("#vecan").onclick=()=>cancel=true;const say=s=>{const e=$("#veexs");e&&(e.textContent=s)};exporting=true;
 let venc=null,aenc=null,ok=false;
 try{
  /* audio mix */
  const au=P.clips.filter(c=>(c.kind==="audio"||c.kind==="video")&&AS[c.src]&&!c.mute&&(c.vol==null||c.vol>0));let mix=null;
  if(au.length&&window.OfflineAudioContext&&window.AudioEncoder){const SR=48000,oc=new OfflineAudioContext(2,Math.ceil(total*SR),SR),dc=new(window.AudioContext||window.webkitAudioContext)(),cache={};
   for(const c of au){if(cancel)break;try{const a=AS[c.src];if(!cache[c.src])cache[c.src]=await dc.decodeAudioData(await a.rec.blob.arrayBuffer());const b=cache[c.src],s=oc.createBufferSource(),gn=oc.createGain();s.buffer=b;s.playbackRate.value=c.speed||1;
    const v0=c.vol==null?1:c.vol,fi=c.fadeIn||0,fo=c.fadeOut||0,t0=c.start,t1=c.start+c.dur;gn.gain.setValueAtTime(fi>0?0:v0,t0);if(fi>0)gn.gain.linearRampToValueAtTime(v0,t0+fi);if(fo>0){gn.gain.setValueAtTime(v0,Math.max(t0+fi,t1-fo));gn.gain.linearRampToValueAtTime(0,t1)}
    s.connect(gn);gn.connect(oc.destination);s.start(t0,Math.min(c.in||0,Math.max(0,b.duration-.01)),c.dur*(c.speed||1))}catch(e){/* clip without sound */}}
   dc.close&&dc.close();if(!cancel)mix=await oc.startRendering()}
  let ap=null;if(mix){for(const q of[["mp4a.40.2","aac"],["opus","opus"]]){try{const s=await AudioEncoder.isConfigSupported({codec:q[0],sampleRate:48000,numberOfChannels:2,bitrate:192e3});if(s&&s.supported){ap={codec:q[0],mux:q[1]};break}}catch{}}if(!ap)mix=null}
  const target=new Mp4Muxer.ArrayBufferTarget,mc=vc.startsWith("avc")?"avc":"vp9";
  const muxer=new Mp4Muxer.Muxer({target,video:{codec:mc,width:W,height:H,frameRate:fps},audio:mix?{codec:ap.mux,numberOfChannels:2,sampleRate:48000}:undefined,fastStart:"in-memory",firstTimestampBehavior:"offset"});let fatal=null;
  venc=new VideoEncoder({output:(ch,meta)=>{try{muxer.addVideoChunk(ch,meta)}catch(e){fatal=fatal||e}},error:e=>{fatal=fatal||e}});venc.configure({codec:vc,width:W,height:H,bitrate:bps,framerate:fps});
  if(mix){aenc=new AudioEncoder({output:(ch,meta)=>{try{muxer.addAudioChunk(ch,meta)}catch(e){fatal=fatal||e}},error:e=>{fatal=fatal||e}});aenc.configure({codec:ap.codec,sampleRate:48000,numberOfChannels:2,bitrate:192e3});
   const L=mix.getChannelData(0),Rr=mix.getChannelData(1);for(let p=0;p<mix.length&&!cancel;p+=4800){const n=Math.min(4800,mix.length-p),d=new Float32Array(n*2);d.set(L.subarray(p,p+n),0);d.set(Rr.subarray(p,p+n),n);const ad=new AudioData({format:"f32-planar",sampleRate:48000,numberOfFrames:n,numberOfChannels:2,timestamp:Math.round(p/48000*1e6),data:d});aenc.encode(ad);ad.close();if(aenc.encodeQueue>30)await sleep(1)}}
  const c2=document.createElement("canvas");c2.width=W;c2.height=H;const x=c2.getContext("2d");x.imageSmoothingQuality="high";const T0=performance.now();
  for(let n=0;n<N&&!cancel&&!fatal;n++){const tt=n/fps;
   /* seek every video that is showing, wait for its frame */
   const need=P.clips.filter(c=>c.kind==="video"&&tt>=c.start&&tt<c.start+c.dur&&MEDIA[c.id]);
   await Promise.all(need.map(c=>new Promise(res=>{const m=MEDIA[c.id];m.pause();const want=clamp((c.in||0)+(tt-c.start)*(c.speed||1),0,(m.duration||1e9)-.001);if(Math.abs(m.currentTime-want)<.001&&m.readyState>=2)return res();let d=0;const f=()=>{if(d)return;d=1;m.removeEventListener("seeked",f);res()};m.addEventListener("seeked",f);setTimeout(f,3000);try{m.currentTime=want}catch{f()}})));
   render(x,tt,W,H);const fr=new VideoFrame(c2,{timestamp:Math.round(n*1e6/fps)});venc.encode(fr,{keyFrame:n%(fps*2)===0});fr.close();
   while(venc.encodeQueue>6&&!cancel)await sleep(1);
   if(n%3===0){const pc=n/N;$("#vebar")&&($("#vebar").style.width=(pc*100).toFixed(1)+"%");const el_=(performance.now()-T0)/1000;say(`Frame ${n+1} of ${N} (${(pc*100).toFixed(0)}%)`+(n>10?` - about ${Math.max(0,Math.round(el_/pc-el_))} s left`:""));await sleep(0)}}
  if(cancel){toast("Export cancelled.");return}if(fatal)throw fatal;say("Finishing...");await venc.flush();aenc&&await aenc.flush();muxer.finalize();
  const blob=new Blob([target.buffer],{type:"video/mp4"}),nm=(P.name.replace(/\W+/g,"_").replace(/^_+|_+$/g,"")||"Untitled")+".CountryMotion.mp4";
  const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=nm;document.body.append(a);a.click();setTimeout(()=>{a.remove();URL.revokeObjectURL(a.href)},1000);keep(nm,blob).then(()=>tab==="anim"&&fillBin());ok=true;toast(`Exported ${nm} (${W} x ${H}, ${fps} fps, ${(blob.size/1048576).toFixed(1)} MB)`)}
 catch(err){console.error(err);toast("Export failed: "+(err&&err.message||err),1)}
 finally{exporting=false;try{venc&&venc.state!=="closed"&&venc.close()}catch{}try{aenc&&aenc.state!=="closed"&&aenc.close()}catch{}box.remove();syncMedia(t,false);draw0()}}

/* ---------------- projects ---------------- */
function snapThumb(){const[W,H]=dims(),c=document.createElement("canvas");c.width=W;c.height=H;render(c.getContext("2d"),Math.min(t,projDur()),W,H);const s=document.createElement("canvas");s.width=220;s.height=Math.round(220*H/W);s.getContext("2d").drawImage(c,0,0,s.width,s.height);return s.toDataURL("image/jpeg",.7)}
async function saveProj(){if(!P)return;if(!P.id)P.id="vp"+nid();await put("projects",{id:P.id,name:P.name,time:Date.now(),thumb:snapThumb(),json:JSON.parse(JSON.stringify(P))});dirty=false;toast('Saved "'+P.name+'".');refreshHome()}
function newProj(o){pause();dropMedia();P=newProject(o);sel=null;t=0;undo=[];redo=[];dirty=false;sizeCv();tlRender();insp();draw0();fillBin();$("#venm")&&0}
async function openRec(r){pause();dropMedia();P=newProject({...r.json,id:r.id});P.clips.forEach(c=>{c.tin=c.tin||{type:"none",dur:.5};c.tout=c.tout||{type:"none",dur:.5};c.f=c.f||{}});sel=null;t=0;undo=[];redo=[];dirty=false;sizeCv();await loadAll();insp();fillBin()}
function sizeCv(){const[W,H]=dims();cv.width=W;cv.height=H;cv.style.aspectRatio=W+"/"+H}
async function pickProject(){const l=(await all("projects")).sort((a,b)=>b.time-a.time),m=document.createElement("div");m.className="vemod";m.innerHTML=`<div><button class=cl>Close</button><h3>Open a saved video</h3><div class=vgrid>${vcards(l,false)}</div></div>`;
 m.onclick=e=>{if(e.target===m||e.target.classList.contains("cl"))return m.remove();const c=e.target.closest("[data-vp]");if(!c)return;const r=l.find(x=>x.id===c.dataset.vp);m.remove();if(r&&(!dirty||confirm("Open another video? Unsaved changes will be lost.")))openRec(r)};m.addEventListener("keydown",e=>e.stopPropagation());el.append(m)}
const vcards=(l,dl)=>l.length?l.map(r=>`<div class=vit data-vp="${esc(r.id)}" role=button tabindex=0><img src="${r.thumb}" alt=""><span>${esc(r.name)}</span>${dl?`<button class=x data-vpdel="${esc(r.id)}" title="Delete">&times;</button>`:""}</div>`).join(""):"<p style='opacity:.7;grid-column:1/-1;text-align:center'>No saved videos yet. Create one and press Save.</p>";
async function refreshHome(){const gd=document.getElementById("hvideos");if(!gd)return;css2();gd.innerHTML=vcards((await all("projects")).sort((a,b)=>b.time-a.time),true)}

/* ---------------- build UI ---------------- */
function css(){if($("#vecss"))return;const s=document.createElement("style");s.id="vecss";s.textContent=`
#ve{position:fixed;inset:0;z-index:100000;background:#14161a;color:#eee;font:14px "Trebuchet MS","Segoe UI",system-ui,sans-serif;display:none;grid-template-columns:270px 1fr 290px;grid-template-rows:auto minmax(0,1fr) 262px 24px}
#ve.on{display:grid}#ve *{box-sizing:border-box}#ve button,#ve select,#ve input,#ve textarea{font:inherit}
#ve .top{grid-column:1/4;display:flex;gap:6px;align-items:center;padding:6px 10px;flex-wrap:wrap;background:#1d2026;border-bottom:1px solid #000}
#ve button,#ve select{background:#2a2e36;color:#eee;border:1px solid #3a3f49;border-radius:7px;padding:5px 10px;cursor:pointer}#ve button:hover{background:#363b46}#ve button.on{background:#3b82f6;border-color:#60a5fa}#ve button.pri{background:#16a34a;border-color:#22c55e}#ve button:disabled{opacity:.5}
#ve input[type=number],#ve input:not([type]),#ve input[type=password],#ve textarea{background:#2a2e36;color:#eee;border:1px solid #3a3f49;border-radius:6px;padding:4px}
#ve .bin,#ve .side{background:#1d2026;padding:10px;overflow:auto;min-height:0}#ve .bin{border-right:1px solid #000}#ve .side{border-left:1px solid #000}
#ve h4{margin:12px 0 6px;font-size:12px;letter-spacing:.06em;text-transform:uppercase;color:#9aa3b2}#ve h4:first-child{margin-top:0}
#ve .side label{display:flex;align-items:center;gap:8px;margin:6px 0;justify-content:space-between;flex-wrap:wrap}#ve .side label input[type=range]{flex:1 1 100%}#ve .side label .vv{margin-left:auto;color:#9aa3b2;font-size:12px}
#ve .side label input[type=color]{width:44px;height:28px;padding:0;border:0;background:none}#ve .side select{max-width:160px}
#ve .r{display:flex;gap:6px;flex-wrap:wrap;margin:6px 0}#ve .h{font-size:12px;color:#9aa3b2;line-height:1.4;margin:6px 0}
#ve .tabs{display:flex;gap:4px;margin-bottom:8px}#ve .tabs button{flex:1;padding:5px 4px}
#ve .vgrid{display:grid;grid-template-columns:repeat(2,1fr);gap:8px;margin-top:8px}
#ve .vit,.vemod .vit{position:relative;background:#ffffff12;border:1px solid #ffffff22;border-radius:9px;padding:6px;cursor:pointer;text-align:center;overflow:hidden}#ve .vit:hover,.vemod .vit:hover{background:#ffffff24}
#ve .vit img,.vemod .vit img{width:100%;height:62px;object-fit:contain;display:block;background:#000;border-radius:5px}#ve .vico{height:62px;display:flex;align-items:center;justify-content:center;font-size:30px;background:#000;border-radius:5px}
#ve .vit span,.vemod .vit span{display:block;margin-top:4px;font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#ve .vit small{color:#9aa3b2;font-size:11px}
#ve .vit .x{position:absolute;top:3px;right:3px;width:20px;height:20px;padding:0;border-radius:50%;line-height:1;background:#000a;border:0;display:none}#ve .vit:hover .x{display:block}
#ve .stage{display:flex;align-items:center;justify-content:center;min-height:0;min-width:0;padding:10px;background:repeating-conic-gradient(#202329 0 25%,#1a1c21 0 50%) 0 0/24px 24px}
#ve .stage canvas{max-width:100%;max-height:100%;box-shadow:0 6px 40px #000a;background:#000}
#ve .tl{grid-column:1/4;background:#181a1f;border-top:1px solid #000;display:flex;flex-direction:column;min-height:0}
#ve .tlh{display:flex;gap:6px;align-items:center;padding:5px 10px;border-bottom:1px solid #000;flex-wrap:wrap}#ve #vetm{font-variant-numeric:tabular-nums;min-width:120px}
#ve .vesc{position:relative;flex:1;overflow:auto;min-height:0}#ve .vein{position:relative;user-select:none}
#ve .veru{position:absolute;left:0;right:0;top:0;height:22px;background:#23262d;border-bottom:1px solid #000;cursor:pointer}#ve .veru span{position:absolute;top:4px;font-size:11px;color:#9aa3b2;padding-left:3px;border-left:1px solid #555;height:14px;line-height:12px}
#ve .verow{position:absolute;left:0;right:0;border-bottom:1px solid #000;background:#1d2026}#ve .verow:nth-child(odd){background:#20232a}#ve .verow.muted{opacity:.48}
#ve .velab{position:sticky;left:0;z-index:3;width:${LW}px;height:100%;background:#2a2e36;border-right:1px solid #000;padding:4px 3px;font-size:11px;color:#9aa3b2;display:flex;align-items:center;gap:2px;overflow:hidden}.velab span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;cursor:text}.trctl{border:0!important;background:transparent!important;padding:1px!important;font-size:11px;line-height:1;min-width:15px}
#ve .vcl{position:absolute;top:3px;height:${RH-6}px;border-radius:6px;border:1px solid #0006;color:#fff;font-size:12px;overflow:hidden;white-space:nowrap;cursor:grab;display:flex;align-items:center;padding:0 10px;text-shadow:0 1px 2px #000}
#ve .vcl span{pointer-events:none;overflow:hidden;text-overflow:ellipsis}#ve .vcl.k-video{background:#7c3aed}#ve .vcl.k-image{background-color:#0e7490}#ve .vcl.k-text{background:#d97706}#ve .vcl.k-audio{background:#15803d}#ve .vcl.bad{background:#7f1d1d}#ve .vcl.on{outline:2px solid #fff;z-index:2}
#ve .vcl i{position:absolute;top:0;bottom:0;width:8px;cursor:ew-resize;background:#fff3}#ve .vcl .lh{left:0}#ve .vcl .rh{right:0}
#ve .veph{position:absolute;top:0;bottom:0;width:2px;background:#f43f5e;z-index:5;pointer-events:none}
#ve .st{grid-column:1/4;background:#101215;padding:4px 10px;font-size:12px;color:#9aa3b2;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.vemod{position:fixed;inset:0;z-index:100003;background:#000b;display:flex;align-items:center;justify-content:center;padding:14px;font:14px "Trebuchet MS",system-ui,sans-serif;color:#eee}.vemod *{box-sizing:border-box}
.vemod>div{background:#1d2026;border-radius:14px;padding:16px;width:min(640px,100%);max-height:84vh;overflow:auto}.vemod h3{margin:0 0 10px}.vemod .vgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:10px}
.vemod button{background:#2a2e36;color:#eee;border:1px solid #3a3f49;border-radius:7px;padding:5px 10px;cursor:pointer}.vemod .cl{float:right}.vemod .h{font-size:12px;color:#9aa3b2}
.vbar{height:12px;background:#2a2e36;border-radius:99px;overflow:hidden;margin:10px 0}.vbar i{display:block;height:100%;width:0;background:#22c55e}
@media(max-width:900px){#ve{grid-template-columns:200px 1fr 220px}}`;document.head.append(s)}
function css2(){if($("#vecss2"))return;const s=document.createElement("style");s.id="vecss2";s.textContent=`.vgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:12px;width:100%;max-height:44vh;overflow:auto;padding:4px}
#hvideos .vit{position:relative;background:#ffffff14;border:1px solid #ffffff26;border-radius:12px;padding:8px;color:#fff;cursor:pointer;text-align:center}#hvideos .vit:hover{background:#ffffff26}
#hvideos .vit img{width:100%;height:92px;object-fit:contain;display:block;border-radius:6px;background:#000}#hvideos .vit span{display:block;margin-top:6px;font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#hvideos .x{position:absolute;top:4px;right:4px;width:24px;height:24px;border-radius:50%;background:#000a;border:0;color:#fff;cursor:pointer;line-height:1}`;document.head.append(s)}
function build(){if(el)return;css();css2();el=document.createElement("div");el.id="ve";
 el.innerHTML=`<div class=top><b>🎬 Video editor</b><button id=venew>New</button><button id=veopen>Open</button><button class=pri id=vesave>Save</button><button id=veun>↶ Undo</button><button id=vere>↷ Redo</button><button id=veexp class=pri title="Make Name.CountryMotion.mp4">Export video</button><button id=vex style="margin-left:auto">✕ Close</button></div>
<div class=bin><div class=tabs id=vetabs><button data-tab=anim>Animations</button><button data-tab=photo>Photos</button><button data-tab=audio>Audio</button><button data-tab=text>Text</button></div><div id=vebin></div></div>
<div class=stage><canvas id=vecv></canvas></div><div class=side id=veside></div>
<div class=tl><div class=tlh><button id=vepl title="Play / pause (Space)">▶</button><button id=vesp title="Split at the playhead (S)">✂ Split</button><button id=vedl title="Delete (Del)">🗑</button><span id=vetm>0:00.00 / 0:00.00</span><button id=vesn class=on title="Snap clips to edges and the playhead">🧲 Snap</button><label style="margin-left:auto;display:flex;gap:6px;align-items:center">Zoom <input type=range id=vezm min=15 max=300 value=80></label></div><div class=vesc id=vesc><div class=vein id=vein></div></div></div>
<div class=st id=vest>Ready</div>`;document.body.append(el);cv=$("#vecv");g=cv.getContext("2d");bind();newProj()}
function bind(){
 el.addEventListener("keydown",e=>e.stopPropagation());el.addEventListener("keyup",e=>e.stopPropagation());
 el.addEventListener("click",async e=>{const b=e.target.closest("button,.vit"),d=b&&b.dataset;if(!b)return;
  if(d.tra){const q=trackInfo(d.track);snapU();if(d.tra==="visible")q.hidden=!q.hidden;else if(d.tra==="locked")q.locked=!q.locked;else return;tlRender();draw0();toast(q.hidden?"Track hidden.":q.locked?"Track locked.":"Track unlocked.");return}
  if(d.tab){tab=d.tab;return fillBin()}
  if(d.vdel){e.stopPropagation();if(!b.dataset.c){b.dataset.c=1;b.textContent="?";setTimeout(()=>{b.isConnected&&(delete b.dataset.c,b.innerHTML="&times;")},2500);return}const id=d.vdel;await del(id.startsWith("a:")?"anim":"assets",id.startsWith("a:")?id.slice(2):id);delete AS[id];return fillBin()}
  if(d.vid){const r=await get("anim",d.vid);return r&&addVideo(r)}if(d.img){const r=await get("assets",d.img);return r&&addImage(r)}if(d.aud){const r=await get("assets",d.aud);return r&&addAudio(r)}if(d.txt)return addText(d.txt);
  if(d.bin==="addvid")return pickFile("video/mp4,video/webm,.mp4,.webm","video",true);if(d.bin==="addimg")return pickFile("image/*,.svg","image",true);if(d.bin==="addaud")return pickFile("audio/*","audio",true);if(d.bin==="addflag")return pickFlag();
  if(d.act){const c=sel&&clipBy(sel);if(d.act==="split")return splitAt();if(c&&d.act==="dup")return dupClip(c.id);if(c&&d.act==="del")return delClip(c.id);if(d.act==="tts")return genTTS();
   if(c&&d.act==="center"){snapU();c.x=.5;c.y=.5;fill();draw0()}if(c&&d.act==="fit"){snapU();c.x=.5;c.y=.5;c.sc=1;c.rot=0;c.op=1;c.flip=0;fill();draw0()}return}
  const i=b.id;if(i==="vex")close(1);else if(i==="venew"){if(!dirty||confirm("Start a new video? Unsaved work will be lost."))newProj({orient:P.orient,res:P.res})}else if(i==="veopen")pickProject();else if(i==="vesave")saveProj();else if(i==="veun")doUndo();else if(i==="vere")doRedo();else if(i==="veexp")exportVideo();
  else if(i==="vepl")playing?pause():play();else if(i==="vesp")splitAt();else if(i==="vedl"){sel&&delClip(sel)}else if(i==="vesn"){snapOn=!snapOn;b.classList.toggle("on",snapOn)}});
 el.addEventListener("dblclick",e=>{const q=e.target.closest("[data-tra=rename]");if(!q)return;const t=trackInfo(q.dataset.track),n=prompt("Track name",t.name);if(n==null)return;const name=n.trim().slice(0,28);if(!name)return;snapU();t.name=name;tlRender();mark()});
 el.addEventListener("input",inspInput);el.addEventListener("change",e=>{sn1=0;if(e.target.dataset&&(e.target.dataset.p==="name"))tlRender()});
 $("#vein").addEventListener("pointerdown",tlDown);$("#vezm").oninput=e=>{pxs=+e.target.value;tlRender()};
 $("#vesc").addEventListener("wheel",e=>{if(e.ctrlKey){e.preventDefault();pxs=clamp(pxs*(e.deltaY<0?1.15:1/1.15),15,300);$("#vezm").value=pxs;tlRender()}},{passive:false});
 el.addEventListener("dragover",e=>e.preventDefault());el.addEventListener("drop",e=>{e.preventDefault();const fs=[...e.dataTransfer.files];importFiles(fs.filter(f=>/^video\//.test(f.type)||/\.(mp4|webm)$/i.test(f.name)),"video");importFiles(fs.filter(f=>/^image\//.test(f.type)),"image");importFiles(fs.filter(f=>/^audio\//.test(f.type)),"audio")});
 addEventListener("keydown",e=>{if(!el.classList.contains("on"))return;if(e.key==="Escape"){if($(".vemod")){e.stopPropagation();e.preventDefault();$$(".vemod").forEach(m=>m.remove());return}if(!exporting){e.stopPropagation();e.preventDefault();close(1)}return}
  if(/INPUT|SELECT|TEXTAREA/.test((e.target||{}).tagName||"")||$(".vemod"))return;const k=e.key.toLowerCase(),ctl=e.ctrlKey||e.metaKey;
  if(ctl&&k==="z"){e.preventDefault();e.shiftKey?doRedo():doUndo()}else if(ctl&&k==="y"){e.preventDefault();doRedo()}else if(ctl&&k==="s"){e.preventDefault();saveProj()}else if(ctl&&k==="d"){e.preventDefault();sel&&dupClip(sel)}
  else if(k===" "){e.preventDefault();playing?pause():play()}else if(k==="s"&&!ctl)splitAt();else if(k==="delete"||k==="backspace"){sel&&delClip(sel)}
  else if(k==="arrowleft"){pause();setT(t-(e.shiftKey?1:1/P.fps),1)}else if(k==="arrowright"){pause();setT(t+(e.shiftKey?1:1/P.fps),1)}else if(k==="home")setT(0,1);else if(k==="end")setT(projDur(),1)},true)}
function open(rec){const go=()=>{try{build();el.classList.add("on");fillBin();if(rec)openRec(rec);else if(!P.clips.length&&!P.id){newProj()}draw0();tlRender()}catch(err){console.error(err);alert("The video editor could not open.\n\n"+(err&&err.stack||err))}};
 const SL=window.StudioLoad;return SL&&!(el&&el.classList.contains("on"))?SL.run("video",go):go()}
function close(ask){if(!el||!el.classList.contains("on"))return;if(ask&&dirty&&!confirm("Close the video editor? Unsaved changes will be lost. (Press Cancel, then Save.)"))return;pause();el.classList.remove("on");dropMedia();refreshHome()}

/* home screen: "New video" card and saved videos */
document.addEventListener("click",async e=>{const b=e.target.closest&&e.target.closest("button,.vit");if(!b||(el&&el.contains(b)))return;const d=b.dataset;
 if(d.a==="video")refreshHome();else if(d.vnew){open()}
 else if(d.vpdel){e.stopPropagation();if(!b.classList.contains("c")){b.classList.add("c");b.textContent="?";setTimeout(()=>{b.isConnected&&(b.classList.remove("c"),b.innerHTML="&times;")},2500);return}await del("projects",d.vpdel);refreshHome()}
 else if(d.vp&&b.closest("#hvideos")){const r=await get("projects",d.vp);r&&open(r)}},true);
document.addEventListener("DOMContentLoaded",()=>refreshHome());
window.VideoEditor={open,close,keep,refresh:refreshHome,isValidName:OK_NAME};
})();
