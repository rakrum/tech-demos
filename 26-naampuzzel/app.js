import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import ManifoldModule from 'https://cdn.jsdelivr.net/npm/manifold-3d@3.5.4/manifold.js';
import opentype from 'https://cdn.jsdelivr.net/npm/opentype.js@1.3.4/dist/opentype.module.js';
import { DEFAULTS, buildPuzzle, printParts, toSTL, to3MF, puzzleSVG, zipStore, safeFile, moved, PALETTE, BOARD_COLOR } from './geometry.js';

const $ = (id) => document.getElementById(id);
const np = window.__np = { ready: false, builds: 0, busy: false, result: null, error: null };
let wasm = null, result = null, view = 'dicht', timer = null, gen = 0;
const fontCache = {};

async function loadFont(file) {
  if (fontCache[file]) return fontCache[file];
  const res = await fetch(new URL('fonts/' + file, import.meta.url));
  if (!res.ok) throw new Error('Lettertype niet gevonden: ' + file);
  return (fontCache[file] = opentype.parse(await res.arrayBuffer()));
}
function setStatus(html, cls = '') { const s = $('status'); s.className = 'status ' + cls; s.innerHTML = html; }

// ---------- instellingen ----------
const SL = { capH: ['vCapH', (v) => v + ' mm'], depth: ['vDepth', (v) => String(v).replace('.', ',') + ' mm'], floor: ['vFloor', (v) => String(v).replace('.', ',') + ' mm'],
  margin: ['vMargin', (v) => String(v).replace('.', ',') + ' mm'], clr: ['vClr', (v) => String(v).replace('.', ',') + ' mm'], fingerD: ['vFingerD', (v) => String(v).replace('.', ',') + ' mm'],
  maxW: ['vMaxW', (v) => v + ' mm'], wall: ['vWall', (v) => String(v).replace('.', ',') + ' mm'], corner: ['vCorner', (v) => String(v).replace('.', ',') + ' mm'] };
function readOpts() {
  const o = { name: $('name').value, upper: $('upper').checked, finger: $('finger').checked, island: $('island').value === '1', labels: $('labels').checked };
  for (const k of Object.keys(SL)) o[k] = Number($(k).value);
  return o;
}
function syncLabels() { for (const [k, [id, fmt]] of Object.entries(SL)) $(id).textContent = fmt(Number($(k).value)); $('fingerD').disabled = !$('finger').checked; }

// ---------- three.js ----------
const viewer = $('viewer');
const renderer = new THREE.WebGLRenderer({ canvas: $('cv'), antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(35, 1, 1, 4000);
const controls = new OrbitControls(camera, renderer.domElement); controls.enableDamping = true;
scene.add(new THREE.HemisphereLight(0xffffff, 0x8a7aa0, 1.5));
const sun = new THREE.DirectionalLight(0xffffff, 2.0); sun.position.set(60, 160, 90); scene.add(sun);
const sun2 = new THREE.DirectionalLight(0xffffff, 0.6); sun2.position.set(-80, 60, -60); scene.add(sun2);
const group = new THREE.Group(); group.rotation.x = -Math.PI / 2; scene.add(group);
let boardMesh = null, letterMeshes = [];
function geomFrom(m) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(m.pos, 3)); g.setIndex(new THREE.BufferAttribute(m.idx, 1));
  const flat = g.toNonIndexed(); flat.computeVertexNormals(); g.dispose(); return flat;
}
function clearScene() { for (const m of [boardMesh, ...letterMeshes]) if (m) { group.remove(m); m.geometry.dispose(); m.material.dispose(); } boardMesh = null; letterMeshes = []; }
function placeMeshes() {
  if (!result) return; const d = result.dims;
  if (view === 'plaat') {
    letterMeshes.forEach((m) => m.position.set(0, d.printDy, 0));
  } else {
    const z = d.floor + (view === 'uit' ? d.depth * 2.4 : 0); letterMeshes.forEach((m) => m.position.set(0, 0, z));
  }
}
function fitView() {
  const box = new THREE.Box3().setFromObject(group); if (box.isEmpty()) return;
  const c = box.getCenter(new THREE.Vector3()); const s = box.getSize(new THREE.Vector3());
  const vf = THREE.MathUtils.degToRad(camera.fov) / 2, hf = Math.atan(Math.tan(vf) * camera.aspect);
  const d = Math.max(s.x / 2 / Math.tan(hf), s.z / 2 / Math.tan(vf) * 1.25, 30) * 1.25;
  controls.target.copy(c); camera.position.set(c.x, c.y + d * 0.85, c.z + d * 0.55); camera.near = d / 50; camera.far = d * 20; camera.updateProjectionMatrix(); controls.update();
}
function showResult() {
  clearScene();
  boardMesh = new THREE.Mesh(geomFrom(result.board.mesh), new THREE.MeshStandardMaterial({ color: BOARD_COLOR, roughness: 0.6 }));
  group.add(boardMesh);
  letterMeshes = result.pieces.map((p, i) => { const m = new THREE.Mesh(geomFrom(p.mesh), new THREE.MeshStandardMaterial({ color: PALETTE[i % PALETTE.length], roughness: 0.45 })); group.add(m); return m; });
  placeMeshes(); fitView();
}
function resize() { const w = viewer.clientWidth, h = viewer.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); if (boardMesh) fitView(); }
new ResizeObserver(resize).observe(viewer); resize();
(function loop() { requestAnimationFrame(loop); controls.update(); renderer.render(scene, camera); })();
$('views').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; view = b.dataset.v; for (const x of $('views').children) x.classList.toggle('on', x === b); placeMeshes(); fitView(); });

// ---------- bouwen ----------
const fmt = (v, n = 1) => v.toFixed(n).replace('.', ',');
async function rebuild() {
  if (!wasm) return; const my = ++gen; np.busy = true; $('busy').style.display = 'block'; syncLabels();
  const o = readOpts();
  try {
    const font = await loadFont($('font').value);
    await new Promise((r) => setTimeout(r, 0));
    const t0 = performance.now(); const r = buildPuzzle(wasm, font, o);
    if (my !== gen) return;
    result = r; np.result = r; np.error = null; np.builds++;
    showResult(); renderInfo(r, performance.now() - t0);
    for (const id of ['dl3mf', 'dlStl', 'dlZip', 'dlSvg']) $(id).disabled = false;
  } catch (e) {
    if (my !== gen) return;
    np.error = String(e.message || e); result = null; np.result = null;
    clearScene(); for (const id of ['dl3mf', 'dlStl', 'dlZip', 'dlSvg']) $(id).disabled = true;
    $('parts').innerHTML = ''; $('warns').hidden = true; $('svgwrap').innerHTML = '';
    $('info').textContent = ''; setStatus(String(e.message || e), 'err'); np.busy = false;
  } finally { if (my === gen) { $('busy').style.display = 'none'; np.busy = false; } }
}
function renderInfo(r, ms) {
  const d = r.dims;
  $('info').innerHTML = `Plank <b>${fmt(d.W)} × ${fmt(d.H)} mm</b>, ${fmt(d.total)} mm dik · letters ${fmt(r.capH)} mm hoog, ${fmt(d.depth)} mm dik · op het bed ${fmt(d.printW, 0)} × ${fmt(d.printH, 0)} mm · gerekend in ${Math.round(ms)} ms`;
  $('parts').innerHTML = [['Plank', BOARD_COLOR, r.checks[0][1]], ...r.pieces.map((p, i) => [p.name.replace(/^Letter \d+ /, '') + (p.comps > 1 ? ` (${p.comps} stukjes)` : ''), PALETTE[i % PALETTE.length], r.checks[i + 1][1]])]
    .map(([n, c, k]) => `<span class="chip" title="${k.ok ? 'dicht en printklaar' : k.why}"><span class="dot" style="background:${c}"></span>${n.replace(/[<>&]/g, '')} ${k.ok ? '✓' : '⚠'}</span>`).join('');
  const w = $('warns'); w.hidden = !r.warn.length; w.innerHTML = r.warn.map((x) => `<li>${x.replace(/[<>&]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' }[c]))}</li>`).join('');
  setStatus(r.allOk ? `<b>✓ Alle ${r.checks.length} onderdelen zijn dicht</b> (watertight, positief volume): klaar voor de slicer. Speling ${fmt(r.opts.clr, 2)} mm.` : 'Let op: een onderdeel is niet dicht, zie hierboven.', r.allOk ? 'ok' : 'err');
  $('svgwrap').innerHTML = puzzleSVG(r, r.opts.labels).replace(/^<\?xml[^>]*>\s*/, '').replace(/<svg ([^>]*)width="[^"]*" height="[^"]*"/, '<svg $1id="svgprev"').replace('stroke-width="0.1"', 'stroke-width="0.35"').replace(/stroke-width="0.1"/g, 'stroke-width="0.35"');
}
function schedule() { clearTimeout(timer); np.busy = true; timer = setTimeout(rebuild, 160); }
for (const id of ['name', 'font', 'upper', 'finger', 'island', 'labels', ...Object.keys(SL)]) { $(id).addEventListener('input', schedule); $(id).addEventListener('change', schedule); }

// ---------- downloaden ----------
function download(data, name, type) {
  const url = URL.createObjectURL(new Blob([data], { type })); const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000);
}
const fileBase = () => 'naampuzzel-' + safeFile(result.pieces.map((p) => p.ch).join('') || 'naam').toLowerCase();
const exp = np.exports = {
  threemf: () => to3MF(result, 'Naampuzzel ' + result.pieces.map((p) => p.ch).join('')),
  stl: () => toSTL(printParts(result).map((p) => p.mesh), fileBase()),
  zip: () => zipStore(printParts(result).map((p, i) => [`${String(i).padStart(2, '0')}-${safeFile(p.name)}.stl`, toSTL([p.mesh], p.name)])),
  svg: () => puzzleSVG(result, result.opts.labels),
};
$('dl3mf').onclick = () => result && download(exp.threemf(), fileBase() + '_U1.3mf', 'model/3mf');
$('dlStl').onclick = () => result && download(exp.stl(), fileBase() + '.stl', 'model/stl');
$('dlZip').onclick = () => result && download(exp.zip(), fileBase() + '-stl-per-onderdeel.zip', 'application/zip');
$('dlSvg').onclick = () => result && download(exp.svg(), fileBase() + '_xtool.svg', 'image/svg+xml');

np.set = (o) => {   // voor tests
  for (const [k, v] of Object.entries(o)) { const el = $(k); if (!el) continue; if (el.type === 'checkbox') el.checked = !!v; else el.value = k === 'island' ? (v ? '1' : '0') : v; }
  const n = np.builds; clearTimeout(timer); return rebuild().then(() => np.builds > n);
};
np.DEFAULTS = DEFAULTS; void moved;

try {
  const [m] = await Promise.all([ManifoldModule(), loadFont($('font').value)]);
  m.setup(); wasm = m; np.ready = true;
  await rebuild();
} catch (e) {
  console.warn(e); np.error = String(e.message || e);
  setStatus('Laden mislukt: ' + np.error + '. Controleer je internetverbinding en herlaad de pagina.', 'err');
}
