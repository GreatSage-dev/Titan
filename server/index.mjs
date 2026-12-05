import http from "http";
import fs from "fs";
import path from "path";
import {
  getHealthPayload,
  getConfigPayload,
  getRpcStatusPayload,
  evaluateLiveMlpPayload,
} from "../lib/titanServerCore.mjs";

const PORT = Number(process.env.PORT || 4000);

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".svg": "image/svg+xml",
  ".json": "application/json; charset=utf-8",
};

function sendJson(res, status, data) {
  res.writeHead(status, {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
  });
  res.end(JSON.stringify(data, null, 2));
}

function readBody(req) {
  return new Promise((resolve) => {
    let raw = "";
    req.on("data", (c) => (raw += c));
    req.on("end", () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        resolve({});
      }
    });
  });
}

function tryServeFile(urlPath, res) {
  let mapped = urlPath;
  if (mapped === "/") mapped = "/index.html";
  if (mapped === "/console" || mapped === "/console/") mapped = "/console.html";

  const publicRoot = path.resolve("public");
  const fullPath = path.resolve("public", "." + mapped);
  if (!fullPath.startsWith(publicRoot) || !fs.existsSync(fullPath) || fs.statSync(fullPath).isDirectory()) {
    return false;
  }
  const ext = path.extname(fullPath);
  res.writeHead(200, { "Content-Type": MIME_TYPES[ext] || "application/octet-stream" });
  fs.createReadStream(fullPath).pipe(res);
  return true;
}

const server = http.createServer(async (req, res) => {
  if (req.method === "OPTIONS") return sendJson(res, 200, { ok: true });

  try {
    const url = new URL(req.url, `http://localhost:${PORT}`);

    if (req.method === "GET" && !url.pathname.startsWith("/api/")) {
      if (tryServeFile(url.pathname, res)) return;
    }

    if (req.method === "GET" && url.pathname === "/api/health") {
      return sendJson(res, 200, getHealthPayload());
    }

    if (req.method === "GET" && url.pathname === "/api/config") {
      return sendJson(res, 200, getConfigPayload());
    }

    if (req.method === "GET" && url.pathname === "/api/rpc-status") {
      return sendJson(res, 200, await getRpcStatusPayload());
    }

    if (req.method === "POST" && url.pathname === "/api/live-mlp") {
      const result = await evaluateLiveMlpPayload(await readBody(req));
      return sendJson(res, result.status, result.body);
    }

    sendJson(res, 404, { error: "Not found" });
  } catch (err) {
    sendJson(res, 500, { error: err.message });
  }
});

server.listen(PORT, () => {
  console.log(`Titan Live Server running at http://localhost:${PORT} (Landing: / | Live Console: /console)`);
});
