// ═══════════════════════════════════════════════
//  RETROMAP — APP.JS
//  ASCII Navigation Terminal v2.1
// ═══════════════════════════════════════════════

const TILES = {
  streets: {
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attr: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
  },
  satellite: {
    // CartoDB Voyager — fully open, no key needed
    url: 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png',
    attr: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors © <a href="https://carto.com/">CARTO</a>'
  },
  topo: {
    // CartoDB Dark Matter — open, reliable
    url: 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',
    attr: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors © <a href="https://carto.com/">CARTO</a>'
  }
};

// ── BOOT SEQUENCE ──
const BOOT_LINES = [
  '╔══════════════════════════════════════════════════╗',
  '║   RETROMAP NAVIGATION TERMINAL v2.1              ║',
  '║   (C) 1993 RETROMAP SYSTEMS INC.                 ║',
  '╚══════════════════════════════════════════════════╝',
  '',
  'BIOS v1.04 ... OK',
  'CHECKING MEMORY .......... 640K OK',
  'LOADING TILE ENGINE ......',
  'INITIALIZING COORDINATE SYSTEM ...',
  'CONNECTING TO SATELLITE UPLINK ...',
  'LOADING MAP DATABASE .....',
  'CALIBRATING CROSSHAIR ....',
  '',
  '>>> ALL SYSTEMS NOMINAL <<<',
  '>>> LAUNCHING NAVIGATION INTERFACE ...',
  '',
];

function runBoot(cb) {
  const el = document.getElementById('boot-text');
  let i = 0;
  function next() {
    if (i >= BOOT_LINES.length) { setTimeout(cb, 400); return; }
    el.textContent += BOOT_LINES[i] + '\n';
    i++;
    setTimeout(next, i < 4 ? 60 : 80);
  }
  next();
}

// ── MAP INIT ──
let map, tileLayer, currentMode = 'streets';
let markers = [];
let measuring = false, measurePoints = [], measureLine = null;
let tilesLoaded = 0;
let routeLayer = null, routeFrom = null, routeTo = null;

function initMap() {
  map = L.map('map', {
    center: [20, 0],
    zoom: 3,
    zoomControl: true,
    attributionControl: true
  });

  tileLayer = L.tileLayer(TILES.streets.url, {
    attribution: TILES.streets.attr,
    maxZoom: 19
  }).addTo(map);

  tileLayer.on('tileload', () => {
    tilesLoaded++;
    document.getElementById('tiles-loaded').textContent = tilesLoaded;
  });

  map.on('mousemove', onMouseMove);
  map.on('click', onMapClick);
  map.on('zoom', onZoom);
  map.on('move', onMove);

  updateCoords(map.getCenter());
  updateZoom(map.getZoom());
  log('MAP ENGINE INITIALIZED', 'ok');
  log('TILE SERVER CONNECTED', 'ok');
  log('AWAITING INPUT...', '');
}

// ── EVENTS ──
function onMouseMove(e) {
  const { lat, lng } = e.latlng;
  document.getElementById('mouse-pos').textContent =
    lat.toFixed(3) + ',' + lng.toFixed(3);
}

function onMapClick(e) {
  if (measuring) {
    measurePoints.push(e.latlng);
    updateMeasure();
    return;
  }
  updateCoords(e.latlng);
  reverseGeocode(e.latlng);
}

function onZoom() {
  const z = map.getZoom();
  updateZoom(z);
}

function onMove() {
  updateCoords(map.getCenter());
}

function updateCoords(latlng) {
  document.getElementById('lat-display').textContent = latlng.lat.toFixed(6);
  document.getElementById('lng-display').textContent = latlng.lng.toFixed(6);
  const scale = Math.round(591657550 / Math.pow(2, map.getZoom()));
  document.getElementById('scale-display').textContent = '1:' + scale.toLocaleString();
}

function updateZoom(z) {
  document.getElementById('zoom-display').textContent = z;
  document.getElementById('zoom-val').textContent = z;
}

// ── SEARCH ──
async function search(query) {
  if (!query.trim()) return;
  log('SEARCHING: ' + query.toUpperCase(), 'warn');
  document.getElementById('status-text').textContent = 'SEARCHING...';

  // Check if it's lat,lng
  const coordMatch = query.match(/^(-?\d+\.?\d*)[,\s]+(-?\d+\.?\d*)$/);
  if (coordMatch) {
    const lat = parseFloat(coordMatch[1]);
    const lng = parseFloat(coordMatch[2]);
    map.setView([lat, lng], 13);
    updateCoords({ lat, lng });
    log('COORDINATES LOCKED: ' + lat + ', ' + lng, 'ok');
    document.getElementById('status-text').textContent = 'SYSTEM ONLINE';
    return;
  }

  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(query)}&format=json&limit=1`,
      { headers: { 'Accept-Language': 'en' } }
    );
    const data = await res.json();
    if (data.length === 0) {
      log('TARGET NOT FOUND: ' + query.toUpperCase(), 'err');
      document.getElementById('status-text').textContent = 'SYSTEM ONLINE';
      return;
    }
    const place = data[0];
    const lat = parseFloat(place.lat);
    const lng = parseFloat(place.lon);
    map.setView([lat, lng], 13);
    updateCoords({ lat, lng });
    updateLocationInfo(place);
    log('TARGET ACQUIRED: ' + (place.display_name.split(',')[0]).toUpperCase(), 'ok');
    document.getElementById('status-text').textContent = 'SYSTEM ONLINE';
  } catch (e) {
    log('NETWORK ERROR', 'err');
    document.getElementById('status-text').textContent = 'SYSTEM ONLINE';
  }
}

// ── REVERSE GEOCODE ──
async function reverseGeocode(latlng) {
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?lat=${latlng.lat}&lon=${latlng.lng}&format=json`,
      { headers: { 'Accept-Language': 'en' } }
    );
    const data = await res.json();
    if (data && data.address) updateLocationInfo(data);
  } catch (_) {}
}

function updateLocationInfo(data) {
  const addr = data.address || {};
  const name = data.display_name ? data.display_name.split(',')[0] : '---';
  document.getElementById('loc-name').textContent = name.toUpperCase().slice(0, 18);
  document.getElementById('loc-type').textContent = (data.type || data.class || '---').toUpperCase();
  document.getElementById('loc-region').textContent = (addr.state || addr.county || '---').toUpperCase().slice(0, 14);
  document.getElementById('loc-country').textContent = (addr.country || '---').toUpperCase().slice(0, 14);
}

// ── TILE MODE ──
function setMode(mode) {
  if (!TILES[mode]) return;
  currentMode = mode;
  map.removeLayer(tileLayer);
  tileLayer = L.tileLayer(TILES[mode].url, {
    attribution: TILES[mode].attr,
    maxZoom: 19
  }).addTo(map);
  document.querySelectorAll('.mode-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.mode === mode);
  });
  log('TILE MODE: ' + mode.toUpperCase(), 'ok');
}

// ── MARKERS ──
function dropMarker() {
  const center = map.getCenter();
  const id = Date.now();
  const label = 'MRK-' + markers.length.toString().padStart(3, '0');

  const icon = L.divIcon({
    className: '',
    html: `<div class="retro-marker">▲</div>`,
    iconSize: [20, 20],
    iconAnchor: [10, 20]
  });

  const m = L.marker([center.lat, center.lng], { icon })
    .addTo(map)
    .bindPopup(`<b>${label}</b><br>${center.lat.toFixed(4)}, ${center.lng.toFixed(4)}`);

  markers.push({ id, label, lat: center.lat, lng: center.lng, leaflet: m });
  renderMarkersList();
  log('MARKER DROPPED: ' + label, 'ok');
}

function renderMarkersList() {
  const list = document.getElementById('markers-list');
  if (markers.length === 0) {
    list.innerHTML = '<div class="empty-msg">NO MARKERS SET</div>';
    return;
  }
  list.innerHTML = markers.map(mk => `
    <div class="marker-item" data-id="${mk.id}">
      <span onclick="flyToMarker(${mk.id})">▲ ${mk.label}</span>
      <button class="marker-del" onclick="removeMarker(${mk.id})">[X]</button>
    </div>
  `).join('');
}

function flyToMarker(id) {
  const mk = markers.find(m => m.id === id);
  if (mk) map.setView([mk.lat, mk.lng], 14);
}

function removeMarker(id) {
  const idx = markers.findIndex(m => m.id === id);
  if (idx === -1) return;
  map.removeLayer(markers[idx].leaflet);
  markers.splice(idx, 1);
  renderMarkersList();
  log('MARKER REMOVED', 'warn');
}

// ── MEASURE ──
function toggleMeasure() {
  measuring = !measuring;
  const btn = document.getElementById('measure-btn');
  const modeEl = document.getElementById('measure-mode');

  if (measuring) {
    measurePoints = [];
    if (measureLine) { map.removeLayer(measureLine); measureLine = null; }
    document.getElementById('measure-dist').textContent = '0.00 km';
    modeEl.textContent = 'ACTIVE';
    btn.textContent = '[STOP]';
    log('MEASURE MODE ON — CLICK MAP', 'warn');
  } else {
    modeEl.textContent = 'OFF';
    btn.textContent = '[MEASURE]';
    log('MEASURE MODE OFF', '');
  }
}

function updateMeasure() {
  if (measureLine) map.removeLayer(measureLine);
  if (measurePoints.length < 2) return;

  measureLine = L.polyline(measurePoints, {
    color: '#ffb000', weight: 2, dashArray: '6,4', opacity: 0.8
  }).addTo(map);

  let total = 0;
  for (let i = 1; i < measurePoints.length; i++) {
    total += measurePoints[i - 1].distanceTo(measurePoints[i]);
  }
  const km = (total / 1000).toFixed(2);
  document.getElementById('measure-dist').textContent = km + ' km';
  log('DISTANCE: ' + km + ' KM', 'ok');
}

// ── GEOLOCATION ──
function locateMe() {
  log('ACQUIRING GPS SIGNAL...', 'warn');
  document.getElementById('status-text').textContent = 'LOCATING...';
  navigator.geolocation.getCurrentPosition(
    pos => {
      const { latitude: lat, longitude: lng } = pos.coords;
      map.setView([lat, lng], 14);
      updateCoords({ lat, lng });
      reverseGeocode({ lat, lng });
      log('GPS LOCK: ' + lat.toFixed(4) + ', ' + lng.toFixed(4), 'ok');
      document.getElementById('status-text').textContent = 'SYSTEM ONLINE';
    },
    () => {
      log('GPS SIGNAL LOST', 'err');
      document.getElementById('status-text').textContent = 'SYSTEM ONLINE';
    }
  );
}

// ── LOG ──
function log(msg, type = '') {
  const logEl = document.getElementById('system-log');
  const ts = new Date().toLocaleTimeString('en-GB', { hour12: false });
  const entry = document.createElement('div');
  entry.className = 'log-entry ' + type;
  entry.textContent = `[${ts}] ${msg}`;
  logEl.appendChild(entry);
  logEl.scrollTop = logEl.scrollHeight;
  // keep max 30 entries
  while (logEl.children.length > 30) logEl.removeChild(logEl.firstChild);
}

// ── CLOCK ──
function startClock() {
  function tick() {
    const now = new Date();
    document.getElementById('clock').textContent =
      now.toLocaleTimeString('en-GB', { hour12: false });
    document.getElementById('date-display').textContent =
      now.getFullYear() + '/' +
      String(now.getMonth() + 1).padStart(2, '0') + '/' +
      String(now.getDate()).padStart(2, '0');
  }
  tick();
  setInterval(tick, 1000);
}

// ── FAKE LATENCY ──
function startLatencyFaker() {
  setInterval(() => {
    const ms = Math.floor(Math.random() * 40 + 10);
    document.getElementById('latency').textContent = ms;
    const kb = Math.floor(tilesLoaded * 18.4);
    document.getElementById('mem-usage').textContent = kb;
  }, 2000);
}

// ── ROUTING ──
async function geocodePlace(query) {
  const res = await fetch(
    `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(query)}&format=json&limit=1`,
    { headers: { 'Accept-Language': 'en' } }
  );
  const data = await res.json();
  if (!data.length) return null;
  return { lat: parseFloat(data[0].lat), lng: parseFloat(data[0].lon), name: data[0].display_name.split(',')[0] };
}

async function findRoute() {
  const fromVal = document.getElementById('route-from').value.trim();
  const toVal   = document.getElementById('route-to').value.trim();
  if (!fromVal || !toVal) { log('ENTER ORIGIN AND DESTINATION', 'warn'); return; }

  log('CALCULATING ROUTE...', 'warn');
  document.getElementById('status-text').textContent = 'ROUTING...';

  try {
    const [from, to] = await Promise.all([geocodePlace(fromVal), geocodePlace(toVal)]);
    if (!from) { log('ORIGIN NOT FOUND: ' + fromVal.toUpperCase(), 'err'); document.getElementById('status-text').textContent = 'SYSTEM ONLINE'; return; }
    if (!to)   { log('DESTINATION NOT FOUND: ' + toVal.toUpperCase(), 'err'); document.getElementById('status-text').textContent = 'SYSTEM ONLINE'; return; }

    // OSRM public routing API
    const url = `https://router.project-osrm.org/route/v1/driving/${from.lng},${from.lat};${to.lng},${to.lat}?overview=full&geometries=geojson`;
    const res = await fetch(url);
    const data = await res.json();

    if (data.code !== 'Ok' || !data.routes.length) {
      log('NO ROUTE FOUND', 'err');
      document.getElementById('status-text').textContent = 'SYSTEM ONLINE';
      return;
    }

    const route = data.routes[0];
    const coords = route.geometry.coordinates.map(c => [c[1], c[0]]);
    const distKm = (route.distance / 1000).toFixed(1);
    const durMin = Math.round(route.duration / 60);
    const hours  = Math.floor(durMin / 60);
    const mins   = durMin % 60;
    const durStr = hours > 0 ? `${hours}H ${mins}M` : `${mins}M`;

    if (routeLayer) map.removeLayer(routeLayer);
    routeLayer = L.polyline(coords, {
      color: '#ffb000', weight: 3, opacity: 0.9, dashArray: '8,4'
    }).addTo(map);

    map.fitBounds(routeLayer.getBounds(), { padding: [30, 30] });

    // Drop start/end markers
    const iconFrom = L.divIcon({ className: '', html: '<div class="retro-marker" style="color:#00ff41">▲</div>', iconSize: [20,20], iconAnchor: [10,20] });
    const iconTo   = L.divIcon({ className: '', html: '<div class="retro-marker" style="color:#ff3c3c">▲</div>', iconSize: [20,20], iconAnchor: [10,20] });
    if (routeFrom) map.removeLayer(routeFrom);
    if (routeTo)   map.removeLayer(routeTo);
    routeFrom = L.marker([from.lat, from.lng], { icon: iconFrom }).addTo(map).bindPopup(`ORIGIN: ${from.name.toUpperCase()}`);
    routeTo   = L.marker([to.lat,   to.lng],   { icon: iconTo   }).addTo(map).bindPopup(`DEST: ${to.name.toUpperCase()}`);

    document.getElementById('route-result').textContent =
      `DIST: ${distKm} KM  |  ETA: ${durStr}`;
    log(`ROUTE OK: ${distKm}KM / ${durStr}`, 'ok');
    document.getElementById('status-text').textContent = 'SYSTEM ONLINE';
  } catch (e) {
    log('ROUTING ERROR: ' + e.message, 'err');
    document.getElementById('status-text').textContent = 'SYSTEM ONLINE';
  }
}

function clearRoute() {
  if (routeLayer) { map.removeLayer(routeLayer); routeLayer = null; }
  if (routeFrom)  { map.removeLayer(routeFrom);  routeFrom  = null; }
  if (routeTo)    { map.removeLayer(routeTo);     routeTo    = null; }
  document.getElementById('route-from').value = '';
  document.getElementById('route-to').value   = '';
  document.getElementById('route-result').textContent = '';
  log('ROUTE CLEARED', '');
}

// ── WIRE UP BUTTONS ──
function bindUI() {
  document.getElementById('search-btn').addEventListener('click', () => {
    search(document.getElementById('search-input').value);
  });

  document.getElementById('search-input').addEventListener('keydown', e => {
    if (e.key === 'Enter') search(e.target.value);
  });

  document.getElementById('locate-btn').addEventListener('click', locateMe);
  document.getElementById('drop-marker-btn').addEventListener('click', dropMarker);
  document.getElementById('measure-btn').addEventListener('click', toggleMeasure);
  document.getElementById('route-btn').addEventListener('click', findRoute);
  document.getElementById('route-clear-btn').addEventListener('click', clearRoute);
  document.getElementById('route-from').addEventListener('keydown', e => { if (e.key === 'Enter') findRoute(); });
  document.getElementById('route-to').addEventListener('keydown', e => { if (e.key === 'Enter') findRoute(); });

  document.querySelectorAll('.mode-btn').forEach(btn => {
    btn.addEventListener('click', () => setMode(btn.dataset.mode));
  });

  document.querySelectorAll('.quick-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const lat = parseFloat(btn.dataset.lat);
      const lng = parseFloat(btn.dataset.lng);
      map.setView([lat, lng], 12);
      updateCoords({ lat, lng });
      log('QUICK JUMP: ' + btn.dataset.name, 'ok');
    });
  });
}

// ── BOOT & LAUNCH ──
runBoot(() => {
  document.getElementById('boot-screen').classList.add('hidden');
  document.getElementById('app').classList.remove('hidden');
  initMap();
  bindUI();
  startClock();
  startLatencyFaker();
});
