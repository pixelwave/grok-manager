import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { IncomingMessage, ServerResponse } from "node:http";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const TODOS_PATH = path.join(ROOT, "lab-data/todos.json");
const MAX_TODOS_BODY = 256 * 1024;
const EMPTY = '{ "todos": [] }\n';

function send(res: ServerResponse, status: number, body: string, type = "application/json; charset=utf-8") {
  res.statusCode = status;
  res.setHeader("Content-Type", type);
  res.setHeader("Cache-Control", "no-cache");
  res.end(body);
}

function readBody(req: IncomingMessage, limit: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    req.on("data", (chunk: Buffer) => {
      size += chunk.length;
      if (size > limit) {
        reject(new Error("Payload too large"));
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
  if (!fs.existsSync(TODOS_PATH)) fs.writeFileSync(TODOS_PATH, EMPTY);
}

function todosApi(): Plugin {
  const handle = (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    const url = req.url?.split("?")[0];
    if (url !== "/todos.json") {
      next();
      return;
    }

    const method = req.method ?? "GET";
    if (method === "GET" || method === "HEAD") {
      ensureTodosFile();
      const body = fs.readFileSync(TODOS_PATH, "utf8");
      if (method === "HEAD") {
        res.statusCode = 200;
        res.setHeader("Content-Type", "application/json; charset=utf-8");
        res.setHeader("Content-Length", Buffer.byteLength(body));
        res.setHeader("Cache-Control", "no-cache");
        res.end();
        return;
      }
      send(res, 200, body);
      return;
    }

    if (method === "PUT") {
      readBody(req, MAX_TODOS_BODY)
        .then((raw) => {
          let data: { todos?: unknown };
          try {
            data = JSON.parse(raw) as { todos?: unknown };
          } catch {
            send(res, 400, '{"error":"Invalid JSON"}');
            return;
          }
          if (!data || typeof data !== "object" || !Array.isArray(data.todos)) {
            send(res, 400, '{"error":"Expected { todos: [] }"}');
            return;
          }
          ensureTodosFile();
          const encoded = `${JSON.stringify({ todos: data.todos }, null, 2)}\n`;
          const tmp = `${TODOS_PATH}.tmp`;
          fs.writeFileSync(tmp, encoded);
          fs.renameSync(tmp, TODOS_PATH);
          send(res, 204, "");
        })
        .catch((err: unknown) => {
          const message = err instanceof Error ? err.message : "Bad request";
          send(res, message === "Payload too large" ? 413 : 400, JSON.stringify({ error: message }));
        });
      return;
    }

    send(res, 405, '{"error":"Method not allowed"}');
  };

  return {
    name: "lab-todos-api",
    configureServer(server) {
      server.middlewares.use(handle);
    },
    configurePreviewServer(server) {
      server.middlewares.use(handle);
    },
  };
}

export default defineConfig({
  plugins: [todosApi(), react(), tailwindcss()],
  server: {
    host: true,
    port: 5174,
    proxy: { "/api/sessions": "http://127.0.0.1:18090" },
  },
});
