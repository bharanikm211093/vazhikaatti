// Vazhikaatti | Wayfinder server (one Node process, one port):
//   /api/*          JSON APIs (health, interpret, translate, scam reports)
//   /mfe/<name>/*   the 19 Angular microfrontends (static Native Federation builds)
//   everything else the Angular shell: static assets + server-side rendering
// Starts with no secrets. AI features are optional (see .env.example).
import http from "node:http";
import crypto from "node:crypto";
import zlib from "node:zlib";
import fs from "node:fs/promises";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { aiStatus, interpret, translate, describeAiError } from "./ai.js";
import { addReport, reportSummary, validateReport } from "./reports.js";
import { sttStatus, transcribe, validateTranscribe } from "./stt.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(here, "..");
const DIST = path.join(ROOT, "dist", "apps");
const SHELL_SERVER = path.join(DIST, "shell", "server", "server.mjs");
const DATA_FILE = path.join(ROOT, "libs", "assets", "public", "data", "services.json");
const PORT = Number(process.env.PORT) || 3000;
const MAX_BODY = 64 * 1024;

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".webmanifest": "application/manifest+json",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
};

// Inline scripts that Angular's build writes into the shell's HTML templates are allowed by their exact
// SHA-256 hash (computed here from the build output), so script-src never needs 'unsafe-inline'.
function inlineScriptHashes() {
  const hashes = new Set();
  for (const file of [path.join(DIST, "shell", "server", "index.server.html"), path.join(DIST, "shell", "browser", "index.csr.html")]) {
    if (!existsSync(file)) continue;
    for (const [, attrs, body] of readFileSync(file, "utf8").matchAll(/<script(?![^>]*\bsrc=)([^>]*)>([\s\S]*?)<\/script>/g)) {
      const type = /type="([^"]+)"/.exec(attrs)?.[1] ?? "text/javascript";
      if (!/^(text\/javascript|module)$/.test(type) || !body.trim()) continue; // JSON / import maps are not executed
      hashes.add(`'sha256-${crypto.createHash("sha256").update(body).digest("base64")}'`);
    }
  }
  return [...hashes].join(" ");
}

// script-src needs blob: because es-module-shims (Native Federation's import-map polyfill) evaluates
// shared modules from blob URLs. Angular injects component styles at runtime, hence 'unsafe-inline' for styles.
const SECURITY_HEADERS = {
  "Content-Security-Policy":
    `default-src 'self'; script-src 'self' blob: ${inlineScriptHashes()}; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; worker-src 'self'; manifest-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'`,
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
  "Permissions-Policy": "microphone=(self), camera=(), geolocation=()",
  "Cross-Origin-Opener-Policy": "same-origin",
};

const services = JSON.parse(await fs.readFile(DATA_FILE, "utf8"));
const SERVICE_SUMMARY = services.services.map((s) => ({ id: s.id, name: s.name.en, examples: s.keywords.slice(0, 12) }));
const LANGUAGE_CODES = services.languageCodes;

// Angular SSR handler for the shell (built by `npm run build`).
let shellHandler = null;
if (existsSync(SHELL_SERVER)) {
  process.env.NG_ALLOWED_HOSTS ??= ["localhost", "127.0.0.1", "*.localhost", ...(process.env.VERCEL ? ["*.vercel.app"] : []), ...(process.env.PUBLIC_HOST ? [process.env.PUBLIC_HOST] : [])].join(",");
  shellHandler = (await import(pathToFileURL(SHELL_SERVER).href)).reqHandler;
}

// --- tiny in-memory rate limit, so a public deployment can't burn the AI key ---
const hits = new Map();
function rateLimited(ip, limit = 40, windowMs = 60_000) {
  const now = Date.now();
  const entry = hits.get(ip);
  if (!entry || entry.reset < now) {
    hits.set(ip, { count: 1, reset: now + windowMs });
    return false;
  }
  entry.count += 1;
  return entry.count > limit;
}
setInterval(() => {
  const now = Date.now();
  for (const [ip, e] of hits) if (e.reset < now) hits.delete(ip);
}, 60_000).unref();

function send(res, status, body, headers = {}) {
  const isJson = typeof body === "object" && !Buffer.isBuffer(body);
  res.writeHead(status, {
    ...(isJson ? { "Content-Type": MIME[".json"], "Cache-Control": "no-store" } : {}),
    ...headers,
  });
  res.end(isJson ? JSON.stringify(body) : body);
}

function readJson(req, max = MAX_BODY) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > max) {
        req.removeAllListeners("data");
        req.resume(); // drain the rest so we can still answer with 413
        reject(Object.assign(new Error("body too large"), { status: 413, expose: true }));
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}"));
      } catch {
        reject(Object.assign(new Error("invalid JSON"), { status: 400, expose: true }));
      }
    });
    req.on("error", reject);
  });
}

const isShortString = (v, max) => typeof v === "string" && v.length > 0 && v.length <= max;

async function handleApi(req, res, pathname) {
  // On Vercel the caller's address is in x-real-ip, which Vercel itself sets.
  const ip = (process.env.VERCEL && req.headers["x-real-ip"]) || req.socket.remoteAddress || "unknown";

  if (req.method === "GET") {
    if (pathname === "/api/health") return send(res, 200, { ok: true, ai: aiStatus(), stt: sttStatus(), shell: !!shellHandler });
    if (pathname === "/api/reports/summary") return send(res, 200, reportSummary());
    return send(res, 404, { error: "not found" });
  }
  if (req.method !== "POST") return send(res, 405, { error: "method not allowed" });
  if (rateLimited(ip)) return send(res, 429, { error: "too many requests" });

  // Speech audio is larger than other requests: allow up to 3 MB on this one endpoint.
  if (pathname === "/api/transcribe") {
    const audioBody = await readJson(req, 3 * 1024 * 1024);
    const problem = validateTranscribe(audioBody);
    if (problem) return send(res, 400, { error: problem });
    return send(res, 200, await transcribe(audioBody));
  }

  const body = await readJson(req);

  if (pathname === "/api/interpret") {
    const { text, lang, expecting } = body;
    if (!isShortString(text, 500) || !isShortString(lang, 12) || typeof expecting !== "object" || !expecting) {
      return send(res, 400, { error: "text, lang and expecting are required" });
    }
    const result = await interpret({ text, lang, expecting, services: SERVICE_SUMMARY, languages: LANGUAGE_CODES });
    return send(res, 200, result);
  }

  if (pathname === "/api/translate") {
    const { lang, languageName, items } = body;
    const valid =
      isShortString(lang, 12) &&
      isShortString(languageName, 60) &&
      Array.isArray(items) &&
      items.length > 0 &&
      items.length <= 400 &&
      items.every((i) => isShortString(i?.key, 120) && isShortString(i?.text, 800));
    if (!valid) return send(res, 400, { error: "lang, languageName and items[{key,text}] are required" });
    const translations = await translate({ lang, languageName, items });
    return send(res, 200, { translations });
  }

  if (pathname === "/api/reports") {
    const problem = validateReport(body);
    if (problem) return send(res, 400, { error: problem });
    return send(res, 201, addReport(body));
  }

  return send(res, 404, { error: "not found" });
}

// ---------- static files (shell + microfrontends), compressed for slow rural networks ----------
const COMPRESSIBLE = new Set([".html", ".css", ".js", ".mjs", ".json", ".svg", ".webmanifest", ".txt"]);
const compressed = new Map(); // "path|mtime|encoding" -> Buffer (each file is compressed once)

async function serveFile(req, res, dir, rel) {
  const filePath = path.resolve(dir, "." + path.posix.normalize("/" + decodeURIComponent(rel || "")));
  if (!filePath.startsWith(dir + path.sep)) return send(res, 403, "Forbidden", { "Content-Type": "text/plain" });
  let stat;
  try {
    stat = await fs.stat(filePath);
    if (!stat.isFile()) return false;
  } catch {
    return false;
  }
  const ext = path.extname(filePath).toLowerCase();
  const hashed = /[-.][A-Za-z0-9_-]{8,}\.(js|css|mjs)$/.test(filePath);
  const headers = {
    "Content-Type": MIME[ext] || "application/octet-stream",
    "Cache-Control": hashed ? "public, max-age=31536000, immutable" : "no-cache",
    Vary: "Accept-Encoding",
  };
  const accept = String(req.headers["accept-encoding"] || "");
  const encoding = !COMPRESSIBLE.has(ext) || stat.size < 1024 ? null : /\bbr\b/.test(accept) ? "br" : /\bgzip\b/.test(accept) ? "gzip" : null;
  if (!encoding) {
    send(res, 200, await fs.readFile(filePath), headers);
    return true;
  }
  const key = `${filePath}|${stat.mtimeMs}|${encoding}`;
  let body = compressed.get(key);
  if (!body) {
    const raw = await fs.readFile(filePath);
    body = encoding === "br"
      ? zlib.brotliCompressSync(raw, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 9, [zlib.constants.BROTLI_PARAM_SIZE_HINT]: raw.length } })
      : zlib.gzipSync(raw, { level: 9 });
    compressed.set(key, body);
  }
  send(res, 200, body, { ...headers, "Content-Encoding": encoding });
  return true;
}

// /mfe/<remote>/<file> -> dist/apps/<remote>/browser/<file>
async function serveRemote(req, res, pathname) {
  const match = /^\/mfe\/(mfe-[a-z]+)\/(.*)$/.exec(pathname);
  if (!match || !(await serveFile(req, res, path.join(DIST, match[1], "browser"), match[2]))) {
    if (!res.headersSent) send(res, 404, "Not found", { "Content-Type": "text/plain" });
  }
}

const NOT_BUILT = `<!doctype html><meta charset="utf-8"><title>Vazhikaatti</title>
<body style="font-family:system-ui;padding:24px;max-width:640px;margin:auto">
<h1>Vazhikaatti | Wayfinder</h1><p>The frontend is not built yet. Run <code>npm run build</code>, then <code>npm start</code>,
or use <code>docker compose up</code>, which does both.</p></body>`;

async function handler(req, res) {
  for (const [k, v] of Object.entries(SECURITY_HEADERS)) res.setHeader(k, v);
  const { pathname } = new URL(req.url, "http://localhost");
  try {
    if (pathname.startsWith("/api/")) return await handleApi(req, res, pathname);
    if (req.method !== "GET" && req.method !== "HEAD") return send(res, 405, "Method not allowed");
    if (pathname.startsWith("/mfe/")) return await serveRemote(req, res, pathname);
    if (!shellHandler) return send(res, 503, NOT_BUILT, { "Content-Type": MIME[".html"] });
    // The shell's own files (bundles, fonts, data, manifest, sw.js); everything else is a page for SSR.
    if (pathname !== "/" && path.extname(pathname) && (await serveFile(req, res, path.join(DIST, "shell", "browser"), pathname.slice(1)))) return;
    return shellHandler(req, res, (err) => {
      if (err) console.error("[ssr]", err);
      if (!res.headersSent) send(res, err ? 500 : 404, err ? "Server error" : "Not found", { "Content-Type": "text/plain" });
    });
  } catch (error) {
    if (error.expose) return send(res, error.status, { error: error.message }); // our own validation errors only
    const { status, message } = describeAiError(error);
    if (status >= 500 && status !== 503) console.error(`[api] ${pathname}:`, error.message);
    return send(res, status, { error: message });
  }
}

export default handler;

// On Vercel, api/index.js calls the handler; everywhere else it listens on a port.
if (!process.env.VERCEL) http.createServer(handler).listen(PORT, () => {
  const ai = aiStatus();
  console.log(`Vazhikaatti | Wayfinder running on http://localhost:${PORT}`);
  console.log(shellHandler ? "Frontend: Angular shell (SSR) + microfrontends from dist/apps" : "Frontend: not built yet (run npm run build)");
  console.log(sttStatus().wispr ? "Speech-to-text: Wispr Flow" : "Speech-to-text: browser recogniser (WISPR_API_KEY not set)");
  console.log(ai.enabled ? `AI layer: on (${ai.model})` : "AI layer: key not set (rule-based mode for English, Hindi and Tamil)");
});
