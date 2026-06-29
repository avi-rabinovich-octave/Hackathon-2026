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
    fetch('cameras.json').then(r => r.json()),
    fetch('layouts.json').then(r => r.json())
  ]);

  cameraTree = camData.tree;
  layouts = layoutData;
  flattenCameras(camData.tree);

  renderCameraTree(cameraTree, document.getElementById('camera-tree'));
  renderLayoutTree(layouts, document.getElementById('layout-tree'));
  startClock();
}

function flattenCameras(nodes) {
  for (const node of nodes) {
    if (node.children) flattenCameras(node.children);
    else cameras.push(node);
  }
}

// ─── Login ────────────────────────────────────────────────────────────────────
document.getElementById('btn-login').addEventListener('click', showMain);
document.getElementById('btn-sso-ad').addEventListener('click', showMain);
document.getElementById('btn-sso-okta').addEventListener('click', showMain);

function showMain() {
  document.getElementById('login-view').style.display = 'none';
  document.getElementById('main-view').classList.add('visible');
  if (layouts.length > 0) openLayout(layouts[0].id);
}

// ─── Camera Tree ──────────────────────────────────────────────────────────────
function renderCameraTree(nodes, container, depth = 0) {
  container.innerHTML = '';
  for (const node of nodes) {
    const el = buildTreeNode(node, depth);
    container.appendChild(el);
  }
}

function buildTreeNode(node, depth) {
  const wrapper = document.createElement('div');
  wrapper.className = 'tree-node';
  wrapper.style.paddingLeft = depth * 12 + 'px';

  if (node.children) {
    // Folder
    const folder = document.createElement('div');
    folder.className = 'tree-folder';
    folder.innerHTML = `<span class="chevron">▶</span><span class="folder-icon">📁</span><span>${node.name}</span>`;

    const children = document.createElement('div');
    children.className = 'tree-children';

    folder.addEventListener('click', () => {
      folder.classList.toggle('open');
      children.classList.toggle('open');
    });

    renderCameraTree(node.children, children, depth + 1);
    wrapper.appendChild(folder);
    wrapper.appendChild(children);

    // Auto-expand top level
    if (depth === 0) {
      folder.classList.add('open');
      children.classList.add('open');
    }
  } else {
    // Camera leaf
    const cam = document.createElement('div');
    cam.className = 'tree-camera';
    cam.dataset.cameraId = node.id;
    cam.draggable = true;
    cam.innerHTML = `<span class="cam-icon">📷</span><span>${node.name}</span>`;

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
function renderLayoutTree(layouts, container) {
  container.innerHTML = '';
  for (const layout of layouts) {
    const item = document.createElement('div');
    item.className = 'tree-camera';
    item.style.paddingLeft = '16px';
    item.innerHTML = `<span class="cam-icon">⊞</span><span>${layout.name}</span>`;
    item.addEventListener('dblclick', () => openLayout(layout.id));
    item.addEventListener('click', () => openLayout(layout.id));
    container.appendChild(item);
  }
}

// ─── Layout Tabs & Grid ───────────────────────────────────────────────────────
function openLayout(layoutId) {
  const existing = openTabs.find(t => t.layoutId === layoutId);
  if (existing) { activateTab(layoutId); return; }

  const layout = layouts.find(l => l.id === layoutId);
  if (!layout) return;

  const tabBar = document.getElementById('tab-bar');
  const gridContainer = document.getElementById('grid-container');

  // Tab element
  const tab = document.createElement('button');
  tab.className = 'layout-tab';
  tab.dataset.layoutId = layoutId;
  tab.innerHTML = `<span class="tab-grid-icon">⊞</span><span>${layout.name}</span><button class="tab-close" title="Close">✕</button>`;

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

  openTabs.push({ layoutId, tabEl: tab, gridEl: grid });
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
      <div class="lock-badge">🔒</div>
      <div class="slot-placeholder">
        <div class="placeholder-icon">▶</div>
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
function assignCameraToSlot(cameraId, slot) {
  const camera = cameras.find(c => c.id === cameraId);
  if (!camera) return;

  // Clear existing content
  slot.innerHTML = '';

  // Re-add badge
  if (slot.dataset.slotType === 'static') {
    const lock = document.createElement('div');
    lock.className = 'lock-badge';
    lock.textContent = '🔒';
    slot.appendChild(lock);
  } else {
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
  video.src = camera.src;
  video.play().catch(() => {});
  slot.appendChild(video);

  // Overlay
  const overlay = document.createElement('div');
  overlay.className = 'slot-overlay';
  overlay.innerHTML = `
    <div class="overlay-top">
      <span class="overlay-cam-name">${camera.name}</span>
    </div>
    <div class="overlay-bottom">
      <span class="overlay-timestamp" data-clock></span>
      <span class="overlay-live"><span class="live-dot"></span>Live</span>
    </div>`;
  slot.appendChild(overlay);

  slot.dataset.cameraId = cameraId;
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

// ─── Start ────────────────────────────────────────────────────────────────────
init();
