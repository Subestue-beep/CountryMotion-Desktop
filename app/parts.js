/* Country Motion 1.13.9 - Parts
   Build 3D models out of blocks: Brick, Cube, Plate, Cylinder, Sphere, Cone, Pyramid, Wedge, Torus.
   - change colour, scale each direction on its own (Scale tool, key T), hold Ctrl to scale the whole thing
   - Group parts (they select and move together), right click -> Form into 1 model
   - select a model, right click -> Edit parts
   Loaded after cm136.js. Uses the globals of index.html (S, M, SC, CA, cv, sel, t, ev, setP, snap, ui, insp ...) */
(function () {
  "use strict";
  if (!window.THREE || !window.CM136T) return;
  const T = window.CM136T, D2R = Math.PI / 180, R2D = 180 / Math.PI;
  const $ = q => document.querySelector(q);
  const is3 = () => S.mode === "3d";
  const isPart = o => !!o && o.type === "o3" && o.kind === "part";
  const isMdl = o => !!o && o.type === "o3" && o.kind === "pmodel";
  const isPM = o => isPart(o) || isMdl(o);
  const f3 = n => +(+n).toFixed(3);

  /* ---------- shapes ---------- */
  const SH = {
    brick:    { n: "Brick",    s: [2, 1, 1],       i: "\u25AC" },
    cube:     { n: "Cube",     s: [1, 1, 1],       i: "\u25A0" },
    plate:    { n: "Plate",    s: [3, .25, 3],     i: "\u25AD" },
    cylinder: { n: "Cylinder", s: [1, 1.5, 1],     i: "\u25AE" },
    sphere:   { n: "Sphere",   s: [1.2, 1.2, 1.2], i: "\u25CF" },
    cone:     { n: "Cone",     s: [1, 1.5, 1],     i: "\u25B2" },
    pyramid:  { n: "Pyramid",  s: [1.4, 1.2, 1.4], i: "\u25B3" },
    wedge:    { n: "Wedge",    s: [1.5, 1, 1.5],   i: "\u25E3" },
    torus:    { n: "Ring",     s: [1.4, 1.4, 1.4], i: "\u25EF" }
  };
  const GEO = {};
  function geo(shape) {
    if (GEO[shape]) return GEO[shape];
    let g;
    if (shape === "cylinder") g = new THREE.CylinderGeometry(.5, .5, 1, 36);
    else if (shape === "sphere") g = new THREE.SphereGeometry(.5, 36, 22);
    else if (shape === "cone") g = new THREE.ConeGeometry(.5, 1, 36);
    else if (shape === "pyramid") { g = new THREE.ConeGeometry(Math.SQRT1_2, 1, 4); g.rotateY(Math.PI / 4); }
    else if (shape === "torus") { g = new THREE.TorusGeometry(.34, .16, 18, 40); g.rotateX(Math.PI / 2); }
    else if (shape === "wedge") {
      const sp = new THREE.Shape(); sp.moveTo(-.5, -.5); sp.lineTo(.5, -.5); sp.lineTo(.5, .5); sp.closePath();
      g = new THREE.ExtrudeGeometry(sp, { depth: 1, bevelEnabled: false }); g.translate(0, 0, -.5); g.rotateY(Math.PI / 2);
    } else g = new THREE.BoxGeometry(1, 1, 1);          /* brick, cube, plate share the unit box */
    return GEO[shape] = g;
  }
  function partMesh(shape, col) {
    const m = new THREE.Mesh(geo(shape), new THREE.MeshLambertMaterial({ color: col || "#c9a227" }));
    m.castShadow = true; m.receiveShadow = true; return m;
  }

  /* ---------- building the 3D objects ---------- */
  const keyOf = o => o.kind + (o.mid ?? "") + o.col;     /* must match the key sync3 computes */
  const psig = o => o.kind === "part" ? o.shape : (o.parts ? o.parts.length : 0) + "|" + (o.pv || 0);
  const _mkObj = mkObj;
  mkObj = function (o) {
    if (isPart(o)) { const g = new THREE.Group(); g.add(partMesh(o.shape, o.col)); return { g: g, key: keyOf(o) }; }
    if (isMdl(o)) {
      const g = new THREE.Group();
      (o.parts || []).forEach(p => {
        const m = partMesh(p.shape, p.col);
        m.position.set(p.x, p.y, p.z); m.rotation.set((p.rx || 0) * D2R, (p.ry || 0) * D2R, (p.rz || 0) * D2R, "YXZ"); m.scale.set(p.sx, p.sy, p.sz);
        g.add(m);
      });
      return { g: g, key: keyOf(o) };
    }
    return _mkObj(o);
  };
  const _sync3 = sync3;
  sync3 = function (time) {
    for (const o of S.objs) {                           /* shape / model contents changed -> rebuild */
      if (!isPM(o)) continue; const m = M[o.id];
      if (m && m.psig !== psig(o)) { SC.remove(m.g); delete M[o.id]; }
    }
    _sync3(time);
    for (const o of S.objs) {                           /* three separate size values (sx, sy, sz) */
      if (!isPM(o)) continue; const m = M[o.id]; if (!m) continue;
      m.psig = psig(o); const v = evR(o, time);
      m.g.scale.set(v.sx, v.sy, v.sz == null ? 1 : v.sz);
    }
  };

  /* ---------- making things ---------- */
  let PCOL = "#d9a441", pn = 0;
  function mkPart(shape, col, tr, extra) {
    const d = SH[shape] || SH.brick;
    return Object.assign({
      id: uid++, type: "o3", kind: "part", shape: shape, name: d.n, sway: 0, vis: 1, lock: 0, col: col || PCOL,
      base: { ...D, x: 0, y: 0, z: 0, rot: 0, rx: 0, rz: 0, sx: d.s[0], sy: d.s[1], sz: d.s[2], ...(tr || {}) }, keys: []
    }, extra || {});
  }
  function addPart(shape) {
    snap();
    const c = ev(camO(), t), d = SH[shape], jit = () => (Math.random() - .5) * .6;
    const x = f3((c.tx || 0) + jit()), z = f3((c.tz || 0) + jit());
    const o = mkPart(shape, PCOL, { x: x, z: z, y: f3(d.s[1] / 2) });
    S.objs.push(o); T.setSel([o.id], o.id); ui(1);
    st(d.n + " added. Use Move (G), Rotate (R) and Scale (T) in the top bar. Right click for Group and Model.");
  }
  const eul = v => new THREE.Euler((v.rx || 0) * D2R, (v.rot != null ? v.rot : (v.ry || 0)) * D2R, (v.rz || 0) * D2R, "YXZ");
  function partDef(o) {
    const v = ev(o, t);
    return { shape: o.shape, col: o.col, x: v.x, y: v.y, z: v.z, rx: v.rx || 0, ry: v.rot || 0, rz: v.rz || 0, sx: v.sx, sy: v.sy, sz: v.sz == null ? 1 : v.sz };
  }
  function partsOfModel(m) {                              /* a model's parts in world space */
    const v = ev(m, t), M0 = new THREE.Matrix4().compose(new THREE.Vector3(v.x, v.y, v.z), new THREE.Quaternion().setFromEuler(eul(v)), new THREE.Vector3(v.sx, v.sy, v.sz == null ? 1 : v.sz));
    return (m.parts || []).map(p => {
      const L = new THREE.Matrix4().compose(new THREE.Vector3(p.x, p.y, p.z), new THREE.Quaternion().setFromEuler(eul(p)), new THREE.Vector3(p.sx, p.sy, p.sz));
      const W = M0.clone().multiply(L), pos = new THREE.Vector3(), q = new THREE.Quaternion(), sc = new THREE.Vector3();
      W.decompose(pos, q, sc); const e = new THREE.Euler().setFromQuaternion(q, "YXZ");
      return { shape: p.shape, col: p.col, x: f3(pos.x), y: f3(pos.y), z: f3(pos.z), rx: f3(e.x * R2D), ry: f3(e.y * R2D), rz: f3(e.z * R2D), sx: f3(sc.x), sy: f3(sc.y), sz: f3(sc.z) };
    });
  }
  function defBox(defs) {                                 /* world box around a list of part definitions */
    const mn = new THREE.Vector3(1e9, 1e9, 1e9), mx = new THREE.Vector3(-1e9, -1e9, -1e9), q = new THREE.Quaternion(), v = new THREE.Vector3();
    defs.forEach(d => {
      q.setFromEuler(eul(d));
      for (let i = 0; i < 8; i++) {
        v.set(i & 1 ? d.sx / 2 : -d.sx / 2, i & 2 ? d.sy / 2 : -d.sy / 2, i & 4 ? d.sz / 2 : -d.sz / 2).applyQuaternion(q).add(new THREE.Vector3(d.x, d.y, d.z));
        mn.min(v); mx.max(v);
      }
    });
    return { mn: mn, mx: mx };
  }

  /* ---------- group / ungroup / model / edit / duplicate ---------- */
  const selParts = () => T.selObjs().filter(isPM);
  function withGroups(objs) {
    const g = new Set(objs.filter(o => o.gid).map(o => o.gid)), out = objs.slice();
    S.objs.forEach(o => { if (isPM(o) && o.gid && g.has(o.gid) && !out.includes(o)) out.push(o); });
    return out;
  }
  function groupSel() {
    const a = selParts(); if (a.length < 2) return void st("Select two or more parts first (Shift+click, or drag a box with Shift held).");
    snap(); const g = uid++; a.forEach(o => { o.gid = g; });
    T.setSel(a.map(o => o.id), T.selIds()[0]); ui(1);
    st("Grouped " + a.length + " parts. Click one and they all select and move together. Alt+click picks a single part.");
  }
  function ungroupSel() {
    const a = withGroups(selParts().filter(o => o.gid)); if (!a.length) return void st("Nothing grouped is selected.");
    snap(); a.forEach(o => { delete o.gid; }); ui(1); st("Ungrouped " + a.length + " parts.");
  }
  function formModel() {
    const a = withGroups(selParts()); if (!a.length) return void st("Select some parts first.");
    snap();
    const defs = []; let name = null;
    a.forEach(o => {
      if (isPart(o)) defs.push(partDef(o)); else partsOfModel(o).forEach(d => defs.push(d));
      name = name || o.gname || (isMdl(o) ? o.name : null);
    });
    const bx = defBox(defs), c = bx.mn.clone().add(bx.mx).multiplyScalar(.5), h = bx.mx.clone().sub(bx.mn).multiplyScalar(.5);
    const idx = Math.min(...a.map(o => S.objs.indexOf(o)));
    const mo = {
      id: uid++, type: "o3", kind: "pmodel", name: name || "Model", sway: 0, vis: 1, lock: 0, col: "#ffffff", pv: 1,
      ext: [f3(h.x), f3(h.y), f3(h.z)],
      parts: defs.map(d => ({ ...d, x: f3(d.x - c.x), y: f3(d.y - c.y), z: f3(d.z - c.z) })),
      base: { ...D, x: f3(c.x), y: f3(c.y), z: f3(c.z), rot: 0, rx: 0, rz: 0, sx: 1, sy: 1, sz: 1 }, keys: []
    };
    S.objs = S.objs.filter(o => !a.includes(o)); S.objs.splice(Math.min(idx, S.objs.length), 0, mo);
    T.setSel([mo.id], mo.id); ui(1);
    st("Formed " + defs.length + " part" + (defs.length === 1 ? "" : "s") + " into one model. Select it and right click -> Edit parts to change the parts again.");
  }
  function editModel(m) {
    if (!isMdl(m)) return;
    snap();
    const had = (m.keys && m.keys.length) || m.kf, gid = uid++, defs = partsOfModel(m);
    const objs = defs.map(d => mkPart(d.shape, d.col, { x: d.x, y: d.y, z: d.z, rx: d.rx, rot: d.ry, rz: d.rz, sx: d.sx, sy: d.sy, sz: d.sz }, { gid: gid, gname: m.name }));
    const i = S.objs.indexOf(m); S.objs.splice(i, 1, ...objs);
    T.setSel(objs.map(o => o.id), objs[0] && objs[0].id); ui(1);
    st("Editing " + m.name + ": its parts are a group now. Change them, then right click -> Form into 1 model." + (had ? " (Its keyframes were dropped; Undo brings them back.)" : ""));
  }
  function dupSel() {
    const a = withGroups(selParts()); if (!a.length) return;
    snap(); const gm = {}, out = [];
    a.forEach(o => {
      const c = JSON.parse(JSON.stringify(o)); c.id = uid++; c.base.x = f3(c.base.x + 1.5); c.keys.forEach(k => k.id = uid++);
      if (o.gid) c.gid = gm[o.gid] || (gm[o.gid] = uid++);
      S.objs.push(c); out.push(c.id);
    });
    T.setSel(out, out[0]); ui(1); st("Duplicated " + out.length + ".");
  }
  function delSel() {
    const a = T.selObjs(); if (!a.length) return; snap();
    S.objs = S.objs.filter(o => !a.includes(o)); T.setSel([], null); ui(1);
  }
  function colourSel(col) {
    const a = T.selObjs().filter(isPM); if (!a.length) return; snap();
    a.forEach(o => { if (isPart(o)) o.col = col; else { (o.parts || []).forEach(p => p.col = col); o.pv = (o.pv || 0) + 1; } });
    ui(1);
  }
  window.CMP = { canScale: o => isPM(o) && !o.lock, groupSel, ungroupSel, formModel, editModel, addPart };

  /* ---------- library tab ---------- */
  window.PARTSUI = function () {
    return `<h4>Parts</h4><p class=h>Click a shape to drop it in front of the camera. Use <b>Move</b> (G), <b>Rotate</b> (R) and <b>Scale</b> (T) in the bar above the view.</p>
<label style="display:flex;gap:8px;align-items:center">New part colour <input type=color id=pcol value="${PCOL}"></label>
<div class=r>${Object.keys(SH).map(k => `<button data-part=${k} title="Add a ${SH[k].n}">${SH[k].i} ${SH[k].n}</button>`).join("")}</div>
<h4>Build</h4>
<div class=r><button data-pa=group>Group</button><button data-pa=ungroup>Ungroup</button><button data-pa=form>Form into 1 model</button><button data-pa=edit>Edit parts</button></div>
<p class=h><b>Scale:</b> pick the Scale tool and drag a square handle to stretch one side. Hold <b>Ctrl</b> while dragging to scale the whole thing evenly.<br><b>Group:</b> select several parts (Shift+click or Shift+drag a box) and press Group (Ctrl+G). A group is picked and moved as one. Alt+click picks a single part.<br><b>Model:</b> right click a group or some parts and choose <b>Form into 1 model</b>. It becomes one object you can move, turn, scale and animate.<br><b>Edit parts:</b> select the model, right click, <b>Edit parts</b>.</p>`;
  };
  $("#lib").addEventListener("click", e => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.dataset.part) addPart(b.dataset.part);
    else if (b.dataset.pa) ({ group: groupSel, ungroup: ungroupSel, form: formModel, edit: () => { const o = T.selObjs().find(isMdl); o ? editModel(o) : st("Select a model first."); } })[b.dataset.pa]();
  });
  $("#lib").addEventListener("input", e => { if (e.target.id === "pcol") PCOL = e.target.value; });

  /* ---------- inspector ---------- */
  const NAMES = Object.keys(SH), NLBL = NAMES.map(k => SH[k].n);
  const head = o => `<input id=nm value="${esc(o.name)}" style="width:100%"><div class=r><button id=dup>Duplicate</button><button id=del>Delete</button></div><div class=r><label style=margin:0><input type=checkbox id=vis ${o.vis ? "checked" : ""}> Show</label><label style=margin:0><input type=checkbox id=lk ${o.lock ? "checked" : ""}> Lock</label></div>`;
  const sizes = () => sl("sx", "Size X (left-right)", .05, 40, .01) + sl("sy", "Size Y (height)", .05, 40, .01) + sl("sz", "Size Z (front-back)", .05, 40, .01) +
    `<label>Scale everything <span class=h id=pallv>x1.00</span><input type=range id=pall min=.1 max=4 step=.01 value=1></label>`;
  const place = () => `<h4>Position</h4>` + sl("x", "X", -100, 100, .05) + sl("y", "Height (Y)", -20, 100, .05) + sl("z", "Z", -100, 100, .05) +
    `<h4>Turn</h4>` + sl("rot", "Turn (yaw)", -180, 180, 1) + sl("rx", "Tilt forward / back", -180, 180, 1) + sl("rz", "Tilt sideways", -180, 180, 1);
  const _INSP3 = INSP3;
  INSP3 = function (o) {
    if (isPart(o)) {
      const g = o.gid ? S.objs.filter(x => x.gid === o.gid).length : 0;
      return head(o) + `<h4>Part</h4><label>Shape</label>${sel_("pshape", NAMES, o.shape, NLBL)}<label>Colour <input type=color id=col value="${o.col}"></label>` +
        `<h4>Size</h4>` + sizes() + place() +
        `<h4>Group &amp; model</h4><p class=h>${g ? "In a group of " + g + " parts." : "Not in a group."} Right click a part for the menu.</p><div class=r><button data-pa=group>Group</button><button data-pa=ungroup>Ungroup</button><button data-pa=form>Form into 1 model</button></div>` +
        `<label style=margin:0><input type=checkbox id=pkf ${o.kf ? "checked" : ""}> Animate (keyframes)</label>`;
    }
    if (isMdl(o)) {
      return head(o) + `<h4>Model</h4><p class=h>${(o.parts || []).length} parts formed into one object.</p><div class=r><button data-pa=edit>Edit parts</button></div>` +
        `<label>Colour all parts <input type=color id=mcol value="${(o.parts && o.parts[0] && o.parts[0].col) || "#ffffff"}"></label>` +
        `<h4>Size</h4>` + sizes() + place() + `<label style=margin:0><input type=checkbox id=pkf ${o.kf ? "checked" : ""}> Animate (keyframes)</label>`;
    }
    return _INSP3(o);
  };
  const insEl = $("#insp");
  insEl.addEventListener("change", e => {
    const o = cur(), i = e.target; if (!isPM(o)) return;
    if (i.id === "pshape") { snap(); const was = SH[o.shape] && SH[o.shape].n; o.shape = i.value; if (o.name === was) o.name = SH[o.shape].n; ui(1); }
    else if (i.id === "mcol") { colourSel(i.value); }
    else if (i.id === "pkf") { snap(); if (i.checked) o.kf = 1; else { const v = ev(o, t); o.base = { ...o.base, ...v }; o.keys = []; o.kf = 0; } ui(1); }
    else if (i.id === "pall") { i.value = 1; const l = $("#pallv"); l && (l.textContent = "x1.00"); PA = null; }
  });
  let PA = null;
  insEl.addEventListener("input", e => {
    const o = cur(), i = e.target; if (!isPM(o) || i.id !== "pall") return;
    if (!PA) { snap(); const v = ev(o, t); PA = { o: o, sx: v.sx, sy: v.sy, sz: v.sz == null ? 1 : v.sz }; }
    const k = +i.value; setP(o, "sx", f3(PA.sx * k)); setP(o, "sy", f3(PA.sy * k)); setP(o, "sz", f3(PA.sz * k));
    const l = $("#pallv"); l && (l.textContent = "x" + k.toFixed(2)); sync(); tlr();
  });
  insEl.addEventListener("click", e => {
    const b = e.target.closest("button"); if (!b || !b.dataset.pa) return;
    ({ group: groupSel, ungroup: ungroupSel, form: formModel, edit: () => { const o = T.selObjs().find(isMdl); o && editModel(o); } })[b.dataset.pa]();
  });

  /* ---------- scale handles ---------- */
  let SG = null, SCD = null;
  function mkSG() {
    const g = new THREE.Group(), cols = { x: 0xff5555, y: 0x44cc66, z: 0x4488ff };
    ["x", "y", "z"].forEach(a => [1, -1].forEach(sg => {
      const h = new THREE.Mesh(new THREE.BoxGeometry(.3, .3, .3), new THREE.MeshBasicMaterial({ color: cols[a], depthTest: false, transparent: true }));
      h.renderOrder = 1002; h.userData.sg = a; h.userData.sgs = sg; g.add(h);
    }));
    const box = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)), new THREE.LineBasicMaterial({ color: 0x4ea8ff, depthTest: false, transparent: true, opacity: .9 }));
    box.renderOrder = 1001; box.raycast = () => { }; g.add(box); g.userData.box = box; return g;
  }
  const half = (o, v) => isMdl(o) ? [(o.ext ? o.ext[0] : .5) * v.sx, (o.ext ? o.ext[1] : .5) * v.sy, (o.ext ? o.ext[2] : .5) * (v.sz == null ? 1 : v.sz)] : [v.sx / 2, v.sy / 2, (v.sz == null ? 1 : v.sz) / 2];
  function updSG(m, o) {
    if (!SG) { SG = mkSG(); SC.add(SG); }
    const v = ev(o, t), h = half(o, v), d = CA.position.distanceTo(m.g.position), k = Math.max(.35, d * .05);
    SG.visible = true; SG.position.copy(m.g.position); SG.quaternion.setFromEuler(eul(v));
    SG.children.forEach(c => {
      if (c === SG.userData.box) { c.scale.set(h[0] * 2, h[1] * 2, h[2] * 2); return; }
      const i = "xyz".indexOf(c.userData.sg), p = [0, 0, 0]; p[i] = c.userData.sgs * h[i]; c.position.set(p[0], p[1], p[2]); c.scale.setScalar(k);
    });
  }
  const _gizmo = gizmo;
  gizmo = function (m) {
    _gizmo(m);
    try {
      const o = m && S.objs.find(x => x.id === m.g.userData.id);
      if (o && T.getMode() === "scale" && is3() && window.CMP.canScale(o)) updSG(m, o); else if (SG) SG.visible = false;
    } catch (err) { if (!window.__pge) { window.__pge = 1; console.error("parts gizmo:", err); } }
  };
  function lineParam(e, P, dir) {
    const rc = ray(e), O = rc.ray.origin, Dr = rc.ray.direction, w = P.clone().sub(O), b = dir.dot(Dr), den = 1 - b * b;
    return den < 1e-4 ? null : (b * Dr.dot(w) - dir.dot(w)) / den;
  }
  function scaleDown(e) {
    if (!is3() || T.getMode() !== "scale" || !SG || !SG.visible) return false;
    const o = cur(); if (!window.CMP.canScale(o)) return false;
    const hits = ray(e).intersectObjects(SG.children.filter(c => c.userData.sg), false); if (!hits.length) return false;
    const h = hits[0].object, v0 = { ...ev(o, t) };
    const i = "xyz".indexOf(h.userData.sg), key = ["sx", "sy", "sz"][i], ax = [0, 0, 0]; ax[i] = h.userData.sgs;
    const dir = new THREE.Vector3(ax[0], ax[1], ax[2]).applyQuaternion(SG.quaternion).normalize(), P0 = h.getWorldPosition(new THREE.Vector3());
    const g0 = lineParam(e, P0, dir); if (g0 == null) return false;
    const hs = half(o, v0);
    snap(); cv.setPointerCapture(e.pointerId);
    SCD = { o: o, key: key, dir: dir, P0: P0, g0: g0, v0: v0, size0: hs[i] * 2, gs: T.selObjs().filter(isPM).map(m => ({ o: m, v: { ...ev(m, t) } })) };
    return true;
  }
  cv.addEventListener("pointermove", e => {
    if (!SCD) return;
    const val = lineParam(e, SCD.P0, SCD.dir); if (val == null) return;
    const o = SCD.o, v0 = SCD.v0, k = SCD.key, ctrl = e.ctrlKey || e.metaKey;
    let size1 = SCD.size0 + (val - SCD.g0);
    if (T.snapping(e)) size1 = window.CM136P.snapTo(size1, T.SN.mv);
    size1 = Math.max(.05, size1);
    const f = size1 / SCD.size0, sz0 = s => s == null ? 1 : s;
    if (ctrl) {                                          /* Ctrl: scale the whole thing, evenly, around the middle */
      const piv = new THREE.Vector3(v0.x, v0.y, v0.z);
      SCD.gs.forEach(m => {
        const w = m.v;
        setP(m.o, "sx", f3(Math.max(.05, w.sx * f))); setP(m.o, "sy", f3(Math.max(.05, w.sy * f))); setP(m.o, "sz", f3(Math.max(.05, sz0(w.sz) * f)));
        if (m.o !== o) { setP(m.o, "x", f3(piv.x + (w.x - piv.x) * f)); setP(m.o, "y", f3(piv.y + (w.y - piv.y) * f)); setP(m.o, "z", f3(piv.z + (w.z - piv.z) * f)); }
      });
      setP(o, "x", f3(v0.x)); setP(o, "y", f3(v0.y)); setP(o, "z", f3(v0.z));
      st("Scaled everything x" + f.toFixed(2));
    } else {                                             /* one side: the opposite side stays where it is */
      SCD.gs.forEach(m => { if (m.o !== o) { const w = m.v; ["sx", "sy", "sz"].forEach(q => setP(m.o, q, f3(sz0(w[q])))); ["x", "y", "z"].forEach(q => setP(m.o, q, f3(w[q]))); } });
      const dl = size1 - SCD.size0;
      setP(o, k, f3(Math.max(.05, sz0(v0[k]) * f)));
      setP(o, "x", f3(v0.x + SCD.dir.x * dl / 2)); setP(o, "y", f3(v0.y + SCD.dir.y * dl / 2)); setP(o, "z", f3(v0.z + SCD.dir.z * dl / 2));
      st("Size " + size1.toFixed(2) + (T.snapping(e) ? " (snapping)" : "") + ". Hold Ctrl to scale the whole thing.");
    }
    sync(); tlr();
  }, true);
  const endScale = () => { if (SCD) { SCD = null; insp(); tlr(); } };
  cv.addEventListener("pointerup", endScale, true);
  cv.addEventListener("pointercancel", endScale, true);

  /* ---------- rotating a group: the parts swing around one pivot instead of each spinning in place ---------- */
  const _gzDrag = gzDrag;
  gzDrag = function (e) {
    _gzDrag(e);
    if (!(dg && dg.ring && dg.b && dg.gs && dg.gs.length > 1 && dg.gs.every(m => isPM(m.o)))) return;
    let raw = dg.v0 + dg.acc * R2D; if (T.snapping(e)) raw = window.CM136P.snapTo(raw, T.SN.rot);
    const R = new THREE.Quaternion().setFromAxisAngle(dg.b.n.clone().normalize(), (raw - dg.v0) * D2R);
    const m0 = dg.gs.find(m => m.o === dg.o) || dg.gs[0], piv = new THREE.Vector3(m0.x, m0.y, m0.z);
    dg.gs.forEach(m => {
      const q = R.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler((m.rx || 0) * D2R, (m.rot || 0) * D2R, (m.rz || 0) * D2R, "YXZ")));
      const en = new THREE.Euler().setFromQuaternion(q, "YXZ"), p = new THREE.Vector3(m.x, m.y, m.z).sub(piv).applyQuaternion(R).add(piv);
      setP(m.o, "x", f3(p.x)); setP(m.o, "y", f3(p.y)); setP(m.o, "z", f3(p.z));
      setP(m.o, "rot", +(en.y * R2D).toFixed(2)); setP(m.o, "rx", +(en.x * R2D).toFixed(2)); setP(m.o, "rz", +(en.z * R2D).toFixed(2));
    });
    sync(); tlr();
  };

  /* ---------- picking: groups select as one ---------- */
  function overGizmo(e) {
    if (!GZ || !GZ.visible) return false;
    return ray(e).intersectObjects(GZ.children, true).some(h => { let n = h.object; for (; n;) { if (!n.visible) return false; n = n.parent; } return !!h.object.userData.gz; });
  }
  function groupPre(e) {
    if (e.shiftKey || overGizmo(e)) return;
    const g = pick3(e), o = g && g.o; if (!o || !isPM(o) || !o.gid) return;
    if (e.altKey) { T.setSel([o.id], o.id); return; }
    const ids = S.objs.filter(x => isPM(x) && x.gid === o.gid).map(x => x.id), cur0 = T.selIds();
    if (ids.length > 1 && !(cur0.length === ids.length && ids.every(i => cur0.includes(i)))) T.setSel(ids, o.id);
  }
  let RC = null;
  const _pd = cv.onpointerdown;
  cv.onpointerdown = function (e) {
    if (is3() && e.pointerType !== "touch") {
      if (e.button === 2) RC = { x: e.clientX, y: e.clientY, t: performance.now() };
      else if (e.button === 0) { if (scaleDown(e)) return; groupPre(e); }
    }
    return _pd.call(this, e);
  };

  /* ---------- keys ---------- */
  addEventListener("keydown", e => {
    if (!is3() || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) && e.target.type !== "range" && e.target.type !== "checkbox") return;
    if ((e.ctrlKey || e.metaKey) && (e.key === "g" || e.key === "G") && focus === "cv") { e.preventDefault(); e.stopPropagation(); e.shiftKey ? ungroupSel() : groupSel(); }
  }, true);

  /* ---------- right click menu ---------- */
  let MENU = null;
  const closeMenu = () => { if (MENU) { MENU.remove(); MENU = null; } };
  const css = document.createElement("style");
  css.textContent = "#pmenu{position:fixed;z-index:99999;background:#2b2b2e;border:1px solid #4a4a50;border-radius:8px;padding:4px;min-width:210px;box-shadow:0 8px 28px rgba(0,0,0,.5);font:13px system-ui,sans-serif;color:#eee}" +
    "#pmenu .pt{padding:4px 10px;font-size:11px;color:#9d9d9d}#pmenu button{display:block;width:100%;text-align:left;background:none;border:0;color:#eee;padding:7px 10px;border-radius:5px;cursor:pointer;font:inherit}" +
    "#pmenu button:hover{background:#3d6fb5}#pmenu hr{border:0;border-top:1px solid #45454b;margin:4px 0}#pmenu label{display:flex;gap:8px;align-items:center;padding:6px 10px}";
  document.head.appendChild(css);
  function openMenu(x, y, title, items) {
    closeMenu();
    const d = document.createElement("div"); d.id = "pmenu";
    d.innerHTML = `<div class=pt>${esc(title)}</div>` + items.map((it, i) => it === "-" ? "<hr>" : it.colour ? `<label>${esc(it.t)} <input type=color value="${it.colour}" data-c=1></label>` : `<button data-i=${i}>${esc(it.t)}</button>`).join("");
    document.body.appendChild(d);
    const r = d.getBoundingClientRect(); d.style.left = Math.max(4, Math.min(x, innerWidth - r.width - 6)) + "px"; d.style.top = Math.max(4, Math.min(y, innerHeight - r.height - 6)) + "px";
    d.addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; const it = items[+b.dataset.i]; closeMenu(); it && it.f(); });
    d.addEventListener("change", e => { if (e.target.dataset.c) { const col = e.target.value; closeMenu(); colourSel(col); } });
    d.addEventListener("contextmenu", e => e.preventDefault());
    MENU = d;
  }
  addEventListener("mousedown", e => { if (MENU && !MENU.contains(e.target)) closeMenu(); }, true);
  addEventListener("keydown", e => { if (e.key === "Escape") closeMenu(); }, true);
  addEventListener("wheel", closeMenu, { passive: true });
  addEventListener("resize", closeMenu);
  cv.addEventListener("pointerup", e => {
    if (e.button !== 2 || !RC) return;
    const moved = Math.hypot(e.clientX - RC.x, e.clientY - RC.y), dt = performance.now() - RC.t; RC = null;
    if (moved < 6 && dt < 700) rightClick(e);
  }, true);
  function rightClick(e) {
    if (!is3()) return;
    const g = pick3(e), o = g && g.o; if (!isPM(o)) return closeMenu();
    if (!T.selIds().includes(o.id)) {
      const ids = o.gid ? S.objs.filter(x => isPM(x) && x.gid === o.gid).map(x => x.id) : [o.id]; T.setSel(ids, o.id);
    }
    const a = selParts(), parts = a.filter(isPart), mdl = a.filter(isMdl), grouped = a.some(x => x.gid), items = [];
    if (mdl.length === 1 && a.length === 1) items.push({ t: "Edit parts", f: () => editModel(mdl[0]) });
    if (parts.length >= 2) items.push({ t: "Group    (Ctrl+G)", f: groupSel });
    if (grouped) items.push({ t: "Ungroup    (Ctrl+Shift+G)", f: ungroupSel });
    if (parts.length >= 1 || (parts.length + mdl.length > 1)) items.push({ t: parts.length + mdl.length > 1 || grouped ? "Form into 1 model" : "Make a model from this part", f: formModel });
    if (items.length) items.push("-");
    items.push({ t: "Colour", colour: (a[0] && (isPart(a[0]) ? a[0].col : (a[0].parts && a[0].parts[0] && a[0].parts[0].col))) || "#ffffff" });
    items.push({ t: "Duplicate", f: dupSel }, { t: "Delete", f: delSel });
    openMenu(e.clientX, e.clientY, a.length > 1 ? a.length + " selected" : a[0].name, items);
  }
})();
