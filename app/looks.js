/* 2D countryball looks (v1.16.0): the melted body shape, flag side bend (3D feel) and your own uploaded eyes.
   index.html calls cbMeltKey / cbLine / cbBentFlag / cbEye from its drawing code. Uses its globals (S, SB, flag, sel ...) */
(function () {
  "use strict";
  /* ---------- melted shape ---------- */
  const N = 240, R = 70;
  /* the melted outline, traced from the drawing it is modelled on: distance from the ball's centre every 1.5 degrees,
     starting at the left and going clockwise (ball units: radius 70, floor at y = 70) */
  const RAD = [76.35,76.09,75.81,75.55,75.31,75.06,74.78,74.5,74.2,73.91,73.63,73.37,73.11,72.86,72.62,72.38,72.13,71.92,71.74,71.53,71.3,71.1,70.96,70.82,70.66,70.51,70.4,70.32,70.24,70.15,70.08,70.02,69.95,69.87,69.79,69.72,69.68,69.63,69.57,69.5,69.44,69.37,69.28,69.18,69.1,69.01,68.92,68.86,68.8,68.75,68.68,68.59,68.52,68.48,68.45,68.45,68.48,68.51,68.51,68.53,68.56,68.6,68.72,68.91,69.12,69.31,69.49,69.7,69.91,70.13,70.34,70.53,70.72,70.94,71.21,71.48,71.73,71.97,72.2,72.39,72.53,72.64,72.74,72.82,72.88,72.92,72.95,72.97,72.94,72.88,72.82,72.79,72.76,72.71,72.65,72.61,72.58,72.56,72.55,72.57,72.61,72.66,72.74,72.85,72.97,73.08,73.19,73.32,73.48,73.66,73.84,74.05,74.28,74.51,74.75,74.99,75.25,75.53,75.81,76.08,76.33,76.59,76.86,77.15,77.42,77.69,77.98,78.29,78.6,78.89,79.17,79.43,79.69,79.97,80.27,80.56,80.83,81.09,81.37,81.66,81.91,82.11,82.25,82.38,82.52,82.65,82.77,82.85,82.87,82.81,82.68,82.46,82.17,81.82,81.42,80.95,80.38,79.74,79.07,78.4,77.7,76.99,76.29,75.63,74.99,74.37,73.81,73.29,72.8,72.32,71.87,71.49,71.17,70.9,70.67,70.45,70.24,70.06,69.94,69.87,69.87,69.92,70.01,70.11,70.25,70.46,70.72,70.99,71.28,71.6,71.98,72.4,72.84,73.3,73.81,74.37,75.0,75.68,76.36,77.03,77.72,78.4,79.05,79.65,80.22,80.75,81.24,81.64,81.98,82.26,82.48,82.62,82.69,82.72,82.71,82.64,82.52,82.35,82.15,81.95,81.76,81.53,81.28,81.04,80.81,80.55,80.27,79.97,79.69,79.43,79.17,78.89,78.6,78.29,77.98,77.69,77.42,77.15,76.87,76.6];
  /* a shape key that shp2() and SB understand, one per melt amount (steps of 1%) */
  window.cbMeltKey = function (v) {
    const n = Math.round(Math.max(0, Math.min(1.4, +v.melt || 0)) * 100);
    if (!n) return null;
    const key = "melt" + n;
    if (!SB[key]) {
      const pts = RAD.map((r, i) => { const an = -Math.PI + 2 * Math.PI * i / N, q = R + (r - R) * n / 100; return [q * Math.cos(an), q * Math.sin(an)]; });
      const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
      SB[key] = { pts, hw: (x1 - x0) / 2, hh: (y1 - y0) / 2, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, top: y0, bot: 70, eyeY: -7 };
    }
    return key;
  };
  window.cbLine = (o, sk) => o.olw != null ? +o.olw : sk && sk.startsWith("melt") ? 1.6 : 5;

  /* ---------- flag bend ---------- */
  const F = 768, CACHE = new WeakMap();
  function flagPicture(f) {
    let c = CACHE.get(f); if (c) return c;
    c = document.createElement("canvas"); c.width = c.height = F;
    const g = c.getContext("2d"); g.translate(F / 2, F / 2); g.scale(F / 2, F / 2); flag(g, f);
    if (!(f[2] === "img" && !(f[3] && f[3].naturalWidth))) CACHE.set(f, c);       /* not before an image flag has loaded */
    return c;
  }
  /* the flag with every column slid up or down (edge colours carry on past the bend); done per pixel, so no seams */
  function bentPicture(f, left, right) {
    const pic = flagPicture(f), key = Math.round(left * 100) + "," + Math.round(right * 100);
    const kept = pic.bent || (pic.bent = new Map());
    let c = kept.get(key); if (c) return c;
    const src = pic.getContext("2d").getImageData(0, 0, F, F).data;
    c = document.createElement("canvas"); c.width = c.height = F;
    const g = c.getContext("2d"), out = g.createImageData(F, F), d = out.data;
    for (let i = 0; i < F; i++) {
      const x = (i + .5) / F * 2 - 1, shift = -(x < 0 ? left : right) * .35 * x * x * F / 2;
      for (let j = 0; j < F; j++) {
        const y = Math.max(0, Math.min(F - 1, j - shift)), y0 = y | 0, u = y - y0;
        const p = (y0 * F + i) * 4, q = (Math.min(F - 1, y0 + 1) * F + i) * 4, n = (j * F + i) * 4;
        for (let k = 0; k < 4; k++) d[n + k] = src[p + k] + (src[q + k] - src[p + k]) * u;
      }
    }
    g.putImageData(out, 0, 0);
    if (kept.size >= 8) kept.delete(kept.keys().next().value);
    kept.set(key, c);
    return c;
  }
  /* draws the flag in its usual -1..1 square. left / right: -1 (side goes down) .. 0 (flat) .. 1 (side goes up) */
  window.cbBentFlag = function (c, f, left, right) {
    if (Math.abs(left) < .005 && Math.abs(right) < .005) return flag(c, f);
    c.drawImage(bentPicture(f, left, right), -1, -1, 2, 2);
  };

  /* ---------- your own eyes ---------- */
  const IMGS = {};
  const picture = k => {
    const src = S.pimg && S.pimg[k]; if (!src) return null;
    let i = IMGS[k];
    if (!i) { i = IMGS[k] = new Image(); i.onload = () => { window.cbEyeVer = (window.cbEyeVer || 0) + 1; }; i.src = src; }
    return i.complete && i.naturalWidth ? i : null;
  };
  const eyeSet = id => (S.eyes || []).find(e => e.id === id);
  /* One uploaded picture = one centered eye picture (drawn once, never mirrored or duplicated).
     Old sets saved as a single eye also show once. Only old left+right sets still draw two. */
  const isOne = set => !!set && (set.full || set.one || !set.r || set.r === set.l);
  /* the eye set a ball currently wears, or null */
  const wornSet = v => (v && v.ce && eyeSet(v.ce)) || null;
  /* [[m, side]...]: m is passed to eye2 (-1 left, 1 right); side is -1/0/1 = where it sits.  One picture -> one eye in the middle */
  window.cbEyePos = function (v) { return isOne(wornSet(v)) ? [[-1, 0]] : [[-1, -1], [1, 1]]; };
  /* extra size for a full picture (it can hold both eyes), so it is not tiny */
  window.cbEyeScale = function (v) { const set = wornSet(v); return set && set.full ? 2.17 : 1; };
  window.cbOneEye = v => isOne(wornSet(v));
  /* called by eye2(): c is already moved to this eye. s = built-in eye radius, m = -1 left, 1 right.
     Returns false when this ball uses the built-in eyes. */
  window.cbEye = function (c, v, s, m) {
    const set = v.ce && eyeSet(v.ce); if (!set) return false;
    const one = isOne(set), im = picture(one ? set.l : (m < 0 ? set.l : set.r)); if (!im) return true;
    const k = s * 2.3 / set.size;                      /* both eyes share one scale, so they keep their sizes */
    c.save();
    c.drawImage(im, -im.naturalWidth * k / 2, -im.naturalHeight * k / 2, im.naturalWidth * k, im.naturalHeight * k);
    c.restore();
    return true;
  };
  function trim(cv) {
    const w = cv.width, h = cv.height, d = cv.getContext("2d", { willReadFrequently: true }).getImageData(0, 0, w, h).data;
    let a = w, b = h, x = -1, y = -1;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (d[(j * w + i) * 4 + 3] > 20) { if (i < a) a = i; if (i > x) x = i; if (j < b) b = j; if (j > y) y = j; }
    if (x < 0) return null;
    const out = document.createElement("canvas"); out.width = x - a + 1; out.height = y - b + 1;
    out.getContext("2d").drawImage(cv, -a, -b); return out;
  }
  /* a picture of two eyes is cut at the emptiest column near its middle */
  function halves(cv) {
    const w = cv.width, h = cv.height, d = cv.getContext("2d").getImageData(0, 0, w, h).data;
    let best = w >> 1, score = Infinity;
    for (let i = Math.floor(w * .25); i < w * .75; i++) {
      let n = 0; for (let j = 0; j < h; j++) if (d[(j * w + i) * 4 + 3] > 20) n++;
      const s = n * w + Math.abs(i - w / 2);
      if (s < score) { score = s; best = i; }
    }
    return [[0, best], [best, w - best]].map(([x, W]) => { const c = document.createElement("canvas"); c.width = Math.max(1, W); c.height = h; c.getContext("2d").drawImage(cv, -x, 0); return trim(c); });
  }
  const read = file => new Promise((res, rej) => {
    const fr = new FileReader, im = new Image;
    fr.onerror = im.onerror = () => rej(new Error("Could not read " + file.name + ". Use a PNG, JPG or WEBP picture."));
    fr.onload = () => im.src = fr.result;
    im.onload = () => {
      const k = Math.min(1, 640 / Math.max(im.naturalWidth || 512, im.naturalHeight || 512));
      const c = document.createElement("canvas"); c.width = Math.max(1, Math.round((im.naturalWidth || 512) * k)); c.height = Math.max(1, Math.round((im.naturalHeight || 512) * k));
      c.getContext("2d", { willReadFrequently: true }).drawImage(im, 0, 0, c.width, c.height); res(c);
    };
    fr.readAsDataURL(file);
  });
  /* The picture is used exactly as it is: one image, drawn once in the middle (no splitting, no copy, no mirror). */
  async function upload(files, mode, removeBg, o) {
    try {
      let pic = await read([...files][0]);
      if (removeBg) pic = dpCutBg(pic, 30);
      if (!pic) return st("Nothing visible was left in that picture. Try again with Remove plain background off.");
      if (!S.objs.includes(o)) return;
      snap();
      const size = Math.max(pic.width, pic.height);
      const set = { id: Date.now(), name: files[0].name.replace(/\.[^.]+$/, "").slice(0, 24) || "My eyes", l: fxPimg(pic.toDataURL("image/png")), r: null, size, one: 1, full: 1 };
      S.eyes = [...(S.eyes || []), set];
      wear(o, set.id); ui(1); st("Added your eyes: " + set.name);
    } catch (e) { console.error(e); st(e.message || "Could not load those eyes."); }
  }
  function wear(o, id) {
    setP(o, "ce", id);
    if (id && ev(o, t).st < 0) setP(o, "st", 0);          /* "None" would hide them */
  }

  /* ---------- side panel ---------- */
  const slider = (p, label, a, b) => `<label>${label} <output></output><input type=range data-p=${p} min=${a} max=${b} step=.01></label>`;
  let removeBg = true;
  const _insp = insp;
  insp = function () {
    _insp.apply(this, arguments);
    const o = cur(), mf = document.querySelector("#insp #mf");
    if (!o || o.type !== "ball" || !mf) return;
    const flat = S.look !== "s2", round = !cbShape(o.f), v = ev(o, t);
    const flagHead = mf.closest("label").previousElementSibling;
    const eyes = document.createElement("div");
    eyes.innerHTML = `<h4>My eyes (uploaded)</h4>
<select id=ceSel style="width:100%"><option value=0>Built-in eyes</option>${(S.eyes || []).map(e => `<option value=${e.id} ${e.id === v.ce ? "selected" : ""}>${esc(e.name)}</option>`).join("")}</select>
<div class=r><button data-lk=one>Upload eye picture</button></div>
<label style=margin:0><input type=checkbox id=ceBg ${removeBg ? "checked" : ""}> Remove plain background on upload</label>
<p class=h>Pick 1 picture. It is shown once, in the middle, exactly like the PNG / image file (put both eyes in the picture if you want two). Eye X, Eye Y and Eye size work on it.</p>
${v.ce ? `${flat && !window.cbOneEye(v) ? `<label>Space between eyes<input type=range id=ceGap min=.3 max=2 step=.05 value=${o.ceGap ?? 1}></label>` : ""}${false ? `<label style=margin:0><input type=checkbox id=ceFlip ${o.ceFlip !== 0 ? "checked" : ""}> Mirror the right eye</label>` : ""}<div class=r><button data-lk=del>Delete this eye set</button></div>` : ""}`;
    flagHead.parentNode.insertBefore(eyes, flagHead);
    if (flat) {
      const look = document.createElement("div");
      look.innerHTML = `${round ? `<h4>Body look</h4><div class=r><button data-lk=melt>Melted</button><button data-lk=round>Round</button></div>${slider("melt", "Melt amount", 0, 1.4)}` : ""}
<label>Outline thickness<input type=range id=olw min=0 max=9 step=.2 value=${cbLine(o, cbMeltKey(v))}></label>
<h4>Flag 3D bend</h4>${slider("flL", "Left side (down / up)", -1, 1)}${slider("flR", "Right side (down / up)", -1, 1)}
<div class=r><button data-lk=up>Both up</button><button data-lk=down>Both down</button><button data-lk=flat>Normal</button></div>
<div class=r><button data-lk=all>Use this look on all countryballs</button></div>`;
      const after = document.querySelector("#insp #mfa").closest("label");
      after.parentNode.insertBefore(look, after.nextSibling);
    }
    sync();
  };
  const panel = document.querySelector("#insp");
  const file = document.createElement("input"); file.type = "file"; file.accept = "image/*,.png,.jpg,.jpeg,.webp,.svg"; file.hidden = true; file.id = "cefile"; document.body.appendChild(file);
  let want = null;
  file.onchange = () => { const list = [...file.files]; file.value = ""; if (list.length && want) upload(list, want.mode, removeBg, want.o); };
  panel.addEventListener("click", e => {
    const a = e.target.dataset && e.target.dataset.lk, o = cur(); if (!a || !o || o.type !== "ball") return;
    if (a === "one" || a === "pair") { want = { mode: a, o }; file.multiple = false; return file.click(); }
    snap();
    const bend = (l, r) => { setP(o, "flL", l); setP(o, "flR", r); };
    if (a === "melt") { const v = ev(o, t); setP(o, "melt", 1); if (!v.flL && !v.flR) bend(.45, .4); }
    else if (a === "round") { setP(o, "melt", 0); bend(0, 0); }
    else if (a === "up") bend(.6, .6);
    else if (a === "down") bend(-.6, -.6);
    else if (a === "flat") bend(0, 0);
    else if (a === "all") {
      const v = ev(o, t), others = S.objs.filter(x => x.type === "ball" && x !== o);
      others.forEach(x => { ["melt", "flL", "flR"].forEach(p => setP(x, p, v[p])); if (o.olw != null) x.olw = o.olw; else delete x.olw; });
      st("Look copied to " + others.length + " other countryball" + (others.length === 1 ? "" : "s") + " in this scene.");
    } else if (a === "del") {
      const id = ev(o, t).ce;
      const strip = objs => (objs || []).forEach(x => { if (x.type !== "ball") return; if (x.base.ce === id) x.base.ce = 0; x.keys.forEach(k => { if (k.v.ce === id) k.v.ce = 0; }); });
      strip(S.objs); (S.scenes || []).forEach(s => strip(s.objs));
      S.eyes = (S.eyes || []).filter(x => x.id !== id);
    }
    ui(1);
  });
  let sliding = false;
  panel.addEventListener("input", e => {
    const i = e.target, o = cur(); if (!o || o.type !== "ball" || !["olw", "ceGap"].includes(i.id)) return;
    if (!sliding) { snap(); sliding = true; }
    o[i.id] = +i.value; ui();
  });
  panel.addEventListener("change", e => {
    const i = e.target, o = cur(); sliding = false;
    if (!o || o.type !== "ball") return;
    if (i.id === "ceBg") removeBg = i.checked;
    else if (i.id === "ceFlip") { snap(); o.ceFlip = i.checked ? 1 : 0; ui(); }
    else if (i.id === "ceSel") { snap(); wear(o, +i.value); ui(1); }
  });
})();
