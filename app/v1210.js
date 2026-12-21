/* Country Motion 1.21.0
   1) Camera FX (VFX tab): camera shake, screen flash and zoom punch, with one-click hit presets. Works in 2D and 3D, is saved
      per scene (on the camera object: cam.fx) and is part of every export because it is computed from the time alone.
   2) Auto captions (audio clip panel): Groq Whisper turns a sound into timed caption text objects.
   3) Keyboard shortcut sheet: press ? (or use the button in Settings).
   index.html calls: camFxAt / camFxBg / camFxOverlay (draw), camFx3 (render3), CAMFXUI (VFX tab), CAPUI (clip panel).
   Uses its globals (S, t, snap, ui, st, camO, snapT, uid, bubble, getBuf, ABUF, adb, esc). */
(function () {
  "use strict";
  const TAU = Math.PI * 2;

  /* =====================================================================================
     1) CAMERA FX
     cam.fx = [{ id, k:"shake"|"flash"|"punch", t, dur, ... }]
       shake : amp (px on the 960x540 stage), hz, rot (degrees), sh "hit" (starts strong, fades) | "rumble" (fades in and out)
       flash : col, a (peak opacity)
       punch : zm (peak zoom, e.g. 1.12)
     ===================================================================================== */
  const PRESETS = [
    ["Small hit", "A quick little knock", () => [{ k: "shake", dur: .25, amp: 7, hz: 22, rot: .3, sh: "hit" }]],
    ["Big hit", "Shake and a small zoom", () => [{ k: "shake", dur: .45, amp: 18, hz: 20, rot: .8, sh: "hit" }, { k: "punch", dur: .3, zm: 1.07 }]],
    ["Explosion", "Flash, zoom and a long shake", () => [{ k: "flash", dur: .35, col: "#fff3c4", a: .9 }, { k: "punch", dur: .45, zm: 1.14 }, { k: "shake", dur: .9, amp: 30, hz: 18, rot: 1.4, sh: "hit" }]],
    ["Earthquake", "Long rumble", () => [{ k: "shake", dur: 3, amp: 12, hz: 14, rot: .5, sh: "rumble" }]],
    ["Slam", "Hard stop: flash and a heavy shake", () => [{ k: "flash", dur: .16, col: "#ffffff", a: .7 }, { k: "shake", dur: .55, amp: 24, hz: 16, rot: 1, sh: "hit" }]]
  ];
  const SINGLE = [
    ["Camera shake", () => ({ k: "shake", dur: .6, amp: 16, hz: 20, rot: .6, sh: "hit" })],
    ["Screen flash", () => ({ k: "flash", dur: .3, col: "#ffffff", a: .8 })],
    ["Zoom punch", () => ({ k: "punch", dur: .35, zm: 1.12 })]
  ];
  const KN = { shake: "Shake", flash: "Flash", punch: "Zoom punch" };

  const fxList = () => { const c = camO(); return c ? (c.fx || (c.fx = [])) : []; };
  const noise = (x, s) => (Math.sin(x + s * 1.7) + .6 * Math.sin(x * 1.73 + s * 2.3) + .3 * Math.sin(x * 2.91 + s * .7)) / 1.9;

  /* what the camera effects do at one moment: { dx, dy, rot, zm, flash:[[colour, opacity], ...] } or null */
  window.camFxAt = function (time) {
    const c = typeof camO === "function" ? camO() : null;
    if (!c || !c.fx || !c.fx.length) return null;
    let dx = 0, dy = 0, rot = 0, zm = 1, fl = null, any = false;
    for (const e of c.fx) {
      const p = (time - e.t) / Math.max(.02, e.dur);
      if (p < 0 || p > 1) continue;
      any = true;
      if (e.k === "shake") {
        const env = e.sh === "rumble" ? Math.pow(Math.sin(Math.PI * p), .6) : Math.pow(1 - p, 2);
        const ph = time * e.hz * TAU, s = (e.id || 1) * 3.1;
        dx += (e.amp || 0) * env * noise(ph, s);
        dy += (e.amp || 0) * env * noise(ph * 1.13, s + 40);
        rot += (e.rot || 0) * env * noise(ph * .87, s + 80);
      } else if (e.k === "punch") {
        zm *= 1 + ((e.zm || 1.1) - 1) * Math.sin(Math.PI * Math.pow(p, .6));
      } else if (e.k === "flash") {
        (fl || (fl = [])).push([e.col || "#fff", (e.a == null ? .8 : e.a) * Math.pow(1 - p, 1.5)]);
      }
    }
    return any ? { dx, dy, rot, zm, flash: fl } : null;
  };

  /* 2D: the background follows the shake a little bigger than the screen, so no edges show */
  window.camFxBg = function (c, fx, bgf) {
    if (!fx || (!fx.dx && !fx.dy && !fx.rot && fx.zm === 1)) return bgf(c);
    c.save();
    const over = 1 + Math.abs(fx.dx) * 2 / 960 + Math.abs(fx.dy) * 2 / 540 + Math.abs(fx.rot) * Math.PI / 180 * 1.8 + .005;
    c.translate(480, 270); c.rotate(fx.rot * Math.PI / 180); c.scale(fx.zm * over, fx.zm * over); c.translate(-480 - fx.dx, -270 - fx.dy);
    try { bgf(c); } finally { c.restore(); }
  };

  /* flash goes over everything, in screen space */
  window.camFxOverlay = function (c, k, fx) {
    if (!fx || !fx.flash) return;
    c.save(); c.setTransform(k, 0, 0, k, 0, 0);
    for (const [col, a] of fx.flash) { if (a <= .002) continue; c.globalAlpha = Math.min(1, a); c.fillStyle = col; c.fillRect(0, 0, W, H); }
    c.restore();
  };

  /* 3D: move / tilt / zoom the three.js camera for this frame (render3 sets the camera fresh every frame) */
  window.camFx3 = function (CA, time) {
    const f = camFxAt(time); if (!f) return;
    const m = ev(camO(), time), dist = Math.max(1, Math.hypot(m.px - m.tx, m.py - m.ty, m.pz - m.tz));
    const u = 2 * dist * Math.tan((CA.fov || 50) * Math.PI / 360) / 540;      /* world units per stage pixel at the target */
    CA.translateX(f.dx * u); CA.translateY(-f.dy * u);
    if (f.rot) CA.rotateZ(f.rot * Math.PI / 180);
    if (f.zm !== 1) { CA.fov = (m.fov || CA.fov) / f.zm; CA.updateProjectionMatrix(); }
  };

  const num = (v, d) => (Number.isFinite(+v) ? +v : d);
  function addFx(list, at) {
    const c = camO(); if (!c) return;
    snap();
    const out = list.map(e => ({ id: uid++, t: snapT(at), ...e }));
    (c.fx || (c.fx = [])).push(...out);
    c.fx.sort((a, b) => a.t - b.t);
    ui(1);
    st(out.length > 1 ? "Added a hit effect at " + at.toFixed(2) + "s" : "Added " + KN[out[0].k].toLowerCase() + " at " + at.toFixed(2) + "s");
  }

  window.CAMFXUI = function () {
    const L = fxList();
    const rows = L.map(e => {
      const ex = e.k === "shake" ? `<label>Strength <span class=h>${e.amp}</span><input type=range data-cfx=amp data-cid=${e.id} min=1 max=80 step=1 value=${e.amp}></label>
<label>Speed <span class=h>${e.hz} /s</span><input type=range data-cfx=hz data-cid=${e.id} min=4 max=40 step=1 value=${e.hz}></label>
<label>Tilt <span class=h>${e.rot}&deg;</span><input type=range data-cfx=rot data-cid=${e.id} min=0 max=6 step=.1 value=${e.rot}></label>
<label>Style<select data-cfx=sh data-cid=${e.id}><option value=hit ${e.sh === "hit" ? "selected" : ""}>Hit (starts strong, fades)</option><option value=rumble ${e.sh === "rumble" ? "selected" : ""}>Rumble (fades in and out)</option></select></label>`
        : e.k === "flash" ? `<label>Colour<input type=color data-cfx=col data-cid=${e.id} value=${e.col || "#ffffff"}></label>
<label>Brightness <span class=h>${Math.round((e.a == null ? .8 : e.a) * 100)}%</span><input type=range data-cfx=a data-cid=${e.id} min=.1 max=1 step=.05 value=${e.a == null ? .8 : e.a}></label>`
          : `<label>Zoom <span class=h>${(+e.zm).toFixed(2)}x</span><input type=range data-cfx=zm data-cid=${e.id} min=1.02 max=1.6 step=.01 value=${e.zm}></label>`;
      return `<details style='background:var(--p2);border-radius:8px;padding:6px;margin-bottom:6px'><summary><b>${KN[e.k]}</b> at ${(+e.t).toFixed(2)}s <span class=h>(${(+e.dur).toFixed(2)}s)</span></summary>
<label>Starts at (s)<input type=number data-cfx=t data-cid=${e.id} min=0 step=.05 value=${(+e.t).toFixed(2)} style='width:100%'></label>
<label>Length (s)<input type=number data-cfx=dur data-cid=${e.id} min=.05 step=.05 value=${(+e.dur).toFixed(2)} style='width:100%'></label>
${ex}<div class=r><button data-cfxgo=${e.t}>Go to it</button><button data-cfxdel=${e.id}>Remove</button></div></details>`;
    }).join("");
    return `<h4>Camera FX</h4>
<p class=h>Effects for the camera of this scene. They start at the playhead (${(+t).toFixed(2)}s). Play, scrub and export all show them.</p>
<div class=r>${SINGLE.map(([n], i) => `<button data-cfxadd=s${i}>${n}</button>`).join("")}</div>
<p class=h style='margin-top:6px'>Hit presets (several effects at once):</p>
<div class=r>${PRESETS.map(([n, d], i) => `<button data-cfxadd=p${i} title='${d}'>${n}</button>`).join("")}</div>
${L.length ? `<h4>In this scene</h4>${rows}<div class=r><button data-cfxclear=1>Remove all</button></div>` : `<p class=h>None yet.</p>`}`;
  };

  document.addEventListener("click", e => {
    const b = e.target.closest && e.target.closest("button");
    if (!b || !b.dataset) return;
    const d = b.dataset;
    if (d.cfxadd) {
      const kind = d.cfxadd[0], i = +d.cfxadd.slice(1);
      addFx(kind === "p" ? PRESETS[i][2]() : [SINGLE[i][1]()], t);
    } else if (d.cfxdel) {
      const c = camO(); if (!c || !c.fx) return;
      snap(); c.fx = c.fx.filter(x => x.id != d.cfxdel); ui(1);
    } else if (d.cfxclear) {
      const c = camO(); if (!c) return; snap(); c.fx = []; ui(1);
    } else if (d.cfxgo != null) {
      t = snapT(+d.cfxgo); tlr(); sync(); ui(1);            /* move the playhead there */
    }
  });
  document.addEventListener("input", e => { camFxEdit(e, false); });
  document.addEventListener("change", e => { camFxEdit(e, true); });
  function camFxEdit(e, done) {
    const i = e.target;
    if (!i || !i.dataset || !i.dataset.cfx) return;
    const c = camO(), fx = c && c.fx && c.fx.find(x => x.id == i.dataset.cid);
    if (!fx) return;
    const p = i.dataset.cfx;
    if (!i._snapped) { snap(); i._snapped = true; }
    if (p === "sh" || p === "col") fx[p] = i.value;
    else if (p === "t") fx.t = Math.max(0, num(i.value, fx.t));
    else if (p === "dur") fx.dur = Math.max(.05, num(i.value, fx.dur));
    else fx[p] = num(i.value, fx[p]);
    if (done) { i._snapped = false; c.fx.sort((a, b) => a.t - b.t); ui(1); }
  }

  /* =====================================================================================
     2) AUTO CAPTIONS  (Groq Whisper -> timed text objects)
     The chosen sound is decoded, cut to the part the clip really uses, turned into a small 16 kHz mono WAV and sent to Groq
     from the main process (desktop app). Whisper gives back timed sentences; each one becomes a text object that appears
     at its start and disappears at its end, placed on the timeline where the sound plays (trim and speed are respected).
     ===================================================================================== */
  const CAPK = "cm_caps";
  const capCfg = (() => { let d = { key: "", model: "whisper-large-v3-turbo", lang: "", style: "box", fs: 30, y: 480, max: 42 }; try { Object.assign(d, JSON.parse(localStorage.getItem(CAPK)) || {}); } catch (e) { } return d; })();
  const capSave = () => { try { localStorage.setItem(CAPK, JSON.stringify(capCfg)); } catch (e) { } };
  const groqKey = () => { try { return (capCfg.key || (window.CMAI && CMAI.cfg().keys.groq) || "").trim(); } catch (e) { return (capCfg.key || "").trim(); } };
  let capBusy = false;

  window.CAPUI = function (c) {
    const has = !!(window.desktop && desktop.transcribe);
    return `<h4>Auto captions</h4>
<p class=h>Turns what is said in this clip into text on the screen, timed to the voice.${has ? "" : " (Needs the desktop app.)"}</p>
<label>Groq API key <span class=h>(free at console.groq.com/keys)</span><input type=password id=capKey autocomplete=off spellcheck=false placeholder='gsk_...' value="${esc(groqKey())}" style='width:100%'></label>
<label>Language<select id=capLang style='width:100%'>${[["", "Detect automatically"], ["en", "English"], ["es", "Spanish"], ["fr", "French"], ["de", "German"], ["pt", "Portuguese"], ["it", "Italian"], ["ru", "Russian"], ["uk", "Ukrainian"], ["pl", "Polish"], ["tr", "Turkish"], ["ja", "Japanese"], ["zh", "Chinese"], ["ko", "Korean"]].map(([k, n]) => `<option value='${k}' ${capCfg.lang === k ? "selected" : ""}>${n}</option>`).join("")}</select></label>
<label>Caption look<select id=capStyle style='width:100%'><option value=box ${capCfg.style === "box" ? "selected" : ""}>Narration box</option><option value=plain ${capCfg.style === "plain" ? "selected" : ""}>Floating text</option></select></label>
<label>Text size <span class=h id=capFsV>${capCfg.fs}</span><input type=range id=capFs min=16 max=60 step=1 value=${capCfg.fs}></label>
<label>Height on screen <span class=h id=capYV>${capCfg.y}</span><input type=range id=capY min=60 max=500 step=5 value=${capCfg.y}></label>
<button class=pri id=capGo style='width:100%' ${capBusy ? "disabled" : ""}>${capBusy ? "Working..." : "Make captions from this sound"}</button>
<p class=h id=capMsg></p>
<p class=h>Each caption is a normal text object (you can edit the words, move it or restyle it). Make it again after you trim or move the clip. The sound is sent to Groq to be transcribed.</p>`;
  };

  document.addEventListener("input", e => {
    const i = e.target; if (!i || !i.id) return;
    if (i.id === "capKey") { capCfg.key = i.value.trim(); capSave(); }
    else if (i.id === "capFs") { capCfg.fs = +i.value; capSave(); const o = document.getElementById("capFsV"); if (o) o.textContent = i.value; }
    else if (i.id === "capY") { capCfg.y = +i.value; capSave(); const o = document.getElementById("capYV"); if (o) o.textContent = i.value; }
  });
  document.addEventListener("change", e => {
    const i = e.target; if (!i || !i.id) return;
    if (i.id === "capLang") { capCfg.lang = i.value; capSave(); }
    else if (i.id === "capStyle") { capCfg.style = i.value; capSave(); }
  });

  /* the part of the clip that plays, as a 16 kHz mono 16-bit WAV (small, so long clips fit the 25 MB limit) */
  async function clipWav(c) {
    const buf = await getBuf(c.aid);
    const a = cOfs(c), b = cEnd(c), sr = 16000, n = Math.max(1, Math.round((b - a) * sr));
    const off = new OfflineAudioContext(1, n, sr), src = off.createBufferSource();
    src.buffer = buf; src.connect(off.destination); src.start(0, a, b - a);
    const r = await off.startRendering(), pcm = r.getChannelData(0);
    const out = new DataView(new ArrayBuffer(44 + pcm.length * 2));
    const w = (o, s) => { for (let i = 0; i < s.length; i++) out.setUint8(o + i, s.charCodeAt(i)); };
    w(0, "RIFF"); out.setUint32(4, 36 + pcm.length * 2, true); w(8, "WAVE"); w(12, "fmt "); out.setUint32(16, 16, true);
    out.setUint16(20, 1, true); out.setUint16(22, 1, true); out.setUint32(24, sr, true); out.setUint32(28, sr * 2, true);
    out.setUint16(32, 2, true); out.setUint16(34, 16, true); w(36, "data"); out.setUint32(40, pcm.length * 2, true);
    for (let i = 0; i < pcm.length; i++) out.setInt16(44 + i * 2, Math.max(-1, Math.min(1, pcm[i])) * 32767, true);
    const bytes = new Uint8Array(out.buffer); let s = "";
    for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return { b64: btoa(s), bytes: bytes.length };
  }

  function wrapText(s, max) {
    const words = String(s).trim().split(/\s+/), lines = []; let cur = "";
    for (const w of words) { if (cur && (cur + " " + w).length > max) { lines.push(cur); cur = w; } else cur = cur ? cur + " " + w : w; }
    if (cur) lines.push(cur);
    return lines.join("\n");
  }

  async function makeCaptions() {
    const msg = m => { const o = document.getElementById("capMsg"); if (o) o.textContent = m; st(m); };
    const c = S.clips.find(x => "c" + x.id == sel);
    if (!c) return msg("Click a sound on the timeline first.");
    if (!(window.desktop && desktop.transcribe)) return msg("Auto captions need the desktop app.");
    const key = groqKey();
    if (!key) return msg("Paste your Groq API key first (free at console.groq.com/keys).");
    if (capBusy) return;
    capBusy = true; const go = document.getElementById("capGo"); if (go) { go.disabled = true; go.textContent = "Working..."; }
    try {
      msg("Preparing the sound...");
      const wav = await clipWav(c);
      if (wav.bytes > 24 * 1024 * 1024) throw new Error("That clip is too long to send at once. Cut it into shorter clips.");
      msg("Listening... (this can take a few seconds)");
      const r = await desktop.transcribe({ key, model: capCfg.model, b64: wav.b64, language: capCfg.lang });
      if (!r || !r.ok) throw new Error((r && r.error) || "No answer from Groq.");
      const segs = (r.segments || []).filter(s => s && String(s.text || "").trim());
      if (!segs.length) throw new Error("No speech was found in this clip.");
      snap();
      const sp = cSp(c), base = +c.start || 0, made = [];
      segs.forEach(sg => {
        const s0 = snapT(Math.max(0, base + (+sg.start) / sp)), s1 = snapT(Math.min(S.dur, base + (+sg.end) / sp));
        if (s0 >= S.dur) return;
        const o = bubble(480, capCfg.y, wrapText(sg.text, capCfg.max));
        o.style = capCfg.style; o.fs = capCfg.fs; o.name = "Caption"; o.cap = 1;
        o.keys = [];
        if (s0 > .01) o.keys.push({ id: uid++, t: 0, v: { op: 0 }, e: "smooth" });
        o.keys.push({ id: uid++, t: s0, v: { op: 1 }, e: "step" });
        if (s1 < S.dur - .01) o.keys.push({ id: uid++, t: Math.max(s1, s0 + 1 / S.fps), v: { op: 0 }, e: "step" });
        S.objs.push(o); made.push(o);
      });
      if (made.length) sel = made[0].id;
      ui(1);
      msg("Made " + made.length + " caption" + (made.length === 1 ? "" : "s") + ". Press play to check them.");
    } catch (err) {
      msg("Captions failed: " + (err && err.message || err));
    } finally {
      capBusy = false; const g = document.getElementById("capGo"); if (g) { g.disabled = false; g.textContent = "Make captions from this sound"; }
    }
  }
  document.addEventListener("click", e => { const b = e.target.closest && e.target.closest("#capGo"); if (b) makeCaptions(); });

  /* =====================================================================================
     3) KEYBOARD SHORTCUT SHEET  (press ? , or Settings > Window > Keyboard shortcuts)
     ===================================================================================== */
  const KEYS = [
    ["Playback", [["Space", "Play / pause"], ["Arrow keys", "Step one frame (timeline) / nudge the selection"], ["Home / End", "Jump to the start / end"]]],
    ["Editing", [["Ctrl / Cmd + Z", "Undo"], ["Ctrl / Cmd + Y", "Redo"], ["Ctrl / Cmd + S", "Save"], ["Delete", "Delete the selected object, key or clip"], ["Ctrl / Cmd + D", "Duplicate (video editor)"]]],
    ["Tools", [["G", "Move tool"], ["R", "Rotate tool"], ["T", "Scale tool (3D)"], ["Shift (while dragging)", "Snap"], ["Alt + drag", "Move a whole merged rig"]]],
    ["Selecting", [["Click", "Select one"], ["Shift + click", "Add to the selection"], ["Shift + drag", "Box select"], ["Ctrl / Cmd + click", "Pick several pictures to merge"], ["Ctrl + G / Ctrl + Shift + G", "Group / ungroup (3D parts)"], ["Alt + click", "Pick one part inside a group"]]],
    ["Video editor", [["S", "Split the clip at the playhead"], ["Space", "Play / pause"], ["Delete", "Delete the clip"]]],
    ["Window", [["F11", "Full screen on / off"], ["?", "Show this list"]]]
  ];
  function openKeys() {
    if (document.getElementById("kbSheet")) return;
    const d = document.createElement("div");
    d.id = "kbSheet";
    d.style.cssText = "position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center";
    d.innerHTML = `<div style="background:var(--p,#2a2e36);color:var(--tx,#e8ecf2);border-radius:14px;padding:18px 22px;max-width:760px;width:92%;max-height:86vh;overflow:auto;box-shadow:0 10px 40px #000a">
<div style="display:flex;justify-content:space-between;align-items:center"><h3 style="margin:0">Keyboard shortcuts</h3><button id=kbX>Close (Esc)</button></div>
${KEYS.map(([h, rows]) => `<h4 style="margin:14px 0 6px">${h}</h4><table style="width:100%;border-collapse:collapse">${rows.map(([k, v]) => `<tr><td style="padding:3px 10px 3px 0;white-space:nowrap"><kbd style="background:#0003;border:1px solid #fff4;border-radius:5px;padding:1px 7px;font-family:inherit">${k}</kbd></td><td style="padding:3px 0;opacity:.9">${v}</td></tr>`).join("")}</table>`).join("")}</div>`;
    d.addEventListener("click", ev => { if (ev.target === d || ev.target.id === "kbX") d.remove(); });
    document.body.appendChild(d);
  }
  window.openKeyboardSheet = openKeys;
  document.addEventListener("keydown", e => {
    if (e.key === "Escape") { const d = document.getElementById("kbSheet"); if (d) { d.remove(); e.preventDefault(); } return; }
    if (e.key !== "?" || e.ctrlKey || e.metaKey || e.altKey) return;
    const tg = e.target, tag = tg && tg.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || (tg && tg.isContentEditable)) return;
    e.preventDefault(); openKeys();
  });
})();
