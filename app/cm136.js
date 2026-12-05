/* ============================================================================
   Country Motion 1.13.9
   Part A: pure helpers (no DOM). Part B: editor features that plug into index.html.
   ========================================================================== */
(function (root) {
"use strict";
const P = {};

/* ---------- angles and snapping ---------- */
P.wrap180 = function (v) {
  if (!isFinite(v)) return 0;
  if (v >= -180 && v <= 180) return v;
  return ((v + 180) % 360 + 360) % 360 - 180;
};
P.snapTo = function (v, u) {
  if (!(u > 0)) return v;
  return +(Math.round(v / u) * u).toFixed(6);
};
P.angDiff = function (a, b) {          /* shortest signed difference a - b, radians */
  const d = a - b;
  return Math.atan2(Math.sin(d), Math.cos(d));
};

/* ---------- keyframe evaluator ----------
   Same results as the old ev(), but: sorts keys once instead of once per property,
   supports per-key transition length (dur) and timing (mv = "before" | "after"),
   per-property easing overrides (pe), and takes the short way round for rotations
   that are inside -180..180. */
P.makeEv = function (env) {
  const ROT = { rot: 1, rx: 1, rz: 1 };
  return function ev(o, time) {
    if (env.isStat(o)) { const q = { ...o.base }; if (void 0 === q.st) q.st = 0; return q; }
    if (env.CFV() && "cam" == o.type && !env.expo()) { const q = { ...o.base }; if (void 0 === q.st) q.st = 0; return q; }
    const r = { ...o.base };
    if (void 0 === r.st) r.st = o.eye ?? 0;
    if (void 0 === r.rx) r.rx = 0;
    if (void 0 === r.rz) r.rz = 0;
    env.eqDef(o, r);
    const keys = o.keys;
    if (!keys.length) return r;
    const sorted = keys.length > 1 ? keys.slice().sort((a, b) => a.t - b.t) : keys;
    const EASE = env.EASE;
    for (const p in r) {
      let f = null, l = null, a = null, b = null;
      for (let i = 0; i < sorted.length; i++) {
        const k = sorted[i];
        if (!(p in k.v)) continue;
        if (f === null) f = k;
        l = k;
        if (k.t < time) a = k; else if (b === null) b = k;
      }
      if (f === null) continue;
      if (time <= f.t) { r[p] = f.v[p]; continue; }
      if (time >= l.t) { r[p] = l.v[p]; continue; }
      if (env.isEqP(p)) { r[p] = time >= b.t ? b.v[p] : a.v[p]; continue; }
      if ("st" == p) {
        r.st = a.v.st;
        const md = Math.min(o.mt ?? .25, b.t - a.t);
        if (md > 0 && a.v.st >= 0 && b.v.st >= 0 && a.v.st != b.v.st && time > b.t - md) {
          r.stB = b.v.st;
          r.stF = (EASE[(b.pe && b.pe.st) || b.e || "smooth"] || EASE.smooth)((time - (b.t - md)) / md);
        }
        continue;
      }
      let t0 = a.t, t1 = b.t, en = (b.pe && b.pe[p]) || b.e || "smooth";
      if (a.mv === "after" && a.dur > 0) { t1 = Math.min(b.t, a.t + a.dur); en = (a.pe && a.pe[p]) || a.e || en; }
      else if (b.mv !== "after" && b.dur > 0) { t0 = Math.max(a.t, b.t - b.dur); }
      const av = a.v[p];
      let bv = b.v[p];
      if (time <= t0) { r[p] = av; continue; }
      if (time >= t1) { r[p] = bv; continue; }
      if (ROT[p] && Math.abs(av) <= 180 && Math.abs(bv) <= 180 && Math.abs(bv - av) > 180) bv += bv > av ? -360 : 360;
      let val = av + (bv - av) * (EASE[en] || EASE.smooth)((time - t0) / (t1 - t0));
      if (ROT[p] && (val > 180 || val < -180)) val = P.wrap180(val);
      r[p] = val;
    }
    return r;
  };
};

/* ---------- one keyframe per object per frame ----------
   Keys that sit on the same frame are folded into one. The key in `prefer` (a Set of ids)
   wins, otherwise the oldest. Keys that were eased differently keep their own easing for
   their own properties (pe), so a "pop in" key merged with a move key still pops. */
P.mergeKeys = function (o, fps, prefer) {
  const groups = new Map();
  o.keys.forEach(k => {
    if (k.cut || ("pl" in k.v)) return;
    const f = Math.round(k.t * fps);
    let g = groups.get(f);
    if (!g) groups.set(f, g = []);
    g.push(k);
  });
  const removed = new Map();
  groups.forEach(g => {
    if (g.length < 2) return;
    g.sort((a, b) => a.id - b.id);
    const tgt = (prefer && g.find(k => prefer.has(k.id))) || g[0];
    const own = new Set(Object.keys(tgt.v));
    const te = tgt.e || "smooth";
    g.forEach(k => {
      if (k === tgt) return;
      const ke = k.e || "smooth";
      for (const p in k.v) {
        if (own.has(p)) continue;
        tgt.v[p] = k.v[p];
        if (ke !== te || (k.pe && k.pe[p])) (tgt.pe || (tgt.pe = {}))[p] = (k.pe && k.pe[p]) || ke;
        else if (tgt.pe) delete tgt.pe[p];
      }
      removed.set(k.id, tgt.id);
    });
    if (tgt.pe && !Object.keys(tgt.pe).length) delete tgt.pe;
  });
  for (let i = o.keys.length - 1; i >= 0; i--) if (removed.has(o.keys[i].id)) o.keys.splice(i, 1);
  return removed;
};

/* ---------- mesh slicing ----------
   plane = {nx,ny,nz,d}: a point p is kept when keep*(n.p + d) >= 0.
   Returns {geometry, hasCap} or null if nothing is left. The cut face is closed with a cap
   (outer outline plus holes, triangulated) that gets material index `capIndex`. */
P.sliceGeometry = function (THREE, geo, plane, keep, capIndex) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const names = [];
  for (const n in g.attributes) {
    const a = g.attributes[n];
    if (a.array instanceof Float32Array && !a.isInterleavedBufferAttribute) names.push(n);
  }
  if (names.indexOf("position") < 0) return null;
  const offs = {}, sizes = {};
  let stride = 0;
  names.forEach(n => { offs[n] = stride; sizes[n] = g.attributes[n].itemSize; stride += sizes[n]; });
  const nv = g.attributes.position.count;
  const groups = (g.groups && g.groups.length) ? g.groups : [{ start: 0, count: nv, materialIndex: 0 }];
  const nx = plane.nx, ny = plane.ny, nz = plane.nz, d = plane.d;
  const sg = keep >= 0 ? 1 : -1, EPS = 1e-7, po = offs.position;
  const outV = [], outGroups = [], segs = new Map();
  const vtx = i => {
    const v = new Array(stride);
    for (let q = 0; q < names.length; q++) {
      const n = names[q], a = g.attributes[n].array, s = sizes[n], o = offs[n];
      for (let c = 0; c < s; c++) v[o + c] = a[i * s + c];
    }
    return v;
  };
  const dist = v => sg * (nx * v[po] + ny * v[po + 1] + nz * v[po + 2] + d);
  const lerp = (a, b, t) => { const v = new Array(stride); for (let i = 0; i < stride; i++) v[i] = a[i] + (b[i] - a[i]) * t; return v; };
  const same = (a, b) => Math.abs(a[po] - b[po]) + Math.abs(a[po + 1] - b[po + 1]) + Math.abs(a[po + 2] - b[po + 2]) < 1e-9;
  const qk = v => Math.round(v[0] * 1e5) + "," + Math.round(v[1] * 1e5) + "," + Math.round(v[2] * 1e5);
  groups.forEach(gr => {
    const start = outV.length, end = Math.min(gr.start + gr.count, nv);
    for (let i = gr.start; i + 2 < end; i += 3) {
      const T = [vtx(i), vtx(i + 1), vtx(i + 2)], D = [dist(T[0]), dist(T[1]), dist(T[2])];
      let poly = [], on = [];
      for (let k = 0; k < 3; k++) {
        const A = T[k], B = T[(k + 1) % 3], dA = D[k], dB = D[(k + 1) % 3];
        const inA = dA >= -EPS, inB = dB >= -EPS;
        if (inA) { poly.push(A); on.push(Math.abs(dA) <= EPS); }
        if (inA !== inB) { poly.push(lerp(A, B, dA / (dA - dB))); on.push(true); }
      }
      /* drop repeated points */
      for (let k = poly.length - 1; k >= 0 && poly.length > 1; k--) {
        const nx2 = (k + 1) % poly.length;
        if (nx2 !== k && same(poly[k], poly[nx2])) { poly.splice(k, 1); on.splice(k, 1); }
      }
      if (poly.length < 3) continue;
      for (let j = 1; j < poly.length - 1; j++) outV.push(poly[0], poly[j], poly[j + 1]);
      if (!on.every(Boolean)) {
        for (let k = 0; k < poly.length; k++) {
          const nx2 = (k + 1) % poly.length;
          if (on[k] && on[nx2]) {
            const A = poly[k], B = poly[nx2], ka = qk([A[po], A[po + 1], A[po + 2]]), kb = qk([B[po], B[po + 1], B[po + 2]]);
            if (ka === kb) continue;
            const key = ka < kb ? ka + "|" + kb : kb + "|" + ka, e = segs.get(key);
            if (e) e.c++; else segs.set(key, { a: [A[po], A[po + 1], A[po + 2]], b: [B[po], B[po + 1], B[po + 2]], c: 1 });
          }
        }
      }
    }
    if (outV.length > start) outGroups.push({ start: start, count: outV.length - start, materialIndex: gr.materialIndex || 0 });
  });
  if (!outV.length) return null;

  /* ----- cap: chain the boundary segments into loops, triangulate them ----- */
  let hasCap = false;
  const edges = [];
  segs.forEach(e => { if (e.c === 1) edges.push(e); });
  if (edges.length >= 3) {
    const adj = new Map(), pt = new Map();
    const key = p => qk(p);
    edges.forEach((e, i) => {
      [e.a, e.b].forEach(p => { const k = key(p); pt.set(k, p); (adj.get(k) || adj.set(k, []).get(k)).push(i); });
    });
    const used = new Array(edges.length).fill(false), loops = [];
    for (let s = 0; s < edges.length; s++) {
      if (used[s]) continue;
      used[s] = true;
      const loop = [edges[s].a];
      let cur = key(edges[s].b), guard = 0;
      const startK = key(edges[s].a);
      while (cur !== startK && guard++ < 100000) {
        loop.push(pt.get(cur));
        const nxt = (adj.get(cur) || []).find(ei => !used[ei]);
        if (nxt === undefined) { cur = null; break; }
        used[nxt] = true;
        cur = key(edges[nxt].a) === cur ? key(edges[nxt].b) : key(edges[nxt].a);
      }
      if (cur === startK && loop.length >= 3) loops.push(loop);
    }
    if (loops.length) {
      const L = Math.hypot(nx, ny, nz) || 1, N = [nx / L, ny / L, nz / L];
      const h = Math.abs(N[0]) < .9 ? [1, 0, 0] : [0, 1, 0], hd = h[0] * N[0] + h[1] * N[1] + h[2] * N[2];
      let U = [h[0] - N[0] * hd, h[1] - N[1] * hd, h[2] - N[2] * hd];
      const ul = Math.hypot(U[0], U[1], U[2]); U = U.map(x => x / ul);
      const V = [N[1] * U[2] - N[2] * U[1], N[2] * U[0] - N[0] * U[2], N[0] * U[1] - N[1] * U[0]];
      const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
      const p2 = loops.map(lp => lp.map(p => new THREE.Vector2(dot(p, U), dot(p, V))));
      const area = pl => { let s = 0; for (let i = 0; i < pl.length; i++) { const a = pl[i], b = pl[(i + 1) % pl.length]; s += a.x * b.y - b.x * a.y; } return Math.abs(s / 2); };
      const inside = (q, pl) => { let c = false; for (let i = 0, j = pl.length - 1; i < pl.length; j = i++) { if ((pl[i].y > q.y) !== (pl[j].y > q.y) && q.x < (pl[j].x - pl[i].x) * (q.y - pl[i].y) / (pl[j].y - pl[i].y) + pl[i].x) c = !c; } return c; };
      const ar = p2.map(area), depth = p2.map((pl, i) => p2.reduce((n, o, j) => n + (j !== i && inside(pl[0], o) ? 1 : 0), 0));
      const shapes = [];
      p2.forEach((pl, i) => { if (depth[i] % 2 === 0) shapes.push({ i: i, holes: [] }); });
      p2.forEach((pl, i) => {
        if (depth[i] % 2 === 0) return;
        let best = null;
        shapes.forEach(s => { if (depth[s.i] === depth[i] - 1 && inside(pl[0], p2[s.i]) && (best === null || ar[s.i] < ar[best.i])) best = s; });
        if (best) best.holes.push(i);
      });
      const out3 = [-sg * N[0], -sg * N[1], -sg * N[2]];
      const capV = (p, u, v) => {
        const v2 = new Array(stride).fill(0);
        for (const n of names) {
          const o = offs[n];
          if (n === "position") { v2[o] = p[0]; v2[o + 1] = p[1]; v2[o + 2] = p[2]; }
          else if (n === "normal") { v2[o] = out3[0]; v2[o + 1] = out3[1]; v2[o + 2] = out3[2]; }
          else if (n === "uv") { v2[o] = u * .5; v2[o + 1] = v * .5; }
          else if (n === "color") { for (let c = 0; c < sizes[n]; c++) v2[o + c] = 1; }
        }
        return v2;
      };
      const capStart = outV.length;
      shapes.forEach(sh => {
        const contour = p2[sh.i], holes = sh.holes.map(hi => p2[hi]);
        const pts3 = loops[sh.i].slice(); holes.forEach((_, k) => pts3.push(...loops[sh.holes[k]]));
        const pts2 = contour.concat(...holes);
        let tris;
        try { tris = THREE.ShapeUtils.triangulateShape(contour.map(v => v.clone()), holes.map(hh => hh.map(v => v.clone()))); }
        catch (err) { tris = null; }
        if (!tris || !tris.length) { tris = []; for (let k = 1; k < contour.length - 1; k++) tris.push([0, k, k + 1]); }
        tris.forEach(tr => {
          let a = tr[0], b = tr[1], c = tr[2];
          const A = pts3[a], B = pts3[b], C = pts3[c];
          const e1 = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], e2 = [C[0] - A[0], C[1] - A[1], C[2] - A[2]];
          const cr = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
          if (dot(cr, out3) < 0) { const t = b; b = c; c = t; }
          [a, b, c].forEach(ix => outV.push(capV(pts3[ix], pts2[ix].x, pts2[ix].y)));
        });
      });
      if (outV.length > capStart) { outGroups.push({ start: capStart, count: outV.length - capStart, materialIndex: capIndex }); hasCap = true; }
    }
  }

  const res = new THREE.BufferGeometry();
  names.forEach(n => {
    const s = sizes[n], o = offs[n], arr = new Float32Array(outV.length * s);
    for (let i = 0; i < outV.length; i++) for (let c = 0; c < s; c++) arr[i * s + c] = outV[i][o + c];
    if (n === "normal") for (let i = 0; i < outV.length; i++) {
      const l = Math.hypot(arr[i * 3], arr[i * 3 + 1], arr[i * 3 + 2]) || 1;
      arr[i * 3] /= l; arr[i * 3 + 1] /= l; arr[i * 3 + 2] /= l;
    }
    res.setAttribute(n, new THREE.BufferAttribute(arr, s, g.attributes[n].normalized));
  });
  if (names.indexOf("normal") < 0) res.computeVertexNormals();
  outGroups.forEach(gr => res.addGroup(gr.start, gr.count, gr.materialIndex));
  res.computeBoundingBox(); res.computeBoundingSphere();
  return { geometry: res, hasCap: hasCap };
};

/* Cuts are stored as planes in the object's own space, so a piece can always be rebuilt from
   the original model plus its list of cuts: [{n:[x,y,z], d, s:+1|-1}, ...] */
P.applyCuts = function (THREE, g, cuts) {
  const inv = m => { const r = new THREE.Matrix4(); if (r.invert) { r.copy(m).invert(); } else r.getInverse(m); return r; };
  const rel = m => {
    const r = new THREE.Matrix4();
    let n = m;
    while (n && n !== g) { n.updateMatrix(); r.premultiply(n.matrix); n = n.parent; }
    return r;
  };
  const meshes = [];
  g.traverse(n => { if (n.isMesh && n.geometry && !n.userData.noCut) meshes.push(n); });
  cuts.forEach(ct => {
    meshes.forEach(m => {
      if (!m.parent) return;
      const pl = new THREE.Plane(new THREE.Vector3(ct.n[0], ct.n[1], ct.n[2]), ct.d).applyMatrix4(inv(rel(m)));
      const mats = Array.isArray(m.material) ? m.material : [m.material];
      const res = P.sliceGeometry(THREE, m.geometry, { nx: pl.normal.x, ny: pl.normal.y, nz: pl.normal.z, d: pl.constant }, ct.s, mats.length);
      if (!res) { m.parent.remove(m); return; }
      m.geometry = res.geometry;
      if (res.hasCap) {
        const base = mats[0] && mats[0].color ? mats[0].color.clone().multiplyScalar(.85) : new THREE.Color("#d8cfba");
        m.material = mats.concat([new THREE.MeshLambertMaterial({ color: base, side: THREE.DoubleSide })]);
      }
    });
  });
};

root.CM136P = P;
if (typeof module !== "undefined" && module.exports) module.exports = P;
})(typeof window !== "undefined" ? window : globalThis);

/* ============================================================================
   PART B: editor features (runs only inside the real app)
   ========================================================================== */
(function () {
"use strict";
if (typeof document === "undefined" || !document.getElementById("cv") || typeof S === "undefined") return;
const P = window.CM136P, $ = s => document.querySelector(s), D2R = Math.PI / 180, R2D = 180 / Math.PI;
const SN = { on: false, mv: .5, mv2: 10, rot: 15 };
try { Object.assign(SN, JSON.parse(localStorage.getItem("cm_snap136") || "{}")); SN.on = false; } catch (e) {}
const saveSN = () => { try { localStorage.setItem("cm_snap136", JSON.stringify(SN)); } catch (e) {} };
let MODE = "move", CUTON = false;
const MS = new Set();
const is3 = () => S.mode === "3d";
const snapping = e => SN.on || !!(e && e.shiftKey);
const cvXY = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * W / r.width, (e.clientY - r.top) * H / r.height]; };
const fakeE = (x, y) => { const r = cv.getBoundingClientRect(); return { clientX: r.left + x * r.width / W, clientY: r.top + y * r.height / H }; };
const typing = e => /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) && "range" != e.target.type && "checkbox" != e.target.type;

/* ---------- CSS ---------- */
const css = document.createElement("style");
css.textContent = `
main{padding-top:34px!important}
#vtb{position:absolute;left:0;right:0;top:0;height:30px;background:#262626;border-bottom:1px solid #111;display:flex;align-items:center;justify-content:flex-end;gap:4px;padding:0 8px;z-index:6}
#vtb .vl{color:#9d9d9d;margin-right:auto;font-size:.9em}
#zb{position:static!important;display:flex!important;gap:3px;margin:0!important;transform:none!important}
#zb button{width:26px;height:22px;padding:0;font-weight:700}
#mtb{flex:1 1 100%;display:flex;gap:5px;align-items:center;flex-wrap:wrap;border-top:1px solid #1a1a1a;padding-top:4px;margin-top:2px}
#mtb label{margin:0;display:flex;align-items:center;gap:3px;white-space:nowrap}
#mtb .mtsep{width:1px;height:18px;background:#1a1a1a;margin:0 3px}
#mtb button.on{background:var(--ac);color:#fff;font-weight:600}
#kmenu{position:fixed;z-index:90;background:#2b2b2b;color:#e6e6e6;border:1px solid #000;border-radius:4px;box-shadow:0 8px 24px #000a;padding:8px;width:250px;font-size:12px}
#kmenu h5{margin:0 0 6px;font-size:12px;color:#cfcfcf}
#kmenu label{display:block;margin:5px 0 2px;color:#bdbdbd}
#kmenu input[type=number],#kmenu select{width:100%}
#kmenu .kr{display:flex;gap:4px;margin-top:8px;flex-wrap:wrap}
#kmenu .rad{display:flex;gap:5px;align-items:flex-start;margin:3px 0;color:#e6e6e6}
`;
document.head.appendChild(css);

/* ---------- zoom buttons move to the dark bar above the view ---------- */
const mainEl = $("main"), vtb = document.createElement("div");
vtb.id = "vtb"; vtb.innerHTML = '<span class="vl">View</span>';
mainEl.prepend(vtb); vtb.appendChild($("#zb"));

/* ---------- speed: evaluator, redraw, timeline ---------- */
ev = P.makeEv({ isStat: o => isStat(o), CFV: () => CFV, expo: () => expo, eqDef: (o, r) => eqDef(o, r), isEqP: p => isEqP(p), EASE: EASE });
let dirtyUntil = 0, lastDraw = 0;
const mark = () => { dirtyUntil = performance.now() + 400; };
["pointerdown", "pointermove", "pointerup", "keydown", "keyup", "wheel", "input", "change", "click", "touchstart", "touchmove", "dragover", "drop", "resize", "focus"].forEach(n => addEventListener(n, mark, true));
const _tlr = tlr; let tlQ = 0;
tlr = function () { if (tlQ) return; tlQ = requestAnimationFrame(() => { tlQ = 0; _tlr(); }); };

/* ---------- rotation cap and wrapping ---------- */
const _setP = setP;
setP = function (o, p, val) { if (p === "rot" || p === "rx" || p === "rz") val = P.wrap180(+val); return _setP(o, p, val); };

/* ---------- selection (shift = multi) and selection undo ---------- */
const selIds = () => { if (MS.size > 1 && MS.has(sel)) return [...MS]; MS.clear(); return typeof sel === "number" ? [sel] : []; };
const selObjs = () => selIds().map(id => S.objs.find(o => o.id === id)).filter(Boolean);
function pushSelMarker(b, a) { undo.push("\u0001" + JSON.stringify({ b: b, a: a })); redo.length = 0; if (undo.length > 80) undo.shift(); }
function setSel(ids, primary, rec) {
  const before = { s: sel, m: [...MS] };
  MS.clear(); if (ids.length > 1) ids.forEach(i => MS.add(i));
  sel = primary != null ? primary : (ids.length ? ids[ids.length - 1] : null);
  selK.clear(); ITSEL = null;
  if (rec !== false) { const after = { s: sel, m: [...MS] }; if (JSON.stringify(before) !== JSON.stringify(after)) pushSelMarker(before, after); }
  insp(); tlr(); refreshMTB();
}
function applySel(st0) { MS.clear(); (st0.m || []).forEach(i => S.objs.some(o => o.id === i) && MS.add(i)); sel = S.objs.some(o => o.id === st0.s) ? st0.s : null; selK.clear(); ITSEL = null; insp(); tlr(); refreshMTB(); }
const isMk = s => typeof s === "string" && s.charCodeAt(0) === 1;
$("#un").onclick = () => {
  const top = undo[undo.length - 1];
  if (isMk(top)) { undo.pop(); redo.push(top); applySel(JSON.parse(top.slice(1)).b); return; }
  if (undo.length) { redo.push(JSON.stringify(S, rep)); restore(undo.pop()); MS.forEach(i => S.objs.some(o => o.id === i) || MS.delete(i)); }
};
$("#re").onclick = () => {
  const top = redo[redo.length - 1];
  if (isMk(top)) { redo.pop(); undo.push(top); applySel(JSON.parse(top.slice(1)).a); return; }
  if (redo.length) { undo.push(JSON.stringify(S, rep)); restore(redo.pop()); MS.forEach(i => S.objs.some(o => o.id === i) || MS.delete(i)); }
};
addEventListener("keydown", e => {
  if (typing(e)) return;
  if ((e.key === "Delete" || e.key === "Backspace") && focus === "cv" && MS.size > 1) {
    e.preventDefault(); e.stopPropagation(); snap(); S.objs = S.objs.filter(o => !MS.has(o.id)); MS.clear(); sel = null; ui(1); return;
  }
  if (e.key === "Escape") { closeKM(); if (CUTON) toggleCut(false); }
  if (!e.ctrlKey && !e.metaKey && focus === "cv") { if (e.key === "g" || e.key === "G") setMode("move"); if (e.key === "r" || e.key === "R") setMode("rotate"); if ((e.key === "t" || e.key === "T") && is3()) setMode("scale"); }
}, true);

/* ---------- Move / Rotate / Snap / Cut bar (inside the lighter bar) ---------- */
const MTB = document.createElement("div"); MTB.id = "mtb"; const m$ = q => MTB.querySelector(q);
MTB.innerHTML = '<b style="color:#9d9d9d">Tool</b><button data-m="move" title="Move (G)">&#10021; Move</button><button data-m="rotate" title="Rotate (R)">&#10227; Rotate</button><button data-m="scale" title="Scale (T): drag the square handles on a Part or Model. Hold Ctrl to scale the whole thing.">&#10530; Scale</button><span class="mtsep"></span>' +
  '<button id="snt" title="Snap on/off. You can also hold Shift while dragging.">Snap</button>' +
  '<label>Move step <input id="snmv" type="number" min="0.01" step="0.1" style="width:60px"><span id="snu"></span></label>' +
  '<label>Rotate step <input id="snrt" type="number" min="1" max="180" step="1" style="width:52px">&deg;</label><span class="mtsep"></span>' +
  '<button id="cutt" title="Draw a line across a 3D model to slice it">&#9986; Cut</button>' +
  '<button id="anm" title="Let the selected catalogue item be keyframed">&#9670; Animate item</button>' +
  '<span id="mtinfo" class="h"></span>';
function refreshMTB() {
  if (!is3() && MODE === "scale") MODE = "move";
  { const sb = m$('[data-m="scale"]'); if (sb) sb.style.display = is3() ? "" : "none"; }
  MTB.querySelectorAll("[data-m]").forEach(b => b.classList.toggle("on", b.dataset.m === MODE));
  m$("#snt").classList.toggle("on", SN.on); m$("#snt").textContent = SN.on ? "Snap: ON" : "Snap: off";
  const d3 = is3(); m$("#snmv").value = d3 ? SN.mv : SN.mv2; m$("#snu").textContent = d3 ? " units" : " px";
  m$("#cutt").style.display = d3 ? "" : "none"; m$("#cutt").classList.toggle("on", CUTON);
  const o = cur(); m$("#anm").style.display = o && o.type === "o3" && !["tv", "dp", "vfx"].includes(o.kind) ? "" : "none";
  m$("#anm").classList.toggle("on", !!(o && (o.kf || (o.keys && o.keys.length))));
  const n = selIds().length; m$("#mtinfo").textContent = (n > 1 ? n + " selected. " : "") + "Hold Shift while dragging to snap. Shift+click multi-selects.";
}
function setMode(m) { MODE = m; if (m !== "move" || true) CUTON = false; refreshMTB(); mark(); st(m === "move" ? "Move: drag the arrows (or the object)." : m === "scale" ? "Scale: drag a square handle on a Part or Model. Hold Ctrl to scale the whole thing." : "Rotate: drag the rings."); }
function toggleCut(on) { CUTON = on == null ? !CUTON : on; cv.style.cursor = CUTON ? "crosshair" : ""; refreshMTB(); if (CUTON) st("Cut: drag a line across a 3D model. Esc to stop."); }
MTB.addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b) return;
  if (b.dataset.m) return setMode(b.dataset.m);
  if (b.id === "snt") { SN.on = !SN.on; return refreshMTB(); }
  if (b.id === "cutt") return toggleCut();
  if (b.id === "anm") { const o = cur(); if (!o) return; snap(); if (o.kf || o.keys.length) { const v = ev(o, t); o.base = { ...o.base, ...v }; o.keys = []; o.kf = 0; st(o.name + " is static again."); } else { o.kf = 1; st(o.name + " can now be keyframed: move or rotate it at different times."); } ui(1); }
});
MTB.addEventListener("change", e => {
  const v = parseFloat(e.target.value);
  if (e.target.id === "snmv") { if (v > 0) { if (is3()) SN.mv = v; else SN.mv2 = v; } saveSN(); }
  if (e.target.id === "snrt") { if (v >= 1 && v <= 180) SN.rot = v; saveSN(); }
  refreshMTB();
});
MTB.addEventListener("input", e => { if (e.target.id === "snrt") { const v = parseFloat(e.target.value); if (v >= 1 && v <= 180) SN.rot = v; saveSN(); } });
m$("#snrt").value = SN.rot;
const _scb = scb;
scb = function () { _scb(); $("#scb").appendChild(MTB); m$("#snrt").value = SN.rot; refreshMTB(); };
$("#scb").appendChild(MTB);
const _ui = ui; ui = function (f) { _ui(f); refreshMTB(); };
const _kall = $("#kall").onclick;
$("#kall").onclick = () => { const o = cur(); if (o && o.type === "o3" && isStat(o)) { snap(); o.kf = 1; insp(); } _kall(); };
const _CATUI = window.CATUI; if (_CATUI) window.CATUI = () => _CATUI().replace("Imported models can still be keyframed; catalogue assets cannot.", "Tick Animate (keyframes) on any asset (or press Animate item above) to move and rotate it over time.");
const _INSP3 = INSP3;
INSP3 = function (o) { return _INSP3(o).replace("Static asset: placed 3D assets are not keyframed. Position, turn and scale are just set.", "Tick Animate (keyframes) above to move, turn and scale this asset over time. Untick for a plain static asset."); };

/* ---------- 3D gizmo: arrows both ways, Move/Rotate modes, pitch + roll rings ---------- */
const _mkGizmo = mkGizmo;
mkGizmo = function () {
  const g = _mkGizmo(), mv = [], yaw = [];
  g.children.slice().forEach(c => {
    if (c === g.userData.ir) return;
    if (c.isMesh && c.userData.gz === "r") { yaw.push(c); return; }
    if (c.children && c.children.length && c.children[0].userData.gz) {
      mv.push(c);
      const ax = c.children[0].userData.gz, c2 = c.clone();
      if (ax === "x") c2.rotation.set(0, 0, Math.PI / 2); else if (ax === "y") c2.rotation.set(0, 0, Math.PI); else c2.rotation.set(-Math.PI / 2, 0, 0);
      g.add(c2); mv.push(c2);
    }
  });
  const mat = (col, op) => new THREE.MeshBasicMaterial({ color: col, depthTest: false, transparent: true, opacity: op == null ? 1 : op, side: THREE.DoubleSide });
  const ring = (rad, col, gz) => { const q = new THREE.Mesh(new THREE.TorusGeometry(rad, .055, 8, 56), mat(col)); q.renderOrder = 999; q.userData.gz = gz; return q; };
  const pg = new THREE.Group(), pr = ring(1, 0xff9f3d, "bp"); pr.rotation.y = Math.PI / 2; pg.add(pr);
  const rg = new THREE.Group(); rg.rotation.order = "YXZ"; rg.add(ring(.75, 0x3399ff, "br"));
  g.add(pg, rg);
  const fx = new THREE.Group(); fx.visible = false;
  const wedge = new THREE.Mesh(new THREE.BufferGeometry(), mat(0xffd23f, .38)); wedge.renderOrder = 1000; wedge.raycast = () => {};
  const line = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0xffffff, depthTest: false, transparent: true })); line.renderOrder = 1001; line.raycast = () => {};
  const tick = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0xffffff, depthTest: false, transparent: true })); tick.renderOrder = 1001; tick.raycast = () => {}; tick.visible = false;
  fx.add(wedge, line, tick); g.add(fx);
  Object.assign(g.userData, { mv: mv, yaw: yaw, pg: pg, rg: rg, fx: fx, wedge: wedge, line: line, tick: tick });
  return g;
};
const _gizmo = gizmo;
gizmo = function (m) {
  _gizmo(m);
  if (!GZ || !GZ.visible || !GZ.userData.mv) return;
  const u = GZ.userData, isI = u.ir && u.ir.visible, rot = MODE === "rotate" && !CUTON;
  if (CUTON) { GZ.visible = false; return; }
  const scl = MODE === "scale" && !isI && window.CMP && window.CMP.canScale(cur());
  u.mv.forEach(a => a.visible = isI || (!rot && !scl));
  u.yaw.forEach(a => a.visible = isI || rot);
  u.pg.visible = u.rg.visible = !isI && rot;
  if (m && m.g) { u.pg.rotation.set(0, m.g.rotation.y, 0); u.rg.rotation.set(m.g.rotation.x, m.g.rotation.y, 0); }
};
const RING_R = { r: 1.25, bp: 1, br: .75 };
function ringBasis(ax, o) {
  const v = ev(o, t), y = (v.rot || 0) * D2R, x = (v.rx || 0) * D2R;
  let n, prop;
  if (ax === "r") { n = new THREE.Vector3(0, 1, 0); prop = "rot"; }
  else if (ax === "bp") { n = new THREE.Vector3(1, 0, 0).applyEuler(new THREE.Euler(0, y, 0, "YXZ")); prop = "rx"; }
  else { n = new THREE.Vector3(0, 0, 1).applyEuler(new THREE.Euler(x, y, 0, "YXZ")); prop = "rz"; }
  const h = Math.abs(n.y) < .9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
  const u = h.clone().sub(n.clone().multiplyScalar(h.dot(n))).normalize(), w = new THREE.Vector3().crossVectors(n, u);
  return { n: n, u: u, w: w, prop: prop, v: v };
}
function angAt(e, Pc, n, u, w) {
  const rc = ray(e), dn = rc.ray.direction.dot(n); if (Math.abs(dn) < .02) return null;
  const s = Pc.clone().sub(rc.ray.origin).dot(n) / dn; if (s < 0) return null;
  const X = rc.ray.origin.clone().add(rc.ray.direction.clone().multiplyScalar(s)).sub(Pc);
  return Math.atan2(X.dot(w), X.dot(u));
}
function members() { return selObjs().filter(o => !o.lock && (o.type === "b3" || o.type === "o3" || is3() === false)).map(o => { const v = ev(o, t); return { o: o, x: v.x, y: v.y, z: v.z, rot: v.rot, rx: v.rx, rz: v.rz }; }); }
function showWedge(a0, R, ax, b) {
  const u = GZ.userData; u.fx.visible = true;
  const m4 = new THREE.Matrix4().makeBasis(b.u, b.w, b.n); u.fx.quaternion.setFromRotationMatrix(m4);
  const pts = [new THREE.Vector3(0, 0, 0), new THREE.Vector3(Math.cos(a0) * R, Math.sin(a0) * R, 0)];
  u.line.geometry.setFromPoints(pts); u.line.visible = true;
  if (SN.rot > 1) {
    const arr = [], v0 = b.v[b.prop];
    for (let k = Math.ceil((v0 - 180) / SN.rot); k * SN.rot <= v0 + 180; k++) {
      const th = a0 + (k * SN.rot - v0) * D2R, c = Math.cos(th), s = Math.sin(th);
      arr.push(c * R, s * R, 0, c * R * .84, s * R * .84, 0);
    }
    u.tick.geometry.setAttribute("position", new THREE.Float32BufferAttribute(arr, 3));
  }
  updWedge(a0, 0, R);
}
function updWedge(a0, dRad, R) {
  const u = GZ.userData; u.wedge.geometry.dispose();
  u.wedge.geometry = Math.abs(dRad) < 1e-4 ? new THREE.BufferGeometry() : new THREE.RingGeometry(.02, R, 48, 1, a0, dRad);
}
function endFx() { if (GZ && GZ.userData.fx) GZ.userData.fx.visible = false; }
const _startGz = startGz;
startGz = function (e, ax) {
  const o = cur(); if (!o || (o.type !== "b3" && o.type !== "o3") || o.lock) return false;
  if (ITSEL && o.type === "b3" && ITSEL.id === o.id) return _startGz(e, ax);
  if (ax === "r" || ax === "bp" || ax === "br") {
    const b = ringBasis(ax, o), Pc = GZ.position.clone(), a0 = angAt(e, Pc, b.n, b.u, b.w);
    if (a0 == null) return false;
    snap();
    dg = { o: o, gz: ax, ring: 1, b: b, P: Pc, a0: a0, last: a0, acc: 0, v0: b.v[b.prop], gs: members() };
    showWedge(a0, RING_R[ax], ax, b);
    return true;
  }
  const ok = _startGz(e, ax); if (ok && dg) dg.gs = members(); return ok;
};
gzDrag = function (e) {
  if (dg.iz) return izDrag(e);
  if (dg.ring) {
    const a = angAt(e, dg.P, dg.b.n, dg.b.u, dg.b.w); if (a == null) return;
    dg.acc += P.angDiff(a, dg.last); dg.last = a;
    let raw = dg.v0 + dg.acc * R2D; if (snapping(e)) raw = P.snapTo(raw, SN.rot);
    const dd = raw - dg.v0, prop = dg.b.prop;
    dg.gs.forEach(m => setP(m.o, prop, +(m[prop] + dd).toFixed(2)));
    const disp = P.wrap180(dd), R = RING_R[dg.gz];
    GZ.userData.tick.visible = snapping(e) && SN.rot > 1;
    updWedge(dg.a0, disp * D2R, R);
    st("Rotated " + disp.toFixed(1) + " deg" + (snapping(e) ? " (snapping every " + SN.rot + ")" : ""));
    sync(); tlr(); return;
  }
  const val = gzVal(e); if (val == null) return;
  const ax = dg.gz, start = dg.p0[ax] - (ax === "y" ? dg.th : 0);
  let nv = start + val - dg.g0; if (snapping(e)) nv = P.snapTo(nv, SN.mv);
  const d = nv - start;
  (dg.gs || [{ o: dg.o, [ax]: start }]).forEach(m => setP(m.o, ax, +(m[ax] + d).toFixed(2)));
  sync(); tlr();
};
cv.addEventListener("pointerup", () => { endFx(); }, true);
cv.addEventListener("pointercancel", () => { endFx(); }, true);

/* free drag in 3D: snapping + groups */
drag3 = function (e) {
  if (!dg.gs) { dg.gs = members(); dg.moved = 1; }
  if (!dg.moved) { if (Math.hypot(e.clientX - dg.px, e.clientY - dg.py) < 3) return; dg.moved = 1; snap(); }
  const o = dg.o, s0 = dg.gs.find(m => m.o === o) || dg.gs[0], rc = ray(e), O = rc.ray.origin, Dr = rc.ray.direction;
  let x, z; const th = terrHit(rc);
  if (th) { x = th.x; z = th.z; } else { if (Math.abs(Dr.y) < 1e-4) return; const s = (s0.y - O.y) / Dr.y; if (s < 0) return; x = O.x + Dr.x * s; z = O.z + Dr.z * s; }
  dg.off || (dg.off = [s0.x - x, s0.z - z]);
  let nx = x + dg.off[0], nz = z + dg.off[1];
  if (snapping(e)) { nx = P.snapTo(nx, SN.mv); nz = P.snapTo(nz, SN.mv); }
  dg.gs.forEach(m => { setP(m.o, "x", +(m.x + nx - s0.x).toFixed(2)); setP(m.o, "z", +(m.z + nz - s0.z).toFixed(2)); });
  sync(); tlr();
};

/* ---------- pointer handling: selection, boxes, 2D handles, cut ---------- */
const DRAWN = ["rig", "ball", "text", "tv", "ui", "vfx"];
function b2(o, v) {
  let hw = 76, hh = 76, oy = 0;
  if (o.type === "ball") { const k = cbShape(o.f); if (k) { hw = SB[k].hw + 5; hh = ((SB[k].bot || 70) + 10 - SB[k].top) / 2; oy = (SB[k].top + (SB[k].bot || 70)) / 2; } oy += sqOff(o, v); }
  else if (o.type === "tv") { hw = 172; hh = 120; oy = 14; }
  else { hw = (o._w || 100) / 2 + 4; hh = (o._h || 50) / 2 + 4; }
  return { cx: v.x, cy: v.y + oy, hw: hw * Math.abs(v.sx || 1), hh: hh * Math.abs(v.sy || 1) };
}
function h2(o) {
  const v = ev(o, t), cm = ev(camO(), t), u = 1 / (cm.zm || 1), b = (window.cmPartBox && window.cmPartBox(o, v, MODE)) || b2(o, v), R = Math.max(b.hw, b.hh) + 24 * u;
  return { v: v, u: u, b: b, R: R, heads: [{ ax: "x", dx: -1, dy: 0 }, { ax: "x", dx: 1, dy: 0 }, { ax: "y", dx: 0, dy: -1 }, { ax: "y", dx: 0, dy: 1 }].map(a => ({ ax: a.ax, dx: a.dx, dy: a.dy, x: b.cx + a.dx * (R + 18 * u), y: b.cy + a.dy * (R + 18 * u) })) };
}
function pickObj(e) {
  const [x, y] = pt(e); let o = hit(x, y);
  if (!o && is3()) { const g = pick3(e); o = g && g.o; }
  return o;
}
function boxRect(o) {
  if (is3()) {
    const m = M[o.id]; if (!m || !m.g.visible) return null;
    const bb = new THREE.Box3().setFromObject(m.g); if (bb.isEmpty()) return null;
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, any = false;
    for (let i = 0; i < 8; i++) {
      const p = new THREE.Vector3(i & 1 ? bb.max.x : bb.min.x, i & 2 ? bb.max.y : bb.min.y, i & 4 ? bb.max.z : bb.min.z).project(CA);
      if (p.z > 1) continue; any = true;
      const sx = (p.x + 1) / 2 * W, sy = (1 - p.y) / 2 * H;
      x0 = Math.min(x0, sx); y0 = Math.min(y0, sy); x1 = Math.max(x1, sx); y1 = Math.max(y1, sy);
    }
    return any ? { x0, y0, x1, y1 } : null;
  }
  if (!DRAWN.includes(o.type)) return null;
  const v = ev(o, t), b = b2(o, v), cm = ev(camO(), t), a = v.rot * D2R, c = Math.cos(a), s = Math.sin(a);
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([sx, sy]) => {
    const lx = sx * b.hw, ly = sy * b.hh, wx = v.x + lx * c - ly * s + (b.cx - v.x) * 0, wy = b.cy + lx * s + ly * c;
    const px = (wx - cm.cx) * cm.zm + 480, py = (wy - cm.cy) * cm.zm + 270;
    x0 = Math.min(x0, px); y0 = Math.min(y0, py); x1 = Math.max(x1, px); y1 = Math.max(y1, py);
  });
  return { x0, y0, x1, y1 };
}
const _pd = cv.onpointerdown, _pm = cv.onpointermove;
cv.onpointerdown = function (e) {
  if (e.pointerType === "touch" || e.button !== 0) return _pd(e);
  if (is3() && typeof sculptOn === "function" && sculptOn()) return _pd(e);
  focus = "cv"; mark();
  const take = () => cv.setPointerCapture(e.pointerId);
  if (CUTON && is3()) { take(); const [x, y] = cvXY(e); dg = { cm: 1, kind: "cut", x0: x, y0: y, x1: x, y1: y }; return; }
  if (is3() && GZ && GZ.visible) {
    const hh = ray(e).intersectObjects(GZ.children, !0).find(h => { let n = h.object; for (; n;) { if (!n.visible) return !1; n = n.parent; } return !0; });
    if (hh && hh.object.userData.gz && startGz(e, hh.object.userData.gz)) { take(); return; }
  }
  if (is3()) {
    const ip = itemPick(e);
    if (ip) { setSel([ip.o.id], ip.o.id); ITSEL = { id: ip.o.id, idx: ip.i }; insp(); take(); return; }
    ITSEL = null;
  }
  if (!is3()) {
    const c = cur();
    if (c && c.vis && !c.lock && DRAWN.includes(c.type)) {
      const hh = h2(c), [px, py] = pt(e);
      if (MODE === "move") {
        const hd = hh.heads.find(a => Math.hypot(px - a.x, py - a.y) < 16 * hh.u);
        if (hd) { take(); dg = { cm: 1, kind: "arrow", ax: hd.ax, o: c, p0: [px, py], gs: members(), moved: 0 }; return; }
      } else {
        const d = Math.hypot(px - hh.b.cx, py - hh.b.cy);
        if (Math.abs(d - (hh.R + 6 * hh.u)) < 12 * hh.u) {
          take(); const a0 = Math.atan2(py - hh.b.cy, px - hh.b.cx);
          dg = { cm: 1, kind: "ring2", o: c, c: [hh.b.cx, hh.b.cy], a0: a0, last: a0, acc: 0, v0: hh.v.rot, gs: members(), moved: 0 }; return;
        }
      }
    }
  }
  const o = pickObj(e);
  if (e.shiftKey) {
    take();
    if (o) {
      const ids = selIds(), has = ids.includes(o.id);
      if (has) { const rest = ids.filter(i => i !== o.id); setSel(rest, rest.length ? rest[rest.length - 1] : null); st("Unselected " + o.name); }
      else { ids.push(o.id); setSel(ids, o.id); st("Selected " + ids.length + " things"); }
      dg = null; return;
    }
    const [x, y] = cvXY(e); dg = { cm: 1, kind: "box", x0: x, y0: y, x1: x, y1: y, px: e.clientX, py: e.clientY, on: 0, base: selIds() }; return;
  }
  take();
  if (!o) { dg = null; setSel([], null); return; }
  const ids = selIds();
  if (!(ids.length > 1 && ids.includes(o.id))) setSel([o.id], o.id); else if (sel !== o.id) { sel = o.id; insp(); }
  const gs = members();
  if (is3()) dg = { o: o, g3: 1, gs: gs, px: e.clientX, py: e.clientY, moved: 0 };
  else { const [x, y] = pt(e), v = ev(o, t); dg = { cm: 1, kind: "body", o: o, gs: gs, dx: x - v.x, dy: y - v.y, px: e.clientX, py: e.clientY, moved: 0 }; }
  tlr();
};
cv.onpointermove = function (e) {
  if (!(dg && dg.cm)) return _pm(e);
  mark();
  if (dg.kind === "cut" || dg.kind === "box") {
    const [x, y] = cvXY(e); dg.x1 = x; dg.y1 = y;
    if (dg.kind === "box" && !dg.on && Math.hypot(e.clientX - dg.px, e.clientY - dg.py) > 6) dg.on = 1;
    return;
  }
  if (!dg.moved) { if (dg.px != null && Math.hypot(e.clientX - dg.px, e.clientY - dg.py) < 3) return; dg.moved = 1; snap(); }
  const [x, y] = pt(e), sn = snapping(e);
  if (dg.kind === "body") {
    const s0 = dg.gs.find(m => m.o === dg.o) || dg.gs[0];
    let nx = x - dg.dx, ny = y - dg.dy;
    if (sn) { nx = P.snapTo(nx, SN.mv2); ny = P.snapTo(ny, SN.mv2); } else { nx = Math.round(nx); ny = Math.round(ny); }
    dg.gs.forEach(m => { setP(m.o, "x", Math.round(m.x + nx - s0.x)); setP(m.o, "y", Math.round(m.y + ny - s0.y)); });
  } else if (dg.kind === "arrow") {
    const s0 = dg.gs.find(m => m.o === dg.o) || dg.gs[0], ax = dg.ax, st0 = s0[ax];
    let nv = st0 + (ax === "x" ? x - dg.p0[0] : y - dg.p0[1]);
    nv = sn ? P.snapTo(nv, SN.mv2) : Math.round(nv);
    dg.gs.forEach(m => setP(m.o, ax, Math.round(m[ax] + nv - st0)));
  } else if (dg.kind === "ring2") {
    const a = Math.atan2(y - dg.c[1], x - dg.c[0]);
    dg.acc += P.angDiff(a, dg.last); dg.last = a;
    let raw = dg.v0 + dg.acc * R2D; if (sn) raw = P.snapTo(raw, SN.rot);
    dg.dd = raw - dg.v0; dg.snapping = sn;
    dg.gs.forEach(m => setP(m.o, "rot", +(m.rot + dg.dd).toFixed(1)));
    st("Rotated " + P.wrap180(dg.dd).toFixed(1) + " deg" + (sn ? " (snapping every " + SN.rot + ")" : ""));
  }
  sync(); tlr();
};
cv.addEventListener("pointerup", e => {
  const d = dg; if (!d || !d.cm) return;
  if (d.kind === "box") {
    if (d.on) {
      const bx = { x0: Math.min(d.x0, d.x1), y0: Math.min(d.y0, d.y1), x1: Math.max(d.x0, d.x1), y1: Math.max(d.y0, d.y1) };
      const hits = S.objs.filter(o => o.vis && !o.lock && o.type !== "cam" && (is3() ? (o.type === "b3" || o.type === "o3" || DRAWN.includes(o.type)) : DRAWN.includes(o.type)) && (r => r && r.x1 >= bx.x0 && r.x0 <= bx.x1 && r.y1 >= bx.y0 && r.y0 <= bx.y1)(boxRect(o))).map(o => o.id);
      const ids = [...new Set(d.base.concat(hits))];
      if (ids.length) { setSel(ids, ids[ids.length - 1]); st(ids.length + " selected"); }
    }
  } else if (d.kind === "cut") {
    if (Math.hypot(d.x1 - d.x0, d.y1 - d.y0) > 14) doCut([d.x0, d.y0], [d.x1, d.y1]);
  }
}, true);

/* ---------- overlay: handles, selection outlines, box, cut line ---------- */
function ringTicks2(c, cx, cy, R, v0, u) {
  if (SN.rot <= 1) return;
  c.save(); c.strokeStyle = "#fff"; c.lineWidth = 1.5 * u; c.beginPath();
  for (let k = Math.ceil((v0 - 180) / SN.rot); k * SN.rot <= v0 + 180; k++) {
    const th = dg.a0 + (k * SN.rot - v0) * D2R, ca = Math.cos(th), sa = Math.sin(th);
    c.moveTo(cx + ca * R, cy + sa * R); c.lineTo(cx + ca * (R - 12 * u), cy + sa * (R - 12 * u));
  }
  c.stroke(); c.restore();
}
function overlay(c, time, k) {
  c.save(); c.scale(k, k);
  if (!is3()) {
    const cm = ev(camO(), time); c.save();
    c.translate(480, 270); c.scale(cm.zm, cm.zm); c.translate(-cm.cx, -cm.cy);
    const u = 1 / cm.zm, ids = selIds();
    if (ids.length > 1) selObjs().forEach(o => {
      if (!DRAWN.includes(o.type) || !o.vis) return;
      const b = b2(o, ev(o, time)); c.strokeStyle = "#2aa7ff"; c.lineWidth = 2 * u; c.setLineDash([6 * u, 4 * u]); c.strokeRect(b.cx - b.hw, b.cy - b.hh, 2 * b.hw, 2 * b.hh);
    });
    const o = cur();
    if (o && o.vis && !o.lock && DRAWN.includes(o.type) && !CUTON) {
      const hh = h2(o); c.setLineDash([]);
      if (MODE === "move") {
        hh.heads.forEach(a => {
          const x0 = hh.b.cx + a.dx * hh.R, y0 = hh.b.cy + a.dy * hh.R, s = 9 * u;
          c.strokeStyle = a.ax === "x" ? "#ff5555" : "#55dd66"; c.fillStyle = c.strokeStyle; c.lineWidth = 3 * u;
          c.beginPath(); c.moveTo(x0, y0); c.lineTo(a.x - a.dx * s, a.y - a.dy * s); c.stroke();
          c.beginPath(); c.moveTo(a.x + a.dx * s, a.y + a.dy * s); c.lineTo(a.x - a.dy * s * .8 - a.dx * s * .3, a.y + a.dx * s * .8 - a.dy * s * .3); c.lineTo(a.x + a.dy * s * .8 - a.dx * s * .3, a.y - a.dx * s * .8 - a.dy * s * .3); c.closePath(); c.fill();
        });
      } else {
        const R = hh.R + 6 * u;
        c.strokeStyle = "#ffd23f"; c.lineWidth = 3 * u; c.beginPath(); c.arc(hh.b.cx, hh.b.cy, R, 0, 7); c.stroke();
        if (dg && dg.kind === "ring2" && dg.o === o) {
          const dd = P.wrap180(dg.dd || 0) * D2R;
          c.fillStyle = "rgba(255,210,63,.35)"; c.beginPath(); c.moveTo(hh.b.cx, hh.b.cy); c.arc(hh.b.cx, hh.b.cy, R, dg.a0, dg.a0 + dd, dd < 0); c.closePath(); c.fill();
          c.strokeStyle = "#fff"; c.lineWidth = 2 * u; c.beginPath(); c.moveTo(hh.b.cx, hh.b.cy); c.lineTo(hh.b.cx + Math.cos(dg.a0) * R, hh.b.cy + Math.sin(dg.a0) * R); c.stroke();
          if (dg.snapping) ringTicks2(c, hh.b.cx, hh.b.cy, R, dg.v0, u);
        }
      }
    }
    c.restore();
  } else {
    const ids = selIds();
    if (ids.length > 1) selObjs().forEach(o => {
      const r = boxRect(o); if (!r) return;
      c.strokeStyle = o.id === sel ? "#ffb02e" : "#2aa7ff"; c.lineWidth = 2; c.setLineDash([6, 4]); c.strokeRect(r.x0 - 3, r.y0 - 3, r.x1 - r.x0 + 6, r.y1 - r.y0 + 6);
    });
  }
  if (dg && dg.cm && dg.kind === "box" && dg.on) {
    const x = Math.min(dg.x0, dg.x1), y = Math.min(dg.y0, dg.y1), w = Math.abs(dg.x1 - dg.x0), h = Math.abs(dg.y1 - dg.y0);
    c.setLineDash([]); c.fillStyle = "rgba(42,140,255,.2)"; c.fillRect(x, y, w, h); c.strokeStyle = "#2a8cff"; c.lineWidth = 1.5; c.strokeRect(x, y, w, h);
  }
  if (dg && dg.cm && dg.kind === "cut") {
    c.setLineDash([8, 6]); c.strokeStyle = "#ff4d4d"; c.lineWidth = 2.5; c.beginPath(); c.moveTo(dg.x0, dg.y0); c.lineTo(dg.x1, dg.y1); c.stroke();
  }
  c.restore();
}
const _draw = draw;
draw = function (c, time, k, u) {
  if (u === true) {
    const now = performance.now();
    if (!playing && !expo && !dg && now > dirtyUntil && now - lastDraw < 250) return;
    lastDraw = now;
  }
  _draw(c, time, k, u);
  if (u === true) try { overlay(c, time, k); } catch (err) { if (!window.__oe) { window.__oe = 1; console.error(err); } }
};

/* ---------- cutting 3D models ---------- */
function doCut(a, b) {
  const r0 = ray(fakeE(a[0], a[1])), r1 = ray(fakeE(b[0], b[1])), n = new THREE.Vector3().crossVectors(r0.ray.direction, r1.ray.direction);
  if (n.lengthSq() < 1e-10) return st("Draw a longer line across the model.");
  n.normalize();
  const ok = o => o && o.type === "o3" && !["tv", "dp", "vfx"].includes(o.kind) && M[o.id];
  let o = cur(); if (!ok(o)) o = null;
  if (!o) for (const q of [a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], b]) { const g = pick3(fakeE(q[0], q[1])); if (g && ok(g.o)) { o = g.o; break; } }
  if (!o) return st("Cut works on catalogue items and imported models. Draw the line across one.");
  const mm = M[o.id], g = mm.g; g.updateMatrixWorld(!0);
  const dW = -n.dot(r0.ray.origin), bb = new THREE.Box3().setFromObject(g); let pos = 0, neg = 0;
  for (let i = 0; i < 8; i++) { const d = n.dot(new THREE.Vector3(i & 1 ? bb.max.x : bb.min.x, i & 2 ? bb.max.y : bb.min.y, i & 4 ? bb.max.z : bb.min.z)) + dW; d >= 0 ? pos++ : neg++; }
  if (!pos || !neg) return st("The line did not pass through " + o.name + ".");
  const inv = new THREE.Matrix4(); inv.invert ? inv.copy(g.matrixWorld).invert() : inv.getInverse(g.matrixWorld);
  const pl = new THREE.Plane(n.clone(), dW).applyMatrix4(inv), cut = { n: [pl.normal.x, pl.normal.y, pl.normal.z], d: pl.constant };
  snap();
  const e = .5 / S.fps, v = ev(o, t), later = t > e, mk2 = (sign, suf) => {
    const c = JSON.parse(JSON.stringify(o));
    c.id = uid++; c.name = o.name + suf; c.kf = 1; c.sway = 0; c.cuts = (o.cuts || []).concat([{ n: cut.n, d: cut.d, s: sign }]);
    c.keys.forEach(k => k.id = uid++);
    ["x", "y", "z", "rot", "rx", "rz", "sx", "sy"].forEach(p => { kAt(c, t).v[p] = v[p]; });
    if (later) { const k0 = kAt(c, 0); k0.v.op = 0; const k1 = kAt(c, t); k1.v.op = 1; k1.pe = Object.assign({}, k1.pe, { op: "step" }); }
    return c;
  };
  const A = mk2(1, " A"), B = mk2(-1, " B"), ix = S.objs.indexOf(o);
  if (later) {
    o.kf = 1; const k0 = kAt(o, 0); if (k0.v.op == null) k0.v.op = 1;
    const k1 = kAt(o, t); k1.v.op = 0; k1.pe = Object.assign({}, k1.pe, { op: "step" });
    S.objs.splice(ix + 1, 0, A, B);
  } else S.objs.splice(ix, 1, A, B);
  P.mergeKeys(A, S.fps); P.mergeKeys(B, S.fps); P.mergeKeys(o, S.fps);
  setSel([A.id], A.id, !1); ui(1);
  st("Cut " + o.name + " in two" + (later ? " at " + t.toFixed(2) + "s (the whole model shows until then)" : "") + ". Pick a piece and move or rotate it to pull it apart.");
}
const _mkObj = mkObj;
mkObj = function (o) {
  const r = _mkObj(o);
  if (o.cuts && o.cuts.length && o.kind !== "model") { try { P.applyCuts(THREE, r.g, o.cuts); } catch (err) { console.warn("cut failed", err); } }
  return r;
};
window.CM136 = { applyCuts: (g, cuts) => { try { P.applyCuts(THREE, g, cuts); } catch (err) { console.warn("cut failed", err); } } };

/* ---------- keyframe menu ---------- */
let KM = null, kmRec = null;
function closeKM() { if (KM) { KM.remove(); KM = null; } }
function mergeAll(prefer) {
  const rm = new Map();
  S.objs.forEach(o => P.mergeKeys(o, S.fps, prefer).forEach((n, old) => rm.set(old, n)));
  rm.forEach((n, old) => { if (selK.delete(old)) selK.add(n); });
  return rm.size;
}
function openKM(x, y) {
  closeKM();
  const ks = selKeys(); if (!ks.length) return;
  const [o, k] = ks[0], many = ks.length > 1;
  KM = document.createElement("div"); KM.id = "kmenu";
  KM.innerHTML = `<h5>${many ? ks.length + " keyframes" : "Keyframe on " + esc(o.name)}</h5>
  <label>Time (s)</label><input type="number" id="km_t" step="${(1 / S.fps).toFixed(4)}" min="0" value="${k.t.toFixed(3)}">
  <label>Transition length (s). 0 = use the whole gap</label><input type="number" id="km_d" step="0.05" min="0" value="${+k.dur || 0}">
  <label>When does it move?</label>
  <div class="rad"><input type="radio" name="km_m" value="before" ${k.mv === "after" ? "" : "checked"}><span>Before this keyframe (arrives here)</span></div>
  <div class="rad"><input type="radio" name="km_m" value="after" ${k.mv === "after" ? "checked" : ""}><span>After this keyframe (leaves from here)</span></div>
  <label>Easing</label><select id="km_e">${["smooth", "linear", "in", "out", "inout", "step"].map(n => `<option ${n == (k.e || "smooth") ? "selected" : ""}>${n}</option>`).join("")}</select>
  <div class="kr"><button id="km_mg">Merge same-frame keys</button><button id="km_dl">Delete</button><button id="km_x">Close</button></div>`;
  document.body.appendChild(KM);
  const w = KM.offsetWidth, h = KM.offsetHeight;
  KM.style.left = Math.max(4, Math.min(innerWidth - w - 4, x)) + "px"; KM.style.top = Math.max(4, Math.min(innerHeight - h - 4, y - h - 8)) + "px";
  let snapped = false; const once = () => { if (!snapped) { snapped = true; snap(); } };
  const apply = fn => { once(); selKeys().forEach(([, kk]) => fn(kk)); ui(); sync(); };
  KM.addEventListener("mousedown", e => e.stopPropagation());
  KM.addEventListener("change", e => {
    const id = e.target.id, v = e.target.value;
    if (id === "km_t") { const nt = snapT(Math.max(0, +v || 0)), dt = nt - k.t; apply(kk => { kk.t = snapT(Math.max(0, kk.t + dt)); }); const m = mergeAll(new Set(selK)); if (m) st(m + " same-frame key(s) merged"); tlr(); }
    if (id === "km_d") apply(kk => { const d = Math.max(0, +v || 0); if (d) kk.dur = d; else delete kk.dur; });
    if (id === "km_e") apply(kk => { kk.e = v; delete kk.pe; });
    if (e.target.name === "km_m") apply(kk => { if (v === "after") kk.mv = "after"; else delete kk.mv; });
  });
  KM.addEventListener("click", e => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.id === "km_x") return closeKM();
    if (b.id === "km_dl") { closeKM(); return delKeys(); }
    if (b.id === "km_mg") { once(); const m = mergeAll(new Set(selK)); ui(1); st(m ? m + " key(s) merged into one per frame" : "Nothing to merge: each object already has one key per frame."); }
  });
}
const tlbEl = $("#tlb");
tlbEl.addEventListener("mousedown", e => { const kE = e.target.closest(".k"); kmRec = kE ? { x: e.clientX, y: e.clientY, id: +kE.dataset.k, moved: 0, sh: e.shiftKey, ids: null } : null; closeKM(); }, true);
addEventListener("mousemove", e => { if (kmRec && Math.hypot(e.clientX - kmRec.x, e.clientY - kmRec.y) > 3) kmRec.moved = 1; }, true);
addEventListener("mouseup", e => {
  const r = kmRec; kmRec = null; if (!r) return;
  setTimeout(() => {
    if (r.moved) { const m = mergeAll(new Set(selK)); if (m) { ui(1); st(m + " same-frame key(s) merged"); } return; }
    if (!r.sh && selK.has(r.id)) openKM(e.clientX, e.clientY);
  }, 0);
}, true);
addEventListener("mousedown", e => { if (KM && !KM.contains(e.target)) closeKM(); }, true);
const _pasteK = pasteK;
pasteK = function (at) { _pasteK(at); const m = mergeAll(new Set(selK)); m && (ui(1), st(m + " same-frame key(s) merged")); };

/* ---------- hands: pick what is in each hand and whether the hand shows ---------- */
const handIt = (o, H) => (o.items || []).find(i => i.h === H);
const handVis = (o, H) => { const v = H === "R" ? o.handsR : o.handsL; return v == null ? !!o.hands : !!v; };
const _HOLDUI = HOLDUI;
HOLDUI = function (o) {
  let h = _HOLDUI(o);
  const box = (H, nm) => { const it = handIt(o, H), cur0 = it ? it.k : "none"; return `<div style="background:#363636;border:1px solid #1a1a1a;padding:4px;margin:3px 0"><b>${nm}</b><div class="r"><select data-hand="${H}" style="flex:1"><option value="none" ${cur0 == "none" ? "selected" : ""}>Nothing</option>${ITEM_LIST.map(([k, n]) => `<option value="${k}" ${k == cur0 ? "selected" : ""}>${n}</option>`).join("")}</select><label style="margin:0"><input type="checkbox" data-handvis="${H}" ${handVis(o, H) ? "checked" : ""}> Show hand</label></div></div>`; };
  h = h.replace(/<label style=margin:0><input type=checkbox id=hands [^>]*> Show round hands<\/label>/, "");
  return h.replace("<h4>Held items</h4>", "<h4>Hands</h4>" + box("R", "Right hand") + box("L", "Left hand") + "<h4>Held items (advanced)</h4>");
};
$("#insp").addEventListener("change", e => {
  const o = cur(), d = e.target.dataset; if (!o || o.type !== "b3" || !d) return;
  if (d.hand) {
    const H = d.hand, v = e.target.value; snap(); ensureHand(o); itemIds(o); let it = handIt(o, H);
    if (v === "none") { if (it && !handVis(o, H)) { eqPurge(o, it); o.items.splice(o.items.indexOf(it), 1); } else if (it) it.k = "none"; }
    else if (it) it.k = v; else (o.items = o.items || []).push({ k: v, h: H });
    itemIds(o); ITSEL = null; ui(1); st((v === "none" ? "Emptied the " : "Put " + (ITEM_LIST.find(x => x[0] == v) || [0, v])[1] + " in the ") + (H === "R" ? "right" : "left") + " hand");
  } else if (d.handvis) {
    const H = d.handvis, on = e.target.checked; snap(); ensureHand(o); itemIds(o);
    o[H === "R" ? "handsR" : "handsL"] = on ? 1 : 0;
    let it = handIt(o, H);
    if (on && !it) (o.items = o.items || []).push({ k: "none", h: H });
    else if (!on && it && it.k === "none") { eqPurge(o, it); o.items.splice(o.items.indexOf(it), 1); }
    itemIds(o); ITSEL = null; ui(1);
  }
});

refreshMTB();
window.CM136T = { h2: h2, mark: mark, MS: MS, selIds: selIds, selObjs: selObjs, setSel: setSel, SN: SN, setMode: setMode, getMode: () => MODE, snapping: snapping, refreshMTB: refreshMTB, ringBasis: ringBasis, doCut: doCut };
})();
