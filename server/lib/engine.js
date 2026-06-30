// ─── Ranking engine seam ──────────────────────────────────────────────────────
// Today detections arrive manually via POST /api/trigger and are forwarded to the
// store. This module is the swap point for a real AI detector later: implement
// `start(onDetection)` to push detections on the detector's own cadence — it would
// call the same `detectionStore.upsert`, so the store stays the single source of
// truth and the rest of the system is unchanged.

const detectionStore = require('./detectionStore');

function submitDetection(payload) {
  return detectionStore.upsert(payload);
}

// Placeholder for a future real-AI producer:
// function start(onDetection) { /* run inference; call onDetection({cameraId, score, label, decay}) */ }

module.exports = { submitDetection };
