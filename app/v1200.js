/* Country Motion 1.20.0
   1) 3D mode: "2D UI" library tab. Pictures (and the 2D data panels) that lie flat on the screen, on top of the 3D view.
   2) 3D mode: the countryball "profile" pictures in the library are now real little 3D balls.
   index.html calls UI2DUI() (library tab) and cbThumb3D(i) (library cards). Uses its globals (S, FL, D, DPK, DPDEF, mkBall ...) */
(function () {
  "use strict";

  /* =====================================================================================
     1) 2D UI  (screen-space pictures in a 3D project)
     A 2D UI object is the same "ui" object the 2D editor uses for Image / Plain image / graphs. draw() paints every "ui"
     object on top of the 3D picture, so it stays fixed to the screen, ignores the 3D camera and is part of every export.
     Screen size is 960 x 540; X / Y are the centre of the picture.
     ===================================================================================== */
  const SW = 960, SH = 540, MARGIN = 24;
  let pos = "c";                                   /* where new pictures go */
  const POS = [["c", "Centre"], ["tl", "Top left"], ["tr", "Top right"], ["bl", "Bottom left"], ["br", "Bottom right"]];

  function place(kind, w, h) {                     /* centre of a w x h picture put at a screen spot */
    const hw = w / 2, hh = h / 2;
    return {
      c: [SW / 2, SH / 2],
      tl: [MARGIN + hw, MARGIN + hh], tr: [SW - MARGIN - hw, MARGIN + hh],
      bl: [MARGIN + hw, SH - MARGIN - hh], br: [SW - MARGIN - hw, SH - MARGIN - hh]
    }[kind] || [SW / 2, SH / 2];
  }

  window.UI2DUI = function () {
    return `<h4>2D UI (flat on the screen)</h4>
<p class=h>These lie on top of the 3D view like a logo, a HUD or a caption picture. They do not move with the 3D camera and they are in your exports.
Drag them on the stage, or use X / Y / Rotate / Width scale / Opacity on the right. Everything can be keyframed.</p>
<label>New pictures go to<select id=ui2pos style='width:100%'>${POS.map(([k, n]) => `<option value=${k} ${k == pos ? "selected" : ""}>${n}</option>`).join("")}</select></label>
<div class=r><button class=pri data-ui2img=1 style='width:100%'>🖼️ Add 2D image(s)...</button></div>
<p class=h>PNG, JPG, WebP or GIF. Pick several at once to add them all. Transparent PNGs keep their see-through parts.</p>
<h4>2D panels</h4>
<div class=r>${DPK.map(([k, n]) => `<button data-adddp=${k}>${n}</button>`).join("")}</div>
<p class=h>Graphs, leaderboards, counters, framed pictures and video, drawn flat on the screen. For a panel that stands in the 3D world, use the Text tab.</p>`;
  };

  /* a "plain image" ui object holding one picture; same fields the 2D editor's Plain image button makes */
  function newImageObj(name, dataUrl, nw, nh, idx) {
    const d = DPDEF.pimg, L = pos === "c" ? 400 : 240, a = (nw || 1) / (nh || 1);
    const w = Math.round(a >= 1 ? L : L * a), h = Math.round(a >= 1 ? L / a : L);
    const [x, y] = place(pos, w, h);
    const o = {
      id: uid++, type: "ui", kind: "pimg", name: (name || "2D image").replace(/\.[^.]+$/, "").slice(0, 40) || "2D image",
      vis: 1, lock: 0, w: w, h: h, _w: w, _h: h, title: d.title, data: "", xl: "", theme: "clear", ent: "none", idle: "none",
      dur: 3, delay: 0, rmbg: 0, rmtol: 40, img: dataUrl, iname: name,
      base: { ...D, x: Math.round(x + (pos === "c" ? 28 * idx : 0)), y: Math.round(y + (pos === "c" ? 28 * idx : 0)) }, keys: []
    };
    return o;
  }

  const fi = document.createElement("input");
  fi.type = "file"; fi.accept = "image/*,.png,.jpg,.jpeg,.webp,.gif"; fi.multiple = true; fi.hidden = true; fi.id = "ui2f";
  document.body.appendChild(fi);
  fi.onchange = e => {
    const files = [...e.target.files].filter(f => /^image\//.test(f.type) || /\.(png|jpe?g|webp|gif|bmp|svg)$/i.test(f.name));
    e.target.value = "";
    if (!files.length) return st("Please choose image files (PNG, JPG, WebP).");
    let n = 0;
    files.forEach((f, i) => dpReadImg(f, u => {
      const im = new Image;
      im.onload = () => {
        snap();
        const o = newImageObj(f.name, u, im.naturalWidth, im.naturalHeight, i);
        appear(o); S.objs.push(o); sel = o.id; selK.clear(); ui(1);
        if (++n === files.length) st(n === 1 ? "Added 2D image: " + o.name : "Added " + n + " 2D images");
      };
      im.onerror = () => st("Could not read " + f.name);
      im.src = u;
    }));
  };

  document.addEventListener("click", e => {
    const b = e.target.closest && e.target.closest("button");
    if (b && b.dataset && b.dataset.ui2img && b.closest("#lib")) fi.click();
  });
  document.addEventListener("change", e => {
    if (e.target && e.target.id === "ui2pos") pos = e.target.value;
  });

  /* a short note + quick-place buttons at the bottom of a 2D UI object's settings while in a 3D project */
  const dpPanel = window.DPPANEL;
  if (typeof dpPanel === "function") {
    window.DPPANEL = function (o) {
      const h = dpPanel.apply(this, arguments);
      if (!S || S.mode !== "3d" || !o || o.type !== "ui") return h;
      return h + `<h4>2D UI position</h4><div class=r>${POS.map(([k, n]) => `<button data-ui2go=${k}>${n}</button>`).join("")}</div>
<p class=h>Fixed to the screen (960 x 540). It ignores the 3D camera. Moving it adds a keyframe at the playhead, like everything in 3D.</p>`;
    };
  }
  document.addEventListener("click", e => {
    const b = e.target.closest && e.target.closest("button");
    if (!b || !b.dataset || !b.dataset.ui2go || !b.closest("#insp")) return;
    const o = cur();
    if (!o || o.type !== "ui" || S.mode !== "3d") return;
    const v = ev(o, t), w = (o._w || o.w || 200) * Math.abs(v.sx || 1), h = (o._h || o.h || 200) * Math.abs(v.sy || 1);
    const [x, y] = place(b.dataset.ui2go, w, h);
    snap(); setP(o, "x", Math.round(x)); setP(o, "y", Math.round(y)); sync(); tlr(); ui();
  });

  /* =====================================================================================
     2) 3D countryball "profile" pictures
     In a 3D project every card in Library > Countryballs shows a small rendered 3D ball (flag, outline, eyes, light and
     shade) instead of the flat 2D drawing. The flat drawing shows for a moment, then is swapped for the 3D picture.
     ===================================================================================== */
  const PX = 104;                                  /* rendered size; shown at 52 css px, so it is sharp on big screens */
  const done = new WeakMap();                      /* flag entry -> finished canvas */
  const waiting = new Map();                       /* flag entry -> Set of flat canvases on screen waiting for it */
  const tries = new WeakMap();
  const queue = [];
  let busy = false, R = null, SC = null, CA = null, bad = false;

  function ready(f) { return !("img" === f[2] && !(f[3] && f[3].naturalWidth)); }

  function setup() {
    if (R) return true;
    if (bad || !window.THREE) return false;
    try {
      R = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
      R.setPixelRatio(1); R.setSize(PX, PX, false); R.setClearColor(0x000000, 0);
      SC = new THREE.Scene();
      SC.add(new THREE.HemisphereLight(0xffffff, 0x8a8aa8, .85));
      const dl = new THREE.DirectionalLight(0xffffff, .75); dl.position.set(-4, 7, 8); SC.add(dl);
      CA = new THREE.PerspectiveCamera(28, 1, .1, 200);
      return true;
    } catch (err) { bad = true; console.warn("3D countryball pictures are off:", err); return false; }
  }

  /* one real 3D ball, built by the same mkBall() the editor uses, with the default eyes placed like sync3() does */
  function paint(fi) {
    const o = { id: -1, type: "b3", f: fi, eye: 0, eye3: 0, sqE: 0, mt: .25, base: { ...D, x: 0, y: 1, z: 0 }, keys: [] };
    const m = mkBall(o);
    let v; try { v = evR(o, 0); } catch (err) { v = { ...D, st: 0 }; }
    if (v.st == null) v.st = 0;
    v.eo = o;
    const on = v.st >= 0;
    if (on) {
      const x = m.ec.getContext("2d"); x.clearRect(0, 0, 128, 128); x.save(); x.translate(64, 64); eye2(x, v, 44, 1); x.restore(); m.et.needsUpdate = true;
      const x2 = m.ec2.getContext("2d"); x2.clearRect(0, 0, 128, 128); x2.save(); x2.translate(64, 64); eye2(x2, v, 44, 1, -1); x2.restore(); m.et2.needsUpdate = true;
    }
    [-1, 1].forEach((s, i) => {
      let px = (o.eyeDist3 ?? .34) * s + v.ex, py = -v.ey, pz = Math.sqrt(Math.max(0, 1 - px * px - py * py));
      const q = m.eyes[i], sz = .2 * v.es * 2.91;
      q.visible = on;
      if (m.shp) { const E = shpEye(m.shp, s, v); px = E[0]; py = E[1]; pz = E[2]; q.position.set(px, py, pz + .012); q.rotation.set(0, 0, 0); }
      else { q.position.set(1.03 * px, 1.03 * py, 1.03 * pz); q.rotation.set(-Math.asin(Math.max(-1, Math.min(1, py))), Math.atan2(px, pz), 0, "YXZ"); }
      q.scale.set(s * sz, sz, 1);
    });
    SC.add(m.g);
    const box = new THREE.Box3().setFromObject(m.g), c = box.getCenter(new THREE.Vector3()), sz = box.getSize(new THREE.Vector3());
    const r = .5 * Math.max(sz.x, sz.y, sz.z) || 1, dist = r / Math.sin(CA.fov * Math.PI / 360) * 1.08;
    CA.position.set(c.x + .22 * dist, c.y + .34 * dist, c.z + dist); CA.lookAt(c);
    R.render(SC, CA);
    const out = document.createElement("canvas"); out.width = out.height = PX;
    out.getContext("2d").drawImage(R.domElement, 0, 0, PX, PX);
    SC.remove(m.g);
    m.g.traverse(n => {                            /* free the graphics memory of this one ball */
      n.geometry && n.geometry.dispose();
      const mt = n.material; if (mt) (Array.isArray(mt) ? mt : [mt]).forEach(q => { q.map && q.map.dispose(); q.dispose(); });
    });
    return out;
  }

  function show(flat, pic) {                       /* swap a flat card picture for the 3D one */
    if (!flat.isConnected) return;
    const c = document.createElement("canvas"); c.width = c.height = PX; c.style.width = c.style.height = "52px";
    c.getContext("2d").drawImage(pic, 0, 0);
    flat.replaceWith(c);
  }

  function step() {
    const f = queue.shift();
    if (!f) { busy = false; return; }
    const cards = waiting.get(f);
    const live = cards && [...cards].filter(c => c.isConnected);
    if (!live || !live.length) { waiting.delete(f); return void setTimeout(step, 0); }   /* the card was filtered away or redrawn */
    if (!ready(f) && (tries.get(f) || 0) < 14) {                     /* its flag picture is still loading: look again soon */
      tries.set(f, (tries.get(f) || 0) + 1); queue.push(f);
      return void setTimeout(step, queue.length > 1 ? 4 : 250);
    }
    try {
      if (!setup()) throw 0;
      const pic = paint(FL.indexOf(f));
      if (ready(f)) done.set(f, pic);
      live.forEach(c => show(c, pic));
    } catch (err) { /* keep the flat picture */ }
    waiting.delete(f);
    setTimeout(step, 6);
  }

  window.cbThumb3D = function (fi) {
    const f = FL[fi], pic = f && done.get(f);
    if (pic) { const c = document.createElement("canvas"); c.width = c.height = PX; c.style.width = c.style.height = "52px"; c.getContext("2d").drawImage(pic, 0, 0); return c; }
    const flat = thumb(fi);
    if (!f || bad || !window.THREE) return flat;
    let s = waiting.get(f); if (!s) { s = new Set(); waiting.set(f, s); queue.push(f); }
    s.add(flat);
    if (!busy) { busy = true; setTimeout(step, 0); }
    return flat;
  };
})();
