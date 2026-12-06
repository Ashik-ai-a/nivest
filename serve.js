// Tiny local server for the test page (browsers block ES modules from file://). Run: node serve.js
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
const root = fileURLToPath(new URL(".", import.meta.url));
const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".ico": "image/x-icon", ".webmanifest": "application/manifest+json" };
createServer(async (req, res) => {
  const p = normalize(decodeURIComponent(new URL(req.url, "http://x").pathname)).replace(/^([/\\])+/, "") || "index.html";
  if (p.includes("..")) { res.writeHead(400); return res.end(); }
  try { const b = await readFile(join(root, p)); res.writeHead(200, { "content-type": types[extname(p)] || "text/plain" }); res.end(b); }
  catch { res.writeHead(404); res.end("not found"); }
}).listen(process.env.PORT || 5173, "127.0.0.1", () => console.log("http://127.0.0.1:" + (process.env.PORT || 5173)));
