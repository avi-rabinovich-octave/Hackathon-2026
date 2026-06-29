# AI Video Wall Director — Phase 1 Mockup Design

**Date:** 2026-06-29  
**Project:** HxGN dC3 Web Client Hackathon POC  

---

## Goal

A standalone HTML mockup that replicates the HxGN dC3 Web Client look and feel, used to prototype the AI Video Wall Director feature without requiring any backend services. MP4 files are played directly in the browser.

---

## File Structure

```
Hackathon/
├── index.html        # Login + main app (single page, view switching in JS)
├── styles.css        # All styles
├── app.js            # All application logic
├── cameras.json      # Camera tree with MP4 file paths
├── layouts.json      # Layout definitions (grid + slot types)
└── videos/           # MP4 files dropped here by the developer
```

---

## Data Schemas

### cameras.json
```json
{
  "tree": [
    {
      "name": "Company",
      "children": [
        {
          "name": "New York",
          "children": [
            { "id": "cam1", "name": "Dahua", "src": "videos/dahua.mp4" },
            { "id": "cam2", "name": "Hikvision", "src": "videos/hik.mp4" }
          ]
        }
      ]
    }
  ]
}
```

### layouts.json
```json
[
  {
    "id": "l1",
    "name": "2X2",
    "rows": 2,
    "cols": 2,
    "slots": [
      { "index": 0, "type": "ai" },
      { "index": 1, "type": "static" },
      { "index": 2, "type": "static" },
      { "index": 3, "type": "ai" }
    ]
  },
  {
    "id": "l2",
    "name": "3X3",
    "rows": 3,
    "cols": 3,
    "slots": [
      { "index": 0, "type": "ai" },
      { "index": 1, "type": "ai" },
      { "index": 2, "type": "static" },
      { "index": 3, "type": "ai" },
      { "index": 4, "type": "ai" },
      { "index": 5, "type": "static" },
      { "index": 6, "type": "static" },
      { "index": 7, "type": "ai" },
      { "index": 8, "type": "static" }
    ]
  }
]
```

---

## UI Components

### Login Page
- Dark green background with HxGN shield logo watermark
- Centered card: app logo + title "HxGN dC3 Web Client"
- Username input, Password input, Language dropdown
- Primary "Login" button
- "Login with AD SSO" and "Login with Okta" secondary buttons
- Clicking Login navigates to the main view (no real auth)

### Main View

#### Left Icon Bar (narrow, dark)
- Camera icon (active state = teal)
- Layout icon
- Map icon
- Globe icon
- Bottom: bell, user, menu, collapse icons
- Static / decorative

#### Sidebar — Content List
- Header: "Content List" + collapse arrow
- Four icon tabs at top (camera, layout, map, globe)
- Search bar
- Camera tree loaded from `cameras.json`
  - Folders are collapsible (chevron toggle)
  - Leaf nodes show camera icon + name
  - Draggable — each camera node is `draggable="true"` with `cameraId` in dataTransfer

#### Tab Bar
- One tab per layout from `layouts.json` (name + × close button)
- `+` button (placeholder, no action in Phase 1)
- Clicking a tab switches the active layout/grid

#### Video Grid
- Renders `rows × cols` cells from the active layout
- **AI slot** (`type: "ai"`):
  - Teal/cyan border (`#00d4aa` or similar)
  - Centered placeholder: `✦` icon + "AI Managed" text
  - Drag-over is rejected (no `dragover` handler, shows not-allowed cursor)
- **Static slot** (`type: "static"`):
  - Dashed grey border
  - Lock icon `🔒` in top-right corner
  - Centered placeholder: play icon + "Drag and drop sensor or double click to display"
  - Accepts dragover + drop → assigns camera, plays MP4
  - Double-click on camera in tree → assigns to the first empty static slot

#### Active Slot (camera assigned)
- `<video>` element, `autoplay`, `muted`, `loop`, fills the slot
- Overlay bottom-left: current date/time (live clock)
- Overlay top-left: camera name
- Overlay bottom-right: "● Live" badge

#### Bottom Bar
- "Video Controls ∧" collapsed panel
- "Alarms ∧" collapsed panel
- Static / decorative in Phase 1

---

## Interactions

| Action | Result |
|--------|--------|
| Double-click camera in tree | Plays in first available static slot |
| Drag camera → static slot | Plays in that slot |
| Drag camera → AI slot | Rejected (cursor: not-allowed) |
| Click layout tab | Switches grid to that layout |
| Click × on tab | Removes tab (layout stays in sidebar for re-opening) |

---

## Phase 2 (deferred)

- Replace JS scoring simulation with SignalR / WebSocket subscription
- AI slot auto-assigns highest-scoring camera feeds
- Backend triggers scoring events; frontend reacts and reassigns AI slots
- MediaMTX HLS streams replace MP4 files (`src` swap only)
