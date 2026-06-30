# Hackathon 2026 — AI-Driven Video Wall

A standalone browser demo of an AI-powered VMS (Video Management System) video wall, built for the HxGN hackathon.

## Concept

Traditional VMS video walls require operators to manually decide which camera feeds to watch. This demo shows how AI scoring can **automatically manage camera slots** — surfacing the most critical feeds in real time and fading them out as the threat level decays.

## How It Works

- The wall has **AI-managed slots** and **static slots**
- AI slots are populated automatically based on an anomaly score
- Each camera feed shows a severity badge (**HIGH / MED / LOW**) with its score
- The score **decays over time** — badge and border color update live
- When a score reaches 0 the slot clears itself, ready for the next event
- Static slots are user-controlled via drag-and-drop from the camera tree

## Running

### With the ranking backend (recommended)

The `server/` backend serves the client and drives AI slots on demand over WebSocket.

```
cd server
npm install
npm start
```

Then open:

- **Wall:** http://localhost:3000/ (`dc3webclient/index.html`)
- **Trigger console:** http://localhost:3000/control

Fire a detection from the control page, or via the API:

```
curl -X POST http://localhost:3000/api/trigger -H "Content-Type: application/json" \
  -d '{"cameraId":"cam6","score":94,"decay":3,"label":"Unauthorized access"}'
```

The backend keeps a live ranking of active detections (score decays once per second) and pushes it to the wall, which plays the top cameras in its AI slots, re-ranking and clearing them as scores change.

| API field  | Description                                       |
|------------|---------------------------------------------------|
| `cameraId` | Camera ID from `cameras.json` (validated)         |
| `score`    | AI confidence score (0–100)                       |
| `decay`    | Points per second the score decreases (0 = pinned)|
| `label`    | Event description (optional)                       |

### Offline (no backend)

Open `dc3webclient/index.html` directly from disk (`file://`) — it falls back to replaying [`dc3webclient/demo.json`](dc3webclient/demo.json), so the demo works with zero setup.

## Project Structure

```
dc3webclient/         Browser client (static)
  index.html          Main video wall page (default)
  login.html          Optional login landing page
  app.js              Application logic
  styles.css          All styling
  cameras.json        Camera tree definition
  layouts.json        Layout definitions (slot grid + AI/static types)
  demo.json           Offline AI event playback configuration
  Assets/             UI reference images
  videos/             Sample VIRAT surveillance footage (H.264)
server/               On-demand ranking backend (Express + WebSocket)
  server.js           Static serving + REST API + WebSocket + decay tick
  public-control.html Manual trigger console (served at /control)
  lib/detectionStore.js  Ranking + decay state
  lib/engine.js          Swap seam for a real AI detector
```

## Tech

Client: pure HTML / CSS / JavaScript — no frameworks, no build tooling.  
Backend: Node.js (Express + ws).  
Video footage from the [VIRAT Video Dataset](https://viratdata.org/).
