/* Country Motion - Flag Maker (self-contained). Open with FlagMaker.open() */
(function(){
"use strict";
const $=(s,r)=> (r||document).querySelector(s);
const star=(n,k)=>{let d="";for(let i=0;i<n*2;i++){const a=Math.PI*i/n-Math.PI/2,r=i%2?45*k:46;d+=(i?"L":"M")+(50+r*Math.cos(a)).toFixed(1)+" "+(50+r*Math.sin(a)).toFixed(1)}return d+"z"};
const poly=(n,rot)=>{let d="";for(let i=0;i<n;i++){const a=2*Math.PI*i/n+(rot||0)-Math.PI/2;d+=(i?"L":"M")+(50+46*Math.cos(a)).toFixed(1)+" "+(50+46*Math.sin(a)).toFixed(1)}return d+"z"};
/* catalogue: id -> [name, category, svg path in a 100x100 box] */
const CAT={
 circle:["Circle","Shapes","M50 4a46 46 0 1 0 .01 0z"],
 ring:["Ring","Shapes","M50 4a46 46 0 1 0 .01 0zM50 18a32 32 0 1 1 -.01 0z"],
 semi:["Half circle","Shapes","M4 70A46 46 0 0 1 96 70z"],
 square:["Square","Shapes","M6 6H94V94H6z"],
 rect:["Wide bar","Shapes","M0 30H100V70H0z"],
 tri:["Triangle","Shapes","M50 6L96 92H4z"],
 hoist:["Hoist triangle","Shapes","M0 0L100 50L0 100z"],
 diamond:["Diamond","Shapes","M50 2L98 50L50 98L2 50z"],
 pent:["Pentagon","Shapes",poly(5)],
 hex:["Hexagon","Shapes",poly(6)],
 oct:["Octagon","Shapes",poly(8,Math.PI/8)],
 chev:["Chevron","Shapes","M4 4L58 4L96 50L58 96L4 96L42 50z"],
 plus:["Cross","Symbols","M38 4H62V38H96V62H62V96H38V62H4V38H38z"],
 salt:["Saltire","Symbols","M12 2L50 40L88 2L98 12L60 50L98 88L88 98L50 60L12 98L2 88L40 50L2 12z"],
 cres:["Crescent","Symbols","M62 6A44 44 0 1 0 62 94A36 36 0 1 1 62 6z"],
 david:["Hexagram","Symbols","M50 4L94 80H6zM50 96L6 20H94z"],
 heart:["Heart","Symbols","M50 92C8 62 4 30 24 16C38 8 50 18 50 30C50 18 62 8 76 16C96 30 92 62 50 92z"],
 bolt:["Lightning","Symbols","M60 2L16 56H46L38 98L84 40H54z"],
 arrow:["Arrow","Symbols","M4 36H56V8L96 50L56 92V64H4z"],
 shield:["Shield","Symbols","M10 6H90V50C90 76 68 90 50 98C32 90 10 76 10 50z"],
 crown:["Crown","Symbols","M6 80L12 26L34 50L50 14L66 50L88 26L94 80z"],
 leaf:["Leaf","Symbols","M50 4C94 30 94 70 50 96C6 70 6 30 50 4z"],
 mtn:["Mountain","Symbols","M2 90L36 28L52 56L66 36L98 90z"],
 wave:["Wave","Symbols","M0 40Q12.5 20 25 40T50 40T75 40T100 40V70Q87.5 90 75 70T50 70T25 70T0 70z"],
 star3:["Triangle star","Stars",star(3,.45)],
 star4:["4-point star","Stars",star(4,.38)],
 star5:["5-point star","Stars",star(5,.382)],
 star6:["6-point star","Stars",star(6,.55)],
 star7:["7-point star","Stars",star(7,.5)],
 star8:["8-point star","Stars",star(8,.6)],
 star12:["12-point star","Stars",star(12,.7)],
 sun:["Sun rays","Stars",star(16,.72)],
 burst:["Sunburst","Stars",star(24,.85)]
};
const PATHS={};for(const k in CAT)PATHS[k]=new Path2D(CAT[k][2]);
const RATIOS=[["Auto (3:2)",3,2],["16:9",16,9],["9:16",9,16],["3:2",3,2],["2:3",2,3],["4:3",4,3],["3:4",3,4],["2:1",2,1],["1:2",1,2],["5:3",5,3],["1:1",1,1],["7:4",7,4]];
const PAL=["#ffffff","#000000","#d52b1e","#ce1126","#0038a8","#002b7f","#009739","#006a4e","#fcd116","#ffb612","#ff7f00","#6a1b9a","#87ceeb","#8b4513","#808080","#c8102e"];

let el,cv,cx,paint,pc,objs=[],uid=1,W=1200,H=800,bg="#ffffff",tool="select",color="#d52b1e",size=24,sel=null,drag=null,undo=[],redo=[],cat="Shapes",ftol=40,tmp=null,alpha=1,fid=null,fname="My flag",dirty=false,zm=1,pnx=0,pny=0,guide=null,space=false;

/* ---- custom cursors (paint / bucket / dropper take the current colour) ---- */
const CUR=window.FM_CUR||{},CCH={};
function hsl(r,g,b){r/=255;g/=255;b/=255;const mx=Math.max(r,g,b),mn=Math.min(r,g,b),l=(mx+mn)/2,d=mx-mn;let h=0,s=0;if(d){s=d/(1-Math.abs(2*l-1));h=mx==r?((g-b)/d+6)%6:mx==g?(b-r)/d+2:(r-g)/d+4;h*=60}return[h,s,l]}
function rgb2(h,s,l){const c=(1-Math.abs(2*l-1))*s,x=c*(1-Math.abs(h/60%2-1)),m=l-c/2;const[r,g,b]=h<60?[c,x,0]:h<120?[x,c,0]:h<180?[0,c,x]:h<240?[0,x,c]:h<300?[x,0,c]:[c,0,x];return[(r+m)*255,(g+m)*255,(b+m)*255]}
function cdata(im){const c=document.createElement("canvas");c.width=im.naturalWidth;c.height=im.naturalHeight;const g=c.getContext("2d",{willReadFrequently:true});g.drawImage(im,0,0);return[c,g,g.getImageData(0,0,c.width,c.height)]}
function curUrl(k,col){const c=CUR[k];if(!c||!c.i||!c.i.naturalWidth)return null;if(!c.mask||!c.m||!c.m.naturalWidth)return c.img;
 const key=k+col;if(CCH[key])return CCH[key];const[cv2,g,d]=cdata(c.i),md=cdata(c.m)[2],[th,ts,tl]=hsl(...rgb(col));
 for(let i=0;i<d.data.length;i+=4){const w=md.data[i]/255;if(!w)continue;const[,,l]=hsl(d.data[i],d.data[i+1],d.data[i+2]);
  const nl=Math.max(0,Math.min(1,tl+(l-c.ref)*(tl>.8?.6:tl<.2?.5:1))),[r,gg,b]=rgb2(th,ts,nl);
  d.data[i]+=(r-d.data[i])*w;d.data[i+1]+=(gg-d.data[i+1])*w;d.data[i+2]+=(b-d.data[i+2])*w}
 g.putImageData(d,0,0);if(Object.keys(CCH).length>150)for(const q in CCH)delete CCH[q];return CCH[key]=cv2.toDataURL("image/png")}
function updCursor(){if(!cv)return;const k={brush:1,eraser:1,bucket:1,pick:1,line:1}[tool]&&tool;if(!k){cv.style.cursor="default";return}
 const u=curUrl(k,color),c=CUR[k];cv.style.cursor=u?`url("${u}") ${c.hx} ${c.hy}, crosshair`:"crosshair"}
function loadCur(){for(const k in CUR){const c=CUR[k];if(c.i)continue;c.i=new Image;c.i.onload=updCursor;c.i.src=c.img;if(c.mask){c.m=new Image;c.m.onload=updCursor;c.m.src=c.mask}}}

function css(){if($("#fmcss"))return;const s=document.createElement("style");s.id="fmcss";s.textContent=`
#fm{position:fixed;inset:0;z-index:100000;background:#14161a;color:#eee;font:14px "Trebuchet MS","Segoe UI",system-ui,sans-serif;display:none;grid-template-columns:64px 1fr 270px;grid-template-rows:auto 1fr 26px}
#fm.on{display:grid}#fm *{box-sizing:border-box}
#fm button,#fm select,#fm input{font:inherit}
#fm .top{grid-column:1/4;display:flex;gap:6px;align-items:center;padding:6px 10px;flex-wrap:wrap;min-height:48px;background:#1d2026;border-bottom:1px solid #000}
#fm .top b{margin-right:6px}
#fm button,#fm select{background:#2a2e36;color:#eee;border:1px solid #3a3f49;border-radius:7px;padding:5px 10px;cursor:pointer}
#fm button:hover{background:#363b46}#fm button.on{background:#3b82f6;border-color:#60a5fa}#fm button.pri{background:#16a34a;border-color:#22c55e}
#fm .tools{display:flex;flex-direction:column;gap:6px;padding:8px;background:#1d2026;overflow:auto}
#fm .tools button{width:48px;height:48px;padding:0;font-size:22px;line-height:1}#fm .tools small{display:block;font-size:9px;opacity:.8}
#fm .stage{display:flex;align-items:center;justify-content:center;overflow:hidden;background:repeating-conic-gradient(#202329 0 25%,#1a1c21 0 50%) 0 0/24px 24px;min-height:0;min-width:0;position:relative}
#fm canvas{transform-origin:50% 50%;box-shadow:0 6px 40px #000a;touch-action:none;max-width:100%;max-height:100%}
#fm .side{background:#1d2026;padding:10px;overflow:auto;border-left:1px solid #000}
#fm h4{margin:12px 0 6px;font-size:12px;letter-spacing:.06em;text-transform:uppercase;color:#9aa3b2}
#fm .grid{display:grid;grid-template-columns:repeat(4,1fr);gap:5px}
#fm .grid button{padding:4px;height:50px}#fm .grid svg{width:100%;height:100%}
#fm .tabs{display:flex;gap:4px;flex-wrap:wrap}
#fm .sw{display:grid;grid-template-columns:repeat(8,1fr);gap:4px}#fm .sw i{aspect-ratio:1;border-radius:5px;border:1px solid #555;cursor:pointer}
#fm label{display:flex;align-items:center;gap:8px;margin:6px 0}#fm input[type=range]{flex:1}#fm input[type=color]{width:44px;height:30px;padding:0;border:0;background:none}
#fm input[type=number]{width:70px;background:#2a2e36;color:#eee;border:1px solid #3a3f49;border-radius:6px;padding:4px}
#fm .fmflash{position:absolute;inset:0;background:#fff;pointer-events:none;animation:fmf .4s ease-out forwards}@keyframes fmf{from{opacity:.85}to{opacity:0}}
#fm .st{grid-column:1/4;background:#101215;padding:4px 10px;font-size:12px;color:#9aa3b2}
#fm .r{display:flex;gap:6px;flex-wrap:wrap}
@media(max-width:760px){#fm{grid-template-columns:52px 1fr;grid-template-rows:auto 1fr 190px 26px}#fm .side{grid-column:1/3;border-left:0}#fm .st{grid-column:1/3}#fm .top{grid-column:1/3}}
#fmpvm{position:fixed;inset:0;z-index:100002;background:#000c;display:flex;align-items:center;justify-content:center;padding:14px;font:14px "Trebuchet MS","Segoe UI",system-ui,sans-serif;color:#eee}
#fmpvm *{box-sizing:border-box}
#fmpvm .box{background:#1d2026;border-radius:14px;padding:14px;width:min(860px,100%);max-height:94vh;overflow:auto;display:flex;flex-direction:column;gap:10px}
#fmpvm .hd{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
#fmpvm .hd label{display:flex;align-items:center;gap:6px;margin:0}
#fmpvm button,#fmpvm select{background:#2a2e36;color:#eee;border:1px solid #3a3f49;border-radius:7px;padding:5px 10px;cursor:pointer;font:inherit}
#fmpvm button:hover{background:#363b46}
#fmpvm .pair{display:grid;grid-template-columns:1fr 1fr;gap:10px}
#fmpvm .pane{position:relative;aspect-ratio:1/1;border-radius:10px;overflow:hidden;background:radial-gradient(circle at 50% 35%,#3a4150,#1a1d23)}
#fmpvm canvas{position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none}
#fmpvm .lab{position:absolute;left:8px;top:6px;z-index:1;font-size:12px;background:#0008;padding:2px 9px;border-radius:99px}
#fmpvm .na{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;text-align:center;padding:16px;color:#9aa3b2}
#fmpvm .hint{margin:0;font-size:12px;color:#9aa3b2}
@media(max-width:640px){#fmpvm .pair{grid-template-columns:1fr}}`;document.head.append(s)}

function build(){if(el)return;css();el=document.createElement("div");el.id="fm";
const T=[["select","⬚","Select"],["brush","🖌️","Brush"],["eraser","🧽","Eraser"],["bucket","🪣","Bucket"],["pick","💧","Spot"],["line","📏","Line"]];
el.innerHTML=`<div class=top><b>Flag editor</b><input id=fmnm value="My flag" maxlength=40 style="width:120px;background:#2a2e36;color:#eee;border:1px solid #3a3f49;border-radius:7px;padding:5px 8px" title="Flag name">
<select id=fmr title="Ratio">${RATIOS.map((r,i)=>`<option value=${i}>${r[0]}</option>`).join("")}<option value=c>Custom...</option></select>
<span id=fmc style="display:none"><input type=number id=fmw min=1 max=50 value=3> : <input type=number id=fmh min=1 max=50 value=2></span>
<select id=fmq title="Resolution"><option value=800>800 px</option><option value=1200 selected>1200 px</option><option value=2000>2000 px</option><option value=3000>3000 px</option></select>
<button id=fmu>↶ Undo</button><button id=fmd>↷ Redo</button><button id=fmn>New</button><button id=fml>Flags</button><button class=pri id=fms>Save</button><button id=fmsf title="Save a .flag.json file">Save file</button><button id=fmo title="Open a .flag.json file">Open file</button>
<select id=fmef title="Export format"><option value=png>PNG</option><option value=pngt>PNG clear</option><option value=jpg>JPG</option><option value=webp>WebP</option></select><button id=fme>Export</button><button id=fmsh title="Screenshot of the flag (P)">📸 Shot</button><button id=fmpb title="See this flag on a 2D and a 3D countryball">🔍 Preview</button><span style="display:inline-flex;gap:3px;align-items:center"><button id=fmzo title="Zoom out (-)">−</button><button id=fmzv title="Reset zoom (0)" style="min-width:58px">100%</button><button id=fmzi title="Zoom in (+)">+</button></span><button id=fmx style="margin-left:auto" title="Close (Esc)">✕ Close</button></div>
<div class=tools>${T.map(t=>`<button data-t=${t[0]} title="${t[2]}">${t[1]}<small>${t[2]}</small></button>`).join("")}</div>
<div class=stage id=fmst><canvas id=fmcv></canvas></div>
<div class=side>
<h4>Colour</h4><label><input type=color id=fmcol value="${color}"><span id=fmhex>${color}</span></label><div class=sw id=fmsw>${PAL.map(c=>`<i data-c="${c}" style="background:${c}"></i>`).join("")}</div>
<label>Flag background <input type=color id=fmbg value="${bg}"></label>
<h4>Brush / line size</h4><label><input type=range id=fmsz min=1 max=200 value=${size}><b id=fmszv>${size}</b></label>
<label>Opacity <input type=range id=fmop min=5 max=100 value=100></label>
<label id=fmtl style="display:none">Fill tolerance <input type=range id=fmtol min=0 max=120 value=${ftol}></label>
<h4>Selected</h4><div class=r id=fmsel></div>
<h4>Emblems &amp; shapes</h4><div class=tabs id=fmtabs></div><div class=grid id=fmcat style="margin-top:6px"></div>
<h4>Layers</h4><div id=fmly></div>
<h4>Import</h4><button id=fmim style="width:100%">Import image (logo, emblem, photo)...</button><input type=file id=fmfi accept="image/*,.svg" multiple hidden><input type=file id=fmjf accept=".json" hidden>
<p style="font-size:12px;color:#9aa3b2;line-height:1.4">Tip: Select tool - drag to move, corner dots to scale (Shift = stretch), top dot to turn. Line tool - hold Shift for 15° angles. Delete removes, Ctrl+Z undoes. Scroll wheel zooms (pan with the middle or right mouse button, or hold Space). Items snap to the centre when close - hold Alt to turn that off.</p></div>
<div class=st id=fmstat>Ready</div>`;
document.body.append(el);cv=$("#fmcv");cx=cv.getContext("2d");paint=document.createElement("canvas");pc=paint.getContext("2d",{willReadFrequently:true});
$("#fmtabs").innerHTML=[...new Set(Object.values(CAT).map(c=>c[1]))].map(c=>`<button data-cat="${c}">${c}</button>`).join("");
loadCur();bind();reset(3,2);drawCat();setTool("select")}

const st=m=>{$("#fmstat").textContent=m};
function drawCat(){$("#fmtabs").querySelectorAll("button").forEach(b=>b.classList.toggle("on",b.dataset.cat==cat));
$("#fmcat").innerHTML=Object.keys(CAT).filter(k=>CAT[k][1]==cat).map(k=>`<button data-k=${k} title="${CAT[k][0]}"><svg viewBox="0 0 100 100"><path d="${CAT[k][2]}" fill="#ddd" fill-rule="nonzero"/></svg></button>`).join("")}
function setTool(t){tool=t;el.querySelectorAll(".tools button").forEach(b=>b.classList.toggle("on",b.dataset.t==t));
$("#fmtl").style.display=t=="bucket"?"flex":"none";if(t!="select"){sel=null;selUI()}updCursor();render();
st({select:"Select: click an item to move/scale/turn it.",brush:"Brush: drag to paint.",eraser:"Eraser: drag to erase paint.",bucket:"Bucket: click an area to fill it.",pick:"Spot: click anywhere to pick that colour.",line:"Line: drag to draw a straight line (Shift = 15° snap)."}[t])}

function reset(a,b){fid=null;fname="My flag";dirty=false;const nn=$("#fmnm");if(nn)nn.value=fname;const long=+($("#fmq")||{value:1200}).value;W=a>=b?long:Math.round(long*a/b);H=a>=b?Math.round(long*b/a):long;cv.width=paint.width=W;cv.height=paint.height=H;pc.clearRect(0,0,W,H);objs=[];sel=null;undo=[];redo=[];render();selUI()}
function resize(a,b){const long=+$("#fmq").value,nW=a>=b?long:Math.round(long*a/b),nH=a>=b?Math.round(long*b/a):long;if(nW==W&&nH==H)return;snap();
const old=document.createElement("canvas");old.width=W;old.height=H;old.getContext("2d").drawImage(paint,0,0);
const sx=nW/W,sy=nH/H,k=Math.min(sx,sy);cv.width=paint.width=nW;cv.height=paint.height=nH;pc.drawImage(old,0,0,nW,nH);
objs.forEach(o=>{o.x*=sx;o.y*=sy;if(o.t=="line"){o.x2*=sx;o.y2*=sy;o.w*=k}else{o.w*=k;o.h*=k}});W=nW;H=nH;render()}

/* history */
function snap(){dirty=true;const c=document.createElement("canvas");c.width=W;c.height=H;c.getContext("2d").drawImage(paint,0,0);undo.push({c,W,H,bg,o:objs.map(o=>({...o}))});if(undo.length>40)undo.shift();redo=[]}
function restore(s){W=cv.width=paint.width=s.W;H=cv.height=paint.height=s.H;pc.clearRect(0,0,W,H);pc.drawImage(s.c,0,0);bg=s.bg;$("#fmbg").value=bg;objs=s.o.map(o=>({...o}));sel=null;selUI();syncRatio();render()}
function syncRatio(){const g=(a,b)=>b?g(b,a%b):a,d=g(W,H),a=W/d,b=H/d;let i=RATIOS.findIndex((r,j)=>j&&r[1]==a&&r[2]==b);const sl=$("#fmr");if(i<0){sl.value="c";$("#fmw").value=a;$("#fmh").value=b}else sl.value=i;$("#fmc").style.display=i<0?"inline":"none"}
function cur(){const c=document.createElement("canvas");c.width=W;c.height=H;c.getContext("2d").drawImage(paint,0,0);return{c,W,H,bg,o:objs.map(o=>({...o}))}}
function doUndo(){if(!undo.length)return;redo.push(cur());restore(undo.pop())}
function doRedo(){if(!redo.length)return;undo.push(cur());restore(redo.pop())}

/* rendering */
function drawObj(g,o){if(o.hide)return;g.save();g.globalAlpha=o.op;
 if(o.t=="line"){g.strokeStyle=o.fill;g.lineWidth=o.w;g.lineCap="round";g.beginPath();g.moveTo(o.x,o.y);g.lineTo(o.x2,o.y2);g.stroke()}
 else{g.translate(o.x,o.y);g.rotate(o.rot);g.scale(o.fx*o.w/100,o.fy*o.h/100);
  if(o.t=="img"){g.drawImage(o.im,-50,-50,100,100)}else{g.translate(-50,-50);g.fillStyle=o.fill;g.fill(PATHS[o.k],"nonzero")}}
 g.restore()}
function comp(g,ui){g.clearRect(0,0,W,H);g.fillStyle=bg;g.fillRect(0,0,W,H);g.drawImage(paint,0,0);objs.forEach(o=>drawObj(g,o));
 if(tmp)drawObj(g,tmp)}
function corners(o){const c=Math.cos(o.rot),s=Math.sin(o.rot),hw=o.w/2,hh=o.h/2;return[[-hw,-hh],[hw,-hh],[hw,hh],[-hw,hh]].map(([x,y])=>[o.x+x*c-y*s,o.y+x*s+y*c])}
const hs=()=>9*W/cv.getBoundingClientRect().width;
function handles(o){if(o.t=="line")return[[o.x,o.y,"p1"],[o.x2,o.y2,"p2"]];const c=corners(o),m=[(c[0][0]+c[1][0])/2,(c[0][1]+c[1][1])/2],u=[Math.sin(o.rot),-Math.cos(o.rot)],d=hs()*3;return[...c.map((p,i)=>[p[0],p[1],"s"+i]),[m[0]+u[0]*d,m[1]+u[1]*d,"rot"]]}
let lySig="";
function layers(){const d=$("#fmly");if(!d)return;const sig=JSON.stringify(objs.map(o=>[o.id,o.name,o.hide,o.lock,o===sel]));if(sig===lySig&&d.firstChild)return;lySig=sig;
d.innerHTML=objs.length?objs.map((o,i)=>`<div data-ly="${o.id}" style="display:flex;gap:2px;margin:2px 0"><input value="${String(o.name||({s:o.k,img:"Image",line:"Line",text:"Text"}[o.t]||o.t)+" "+(i+1)).replace(/[&"<]/g,"")}" style="flex:1;min-width:0;${o===sel?"outline:1px solid var(--ac)":""}"><button data-a=up title="Move up">↑</button><button data-a=dn title="Move down">↓</button><button data-a=hide class="${o.hide?"on":""}" title="Hide">👁</button><button data-a=lock class="${o.lock?"on":""}" title="Lock">🔒</button></div>`).reverse().join(""):"<small>No layers yet</small>"}
function lyAct(e){const row=e.target.closest&&e.target.closest("#fmly [data-ly]");if(!row)return;const i=objs.findIndex(o=>o.id==row.dataset.ly),o=objs[i];if(!o)return;
if(e.type==="change"){snap();o.name=e.target.value.trim()}else{const b=e.target.closest("button");if(!b){if(!o.lock&&!o.hide&&sel!==o){setTool("select");sel=o;selUI();render()}return}
const a=b.dataset.a;if(a==="up"||a==="dn"){const j=i+(a==="up"?1:-1);if(j<0||j>=objs.length)return;snap();objs.splice(i,1);objs.splice(j,0,o)}else{snap();o[a]=!o[a];if(sel===o){sel=null;selUI()}}}render()}
document.addEventListener("click",lyAct);document.addEventListener("change",lyAct);
function render(){layers();comp(cx);if(guide&&drag&&drag.m=="move"){cx.save();cx.strokeStyle="#f0abfc";cx.lineWidth=hs()/5;cx.setLineDash([hs(),hs()/2]);cx.beginPath();if(guide.v){cx.moveTo(W/2,0);cx.lineTo(W/2,H)}if(guide.h){cx.moveTo(0,H/2);cx.lineTo(W,H/2)}cx.stroke();cx.restore()}const o=sel;if(o&&tool=="select"){const h=hs();cx.save();cx.strokeStyle="#3b82f6";cx.lineWidth=h/4;cx.setLineDash([h,h/2]);if(o.t!="line"){const c=corners(o);cx.beginPath();c.forEach((p,i)=>i?cx.lineTo(p[0],p[1]):cx.moveTo(p[0],p[1]));cx.closePath();cx.stroke()}cx.setLineDash([]);handles(o).forEach(p=>{cx.fillStyle=p[2]=="rot"?"#22c55e":"#fff";cx.beginPath();cx.arc(p[0],p[1],h/1.6,0,7);cx.fill();cx.stroke()});cx.restore()}}
function selUI(){const d=$("#fmsel");if(!d)return;if(!sel){d.innerHTML="<small style='color:#9aa3b2'>Nothing selected</small>";return}
d.innerHTML=["Front","Forward ↑","Backward ↓","Back","Duplicate","Flip ↔","Flip ↕","Delete"].map(n=>`<button data-sa="${n}">${n}</button>`).join("")}

/* zoom / pan / snap */
function applyZ(){if(zm<=1.001){zm=1;pnx=pny=0}else{const r=$("#fmst").getBoundingClientRect(),w=cv.offsetWidth*zm,h=cv.offsetHeight*zm,mx=Math.max(0,(w-r.width)/2+60),my=Math.max(0,(h-r.height)/2+60);pnx=Math.max(-mx,Math.min(mx,pnx));pny=Math.max(-my,Math.min(my,pny))}
 cv.style.transform=zm==1&&!pnx&&!pny?"":`translate(${pnx}px,${pny}px) scale(${zm})`;const b=$("#fmzv");if(b)b.textContent=Math.round(zm*100)+"%";render()}
function zoomAt(f,cx0,cy0){const nz=Math.max(1,Math.min(16,zm*f));if(nz==zm)return;const r=$("#fmst").getBoundingClientRect(),ox=r.left+r.width/2,oy=r.top+r.height/2;
 if(cx0==null){cx0=ox;cy0=oy}const k=nz/zm;pnx=(cx0-ox)-(cx0-ox-pnx)*k;pny=(cy0-oy)-(cy0-oy-pny)*k;zm=nz;applyZ()}
/* snap distance = 10 screen pixels, so in canvas units it shrinks when you zoom in and grows when you zoom out */
const snapD=()=>10*W/cv.getBoundingClientRect().width;
function snapCenter(o,off){guide=null;if(off)return;const d=snapD(),mx=o.t=="line"?(o.x+o.x2)/2:o.x,my=o.t=="line"?(o.y+o.y2)/2:o.y;let dx=0,dy=0;
 if(Math.abs(mx-W/2)<=d){dx=W/2-mx;(guide=guide||{}).v=1}if(Math.abs(my-H/2)<=d){dy=H/2-my;(guide=guide||{}).h=1}
 if(dx||dy){o.x+=dx;o.y+=dy;if(o.t=="line"){o.x2+=dx;o.y2+=dy}}}

/* hit testing */
function hit(o,p){if(o.hide||o.lock)return false;if(o.t=="line"){const dx=o.x2-o.x,dy=o.y2-o.y,l=dx*dx+dy*dy||1,t=Math.max(0,Math.min(1,((p.x-o.x)*dx+(p.y-o.y)*dy)/l));return Math.hypot(p.x-o.x-t*dx,p.y-o.y-t*dy)<=Math.max(o.w/2,hs())}
 const c=Math.cos(-o.rot),s=Math.sin(-o.rot),x=p.x-o.x,y=p.y-o.y,lx=x*c-y*s,ly=x*s+y*c;return Math.abs(lx)<=o.w/2&&Math.abs(ly)<=o.h/2}
function pos(e){const r=cv.getBoundingClientRect();return{x:(e.clientX-r.left)*W/r.width,y:(e.clientY-r.top)*H/r.height}}
function snapA(a,b,sh){if(!sh)return b;const d=Math.hypot(b.x-a.x,b.y-a.y),an=Math.round(Math.atan2(b.y-a.y,b.x-a.x)/(Math.PI/12))*Math.PI/12;return{x:a.x+d*Math.cos(an),y:a.y+d*Math.sin(an)}}

/* paint tools */
function stroke(a,b){pc.save();pc.lineCap=pc.lineJoin="round";pc.lineWidth=size;pc.globalAlpha=1;
 if(tool=="eraser"){pc.globalCompositeOperation="destination-out";pc.strokeStyle="#000"}else{pc.strokeStyle=color;pc.globalAlpha=alpha}
 pc.beginPath();pc.moveTo(a.x,a.y);pc.lineTo(b.x,b.y);pc.stroke();pc.restore()}
function dot(p){stroke(p,{x:p.x+.01,y:p.y})}
function hex(c){return"#"+[c[0],c[1],c[2]].map(v=>v.toString(16).padStart(2,"0")).join("")}
function rgb(h){return[1,3,5].map(i=>parseInt(h.slice(i,i+2),16))}
function sample(p){const t=document.createElement("canvas");t.width=W;t.height=H;const g=t.getContext("2d");comp(g);const d=g.getImageData(Math.max(0,Math.min(W-1,p.x|0)),Math.max(0,Math.min(H-1,p.y|0)),1,1).data;return hex(d)}
function bucket(p){const t=document.createElement("canvas");t.width=W;t.height=H;const g=t.getContext("2d");g.fillStyle=bg;g.fillRect(0,0,W,H);g.drawImage(paint,0,0);
 const im=g.getImageData(0,0,W,H),d=im.data,x0=p.x|0,y0=p.y|0;if(x0<0||y0<0||x0>=W||y0>=H)return;const i0=(y0*W+x0)*4,tr=[d[i0],d[i0+1],d[i0+2]],tl=ftol*3;
 const ok=i=>Math.abs(d[i]-tr[0])+Math.abs(d[i+1]-tr[1])+Math.abs(d[i+2]-tr[2])<=tl;
 const m=new Uint8Array(W*H),stk=[[x0,y0]];while(stk.length){let[x,y]=stk.pop();while(x>0&&!m[y*W+x-1]&&ok((y*W+x-1)*4))x--;let up=false,dn=false;
  while(x<W&&!m[y*W+x]&&ok((y*W+x)*4)){m[y*W+x]=1;if(y>0){const o=ok(((y-1)*W+x)*4)&&!m[(y-1)*W+x];if(o&&!up){stk.push([x,y-1]);up=true}else if(!o)up=false}
   if(y<H-1){const o=ok(((y+1)*W+x)*4)&&!m[(y+1)*W+x];if(o&&!dn){stk.push([x,y+1]);dn=true}else if(!o)dn=false}x++}}
 const out=pc.getImageData(0,0,W,H),od=out.data,c=rgb(color),a=Math.round(alpha*255);
 for(let i=0;i<m.length;i++){let f=m[i];if(!f){const x=i%W;if((x>0&&m[i-1])||(x<W-1&&m[i+1])||(i>=W&&m[i-W])||(i<m.length-W&&m[i+W]))f=ok(i*4)?1:2}
  if(f){const j=i*4;od[j]=c[0];od[j+1]=c[1];od[j+2]=c[2];od[j+3]=f==1?a:Math.round(a*.5)}}
 pc.putImageData(out,0,0)}

/* object creation */
function add(o){snap();o.id=uid++;o.op=o.op??alpha;objs.push(o);sel=o;setTool("select");selUI();render();return o}
function addShape(k){add({t:"s",k,x:W/2,y:H/2,w:Math.min(W,H)*.35,h:Math.min(W,H)*.35,rot:0,fx:1,fy:1,fill:color,op:alpha})}
function addImg(f){const u=URL.createObjectURL(f),im=new Image;im.onload=()=>{const a=im.naturalWidth/im.naturalHeight||1,w=Math.min(W,H*a)*.5;add({t:"img",im,src:null,x:W/2,y:H/2,w,h:w/a,rot:0,fx:1,fy:1,op:1,url:u});st("Image added. Drag, scale or turn it.")};im.onerror=()=>st("Could not load that image.");im.src=u}

/* pointer handling */
function down(e){if(e.button==1||e.button==2||(e.button==0&&space)){e.preventDefault();cv.setPointerCapture(e.pointerId);drag={m:"pan",x:e.clientX,y:e.clientY,px:pnx,py:pny};return}if(e.button>0)return;cv.setPointerCapture(e.pointerId);const p=pos(e);
 if(tool=="select"){let m=null;if(sel){const h=hs()*1.3;for(const q of handles(sel))if(Math.hypot(q[0]-p.x,q[1]-p.y)<=h){m=q[2];break}}
  if(m){snap();drag={m,o:sel,p0:p,s:{...sel}};return}
  const o=[...objs].reverse().find(o=>hit(o,p));sel=o||null;selUI();if(o){snap();drag={m:"move",o,p0:p,s:{...o}};if(o.op!=null)$("#fmop").value=Math.round(o.op*100)}render();return}
 if(tool=="pick"){color=sample(p);setCol(color);st("Picked "+color);if(sel&&sel.t=="s"){}return}
 if(tool=="bucket"){snap();bucket(p);render();return}
 if(tool=="brush"||tool=="eraser"){snap();drag={m:"paint",last:p};dot(p);render();return}
 if(tool=="line"){drag={m:"line",p0:p}}}
function move(e){if(!drag)return;if(drag.m=="pan"){pnx=drag.px+e.clientX-drag.x;pny=drag.py+e.clientY-drag.y;applyZ();return}const p=pos(e),d=drag,o=d.o;
 if(d.m=="paint"){stroke(d.last,p);d.last=p}
 else if(d.m=="line"){const q=snapA(d.p0,p,e.shiftKey);tmp={t:"line",x:d.p0.x,y:d.p0.y,x2:q.x,y2:q.y,w:size,fill:color,op:alpha}}
 else if(d.m=="move"){const dx=p.x-d.p0.x,dy=p.y-d.p0.y;o.x=d.s.x+dx;o.y=d.s.y+dy;if(o.t=="line"){o.x2=d.s.x2+dx;o.y2=d.s.y2+dy}snapCenter(o,e.altKey)}
 else if(d.m=="p1"){o.x=p.x;o.y=p.y;if(e.shiftKey){const q=snapA({x:o.x2,y:o.y2},p,1);o.x=q.x;o.y=q.y}}
 else if(d.m=="p2"){const q=snapA({x:o.x,y:o.y},p,e.shiftKey);o.x2=q.x;o.y2=q.y}
 else if(d.m=="rot"){o.rot=Math.atan2(p.y-o.y,p.x-o.x)+Math.PI/2;if(e.shiftKey)o.rot=Math.round(o.rot/(Math.PI/12))*Math.PI/12}
 else if(d.m[0]=="s"){const c=Math.cos(-o.rot),s=Math.sin(-o.rot),x=p.x-o.x,y=p.y-o.y,lx=Math.abs(x*c-y*s),ly=Math.abs(x*s+y*c);
  if(e.shiftKey){o.w=Math.max(6,lx*2);o.h=Math.max(6,ly*2)}else{const k=Math.max(lx/(d.s.w/2),ly/(d.s.h/2),.02);o.w=Math.max(6,d.s.w*k);o.h=Math.max(6,d.s.h*k)}}
 render()}
function up(){if(!drag)return;if(drag.m=="line"&&tmp){const o=tmp;tmp=null;if(Math.hypot(o.x2-o.x,o.y2-o.y)>3){snap();o.id=uid++;objs.push(o);sel=o;selUI()}}
 else if(drag.m=="line"){}
 drag=null;guide=null;render()}

function setCol(c){color=c;$("#fmcol").value=c;$("#fmhex").textContent=c;updCursor();if(sel&&sel.t!="img"){sel.fill=c;render()}}
function act(n){const o=sel;if(!o)return;snap();const i=objs.indexOf(o);
 if(n=="Forward ↑"){if(i<objs.length-1){objs.splice(i,1);objs.splice(i+1,0,o)}}else if(n=="Backward ↓"){if(i>0){objs.splice(i,1);objs.splice(i-1,0,o)}}
 else if(n=="Front"){objs.splice(i,1);objs.push(o)}else if(n=="Back"){objs.splice(i,1);objs.unshift(o)}
 else if(n=="Duplicate"){const c={...o,id:uid++,x:o.x+W*.03,y:o.y+W*.03};if(o.t=="line"){c.x2+=W*.03;c.y2+=W*.03}objs.push(c);sel=c}
 else if(n=="Flip ↔")o.fx*=-1;else if(n=="Flip ↕")o.fy*=-1;else if(n=="Delete"){objs.splice(i,1);sel=null}
 selUI();render()}

/* file io */
function dl(name,blob){const a=document.createElement("a");a.download=name;a.href=URL.createObjectURL(blob);document.body.append(a);a.click();setTimeout(()=>{a.remove();URL.revokeObjectURL(a.href)},500)}
function flat(g,transparent){if(transparent){g.clearRect(0,0,W,H);g.drawImage(paint,0,0);objs.forEach(o=>drawObj(g,o))}else comp(g)}
function exportImg(){const f=$("#fmef").value,t=document.createElement("canvas");t.width=W;t.height=H;flat(t.getContext("2d"),f=="pngt"||f=="webp"&&false);
 const mime=f=="jpg"?"image/jpeg":f=="webp"?"image/webp":"image/png",ext=f=="jpg"?"jpg":f=="webp"?"webp":"png",nm=($("#fmnm").value.trim()||"my-flag").replace(/[^\w\- ]+/g,"");
 t.toBlob(b=>{dl(nm+"."+ext,b);st("Exported "+nm+"."+ext+" ("+W+" x "+H+")")},mime,.95)}
async function shot(){const t=document.createElement("canvas");t.width=W;t.height=H;comp(t.getContext("2d"));
 const f=document.createElement("div");f.className="fmflash";$("#fmst").append(f);setTimeout(()=>f.remove(),450);
 const b=await new Promise(r=>t.toBlob(r,"image/png")),d=new Date(),z=n=>String(n).padStart(2,"0"),
  nm=($("#fmnm").value.trim()||"flag").replace(/[^\w\- ]+/g,"")+"-screenshot-"+d.getFullYear()+z(d.getMonth()+1)+z(d.getDate())+"-"+z(d.getHours())+z(d.getMinutes())+z(d.getSeconds())+".png";
 let cp=false;try{await navigator.clipboard.write([new ClipboardItem({"image/png":b})]);cp=true}catch{}
 dl(nm,b);st("Screenshot taken: "+(cp?"copied to your clipboard and ":"")+"saved as "+nm)}
function toURL(im){const c=document.createElement("canvas");c.width=im.naturalWidth;c.height=im.naturalHeight;c.getContext("2d").drawImage(im,0,0);return c.toDataURL("image/png")}
function ser(){return{v:1,name:$("#fmnm").value.trim()||"My flag",W,H,bg,paint:paint.toDataURL(),objs:objs.map(o=>{const c={...o};if(o.t=="img"){c.im=null;c.src=toURL(o.im);delete c.url}return c})}}
function saveFile(){const j=ser();dl(j.name.replace(/[^\w\- ]+/g,"")+".flag.json",new Blob([JSON.stringify(j)],{type:"application/json"}));st("Saved file "+j.name+".flag.json")}
function scaled(max){const t=document.createElement("canvas"),k=Math.min(1,max/Math.max(W,H));t.width=Math.round(W*k);t.height=Math.round(H*k);const g=t.getContext("2d");g.scale(k,k);comp(g);return t.toDataURL("image/png")}
async function saveLib(){const j=ser();if(!fid)fid="f"+Date.now().toString(36)+Math.random().toString(36).slice(2,5);
 await dbTx("readwrite",s=>s.put({id:fid,name:j.name,time:Date.now(),thumb:scaled(220),img:scaled(1024),json:j}));dirty=false;st("Saved \""+j.name+"\" to your flags.");refreshHome()}
function load(j){const im=new Image;im.onload=()=>{fname=j.name||"My flag";$("#fmnm").value=fname;dirty=false;W=cv.width=paint.width=j.W;H=cv.height=paint.height=j.H;pc.clearRect(0,0,W,H);pc.drawImage(im,0,0);bg=j.bg;$("#fmbg").value=bg;objs=[];undo=[];redo=[];sel=null;
 let n=j.objs.length;if(!n)return render();j.objs.forEach(o=>{o.id=uid++;if(o.t=="img"){const i2=new Image;i2.onload=()=>{o.im=i2;if(!--n)render()};i2.src=o.src}else if(!--n)render();objs.push(o)});selUI();syncRatio();render();dirty=false};im.src=j.paint}
function ratioChange(){const v=$("#fmr").value;$("#fmc").style.display=v=="c"?"inline":"none";let a,b;if(v=="c"){a=+$("#fmw").value||3;b=+$("#fmh").value||2}else{a=RATIOS[v][1];b=RATIOS[v][2]}resize(a,b)}

function bind(){
 el.addEventListener("keydown",e=>e.stopPropagation());el.addEventListener("keyup",e=>e.stopPropagation());
 $("#fmst").addEventListener("wheel",e=>{e.preventDefault();zoomAt(e.deltaY<0?1.15:1/1.15,e.clientX,e.clientY)},{passive:false});cv.addEventListener("contextmenu",e=>e.preventDefault());
 cv.addEventListener("pointerdown",down);cv.addEventListener("pointermove",move);cv.addEventListener("pointerup",up);cv.addEventListener("pointercancel",up);
 el.addEventListener("click",e=>{const b=e.target.closest("button,i");if(!b)return;const d=b.dataset;
  if(d.t)return setTool(d.t);if(d.cat){cat=d.cat;return drawCat()}if(d.k)return addShape(d.k);if(d.c)return setCol(d.c);if(d.sa)return act(d.sa);
  if(b.id=="fmzi")zoomAt(1.25);else if(b.id=="fmzo")zoomAt(1/1.25);else if(b.id=="fmzv"){zm=1;pnx=pny=0;applyZ()}else if(b.id=="fmu")doUndo();else if(b.id=="fmd")doRedo();else if(b.id=="fme")exportImg();else if(b.id=="fms")saveLib();else if(b.id=="fmsf")saveFile();else if(b.id=="fmsh")shot();else if(b.id=="fmpb")openPreview();else if(b.id=="fml")pickFlag(r=>{if(!dirty||confirm("Open another flag? Unsaved changes will be lost.")){load(r.json);fid=r.id}},"Open a saved flag");
  else if(b.id=="fmn"){if(!dirty||confirm("Start a new flag? Unsaved work will be lost.")){const v=$("#fmr").value;reset(...(v=="c"?[+$("#fmw").value||3,+$("#fmh").value||2]:[RATIOS[v][1],RATIOS[v][2]]))}}
  else if(b.id=="fmo")$("#fmjf").click();else if(b.id=="fmim")$("#fmfi").click();else if(b.id=="fmx")close(1)});
 $("#fmr").onchange=ratioChange;$("#fmq").onchange=ratioChange;$("#fmw").onchange=$("#fmh").onchange=ratioChange;
 $("#fmcol").oninput=e=>setCol(e.target.value);
 $("#fmbg").oninput=e=>{bg=e.target.value;render()};$("#fmbg").onchange=()=>{};
 $("#fmsz").oninput=e=>{size=+e.target.value;$("#fmszv").textContent=size;if(sel&&sel.t=="line"){sel.w=size;render()}};
 $("#fmop").oninput=e=>{alpha=e.target.value/100;if(sel){sel.op=alpha;render()}};
 $("#fmtol").oninput=e=>{ftol=+e.target.value};
 $("#fmfi").onchange=e=>{[...e.target.files].forEach(addImg);e.target.value=""};
 $("#fmjf").onchange=e=>{const f=e.target.files[0];if(!f)return;f.text().then(t=>{try{load(JSON.parse(t));st("Opened "+f.name)}catch{st("That is not a flag file.")}});e.target.value=""};
 cv.addEventListener("dragover",e=>e.preventDefault());cv.addEventListener("drop",e=>{e.preventDefault();[...e.dataTransfer.files].filter(f=>f.type.startsWith("image/")).forEach(addImg)});
 addEventListener("paste",e=>{if(!el.classList.contains("on"))return;[...(e.clipboardData||{}).files||[]].filter(f=>f.type.startsWith("image/")).forEach(addImg)});
 addEventListener("keydown",e=>{if(e.key=="Escape"&&el.classList.contains("on")){if($("#fmpvm")){e.stopPropagation();e.preventDefault();pvClose();return}if(!$("#fmpk")){e.stopPropagation();e.preventDefault();close(1)}}},true);
 addEventListener("keydown",e=>{if(!el.classList.contains("on")||$("#fmpvm")||/INPUT|SELECT/.test((e.target||{}).tagName||""))return;const k=e.key.toLowerCase();if(k==" "){space=true;e.preventDefault();return}if(k=="+"||k=="="){zoomAt(1.25);return}if(k=="-"){zoomAt(1/1.25);return}if(k=="0"&&!e.ctrlKey){zm=1;pnx=pny=0;applyZ();return}
  if((e.ctrlKey||e.metaKey)&&k=="z"){e.preventDefault();e.shiftKey?doRedo():doUndo()}else if((e.ctrlKey||e.metaKey)&&k=="y"){e.preventDefault();doRedo()}
  else if(k=="delete"||k=="backspace")act("Delete");
  else if(!e.ctrlKey&&!e.metaKey){const m={v:"select",b:"brush",e:"eraser",g:"bucket",i:"pick",l:"line"}[k];if(m)setTool(m);else if(k=="p")shot()}},true);
 addEventListener("keyup",e=>{if(e.key==" ")space=false},true);addEventListener("resize",applyZ)}

/* ---- preview: the flag on a 2D and a 3D countryball ---- */
let pv=null;
function pvClose(){if(!pv)return;const p=pv;pv=null;cancelAnimationFrame(p.raf);removeEventListener("pointermove",p.mv,true);
 try{p.disp.forEach(o=>o&&o.dispose&&o.dispose());if(p.r){p.r.dispose();p.r.forceContextLoss&&p.r.forceContextLoss()}}catch{}
 p.m.remove()}
function pvSrc(){const t=document.createElement("canvas");t.width=W;t.height=H;comp(t.getContext("2d"));
 const k=Math.min(1,512/Math.max(W,H)),c=document.createElement("canvas");c.width=Math.max(1,Math.round(W*k));c.height=Math.max(1,Math.round(H*k));
 c.getContext("2d").drawImage(t,0,0,c.width,c.height);return c}
/* the flag drawn into an N x N square, the same way the app fits an imported flag (Stretch or Crop) */
function pvSq(g,src,fit,N){g.fillStyle="#fff";g.fillRect(0,0,N,N);if(fit=="crop"){const w=N*src.width/src.height;g.drawImage(src,(N-w)/2,0,w,N)}else g.drawImage(src,0,0,N,N)}
function pvLook(cvEl){if(pv.mx==null)return[0,-.1];const r=cvEl.getBoundingClientRect(),dx=pv.mx-(r.left+r.width/2),dy=pv.my-(r.top+r.height*.5),d=Math.hypot(dx,dy)||1,k=Math.min(1,d/260);return[dx/d*.3*k,-.1+dy/d*.17*k]}
function pvEyeFallback(g,m){g.save();g.scale(m,1);g.fillStyle="#fff";g.strokeStyle="#111";g.lineWidth=.17;g.beginPath();g.ellipse(0,0,.8,1,0,0,7);g.fill();g.stroke();g.fillStyle="#111";g.beginPath();g.ellipse(.15,.1,.4,.55,0,0,7);g.fill();g.restore()}
function pvBall2(g,v){const R=70;g.save();g.scale(v.sx,v.sy);g.beginPath();g.arc(0,0,R,0,7);g.save();g.clip();g.translate(-R,-R);pvSq(g,pv.src,pv.fit,2*R);g.restore();
 g.lineWidth=5;g.strokeStyle="#111";g.beginPath();g.arc(0,0,R,0,7);g.stroke();g.restore();
 if(v.st<0)return;for(const m of[-1,1]){g.save();g.translate(m*R*.34+v.ex*R*v.sx,v.ey*R*v.sy);g.scale(14,14);pvEyeFallback(g,m);g.restore()}}
function pv2(){const c=pv.c2,w=c.clientWidth||300,h=c.clientHeight||300,d=Math.min(2,devicePixelRatio||1);
 if(c.width!==Math.round(w*d)||c.height!==Math.round(h*d)){c.width=Math.round(w*d);c.height=Math.round(h*d)}
 const g=pv.g2;g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,c.width,c.height);
 const K=Math.min(c.width,c.height)/(70*2*1.45);g.translate(c.width/2,c.height*.52);g.scale(K,K);
 const b=Math.sin(pv.t*2.1),sx=1-b*.012,sy=1+b*.018,e=pv.e2,v={x:0,y:0,rot:0,op:1,tw:1,z:0,sx,sy,ex:e[0],ey:e[1],es:1,st:pv.blink?7:0};
 g.save();g.translate(0,74);g.scale(1,.15);g.fillStyle="rgba(0,0,0,.3)";g.beginPath();g.arc(0,0,64,0,7);g.fill();g.restore();
 g.save();g.translate(0,70*(1-sy));
 let ok=false;
 if(!pv.noApp&&pv.im&&pv.im.naturalWidth&&typeof ballDraw=="function"&&typeof FL!="undefined"){
  FL.push(["Preview","Custom","img",pv.im,pv.fit,""]);const i=FL.length-1;
  try{ballDraw(g,{f:i,eye:0,sqE:0,hat:"",hatSq:1,prop:""},v);ok=true}catch{pv.noApp=true;c.width=c.width;g.setTransform(1,0,0,1,0,0);g.translate(c.width/2,c.height*.52);g.scale(K,K);g.translate(0,70*(1-sy))}
  finally{FL.length=i}}
 if(!ok&&pv.src)pvBall2(g,v);g.restore()}
function pvEyeTex(m,st){[[m.ec,1],[m.ec2,-1]].forEach(([c,sd])=>{const g=c.getContext("2d");g.clearRect(0,0,128,128);g.save();g.translate(64,64);
  try{if(typeof eye2!="function")throw 0;eye2(g,{st,stB:null,stF:0,es:1},44,1,sd)}catch{g.scale(44,44);pvEyeFallback(g,1)}g.restore()});m.et.needsUpdate=m.et2.needsUpdate=true}
function pvTex(){const g=pv.m3.tc.getContext("2d");g.clearRect(0,0,1024,512);[0,512].forEach(x=>{g.save();g.translate(x,0);pvSq(g,pv.src,pv.fit,512);g.restore()});pv.m3.tex.needsUpdate=true}
function pvInit3(){if(typeof THREE=="undefined")return false;
 try{const c=pv.c3,r=new THREE.WebGLRenderer({canvas:c,antialias:true,alpha:true});r.setClearColor(0x000000,0);
  const sc=new THREE.Scene(),cam=new THREE.PerspectiveCamera(30,1,.1,50);cam.position.set(0,0,6.4);
  sc.add(new THREE.AmbientLight(0xffffff,.65));const dl=new THREE.DirectionalLight(0xffffff,.45);dl.position.set(2,3,5);sc.add(dl);
  const body=new THREE.Group();sc.add(body);
  const tc=document.createElement("canvas");tc.width=1024;tc.height=512;const tex=new THREE.CanvasTexture(tc);
  const g1=new THREE.SphereGeometry(1,48,32),m1=new THREE.MeshLambertMaterial({map:tex}),g2=new THREE.SphereGeometry(1.04,32,20),m2=new THREE.MeshBasicMaterial({color:0x111111,side:THREE.BackSide});
  body.add(new THREE.Mesh(g1,m1));body.add(new THREE.Mesh(g2,m2));
  const mk=()=>{const cc=document.createElement("canvas");cc.width=cc.height=128;return[cc,new THREE.CanvasTexture(cc)]},[ec,et]=mk(),[ec2,et2]=mk(),
   em=new THREE.MeshBasicMaterial({map:et,transparent:true,side:THREE.DoubleSide,depthWrite:false}),em2=new THREE.MeshBasicMaterial({map:et2,transparent:true,side:THREE.DoubleSide,depthWrite:false}),
   gp=new THREE.PlaneGeometry(1,1),eyes=[0,1].map(i=>{const q=new THREE.Mesh(gp,i?em:em2);body.add(q);return q});
  const sg=new THREE.CircleGeometry(1,40),sm=new THREE.MeshBasicMaterial({color:0x000000,transparent:true,opacity:.28,depthWrite:false}),sh=new THREE.Mesh(sg,sm);sh.rotation.x=-Math.PI/2;sh.position.y=-1.2;sh.scale.set(.85,.85,1);sc.add(sh);
  pv.r=r;pv.m3={sc,cam,body,tc,tex,ec,et,ec2,et2,eyes,st:-9,ry:0,rx:0};
  pv.disp=[g1,m1,g2,m2,gp,em,em2,et,et2,tex,sg,sm];
  pvTex();return true}catch(err){console.warn("3D preview failed:",err);return false}}
function pv3(dt){const m=pv.m3,c=pv.c3,w=c.clientWidth||300,h=c.clientHeight||300;
 if(c._w!==w||c._h!==h){pv.r.setPixelRatio(Math.min(2,devicePixelRatio||1));pv.r.setSize(w,h,false);m.cam.aspect=w/h;m.cam.updateProjectionMatrix();c._w=w;c._h=h}
 const st=pv.blink?7:0;if(m.st!==st){m.st=st;pvEyeTex(m,st)}
 if(!pv.drag){const k=1-Math.exp(-dt*3);m.body.rotation.y+=(Math.sin(pv.t*.7)*.55-m.body.rotation.y)*k;m.body.rotation.x+=(0-m.body.rotation.x)*k}
 const b=Math.sin(pv.t*2.1),sx=1-b*.012,sy=1+b*.018;m.body.scale.set(sx,sy,sx);m.body.position.y=(sy-1)*.9;
 const e=pv.e3;[-1,1].forEach((s,i)=>{const px=.34*s+e[0],py=-e[1],pz=Math.sqrt(Math.max(0,1-px*px-py*py)),q=m.eyes[i],sz=.2*2.91;
  q.position.set(1.03*px,1.03*py,1.03*pz);q.rotation.set(-Math.asin(Math.max(-1,Math.min(1,py))),Math.atan2(px,pz),0,"YXZ");q.scale.set(s*sz/sx,sz/sy,1)});
 pv.r.render(m.sc,m.cam)}
function pvLoop(now){if(!pv)return;pv.raf=requestAnimationFrame(pvLoop);const dt=Math.min(.05,(now-(pv.last||now))/1000);pv.last=now;pv.t+=dt;
 if(now>pv.blinkAt){pv.blinkUntil=now+130;pv.blinkAt=now+2200+Math.random()*3000}pv.blink=now<pv.blinkUntil;
 const k=1-Math.exp(-dt*9),a=pvLook(pv.c2),b=pvLook(pv.c3);pv.e2[0]+=(a[0]-pv.e2[0])*k;pv.e2[1]+=(a[1]-pv.e2[1])*k;pv.e3[0]+=(b[0]-pv.e3[0])*k;pv.e3[1]+=(b[1]-pv.e3[1])*k;
 try{pv2()}catch(err){}
 if(pv.m3)try{pv3(dt)}catch(err){console.warn("3D preview stopped:",err);pv.m3=null}}
function openPreview(){if(pv)return;
 const m=document.createElement("div");m.id="fmpvm";
 m.innerHTML=`<div class=box role=dialog aria-label="Flag preview"><div class=hd><b>Flag preview</b><label>Fit <select id=fmpfit><option value=stretch>Stretch</option><option value=crop>Crop</option></select></label><button id=fmpcl style="margin-left:auto">✕ Close</button></div>
<div class=pair><div class=pane><span class=lab data-notr>2D</span><canvas id=fmp2></canvas></div><div class=pane><span class=lab data-notr>3D</span><canvas id=fmp3></canvas></div></div>
<p class=hint>Move the mouse over the balls and their eyes follow it. Drag the 3D ball to spin it.</p></div>`;
 document.body.append(m);
 const src=pvSrc(),im=new Image;
 pv={m,src,im:null,fit:"stretch",t:0,last:0,blink:false,blinkAt:1500,blinkUntil:0,mx:null,my:null,e2:[0,-.1],e3:[0,-.1],drag:null,raf:0,r:null,m3:null,disp:[],noApp:false,
  c2:m.querySelector("#fmp2"),c3:m.querySelector("#fmp3")};
 pv.g2=pv.c2.getContext("2d");
 im.onload=()=>{if(pv)pv.im=im};im.src=src.toDataURL("image/png");
 pv.mv=e=>{pv.mx=e.clientX;pv.my=e.clientY};addEventListener("pointermove",pv.mv,true);
 if(!pvInit3()){const na=document.createElement("div");na.className="na";na.textContent="3D preview is not available on this device.";pv.c3.replaceWith(na);pv.c3=na;pv.noGL=true}
 const c3=pv.c3;
 if(!pv.noGL){c3.addEventListener("pointerdown",e=>{c3.setPointerCapture(e.pointerId);pv.drag={x:e.clientX,y:e.clientY,ry:pv.m3.body.rotation.y,rx:pv.m3.body.rotation.x}});
  c3.addEventListener("pointermove",e=>{const d=pv.drag;if(!d||!pv.m3)return;pv.m3.body.rotation.y=d.ry+(e.clientX-d.x)*.012;pv.m3.body.rotation.x=Math.max(-1.2,Math.min(1.2,d.rx+(e.clientY-d.y)*.012))});
  const end=()=>{pv&&(pv.drag=null)};c3.addEventListener("pointerup",end);c3.addEventListener("pointercancel",end)}
 m.addEventListener("keydown",e=>e.stopPropagation());
 m.onclick=e=>{if(e.target==m||e.target.id=="fmpcl")pvClose()};
 m.querySelector("#fmpfit").onchange=e=>{pv.fit=e.target.value;if(pv.m3)pvTex()};
 pv.raf=requestAnimationFrame(pvLoop);st("Preview: your flag on a 2D and a 3D countryball.")}

function open(rec){const go=()=>{try{return open0(rec)}catch(err){window.__fmErr=1;console.error(err);alert("The flag editor could not open.\n\n"+(err&&err.stack||err))}};/* loading screen (index.html) covers the editor while it opens */const SL=window.StudioLoad;return SL&&!(el&&el.classList.contains("on"))?SL.run("flag",go):go()}
/* ---- background music (Creative Flow) while the flag editor is open ---- */
let bgm=null;
function bgmVol(){try{const v=Number(SET.hmv);return Math.max(0,Math.min(1,(isFinite(v)&&SET.hmv!=null?v:30)/100))}catch(e){return .3}}
function bgmStart(){try{if(typeof HM!=="undefined"&&HM.musicPause)HM.musicPause();if(!bgm){bgm=new Audio("audio/Creative_Flow.mp3");bgm.loop=true;bgm.preload="auto"}bgm.volume=bgmVol();const p=bgm.play();p&&p.catch&&p.catch(()=>{})}catch(e){}}
function bgmStop(){try{if(bgm){bgm.pause();bgm.currentTime=0}if(typeof HM!=="undefined"&&HM.musicResume)HM.musicResume()}catch(e){}}
function open0(rec){build();el.classList.add("on");bgmStart();if(rec){load(rec.json);fid=rec.id}setTimeout(render,30)}
function close(ask){if(!el||!el.classList.contains("on"))return;if(ask&&dirty&&!confirm("Close the flag editor? Unsaved changes will be lost. (Press Cancel, then Save.)"))return;pvClose();el.classList.remove("on");bgmStop();refreshHome()}

/* ---- saved flag library (IndexedDB) ---- */
function db(){return new Promise((res,rej)=>{const r=indexedDB.open("cm_flags",1);r.onupgradeneeded=()=>r.result.createObjectStore("f",{keyPath:"id"});r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)})}
async function dbTx(mode,fn){const d=await db();return new Promise((res,rej)=>{const t=d.transaction("f",mode),q=fn(t.objectStore("f"));t.oncomplete=()=>res(q&&q.result);t.onerror=()=>rej(t.error)})}
async function allFlags(){try{return((await dbTx("readonly",s=>s.getAll()))||[]).sort((a,b)=>b.time-a.time)}catch{return[]}}
const esc=t=>String(t).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function fcss(){if($("#fmcss2"))return;const s=document.createElement("style");s.id=fmcss2();s.textContent=`
.fgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:12px;width:100%;max-height:44vh;overflow:auto;padding:4px}
.fcard{position:relative;background:#ffffff14;border:1px solid #ffffff26;border-radius:12px;padding:8px;color:#fff;cursor:pointer;text-align:center;font:inherit}
.fcard:hover{background:#ffffff26}.fcard img{width:100%;height:92px;object-fit:contain;display:block;border-radius:6px;background:repeating-conic-gradient(#333 0 25%,#444 0 50%) 0 0/14px 14px}
.fcard span{display:block;margin-top:6px;font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.fcard .x{position:absolute;top:4px;right:4px;width:24px;height:24px;border-radius:50%;background:#000a;border:0;color:#fff;cursor:pointer;line-height:1}
#fmpk{position:fixed;inset:0;z-index:100001;background:#000b;display:flex;align-items:center;justify-content:center;padding:14px}
#fmpk>div{background:#1d2026;color:#eee;border-radius:14px;padding:16px;width:min(640px,100%);max-height:84vh;overflow:auto;font:14px "Trebuchet MS",system-ui,sans-serif}
#fmpk .fgrid{max-height:60vh}#fmpk button.cl{float:right;background:#2a2e36;color:#eee;border:1px solid #3a3f49;border-radius:7px;padding:5px 10px;cursor:pointer}`;document.head.append(s)}
const fmcss2=()=>"fmcss2";
function cards(list,del){return list.length?list.map(r=>`<div class=fcard role=button tabindex=0 data-fid="${esc(r.id)}"><img src="${r.thumb}" alt=""><span>${esc(r.name)}</span>${del?`<button class=x data-fdel="${esc(r.id)}" title="Delete">&times;</button>`:""}</div>`).join(""):"<p style='opacity:.7;grid-column:1/-1;text-align:center;margin:0 auto;max-width:none'>No saved flags yet. Make one and press Save.</p>"}
async function refreshHome(){const g=document.getElementById("hflags");if(!g)return;fcss();g.innerHTML=cards(await allFlags(),true)}
async function pickFlag(cb,title){fcss();const old=$("#fmpk");old&&old.remove();const list=await allFlags(),m=document.createElement("div");m.id="fmpk";
 m.innerHTML=`<div><button class=cl>Close</button><h3 style="margin:0 0 10px">${esc(title||"Pick a flag")}</h3><div class=fgrid>${cards(list,false)}</div></div>`;
 m.onclick=e=>{if(e.target==m||e.target.classList.contains("cl"))return m.remove();const c=e.target.closest("[data-fid]");if(c){const r=list.find(x=>x.id==c.dataset.fid);m.remove();r&&cb(r)}};
 m.addEventListener("keydown",e=>e.stopPropagation());document.body.append(m)}

/* ---- home screen "Flag editor" section + import into countryballs ---- */
document.addEventListener("click",async e=>{const b=e.target.closest&&e.target.closest("button,.fcard");if(!b)return;const d=b.dataset;
 if(d.a=="flags")refreshHome();
 else if(d.fnew){open()}
 else if(d.fdel){e.stopPropagation();if(!b.classList.contains("c")){b.classList.add("c");b.textContent="?";setTimeout(()=>{b.isConnected&&(b.classList.remove("c"),b.innerHTML="&times;")},2500);return}await dbTx("readwrite",s=>s.delete(d.fdel));refreshHome()}
 else if(d.fid&&b.closest("#hflags")){const r=(await allFlags()).find(x=>x.id==d.fid);r&&open(r)}
 else if(b.id=="cfm"){pickFlag(async r=>{const bl=await (await fetch(r.img)).blob(),f=new File([bl],r.name+".png",{type:"image/png"}),dt=new DataTransfer;dt.items.add(f);const i=document.getElementById("cfi");if(!i)return;i.files=dt.files;i.dispatchEvent(new Event("change"))},"Import a custom made flag")}
},true);
document.addEventListener("DOMContentLoaded",()=>refreshHome());
window.FlagMaker={open,close,refresh:refreshHome,_cur:(k,c)=>curUrl(k,c)};
})();
