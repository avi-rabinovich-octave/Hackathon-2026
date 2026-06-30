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

## Demo Configuration

Edit [`demo.json`](demo.json) to configure the playback sequence:

```json
{
  "events": [
    { "t": 1,  "cameraId": "cam6", "score": 94, "slot": 1, "decay": 3, "label": "Unauthorized access" },
    { "t": 5,  "cameraId": "cam8", "score": 81, "slot": 2, "decay": 2, "label": "Loitering detected"  }
  ]
}
```

| Field      | Description                                      |
|------------|--------------------------------------------------|
| `t`        | Seconds from page load when the event fires      |
| `cameraId` | Camera ID from `cameras.json`                    |
| `score`    | Initial AI confidence score (0–100)              |
| `slot`     | Target slot index (1-based); must be an AI slot  |
| `decay`    | Points per second the score decreases            |
| `label`    | Event description (for future alert display)     |

## Running

Open `wall.html` directly in a browser — no build step or server required.

## Project Structure

```
wall.html         Main video wall page (open this)
app.js            Application logic
styles.css        All styling
cameras.json      Camera tree definition
layouts.json      Layout definitions (slot grid + AI/static types)
demo.json         AI event playback configuration
Videos/           Sample VIRAT surveillance footage (H.264)
```

## Tech

Pure HTML / CSS / JavaScript — no frameworks, no build tooling.  
Video footage from the [VIRAT Video Dataset](https://viratdata.org/).
