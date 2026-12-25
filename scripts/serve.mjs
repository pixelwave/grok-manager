import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PORT = Number(process.env.PORT) || 3347;
const HOST = "0.0.0.0";
const LAB_DIST = path.join(ROOT, "apps/lab/dist");
const WEB_DIST = path.join(ROOT, "apps/web/dist");
const VERSIONS_DIR = path.join(ROOT, "versions");
const TODOS_PATH = path.join(ROOT, "lab-data/todos.json");
const MAX_TODOS_BODY = 256 * 1024;
const VERSION_ID = /^v\d+\.\d+\.\d+$/;

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".map": "application/json",
  ".txt": "text/plain; charset=utf-8",
};

function lanIPv4() {
  for (const addrs of Object.values(os.networkInterfaces())) {
    for (const addr of addrs ?? []) {
      if (addr.family === "IPv4" && !addr.internal) return addr.address;
    }
  }
  return null;
}

function send(res, status, body, type = "text/plain; charset=utf-8") {
  res.writeHead(status, { "Content-Type": type, "Cache-Control": "no-cache" });
  res.end(body);
}

function safeJoin(root, rel) {
  const resolved = path.resolve(root, rel);
  const base = path.resolve(root);
  if (resolved !== base && !resolved.startsWith(base + path.sep)) return null;
  return resolved;
}

function serveFile(res, filePath) {
  let stat;
  try {
    stat = fs.statSync(filePath);
  } catch {
    return false;
  }
  if (!stat.isFile()) return false;
  const ext = path.extname(filePath).toLowerCase();
  const mime = MIME[ext] || "application/octet-stream";
  const cache =
    ext === ".html" || ext === ".json"
      ? "no-cache"
      : "public, max-age=31536000, immutable";
  res.writeHead(200, {
    "Content-Type": mime,
    "Content-Length": stat.size,
    "Cache-Control": cache,
  });
  fs.createReadStream(filePath).pipe(res);
  return true;
}

function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > limit) {
        reject(Object.assign(new Error("Payload too large"), { status: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

function ensureTodosFile() {
  fs.mkdirSync(path.dirname(TODOS_PATH), { recursive: true });
  if (!fs.existsSync(TODOS_PATH)) fs.writeFileSync(TODOS_PATH, '{ "todos": [] }\n');
}

function handleTodos(req, res) {
  const method = req.method ?? "GET";
  if (method === "GET" || method === "HEAD") {
    ensureTodosFile();
    if (serveFile(res, TODOS_PATH)) return;
    send(res, 404, "Not found");
    return;
  }
  if (method !== "PUT") {
    send(res, 405, "Method not allowed");
    return;
  }
  readBody(req, MAX_TODOS_BODY)
    .then((raw) => {
      let data;
      try {
        data = JSON.parse(raw);
      } catch {
        send(res, 400, "Invalid JSON");
        return;
      }
      if (!data || typeof data !== "object" || !Array.isArray(data.todos)) {
        send(res, 400, "Expected { todos: [] }");
        return;
      }
      ensureTodosFile();
      const tmp = `${TODOS_PATH}.tmp`;
      fs.writeFileSync(tmp, `${JSON.stringify({ todos: data.todos }, null, 2)}\n`);
      fs.renameSync(tmp, TODOS_PATH);
      send(res, 204, "");
    })
    .catch((err) => {
      send(res, err.status === 413 ? 413 : 400, err.message || "Bad request");
    });
}

function serveSpa(res, root, urlPath) {
  const rel = urlPath.replace(/^\/+/, "") || "index.html";
  const file = safeJoin(root, rel);
  if (file && serveFile(res, file)) return true;
  if (!path.extname(urlPath)) {
    return serveFile(res, path.join(root, "index.html"));
  }
  return false;
}

const server = http.createServer((req, res) => {
  let pathname = "/";
  try {
    pathname = decodeURIComponent(new URL(req.url ?? "/", "http://local").pathname);
  } catch {
    send(res, 400, "Bad request");
    return;
  }

  if (pathname === "/todos.json") {
    handleTodos(req, res);
    return;
  }

  if (pathname === "/versions.json") {
    if (serveFile(res, path.join(VERSIONS_DIR, "versions.json"))) return;
    send(res, 404, "Not found");
    return;
  }

  if (pathname === "/releases.json") {
    if (serveFile(res, path.join(VERSIONS_DIR, "releases.json"))) return;
    send(res, 404, "Not found");
    return;
  }

  if (pathname === "/app") {
    res.writeHead(302, { Location: "/app/" });
    res.end();
    return;
  }

  if (pathname.startsWith("/app/")) {
    if (serveSpa(res, WEB_DIST, pathname.slice("/app".length) || "/")) return;
    send(res, 404, "Not found");
    return;
  }

  const versionMatch = pathname.match(/^\/v\/([^/]+)(\/.*)?$/);
  if (versionMatch) {
    const id = versionMatch[1];
    const rest = versionMatch[2];
    if (!rest) {
      res.writeHead(302, { Location: `/v/${id}/` });
      res.end();
      return;
    }
    if (!VERSION_ID.test(id)) {
      send(res, 404, "Not found");
      return;
    }
    if (serveSpa(res, path.join(VERSIONS_DIR, id), rest)) return;
    send(res, 404, "Not found");
    return;
  }

  if (serveSpa(res, LAB_DIST, pathname)) return;
  send(res, 404, "Not found");
});

server.listen(PORT, HOST, () => {
  const lan = lanIPv4();
  console.log("Grok Manager lab");
  console.log(`  local   http://localhost:${PORT}/`);
  if (lan) console.log(`  lan     http://${lan}:${PORT}/`);
});
