/* Draw & Rig Studio (2D): import pictures, remove backgrounds, draw, cut into parts, rig and animate. */
(function () {
"use strict";
const N = 800, SC = .5;                       /* studio size in px, scale in the 2D scene */
const IMGS = {};
const img = k => {
  const src = S.pimg && S.pimg[k]; if (!src) return null;
  let i = IMGS[k];
  if (!i) { i = IMGS[k] = new Image(); i.onload = () => ui(); i.src = src; }
  return i.complete && i.naturalWidth ? i : null;
};
const def = o => S.rigs && S.rigs[o.rig];
const cv2d = () => document.getElementById("cv");
/* apply the chain of parent rotations, then this part's own rotation */
function chain(c, parts, p, ang, off) {              /* off: how far a part has been moved in the scene */
  const list = [], seen = new Set();
  for (let q = p; q && !seen.has(q.id); q = parts.find(a => a.id === q.parent)) { seen.add(q.id); list.unshift(q); }
  for (const q of list) { if (off) { const d = off(q); c.translate(d[0], d[1]); } c.translate(q.px, q.py); c.rotate((ang(q) || 0) * Math.PI / 180); if (off) { const d = off(q); if (d[2] != null && (d[2] !== 1 || d[3] !== 1)) c.scale(d[2], d[3]); } c.translate(-q.px, -q.py); }
}


/* ---------- bone skinning: the picture is a mesh that bends with the bones ---------- */
const segDist = (x, y, b) => { const dx = b.x2 - b.x1, dy = b.y2 - b.y1, u = Math.max(0, Math.min(1, ((x - b.x1) * dx + (y - b.y1) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(x - b.x1 - dx * u, y - b.y1 - dy * u); };
function boneMatrices(bones, ang) {
  const done = new Map();
  const get = (b, seen) => {
    if (done.has(b.id)) return done.get(b.id);
    const up = bones.find(a => a.id === b.parent);
    const m = up && !seen.has(up.id) ? DOMMatrix.fromMatrix(get(up, seen.add(b.id))) : new DOMMatrix();
    m.translateSelf(b.x1, b.y1).rotateSelf(ang(b) || 0).translateSelf(-b.x1, -b.y1); done.set(b.id, m); return m;
  };
  bones.forEach(b => get(b, new Set()));
  return bones.map(b => done.get(b.id));
}
/* Every pixel belongs to ONE bone, so an arm touching the body cannot drag the body with it.
   im's top-left corner sits at (ox, oy) in studio coordinates. */
function buildSkin(im, ox, oy, bones) {
  const w = im.width, h = im.height, mkc = () => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };
  const src = mkc(), g = src.getContext("2d", { willReadFrequently: true }); g.drawImage(im, 0, 0);
  const data = g.getImageData(0, 0, w, h).data;
  const solid = (x, y) => { const i = Math.round(x - ox), j = Math.round(y - oy); return i >= 0 && j >= 0 && i < w && j < h && data[(j * w + i) * 4 + 3] > 8; };
  /* width of each bone: set by the user, or measured to the nearest outline */
  const width = bones.map(b => {
    if (b.r) return b.r;
    const dx = b.x2 - b.x1, dy = b.y2 - b.y1, l = Math.hypot(dx, dy) || 1, found = [];
    for (let u = .3; u < .95; u += .1) {
      const reach = sign => { let n = 0; while (n < 400 && solid(b.x1 + dx * u - sign * dy / l * n, b.y1 + dy * u + sign * dx / l * n)) n += 2; return n; };
      found.push(Math.min(reach(1), reach(-1)));
    }
    return Math.max(6, found.sort((p, q) => p - q)[found.length >> 1]);
  });
  const root = Math.max(0, bones.findIndex(b => !b.parent));
  const owner = new Int16Array(w * h).fill(-1);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    if (!data[(j * w + i) * 4 + 3]) continue;
    let limb = -1, in_ = 1.07, near = root, gap = Infinity;
    for (let k = 0; k < bones.length; k++) {
      const d = segDist(ox + i, oy + j, bones[k]);
      if (k !== root && d / width[k] <= in_) { in_ = d / width[k]; limb = k; }       /* inside a limb: the limb wins over the body */
      const out = Math.max(0, d - width[k]) + d * .001; if (out < gap) { gap = out; near = k; }
    }
    owner[j * w + i] = limb >= 0 ? limb : near;
  }
  const own = bones.map((_, k) => {
    const c = mkc(), cg = c.getContext("2d"), out = cg.createImageData(w, h);
    for (let n = 0; n < w * h; n++) if (owner[n] === k) for (let q = 0; q < 4; q++) out.data[n * 4 + q] = data[n * 4 + q];
    cg.putImageData(out, 0, 0); return c;
  });
  /* the parent keeps a round patch under each child's joint, which hides the gap when it turns */
  const layer = own.map(c => { const d = mkc(); d.getContext("2d").drawImage(c, 0, 0); return d; });
  bones.forEach((b, k) => {
    const up = bones.findIndex(a => a.id === b.parent); if (up < 0 || b.back) return;
    const c = layer[up].getContext("2d"); c.save(); c.beginPath(); c.arc(b.x1 - ox, b.y1 - oy, width[k] * .9, 0, 7); c.clip(); c.globalCompositeOperation = "destination-over"; c.drawImage(own[k], 0, 0); c.restore();
  });
  /* draw order: parents first; a bone marked "behind" goes under everything */
  const depth = b => { let n = 0; const seen = new Set(); for (let p = b; p && p.parent && !seen.has(p.id); p = bones.find(a => a.id === p.parent)) { seen.add(p.id); n++; } return n; };
  const order = bones.map((_, k) => k).sort((p, q) => (bones[q].back ? 1 : 0) - (bones[p].back ? 1 : 0) || depth(bones[p]) - depth(bones[q]));
  return { im: src, ox: ox, oy: oy, own: own, layer: layer, order: order, width: width, bones: bones };
}
function drawSkin(c, sk, ang) {
  if (!sk.bones.some(b => Math.abs(ang(b) || 0) > .01)) return c.drawImage(sk.im, sk.ox, sk.oy);
  const m = boneMatrices(sk.bones, ang);
  for (const k of sk.order) { const q = m[k]; c.save(); c.transform(q.a, q.b, q.c, q.d, q.e, q.f); c.drawImage(sk.layer[k], sk.ox, sk.oy); c.restore(); }
}
/* coloured overlay showing which pixels each bone will move */
const COLORS = ["#7f7f7f", "#ff2d55", "#00b341", "#1e6fff", "#ff9500", "#b042ff", "#00b8c4", "#d4b000"];
function tint(c, sk) {
  sk.own.forEach((layer, k) => {
    const t = document.createElement("canvas"); t.width = layer.width; t.height = layer.height;
    const g = t.getContext("2d"); g.drawImage(layer, 0, 0); g.globalCompositeOperation = "source-in"; g.fillStyle = COLORS[k % COLORS.length]; g.fillRect(0, 0, t.width, t.height);
    c.save(); c.globalAlpha = .65; c.drawImage(t, sk.ox, sk.oy); c.restore();
  });
}
const SKINS = new WeakMap();

/* ---------- scene object ---------- */
window.rigDraw = function (c, o, v) {
  const r = def(o); if (!r) return;
  const sc = r.sc || SC;                      /* merged rigs bigger than the studio carry their own scale */
  o._w = r.w * sc; o._h = r.h * sc;
  c.scale(v.sx * sc, v.sy * sc); c.translate(-r.cx, -r.cy);
  if (r.bones) {
    const p = r.parts[0], im = img(p.k); if (!im) return;
    let sk = SKINS.get(r); if (!sk) SKINS.set(r, sk = buildSkin(im, p.x, p.y, r.bones));
    return drawSkin(c, sk, b => v["a_" + b.id]);
  }
  for (const p of r.parts) {
    const im = img(p.k); if (!im) continue;
    c.save(); chain(c, r.parts, p, q => v["a_" + q.id], q => [v["mx_" + q.id] || 0, v["my_" + q.id] || 0, v["sx_" + q.id] == null ? 1 : v["sx_" + q.id], v["sy_" + q.id] == null ? 1 : v["sy_" + q.id]]); c.drawImage(im, p.x, p.y, p.w, p.h); c.restore();
  }
};
function addToScene(id) {
  const r = S.rigs[id]; snap();
  const base = { ...D, x: 480, y: 300 };
  (r.bones || r.parts).forEach(p => base["a_" + p.id] = 0);
  const o = { id: uid++, type: "rig", rig: id, name: r.name, vis: 1, lock: 0, base: base, keys: [] };
  appear(o); S.objs.push(o); sel = o.id; ui(1);
}

/* ---------- pick a part on the canvas (cut-out and merged rigs) ----------
   Click a picture inside the rig to select it. Move tool: drag it, drag the arrows around it, or use the arrow keys.
   Rotate tool: drag it or its ring to turn it around its joint. All of it keyframes like the sliders.
   Dragging the body (the main part) still moves the whole rig. */
let PICK = null;                                   /* { o: object id, p: part id } */
const ALPHA = {};
function alphaAt(k, u, w) {                        /* u, w: 0..1 across the part's picture */
  if (u < 0 || w < 0 || u >= 1 || w >= 1) return 0;
  let a = ALPHA[k];
  if (!a) {
    const im = img(k); if (!im) return 0;
    const c = document.createElement("canvas"); c.width = im.naturalWidth; c.height = im.naturalHeight;
    const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(im, 0, 0);
    a = ALPHA[k] = { g: g, w: c.width, h: c.height };
  }
  return a.g.getImageData(u * a.w | 0, w * a.h | 0, 1, 1).data[3];
}
/* picture coordinates of the rig -> scene, including every joint above (and optionally of) this part */
function partMatrix(o, r, p, v, own) {
  const sc = r.sc || SC, m = new DOMMatrix().translateSelf(v.x, v.y).rotateSelf(v.rot).scaleSelf(v.sx * sc, v.sy * sc).translateSelf(-r.cx, -r.cy);
  const list = [], seen = new Set();
  for (let q = p; q && !seen.has(q.id); q = r.parts.find(a => a.id === q.parent)) { seen.add(q.id); list.unshift(q); }
  if (!own) list.pop();
  for (const q of list) m.translateSelf(v["mx_" + q.id] || 0, v["my_" + q.id] || 0).translateSelf(q.px, q.py).rotateSelf(v["a_" + q.id] || 0).scaleSelf(v["sx_" + q.id] == null ? 1 : v["sx_" + q.id], v["sy_" + q.id] == null ? 1 : v["sy_" + q.id]).translateSelf(-q.px, -q.py);
  return m;
}
const local = (m, x, y) => new DOMPoint(x, y).matrixTransform(m.inverse());
function pickPart(x, y) {
  for (let i = S.objs.length - 1; i >= 0; i--) {
    const o = S.objs[i], r = o.type === "rig" && def(o);
    if (!r || r.bones || r.parts.length < 2 || !o.vis || o.lock) continue;
    const v = ev(o, t); if (v.op <= .01 || !v.sx || !v.sy) continue;
    for (let n = r.parts.length - 1; n >= 0; n--) {              /* front picture first */
      const p = r.parts[n], q = local(partMatrix(o, r, p, v, true), x, y);
      if (alphaAt(p.k, (q.x - p.x) / p.w, (q.y - p.y) / p.h) > 20) return { o: o, r: r, p: p, i: i };
    }
  }
  return null;
}
/* the selected body part (not the main one) of a rig, if there is one */
function childPart(o) {
  if (!o || !PICK || PICK.o !== o.id || o.type !== "rig" || S.mode === "3d" || !o.vis || o.lock) return null;
  const r = def(o), p = r && !r.bones && r.parts.find(a => a.id === PICK.p);
  return p && r.parts.some(a => a.id === p.parent) ? { o: o, r: r, p: p } : null;
}
function ensure(o, id) { for (const n of ["a_", "mx_", "my_"]) if (o.base[n + id] == null) o.base[n + id] = 0; for (const n of ["sx_", "sy_"]) if (o.base[n + id] == null) o.base[n + id] = 1; }
/* while a part is selected, the editor's arrows (and rotate ring) sit on that part instead of on the whole rig */
window.cmPartBox = function (o, v, mode) {
  const s = childPart(o);
  if (!s || window.CM136T.selIds().length > 1) return null;
  const p = s.p, m = partMatrix(o, s.r, p, v, true), at = (x, y) => new DOMPoint(x, y).matrixTransform(m);
  const pts = [at(p.x, p.y), at(p.x + p.w, p.y), at(p.x + p.w, p.y + p.h), at(p.x, p.y + p.h)];
  const xs = pts.map(q => q.x), ys = pts.map(q => q.y);
  const hw = (Math.max(...xs) - Math.min(...xs)) / 2, hh = (Math.max(...ys) - Math.min(...ys)) / 2;
  if (mode !== "rotate") return { cx: (Math.min(...xs) + Math.max(...xs)) / 2, cy: (Math.min(...ys) + Math.max(...ys)) / 2, hw: hw, hh: hh };
  const j = at(p.px, p.py), half = Math.max(hw, hh);
  return { cx: j.x, cy: j.y, hw: half, hh: half };
};
/* move a part by a distance seen on screen (scene px), whatever way the rig and its parents are turned or flipped */
function shift(s, m, from, dx, dy) {
  const a = local(m, 0, 0), b = local(m, dx, dy);
  setP(s.o, "mx_" + s.p.id, +(from[0] + b.x - a.x).toFixed(2));
  setP(s.o, "my_" + s.p.id, +(from[1] + b.y - a.y).toFixed(2));
  if (!s.kids) return;
  /* dragging the main picture: push the pictures attached to it back, so only the dragged one moves */
  const turn = -(ev(s.o, t)["a_" + s.p.id] || 0) * Math.PI / 180, co = Math.cos(turn), si = Math.sin(turn);
  const x = (b.x - a.x) * co - (b.y - a.y) * si, y = (b.x - a.x) * si + (b.y - a.y) * co;
  for (const k of s.kids) {
    setP(s.o, "mx_" + k.id, +(k.x - x).toFixed(2));
    setP(s.o, "my_" + k.id, +(k.y - y).toFixed(2));
  }
}
/* the pictures hanging directly off the main one, with where they are now (null for any other picture) */
function kidsOf(s) {
  if (s.r.parts.some(a => a.id === s.p.parent)) return null;
  const v = ev(s.o, t);
  return s.r.parts.filter(a => a !== s.p && a.parent === s.p.id).map(a => ({ id: a.id, x: v["mx_" + a.id] || 0, y: v["my_" + a.id] || 0 }));
}
let drag = null;
function begin(e, s, kind, at, axis) {
  ensure(s.o, s.p.id);
  const kids = kind === "move" ? kidsOf(s) : null;
  if (kids) { kids.forEach(k => ensure(s.o, k.id)); s = { o: s.o, r: s.r, p: s.p, kids: kids }; }
  const v = ev(s.o, t), m = partMatrix(s.o, s.r, s.p, v, false), off = [v["mx_" + s.p.id] || 0, v["my_" + s.p.id] || 0];
  const d = { s: s, kind: kind, axis: axis, m: m, off: off, at: at, id: e.pointerId, x: e.clientX, y: e.clientY, moved: false };
  if (kind === "turn") {
    d.centre = new DOMMatrix(m).translateSelf(off[0], off[1]);
    const q = local(d.centre, at[0], at[1]);
    d.last = Math.atan2(q.y - s.p.py, q.x - s.p.px); d.start = d.val = v["a_" + s.p.id] || 0;
  }
  drag = d;
}
const eatEvent = e => { e.preventDefault(); e.stopImmediatePropagation(); const f = document.activeElement; if (f && f.blur) f.blur(); focus = "cv"; };
addEventListener("pointerdown", e => {
  if (el || e.target !== cv2d() || e.button !== 0 || e.ctrlKey || e.metaKey || S.mode === "3d") return;
  const T = window.CM136T, mode = T.getMode(); if (T.selIds().length > 1) return;
  const at = pt(e), c = cur(), sel0 = childPart(c);
  /* the arrows / ring that are showing come first */
  if (c && c.vis && !c.lock) {
    const hh = T.h2(c);
    const head = mode === "move" && hh.heads.find(a => Math.hypot(at[0] - a.x, at[1] - a.y) < 16 * hh.u);
    const ring = mode === "rotate" && Math.abs(Math.hypot(at[0] - hh.b.cx, at[1] - hh.b.cy) - (hh.R + 6 * hh.u)) < 12 * hh.u;
    if (head || ring) {
      if (!sel0) return;                                           /* they belong to a whole object */
      eatEvent(e); return begin(e, sel0, head ? "move" : "turn", at, head && head.ax);
    }
  }
  if (e.altKey && PICK) { PICK = null; setTimeout(() => { insp(); tlr(); }); }          /* Alt+click: back to the whole rig */
  if (e.shiftKey || e.altKey) return;                              /* Shift+click multi-selects, Alt+drag moves the whole rig */
  const h = pickPart(at[0], at[1]);
  if (!h) { if (PICK) { PICK = null; if (c && c.type === "rig") setTimeout(insp); } return; }
  const top = hit(at[0], at[1]);
  if (top && top !== h.o && S.objs.indexOf(top) > h.i) return;      /* something else is in front */
  PICK = { o: h.o.id, p: h.p.id }; SP = h.p.id; focus = "cv";
  eatEvent(e);
  ensure(h.o, h.p.id);
  T.setSel([h.o.id], h.o.id, false); T.mark(); setTimeout(() => { insp(); tlr(); });
  st("Selected " + h.p.name + ". Drag to move just this picture. Alt+drag moves the whole rig.");
  begin(e, h, "move", at, null);
}, true);
addEventListener("pointermove", e => {
  const d = drag; if (!d || e.pointerId !== d.id) return;
  if (!d.moved) { if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < 3) return; d.moved = true; snap(); ensure(d.s.o, d.s.p.id); (d.s.kids || []).forEach(k => ensure(d.s.o, k.id)); }
  const T = window.CM136T, at = pt(e), snapped = T.snapping(e), id = d.s.p.id;
  if (d.kind === "turn") {
    const q = local(d.centre, at[0], at[1]), a = Math.atan2(q.y - d.s.p.py, q.x - d.s.p.px);
    const step = a - d.last; d.last = a; d.val += Math.atan2(Math.sin(step), Math.cos(step)) * 180 / Math.PI;
    const val = snapped ? Math.round(d.val / T.SN.rot) * T.SN.rot : d.val;
    setP(d.s.o, "a_" + id, +val.toFixed(1)); st(d.s.p.name + ": " + val.toFixed(0) + " deg");
  } else {
    let dx = d.axis === "y" ? 0 : at[0] - d.at[0], dy = d.axis === "x" ? 0 : at[1] - d.at[1];
    if (snapped && T.SN.mv2 > 0) { dx = Math.round(dx / T.SN.mv2) * T.SN.mv2; dy = Math.round(dy / T.SN.mv2) * T.SN.mv2; }
    shift(d.s, d.m, d.off, dx, dy); st(d.s.p.name + " moved " + Math.round(dx) + ", " + Math.round(dy));
  }
  window.CM136T.mark(); sync(); tlr();
}, true);
const release = e => { if (!drag || e.pointerId !== drag.id) return; const moved = drag.moved; drag = null; window.CM136T.mark(); if (moved) ui(1); };
addEventListener("pointerup", release, true); addEventListener("pointercancel", release, true);
/* keyboard arrows nudge the selected part: 1 px, or 10 px with Shift */
const ARROWS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
addEventListener("keydown", e => {
  const dir = ARROWS[e.key], f = e.target;
  if (!dir || el || e.ctrlKey || e.metaKey || e.altKey || focus !== "cv" || (f && (/^(INPUT|SELECT|TEXTAREA)$/.test(f.tagName) || f.isContentEditable))) return;
  const s = childPart(cur()); if (!s) return;
  e.preventDefault(); e.stopImmediatePropagation();
  if (!e.repeat) snap();
  ensure(s.o, s.p.id);
  const v = ev(s.o, t), n = e.shiftKey ? 10 : 1;
  shift(s, partMatrix(s.o, s.r, s.p, v, false), [v["mx_" + s.p.id] || 0, v["my_" + s.p.id] || 0], dir[0] * n, dir[1] * n);
  window.CM136T.mark(); sync(); tlr();
}, true);

/* outline the picked picture and its joint (editor view only, never in exports) */
const _draw = draw;
draw = function (c, time, k, showUi) {
  _draw.apply(this, arguments);
  if (!showUi || playing || !PICK || PICK.o !== sel || S.mode === "3d") return;
  const o = cur(), r = o && def(o), p = r && r.parts.find(a => a.id === PICK.p); if (!p || r.bones) return;
  const v = ev(o, time), m = partMatrix(o, r, p, v, true), cm = ev(camO(), time);
  const at = (x, y) => new DOMPoint(x, y).matrixTransform(m);
  c.save(); c.scale(k, k); c.translate(480, 270); c.scale(cm.zm, cm.zm); c.translate(-cm.cx, -cm.cy);
  c.beginPath(); [[p.x, p.y], [p.x + p.w, p.y], [p.x + p.w, p.y + p.h], [p.x, p.y + p.h]].forEach((q, i) => { const s = at(q[0], q[1]); i ? c.lineTo(s.x, s.y) : c.moveTo(s.x, s.y); }); c.closePath();
  c.strokeStyle = "#ffb000"; c.lineWidth = 2.5; c.setLineDash([8, 5]); c.stroke(); c.setLineDash([]);
  if (r.parts.some(a => a.id === p.parent)) { const j = at(p.px, p.py); c.beginPath(); c.arc(j.x, j.y, 5, 0, 7); c.fillStyle = "#ff3b3b"; c.strokeStyle = "#fff"; c.lineWidth = 2; c.fill(); c.stroke(); }
  c.restore();
};

/* ---------- inspector ---------- */
let SP = null;
const _insp = insp;
insp = function () {
  const o = cur();
  if (!o || o.type !== "rig" || !def(o)) return _insp();
  const r = def(o), v = ev(o, t);
  const joints = r.bones || r.parts;
  if (!joints.some(p => p.id === SP)) SP = joints[0].id;
  const sl = (k, label, min, max, step) => `<label style="display:block;margin-top:6px">${label}<input type=range data-rgp="${k}" min=${min} max=${max} step=${step} value="${v[k] || 0}" style="width:100%"></label>`;
  $("#insp").innerHTML = `<h4>${esc(o.name)}</h4><div class=r><button data-rg=edit class=pri>Edit drawing / rig</button><button data-rg=del>Delete</button></div>
<p class=h>Select a picture, then use Squish to flatten or stretch it. Drag any picture to move just that part, or Alt+drag to move the whole thing. Move the playhead, then drag a slider to keyframe.</p>
${picked(o, r, sl) || whole(o, r, sl)}<h4>${r.bones ? "Bones" : "Limbs"}</h4>${joints.map(p => sl("a_" + p.id, esc(p.name), -180, 180, 1)).join("")}
<h4>Quick motion</h4><select id=rgsel style="width:100%">${joints.map(p => `<option value=${p.id} ${p.id === SP ? "selected" : ""}>${esc(p.name)}</option>`).join("")}</select>
<div class=r><button data-rg=wave>Wave</button><button data-rg=swing>Walk swing</button></div>`;
};
function whole(o, r, sl) {
  const note = r.bones || r.parts.length < 2 ? "" : `<p class=h>Whole rig selected: these change every picture together. Click a picture to adjust just that part.</p>`;
  return `<h4>Whole rig</h4>${note}${sl("sx", "Width", -3, 3, .05)}${sl("sy", "Height", .1, 3, .05)}${sl("rot", "Rotate", -180, 180, 1)}` +
    (r.bones ? "" : `<label style="display:block;margin-top:6px">Squish (squash / stretch)<input type=range data-rgq=all min=-.8 max=.8 step=.02 value=0 style="width:100%"></label>`) +
    (r.bones || r.parts.length < 2 ? "" : "");
}
function picked(o, r, sl) {
  if (r.bones || r.parts.length < 2) return "";
  const p = PICK && PICK.o === o.id && r.parts.find(a => a.id === PICK.p);
  if (!p) return "";
  const child = r.parts.some(a => a.id === p.parent);
  if (child) ensure(o, p.id);
  return `<h4>Selected part: ${esc(p.name)}</h4>${child ? sl("mx_" + p.id, "Move left / right", -800, 800, 1) + sl("my_" + p.id, "Move up / down", -800, 800, 1) : ""}${sl("a_" + p.id, "Turn this part", -180, 180, 1)}<label style="display:block;margin-top:6px">Squish (squash / stretch)<input type=range data-rgq="${p.id}" min=-.8 max=.8 step=.02 value="${squishOf(o, p.id)}" style="width:100%"></label>${sl("sx_" + p.id, "Width", -3, 3, .02)}${sl("sy_" + p.id, "Height", .1, 3, .02)}<div class=r><button data-rg=zero>Reset this part</button><button data-rg=whole>Select whole rig</button></div>`;
}
const sget = (v, k) => v[k] == null ? 1 : v[k];
function squishOf(o, id) { const v = ev(o, t), y = sget(v, "sy_" + id); return +(1 - y).toFixed(2); }
let dragging = false, WB = [1, 1];
/* one slider: squash (flatter and wider) or stretch (taller and thinner), keeping the volume */
$("#insp").addEventListener("input", e => {
  const id = e.target.dataset.rgq, o = cur(); if (id == null || !o || o.type !== "rig") return;
  if (!dragging) { snap(); dragging = true; const v0 = ev(o, t); WB = [v0.sx, v0.sy]; }
  if (id === "all") { const f = 1 - +e.target.value; setP(o, "sx", +(WB[0] / f).toFixed(3)); setP(o, "sy", +(WB[1] * f).toFixed(3)); tlr(); return; }
  ensure(o, +id); const a = +e.target.value, y = 1 - a, x = +(1 / y).toFixed(3);
  setP(o, "sy_" + id, +y.toFixed(3)); setP(o, "sx_" + id, x); tlr();
});
$("#insp").addEventListener("change", e => { if (e.target.dataset.rgq) { dragging = false; ui(); } });
$("#insp").addEventListener("input", e => {
  const k = e.target.dataset.rgp, o = cur(); if (!k || !o || o.type !== "rig") return;
  if (!dragging) { snap(); dragging = true; }
  setP(o, k, +e.target.value); tlr();
});
$("#insp").addEventListener("change", e => {
  if (e.target.dataset.rgp) { dragging = false; ui(); }
  if (e.target.id === "rgsel") SP = +e.target.value;
});
$("#insp").addEventListener("click", e => {
  const a = e.target.dataset.rg, o = cur(); if (!a || !o || o.type !== "rig") return;
  if (a === "edit") return open(o.rig);
  snap();
  if (a === "whole") { PICK = null; return insp(), tlr(), draw && ui(); }
  if (a === "zero") { if (PICK) { ensure(o, PICK.p); for (const n of ["a_", "mx_", "my_"]) setP(o, n + PICK.p, 0); setP(o, "sx_" + PICK.p, 1); setP(o, "sy_" + PICK.p, 1); } }
  else if (a === "del") { S.objs = S.objs.filter(x => x !== o); sel = null; }
  else {
    const k = "a_" + SP, from = ev(o, t)[k] || 0;
    const seq = a === "wave" ? [0, 35, -15, 35, -15, 0] : [0, 28, 0, -28, 0, 28, 0, -28, 0];
    const need = (seq.length - 1) * .25, end = t + need;
    if (end > S.dur) { S.dur = Math.ceil(end); }
    o.keys.forEach(q => { if (q.t >= t - .001 && q.t <= end + .001) delete q.v[k]; });
    seq.forEach((d, i) => kAt(o, t + i * .25).v[k] = from + d);
    st("Added motion. Press Play to see it.");
  }
  ui(1);
});

/* ---------- library buttons (2D only) ---------- */
const _lib = lib;
lib = function () {
  _lib();
  if (S.mode === "3d" || (tab !== "balls" && tab !== "scene")) return;
  const d = document.createElement("div");
  d.style.cssText = "background:var(--p2);border-radius:8px;padding:6px;margin-top:6px";
  d.innerHTML = `<b>Your characters</b><button data-rgl=new class=pri style="width:100%;margin-top:4px">✏️ Draw &amp; Rig Studio</button>` +
    Object.entries(S.rigs || {}).map(([id, r]) => `<div class=r><button data-rgl=add data-id=${id} style="flex:1">+ ${esc(r.name)}</button><button data-rgl=ed data-id=${id}>Edit</button></div>`).join("");
  const L = $("#lib"); L.insertBefore(d, L.children[1] || null);
};
$("#lib").addEventListener("click", e => {
  const a = e.target.dataset.rgl; if (!a) return;
  if (a === "new") open(); else if (a === "add") addToScene(e.target.dataset.id); else open(e.target.dataset.id);
});

/* ---------- studio ---------- */
let bones = [], bsel = 0, bdrag = null, skin = null, el, cv, cx, parts, act, tool, hist, future, nid, editId, view, poly, down, last, shapeBase, dirty;
const mk = () => { const c = document.createElement("canvas"); c.width = c.height = N; return c; };
const g2 = c => c.getContext("2d", { willReadFrequently: true });
const copy = c => { const d = mk(); g2(d).drawImage(c, 0, 0); return d; };
const A = () => parts.find(p => p.id === act);
const q = s => el.querySelector(s);
const newPart = (name, c) => ({ id: nid++, name: name || "Part " + nid, cv: c || mk(), orig: null, px: N / 2, py: N / 2, parent: 0, test: 0 });
/* history: canvases are never changed once stored (copy on write) */
const state = () => ({ act: act, bsel: bsel, parts: parts.map(p => ({ ...p })), bones: bones.map(b => ({ ...b })) });
const push = () => { hist.push(state()); if (hist.length > 30) hist.shift(); future = []; dirty = true; };
function edit() { push(); const p = A(); p.cv = copy(p.cv); return p; }
function step(from, to) { if (!from.length) return; to.push(state()); const s = from.pop(); parts = s.parts; act = s.act; bones = s.bones; bsel = s.bsel; skin = null; list(); paint(); }

function bounds(c) {
  const d = g2(c).getImageData(0, 0, N, N).data; let a = N, b = N, x = -1, y = -1;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) if (d[(j * N + i) * 4 + 3] > 8) { if (i < a) a = i; if (i > x) x = i; if (j < b) b = j; if (j > y) y = j; }
  return x < 0 ? null : { x: a, y: b, w: x - a + 1, h: y - b + 1 };
}
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
/* flood fill over pixels that match one of the reference colours */
function flood(data, seeds, refs, tol) {
  const hit = new Uint8Array(N * N), stack = [];
  const dist = (i, r) => Math.max(Math.abs(data[i] - r[0]), Math.abs(data[i + 1] - r[1]), Math.abs(data[i + 2] - r[2]), Math.abs(data[i + 3] - r[3]));
  const test = n => { if (!hit[n] && refs.some(r => dist(n * 4, r) <= tol)) { hit[n] = 1; stack.push(n); } };
  seeds.forEach(test);
  while (stack.length) {
    const n = stack.pop(), x = n % N;
    if (x > 0) test(n - 1); if (x < N - 1) test(n + 1); if (n >= N) test(n - N); if (n < N * N - N) test(n + N);
  }
  return hit;
}
function erase(im, hit) {
  const d = im.data;
  for (let n = 0; n < N * N; n++) if (hit[n]) d[n * 4 + 3] = 0;
  /* soften the cut edge by one pixel */
  for (let n = N; n < N * N - N; n++) if (!hit[n] && d[n * 4 + 3] && (hit[n - 1] || hit[n + 1] || hit[n - N] || hit[n + N])) d[n * 4 + 3] = d[n * 4 + 3] * .6;
}
const px = (d, n) => [d[n * 4], d[n * 4 + 1], d[n * 4 + 2], d[n * 4 + 3]];
function autoRemove() {
  const b = bounds(A().cv); if (!b) return;
  const p = edit(), c = g2(p.cv), im = c.getImageData(0, 0, N, N), edge = [];
  for (let i = b.x; i < b.x + b.w; i++) edge.push(b.y * N + i, (b.y + b.h - 1) * N + i);
  for (let j = b.y; j < b.y + b.h; j++) edge.push(j * N + b.x, j * N + b.x + b.w - 1);
  /* background colours = the most common colours along the picture's edge */
  const count = {};
  edge.forEach(n => { const v = px(im.data, n); if (v[3] < 9) return; const k = v.map(a => a >> 4).join(); (count[k] || (count[k] = { n: 0, v: v })).n++; });
  const refs = Object.values(count).sort((a, b) => b.n - a.n).slice(0, 3).filter(a => a.n > edge.length * .08).map(a => a.v);
  if (!refs.length) return msg("No plain background found. Use the Magic eraser or Lasso instead.");
  erase(im, flood(im.data, edge, refs, +q("#rtol").value)); c.putImageData(im, 0, 0); paint();
  msg("Background removed. Adjust Strength and Undo if needed; Restore brush paints parts back.");
}
function wand(x, y) {
  const p = edit(), c = g2(p.cv), im = c.getImageData(0, 0, N, N), n = y * N + x;
  if (im.data[n * 4 + 3] < 9) return;
  erase(im, flood(im.data, [n], [px(im.data, n)], +q("#rtol").value)); c.putImageData(im, 0, 0);
}
function bucket(x, y) {
  const p = edit(), c = g2(p.cv), im = c.getImageData(0, 0, N, N), n = y * N + x, col = rgb(q("#rcol").value);
  const hit = flood(im.data, [n], [px(im.data, n)], +q("#rtol").value);
  /* grow by one pixel so no gap is left next to outlines */
  for (let i = 0; i < N * N; i++) {
    const near = hit[i] || ((hit[i - 1] || hit[i + 1] || hit[i - N] || hit[i + N]) && im.data[i * 4 + 3] < 200);
    if (near) { im.data[i * 4] = col[0]; im.data[i * 4 + 1] = col[1]; im.data[i * 4 + 2] = col[2]; im.data[i * 4 + 3] = 255; }
  }
  c.putImageData(im, 0, 0);
}
function stroke(a, b) {
  const c = g2(A().cv), size = +q("#rsize").value;
  c.save(); c.lineCap = c.lineJoin = "round"; c.lineWidth = size;
  if (tool === "restore") {
    const o = A().orig;
    if (o) {
      const steps = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / (size / 4)) + 1;
      c.beginPath();
      for (let i = 0; i <= steps; i++) { const x = a[0] + (b[0] - a[0]) * i / steps, y = a[1] + (b[1] - a[1]) * i / steps; c.moveTo(x + size / 2, y); c.arc(x, y, size / 2, 0, 7); }
      c.clip(); c.drawImage(o, 0, 0);
    }
  } else {
    if (tool === "eraser") c.globalCompositeOperation = "destination-out";
    c.strokeStyle = q("#rcol").value; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1] + .01); c.stroke();
  }
  c.restore();
}
function shape(a, b) {
  const p = A(), c = g2(p.cv); c.clearRect(0, 0, N, N); c.drawImage(shapeBase, 0, 0);
  c.save(); c.lineCap = "round"; c.lineWidth = +q("#rsize").value; c.strokeStyle = c.fillStyle = q("#rcol").value; c.beginPath();
  if (tool === "line") { c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); }
  else if (tool === "rect") c.rect(a[0], a[1], b[0] - a[0], b[1] - a[1]);
  else c.ellipse((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.abs(b[0] - a[0]) / 2, Math.abs(b[1] - a[1]) / 2, 0, 0, 7);
  if (q("#rfill").checked && tool !== "line") c.fill(); else c.stroke();
  c.restore();
}
/* where a cut-out limb touches what is left behind: that is where its joint belongs */
function seam(cut, rest) {
  const a = g2(cut).getImageData(0, 0, N, N).data, b = g2(rest).getImageData(0, 0, N, N).data, pts = [];
  const on = (d, n) => d[n * 4 + 3] > 100;
  for (let y = 2; y < N - 2; y++) for (let x = 2; x < N - 2; x++) {
    const n = y * N + x;
    if (on(a, n) && [-1, 1, -2, 2, -N, N, -2 * N, 2 * N].some(o => on(b, n + o) && !on(a, n + o))) pts.push([x, y]);
  }
  if (!pts.length) return null;
  const x = pts.reduce((t, p) => t + p[0], 0) / pts.length, y = pts.reduce((t, p) => t + p[1], 0) / pts.length;
  const spread = Math.sqrt(pts.reduce((t, p) => t + (p[0] - x) ** 2 + (p[1] - y) ** 2, 0) / pts.length);
  return { x: Math.round(x), y: Math.round(y), r: Math.max(4, Math.min(45, spread * 1.5)) };
}
/* leave a round patch under the joint, so bending leaves less of a gap */
function overlap(limb, rest, before, x, y, r) {
  for (const t of [rest]) {      /* only behind the limb: patching the limb too leaves a body-coloured bump on it */
    const c = g2(t); c.save(); c.beginPath(); c.arc(x, y, r, 0, 7); c.clip(); c.globalCompositeOperation = "destination-over"; c.drawImage(before, 0, 0); c.restore();
  }
}
/* the front-most part with a visible pixel under the pointer */
const partAt = (x, y) => parts.slice().reverse().find(p => g2(p.cv).getImageData(x, y, 1, 1).data[3] > 20);
function lassoCut() {
  if (!poly || poly.length < 3) { poly = null; return paint(); }
  const path = c => { c.beginPath(); poly.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.closePath(); };
  /* cut from whichever part has the most pixels inside the loop (the selected one wins a tie) */
  let src = null, cut = null, most = 0;
  for (const p of [A(), ...parts.slice().reverse()]) {
    const t = mk(), g = g2(t); g.save(); path(g); g.clip(); g.drawImage(p.cv, 0, 0); g.restore();
    const d = g.getImageData(0, 0, N, N).data; let count = 0;
    for (let i = 3; i < d.length; i += 4) if (d[i] > 20) count++;
    if (count > most) { most = count; src = p; cut = t; }
  }
  if (!src) { poly = null; paint(); return msg("Nothing inside the loop. Draw it around part of your character."); }
  const b = bounds(cut) || { x: 0, y: 0, w: N, h: N }, before = src.cv;
  push();
  src.cv = copy(src.cv); const s = g2(src.cv); s.save(); s.globalCompositeOperation = "destination-out"; path(s); s.fill(); s.restore();
  const np = newPart("Limb " + nid, cut);
  np.parent = src.id; np.orig = src.orig;
  const j = seam(cut, src.cv);
  np.px = j ? j.x : Math.round(b.x + b.w / 2); np.py = j ? j.y : Math.round(b.y + b.h / 2);
  if (j) overlap(cut, src.cv, before, j.x, j.y, j.r);
  parts.push(np); act = np.id; poly = null; list(); setTool("pivot");
  msg(j ? "Cut. The red dot is the joint: click to move it. For the next limb, press Lasso cut again." : "Cut. Click to place the joint. For the next limb, press Lasso cut again.");
}
function importImages(files) {
  [...files].forEach(f => {
    /* read as a data: URL: some previews block blob: pictures */
    const rd = new FileReader(), im = new Image();
    const fail = () => msg("Could not read " + (f.name || "that image") + ". Use a PNG, JPG or WEBP picture (iPhone HEIC photos do not work).");
    im.onload = () => {
      const w = im.naturalWidth || 512, h = im.naturalHeight || 512, s = Math.min(700 / w, 700 / h), c = mk();
      g2(c).drawImage(im, (N - w * s) / 2, (N - h * s) / 2, w * s, h * s);
      push();
      const p = newPart((f.name || "Picture").replace(/\.[^.]+$/, "").slice(0, 24), c); p.orig = copy(c);
      if (parts.length === 1 && !bounds(parts[0].cv)) parts = [];
      parts.push(p); act = p.id; list(); setTool("move");
      msg("Imported. Drag to move it, use + / - to resize, then press Remove background.");
    };
    im.onerror = rd.onerror = fail;
    rd.onload = () => im.src = rd.result;
    rd.readAsDataURL(f);
  });
}
function resize(f) {
  const b = bounds(A().cv); if (!b) return;
  const p = edit(), mx = b.x + b.w / 2, my = b.y + b.h / 2;
  const redo = src => { const d = mk(), c = g2(d); c.translate(mx, my); c.scale(f, f); c.translate(-mx, -my); c.drawImage(src, 0, 0); return d; };
  p.cv = redo(p.cv); if (p.orig) p.orig = redo(p.orig);
  p.px = mx + (p.px - mx) * f; p.py = my + (p.py - my) * f; paint();
}
function flip() {
  const b = bounds(A().cv); if (!b) return;
  const p = edit(), mx = b.x + b.w / 2;
  const redo = src => { const d = mk(), c = g2(d); c.translate(2 * mx, 0); c.scale(-1, 1); c.drawImage(src, 0, 0); return d; };
  p.cv = redo(p.cv); if (p.orig) p.orig = redo(p.orig); p.px = 2 * mx - p.px; paint();
}
const composite = () => { const c = mk(), g = g2(c); parts.forEach(p => g.drawImage(p.cv, 0, 0)); return c; };
/* where each bone is on screen right now */
function posed() {
  const m = tool === "bpose" ? boneMatrices(bones, b => b.test) : null;
  return bones.map((b, i) => { if (!m) return b; const q = m[i], at = (x, y) => [q.a * x + q.c * y + q.e, q.b * x + q.d * y + q.f], a = at(b.x1, b.y1), z = at(b.x2, b.y2); return { id: b.id, x1: a[0], y1: a[1], x2: z[0], y2: z[1] }; });
}
function nearBone(x, y, max) { let best = null, d = max; posed().forEach(b => { const n = segDist(x, y, b); if (n < d) { d = n; best = b; } }); return best; }
function drawBones() {
  for (const b of posed()) {
    const dx = b.x2 - b.x1, dy = b.y2 - b.y1, l = Math.hypot(dx, dy) || 1, wx = -dy / l * 9, wy = dx / l * 9;
    cx.beginPath(); cx.moveTo(b.x1, b.y1); cx.lineTo(b.x1 + dx * .2 + wx, b.y1 + dy * .2 + wy); cx.lineTo(b.x2, b.y2); cx.lineTo(b.x1 + dx * .2 - wx, b.y1 + dy * .2 - wy); cx.closePath();
    cx.fillStyle = b.id === bsel ? "rgba(255,170,0,.9)" : "rgba(255,255,255,.75)"; cx.strokeStyle = "#111"; cx.lineWidth = 2; cx.fill(); cx.stroke();
    cx.beginPath(); cx.arc(b.x1, b.y1, 6, 0, 7); cx.fillStyle = "#ff3b3b"; cx.fill(); cx.stroke();
  }
}
function paint() {
  cx.clearRect(0, 0, N, N);
  const posing = tool === "pose", boneTool = tool === "bone" || tool === "badjust" || tool === "bpose";
  if (tool === "bpose" && bones.length) {
    if (!skin) skin = buildSkin(composite(), 0, 0, bones.map(b => ({ ...b })));
    skin.bones.forEach(a => a.test = (bones.find(b => b.id === a.id) || {}).test || 0);
    drawSkin(cx, skin, b => b.test);
  } else for (const p of parts) {
    cx.save();
    if (posing) chain(cx, parts, p, a => a.test);
    cx.globalAlpha = tool === "pivot" && p.id !== act ? .45 : 1;
    cx.drawImage(p.cv, 0, 0); cx.restore();
  }
  const a = A();
  if (a && (tool === "pivot" || posing)) {
    cx.save(); if (posing) chain(cx, parts, a, p => p.test);
    cx.strokeStyle = "#fff"; cx.fillStyle = "#ff3b3b"; cx.lineWidth = 3; cx.beginPath(); cx.arc(a.px, a.py, 8, 0, 7); cx.fill(); cx.stroke(); cx.restore();
  }
  if ((tool === "bone" || tool === "badjust") && bones.length && !bdrag) {
    if (!skin) skin = buildSkin(composite(), 0, 0, bones.map(b => ({ ...b })));
    tint(cx, skin);
  }
  if (boneTool) { cx.save(); drawBones(); cx.restore(); }
  if (poly) { cx.save(); cx.setLineDash([7, 5]); cx.lineWidth = 2; cx.strokeStyle = "#ff2d55"; cx.beginPath(); poly.forEach((p, i) => i ? cx.lineTo(p[0], p[1]) : cx.moveTo(p[0], p[1])); cx.stroke(); cx.restore(); }
}
const isChild = (id, of) => { const seen = new Set(); for (let p = parts.find(a => a.id === id); p && !seen.has(p.id); p = parts.find(a => a.id === p.parent)) { if (p.id === of) return true; seen.add(p.id); } return false; };
function listBones() {
  const sel_ = bones.find(a => a.id === bsel);
  if (sel_) { q("#rbw").value = sel_.r || 40; q("#rbback").checked = !!sel_.back; }
  q("#rblist").innerHTML = bones.map(b => `<button data-bone="${b.id}" class="${b.id === bsel ? "on" : ""}">${esc(b.name)}</button>`).join("") || "<i>No bones yet</i>";
  const b = bones.find(a => a.id === bsel);
  q("#rbedit").hidden = !b;
  if (!b) return;
  const under = (a, id) => { const seen = new Set(); for (let p = a; p && !seen.has(p.id); p = bones.find(z => z.id === p.parent)) { if (p.id === id) return true; seen.add(p.id); } return false; };
  q("#rbname").value = b.name;
  q("#rbpar").innerHTML = `<option value=0>(nothing)</option>` + bones.filter(a => !under(a, b.id)).map(a => `<option value=${a.id} ${a.id === b.parent ? "selected" : ""}>${esc(a.name)}</option>`).join("");
}
function list() {
  listBones();
  q("#rparts").innerHTML = parts.slice().reverse().map(p => `<button data-part="${p.id}" class="${p.id === act ? "on" : ""}">${esc(p.name)}</button>`).join("");
  const a = A();
  q("#rname").value = a.name;
  q("#rpar").innerHTML = `<option value=0>(nothing - main part)</option>` + parts.filter(p => !isChild(p.id, a.id)).map(p => `<option value=${p.id} ${p.id === a.parent ? "selected" : ""}>${esc(p.name)}</option>`).join("");
}
const HELP = {
  bone: "Colours show what each bone moves. Drag from the joint toward the tip. First bone: the body. Then start each arm or leg at its shoulder or hip. To continue a limb, start on the tip of the last bone.",
  badjust: "Colours show what each bone moves. Drag bone ends to move them. Wrong colour? Select the bone and change Grab width.",
  bpose: "Drag a bone to bend your character. This is only a test.",
  brush: "Draw on the selected part. Tip: make a new part for each arm, leg, eye or mouth.", eraser: "Erase from the selected part.",
  restore: "Paint back pixels of an imported picture that were erased.", bucket: "Click to fill an area with colour.",
  line: "Drag to draw a line.", rect: "Drag to draw a rectangle.", oval: "Drag to draw a circle or oval.",
  wand: "Click a background colour to erase that area. Strength sets how much similar colour goes.",
  lasso: "Loop around one limb, crossing it where it should bend. The joint is placed for you.", move: "Drag to move the selected part.",
  pivot: "Click where the selected part should rotate (its joint). Set 'Attached to' on the right.",
  pose: "Grab any limb and drag to bend it. Attached parts follow. This is only a test."
};
const msg = m => q("#rmsg").textContent = m;
function setTool(n) {
  tool = n; poly = null; skin = null; bdrag = null;
  if (n === "bpose" && !bones.length) tool = n = "bone";
  el.querySelectorAll("[data-tool]").forEach(b => b.classList.toggle("on", b.dataset.tool === n));
  msg(HELP[n]); paint();
}
const pos = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * N / r.width, (e.clientY - r.top) * N / r.height]; };
function onDown(e) {
  if (e.button) return;
  cv.setPointerCapture(e.pointerId);
  const m = pos(e), x = Math.max(0, Math.min(N - 1, m[0] | 0)), y = Math.max(0, Math.min(N - 1, m[1] | 0));
  down = last = m;
  if (tool === "bone") {
    push();
    /* snap to a bone tip to continue a chain */
    const tip = bones.find(b => Math.hypot(b.x2 - x, b.y2 - y) < 18);
    const on = tip || nearBone(x, y, 70) || bones[0];
    const b = { id: nid++, name: bones.length ? "Bone " + (bones.length + 1) : "Body", parent: on ? on.id : 0, x1: tip ? tip.x2 : x, y1: tip ? tip.y2 : y, x2: x, y2: y, test: 0 };
    bones.push(b); bsel = b.id; bdrag = { b: b, end: 2 }; return paint();
  }
  if (tool === "badjust") {
    let best = 24; bdrag = null;
    bones.forEach(b => [1, 2].forEach(e => { const d = Math.hypot(b["x" + e] - x, b["y" + e] - y); if (d < best || (d === best && e === 1)) { best = d; bdrag = { id: b.id, end: e }; } }));
    if (bdrag) { push(); bdrag.b = bones.find(b => b.id === bdrag.id); bsel = bdrag.id; listBones(); }
    return paint();
  }
  if (tool === "bpose") {
    const hit = nearBone(x, y, 45); bdrag = null;
    if (hit) { bsel = hit.id; bdrag = { b: bones.find(b => b.id === hit.id), at: [hit.x1, hit.y1] }; listBones(); }
    return paint();
  }
  if (tool === "brush" || tool === "eraser" || tool === "restore") {
    if (tool === "restore" && !A().orig) { down = null; return msg("Restore only works on imported pictures."); }
    edit(); stroke(m, m);
  } else if (tool === "line" || tool === "rect" || tool === "oval") { const p = edit(); shapeBase = copy(p.cv); }
  else if (tool === "wand") wand(x, y);
  else if (tool === "bucket") bucket(x, y);
  else if (tool === "lasso") poly = [m];
  else if (tool === "move") { const p = edit(); down = { m: m, cv: p.cv, orig: p.orig, px: p.px, py: p.py }; }
  else if (tool === "pivot") { push(); A().px = x; A().py = y; }
  else if (tool === "pose") {
    /* grab whichever limb is under the pointer, in its current test pose */
    const hit = parts.slice().reverse().find(p => {
      const c = g2(mk()); chain(c, parts, p, a => a.test); c.drawImage(p.cv, 0, 0);
      return c.getImageData(x, y, 1, 1).data[3] > 20;
    });
    if (hit) { act = hit.id; list(); }
  }
  paint();
}
function onMove(e) {
  if (!down) return;
  const m = pos(e);
  if (tool === "bone" || tool === "badjust" || tool === "bpose") {
    if (!bdrag) return;
    if (tool === "bpose") { const ang = p => Math.atan2(p[1] - bdrag.at[1], p[0] - bdrag.at[0]) * 180 / Math.PI; bdrag.b.test += ((ang(m) - ang(last) + 540) % 360) - 180; }
    else { bdrag.b["x" + bdrag.end] = Math.round(m[0]); bdrag.b["y" + bdrag.end] = Math.round(m[1]); }
    last = m; return paint();
  }
  if (tool === "brush" || tool === "eraser" || tool === "restore") stroke(last, m);
  else if (tool === "line" || tool === "rect" || tool === "oval") shape(down, m);
  else if (tool === "lasso") poly.push(m);
  else if (tool === "move") {
    const p = A(), dx = Math.round(m[0] - down.m[0]), dy = Math.round(m[1] - down.m[1]);
    const shift = s => { const d = mk(); g2(d).drawImage(s, dx, dy); return d; };
    p.cv = shift(down.cv); if (down.orig) p.orig = shift(down.orig); p.px = down.px + dx; p.py = down.py + dy;
  } else if (tool === "pose") {
    const a = A();
    /* the joint moves when a parent is posed, so find where it is now */
    const g = cx; g.save(); g.setTransform(1, 0, 0, 1, 0, 0); chain(g, parts, a, q => q.test);
    const j = g.getTransform().transformPoint({ x: a.px, y: a.py }); g.restore();
    const ang = p => Math.atan2(p[1] - j.y, p[0] - j.x) * 180 / Math.PI;
    a.test += ((ang(m) - ang(last) + 540) % 360) - 180;
  }
  last = m; paint();
}
function onUp() {
  if (down && tool === "lasso") lassoCut();
  if (down && tool === "bone" && bdrag) {
    const b = bdrag.b;
    if (Math.hypot(b.x2 - b.x1, b.y2 - b.y1) < 15) { bones = bones.filter(a => a !== b); hist.pop(); bsel = 0; msg("Drag, don't just click, to make a bone."); }
    listBones();
  }
  const wasBone = bdrag && (tool === "bone" || tool === "badjust");
  down = null; bdrag = null;
  if (wasBone) { skin = null; paint(); }
}

/* ---------- AI auto rig ---------- */
const VKEY = "cm_rig_groq_model";
const SYS = "You place a 2D animation skeleton on cartoon characters. Reply with JSON only. All coordinates are [x,y] from 0 to 1000, measured from the top-left corner of the picture.";
const flat = () => {
  const c = mk(), g = g2(c); g.fillStyle = "#808080"; g.fillRect(0, 0, N, N);
  g.drawImage(composite(), 0, 0);
  return c.toDataURL("image/jpeg", .9).split(",")[1];
};
const PROMPT = 'Place bones on this character (the background is flat grey). First a "Body" bone with parent null. Then only the limbs you can really see, for example head, upper arm and forearm, thigh and shin, tail, wing. A simple ball character may only need Body plus hands or a hat. Each bone starts at its joint (start) and runs inside the picture toward the tip (end). parent is the name of the bone it hangs from. At most 20 bones. Return {"bones":[{"name":"Body","parent":null,"start":[x,y],"end":[x,y]},{"name":"Head","parent":"Body","start":[x,y],"end":[x,y]}]}';
const point = v => Array.isArray(v) && v.length === 2 && v.every(n => isFinite(n)) ? v.map(n => Math.round(Math.max(0, Math.min(N, n * N / 1000)))) : null;
const key = s => String(s || "").trim().toLowerCase();
function parseBones(text) {
  const a = text.replace(/<think>[\s\S]*?<\/think>/g, ""), o = JSON.parse(a.slice(a.indexOf("{"), a.lastIndexOf("}") + 1));
  const list_ = (Array.isArray(o.bones) ? o.bones : []).slice(0, 20).map(b => ({ s: point(b.start), e: point(b.end), name: String(b.name || "Bone").slice(0, 24), up: b.parent }))
    .filter(b => b.s && b.e && Math.hypot(b.e[0] - b.s[0], b.e[1] - b.s[1]) > 5);
  if (!list_.length) throw new Error("no bones");
  const out = list_.map(b => ({ id: nid++, name: b.name, parent: 0, x1: b.s[0], y1: b.s[1], x2: b.e[0], y2: b.e[1], test: 0 }));
  const root = out[Math.max(0, list_.findIndex(b => !b.up))];
  out.forEach((b, i) => { const p = out.find(z => z !== b && key(z.name) === key(list_[i].up)); b.parent = b === root ? 0 : p ? p.id : root.id; });
  out.forEach(b => { const seen = new Set([b.id]); for (let z = b; z && z.parent; z = out.find(a => a.id === z.parent)) { if (seen.has(z.parent)) { z.parent = z === root ? 0 : root.id; break; } seen.add(z.parent); } });
  return out;
}
let aiRun = 0;
async function autoRig(box) {
  const ai = window.CMAI, cfg = ai.cfg(), prov = box.querySelector("#raprov").value;
  const k = box.querySelector("#rakey").value.trim(), model = box.querySelector("#ramodel").value.trim(), note = s => box.querySelector("#ranote").textContent = s;
  if (!k) return note("Paste your API key first.");
  if (!model) return note("Type a model name first.");
  cfg.provider = prov; cfg.keys[prov] = k;
  if (prov === "gemini") cfg.models.gemini = model; else try { localStorage.setItem(VKEY, model); } catch (e) {}
  ai.save();
  if (!parts.some(p => bounds(p.cv))) return note("Draw or import a character first.");
  const run = ++aiRun, mine = el, before = hist.length, was = parts.map(p => p.cv);
  const go = box.querySelector("#rago"); go.disabled = true; note("Asking the AI... this can take up to a minute. Do not edit while it works.");
  let r;
  try { r = await ai.call({ provider: prov, key: k, model: model, system: SYS, prompt: PROMPT, image: flat(), temperature: .2, maxTokens: prov === "groq" ? 4500 : 16000 }); }
  catch (e) { r = { ok: false, error: String(e.message || e) }; }
  if (run !== aiRun || el !== mine || !box.isConnected) return;      /* cancelled or closed */
  go.disabled = false;
  if (!r.ok) return note(r.error);
  if (hist.length !== before || was.length !== parts.length || was.some((c, i) => parts[i].cv !== c)) return note("The drawing changed while the AI was working. Press Auto rig again.");
  const old = state();
  try {
    const made = parseBones(r.text);
    bones = made; bsel = 0; hist.push(old); future = []; dirty = true; box.remove(); list(); setTool("bpose");
    msg("AI added " + made.length + " bones. Drag one to test. Use Adjust bone to fix their position. Undo reverts it.");
  } catch (e) { note("The AI answer could not be used. Try again, or rig by hand."); }
}
function aiPanel() {
  if (!window.CMAI) return msg("AI is not available here.");
  if (el.querySelector("#raibox")) return;
  const cfg = window.CMAI.cfg(), box = document.createElement("div");
  box.id = "raibox";
  box.style.cssText = "position:absolute;top:60px;left:50%;transform:translateX(-50%);width:min(420px,92vw);background:#222632;border:1px solid #555d70;border-radius:10px;padding:14px;display:flex;flex-direction:column;gap:8px;box-shadow:0 10px 40px #000a;z-index:2";
  box.innerHTML = `<b>AI auto rig</b><span>The AI places bones for you (this replaces any bones you have). Your picture is sent to the AI service you pick.</span>
<select id=raprov><option value=gemini>Google Gemini</option><option value=groq>Groq</option></select>
<input type=password id=rakey placeholder="API key"><label>Model (must accept images)<input type=text id=ramodel style="width:100%;box-sizing:border-box"></label>
<div style="display:flex;gap:6px"><button id=rago class=pri>Auto rig</button><button id=racancel>Cancel</button></div><span id=ranote></span>`;
  el.appendChild(box);
  const prov = box.querySelector("#raprov"), fill = () => {
    box.querySelector("#rakey").value = cfg.keys[prov.value] || "";
    let g = ""; try { g = localStorage.getItem(VKEY) || ""; } catch (e) {}
    box.querySelector("#ramodel").value = prov.value === "gemini" ? cfg.models.gemini : g || "qwen/qwen3.8-27b";
  };
  prov.value = cfg.provider === "groq" ? "groq" : "gemini"; prov.onchange = fill; fill();
  box.querySelector("#rago").onclick = () => autoRig(box);
  box.querySelector("#racancel").onclick = () => { aiRun++; box.remove(); };
}

function saveRig(add) {
  const out = [];
  const art = bones.length ? [{ id: parts[0].id, name: "Picture", cv: composite(), px: N / 2, py: N / 2, parent: 0 }] : parts;
  for (const p of art) {
    /* an untouched picture keeps its stored file, so editing a rig does not make it blurrier */
    if (p.src && p.src.cv === p.cv) { const s = p.src; out.push({ id: p.id, name: p.name, k: s.k, x: s.x, y: s.y, w: s.w, h: s.h, px: p.px, py: p.py, parent: p.parent }); continue; }
    const b = bounds(p.cv); if (!b) continue;
    const c = document.createElement("canvas"); c.width = b.w; c.height = b.h;
    c.getContext("2d").drawImage(p.cv, -b.x, -b.y);
    out.push({ id: p.id, name: p.name, k: fxPimg(c.toDataURL("image/png")), x: b.x, y: b.y, w: b.w, h: b.h, px: p.px, py: p.py, parent: p.parent });
  }
  if (!out.length) return msg("Draw or import something first.");
  /* an empty part that was a parent is skipped, so detach its children */
  out.forEach(p => { if (!out.some(a => a.id === p.parent)) p.parent = 0; });
  const x0 = Math.min(...out.map(p => p.x)), y0 = Math.min(...out.map(p => p.y)), x1 = Math.max(...out.map(p => p.x + p.w)), y1 = Math.max(...out.map(p => p.y + p.h));
  const name = q("#rchar").value.trim() || "My character";
  snap();
  S.rigs = { ...(S.rigs || {}) };
  const id = editId || "r" + Date.now().toString(36);
  const sc = S.rigs[id] && S.rigs[id].sc;
  S.rigs[id] = { name: name, ...(sc ? { sc: sc } : {}), bones: bones.length ? bones.map(b => ({ id: b.id, name: b.name, parent: b.parent, x1: b.x1, y1: b.y1, x2: b.x2, y2: b.y2, r: b.r, back: b.back })) : null, parts: out, w: x1 - x0, h: y1 - y0, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 };
  S.objs.forEach(o => { if (o.type === "rig" && o.rig === id) { o.name = name; (S.rigs[id].bones || out).forEach(p => { if (o.base["a_" + p.id] === undefined) o.base["a_" + p.id] = 0; }); } });
  editId = id; dirty = false; shut();
  if (add) addToScene(id); else ui(1);
  st("Saved " + name + ".");
}
const keys = e => {
  e.stopImmediatePropagation();
  if ((e.ctrlKey || e.metaKey) && e.type === "keydown" && !/INPUT|TEXTAREA/.test(e.target.tagName)) {
    const k = e.key.toLowerCase();
    if (k === "z" && !e.shiftKey) { e.preventDefault(); step(hist, future); }
    else if (k === "y" || k === "z") { e.preventDefault(); step(future, hist); }
  }
};
const pasted = e => {
  const files = [...(e.clipboardData && e.clipboardData.files || [])].filter(f => /^image\//.test(f.type));
  if (files.length) { e.preventDefault(); e.stopImmediatePropagation(); importImages(files); }
};
function shut() { removeEventListener("paste", pasted, true); removeEventListener("keydown", keys, true); el.remove(); el = null; }
function build() {
  el = document.createElement("div"); el.id = "rgst";
  const tools = [["brush", "🖌 Brush"], ["eraser", "🧽 Eraser"], ["bucket", "🪣 Fill"], ["line", "／ Line"], ["rect", "▭ Box"], ["oval", "◯ Oval"], ["wand", "🪄 Magic eraser"], ["restore", "♻ Restore"], ["move", "✥ Move art"]];
  el.innerHTML = `<style>#rgst{position:fixed;inset:0;z-index:99999;background:#14161c;color:#eee;display:flex;flex-direction:column;font:14px system-ui,sans-serif}
#rgst .bar{display:flex;gap:6px;flex-wrap:wrap;align-items:center;padding:8px;background:#1f222b}
#rgst button,#rgst select,#rgst input[type=password],#rgst input[type=text]{background:#2c303c;color:#eee;border:1px solid #444a5a;border-radius:6px;padding:6px 9px}
#rgst button{cursor:pointer}#rgst button.on,#rgst button.pri{background:#2a7de1;border-color:#2a7de1}
#rgst .mid{flex:1;display:flex;min-height:0}#rgst .side[hidden],#rgst [hidden]{display:none!important}#rgst .side{width:180px;padding:8px;overflow:auto;display:flex;flex-direction:column;gap:6px;background:#1a1d25}
#rgst .stage{flex:1;display:flex;align-items:center;justify-content:center;min-width:0;min-height:0;container-type:size;padding:6px}
#rgst canvas{width:min(100cqw,100cqh);height:min(100cqw,100cqh);touch-action:none;cursor:crosshair;background:repeating-conic-gradient(#ccc 0 25%,#fff 0 50%) 0 0/24px 24px}</style>
<div class=bar><b>Draw &amp; Rig Studio</b><input type=text id=rchar placeholder="Character name"><button data-act=import class=pri>📁 Import image</button><button data-act=auto>✨ Remove background</button><button data-act=airig class=pri>🤖 AI auto rig</button>
<label>Strength <input type=range id=rtol min=4 max=140 value=40></label><button data-act=undo>↶ Undo</button><button data-act=redo>↷ Redo</button><span style="flex:1"></span>
<button data-act=save>Save</button><button data-act=saveadd class=pri>Save &amp; add to scene</button><button data-act=close>✕ Close</button></div>
<div class=bar>${tools.map(a => `<button data-tool=${a[0]}>${a[1]}</button>`).join("")}<input type=color id=rcol value="#111111"><label>Size <input type=range id=rsize min=1 max=90 value=10></label><label><input type=checkbox id=rfill> Filled shapes</label></div>
<div class=mid><div class=side><b>🦴 Bone rigging</b><button data-tool=bone>➕ 1. Add bone</button><button data-tool=badjust>✋ Adjust bone</button><button data-tool=bpose>🕺 2. Test pose</button>
<div id=rblist style="display:flex;flex-direction:column;gap:4px"></div>
<div id=rbedit style="display:flex;flex-direction:column;gap:6px"><input type=text id=rbname><label>Follows<select id=rbpar style="width:100%"></select></label><label>Grab width<input type=range id=rbw min=4 max=220 style="width:100%"></label><label><input type=checkbox id=rbback> Draw behind body</label><button data-act=bdel>Delete bone</button></div>
<button data-act=breset>Reset pose</button><button data-act=bclear>Clear all bones</button>
<button data-act=big>Bigger art +</button><button data-act=small>Smaller art −</button><button data-act=flip>Flip art ⇋</button>
<details><summary>Cut-out rigging (advanced, only used without bones)</summary><div style="display:flex;flex-direction:column;gap:6px;margin-top:6px"><button data-tool=lasso>✂ Lasso cut</button><b>Selected part</b><input type=text id=rname><label>Attached to<select id=rpar style="width:100%"></select></label>
<button data-tool=pivot>📍 Set joint</button><button data-tool=pose>🕺 Test pose</button><button data-act=reset>Reset test pose</button></div></details></div>
<div class=stage><canvas width=${N} height=${N}></canvas></div>
<div class=side><b>Parts (top = front)</b><button data-act=add>+ New part</button><button data-act=up>▲ Forward</button><button data-act=dn>▼ Back</button><button data-act=dup>Duplicate</button><button data-act=rm>Delete part</button><div id=rparts style="display:flex;flex-direction:column;gap:4px"></div></div></div>
<div class=bar id=rmsg></div><input type=file id=rfile accept="image/*,.svg,.avif,.gif,.bmp" multiple hidden>`;
  document.body.appendChild(el);
  cv = q("canvas"); cx = cv.getContext("2d");
  el.ondragover = e => { e.preventDefault(); e.stopPropagation(); };
  el.ondrop = e => { e.preventDefault(); e.stopPropagation(); if (e.dataTransfer.files.length) importImages(e.dataTransfer.files); };
  addEventListener("paste", pasted, true);
  cv.onpointerdown = onDown; cv.onpointermove = onMove; cv.onpointerup = onUp; cv.onpointercancel = onUp;
  q("#rfile").onchange = e => { importImages(e.target.files); e.target.value = ""; };
  const setBone = (k, v) => { const i = bones.findIndex(a => a.id === bsel); if (i < 0) return; push(); bones[i][k] = v; skin = null; if (tool === "bpose") bones.forEach(b => b.test = 0); setTool("badjust"); };
  q("#rbw").onchange = e => setBone("r", +e.target.value);
  q("#rbback").onchange = e => setBone("back", e.target.checked);
  q("#rbname").onchange = e => { const b = bones.find(a => a.id === bsel); if (b) { push(); bones.find(a => a.id === bsel).name = e.target.value.trim() || b.name; listBones(); } };
  q("#rbpar").onchange = e => { push(); const b = bones.find(a => a.id === bsel); if (b) b.parent = +e.target.value; skin = null; paint(); };
  q("#rname").onchange = e => { push(); A().name = e.target.value.trim() || A().name; list(); };
  q("#rpar").onchange = e => { push(); A().parent = +e.target.value; paint(); };
  el.addEventListener("click", e => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.dataset.tool) return setTool(b.dataset.tool);
    if (b.dataset.part) { act = +b.dataset.part; list(); return paint(); }
    if (b.dataset.bone) { bsel = +b.dataset.bone; listBones(); return paint(); }

    const a = b.dataset.act, i = parts.findIndex(p => p.id === act);
    if (a === "import") q("#rfile").click();
    else if (a === "auto") autoRemove();
    else if (a === "airig") aiPanel();
    else if (!a) return;
    else if (a === "undo") step(hist, future);
    else if (a === "redo") step(future, hist);
    else if (a === "save") saveRig(false);
    else if (a === "saveadd") saveRig(true);
    else if (a === "close") { if (!dirty || confirm("Close without saving your changes?")) shut(); }
    else if (a === "breset") { bones.forEach(b => b.test = 0); paint(); }
    else if (a === "bdel" || a === "bclear") {
      if (!bones.length) return;
      push();
      const gone = bones.find(z => z.id === bsel);
      if (a === "bclear") bones = []; else if (gone) { bones = bones.filter(z => z !== gone); bones.forEach(z => { if (z.parent === gone.id) z.parent = gone.parent; }); }
      bsel = 0; skin = null; if (!bones.length) setTool("bone"); listBones(); paint();
    }
    else if (a === "reset") { parts.forEach(p => p.test = 0); paint(); }
    else if (a === "big") resize(1.1);
    else if (a === "small") resize(1 / 1.1);
    else if (a === "flip") flip();
    else {
      if (a === "rm" && parts.length === 1) return msg("A character needs at least one part.");
      push();
      if (a === "add") { const p = newPart(); p.parent = act; parts.push(p); act = p.id; }
      if (a === "dup") { const s = parts[i], p = { ...s, id: nid++, name: s.name + " copy" }; parts.splice(i + 1, 0, p); act = p.id; }
      if (a === "rm") { const gone = parts.splice(i, 1)[0]; parts.forEach(p => { if (p.parent === gone.id) p.parent = gone.parent; }); act = parts[Math.max(0, i - 1)].id; }
      const j = a === "up" ? i + 1 : a === "dn" ? i - 1 : -1;
      if (j >= 0 && j < parts.length) [parts[i], parts[j]] = [parts[j], parts[i]];
      list(); paint();
    }
  });
  addEventListener("keydown", keys, true);
}
async function open(id) {
  if (el) return;
  const r = id && S.rigs && S.rigs[id];
  let loaded = [];
  if (r) loaded = await Promise.all(r.parts.map(p => new Promise(res => {
    const c = mk(), im = new Image();
    im.onload = () => { g2(c).drawImage(im, p.x, p.y, p.w, p.h); res({ src: { cv: c, k: p.k, x: p.x, y: p.y, w: p.w, h: p.h }, id: p.id, name: p.name, cv: c, orig: copy(c), px: p.px, py: p.py, parent: p.parent, test: 0 }); };
    im.onerror = () => res({ id: p.id, name: p.name, cv: c, orig: null, px: p.px, py: p.py, parent: p.parent, test: 0 });
    im.src = S.pimg[p.k];
  })));
  editId = r ? id : null; hist = []; future = []; dirty = false; down = poly = null;
  bones = r && r.bones ? r.bones.map(b => ({ ...b, test: 0 })) : []; bsel = 0; skin = null;
  nid = Math.max(0, ...loaded.map(p => p.id), ...bones.map(b => b.id)) + 1;
  parts = loaded.length ? loaded : [newPart("Body")]; act = parts[0].id;
  build(); q("#rchar").value = r ? r.name : ""; list(); setTool(r && !r.bones && r.parts.length > 1 ? "brush" : bones.length ? "bpose" : "brush");
}
window.DrawRig = { open: open, add: addToScene };
lib();
})();
