/* Merge into 1 rig (2D): hold Ctrl (left or right; Cmd on Mac) and click plain images to select several,
   then right-click. The pictures become the parts of one cut-out rig, so each can still be animated.
   Loaded after drawrig.js. Uses the globals of index.html (S, D, sel, t, ev, cv, pt, hit, snap, ui, st ...) */
(function () {
  "use strict";
  const N = 800, SC = .5, FIT = 700;                 /* the same studio size and scale as drawrig.js */
  const T = window.CM136T;                           /* the editor's own multi-selection (Shift+click) */
  let menu = null, busy = false;
  const byId = id => S.objs.find(o => o.id === id);
  /* what can be merged: plain images, and picture rigs without bones (so a merged rig can take more pictures) */
  const isPlain = o => !!o && o.type === "ui" && o.kind === "pimg" && !!o.img;
  const isCut = o => !!o && o.type === "rig" && !!(S.rigs && S.rigs[o.rig]) && !S.rigs[o.rig].bones;
  const can = o => isPlain(o) || isCut(o);
  /* the selected pictures, in layer order (back to front) */
  function chosen() {
    if (S.mode === "3d") return [];
    const ids = T.selIds();
    return S.objs.filter(o => ids.includes(o.id) && can(o));
  }
  function toggle(o) {
    if (!can(o)) return st(o.type === "ui" && o.kind === "pimg" ? "Upload a picture into that plain image first." : o.type === "rig" ? "Rigs with bones cannot be merged." : "Only imported pictures can be merged.");
    const ids = chosen().map(a => a.id), had = ids.includes(o.id);   /* the picture already selected counts */
    const next = had ? ids.filter(i => i !== o.id) : [...ids, o.id];
    T.setSel(next, had ? next[next.length - 1] ?? null : o.id);
    const n = next.length;
    st(n > 1 ? n + " pictures selected. Right-click to merge them into 1 rig." : n ? "Hold Ctrl and click another picture." : "Selection cleared.");
  }

  /* ---------- the little question at the mouse ---------- */
  function closeMenu() { if (menu) { menu.remove(); menu = null; } }
  function openMenu(x, y) {
    closeMenu();
    const n = chosen().length;
    menu = document.createElement("div");
    menu.id = "cm-merge";
    menu.style.cssText = "position:fixed;z-index:99998;background:var(--p,#303030);color:var(--tx,#eee);border:1px solid #666;border-radius:8px;padding:10px;box-shadow:0 8px 28px #000a;display:flex;flex-direction:column;gap:8px;font:13px system-ui,sans-serif";
    menu.innerHTML = `<b>Merge into 1 rig?</b><span>${n} pictures selected. Each stays its own body part.</span><div style="display:flex;gap:6px"><button class=pri data-m=yes>Merge</button><button data-m=no>Cancel</button></div>`;
    menu.oncontextmenu = e => e.preventDefault();
    menu.onclick = e => { const a = e.target.dataset.m; if (!a) return; closeMenu(); if (a === "yes") merge(); };
    document.body.appendChild(menu);
    menu.style.left = Math.max(4, Math.min(x, innerWidth - menu.offsetWidth - 4)) + "px";
    menu.style.top = Math.max(4, Math.min(y, innerHeight - menu.offsetHeight - 4)) + "px";
  }

  /* ---------- mouse and keys ---------- */
  function target(e) {
    if (e.target === cv) { const p = pt(e); return { o: hit(p[0], p[1]) }; }
    const row = e.target.closest && e.target.closest("#tli .row[data-o]");
    return row && e.target.tagName === "B" ? { o: byId(+row.dataset.o) } : null;      /* the name in the timeline */
  }
  const stop = e => { e.preventDefault(); e.stopImmediatePropagation(); };
  let eat = false;
  addEventListener("pointerdown", e => {
    eat = false;
    if (menu) { if (menu.contains(e.target)) return; closeMenu(); }
    if (S.mode === "3d") return;
    const hitT = target(e); if (!hitT) return;
    if (e.button === 0 && (e.ctrlKey || e.metaKey)) { stop(e); eat = true; focus = "cv"; if (hitT.o) toggle(hitT.o); }
    else if (e.button === 2 && chosen().length > 1) { stop(e); openMenu(e.clientX, e.clientY); }
  }, true);
  /* a Ctrl+click must not also reach the normal click handlers, and no browser menu over ours */
  ["mousedown", "click"].forEach(n => addEventListener(n, e => { if (eat && (e.ctrlKey || e.metaKey) && target(e)) stop(e); }, true));
  addEventListener("contextmenu", e => { if (target(e) && (menu || e.ctrlKey || e.metaKey || chosen().length > 1)) stop(e); }, true);
  addEventListener("keydown", e => { if (e.key === "Escape") closeMenu(); }, true);
  addEventListener("blur", closeMenu);

  /* ---------- merging ---------- */
  const load = src => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error("a picture could not be read")); i.src = src; });
  const canvas = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };
  const peak = o => Math.max(0, ...o.keys.filter(k => "op" in k.v).map(k => k.v.op), o.keys.some(k => "op" in k.v) ? 0 : o.base.op ?? 1);
  const appearsAt = o => { const k = o.keys.filter(k => k.v.op > 0).map(k => k.t); return o.keys.some(k => "op" in k.v) ? Math.min(Infinity, ...k) : 0; };
  /* the box around the visible pixels of a picture */
  function solidBox(im) {
    const w = im.width, h = im.height, g = canvas(w, h).getContext("2d", { willReadFrequently: true });
    g.drawImage(im, 0, 0);
    const d = g.getImageData(0, 0, w, h).data; let a = w, b = h, x = -1, y = -1;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (d[(j * w + i) * 4 + 3] > 8) { if (i < a) a = i; if (i > x) x = i; if (j < b) b = j; if (j > y) y = j; }
    return x < 0 ? null : [[a, b], [x + 1, b], [x + 1, y + 1], [a, y + 1]];
  }
  const place = v => new DOMMatrix().translateSelf(v.x, v.y).rotateSelf(v.rot).scaleSelf(v.sx, v.sy);
  const apply = (m, x, y) => [m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f];
  /* every picture to be merged, with the matrix that takes its pixels to the scene as it looks right now */
  async function pieces(list) {
    const out = [];
    for (const o of list) {
      const v = ev(o, t), alpha = peak(o);
      if (isPlain(o)) {
        let im = await load(o.img);
        if (o.rmbg) try { im = dpCutBg(im, +o.rmtol || 40); } catch (e) {}
        const k = Math.min((o.w || 480) / im.width, (o.h || 300) / im.height);
        const m = place(v).translateSelf(-im.width * k / 2, -im.height * k / 2).scaleSelf(k);
        out.push({ o, im, m, alpha, name: (o.iname || o.name || "Picture").replace(/\.[^.]+$/, ""), from: null, up: null, joint: null });
      } else {
        const r = S.rigs[o.rig], sc = r.sc || SC;
        for (const p of r.parts) {
          if (!S.pimg[p.k]) continue;
          const im = await load(S.pimg[p.k]);
          const m = place(v).scaleSelf(sc).translateSelf(-r.cx, -r.cy), chain = [], seen = new Set();
          for (let q = p; q && !seen.has(q.id); q = r.parts.find(a => a.id === q.parent)) { seen.add(q.id); chain.unshift(q); }
          for (const q of chain) m.translateSelf(v["mx_" + q.id] || 0, v["my_" + q.id] || 0).translateSelf(q.px, q.py).rotateSelf(v["a_" + q.id] || 0).scaleSelf(v["sx_" + q.id] == null ? 1 : v["sx_" + q.id], v["sy_" + q.id] == null ? 1 : v["sy_" + q.id]).translateSelf(-q.px, -q.py);
          const joint = apply(m, p.px, p.py);
          m.translateSelf(p.x, p.y).scaleSelf(p.w / im.width, p.h / im.height);
          out.push({ o, im, m, alpha, name: r.parts.length > 1 ? p.name : r.name, from: o.id + ":" + p.id, up: p.parent ? o.id + ":" + p.parent : null, joint });
        }
      }
    }
    out.forEach(p => { const b = solidBox(p.im); p.pts = b && b.map(q => apply(p.m, q[0], q[1])); });
    return out.filter(p => p.pts);
  }
  /* pivot of a body part: the middle of where it overlaps the body, else its point nearest the body */
  function findJoint(part, body) {
    let n = 0, sx = 0, sy = 0, best = Infinity, near = null, bn = 0, bx = 0, by = 0;
    for (let i = 0; i < N * N; i++) if (body.mask[i * 4 + 3] > 60) { bn++; bx += i % N; by += i / N | 0; }
    bx /= bn || 1; by /= bn || 1;
    for (let i = 0; i < N * N; i++) {
      if (part.mask[i * 4 + 3] <= 60) continue;
      const x = i % N, y = i / N | 0;
      if (body.mask[i * 4 + 3] > 60) { n++; sx += x; sy += y; }
      const d = (x - bx) ** 2 + (y - by) ** 2; if (d < best) { best = d; near = [x, y]; }
    }
    return n > 12 ? [sx / n, sy / n] : near || [part.x + part.w / 2, part.y + part.h / 2];
  }
  async function merge() {
    const list = chosen();
    if (busy || list.length < 2) return;
    busy = true; st("Merging...");
    const project = S;
    try {
      const all = await pieces(list);
      if (project !== S || list.some(o => !S.objs.includes(o))) return st("The scene changed, so nothing was merged. Try again.");
      if (!all.length) return st("Those pictures are completely see-through, so there is nothing to merge.");
      const xs = all.flatMap(p => p.pts.map(q => q[0])), ys = all.flatMap(p => p.pts.map(q => q[1]));
      const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
      const ox = (x0 + x1) / 2, oy = (y0 + y1) / 2, sc = Math.max(SC, (x1 - x0) / FIT, (y1 - y0) / FIT);
      const toStudio = new DOMMatrix().translateSelf(N / 2, N / 2).scaleSelf(1 / sc).translateSelf(-ox, -oy);
      const scratch = canvas(N, N).getContext("2d", { willReadFrequently: true });
      for (const p of all) {
        const m = toStudio.multiply(p.m), s = p.pts.map(q => apply(toStudio, q[0], q[1]));
        p.x = Math.max(0, Math.floor(Math.min(...s.map(q => q[0])))); p.y = Math.max(0, Math.floor(Math.min(...s.map(q => q[1]))));
        p.w = Math.max(1, Math.min(N, Math.ceil(Math.max(...s.map(q => q[0])))) - p.x); p.h = Math.max(1, Math.min(N, Math.ceil(Math.max(...s.map(q => q[1])))) - p.y);
        scratch.setTransform(1, 0, 0, 1, 0, 0); scratch.clearRect(0, 0, N, N); scratch.setTransform(m); scratch.drawImage(p.im, 0, 0);
        p.mask = scratch.getImageData(0, 0, N, N).data;
        p.area = 0; for (let i = 3; i < p.mask.length; i += 4) if (p.mask[i] > 60) p.area++;
        /* keep the picture sharp: store it with more pixels than the studio grid when the original has them */
        const own = 1 / Math.max(1e-6, Math.min(Math.hypot(m.a, m.b), Math.hypot(m.c, m.d)));
        const R = Math.max(1, Math.min(own, 3, 1600 / Math.max(p.w, p.h)));
        const c = canvas(Math.round(p.w * R), Math.round(p.h * R)), g = c.getContext("2d");
        g.imageSmoothingQuality = "high"; g.scale(c.width / p.w, c.height / p.h); g.translate(-p.x, -p.y);
        g.transform(m.a, m.b, m.c, m.d, m.e, m.f); g.globalAlpha = Math.max(0, Math.min(1, p.alpha)); g.drawImage(p.im, 0, 0);
        let uri = c.toDataURL("image/webp", .95); if (!/^data:image\/webp/.test(uri)) uri = c.toDataURL("image/png");
        p.uri = uri;
      }
      /* the biggest picture is the body; everything else hangs from it */
      let body = all.reduce((a, b) => b.area > a.area ? b : a);
      for (const seen = new Set(); body.up && !seen.has(body);) { seen.add(body); const up = all.find(p => p.from === body.up); if (!up) break; body = up; }
      all.forEach((p, i) => p.id = i + 1);
      const names = {};
      const parts = all.map(p => {
        let name = p.name.slice(0, 24) || "Part"; names[name] = (names[name] || 0) + 1; if (names[name] > 1) name += " " + names[name];
        const up = p === body ? null : all.find(a => p.up && a.from === p.up) || body;
        let j;
        if (p.joint) j = apply(toStudio, p.joint[0], p.joint[1]);
        else j = p === body ? [p.x + p.w / 2, p.y + p.h / 2] : findJoint(p, up);
        return { id: p.id, name, k: fxPimg(p.uri), x: p.x, y: p.y, w: p.w, h: p.h, px: Math.round(j[0]), py: Math.round(j[1]), parent: up ? up.id : 0 };
      });
      snap();
      const rid = "r" + Date.now().toString(36), count = Object.keys(S.rigs || {}).length + 1, name = "Merged rig " + count;
      const w = (x1 - x0) / sc, h = (y1 - y0) / sc;
      S.rigs = { ...(S.rigs || {}), [rid]: { name, bones: null, parts, sc, w, h, cx: N / 2, cy: N / 2 } };
      /* keep the body's movement and the moment the first picture appears */
      const lead = body.o, at = ev(lead, t), first = list.reduce((a, b) => appearsAt(b) < appearsAt(a) ? b : a), full = peak(first) || 1;
      const o = { id: uid++, type: "rig", rig: rid, name, vis: 1, lock: 0, base: { ...D, x: ox, y: oy }, keys: [] };
      parts.forEach(p => o.base["a_" + p.id] = 0);
      const keyAt = k => { let q = o.keys.find(a => Math.abs(a.t - k.t) < .5 / S.fps); if (!q) o.keys.push(q = { id: uid++, t: k.t, v: {}, e: k.e }); return q; };
      if (!first.keys.some(k => "op" in k.v)) o.base.op = 1;
      first.keys.forEach(k => { if ("op" in k.v) keyAt(k).v.op = k.v.op / full; });
      lead.keys.forEach(k => { if ("x" in k.v) keyAt(k).v.x = ox + k.v.x - at.x; if ("y" in k.v) keyAt(k).v.y = oy + k.v.y - at.y; });
      o.keys.sort((a, b) => a.t - b.t);
      const where = Math.max(...list.map(a => S.objs.indexOf(a)));
      S.objs.splice(where + 1, 0, o);
      S.objs = S.objs.filter(a => !list.includes(a));
      T.setSel([o.id], o.id, false); ui(1);
      st("Merged into " + name + ". Use the Limbs sliders to animate each part. Undo splits it again.");
    } catch (e) { console.error(e); st("Could not merge: " + (e.message || e)); }
    finally { busy = false; }
  }
})();
