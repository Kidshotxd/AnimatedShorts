// Storyloom: the local studio for this project. Plain Node (no dependencies): serves the UI in studio/app, the style
// registry (studio/styles.json), projects (shorts/<id>/project.json + script.txt), and runs the pipeline as jobs
// (voice.py for narration / your own voiceover, scripts/render.mjs for draft/final renders) with live logs over SSE.
// usage: npm run loom   ->  http://localhost:4747
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const APP = path.join(ROOT, "studio", "app");
const PORT = Number(process.env.PORT ?? 4747);
const PY = path.join(ROOT, ".venv", "Scripts", "python.exe");
const MEDIA_ROOTS = { out: path.join(ROOT, "out"), public: path.join(ROOT, "public"), assets: path.join(ROOT, "studio", "assets") };
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml",
  ".png": "image/png", ".jpg": "image/jpeg", ".mp4": "video/mp4", ".wav": "audio/wav", ".mp3": "audio/mpeg", ".woff2": "font/woff2" };
const VOICES = [
  { id: "am_michael", label: "Michael — warm US male" }, { id: "am_adam", label: "Adam — deep US male" }, { id: "af_heart", label: "Heart — bright US female" },
  { id: "af_bella", label: "Bella — soft US female" }, { id: "bm_george", label: "George — calm UK male" }, { id: "bf_emma", label: "Emma — clear UK female" },
];

// ---------------------------------------------------------------- helpers
const readJSON = (p, d = null) => { try { return JSON.parse(fs.readFileSync(p, "utf8")); } catch { return d; } };
const send = (res, code, body, type = "application/json") => {
  res.writeHead(code, { "content-type": type, "cache-control": "no-store" });
  res.end(typeof body === "string" || Buffer.isBuffer(body) ? body : JSON.stringify(body));
};
const body = (req, limit = 300 * 1024 * 1024) => new Promise((ok, bad) => {
  const chunks = []; let n = 0;
  req.on("data", (c) => { n += c.length; if (n > limit) { bad(new Error("too large")); req.destroy(); } else chunks.push(c); });
  req.on("end", () => ok(Buffer.concat(chunks))); req.on("error", bad);
});
const slug = (s) => String(s).toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);
const validId = (id) => /^[a-z0-9][a-z0-9-]{0,39}$/.test(id);
const pascal = (id) => id.split("-").map((w) => w[0].toUpperCase() + w.slice(1)).join("") + "Short";
const styles = () => readJSON(path.join(ROOT, "studio", "styles.json"), { styles: [] }).styles;
const registered = () => { const t = fs.readFileSync(path.join(ROOT, "src", "Root.tsx"), "utf8"); return new Set([...t.matchAll(/Composition id="([^"]+)"/g)].map((m) => m[1])); };

const rank = (f) => (f.startsWith("final") ? 0 : f.startsWith("draft") ? 1 : 2); // finals first, then drafts, then anything else
const projectInfo = (id, reg = registered()) => {
  const dir = path.join(ROOT, "shorts", id), p = readJSON(path.join(dir, "project.json"));
  if (!p) return null;
  const pub = path.join(ROOT, "public", "shorts", id), words = readJSON(path.join(pub, "words.json"), null);
  const script = fs.existsSync(path.join(dir, "script.txt")) ? fs.readFileSync(path.join(dir, "script.txt"), "utf8") : "";
  const outDir = path.join(ROOT, "out", p.composition);
  const renders = fs.existsSync(outDir) ? fs.readdirSync(outDir).filter((f) => f.endsWith(".mp4")).map((f) => {
    const st = fs.statSync(path.join(outDir, f)); return { file: f, url: `/media/out/${p.composition}/${f}`, thumb: `/thumb/${p.composition}/${f}?v=${Math.round(st.mtimeMs)}`, size: st.size, mtime: st.mtimeMs };
  }).sort((a, b) => rank(a.file) - rank(b.file) || b.mtime - a.mtime) : [];
  const voiceover = fs.readdirSync(dir).find((f) => f.startsWith("voiceover.")) ?? null;
  const hasVoice = fs.existsSync(path.join(pub, "voice.wav")) || (p.composition === "PaintedTest" && fs.existsSync(path.join(ROOT, "public", "painted", "mix.wav")));
  const steps = {
    story: script.trim().length > 0 || !!voiceover,
    voice: hasVoice,
    build: reg.has(p.composition),
    draft: renders.some((r) => r.file.startsWith("draft")) || renders.some((r) => r.file.startsWith("final")),
    final: renders.some((r) => r.file.startsWith("final")),
  };
  const pauses = readJSON(path.join(pub, "pauses.json"), null);
  const rawUrl = fs.existsSync(path.join(pub, "voice_raw.wav")) ? `/media/public/shorts/${id}/voice_raw.wav` : null;
  return { tighten: true, maxPause: 0.18, ...p, pauses, rawUrl, script, voiceover, words: words ? words.length : 0, seconds: words?.length ? words[words.length - 1].end : null, renders, steps,
    voiceUrl: fs.existsSync(path.join(pub, "voice.wav")) ? `/media/public/shorts/${id}/voice.wav` : null };
};
const projects = () => {
  const reg = registered(), dir = path.join(ROOT, "shorts");
  return fs.readdirSync(dir).filter((d) => !d.startsWith("_") && fs.existsSync(path.join(dir, d, "project.json"))).map((d) => projectInfo(d, reg)).filter(Boolean)
    .sort((a, b) => (b.renders[0]?.mtime ?? Date.parse(b.created)) - (a.renders[0]?.mtime ?? Date.parse(a.created)));
};
const brief = (p) => {
  const st = styles().find((s) => s.id === p.style);
  if (!st) return "";
  const voiceNote = p.voiceover ? ` and the voiceover is already timed in public/shorts/${p.id}/ (voice.wav + words.json)` : p.voiceUrl ? ` and the narration is ready in public/shorts/${p.id}/ (voice.wav + words.json)` : "";
  return st.brief.replaceAll("{id}", p.id).replaceAll("{title}", p.title).replaceAll("{composition}", p.composition).replaceAll("{voiceNote}", voiceNote);
};

// ---------------------------------------------------------------- jobs (one GPU render at a time)
const jobs = new Map(); let jobSeq = 0;
const runJob = (kind, project, cmd, args) => {
  const id = String(++jobSeq), job = { id, kind, project, status: "running", log: [], progress: null, started: Date.now(), listeners: new Set() };
  jobs.set(id, job);
  const push = (line) => {
    if (!line.trim()) return;
    job.log.push(line); if (job.log.length > 2000) job.log.shift();
    const m = line.match(/(\d+)\s*\/\s*(\d+)/); if (m && +m[2] > 0 && kind.startsWith("render")) job.progress = Math.min(1, +m[1] / +m[2]);
    for (const l of job.listeners) l({ line, progress: job.progress });
  };
  push(`$ ${path.basename(cmd)} ${args.join(" ")}`);
  const ch = spawn(cmd, args, { cwd: ROOT, env: { ...process.env, PYTHONIOENCODING: "utf-8", FORCE_COLOR: "0" }, shell: false });
  let buf = "";
  const onData = (d) => { buf += d.toString().replace(/\r(?!\n)/g, "\n"); const parts = buf.split(/\r?\n/); buf = parts.pop(); parts.forEach(push); };
  ch.stdout.on("data", onData); ch.stderr.on("data", onData);
  ch.on("error", (e) => push(`error: ${e.message}`));
  ch.on("close", (code) => { if (buf) push(buf); job.status = code === 0 ? "done" : "failed"; job.code = code; job.ended = Date.now(); for (const l of job.listeners) l({ end: true, status: job.status }); });
  return job;
};
const busyRender = () => [...jobs.values()].some((j) => j.status === "running" && j.kind.startsWith("render"));
const jobView = (j) => ({ id: j.id, kind: j.kind, project: j.project, status: j.status, progress: j.progress, started: j.started, ended: j.ended, tail: j.log.slice(-1)[0] ?? "" });

// ---------------------------------------------------------------- media (with range requests for video seeking)
const serveFile = (req, res, file) => {
  if (!fs.existsSync(file) || !fs.statSync(file).isFile()) return send(res, 404, { error: "not found" });
  const size = fs.statSync(file).size, type = TYPES[path.extname(file).toLowerCase()] ?? "application/octet-stream";
  const range = req.headers.range?.match(/bytes=(\d*)-(\d*)/);
  if (range) {
    const start = range[1] ? +range[1] : 0, end = range[2] ? Math.min(+range[2], size - 1) : size - 1;
    res.writeHead(206, { "content-type": type, "content-range": `bytes ${start}-${end}/${size}`, "accept-ranges": "bytes", "content-length": end - start + 1 });
    return fs.createReadStream(file, { start, end }).pipe(res);
  }
  res.writeHead(200, { "content-type": type, "content-length": size, "accept-ranges": "bytes" });
  fs.createReadStream(file).pipe(res);
};
const safeJoin = (base, rel) => { const p = path.resolve(base, "." + path.sep + rel); return p.startsWith(base + path.sep) || p === base ? p : null; };

// ---------------------------------------------------------------- routes
const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, "http://x"), parts = url.pathname.split("/").filter(Boolean).map(decodeURIComponent);
    if (parts[0] === "api") {
      const [, a, id, b] = parts;
      if (a === "styles") return send(res, 200, { styles: styles(), voices: VOICES });
      if (a === "projects" && !id && req.method === "GET") return send(res, 200, projects());
      if (a === "projects" && !id && req.method === "POST") {
        const q = JSON.parse((await body(req)).toString() || "{}");
        const pid = slug(q.id || q.title || ""); if (!validId(pid)) return send(res, 400, { error: "Give the project a name (letters or numbers)." });
        const dir = path.join(ROOT, "shorts", pid); if (fs.existsSync(dir)) return send(res, 409, { error: `A project called "${pid}" already exists.` });
        if (!styles().some((s) => s.id === q.style)) return send(res, 400, { error: "Unknown style." });
        fs.mkdirSync(dir, { recursive: true });
        const p = { id: pid, title: q.title || pid, style: q.style, voice: q.voice || "am_michael", speed: Number(q.speed) || 1.0, look: q.look, length: Number(q.length) || 60,
          idea: q.idea || "", tighten: q.tighten !== false, maxPause: Number(q.maxPause) || 0.18, composition: pascal(pid), created: new Date().toISOString() };
        fs.writeFileSync(path.join(dir, "project.json"), JSON.stringify(p, null, 2));
        fs.writeFileSync(path.join(dir, "script.txt"), (q.script || "").replace(/\r\n/g, "\n"));
        return send(res, 200, projectInfo(pid));
      }
      if (a === "projects" && id) {
        if (!validId(id) || !fs.existsSync(path.join(ROOT, "shorts", id, "project.json"))) return send(res, 404, { error: "no such project" });
        const dir = path.join(ROOT, "shorts", id);
        if (!b && req.method === "GET") { const p = projectInfo(id); return send(res, 200, { ...p, brief: brief(p) }); }
        if (b === "script" && req.method === "PUT") { fs.writeFileSync(path.join(dir, "script.txt"), (await body(req)).toString().replace(/\r\n/g, "\n")); return send(res, 200, { ok: true }); }
        if (b === "settings" && req.method === "PUT") {
          const q = JSON.parse((await body(req)).toString()), p = readJSON(path.join(dir, "project.json"));
          for (const k of ["title", "voice", "speed", "look", "idea", "tighten", "maxPause"]) if (q[k] !== undefined) p[k] = k === "speed" || k === "maxPause" ? Number(q[k]) : q[k];
          fs.writeFileSync(path.join(dir, "project.json"), JSON.stringify(p, null, 2)); return send(res, 200, projectInfo(id));
        }
        if (b === "voiceover" && req.method === "POST") {
          const ext = (path.extname(String(req.headers["x-filename"] || "")).toLowerCase() || ".wav").replace(/[^.a-z0-9]/g, "");
          if (![".wav", ".mp3", ".m4a", ".aac", ".ogg", ".flac", ".webm", ".mp4"].includes(ext)) return send(res, 400, { error: "Use an audio file (wav, mp3, m4a, ogg, flac)." });
          for (const f of fs.readdirSync(dir)) if (f.startsWith("voiceover.")) fs.rmSync(path.join(dir, f));
          fs.writeFileSync(path.join(dir, "voiceover" + ext), await body(req));
          return send(res, 200, projectInfo(id));
        }
        if (b === "voice" && req.method === "POST") {
          const p = projectInfo(id), args = [path.join("tools", "voice.py")];
          if (p.script.trim()) args.push(path.join("shorts", id, "script.txt"));
          if (p.voiceover) args.push("--audio", path.join("shorts", id, p.voiceover));
          else if (!p.script.trim()) return send(res, 400, { error: "Write a script or upload a voiceover first." });
          else args.push("--voice", p.voice, "--speed", String(p.speed));
          if (p.voiceover && !p.script.trim()) args.push(path.join("public", "shorts", id)); else args.splice(2, 0, path.join("public", "shorts", id));
          if (p.tighten) args.push("--tighten", "--max-pause", String(p.maxPause), "--max-sentence", String(Math.max(p.maxPause + 0.1, 0.28)));
          return send(res, 200, jobView(runJob("voice", id, PY, args)));
        }
        if (b === "render" && req.method === "POST") {
          const q = JSON.parse((await body(req)).toString() || "{}"), p = projectInfo(id);
          if (!p.steps.build) return send(res, 400, { error: `Composition ${p.composition} isn't built yet. Run the Claude step first.` });
          if (busyRender()) return send(res, 409, { error: "A render is already running. Renders use the GPU one at a time." });
          const args = [path.join("scripts", "render.mjs"), p.composition]; if (q.final) args.push("--final");
          return send(res, 200, jobView(runJob(q.final ? "render-final" : "render-draft", id, process.execPath, args)));
        }
      }
      if (a === "jobs" && !id) return send(res, 200, [...jobs.values()].map(jobView).reverse());
      if (a === "jobs" && id && b === "stream") {
        const j = jobs.get(id); if (!j) return send(res, 404, { error: "no such job" });
        res.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-store", connection: "keep-alive" });
        const w = (o) => res.write(`data: ${JSON.stringify(o)}\n\n`);
        j.log.forEach((line) => w({ line, progress: j.progress }));
        if (j.status !== "running") { w({ end: true, status: j.status }); return res.end(); }
        const l = (o) => { w(o); if (o.end) res.end(); }; j.listeners.add(l); req.on("close", () => j.listeners.delete(l));
        return;
      }
      return send(res, 404, { error: "unknown endpoint" });
    }
    if (parts[0] === "media" && MEDIA_ROOTS[parts[1]]) { const f = safeJoin(MEDIA_ROOTS[parts[1]], parts.slice(2).join("/")); return f ? serveFile(req, res, f) : send(res, 403, { error: "no" }); }
    if (parts[0] === "thumb" && parts.length === 3) { // first-second frame of a render, cached
      const src = safeJoin(MEDIA_ROOTS.out, `${parts[1]}/${parts[2]}`); if (!src || !fs.existsSync(src)) return send(res, 404, { error: "no video" });
      const dir = path.join(ROOT, ".tmp", "thumbs"); fs.mkdirSync(dir, { recursive: true });
      const out = path.join(dir, `${parts[1]}__${parts[2]}__${Math.round(fs.statSync(src).mtimeMs)}.jpg`);
      if (!fs.existsSync(out)) await new Promise((ok) => { const ch = spawn("ffmpeg", ["-y", "-loglevel", "error", "-ss", "1.2", "-i", src, "-frames:v", "1", "-vf", "scale=360:-2", "-q:v", "4", out]); ch.on("close", ok); ch.on("error", ok); });
      return fs.existsSync(out) ? serveFile(req, res, out) : send(res, 500, { error: "ffmpeg failed" });
    }
    if (parts[0] === "assets") { const f = safeJoin(MEDIA_ROOTS.assets, parts.slice(1).join("/")); return f ? serveFile(req, res, f) : send(res, 403, { error: "no" }); }
    const f = safeJoin(APP, parts.length ? parts.join("/") : "index.html");
    if (f && fs.existsSync(f) && fs.statSync(f).isFile()) return serveFile(req, res, f);
    return serveFile(req, res, path.join(APP, "index.html")); // SPA fallback
  } catch (e) { send(res, 500, { error: String(e.message || e) }); }
});
server.listen(PORT, "127.0.0.1", () => console.log(`Storyloom studio  ->  http://localhost:${PORT}`));
