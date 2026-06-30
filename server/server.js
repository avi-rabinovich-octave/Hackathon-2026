// ─── Video-wall backend ───────────────────────────────────────────────────────
// Express serves the existing static site (same origin as the WebSocket), exposes
// a manual trigger API, and pushes the ranked detection list to all wall clients
// once per second (and immediately on each trigger).

const path = require('path');
const fs = require('fs');
const http = require('http');
const express = require('express');
const { WebSocketServer, WebSocket } = require('ws');

const detectionStore = require('./lib/detectionStore.js');
const engine = require('./lib/engine.js');

const PORT = process.env.PORT || 3001;
// The client lives in a sibling folder; this server only serves it + the API.
const CLIENT_ROOT = path.join(__dirname, '..', 'dc3webclient');

// Valid camera ids, loaded once from cameras.json (flattened tree).
const validCameraIds = loadCameraIds(path.join(CLIENT_ROOT, 'cameras.json'));

function loadCameraIds(file) {
  const ids = new Set();
  try {
    const data = JSON.parse(fs.readFileSync(file, 'utf8'));
    (function walk(nodes) {
      for (const n of nodes || []) {
        if (n.children) walk(n.children);
        else if (n.id) ids.add(n.id);
      }
    })(data.tree);
  } catch (e) {
    console.warn('Could not load cameras.json for validation:', e.message);
  }
  return ids;
}

const app = express();
app.use(express.json());

// ─── REST API ─────────────────────────────────────────────────────────────────
app.post('/api/trigger', (req, res) => {
  const { cameraId, score, label, decay } = req.body || {};
  if (typeof cameraId !== 'string' || !cameraId) {
    return res.status(400).json({ ok: false, error: 'cameraId (string) is required' });
  }
  if (validCameraIds.size && !validCameraIds.has(cameraId)) {
    return res.status(400).json({ ok: false, error: `unknown cameraId: ${cameraId}` });
  }
  const n = Number(score);
  if (!Number.isFinite(n) || n < 0 || n > 100) {
    return res.status(400).json({ ok: false, error: 'score must be a number 0..100' });
  }
  const detection = engine.submitDetection({ cameraId, score: n, label, decay });
  broadcast(); // reflect the trigger without waiting for the next tick
  res.json({ ok: true, detection });
});

app.post('/api/remove', (req, res) => {
  const { cameraId } = req.body || {};
  if (typeof cameraId !== 'string' || !cameraId) {
    return res.status(400).json({ ok: false, error: 'cameraId (string) is required' });
  }
  const existed = detectionStore.remove(cameraId);
  broadcast();
  res.json({ ok: true, removed: existed });
});

app.post('/api/clear', (_req, res) => {
  detectionStore.clearAll();
  broadcast();
  res.json({ ok: true });
});

app.get('/api/state', (_req, res) => {
  res.json({ detections: detectionStore.getRanked() });
});

app.get('/control', (_req, res) => {
  res.sendFile(path.join(__dirname, 'public-control.html'));
});

// Serve the client (index.html = the wall, login.html, app.js, videos/, etc.)
app.use(express.static(CLIENT_ROOT));

// ─── HTTP + WebSocket ─────────────────────────────────────────────────────────
const server = http.createServer(app);
const wss = new WebSocketServer({ server });

function rankedMessage() {
  return JSON.stringify({ type: 'ranked', ts: Date.now(), detections: detectionStore.getRanked() });
}

function broadcast() {
  const msg = rankedMessage();
  for (const client of wss.clients) {
    if (client.readyState === WebSocket.OPEN) client.send(msg);
  }
}

wss.on('connection', ws => {
  ws.send(rankedMessage()); // sync late joiner with the current snapshot
});

// Authoritative decay loop: tick once/second, broadcast the new ranking.
setInterval(() => {
  if (detectionStore.tick()) broadcast();
}, 1000);

server.listen(PORT, () => {
  console.log(`Video-wall backend on http://localhost:${PORT}`);
  console.log(`  Wall:    http://localhost:${PORT}/`);
  console.log(`  Control: http://localhost:${PORT}/control`);
});
