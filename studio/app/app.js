// Storyloom studio UI (no framework): hash routes  #/  #/projects  #/p/<id>  #/styles  #/library
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const api = async (url, opts = {}) => {
  const r = await fetch(url, { ...opts, headers: { "content-type": "application/json", ...(opts.headers ?? {}) } });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || `HTTP ${r.status}`);
  return j;
};
const toast = (msg, bad = false) => { const t = $("#toast"); t.textContent = msg; t.className = "on" + (bad ? " bad" : ""); clearTimeout(t._t); t._t = setTimeout(() => (t.className = ""), 2800); };
const ICON = {
  check: '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  play: '<svg viewBox="0 0 24 24"><path d="M8 5.5v13l11-6.5z"/></svg>',
  copy: '<svg viewBox="0 0 24 24"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></svg>',
  mic: '<svg viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>',
  wave: '<svg viewBox="0 0 24 24"><path d="M3 12h2M7 8v8M11 5v14M15 9v6M19 7v10M21 12h0"/></svg>',
  film: '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 4v16M17 4v16M3 9h4M3 15h4M17 9h4M17 15h4"/></svg>',
  spark: '<svg viewBox="0 0 24 24"><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z"/></svg>',
  plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
  up: '<svg viewBox="0 0 24 24"><path d="M12 16V4M7 9l5-5 5 5M5 20h14"/></svg>',
};
let STYLES = [], VOICES = [];
const styleOf = (id) => STYLES.find((s) => s.id === id);
const ago = (ms) => { const s = (Date.now() - ms) / 1000; return s < 60 ? "just now" : s < 3600 ? `${Math.round(s / 60)} min ago` : s < 86400 ? `${Math.round(s / 3600)} h ago` : `${Math.round(s / 86400)} d ago`; };
const mb = (b) => `${(b / 1048576).toFixed(1)} MB`;
const STEP_NAMES = ["story", "voice", "build", "draft", "final"];

// hover-to-play on any card video
document.addEventListener("mouseover", (e) => { const v = e.target.closest?.("[data-hover]")?.querySelector("video"); if (v && v.paused) v.play().catch(() => {}); });
document.addEventListener("mouseout", (e) => { const c = e.target.closest?.("[data-hover]"); if (c && !c.contains(e.relatedTarget)) { const v = c.querySelector("video"); if (v && !c.classList.contains("on")) { v.pause(); } } });

// ---------------------------------------------------------------- jobs (sidebar + live logs)
const JOBS = new Map();
const watchJob = (job, onLine) => {
  const es = new EventSource(`/api/jobs/${job.id}/stream`);
  const j = { ...job, log: [], onLine: null }; JOBS.set(job.id, j); renderJobs();
  es.onmessage = (ev) => {
    const d = JSON.parse(ev.data);
    if (d.line) { j.log.push(d.line); j.tail = d.line; }
    if (d.progress != null) j.progress = d.progress;
    if (d.end) { j.status = d.status; j.endedAt = Date.now(); setTimeout(renderJobs, 8100); es.close(); toast(d.status === "done" ? `${labelOf(j)} finished` : `${labelOf(j)} failed — see the log`, d.status !== "done"); if (location.hash.startsWith(`#/p/${j.project}`)) route(); }
    renderJobs(); (j.onLine ?? onLine)?.(j, d);
  };
  es.onerror = () => es.close();
  return j;
};
const labelOf = (j) => ({ voice: "Voice", "render-draft": "Draft render", "render-final": "Final render" })[j.kind] ?? j.kind;
const renderJobs = () => {
  const run = [...JOBS.values()].filter((j) => j.status === "running" || (j.endedAt && Date.now() - j.endedAt < 8000));
  $("#jobs").innerHTML = run.map((j) => `<a class="job" href="#/p/${esc(j.project)}"><b>${j.status === "running" ? '<span class="spin"></span> ' : j.status === "done" ? "✓ " : "✕ "}${esc(labelOf(j))} · ${esc(j.project)}</b>
    <div class="bar"><i style="width:${j.status !== "running" ? 100 : Math.round((j.progress ?? 0.04) * 100)}%"></i></div><div class="tail">${esc(j.tail ?? "")}</div></a>`).join("");
};
const resumeJobs = async () => { for (const j of await api("/api/jobs")) if (j.status === "running" && !JOBS.has(j.id)) watchJob(j); };

// ---------------------------------------------------------------- pages
const styleCard = (s, on, extra = "") => `
  <div class="style ${on ? "on" : ""}" data-style="${esc(s.id)}" data-hover ${extra}>
    <img src="${esc(s.poster)}" alt="" /><video src="${esc(s.preview)}" muted loop playsinline preload="none" ${on ? "autoplay" : ""}></video>
    <div class="check">${ICON.check}</div>
    <div class="meta"><b>${esc(s.name)}</b><span>${esc(s.tagline)}</span></div>
  </div>`;

const draft = JSON.parse(localStorage.getItem("loom-draft") || "null") ?? { title: "", script: "", style: "toon", mode: "script", voice: "", speed: 1.1, length: 60, idea: "" };
const saveDraft = () => localStorage.setItem("loom-draft", JSON.stringify(draft));

const pageCreate = () => {
  const st = styleOf(draft.style) ?? STYLES[0]; draft.style = st.id;
  if (!draft.voice) draft.voice = st.defaults.voice;
  const words = draft.script.trim() ? draft.script.trim().split(/\s+/).length : 0;
  return `
  <div class="eyebrow">New short</div>
  <h1>What story are we <em>telling</em> today?</h1>
  <p class="lede">Write the script or bring your own voiceover, pick a style, and Storyloom times the voice, builds the scenes with Claude Code and renders a 9:16 short on this PC.</p>
  <div class="create">
    <div>
      <div class="card compose">
        <input class="title" type="text" id="title" placeholder="Untitled short" value="${esc(draft.title)}" />
        <div class="row" style="margin-top:14px">
          <div class="tabs" id="mode"><button data-m="script" class="${draft.mode === "script" ? "on" : ""}">${ICON.spark} Write a script</button><button data-m="voiceover" class="${draft.mode === "voiceover" ? "on" : ""}">${ICON.mic} My voiceover</button></div>
          <span class="spacer"></span><span class="hint">${words} words · ~${Math.round(words / 2.6)} s spoken</span>
        </div>
        ${draft.mode === "script"
          ? `<textarea id="script" placeholder="Paste or write the narration. Leave a blank line between beats.\n\nIn 1932, Australia declared war on emus…">${esc(draft.script)}</textarea>`
          : `<div style="margin-top:16px"><label class="drop" id="drop">${ICON.up}<div style="margin-top:8px"><b>Drop your voiceover here</b> or click to choose</div><div class="hint">wav · mp3 · m4a · ogg · flac — it is levelled, timed word by word and used as the narration</div><input type="file" id="vo" accept="audio/*,.m4a" hidden /></label>
             <div id="voName" class="hint" style="margin-top:10px">${draft.voName ? "Selected: " + esc(draft.voName) : ""}</div>
             <textarea id="script" style="min-height:110px" placeholder="Optional: paste the words you say, so the captions are spelled right.">${esc(draft.script)}</textarea></div>`}
      </div>
      <div class="section">
        <div class="row"><h2 style="margin:0">Style</h2><span class="spacer"></span><a class="btn ghost" href="#/styles">Browse styles</a></div>
        <div class="styles" id="stylePick" style="margin-top:14px">${STYLES.map((s) => styleCard(s, s.id === st.id)).join("")}
          <a class="style add" href="#/styles?add=1"><div><div class="plus">${ICON.plus}</div><b style="color:var(--text)">Add a style</b><div class="hint">from a reference video</div></div></a></div>
      </div>
    </div>
    <div class="summary">
      <div class="card" style="display:flex;flex-direction:column;gap:14px">
        <div class="opts">
          <label class="field" style="grid-column:1/-1"><span>Narrator</span>
            <select id="voice" ${draft.mode === "voiceover" ? "disabled" : ""}>${VOICES.map((v) => `<option value="${v.id}" ${v.id === draft.voice ? "selected" : ""}>${esc(v.label)}</option>`).join("")}</select></label>
          <label class="field"><span>Speed · <b id="spv">${draft.speed.toFixed(2)}×</b></span><input type="range" id="speed" min="0.8" max="1.3" step="0.05" value="${draft.speed}" ${draft.mode === "voiceover" ? "disabled" : ""}/></label>
          <label class="field" style="grid-column:1/-1"><span>Pacing</span>
            <label class="toggle"><input type="checkbox" id="tighten" ${draft.tighten !== false ? "checked" : ""}/><i></i><b>Cut long pauses</b><em>max ${(draft.maxPause ?? 0.18).toFixed(2)} s</em></label></label>
          <label class="field"><span>Length</span><select id="length">${[30, 45, 60, 75, 90].map((n) => `<option ${n === draft.length ? "selected" : ""}>${n}</option>`).join("")}</select></label>
          ${st.looks?.length > 1 ? `<label class="field" style="grid-column:1/-1"><span>Look</span><div class="tabs" id="look">${st.looks.map((l, i) => `<button data-l="${l}" class="${(draft.look ?? st.looks[0]) === l ? "on" : ""}">${esc(l)}</button>`).join("")}</div></label>` : ""}
        </div>
        <button class="btn primary big" id="go">${ICON.spark} Create project</button>
        <div class="hint">Creates <code>shorts/&lt;name&gt;/</code>, then opens the pipeline.</div>
      </div>
      <div class="preview"><video src="${esc(st.preview)}" poster="${esc(st.poster)}" muted loop autoplay playsinline></video><span class="chip accent tag">${esc(st.name)}</span></div>
    </div>
  </div>`;
};
let pendingVoiceover = null;
const bindCreate = () => {
  const sync = () => { draft.title = $("#title").value; draft.script = $("#script")?.value ?? draft.script; saveDraft(); };
  $("#title").oninput = sync; $("#script").oninput = () => { sync(); };
  $$("#mode button").forEach((b) => (b.onclick = () => { sync(); draft.mode = b.dataset.m; saveDraft(); route(); }));
  $$("#stylePick .style[data-style]").forEach((c) => (c.onclick = () => { sync(); draft.style = c.dataset.style; const s = styleOf(draft.style); draft.voice = s.defaults.voice; draft.speed = s.defaults.speed; draft.look = s.looks?.[0]; saveDraft(); route(); }));
  $("#voice").onchange = (e) => { draft.voice = e.target.value; saveDraft(); };
  $("#speed").oninput = (e) => { draft.speed = +e.target.value; $("#spv").textContent = draft.speed.toFixed(2) + "×"; saveDraft(); };
  $("#length").onchange = (e) => { draft.length = +e.target.value; saveDraft(); };
  $("#tighten").onchange = (e) => { draft.tighten = e.target.checked; saveDraft(); };
  $$("#look button").forEach((b) => (b.onclick = () => { draft.look = b.dataset.l; saveDraft(); $$("#look button").forEach((x) => x.classList.toggle("on", x === b)); }));
  const drop = $("#drop");
  if (drop) {
    const pick = (f) => { if (!f) return; pendingVoiceover = f; draft.voName = f.name; saveDraft(); $("#voName").textContent = `Selected: ${f.name} (${mb(f.size)})`; };
    $("#vo").onchange = (e) => pick(e.target.files[0]);
    drop.ondragover = (e) => { e.preventDefault(); drop.classList.add("over"); };
    drop.ondragleave = () => drop.classList.remove("over");
    drop.ondrop = (e) => { e.preventDefault(); drop.classList.remove("over"); pick(e.dataTransfer.files[0]); };
  }
  $("#go").onclick = async () => {
    sync();
    if (!draft.title.trim()) return toast("Give the short a title first", true);
    if (draft.mode === "script" && !draft.script.trim()) return toast("Write or paste a script first", true);
    if (draft.mode === "voiceover" && !pendingVoiceover) return toast("Choose your voiceover file", true);
    const btn = $("#go"); btn.disabled = true; btn.innerHTML = '<span class="spin"></span> Creating…';
    try {
      const p = await api("/api/projects", { method: "POST", body: JSON.stringify({ title: draft.title, script: draft.script, style: draft.style, voice: draft.voice, speed: draft.speed, length: draft.length, look: draft.look, tighten: draft.tighten !== false, maxPause: draft.maxPause ?? 0.18 }) });
      if (draft.mode === "voiceover") await fetch(`/api/projects/${p.id}/voiceover`, { method: "POST", headers: { "x-filename": pendingVoiceover.name }, body: pendingVoiceover });
      Object.assign(draft, { title: "", script: "", voName: "" }); pendingVoiceover = null; saveDraft();
      location.hash = `#/p/${p.id}`; toast("Project created");
    } catch (e) { toast(e.message, true); btn.disabled = false; btn.innerHTML = `${ICON.spark} Create project`; }
  };
};

const thumbOf = (p) => { const r = p.renders[0]; const s = styleOf(p.style); return r ? `<img src="${esc(r.thumb)}" alt="" style="width:100%;height:100%;object-fit:cover" />` : `<video src="${esc(s?.preview ?? "")}" poster="${esc(s?.poster ?? "")}" muted preload="none" playsinline loop></video>`; };
const pageProjects = (list) => `
  <div class="row"><div><div class="eyebrow">Projects</div><h1>Your shorts</h1></div><span class="spacer"></span><a class="btn primary" href="#/">${ICON.plus} New short</a></div>
  ${list.length ? `<div class="grid section" style="margin-top:20px">${list.map((p) => `
    <a class="proj" href="#/p/${esc(p.id)}" data-hover><div class="thumb">${thumbOf(p)}<span class="chip">${esc(styleOf(p.style)?.name ?? p.style)}</span></div>
      <div class="body"><h3>${esc(p.title)}</h3><div class="dim" style="font-size:12.5px">${p.renders[0] ? "rendered " + ago(p.renders[0].mtime) : "not rendered yet"}${p.seconds ? ` · ${Math.round(p.seconds)} s` : ""}</div>
      <div class="dots">${STEP_NAMES.map((k) => `<i class="${p.steps[k] ? "on" : ""}"></i>`).join("")}</div></div></a>`).join("")}</div>`
    : `<div class="card empty">No projects yet. <a href="#/" style="color:var(--accent)">Create your first short →</a></div>`}`;

const pageProject = (p) => {
  const s = styleOf(p.style), r = p.renders, cur = r[0];
  const active = STEP_NAMES.find((k) => !p.steps[k]);
  const step = (k, n, title, state, content) => `<div class="card step ${p.steps[k] ? "done" : active === k ? "active" : ""}"><div class="num">${p.steps[k] ? ICON.check : n}</div>
    <div><div class="head"><h3>${title}</h3><span class="state">${state}</span></div><div class="content">${content}</div></div></div>`;
  const wps = p.seconds ? (p.words / p.seconds).toFixed(2) : null;
  return `
  <div class="row"><div><div class="eyebrow">${esc(s?.name ?? p.style)}</div><h1>${esc(p.title)}</h1></div><span class="spacer"></span><a class="btn ghost" href="#/projects">All projects</a></div>
  <div class="proj-page section" style="margin-top:18px">
    <div class="player">
      <div class="phone">${cur ? `<video id="pv" src="${esc(cur.url)}" poster="${esc(cur.thumb)}" controls playsinline preload="metadata"></video>` : `<video src="${esc(s?.preview ?? "")}" poster="${esc(s?.poster ?? "")}" muted loop autoplay playsinline></video><span class="chip tag">Style sample</span>`}</div>
      ${r.length > 1 ? `<div class="tabs" id="rtabs">${r.map((x, i) => `<button data-u="${esc(x.url)}" data-t="${esc(x.thumb)}" class="${i === 0 ? "on" : ""}">${esc(x.file.replace(".mp4", ""))}</button>`).join("")}</div>` : ""}
      ${cur ? `<div class="hint" style="margin-top:10px">${esc(cur.file)} · ${mb(cur.size)} · ${ago(cur.mtime)} · <a href="${esc(cur.url)}" download style="color:var(--accent)">download</a></div>` : ""}
    </div>
    <div>
      <div class="steps">
        ${step("story", 1, "Story", p.voiceover ? "own voiceover" : p.steps.story ? `${p.script.trim().split(/\s+/).length} words` : "empty", `
          <textarea id="script" placeholder="The narration, one beat per paragraph.">${esc(p.script)}</textarea>
          <div class="row"><button class="btn" id="saveScript">Save script</button>${p.voiceover ? `<span class="chip">${ICON.mic} ${esc(p.voiceover)}</span>` : ""}
          <label class="btn ghost">${ICON.up} ${p.voiceover ? "Replace voiceover" : "Use my own voiceover"}<input type="file" id="vo" accept="audio/*,.m4a" hidden /></label></div>`)}
        ${step("voice", 2, "Voice & timing", p.steps.voice ? "ready" : "", `
          <div class="pace"><label class="toggle"><input type="checkbox" id="tighten" ${p.tighten ? "checked" : ""}/><i></i><b>Cut long pauses</b></label>
            <label class="row" style="gap:10px;${p.tighten ? "" : "opacity:.4"}"><span class="muted" style="font-size:13px">Max pause</span><input type="range" id="maxPause" min="0.08" max="0.4" step="0.02" value="${p.maxPause}" ${p.tighten ? "" : "disabled"}/><b id="mpv">${(+p.maxPause).toFixed(2)} s</b></label></div>
          ${p.pauses ? `<div class="pauseRep">${ICON.wave}<span><b>${p.pauses.before.toFixed(1)} s → ${p.pauses.after.toFixed(1)} s</b> · ${p.pauses.pauses_cut} pauses shortened, ${p.pauses.removed.toFixed(1)} s of silence removed</span></div>` : ""}
          ${p.voiceUrl ? (p.rawUrl ? `<div class="ab"><div><span class="chip">Original</span><audio src="${esc(p.rawUrl)}" controls></audio></div><div><span class="chip accent">Tightened</span><audio src="${esc(p.voiceUrl)}" controls></audio></div></div>` : `<audio src="${esc(p.voiceUrl)}" controls></audio>`)
            + `<div class="stat"><div><b>${p.words}</b><span>words</span></div><div><b>${p.seconds?.toFixed(1)} s</b><span>length</span></div><div><b>${wps}</b><span>words / s</span></div></div>`
            : `<div class="muted">${p.voiceover ? "Levels your recording and times every word for the captions." : "Kokoro reads the script on this PC, then every word is timed for the captions."}${p.tighten ? " Long pauses are cut first, for fast pacing." : ""}</div>`}
          <div class="row">${p.voiceover ? "" : `<select id="voice">${VOICES.map((v) => `<option value="${v.id}" ${v.id === p.voice ? "selected" : ""}>${esc(v.label)}</option>`).join("")}</select>
            <label class="field" style="flex-direction:row;align-items:center;gap:10px"><span>Speed ${p.speed}×</span><input type="range" id="speed" min="0.8" max="1.3" step="0.05" value="${p.speed}" /></label>`}
            <button class="btn ${active === "voice" ? "primary" : ""}" id="runVoice">${ICON.wave} ${p.voiceover ? (p.steps.voice ? "Re-process voiceover" : "Tighten & time my voiceover") : p.steps.voice ? "Re-record narration" : "Generate narration"}</button></div>`)}
        ${step("build", 3, "Scenes & camera — Claude Code", p.steps.build ? `${esc(p.composition)} built` : "needs Claude", `
          <div class="muted">Claude plans the shots, builds the world and cast in this style, adds the score and SFX, and checks every frame. Paste this into Claude Code in this folder:</div>
          <div class="brief" id="brief">${esc(p.brief)}</div>
          <div class="row"><button class="btn ${active === "build" ? "primary" : ""}" id="copyBrief">${ICON.copy} Copy for Claude Code</button><span class="hint">This step turns green once composition <code>${esc(p.composition)}</code> exists.</span></div>`)}
        ${step("draft", 4, "Draft render", r.find((x) => x.file.startsWith("draft")) ? "ready" : "", `
          <div class="muted">540×960, fast: to check the whole cut.</div><div class="bar" id="bar-render-draft"><i></i></div>
          <div class="row"><button class="btn ${active === "draft" ? "primary" : ""}" id="runDraft" ${p.steps.build ? "" : "disabled"}>${ICON.play} Render draft</button></div>`)}
        ${step("final", 5, "Final 2K render", p.steps.final ? "ready" : "", `
          <div class="muted">1440×2560 for upload, about 10 minutes per minute of video.</div><div class="bar" id="bar-render-final"><i></i></div>
          <div class="row"><button class="btn ${active === "final" ? "primary" : ""}" id="runFinal" ${p.steps.build ? "" : "disabled"}>${ICON.film} Render final</button></div>`)}
      </div>
      <div class="console"><header>${ICON.film} Console <span class="spacer"></span><span id="jobState" class="dim"></span></header><pre id="log">Logs from voice and render jobs appear here.</pre></div>
    </div>
  </div>`;
};
const bindProject = (p) => {
  const log = $("#log");
  const attach = (job, resume = false) => {
    if (!resume) log.textContent = "";
    $("#jobState").innerHTML = '<span class="spin"></span> running';
    $$("#runVoice, #runDraft, #runFinal").forEach((b) => (b.disabled = true));
    const onLine = (j, d) => {
      if (d.line) { log.textContent += d.line + "\n"; log.scrollTop = log.scrollHeight; }
      const bar = $(`#bar-${j.kind} i`); if (bar && j.progress != null) bar.style.width = `${Math.round(j.progress * 100)}%`;
      if (d.end) $("#jobState").textContent = d.status;
    };
    if (resume) job.onLine = onLine; else watchJob(job, onLine);
  };
  const mine = [...JOBS.values()].filter((j) => j.project === p.id).pop();
  const running = mine?.status === "running";
  if (mine) { log.textContent = mine.log.join("\n"); log.scrollTop = log.scrollHeight; $("#jobState").textContent = running ? "" : mine.status; }
  if (running) attach(mine, true);
  $$("#rtabs button").forEach((b) => (b.onclick = () => { $("#pv").poster = b.dataset.t; $("#pv").src = b.dataset.u; $$("#rtabs button").forEach((x) => x.classList.toggle("on", x === b)); }));
  $("#saveScript").onclick = async () => { await fetch(`/api/projects/${p.id}/script`, { method: "PUT", body: $("#script").value }); toast("Script saved"); route(); };
  $("#vo").onchange = async (e) => { const f = e.target.files[0]; if (!f) return; toast("Uploading…"); const r = await fetch(`/api/projects/${p.id}/voiceover`, { method: "POST", headers: { "x-filename": f.name }, body: f }); if (!r.ok) return toast((await r.json()).error, true); toast("Voiceover added"); route(); };
  const settings = (o) => api(`/api/projects/${p.id}/settings`, { method: "PUT", body: JSON.stringify(o) });
  $("#voice")?.addEventListener("change", (e) => settings({ voice: e.target.value }));
  $("#tighten").onchange = async (e) => { await settings({ tighten: e.target.checked }); route(); };
  $("#maxPause").oninput = (e) => ($("#mpv").textContent = (+e.target.value).toFixed(2) + " s");
  $("#maxPause").onchange = (e) => settings({ maxPause: +e.target.value });
  $("#speed")?.addEventListener("change", async (e) => { await settings({ speed: +e.target.value }); route(); });
  const run = async (url, b) => { try { if ($("#script").value !== p.script) await fetch(`/api/projects/${p.id}/script`, { method: "PUT", body: $("#script").value }); attach(await api(url, { method: "POST", body: JSON.stringify(b ?? {}) })); } catch (e) { toast(e.message, true); } };
  $("#runVoice").onclick = () => run(`/api/projects/${p.id}/voice`);
  $("#runDraft").onclick = () => run(`/api/projects/${p.id}/render`, { final: false });
  $("#runFinal").onclick = () => run(`/api/projects/${p.id}/render`, { final: true });
  $("#copyBrief").onclick = async () => { await navigator.clipboard.writeText(p.brief).catch(() => {}); toast("Copied — paste it into Claude Code"); };
};

const ADD_STYLE_PROMPT = `Add a new style to Storyloom from this reference video: <path to the video>
1. Analyse the reference (framing, characters, lighting, camera grammar, captions, sound) and tell me what our engines can match.
2. Build the renderer pieces it needs (reuse src/lib/painted or the three.js toon engine where it fits) and an original proof scene.
3. Register it in studio/styles.json (id, name, tagline, description, engine, accent, looks, defaults, brief) with a poster + preview clip in studio/assets/<id>/.`;
const pageStyles = (add) => `
  <div class="eyebrow">Styles</div><h1>Every look, one <em>loom</em></h1>
  <p class="lede">Each style is its own renderer with its own camera grammar, characters, captions and sound. Pick one when you start a short, or teach Storyloom a new one from a reference video.</p>
  <div class="steps">${STYLES.map((s) => `
    <div class="card styleRow">
      ${styleCard(s, false, "")}
      <div><div class="row"><h2 style="margin:0;font-size:26px">${esc(s.name)}</h2><span class="spacer"></span><a class="btn primary" href="#/" data-use="${esc(s.id)}">${ICON.spark} Use this style</a></div>
        <p class="muted" style="font-size:15.5px;max-width:640px">${esc(s.description)}</p>
        <dl class="kv"><dt>Engine</dt><dd>${esc(s.engine)}</dd><dt>Looks</dt><dd>${s.looks.map((l) => `<span class="chip">${esc(l)}</span>`).join(" ")}</dd>
          <dt>Narrator</dt><dd>${esc(VOICES.find((v) => v.id === s.defaults.voice)?.label ?? s.defaults.voice)} · ${s.defaults.speed}×</dd>
          <dt>Example</dt><dd><a href="#/p/${esc(s.example)}" style="color:var(--accent)">${esc(s.example)} →</a></dd></dl>
        <div class="row">${s.tags.map((t) => `<span class="chip">${esc(t)}</span>`).join("")}</div></div>
    </div>`).join("")}
    <div class="card" style="display:flex;gap:20px;align-items:center;padding:22px">
      <div class="style add" style="width:120px;aspect-ratio:9/12;flex:none;cursor:default"><div class="plus">${ICON.plus}</div></div>
      <div style="flex:1"><h2 style="margin-bottom:6px">Add a style</h2><div class="muted">Give Claude Code a reference video. It analyses the look, builds what the engines need, makes an original proof, and registers the style here.</div></div>
      <button class="btn primary" id="addStyle">${ICON.plus} How to add one</button>
    </div>
  </div>
  ${add ? `<div class="modal" id="modal"><div class="card"><h2>Add a style to Storyloom</h2>
    <ol><li><b>Save the reference video</b> anywhere on this PC (9:16 or 16:9).</li><li><b>Paste this into Claude Code</b> in the AnimatedShorts folder, with the video's path filled in:</li></ol>
    <div class="brief">${esc(ADD_STYLE_PROMPT)}</div>
    <div class="row" style="margin-top:16px"><button class="btn primary" id="copyAdd">${ICON.copy} Copy prompt</button><span class="spacer"></span><button class="btn ghost" id="closeModal">Close</button></div>
    <p class="hint">A style is an entry in <code>studio/styles.json</code> plus a poster and preview clip in <code>studio/assets/&lt;id&gt;/</code>. It shows up here and on Create automatically.</p></div></div>` : ""}`;
const bindStyles = () => {
  $$("[data-use]").forEach((a) => (a.onclick = () => { const s = styleOf(a.dataset.use); Object.assign(draft, { style: s.id, voice: s.defaults.voice, speed: s.defaults.speed, look: s.looks[0] }); saveDraft(); }));
  $$(".styleRow video").forEach((v) => v.play().catch(() => {}));
  $("#addStyle").onclick = () => (location.hash = "#/styles?add=1");
  $("#closeModal")?.addEventListener("click", () => (location.hash = "#/styles"));
  $("#modal")?.addEventListener("click", (e) => { if (e.target.id === "modal") location.hash = "#/styles"; });
  $("#copyAdd")?.addEventListener("click", async () => { await navigator.clipboard.writeText(ADD_STYLE_PROMPT).catch(() => {}); toast("Copied"); });
};

const pageLibrary = (list) => {
  const all = list.flatMap((p) => p.renders.map((r) => ({ ...r, p }))).sort((a, b) => b.mtime - a.mtime);
  return `<div class="eyebrow">Library</div><h1>Renders</h1><p class="lede">Every video rendered on this PC, newest first.</p>
  ${all.length ? `<div class="grid">${all.map((r) => `<div class="proj" data-hover><div class="thumb"><img src="${esc(r.thumb)}" alt="" style="width:100%;height:100%;object-fit:cover" /><span class="chip">${esc(r.file.replace(".mp4", ""))}</span></div>
    <div class="body"><h3><a href="#/p/${esc(r.p.id)}">${esc(r.p.title)}</a></h3><div class="dim" style="font-size:12.5px">${mb(r.size)} · ${ago(r.mtime)} · <a href="${esc(r.url)}" download style="color:var(--accent)">download</a></div></div></div>`).join("")}</div>`
    : `<div class="card empty">Nothing rendered yet.</div>`}`;
};

// ---------------------------------------------------------------- router
const route = async () => {
  const h = location.hash || "#/", [pathPart, query = ""] = h.slice(1).split("?"), seg = pathPart.split("/").filter(Boolean), view = $("#view");
  const nav = seg[0] === "p" ? "projects" : seg[0] ?? "create";
  $$("nav a").forEach((a) => a.classList.toggle("on", a.dataset.nav === nav));
  try {
    if (!seg.length) { view.innerHTML = pageCreate(); bindCreate(); }
    else if (seg[0] === "projects") view.innerHTML = pageProjects(await api("/api/projects"));
    else if (seg[0] === "library") view.innerHTML = pageLibrary(await api("/api/projects"));
    else if (seg[0] === "styles") { view.innerHTML = pageStyles(query.includes("add=1")); bindStyles(); }
    else if (seg[0] === "p" && seg[1]) { const p = await api(`/api/projects/${encodeURIComponent(seg[1])}`); view.innerHTML = pageProject(p); bindProject(p); }
    else view.innerHTML = `<div class="card empty">Page not found. <a href="#/">Go home</a></div>`;
  } catch (e) { view.innerHTML = `<div class="card empty">${esc(e.message)}</div>`; }
};
window.addEventListener("hashchange", () => { window.scrollTo(0, 0); route(); });
const boot = async () => { const s = await api("/api/styles"); STYLES = s.styles; VOICES = s.voices; await resumeJobs(); route(); };
boot();
