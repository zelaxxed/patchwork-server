/* Patchwork Server
   One small Node server that gives Patchwork OS:
   - a web proxy (Scramjet by Mercury Workshop) for the Browser app
   - a WebSocket relay for Global Chat, Inbox and Meet between computers
   - optionally, Patchwork OS itself at "/" (put PatchworkOS.html in public/index.html)
   Run: npm install && npm start  →  http://localhost:3030            */
import http from "node:http";
import { existsSync } from "node:fs";
import express from "express";
import { WebSocketServer } from "ws";
import { bootstrap } from "@mercuryworkshop/proxy-bootstrap";

const PORT = Number(process.env.PORT) || 3030;
const RELAY_KEY = process.env.RELAY_KEY || "";            // optional: only clients with this key may use the relay
const PROXY_PASSWORD = process.env.PROXY_PASSWORD || "";  // optional: ask for a password before the proxy page works
const VERSION = "1.0.0";

console.log("Downloading the latest Scramjet files...");
const { routeRequest, routeUpgrade } = await bootstrap();

const app = express();
app.disable("x-powered-by");

// Scramjet: service worker, bundles, transport
app.use((req, res, next) => { if (routeRequest(req, res)) return; next(); });

// Patchwork checks this to show "Connected" in Settings → Network
app.get("/health", (req, res) => {
  res.set("Access-Control-Allow-Origin", "*");
  res.json({ patchwork: true, version: VERSION, proxy: true, relay: true, relayKey: !!RELAY_KEY, password: !!PROXY_PASSWORD, clients: wss.clients.size });
});

// Optional (ISOLATE=1): cross-origin isolation helps some sites run (SharedArrayBuffer) inside the proxy
if (process.env.ISOLATE === "1") app.use((req, res, next) => {
  res.set("Cross-Origin-Opener-Policy", "same-origin");
  res.set("Cross-Origin-Embedder-Policy", "require-corp");
  next();
});
app.get("/frame-config.js", (req, res) => {
  res.type("application/javascript").set("Cache-Control", "no-store").send(`window.PW_CONFIG=${JSON.stringify({ password: !!PROXY_PASSWORD })};`);
});
app.post("/unlock", express.json(), (req, res) => {
  res.json({ ok: !PROXY_PASSWORD || req.body?.password === PROXY_PASSWORD });
});
app.use(express.static("public", { extensions: ["html"] }));
app.get("/", (req, res) => {
  if (existsSync("public/index.html")) return res.sendFile("index.html", { root: "public" });
  res.type("text").send("Patchwork Server is running. Put this address in Patchwork → Settings → Network.");
});

const server = http.createServer(app);

// ---------- relay: echoes JSON messages to everyone in the same room ----------
const wss = new WebSocketServer({ noServer: true, maxPayload: 8 * 1024 * 1024 });
wss.on("connection", (ws, req) => {
  const q = new URL(req.url, "http://x").searchParams;
  ws.room = q.get("room") || null; ws.alive = true;
  ws.on("pong", () => (ws.alive = true));
  ws.on("message", buf => {
    let m; try { m = JSON.parse(buf.toString()); } catch { return; }
    if (RELAY_KEY && m.key !== RELAY_KEY) return ws.send(JSON.stringify({ type: "relay:error", data: "wrong key" }));
    if (m.room) ws.room = m.room;
    delete m.key;
    const out = JSON.stringify(m);
    for (const c of wss.clients) if (c !== ws && c.readyState === 1 && (!c.room || c.room === m.room)) c.send(out);
  });
});
setInterval(() => { for (const c of wss.clients) { if (!c.alive) { c.terminate(); continue; } c.alive = false; c.ping(); } }, 30000);

server.on("upgrade", (req, socket, head) => {
  if (req.url.startsWith("/relay")) return wss.handleUpgrade(req, socket, head, ws => wss.emit("connection", ws, req));
  if (routeUpgrade(req, socket, head)) return;
  socket.destroy();
});

server.listen(PORT, () => console.log(`Patchwork Server ${VERSION} on http://localhost:${PORT}`));
