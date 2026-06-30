// ─── State ───────────────────────────────────────────────────────────────────
let cameras = [];       // flat list built from tree
let cameraTree = [];    // raw tree from cameras.json
let layouts = [];       // from layouts.json
let openTabs = [];      // { layoutId, tabEl, gridEl }
let activeTabId = null;
let draggedCameraId = null;

// ─── Boot ─────────────────────────────────────────────────────────────────────
async function init() {
  const [camData, layoutData] = await Promise.all([
    fetch(backendUrl('cameras.json')).then(r => r.json()), // server-owned inventory
    fetch('layouts.json').then(r => r.json())              // client-owned UI config
  ]);

  cameraTree = camData.tree;
  layouts = layoutData;
  flattenCameras(camData.tree);

  renderCameraTree(cameraTree, document.getElementById('camera-tree'));
  renderLayoutTree(layouts, document.getElementById('layout-tree'));
  startClock();

  // Auto-show main view if no login flow (index.html / the wall)
  if (!document.getElementById('login-view') && layouts.length > 0) {
    document.getElementById('main-view').classList.add('visible');
    openLayout(layouts[0].id);
    startAiSource();
  }
}

// Backend drives AI slots when served over http(s); demo.json is the offline
// fallback when the page is opened directly from disk (file://).
function startAiSource() {
  // Explicit backend config (window.DC3_BACKEND) always wins, even from file://.
  if (window.DC3_BACKEND) { connectBackend(); return; }
  if (location.protocol === 'file:' || !location.host) runDemo();
  else connectBackend();
}

function flattenCameras(nodes) {
  for (const node of nodes) {
    if (node.children) flattenCameras(node.children);
    else cameras.push(node);
  }
}

// ─── Login ────────────────────────────────────────────────────────────────────
document.getElementById('btn-login')?.addEventListener('click', showMain);
document.getElementById('btn-sso-ad')?.addEventListener('click', showMain);
document.getElementById('btn-sso-okta')?.addEventListener('click', showMain);

function showMain() {
  const loginView = document.getElementById('login-view');
  if (loginView) loginView.style.display = 'none';
  document.getElementById('main-view').classList.add('visible');
  if (layouts.length > 0) {
    openLayout(layouts[0].id);
    startAiSource();
    if (latestRanked.length) renderAiState(latestRanked);
  }
}

// ─── Camera Tree ──────────────────────────────────────────────────────────────
function renderCameraTree(nodes, container, depth = 0) {
  container.innerHTML = '';
  for (const node of nodes) {
    const el = buildTreeNode(node, depth);
    container.appendChild(el);
  }
}

const FOLDER_SVG_ROOT = `<svg width="16" height="12" viewBox="0 0 16 12" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M15.8202 5.20075C15.5805 4.72135 15.0212 4.48165 14.382 4.40174C14.382 3.04344 13.3433 2.00474 11.985 2.00474H6.39201L5.03371 0.406738H2.397C1.0387 0.406738 0 1.44544 0 2.80374V9.19575C0 9.99475 0.399501 10.7139 1.0387 11.1933C1.4382 11.433 1.9176 11.5928 2.397 11.5928H11.985C12.6242 11.5928 13.1835 11.3531 13.583 10.9536C14.0624 10.5541 14.3021 9.99475 14.382 9.35555L15.8202 6.47915C16.0599 6.07965 16.0599 5.60025 15.8202 5.20075ZM1.598 9.19575V2.80374C1.598 2.40424 1.9975 2.00474 2.397 2.00474H4.23471L5.59301 3.60274H11.985C12.3845 3.60274 12.784 4.00224 12.784 4.40174H5.59301C4.95381 4.40174 4.31461 4.72135 3.99501 5.28065L1.7578 9.67515C1.6779 9.59525 1.598 9.43545 1.598 9.19575ZM12.3046 9.99475C12.2247 9.99475 12.1448 9.99475 11.985 9.99475H3.43571L5.43321 6.07965C5.43321 5.99975 5.51311 5.99975 5.59301 5.99975H14.3021L12.3046 9.99475Z" fill="#AFB1C4"/><path d="M12.3046 9.99475H11.985H3.43571L5.43321 6.07965C5.43321 5.99975 5.51311 5.99975 5.59301 5.99975H14.3021L12.3046 9.99475Z" fill="#AFB1C4"/></svg>`;
const FOLDER_SVG_SUB = `<svg width="16" height="14" viewBox="0 0 16 14" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M2.66667 13.2223H13.3333C14.8444 13.2223 16 12.0667 16 10.5556V5.22228C16 3.71117 14.8444 2.55561 13.3333 2.55561H7.11111L5.6 0.777832H2.66667C1.15556 0.777832 0 1.93339 0 3.4445V10.5556C0 12.0667 1.15556 13.2223 2.66667 13.2223Z" fill="#AFB1C4"/></svg>`;
const CHEVRON_SVG = `<svg width="16" height="10" viewBox="0 0 16 10" fill="none" xmlns="http://www.w3.org/2000/svg"><path fill-rule="evenodd" clip-rule="evenodd" d="M0.869694 1.16962C1.16259 0.876728 1.63746 0.876728 1.93035 1.16962L8.00002 7.23929L14.0697 1.16962C14.3626 0.876728 14.8375 0.876728 15.1304 1.16962C15.4232 1.46251 15.4232 1.93739 15.1304 2.23028L8.53035 8.83028C8.23746 9.12317 7.76259 9.12317 7.46969 8.83028L0.869694 2.23028C0.576801 1.93739 0.576801 1.46251 0.869694 1.16962Z" fill="#F7F8F9"/></svg>`;
const SEPARATOR_SVG = `<svg class="vector" width="2" height="20" viewBox="0 0 2 20" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M1 20V0" stroke="#46495D"/></svg>`;

function buildTreeNode(node, depth) {
  const wrapper = document.createElement('div');
  wrapper.className = 'tree-node';

  if (node.children) {
    // Folder
    const folder = document.createElement('div');
    folder.className = 'tree-folder';
    folder.style.marginLeft = depth === 0 ? '3px' : '11px';
    folder.style.marginRight = '3px';
    const folderSvg = depth === 0 ? FOLDER_SVG_ROOT : FOLDER_SVG_SUB;
    folder.innerHTML = `<span class="chevron">${CHEVRON_SVG}</span><span class="folder-icon">${folderSvg}</span><span class="folder-content"><span class="folder-name" title="${node.name}">${node.name}</span></span>`;

    const children = document.createElement('div');
    children.className = 'tree-children';

    folder.addEventListener('click', () => {
      folder.classList.toggle('open');
      children.classList.toggle('open');
    });

    renderCameraTree(node.children, children, depth + 1);
    wrapper.appendChild(folder);
    wrapper.appendChild(children);

    // Auto-expand all levels
    folder.classList.add('open');
    children.classList.add('open');
  } else {
    // Camera leaf
    const cam = document.createElement('div');
    cam.className = 'tree-camera';
    cam.dataset.cameraId = node.id;
    cam.draggable = true;
    cam.style.marginLeft = '11px';
    cam.style.marginRight = '3px';
    const iconSrc = (window.CAMERA_ICONS && node.iconId && window.CAMERA_ICONS[node.iconId])
      ? window.CAMERA_ICONS[node.iconId]
      : null;
    const iconHtml = iconSrc
      ? `<img class="cayuga-icon" src="${iconSrc}" width="20" height="20" />`
      : `<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M18 10.5V6a2 2 0 00-2-2H4a2 2 0 00-2 2v12a2 2 0 002 2h12a2 2 0 002-2v-4.5l4 3V7.5l-4 3z"/></svg>`;
    cam.innerHTML = `<div class="camera-icon">${iconHtml}</div>${SEPARATOR_SVG}<div class="camera-name" title="${node.name}">${node.name}</div>`;

    cam.addEventListener('dragstart', e => {
      draggedCameraId = node.id;
      e.dataTransfer.effectAllowed = 'copy';
    });
    cam.addEventListener('dragend', () => { draggedCameraId = null; });

    cam.addEventListener('dblclick', () => {
      assignToFirstStaticSlot(node.id);
    });

    wrapper.appendChild(cam);
  }

  return wrapper;
}

// ─── Layout Tree (sidebar layouts tab) ───────────────────────────────────────
function makeGridIcon(rows, cols) {
  const s = 12, cw = s / cols, ch = s / rows;
  let rects = '';
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++)
      rects += `<rect x="${(c*cw+0.5).toFixed(1)}" y="${(r*ch+0.5).toFixed(1)}" width="${(cw-1).toFixed(1)}" height="${(ch-1).toFixed(1)}" rx="0.5"/>`;
  return `<svg width="14" height="14" viewBox="0 0 ${s} ${s}" fill="currentColor">${rects}</svg>`;
}

function renderLayoutTree(layouts, container) {
  container.innerHTML = '';
  for (const layout of layouts) {
    const item = document.createElement('div');
    item.className = 'tree-camera';
    item.style.paddingLeft = '16px';
    item.innerHTML = `<span class="cam-icon">${makeGridIcon(layout.rows, layout.cols)}</span><span>${layout.name}</span>`;
    item.addEventListener('dblclick', () => openLayout(layout.id));
    item.addEventListener('click', () => openLayout(layout.id));
    container.appendChild(item);
  }
}

// ─── Layout Tabs & Grid ───────────────────────────────────────────────────────
// Build a tab + grid for a layout and register it in openTabs, WITHOUT switching
// to it or triggering an AI re-render. Returns the new tab object (or the existing
// one if already open). Used both by openLayout and the AI overflow logic.
function createTab(layoutId) {
  const existing = openTabs.find(t => t.layoutId === layoutId);
  if (existing) return existing;

  const layout = layouts.find(l => l.id === layoutId);
  if (!layout) return null;

  const tabBar = document.getElementById('tab-bar');
  const gridContainer = document.getElementById('grid-container');

  // Tab element
  const tab = document.createElement('button');
  tab.className = 'layout-tab';
  tab.dataset.layoutId = layoutId;
  tab.innerHTML = `<span class="tab-grid-icon">${makeGridIcon(layout.rows, layout.cols)}</span><span>${layout.name}</span><button class="tab-close" title="Close">✕</button>`;

  tab.querySelector('.tab-close').addEventListener('click', e => {
    e.stopPropagation();
    closeTab(layoutId);
  });
  tab.addEventListener('click', () => activateTab(layoutId));
  tabBar.insertBefore(tab, document.getElementById('tab-add'));

  // Grid element
  const grid = document.createElement('div');
  grid.className = 'grid-area';
  grid.style.gridTemplateColumns = `repeat(${layout.cols}, 1fr)`;
  grid.style.gridTemplateRows = `repeat(${layout.rows}, 1fr)`;
  grid.style.display = 'none';
  grid.dataset.layoutId = layoutId;

  const totalSlots = layout.rows * layout.cols;
  for (let i = 0; i < totalSlots; i++) {
    const slotDef = layout.slots.find(s => s.index === i) || { index: i, type: 'static' };
    grid.appendChild(buildSlot(slotDef));
  }
  gridContainer.appendChild(grid);

  const tabObj = { layoutId, tabEl: tab, gridEl: grid };
  openTabs.push(tabObj);
  return tabObj;
}

function openLayout(layoutId) {
  if (!openTabs.find(t => t.layoutId === layoutId)) {
    if (!createTab(layoutId)) return;
  }
  activateTab(layoutId);
}

function activateTab(layoutId) {
  openTabs.forEach(t => {
    t.tabEl.classList.toggle('active', t.layoutId === layoutId);
    t.gridEl.style.display = t.layoutId === layoutId ? 'grid' : 'none';
  });
  activeTabId = layoutId;

  const empty = document.getElementById('empty-state');
  if (empty) empty.style.display = 'none';

  // Map current backend detections onto the newly visible layout's AI slots.
  // Suppressed when called from within renderAiState (it renders explicitly).
  if (!suppressAiRender && latestRanked.length) renderAiState(latestRanked);
}

function closeTab(layoutId) {
  const idx = openTabs.findIndex(t => t.layoutId === layoutId);
  if (idx === -1) return;

  const { tabEl, gridEl } = openTabs[idx];
  tabEl.remove();
  gridEl.remove();
  openTabs.splice(idx, 1);

  if (activeTabId === layoutId) {
    if (openTabs.length > 0) activateTab(openTabs[Math.max(0, idx - 1)].layoutId);
    else {
      activeTabId = null;
      const empty = document.getElementById('empty-state');
      if (empty) empty.style.display = 'flex';
    }
  }
}

// ─── Slot Builder ─────────────────────────────────────────────────────────────
function buildSlot(slotDef) {
  const slot = document.createElement('div');
  slot.className = `video-slot ${slotDef.type === 'ai' ? 'ai-slot' : 'static-slot'}`;
  slot.dataset.slotIndex = slotDef.index;
  slot.dataset.slotType = slotDef.type;

  if (slotDef.type === 'ai') {
    slot.innerHTML = `
      <div class="ai-badge">AI</div>
      <div class="slot-placeholder">
        <div class="placeholder-icon">✦</div>
        <div class="placeholder-text">AI Managed</div>
      </div>`;

    // Block drops on AI slots
    slot.addEventListener('dragover', e => {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'none';
      slot.classList.add('drag-over-denied');
    });
    slot.addEventListener('dragleave', () => slot.classList.remove('drag-over-denied'));
    slot.addEventListener('drop', e => {
      e.preventDefault();
      slot.classList.remove('drag-over-denied');
      // Rejected — do nothing
    });
  } else {
    slot.innerHTML = `
      <div class="slot-placeholder">
        <div class="placeholder-box">
          <svg xmlns="http://www.w3.org/2000/svg" width="28" height="32" viewBox="0 0 28 32"><path d="M27.144 15.683v0.669c-0.002 0.637-0.337 1.226-0.884 1.553l-21.388 12.451c-1.29 0.765-1.96 0.765-2.533 0.43l-0.597-0.335c-0.532-0.318-0.866-0.886-0.884-1.505v-25.857c0.002-0.637 0.337-1.226 0.884-1.553l0.597-0.335c0.574-0.335 1.243-0.335 2.916 0.645l21.006 12.283c0.547 0.327 0.882 0.916 0.884 1.553z"/></svg>
        </div>
        <div class="placeholder-text">Drag and drop sensor or double click to display</div>
      </div>`;

    // Accept drops on static slots
    slot.addEventListener('dragover', e => {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'copy';
      slot.classList.add('drag-over-allowed');
    });
    slot.addEventListener('dragleave', () => slot.classList.remove('drag-over-allowed'));
    slot.addEventListener('drop', e => {
      e.preventDefault();
      slot.classList.remove('drag-over-allowed');
      if (draggedCameraId) assignCameraToSlot(draggedCameraId, slot);
    });
  }

  return slot;
}

// ─── Camera Assignment ────────────────────────────────────────────────────────
function clearSlot(slot) {
  delete slot.dataset.cameraId;
  if (slot._decayTimer) { clearInterval(slot._decayTimer); slot._decayTimer = null; }
  slot.classList.remove('score-border-high', 'score-border-med', 'score-border-low');
  const isAi = slot.dataset.slotType === 'ai';
  slot.innerHTML = isAi
    ? `
    <div class="ai-badge">AI</div>
    <div class="slot-placeholder">
      <div class="placeholder-icon">✦</div>
      <div class="placeholder-text">AI Managed</div>
    </div>`
    : `
    <div class="slot-placeholder">
      <div class="placeholder-box">
        <svg xmlns="http://www.w3.org/2000/svg" width="28" height="32" viewBox="0 0 28 32"><path d="M27.144 15.683v0.669c-0.002 0.637-0.337 1.226-0.884 1.553l-21.388 12.451c-1.29 0.765-1.96 0.765-2.533 0.43l-0.597-0.335c-0.532-0.318-0.866-0.886-0.884-1.505v-25.857c0.002-0.637 0.337-1.226 0.884-1.553l0.597-0.335c0.574-0.335 1.243-0.335 2.916 0.645l21.006 12.283c0.547 0.327 0.882 0.916 0.884 1.553z"/></svg>
      </div>
      <div class="placeholder-text">Drag and drop sensor or double click to display</div>
    </div>`;

  if (!isAi) {
    slot.addEventListener('dragover', e => {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'copy';
      slot.classList.add('drag-over-allowed');
    });
    slot.addEventListener('dragleave', () => slot.classList.remove('drag-over-allowed'));
    slot.addEventListener('drop', e => {
      e.preventDefault();
      slot.classList.remove('drag-over-allowed');
      if (draggedCameraId) assignCameraToSlot(draggedCameraId, slot);
    });
  }
}

function assignCameraToSlot(cameraId, slot, { score = null, label = null, decay = 0 } = {}) {
  const camera = cameras.find(c => c.id === cameraId);
  if (!camera) return;

  // Clear existing content
  slot.innerHTML = '';

  // Keep AI badge for AI slots only
  if (slot.dataset.slotType === 'ai') {
    const aiBadge = document.createElement('div');
    aiBadge.className = 'ai-badge';
    aiBadge.textContent = 'AI';
    slot.appendChild(aiBadge);
  }

  // Video element
  const video = document.createElement('video');
  video.className = 'slot-video';
  video.autoplay = true;
  video.muted = true;
  video.loop = true;
  video.playsInline = true;
  video.src = backendUrl(camera.src); // media is served by the backend
  video.play().catch(() => {});
  slot.appendChild(video);

  // Score visuals (AI demo)
  const scoreClass = score != null ? (score >= 80 ? 'score-high' : score >= 55 ? 'score-med' : 'score-low') : null;
  const severityLabel = score != null ? (score >= 80 ? 'HIGH' : score >= 55 ? 'MED' : 'LOW') : null;
  if (scoreClass) slot.classList.add('score-border-' + scoreClass.replace('score-', ''));

  const headerBadgesHtml = score != null
    ? `<div class="slot-score-badges">
         <span class="severity-badge ${scoreClass}">${severityLabel}</span>
         <span class="severity-score">${score}</span>
       </div>`
    : '';

  // Overlay
  const overlay = document.createElement('div');
  overlay.className = 'slot-overlay';
  overlay.innerHTML = `
    <div class="slot-header">
      <div class="indicator-and-name-wrapper">
        <div class="heartBeatIndicator Live"></div>
        <div class="slot-cam-name">${camera.name}</div>
      </div>
      ${headerBadgesHtml}
      <div class="slot-header-btns">
        <button class="slot-enlarge-button" title="Expand">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M21 11V3h-8l3.29 3.29-10 10L3 13v8h8l-3.29-3.29 10-10z"/></svg>
        </button>
        <button class="close-image" title="Close">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/></svg>
        </button>
      </div>
    </div>
    <div class="slot-bottom-container">
      <div class="alarm-recording-button-container">REC</div>
      <div class="live-indicator"><span class="live-dot-inner">●</span>&nbsp;Live</div>
    </div>`;
  slot.appendChild(overlay);

  overlay.querySelector('[title="Close"]').addEventListener('click', () => clearSlot(slot));

  // Flash border on AI-driven assignment
  if (score != null) {
    slot.classList.add('slot-alert-flash');
    slot.addEventListener('animationend', () => slot.classList.remove('slot-alert-flash'), { once: true });
  }

  // Score decay
  if (score != null && decay > 0) {
    let current = score;
    if (slot._decayTimer) clearInterval(slot._decayTimer);
    slot._decayTimer = setInterval(() => {
      current = Math.max(0, current - decay);
      const cls = current >= 80 ? 'score-high' : current >= 55 ? 'score-med' : 'score-low';
      const lbl = current >= 80 ? 'HIGH' : current >= 55 ? 'MED' : 'LOW';

      // Update badge text + class
      const badge = overlay.querySelector('.severity-badge');
      const num   = overlay.querySelector('.severity-score');
      if (badge) { badge.textContent = lbl; badge.className = `severity-badge ${cls}`; }
      if (num)   num.textContent = current;

      // Update slot border
      slot.classList.remove('score-border-high', 'score-border-med', 'score-border-low');
      slot.classList.add('score-border-' + cls.replace('score-', ''));

      if (current <= 0) {
        clearInterval(slot._decayTimer);
        slot._decayTimer = null;
        clearSlot(slot);
      }
    }, 1000);
  }

  slot.dataset.cameraId = cameraId;
}

// ─── Demo playback ────────────────────────────────────────────────────────────
async function runDemo() {
  let data;
  try { data = await fetch('demo.json').then(r => r.json()); }
  catch { return; }

  data.events.forEach(ev => {
    setTimeout(() => {
      const tab = openTabs.find(t => t.layoutId === activeTabId);
      if (!tab) return;
      const slots = tab.gridEl.querySelectorAll('.video-slot');
      const slot = slots[ev.slot - 1];
      if (!slot || slot.dataset.slotType !== 'ai') return;
      assignCameraToSlot(ev.cameraId, slot, { score: ev.score, label: ev.label, decay: ev.decay ?? 0 });
    }, ev.t * 1000);
  });
}

// ─── Backend-driven AI slots (WebSocket) ──────────────────────────────────────
// The backend owns score + decay and pushes a ranked detection list once per
// second. We render the top-K into the current layout's K AI slots. Because the
// backend owns decay, assignments are made with decay:0 so the client-side decay
// timer in assignCameraToSlot never arms — score motion comes from WS messages.
let ws = null;
let latestRanked = [];
let suppressAiRender = false; // guards activateTab→renderAiState reentrancy

// Backend location. The server owns the data (cameras.json) and media (videos/),
// the ranking API, and the WebSocket. These helpers point the client at it.
// - Default (unset): same origin as the page — correct when the backend serves
//   the wall (http://<host>:<port>/).
// - Different port/host: set window.DC3_BACKEND before app.js loads, e.g. in
//   index.html:  <script>window.DC3_BACKEND = 'localhost:3001';</script>
//   Accepts 'host:port' or 'http(s)://host:port'.
// HTTP origin of the backend, or '' for same origin (relative URLs).
function backendOrigin() {
  const cfg = window.DC3_BACKEND;
  if (!cfg) return '';
  if (/^https?:\/\//i.test(cfg)) return cfg.replace(/\/+$/, '');
  const secure = location.protocol === 'https:';
  return (secure ? 'https://' : 'http://') + cfg;
}

// Resolve a backend-hosted resource path (e.g. 'cameras.json', 'videos/x.mp4').
function backendUrl(path) {
  const origin = backendOrigin();
  return origin ? `${origin}/${String(path).replace(/^\/+/, '')}` : path;
}

function backendWsUrl() {
  const origin = backendOrigin();
  if (origin) return origin.replace(/^http/i, 'ws'); // http→ws, https→wss
  const proto = location.protocol === 'https:' ? 'wss' : 'ws';
  return `${proto}://${location.host}`;
}

function connectBackend() {
  // Bail only when there's no usable endpoint: file:// with no explicit config.
  if (!window.DC3_BACKEND && (location.protocol === 'file:' || !location.host)) return;
  ws = new WebSocket(backendWsUrl());
  ws.onmessage = e => {
    let msg;
    try { msg = JSON.parse(e.data); } catch { return; }
    if (msg.type !== 'ranked') return;
    latestRanked = msg.detections || [];
    renderAiState(latestRanked);
  };
  // Reconnect on drop; server re-sends a snapshot on connect, so no client replay.
  ws.onclose = ws.onerror = () => { ws = null; setTimeout(connectBackend, 2000); };
}

// AI slots of a given tab's grid, in slot-index order.
function getAiSlotsForTab(tab) {
  if (!tab) return [];
  return [...tab.gridEl.querySelectorAll('.video-slot.ai-slot')]
    .sort((a, b) => (+a.dataset.slotIndex) - (+b.dataset.slotIndex));
}

// In-place badge/score/border update — does NOT recreate the <video>.
// Uses the same class names assignCameraToSlot produces.
function updateSlotScore(slot, score) {
  const cls = score >= 80 ? 'high' : score >= 55 ? 'med' : 'low';
  const lbl = score >= 80 ? 'HIGH' : score >= 55 ? 'MED' : 'LOW';
  const badge = slot.querySelector('.severity-badge');
  const num = slot.querySelector('.severity-score');
  if (badge) { badge.textContent = lbl; badge.className = `severity-badge score-${cls}`; }
  if (num) num.textContent = score;
  slot.classList.remove('score-border-high', 'score-border-med', 'score-border-low');
  slot.classList.add('score-border-' + cls);
}

// Reconcile a slice of the ranked list onto a set of AI slots: keep playing video
// when the slot's camera is unchanged (update score only), swap when it changes,
// clear when there's no detection for that slot.
function renderIntoSlots(slots, dets) {
  for (let i = 0; i < slots.length; i++) {
    const slot = slots[i];
    const det = dets[i]; // may be undefined when fewer detections than slots
    if (!det) {
      if (slot.dataset.cameraId) clearSlot(slot);
    } else if (slot.dataset.cameraId === det.cameraId) {
      updateSlotScore(slot, det.score); // same camera → update only, keep video
    } else {
      assignCameraToSlot(det.cameraId, slot, { score: det.score, label: det.label, decay: 0 });
    }
  }
}

// Render the ranked detections across layouts. The primary layout (the active
// non-overflow layout) shows the top detections. When more detections arrive than
// it has AI slots, the first layout flagged `aiOverflowLayout` is opened and shows
// the overflow — i.e. the stream(s) that couldn't get a free slot in the primary.
function renderAiState(rankedList) {
  if (!openTabs.length) return;

  const overflowDef = layouts.find(l => l.aiOverflowLayout);
  const overflowId = overflowDef ? overflowDef.id : null;

  // Primary = the active layout, unless the active layout IS the overflow layout
  // (e.g. we just switched to it), in which case use the first non-overflow tab.
  let primaryTab = openTabs.find(t => t.layoutId === activeTabId) || openTabs[0];
  if (overflowId && primaryTab.layoutId === overflowId) {
    primaryTab = openTabs.find(t => t.layoutId !== overflowId) || primaryTab;
  }

  const primarySlots = getAiSlotsForTab(primaryTab);
  const K1 = primarySlots.length;
  renderIntoSlots(primarySlots, rankedList.slice(0, K1));

  const overflow = rankedList.slice(K1);
  const canOverflow = overflowId && primaryTab.layoutId !== overflowId;

  if (canOverflow && overflow.length > 0) {
    // All primary AI slots are filled and extra streams remain → open the overflow
    // layout (first time only) and render the extras into its AI slots.
    let oTab = openTabs.find(t => t.layoutId === overflowId);
    const firstOpen = !oTab;
    if (!oTab) { oTab = createTab(overflowId); if (oTab) oTab._autoOpened = true; }
    if (oTab) {
      const oSlots = getAiSlotsForTab(oTab);
      renderIntoSlots(oSlots, overflow.slice(0, oSlots.length));
      if (overflow.length > oSlots.length) {
        console.warn(`AI overflow: ${overflow.length - oSlots.length} stream(s) beyond the overflow layout's ${oSlots.length} slots were dropped.`);
      }
      if (firstOpen) { // show the overflow layout once, without recursing into render
        suppressAiRender = true;
        activateTab(overflowId);
        suppressAiRender = false;
      }
    }
  } else if (overflowId) {
    // No overflow needed. If the overflow layout was auto-opened, close it and fall
    // back to the primary; if the user opened it manually, just clear its AI slots.
    const oTab = openTabs.find(t => t.layoutId === overflowId);
    if (oTab && oTab._autoOpened) {
      suppressAiRender = true;
      closeTab(overflowId);
      suppressAiRender = false;
    } else if (oTab) {
      getAiSlotsForTab(oTab).forEach(s => { if (s.dataset.cameraId) clearSlot(s); });
    }
  }
}

function assignToFirstStaticSlot(cameraId) {
  if (!activeTabId) return;
  const tab = openTabs.find(t => t.layoutId === activeTabId);
  if (!tab) return;

  const slots = tab.gridEl.querySelectorAll('.static-slot');
  for (const slot of slots) {
    if (!slot.dataset.cameraId) {
      assignCameraToSlot(cameraId, slot);
      return;
    }
  }
  // If all static slots full, assign to first static slot (overwrite)
  if (slots.length > 0) assignCameraToSlot(cameraId, slots[0]);
}

// ─── Clock ────────────────────────────────────────────────────────────────────
function startClock() {
  function tick() {
    const now = new Date();
    const str = now.toLocaleString('en-US', {
      month: '2-digit', day: '2-digit', year: 'numeric',
      hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true
    });
    document.querySelectorAll('[data-clock]').forEach(el => el.textContent = str);
  }
  tick();
  setInterval(tick, 1000);
}

// ─── Sidebar Tab Switching ────────────────────────────────────────────────────
document.querySelectorAll('.sidebar-tab').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.sidebar-tab').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    document.querySelectorAll('.sidebar-panel').forEach(p => p.style.display = 'none');
    const target = document.getElementById(btn.dataset.panel);
    if (target) target.style.display = 'flex';
  });
});

// ─── Layout Subtabs ───────────────────────────────────────────────────────────
document.querySelectorAll('.layout-subtab').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.layout-subtab').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
  });
});

// ─── Start ────────────────────────────────────────────────────────────────────
init();
