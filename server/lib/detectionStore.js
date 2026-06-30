// ─── Detection store ──────────────────────────────────────────────────────────
// Authoritative, in-memory state for active AI detections. Keyed by cameraId so a
// re-trigger of the same camera is an upsert (one camera => at most one AI slot).
// The backend owns score + decay; the browser only renders the ranked snapshot.

const DEFAULT_DECAY = 2; // points/second when a trigger omits decay

// Score -> severity. MUST match the client thresholds (app.js).
function severityFor(score) {
  return score >= 80 ? 'HIGH' : score >= 55 ? 'MED' : 'LOW';
}

const detections = new Map(); // cameraId -> { cameraId, score, label, decay, lastUpdated }

// Insert or overwrite a detection. Re-triggering replaces (does not stack).
function upsert({ cameraId, score, label = '', decay }) {
  const rec = {
    cameraId,
    score: Math.max(0, Math.min(100, Number(score))),
    label,
    decay: decay == null ? DEFAULT_DECAY : Math.max(0, Number(decay)),
    lastUpdated: Date.now()
  };
  detections.set(cameraId, rec);
  return rec;
}

// Decay every active detection by its per-second rate; drop any that hit 0.
// Returns true if anything changed (a score moved or a detection was removed).
function tick() {
  let changed = false;
  for (const [id, d] of detections) {
    if (d.decay <= 0) continue; // decay 0 => pinned, never expires
    const next = Math.max(0, d.score - d.decay);
    if (next !== d.score) { d.score = next; changed = true; }
    if (next <= 0) { detections.delete(id); changed = true; }
  }
  return changed;
}

// Active detections sorted by score desc, tie-break by earliest lastUpdated.
function getRanked() {
  return [...detections.values()]
    .sort((a, b) => b.score - a.score || a.lastUpdated - b.lastUpdated)
    .map(d => ({ cameraId: d.cameraId, score: d.score, label: d.label, severity: severityFor(d.score) }));
}

function clearAll() {
  detections.clear();
}

// Remove a single detection. Returns true if it existed.
function remove(cameraId) {
  return detections.delete(cameraId);
}

module.exports = { upsert, tick, getRanked, clearAll, remove, severityFor, DEFAULT_DECAY };
