// Twee-beelden-print · app (eigen code, tech demo 27). Alles draait in de browser.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { DEFAULTS, LIMITS, layout, buildMeshes, checkClosed, toMask, toSTL, to3MF, zipStore, COLORS } from './geometry.js';

const $ = (id) => document.getElementById(id);
const st = { slots: [null, null], busy: false, builds: 0, ready: false, error: null, result: null };
window.__tb = st;
const say = (msg, cls = '') => { const s = $('status'); s.textContent = msg; s.className = 'status ' + cls; };
const fmt = (x, d = 1) => Number(x).toLocaleString('nl-NL', { minimumFractionDigits: d, maximumFractionDigits: d });

// ---------- foto's inlezen (JPG, PNG, WebP, HEIC; ook bestanden zonder MIME-type) ----------
function loadScript(src) { return new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('laden mislukt: ' + src)); document.head.appendChild(s); }); }
async function sniffHeic(file) {
  try { const b = new Uint8Array(await file.slice(0, 16).arrayBuffer()); const t = String.fromCharCode(...b.slice(4, 12)); return t.startsWith('ftyp') && /^(heic|heix|hevc|hevx|heim|heis|mif1|msf1|avif)$/.test(t.slice(4)) && t.slice(4) !== 'avif'; } catch { return false; }
}
async function decodeBlob(blob) {
  if (window.createImageBitmap) { try { return await createImageBitmap(blob, { imageOrientation: 'from-image' }); } catch { /* val terug op <img> */ } }
  return await new Promise((res, rej) => { const u = URL.createObjectURL(blob); const im = new Image(); im.onload = () => { URL.revokeObjectURL(u); res(im); }; im.onerror = () => { URL.revokeObjectURL(u); rej(new Error('kan niet lezen')); }; im.src = u; });
}
function toCanvas(img, max = 1600) {
  const w = img.width || img.naturalWidth, h = img.height || img.naturalHeight; const s = Math.min(1, max / Math.max(w, h));
  const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * s)); c.height = Math.max(1, Math.round(h * s));
  const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height); return c;
}
async function fileToCanvas(file) {
  const name = file.name || 'foto';
  const isHeic = /hei[cf]/i.test(file.type) || /\.(heic|heif)$/i.test(name) || ((!file.type || file.type === 'application/octet-stream') && await sniffHeic(file));
  if (!isHeic && file.type && !/^image\//.test(file.type) && file.type !== 'application/octet-stream') throw new Error('Dit is geen afbeelding: ' + name);
  try { return toCanvas(await decodeBlob(file)); } catch (e) { if (!isHeic) throw new Error('Deze foto kon niet gelezen worden (' + name + '). Probeer een JPG, PNG of HEIC.'); }
  say('HEIC-foto wordt omgezet…');
  try {
    if (!window.heic2any) await loadScript('https://cdn.jsdelivr.net/npm/heic2any@0.0.4/dist/heic2any.min.js');
    let out = await window.heic2any({ blob: file, toType: 'image/jpeg', quality: 0.92 }); if (Array.isArray(out)) out = out[0];
    return toCanvas(await decodeBlob(out));
  } catch (e) {
    throw new Error('Deze HEIC-foto kon niet worden omgezet. Kies hem via de Foto\u2019s-app (dan wordt het een JPG) of zet hem eerst om naar JPG.');
  }
}
async function setSlot(i, file) {
  try { const c = await fileToCanvas(file); st.slots[i] = { canvas: c, name: file.name || 'foto', zoom: 1, px: 0, py: 0, flip: false, invert: false }; syncSlotUI(i); say('Beeld ' + (i ? 'rechts' : 'links') + ': ' + (file.name || 'foto') + ' geladen.', 'ok'); schedule(); return true; }
  catch (e) { say(e.message, 'err'); return false; }
}

// ---------- voorbeeldplaatjes (zelf getekend, vrij van rechten) ----------
function makeSample(k) {
  const S = 1200; const c = document.createElement('canvas'); c.width = S; c.height = S; const x = c.getContext('2d');
  if (k === 0) { // zon boven bergen
    const g = x.createLinearGradient(0, 0, 0, S); g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#d9d9d9'); x.fillStyle = g; x.fillRect(0, 0, S, S);
    x.fillStyle = '#111'; x.beginPath(); x.arc(840, 300, 170, 0, 7); x.fill();
    x.strokeStyle = '#111'; x.lineWidth = 34; x.lineCap = 'round';
    for (let a = 0; a < 12; a++) { const t = a * Math.PI / 6; x.beginPath(); x.moveTo(840 + Math.cos(t) * 215, 300 + Math.sin(t) * 215); x.lineTo(840 + Math.cos(t) * 285, 300 + Math.sin(t) * 285); x.stroke(); }
    x.fillStyle = '#222'; x.beginPath(); x.moveTo(-50, 1200); x.lineTo(380, 520); x.lineTo(640, 860); x.lineTo(820, 690); x.lineTo(1250, 1200); x.fill();
    x.fillStyle = '#fff'; x.beginPath(); x.moveTo(380, 520); x.lineTo(300, 650); x.lineTo(370, 620); x.lineTo(430, 670); x.lineTo(455, 615); x.fill();
  } else { // groot hart met sterretjes
    x.fillStyle = '#fff'; x.fillRect(0, 0, S, S);
    x.fillStyle = '#111'; x.beginPath(); x.moveTo(600, 1020);
    x.bezierCurveTo(140, 700, 120, 330, 380, 260); x.bezierCurveTo(500, 230, 570, 300, 600, 380);
    x.bezierCurveTo(630, 300, 700, 230, 820, 260); x.bezierCurveTo(1080, 330, 1060, 700, 600, 1020); x.fill();
    const star = (cx, cy, r) => { x.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; x.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); } x.fill(); };
    star(170, 170, 110); star(1040, 1040, 100); star(1050, 150, 70);
  }
  return c;
}
function loadSamples() { for (let k = 0; k < 2; k++) { st.slots[k] = { canvas: makeSample(k), name: ['zon en bergen', 'hart met sterren'][k] + ' (voorbeeld)', zoom: 1, px: 0, py: 0, flip: false, invert: false }; syncSlotUI(k); } say('Voorbeeldplaatjes geladen. Kies je eigen foto\u2019s om ze te vervangen.', 'ok'); schedule(); }

// ---------- uitsnede -> grijswaarden per vakje ----------
const work = document.createElement('canvas'); const wctx = work.getContext('2d', { willReadFrequently: true });
function sampleGray(slot, L) {
  const SS = 4, w = L.n * SS, h = L.nr * SS; work.width = w; work.height = h;
  const iw = slot.canvas.width, ih = slot.canvas.height, A = L.fieldW / L.fieldH; // breedte/hoogte van het beeldveld
  let sw = iw, sh = iw / A; if (sh > ih) { sh = ih; sw = ih * A; } sw /= slot.zoom; sh /= slot.zoom;
  const sx = (iw - sw) * (0.5 + slot.px / 2), sy = (ih - sh) * (0.5 + slot.py / 2);
  wctx.save(); wctx.fillStyle = '#fff'; wctx.fillRect(0, 0, w, h); wctx.imageSmoothingEnabled = true; wctx.imageSmoothingQuality = 'high';
  if (slot.flip) { wctx.translate(w, 0); wctx.scale(-1, 1); }
  wctx.drawImage(slot.canvas, sx, sy, sw, sh, 0, 0, w, h); wctx.restore();
  const d = wctx.getImageData(0, 0, w, h).data; const g = new Float32Array(L.n * L.nr);
  for (let k = 0; k < L.n; k++) for (let r = 0; r < L.nr; r++) {
    let s = 0; for (let yy = 0; yy < SS; yy++) for (let xx = 0; xx < SS; xx++) { const p = ((r * SS + yy) * w + k * SS + xx) * 4; s += 0.299 * d[p] + 0.587 * d[p + 1] + 0.114 * d[p + 2]; }
    g[k * L.nr + r] = s / (SS * SS);
  }
  return g;
}

// ---------- instellingen ----------
function opts() {
  return { width: +$('width').value, aspect: +$('aspect').value, pitch: +$('pitch').value, angle: +$('angle').value, base: +$('base').value,
    dither: $('mode').value === 'dither', threshold: +$('thr').value, contrast: +$('contrast').value, exW: +$('exW').value, exB: +$('exB').value };
}
function syncLabels() {
  $('widthV').textContent = $('width').value + ' mm'; $('pitchV').textContent = fmt($('pitch').value) + ' mm'; $('angleV').textContent = $('angle').value + '°';
  $('baseV').textContent = fmt($('base').value) + ' mm'; $('thrV').textContent = $('thr').value; $('contrastV').textContent = $('contrast').value;
  for (const i of [0, 1]) $('zoomV' + i).textContent = fmt($('zoom' + i).value, 2) + '×';
}

// ---------- miniaturen (laten zien wat er geprint wordt; slepen = verschuiven) ----------
function drawThumb(i, mask, L) {
  const cv = $('thumb' + i), ctx = cv.getContext('2d'); const Wp = L.n * L.pitch, Hp = L.nr * L.rh;
  const maxW = cv.clientWidth || 300; const s = Math.min(maxW / Wp, 260 / Hp);
  cv.width = Math.round(Wp * s); cv.height = Math.round(Hp * s);
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cv.width, cv.height);
  if (!mask) { ctx.fillStyle = '#888'; ctx.font = '14px system-ui'; ctx.fillText('Nog geen foto', 10, 24); return; }
  ctx.fillStyle = '#111';
  for (let k = 0; k < L.n; k++) for (let r = 0; r < L.nr; r++) if (mask[k * L.nr + r]) { const x0 = Math.round(k * L.pitch * s), y0 = Math.round(r * L.rh * s); ctx.fillRect(x0, y0, Math.round((k + 1) * L.pitch * s) - x0, Math.round((r + 1) * L.rh * s) - y0); }
}
function syncSlotUI(i) { const s = st.slots[i]; $('name' + i).textContent = s ? s.name : 'nog geen foto'; if (s) { $('zoom' + i).value = s.zoom; $('flip' + i).checked = s.flip; $('inv' + i).checked = s.invert; } syncLabels(); }
for (const i of [0, 1]) {
  $('file' + i).addEventListener('change', (e) => { const f = e.target.files && e.target.files[0]; if (f) setSlot(i, f); e.target.value = ''; });
  const card = $('slot' + i);
  card.addEventListener('dragover', (e) => { e.preventDefault(); card.classList.add('drop'); });
  card.addEventListener('dragleave', () => card.classList.remove('drop'));
  card.addEventListener('drop', (e) => { e.preventDefault(); card.classList.remove('drop'); const f = e.dataTransfer.files && e.dataTransfer.files[0]; if (f) setSlot(i, f); });
  $('zoom' + i).addEventListener('input', () => { if (st.slots[i]) { st.slots[i].zoom = +$('zoom' + i).value; syncLabels(); schedule(); } });
  $('flip' + i).addEventListener('change', () => { if (st.slots[i]) { st.slots[i].flip = $('flip' + i).checked; schedule(); } });
  $('inv' + i).addEventListener('change', () => { if (st.slots[i]) { st.slots[i].invert = $('inv' + i).checked; schedule(); } });
  $('center' + i).addEventListener('click', () => { const s = st.slots[i]; if (s) { s.zoom = 1; s.px = 0; s.py = 0; syncSlotUI(i); schedule(); } });
  const th = $('thumb' + i); let drag = null;
  th.addEventListener('pointerdown', (e) => { if (!st.slots[i]) return; drag = { x: e.clientX, y: e.clientY, px: st.slots[i].px, py: st.slots[i].py }; th.setPointerCapture(e.pointerId); });
  th.addEventListener('pointermove', (e) => { if (!drag) return; const s = st.slots[i]; const k = 2 / Math.max(60, th.clientWidth) * 1.2;
    s.px = Math.max(-1, Math.min(1, drag.px - (e.clientX - drag.x) * k * (s.flip ? -1 : 1))); s.py = Math.max(-1, Math.min(1, drag.py - (e.clientY - drag.y) * k)); schedule(40); });
  th.addEventListener('pointerup', () => { drag = null; });
  th.addEventListener('wheel', (e) => { const s = st.slots[i]; if (!s) return; e.preventDefault(); s.zoom = Math.max(1, Math.min(4, s.zoom * (e.deltaY < 0 ? 1.08 : 1 / 1.08))); syncSlotUI(i); schedule(40); }, { passive: false });
}
$('swap').onclick = () => { st.slots.reverse(); syncSlotUI(0); syncSlotUI(1); schedule(); };
$('samples').onclick = loadSamples;
for (const id of ['width', 'aspect', 'pitch', 'angle', 'base', 'mode', 'thr', 'contrast', 'exW', 'exB']) $(id).addEventListener('input', () => { syncLabels(); schedule(); });

// ---------- 3D-voorbeeld ----------
const viewer = $('viewer');
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); viewer.appendChild(renderer.domElement);
const scene = new THREE.Scene(); scene.background = new THREE.Color('#e9edf5');
const camera = new THREE.PerspectiveCamera(30, 1, 1, 5000); scene.add(camera);
scene.add(new THREE.HemisphereLight(0xffffff, 0x8890a0, 1.4));
const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(0.3, 0.6, 1); camera.add(key);
const controls = new OrbitControls(camera, renderer.domElement); controls.enableDamping = true;
const group = new THREE.Group(); scene.add(group);
const matW = new THREE.MeshStandardMaterial({ color: COLORS.white, roughness: 0.85, metalness: 0, flatShading: true });
const matB = new THREE.MeshStandardMaterial({ color: COLORS.black, roughness: 0.7, metalness: 0, flatShading: true });
let dist = 300, wobble = false;
function geom(m) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(m.pos, 3)); g.setIndex(new THREE.BufferAttribute(m.idx, 1)); const ng = g.toNonIndexed(); ng.computeVertexNormals(); g.dispose(); return ng; }
function showMeshes(L, M) {
  for (const ch of [...group.children]) { ch.geometry.dispose(); group.remove(ch); }
  group.add(new THREE.Mesh(geom(M.white), matW)); if (M.black.idx.length) group.add(new THREE.Mesh(geom(M.black), matB));
  group.position.set(-L.W / 2, -L.H / 2, -L.zHigh / 2);
  const nd = Math.max(L.W, L.H) / 2 / Math.tan(15 * Math.PI / 180) * 1.2; const first = !st.builds; dist = nd;
  if (first) setView(0);
}
function setView(deg) { const a = deg * Math.PI / 180; camera.position.set(Math.sin(a) * dist, 0, Math.cos(a) * dist); camera.up.set(0, 1, 0); controls.target.set(0, 0, 0); camera.lookAt(0, 0, 0); controls.update(); $('tilt').value = deg; $('tiltV').textContent = deg + '°'; }
$('vL').onclick = () => { wobble = false; $('wob').checked = false; setView(-45); };
$('v0').onclick = () => { wobble = false; $('wob').checked = false; setView(0); };
$('vR').onclick = () => { wobble = false; $('wob').checked = false; setView(45); };
$('tilt').addEventListener('input', () => { wobble = false; $('wob').checked = false; setView(+$('tilt').value); });
$('wob').addEventListener('change', () => { wobble = $('wob').checked; });
function resize() { const w = viewer.clientWidth, h = viewer.clientHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
new ResizeObserver(resize).observe(viewer); resize();
const t0 = performance.now();
renderer.setAnimationLoop(() => { if (wobble) { const d = Math.round(Math.sin((performance.now() - t0) / 1100) * 50); setView(d); } controls.update(); renderer.render(scene, camera); });

// Aanzicht als plaatje (orthografisch, voor tests en controle): hoek in graden, negatief = van links
st.renderView = (deg, px = 600) => {
  const L = st.result && st.result.L; if (!L) return null;
  const a = deg * Math.PI / 180; const hw = (L.W / 2) * Math.cos(Math.abs(a)) + L.zHigh * Math.sin(Math.abs(a)) + 1, hh = L.H / 2 + 1;
  const cam = new THREE.OrthographicCamera(-hw, hw, hh, -hh, 1, 5000); cam.position.set(Math.sin(a) * 1000, 0, Math.cos(a) * 1000); cam.lookAt(0, 0, 0);
  const l2 = new THREE.DirectionalLight(0xffffff, 1.6); l2.position.set(0.3, 0.6, 1); cam.add(l2); scene.add(cam);
  const w = px, h = Math.round(px * hh / hw); const r2 = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r2.setSize(w, h, false);
  r2.render(scene, cam); const url = r2.domElement.toDataURL('image/png'); r2.dispose(); scene.remove(cam); return url;
};

// ---------- opbouwen ----------
let timer = null;
function schedule(ms = 150) { clearTimeout(timer); st.busy = true; timer = setTimeout(rebuild, ms); }
function setDl(on) { for (const id of ['dl3mf', 'dlW', 'dlB', 'dlZip']) $(id).disabled = !on; }
async function rebuild() {
  st.busy = true; st.error = null;
  try {
    const o = opts(); const L = layout(o);
    const masks = st.slots.map((s) => s ? toMask(sampleGray(s, L), L.n, L.nr, { threshold: o.threshold, contrast: o.contrast, dither: o.dither, invert: s.invert }) : null);
    drawThumb(0, masks[0], L); drawThumb(1, masks[1], L);
    $('dims').textContent = 'Print ' + fmt(L.W, 0) + ' × ' + fmt(L.H, 0) + ' mm · ' + L.n + ' ribbels × ' + L.nr + ' vakjes per beeld';
    if (!masks[0] || !masks[1]) { setDl(false); st.result = null; say('Kies twee foto\u2019s (of klik op Voorbeeldplaatjes).'); st.busy = false; return; }
    const M = buildMeshes(L, masks[0], masks[1]);
    const cw = checkClosed(M.white), cb = M.black.idx.length ? checkClosed(M.black) : { ok: true, tris: 0, volume: 0 };
    st.result = { L, M, masks, o, check: { white: cw, black: cb } };
    showMeshes(L, M); st.builds++;
    const warn = [...L.warn];
    if (o.exW === o.exB) warn.push('Wit en zwart staan op dezelfde printkop; kies twee verschillende koppen.');
    const fill = (m) => m.reduce((s, v) => s + v, 0) / m.length;
    for (const [i, m] of masks.entries()) { const f = fill(m); if (f < 0.04) warn.push('Beeld ' + (i ? 'rechts' : 'links') + ' is bijna helemaal wit; verhoog de drempel of het contrast.'); if (f > 0.9) warn.push('Beeld ' + (i ? 'rechts' : 'links') + ' is bijna helemaal zwart; verlaag de drempel.'); }
    $('warns').innerHTML = warn.map((w) => '<li>' + w + '</li>').join('');
    const best = Math.round(90 - L.angle);
    $('info').innerHTML = 'Hoogte ' + fmt(L.zHigh) + ' mm (plaat ' + fmt(L.B) + ' mm) · ribbelafstand ' + fmt(L.pitch) + ' mm · vakje ' + fmt(L.cw) + ' × ' + fmt(L.rh) + ' mm · vlakken onder ' + Math.round(L.angle) + '°<br>' +
      'Beste kijkhoek: vanaf ongeveer ' + best + '° tot ' + Math.min(70, best + 25) + '° van links of rechts (recht ervoor zie je beide beelden door elkaar).<br>' +
      (cw.ok && cb.ok ? '<b class="okc">✓ Beide onderdelen zijn dicht (manifold)</b>' : '<b class="errc">Let op: controle mislukt</b>') + ' · wit ' + cw.tris.toLocaleString('nl-NL') + ' en zwart ' + cb.tris.toLocaleString('nl-NL') + ' driehoeken';
    setDl(cw.ok && cb.ok);
    say('Klaar. Draai het 3D-voorbeeld of klik op "Van links" en "Van rechts".', 'ok');
  } catch (e) { console.error(e); st.error = String(e && e.message || e); say('Er ging iets mis: ' + st.error, 'err'); setDl(false); }
  st.busy = false;
}

// ---------- downloaden ----------
function download(bytes, name, type) { const b = new Blob([bytes], { type }); const u = URL.createObjectURL(b); const a = document.createElement('a'); a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000); }
const base = () => 'twee-beelden-print_' + Math.round(st.result.L.W) + 'x' + Math.round(st.result.L.H) + 'mm';
st.exports = {
  threemf: () => to3MF(st.result.L, st.result.M, { extruderWhite: st.result.o.exW, extruderBlack: st.result.o.exB }),
  stlWhite: () => toSTL(st.result.M.white, 'wit'), stlBlack: () => toSTL(st.result.M.black, 'zwart'),
  zip: () => zipStore([[base() + '_1-wit.stl', toSTL(st.result.M.white, 'wit')], [base() + '_2-zwart.stl', toSTL(st.result.M.black, 'zwart')]]),
};
$('dl3mf').onclick = () => st.result && download(st.exports.threemf(), base() + '_U1.3mf', 'model/3mf');
$('dlW').onclick = () => st.result && download(st.exports.stlWhite(), base() + '_1-wit.stl', 'model/stl');
$('dlB').onclick = () => st.result && download(st.exports.stlBlack(), base() + '_2-zwart.stl', 'model/stl');
$('dlZip').onclick = () => st.result && download(st.exports.zip(), base() + '_stl.zip', 'application/zip');

// testhaakjes
st.set = (o) => { for (const [k, v] of Object.entries(o)) if ($(k)) $(k).value = v; syncLabels(); schedule(10); };
st.loadFile = (i, file) => setSlot(i, file);
st.setView = setView;

$('width').min = LIMITS.minW; $('width').max = LIMITS.maxW; $('pitch').min = LIMITS.minPitch; $('pitch').max = LIMITS.maxPitch;
syncLabels(); loadSamples(); st.ready = true;
