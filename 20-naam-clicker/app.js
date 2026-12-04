import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import ManifoldModule from 'https://cdn.jsdelivr.net/npm/manifold-3d@3.5.4/manifold.js';
import opentype from 'https://cdn.jsdelivr.net/npm/opentype.js@1.3.4/dist/opentype.module.js';
import { DEFAULTS, buildClicker, toSTL, to3MF, keySizes, jigTo3MF, omniSVG, DOCK_ICONS } from './geometry.js';

const $ = (id) => document.getElementById(id);
const nl = (x, d = 1) => Number(x).toLocaleString('nl-NL', { minimumFractionDigits: 0, maximumFractionDigits: d });
const cc = window.__cc = { ready: false, busy: false, info: null, error: null, builds: 0 };
let wasm = null, result = null, font = null; const fontCache = {};
const state = { layout: 'cirkel', orient: 'auto', capStyle: 'auto', label: 'verzonken', colors: 'gelijk', view: 'samen', dock: 'icons' };
const ROUND = ['cirkel', 'hart', 'ster', 'krans', 'wolk', 'bloem', 'controller'];
// kleuren die bij een vorm horen (T1 voet, T2 toets, T3 letter, T4 toets 2 / versiering)
const DEFCOLS = ['#ffffff', '#f4a6c9', '#7b2d8e', '#8fd3f4'];
const PRESETS = { krans: ['#ffffff', '#d62828', '#ffffff', '#2e8b57'], toetsenbord: ['#3a3f4b', '#f2f2f2', '#3a3f4b', '#f4a6c9'], huisje: ['#f6e7c8', '#ffffff', '#b23a48', '#b23a48'],
  gameboy: ['#c8c8c0', '#9bbc0f', '#1f2a10', '#3c3f45'], controller: ['#3a3d46', '#ffffff', '#3a3d46', '#e63946'], scrabble: ['#a8743f', '#f2e2b8', '#222222', '#d9c08c'],
  iphone: ['#1c1c1e', '#ff375f', '#ffffff', '#0a84ff'] };
const isRound = () => state.capStyle === 'auto' ? ROUND.includes(state.layout) : state.capStyle !== 'vierkant';

function setStatus(html, cls = '') { const s = $('status'); s.innerHTML = html; s.className = 'status ' + cls; }

// ---------- knoppen ----------
// iPhone-dock: per toets een pictogram kiezen
DEFAULTS.dockIcons.forEach((v, i) => { const s = document.createElement('select'); s.id = 'dockIcon' + i; s.title = 'Dock-toets ' + (i + 1);
  s.innerHTML = '<option value="leeg">▢ Leeg</option>' + Object.entries(DOCK_ICONS).map(([k, t]) => `<option value="${k}"${k === v ? ' selected' : ''}>${t}</option>`).join('');
  s.addEventListener('change', schedule); $('dockIcons').appendChild(s); });
for (const g of ['layout', 'orient', 'capStyle', 'label', 'colors', 'view', 'dock']) {
  $(g).addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    $(g).querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); state[g] = b.dataset.v;
    if (g === 'layout' && (PRESETS[b.dataset.v] || state.preset) && b.dataset.v !== state.preset) { // kleuren die bij de vorm horen (en weer terug)
      state.preset = PRESETS[b.dataset.v] ? b.dataset.v : null;
      const cols = PRESETS[b.dataset.v] || DEFCOLS;
      ['c1', 'c2', 'c3', 'c4'].forEach((id, i) => { $(id).value = cols[i]; mats[i].color.set(cols[i]); });
      // iPhone: app-icoontjes om en om in twee kleuren (en weer terug als je een andere vorm kiest)
      const wantAlt = b.dataset.v === 'iphone' ? 'omenom' : (state.autoAlt ? 'gelijk' : null); state.autoAlt = b.dataset.v === 'iphone';
      if (wantAlt) { state.colors = wantAlt; $('colors').querySelectorAll('button').forEach((x) => x.classList.toggle('on', x.dataset.v === wantAlt)); }
    }
    if (g === 'layout' || g === 'capStyle') { // toetsmaat passend bij ronde of vierkante toetsen
      const want = keySizes(isRound(), $('collar').checked).def; if (state.lastRound !== isRound()) { $('key').value = want; $('key').dispatchEvent(new Event('input')); } state.lastRound = isRound();
    }
    syncOff(); if (g === 'view') { if ((state.view === 'druk' ? 1 : 0) !== ((result && result.opts && result.opts.press) || 0)) schedule(); else show(result, true); } else if (g === 'colors') { show(result); } else schedule();
  });
}
const mm = (v) => nl(v, 2) + ' mm';
state.lastRound = true;
const sliders = { fillet: mm, key: (v) => mm(v) + (isRound() ? ' doorsnede' : ' breed') + ' (minimaal ' + nl(keySizes(isRound(), $('collar').checked).min, 1) + ')', textH: (v) => mm(v) + ' van de hoogste tot de laagste letterpunt', spacing: mm, arc: (v) => nl(v, 0) + '°', floor: mm, rim: mm,
  cut: (v) => mm(v) + ' (standaard 14)', plateT: (v) => mm(v) + ' (standaard 1,5)', holeTol: mm, stemTol: mm };
for (const [id, fmt] of Object.entries(sliders)) { const upd = () => { $(id + 'Val').textContent = fmt(+$(id).value); }; upd(); $(id).addEventListener('input', () => { upd(); schedule(); }); }
for (const id of ['upper', 'loop', 'fill', 'centerKey', 'pushHole', 'stand', 'spacebar', 'fillKeys', 'fillIcons', 'smooth']) $(id).addEventListener('change', () => { syncOff(); schedule(); });
$('collar').addEventListener('change', () => { $('key').value = keySizes(isRound(), $('collar').checked).def; $('key').dispatchEvent(new Event('input')); });
$('name').addEventListener('input', schedule);
for (const id of ['c1', 'c2', 'c3', 'c4']) $(id).addEventListener('input', () => { mats[+id[1] - 1].color.set($(id).value); });
function syncOff() {
  const L = state.layout;
  $('arcLabel').classList.toggle('off', L !== 'boog');
  $('fillLabel').classList.toggle('off', !['cirkel', 'hart'].includes(L)); $('centerLabel').classList.toggle('off', !['cirkel', 'hart', 'ster', 'wolk', 'bloem', 'huisje'].includes(L));
  $('spacebarLabel').classList.toggle('off', L !== 'toetsenbord'); $('fillKeysLabel').classList.toggle('off', L !== 'toetsenbord'); $('fillIconsLabel').classList.toggle('off', L !== 'iphone');
  $('standLabel').classList.toggle('off', L !== 'regenboog');
  $('dockBox').style.display = L === 'iphone' ? '' : 'none'; $('dockIcons').style.display = state.dock === 'icons' ? 'grid' : 'none';
  const sm = $('smooth').checked; $('omniBox').style.display = sm ? '' : 'none'; $('viewMal').style.display = sm ? '' : 'none'; if (!sm && state.view === 'mal') $('view').querySelector('[data-v="samen"]').click();
}
syncOff();

// ---------- lettertype ----------
async function loadFont(file) {
  if (fontCache[file]) return fontCache[file];
  const buf = await (await fetch(new URL('fonts/' + file, import.meta.url))).arrayBuffer();
  return (fontCache[file] = opentype.parse(buf));
}
$('fontFile').style.display = 'none';
$('font').addEventListener('change', async () => {
  if ($('font').value === 'eigen') { $('fontFile').click(); return; }
  font = await loadFont($('font').value); schedule();
});
$('fontFile').addEventListener('change', async () => {
  const f = $('fontFile').files[0]; if (!f) return;
  try { font = opentype.parse(await f.arrayBuffer()); fontCache.eigen = font; schedule(); }
  catch (e) { setStatus('Dit lettertype kan ik niet lezen: ' + e.message, 'err'); }
});

// ---------- three.js ----------
const viewer = $('viewer');
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setClearColor(0x000000, 0); renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
viewer.prepend(renderer.domElement);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(35, 1, 1, 4000);
const controls = new OrbitControls(camera, renderer.domElement); controls.enableDamping = true;
scene.add(new THREE.HemisphereLight(0xffffff, 0x8a7aa0, 1.5));
const sun = new THREE.DirectionalLight(0xffffff, 2.0); sun.position.set(60, 160, 90); scene.add(sun);
const sun2 = new THREE.DirectionalLight(0xffffff, 0.6); sun2.position.set(-80, 60, -60); scene.add(sun2);
const group = new THREE.Group(); group.rotation.x = -Math.PI / 2; scene.add(group);
const mats = ['c1', 'c2', 'c3', 'c4'].map((id) => new THREE.MeshStandardMaterial({ color: $(id).value, roughness: 0.5 }));
const matSw = new THREE.MeshStandardMaterial({ color: 0x9aa3b5, roughness: 0.6, transparent: true, opacity: 0.55 });
let meshes = [];
function geomFrom(m) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(m.pos, 3)); g.setIndex(new THREE.BufferAttribute(m.idx, 1));
  const flat = g.toNonIndexed(); flat.computeVertexNormals(); g.dispose(); return flat;
}
function fitView() {
  const box = new THREE.Box3().setFromObject(group); if (box.isEmpty()) return;
  const c = box.getCenter(new THREE.Vector3()); const s = box.getSize(new THREE.Vector3());
  const vf = THREE.MathUtils.degToRad(camera.fov) / 2, hf = Math.atan(Math.tan(vf) * camera.aspect);
  const d = Math.max(s.x / 2 / Math.tan(hf), s.z / 2 / Math.tan(vf) * 1.25, 30) * 1.2;
  controls.target.copy(c); camera.position.set(c.x, c.y + d * 0.8, c.z + d * 0.6); camera.near = d / 50; camera.far = d * 20; camera.updateProjectionMatrix(); controls.update();
}
function resize() { const w = viewer.clientWidth, h = viewer.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); if (meshes.length) fitView(); }
new ResizeObserver(resize).observe(viewer); resize();
(function loop() { requestAnimationFrame(loop); controls.update(); renderer.render(scene, camera); })();
let lastView = null;
function show(r, refit = false) {
  if (!r) return;
  for (const m of meshes) { group.remove(m); m.geometry.dispose(); } meshes = [];
  const alt = state.colors === 'omenom';
  const add = (m, mat) => { if (m) meshes.push(new THREE.Mesh(geomFrom(m), mat)); };
  if (state.view === 'samen' || state.view === 'onder' || state.view === 'druk') {
    add(r.base, mats[0]); for (const e of r.deco.extra || []) add(e.mesh, mats[e.ex - 1]); add(r.deco.leaves, mats[3]); add(r.deco.berries, mats[1]); add(r.switches, matSw); r.assembled.forEach((a, i) => { add(a.body, mats[alt && i % 2 ? 3 : 1]); add(a.letter, mats[2]); });
  } else if (state.view === 'mal') {
    if (r.omni) add(r.omni.jig, mats[0]);
  } else if (state.view === 'toets') {
    add(r.capPreview.body, mats[1]); add(r.capPreview.letter, mats[2]); add(r.capPreview.sw, matSw); add(r.capPreview.collar, mats[0]);
  } else {
    add(r.plate.base, mats[0]); for (const e of r.plate.extra || []) add(e.mesh, mats[e.ex - 1]); add(r.plate.leaves, mats[3]); add(r.plate.berries, mats[1]); add(r.plate.stand, mats[0]); r.plate.caps.forEach((a, i) => { add(a.body, mats[alt && i % 2 ? 3 : 1]); add(a.letter, mats[2]); });
  }
  group.position.set(0, 0, 0);
  group.rotation.x = state.view === 'onder' ? Math.PI / 2 : -Math.PI / 2;
  group.add(...meshes);
  if (state.view === 'plaat') { // printbed tonen
    const bed = new THREE.Mesh(new THREE.PlaneGeometry(270, 270), new THREE.MeshBasicMaterial({ color: 0xd9dde8, transparent: true, opacity: 0.7 }));
    bed.position.set(135, 135, -0.05); bed.geometry = bed.geometry; meshes.push(bed); group.add(bed);
  }
  if (refit || lastView !== state.view + state.layout) fitView(); else fitView();
  lastView = state.view + state.layout;
}

// ---------- opbouwen ----------
function opts() {
  const o = { name: $('name').value, layout: state.layout, orient: state.orient, capStyle: state.capStyle, label: state.label, colors: state.colors, upper: $('upper').checked };
  for (const k of ['key', 'textH', 'spacing', 'arc', 'floor', 'rim', 'fillet', 'cut', 'plateT', 'holeTol', 'stemTol']) o[k] = +$(k).value;
  for (const k of ['loop', 'fill', 'centerKey', 'pushHole', 'stand', 'collar', 'spacebar', 'fillKeys', 'fillIcons', 'smooth']) o[k] = $(k).checked;
  o.press = state.view === 'druk' ? 1 : 0;
  o.dock = state.dock; o.dockIcons = DEFAULTS.dockIcons.map((_, i) => $('dockIcon' + i).value);
  o.sw = $('sw').value; if (o.layout === 'test') { o.loop = false; }
  return o;
}
let timer = null, pending = false;
function schedule() { clearTimeout(timer); timer = setTimeout(rebuild, 150); }
async function rebuild() {
  if (!wasm || !font) return;
  if (cc.busy) { pending = true; return; }
  cc.busy = true; $('busy').style.display = 'block';
  await new Promise((r) => setTimeout(r, 0));
  try {
    const t0 = performance.now();
    const r = buildClicker(wasm, font, opts());
    result = r; cc.info = r.info; cc.error = null; cc.builds++;
    show(r);
    if (r.info.phone) DEFAULTS.dockIcons.forEach((_, j) => { $('dockIcon' + j).style.display = j < r.info.phone.cols ? '' : 'none'; });
    const i = r.info; const b = i.baseSize;
    const g = (v) => nl(v, 0) + ' g';
    $('info').innerHTML = `<b>${i.letters} letters</b> → <b>${i.switches} MX-schakelaars</b> en <b>${i.keycaps} toetsen</b>${i.center ? ' (1 hartjestoets' + (i.layout === 'huisje' ? ' in het dak' : ' in het midden') + ')' : ''}${i.blanks ? ` (waarvan ${i.blanks} lege toets${i.blanks > 1 ? 'en' : ''})` : ''}` +
      `<table>` + (i.phone ? `<tr><td>${i.phone.ipad ? 'iPad' : 'iPhone'}</td><td><b>${nl(i.phone.size[0], 0)} × ${nl(i.phone.size[1], 0)} mm</b> (${i.phone.cols} kolommen, ${i.phone.rows} rij${i.phone.rows > 1 ? 'en' : ''}${i.phone.dock ? ' + dock' : ''})${i.phone.ipad ? ' · meer dan 16 letters, dus een iPad' : ''}</td></tr>` : '') + `<tr><td>Voet</td><td><b>${nl(b[0])} × ${nl(b[1])} × ${nl(b[2])} mm</b></td></tr>` +
      (i.standSize ? `<tr><td>Standaard</td><td>${nl(i.standSize[0])} × ${nl(i.standSize[1])} × ${nl(i.standSize[2])} mm</td></tr>` : '') +
      `<tr><td>Toets</td><td>${{ bol: 'rond bol', schaal: 'rond schaal', vierkant: 'vierkant zacht' }[i.style]}, ${i.round ? 'Ø' + nl(i.capSize[0]) : nl(i.capSize[0]) + ' × ' + nl(i.capSize[1])} mm, ${nl(i.capSize[2])} mm hoog · letters ${nl(i.textMM)} mm</td></tr>` +
      `<tr><td>In elkaar</td><td>${nl(i.assembledH)} mm hoog</td></tr>` +
      `<tr><td>Filament (massief, echt minder)</td><td>voet ${g(i.grams.base)} · toetsen ${g(i.grams.caps)} · letters ${nl(i.grams.letters, 1)} g</td></tr></table>` +
      (i.warn.length ? '<div style="color:#b5651d;margin-top:6px">⚠ ' + i.warn.join('<br>⚠ ') + '</div>' : '');
    const ok = i.ok && i.fitsBase;
    setStatus((ok ? '<b>✔ printklaar</b>: elk onderdeel is één dicht, waterdicht geheel' + (i.fitsBed ? ' en alles past op één printbed' : '') : '⚠ niet helemaal in orde: ' + (i.fitsBase ? 'een onderdeel is niet dicht' : 'de voet is groter dan het printbed (270 mm)')) +
      ` <span style="opacity:.6">· ${Math.round(performance.now() - t0)} ms</span>`, ok ? 'ok' : 'err');
    for (const id of ['dl3mf', 'dlBase', 'dlCaps', 'dlLetters']) $(id).disabled = false;
    $('dlLetters').disabled = !r.plate.caps.some((c) => c.letter);
    if (r.omni) { const O = r.omni; $('omniInfo').innerHTML = `Mal <b>${nl(O.W)} × ${nl(O.H)} × ${nl(O.T)} mm</b> met ${O.pockets.length} vakjes (${O.cols} × ${O.rows}). De bovenkant van de toetsen ligt in de mal op <b>${nl(O.capTop)} mm</b> hoogte. Printvel ${nl(O.W)} × ${nl(O.H)} mm.`; }
  } catch (e) {
    console.warn(e); cc.error = String(e.message || e);
    setStatus('Dit lukte niet: ' + cc.error, 'err');
  } finally {
    cc.busy = false; $('busy').style.display = 'none';
    if (pending) { pending = false; schedule(); }
  }
}

function fileBase() { return 'naam-clicker-' + ($('name').value || 'naam').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase() + '-' + state.layout; }
function download(bytes, name, type) {
  const url = URL.createObjectURL(new Blob([bytes], { type })); const a = document.createElement('a');
  a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 5000);
}
const colorsNow = () => ['c1', 'c2', 'c3', 'c4'].map((id) => $(id).value.toUpperCase());
cc.threemf = () => to3MF(result, fileBase(), colorsNow());
cc.stl = (what) => toSTL(what === 'base' ? [result.plate.base, result.plate.stand, result.plate.leaves, result.plate.berries, ...(result.plate.extra || []).map((e) => e.mesh)] : result.plate.caps.map((c) => (what === 'caps' ? c.body : c.letter)), fileBase());
cc.side = (elev = 4) => { // voor tests: camera laag van opzij
  const box = new THREE.Box3().setFromObject(group); const c = box.getCenter(new THREE.Vector3()); const sz = box.getSize(new THREE.Vector3());
  const d = Math.max(sz.x, sz.y * 2.2) * 1.25; const e = elev * Math.PI / 180;
  controls.target.copy(c); camera.position.set(c.x, c.y + d * Math.sin(e), c.z + d * Math.cos(e)); camera.near = d / 50; camera.far = d * 20; camera.updateProjectionMatrix(); controls.update();
};
cc.setChecks = (o) => { for (const [k, v] of Object.entries(o)) { $(k).checked = v; $(k).dispatchEvent(new Event('change')); } schedule(); };
cc.set = (o) => { // voor tests: { layout, name, ... }
  if (o.name !== undefined) $('name').value = o.name;
  for (const g of ['layout', 'orient', 'capStyle', 'label', 'colors', 'view', 'dock']) if (o[g]) $(g).querySelector(`[data-v="${o[g]}"]`).click();
  schedule();
};
$('dl3mf').onclick = () => result && download(cc.threemf(), fileBase() + '_U1.3mf', 'model/3mf');
$('dlBase').onclick = () => result && download(cc.stl('base'), fileBase() + '-voet.stl', 'model/stl');
$('dlCaps').onclick = () => result && download(cc.stl('caps'), fileBase() + '-toetsen.stl', 'model/stl');
$('dlLetters').onclick = () => result && download(cc.stl('letters'), fileBase() + '-letters.stl', 'model/stl');
// ---------- Omni: printvel (SVG/PNG op ware grootte) en mal ----------
cc.omniSvg = (guides = true) => omniSVG(result, $('c3').value, guides);
function setPngDpi(png, dpi) {   // pHYs-blok (pixels per meter) direct na IHDR, zodat de printsoftware de echte maat kent
  const T = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; T[n] = c >>> 0; }
  const crc = (b) => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = T[(c ^ b[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  const ppm = Math.round(dpi / 0.0254); const ch = new Uint8Array(21); const dv = new DataView(ch.buffer);
  dv.setUint32(0, 9); ch.set([0x70, 0x48, 0x59, 0x73], 4); dv.setUint32(8, ppm); dv.setUint32(12, ppm); ch[16] = 1; dv.setUint32(17, crc(ch.subarray(4, 17)));
  const out = [png.subarray(0, 33), ch]; let p = 33;
  while (p < png.length) { const len = new DataView(png.buffer, png.byteOffset + p, 4).getUint32(0); const type = String.fromCharCode(...png.subarray(p + 4, p + 8)); const end = p + 12 + len; if (type !== 'pHYs') out.push(png.subarray(p, end)); p = end; }
  const res = new Uint8Array(out.reduce((s, a) => s + a.length, 0)); let o = 0; for (const a of out) { res.set(a, o); o += a.length; } return res;
}
cc.omniPng = async (dpi = 600) => {   // alleen de letters, doorzichtige achtergrond; het vel is precies zo groot als de mal
  const O = result.omni; const k = dpi / 25.4; const cv = document.createElement('canvas');
  cv.width = Math.round(O.W * k); cv.height = Math.round(O.H * k); const ctx = cv.getContext('2d'); ctx.fillStyle = $('c3').value;
  ctx.beginPath(); for (const q of O.pockets) for (const poly of q.letter) { poly.forEach(([x, y], i) => { const X = x * k, Y = (O.H - y) * k; i ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y); }); ctx.closePath(); }
  ctx.fill('nonzero');
  const blob = await new Promise((r) => cv.toBlob(r, 'image/png')); return setPngDpi(new Uint8Array(await blob.arrayBuffer()), dpi);
};
$('dlOmniSvg').onclick = () => result && result.omni && download(cc.omniSvg(true), fileBase() + '-omni-printvel.svg', 'image/svg+xml');
$('dlOmniPng').onclick = async () => result && result.omni && download(await cc.omniPng(+$('omniDpi').value), fileBase() + `-omni-printvel-${$('omniDpi').value}dpi.png`, 'image/png');
$('dlJig').onclick = () => result && result.omni && download(toSTL([result.omni.jig], fileBase() + '-omni-mal'), fileBase() + '-omni-mal.stl', 'model/stl');
$('dlJig3mf').onclick = () => result && result.omni && download(jigTo3MF(result, fileBase() + '-omni-mal', $('c1').value.toUpperCase()), fileBase() + '-omni-mal_U1.3mf', 'model/3mf');

try {
  const [m, f] = await Promise.all([ManifoldModule(), loadFont('LiberationSans-Bold.ttf')]);
  m.setup(); wasm = m; font = f; cc.ready = true;
  await rebuild();
} catch (e) {
  console.warn(e); cc.error = String(e.message || e);
  setStatus('Laden mislukt: ' + cc.error + '. Controleer je internetverbinding en herlaad de pagina.', 'err');
}
