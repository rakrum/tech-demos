// Textuur op je print — pagina: model kiezen, textuur, stempel, 3D-voorbeeld en downloaden.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { zipSync, unzipSync } from 'fflate';
import * as K from './texturize.js';

const $ = (id) => document.getElementById(id);
const fmt = (x, d = 1) => x.toLocaleString('nl-NL', { minimumFractionDigits: d, maximumFractionDigits: d });
const T = window.__tx = { ready: false, results: 0, error: null };

// ── Texturen (uit BumpMesh, AGPL-3.0) ───────────────────────────────────────
const PRESETS = [
  { id: 'geen', name: 'Geen' },
  { id: 'kartel', name: 'Kartel', scale: 5 },
  { id: 'grip', name: 'Grip', scale: 10 },
  { id: 'houtnerf', name: 'Houtnerf', scale: 40, rot: 90 },
  { id: 'leer', name: 'Leer', scale: 20 },
  { id: 'carbon', name: 'Carbon', scale: 10 },
  { id: 'honingraat', name: 'Honingraat', scale: 12 },
  { id: 'visschubben', name: 'Schubben', scale: 12 },
  { id: 'mandje', name: 'Mandje', scale: 15 },
  { id: 'groeven', name: 'Groeven', scale: 8 },
];
const texCache = {};
let curTex = 'kartel', patternTex = null, userPicked = false;
const list = $('texList');
for (const p of PRESETS) {
  const b = document.createElement('button'); b.type = 'button'; b.dataset.t = p.id;
  b.innerHTML = (p.id === 'geen' ? '<span class="none">∅</span>' : `<img src="textures/${p.id}.png" alt="" loading="lazy">`) + `<i>${p.name}</i>`;
  b.onclick = () => pickTexture(p.id, true);
  list.appendChild(b);
}
function markTex() { for (const b of list.children) b.classList.toggle('on', b.dataset.t === curTex); $('patName').textContent = curTex === 'eigen' && patternTex ? '✔ ' + patternTex.name : ''; }
function imgToHeight(img, max, how) { // how: 'lum' (licht = hoog) of 'stamp' (donker = hoog, doorzichtig = 0)
  const k = Math.min(1, max / Math.max(img.naturalWidth || img.width, img.naturalHeight || img.height));
  const w = Math.max(1, Math.round((img.naturalWidth || img.width) * k)), h = Math.max(1, Math.round((img.naturalHeight || img.height) * k));
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true });
  if (how !== 'lum') g.filter = 'blur(1px)';
  g.drawImage(img, 0, 0, w, h);
  const d = g.getImageData(0, 0, w, h).data, out = new Float32Array(w * h);
  for (let i = 0; i < out.length; i++) {
    const l = (0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2]) / 255, a = d[i * 4 + 3] / 255;
    out[i] = how === 'stamp' ? (1 - l) * a : how === 'stampInv' ? l * a : l * a + (1 - a);
  }
  return { w, h, data: out };
}
function loadImg(src) { return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('plaatje')); i.src = src; }); }
async function presetTex(id) {
  if (!texCache[id]) texCache[id] = imgToHeight(await loadImg(`textures/${id}.png`), 512, 'lum');
  return texCache[id];
}
async function pickTexture(id, user) {
  curTex = id; if (user) userPicked = true; markTex();
  const p = PRESETS.find((x) => x.id === id);
  if (user && p && p.scale) { $('scale').value = p.scale; $('rot').value = p.rot || 0; }
  labels(); schedule();
}

// ── 3D-beeld ────────────────────────────────────────────────────────────────
const viewer = $('viewer');
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); renderer.setClearColor(0x000000, 0);
renderer.setPixelRatio(Math.min(2, devicePixelRatio)); viewer.appendChild(renderer.domElement);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(35, 1, 1, 5000); camera.up.set(0, 0, 1);
const controls = new OrbitControls(camera, renderer.domElement); controls.enableDamping = true;
scene.add(new THREE.HemisphereLight(0xffffff, 0x8a7f70, 1.3));
const sun = new THREE.DirectionalLight(0xffffff, 2.2); sun.position.set(-150, -250, 300); scene.add(sun);
const sun2 = new THREE.DirectionalLight(0xffffff, 0.7); sun2.position.set(200, 150, 80); scene.add(sun2);
const grid = new THREE.GridHelper(270, 27, 0xb9ae98, 0xd6cdbb); grid.rotation.x = Math.PI / 2; scene.add(grid);
const mat = new THREE.MeshStandardMaterial({ color: 0x5f8fd6, roughness: 0.55, metalness: 0.05, flatShading: true });
const mesh = new THREE.Mesh(new THREE.BufferGeometry(), mat); scene.add(mesh);
const selMat = new THREE.MeshBasicMaterial({ color: 0xff8a2a, transparent: true, opacity: 0.45, depthTest: false, side: THREE.DoubleSide });
const selMesh = new THREE.Mesh(new THREE.BufferGeometry(), selMat); selMesh.renderOrder = 2; scene.add(selMesh);
function resize() { const w = viewer.clientWidth, h = viewer.clientHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
new ResizeObserver(resize).observe(viewer); resize();
(function loop() { controls.update(); renderer.render(scene, camera); requestAnimationFrame(loop); })();
function frame(b) {
  const c = new THREE.Vector3((b.min[0] + b.max[0]) / 2, (b.min[1] + b.max[1]) / 2, (b.min[2] + b.max[2]) / 2);
  const r = Math.max(...b.size) || 50;
  controls.target.copy(c); camera.position.set(c.x + r * 0.9, c.y - r * 2.0, c.z + r * 0.9); camera.near = r / 50; camera.far = r * 50; camera.updateProjectionMatrix();
}

// ── Model ───────────────────────────────────────────────────────────────────
let base = null, baseName = 'vaas', baseBox = null, selected = null, mode = 'wrap', area = 'all', place = 'wrap', stamp = null;
const worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
function setModel(m, name, info) {
  K.fixOrientation(m); K.placeOnBed(m);
  base = m; baseName = name; baseBox = K.bbox(m.pos); selected = new Uint8Array(m.idx.length / 3);
  worker.postMessage({ type: 'mesh', pos: m.pos, idx: m.idx });
  const open = K.openEdges(m.idx), s = baseBox.size;
  let txt = `<b>${name}</b>: ${fmt(s[0])} × ${fmt(s[1])} × ${fmt(s[2])} mm, ${(m.idx.length / 3).toLocaleString('nl-NL')} driehoeken.`;
  if (open) txt += ` <span style="color:var(--warn)">⚠ Het model is niet helemaal dicht (${open} open randen). De textuur werkt wel, maar laat de slicer het repareren.</span>`;
  if (info) txt += ' ' + info;
  $('modelInfo').innerHTML = txt;
  frame(baseBox); updateSel(); result = null; schedule(0);
}
function useSample(n) {
  for (const b of $('samples').children) b.classList.toggle('on', b.dataset.s === n);
  setMode(n === 'doosje' ? 'box' : 'wrap');
  if (!userPicked) { const t = { vaas: 'kartel', handvat: 'grip', doosje: 'houtnerf' }[n], p = PRESETS.find((x) => x.id === t); curTex = t; $('scale').value = p.scale; $('rot').value = p.rot || 0; markTex(); labels(); }
  setModel(K.sample(n), { vaas: 'Vaas', handvat: 'Handvat', doosje: 'Doosje' }[n]);
}
for (const b of $('samples').children) b.onclick = () => useSample(b.dataset.s);
async function loadModelFile(f) {
  if (!f) return;
  if (f.size > 300e6) return setStatus('Dit bestand is te groot (max. 300 MB).', 'err');
  setStatus('Model inlezen…');
  try {
    const buf = await f.arrayBuffer(), u8 = new Uint8Array(buf, 0, 4);
    const ext = (f.name.match(/\.([a-z0-9]+)$/i) || [])[1]?.toLowerCase();
    let soup;
    if ((u8[0] === 0x50 && u8[1] === 0x4b) || ext === '3mf') soup = K.parse3MF(unzipSync(new Uint8Array(buf)));
    else soup = K.parseSTL(buf);
    if (!soup.length) throw new Error('Er zitten geen driehoeken in dit bestand.');
    for (const b of $('samples').children) b.classList.remove('on');
    setMode('auto');
    setModel(K.weld(soup), f.name.replace(/\.[^.]+$/, ''));
    setStatus('');
  } catch (e) { console.warn(e); setStatus('Dit model kon niet worden geopend: ' + (e.message || e) + ' Probeer een STL of 3MF.', 'err'); }
}
$('pickModel').onclick = () => $('modelFile').click();
$('modelFile').onchange = (e) => { loadModelFile(e.target.files[0]); e.target.value = ''; };
const drop = $('drop');
['dragenter', 'dragover'].forEach((t) => drop.addEventListener(t, (e) => { e.preventDefault(); drop.classList.add('drag'); }));
['dragleave', 'drop'].forEach((t) => drop.addEventListener(t, (e) => { e.preventDefault(); drop.classList.remove('drag'); }));
drop.addEventListener('drop', (e) => { e.stopPropagation(); loadModelFile(e.dataTransfer.files[0]); });
window.addEventListener('dragover', (e) => e.preventDefault());
window.addEventListener('drop', async (e) => { // ergens anders losgelaten: model of plaatje?
  e.preventDefault(); const f = e.dataTransfer?.files?.[0]; if (!f) return;
  const kind = await sniffImage(f);
  if (kind && !/\.(stl|3mf)$/i.test(f.name)) loadStampFile(f); else loadModelFile(f);
});

// ── Plaatjes (stempel en eigen patroon) ─────────────────────────────────────
async function sniffImage(f) {
  const buf = new Uint8Array(await f.slice(0, 65536).arrayBuffer());
  const asc = (a, b) => String.fromCharCode(...buf.subarray(a, b));
  if (buf[0] === 0x89 && asc(1, 4) === 'PNG') return 'png';
  if (buf[0] === 0xFF && buf[1] === 0xD8) return 'jpg';
  if (asc(0, 4) === 'RIFF' && asc(8, 12) === 'WEBP') return 'webp';
  if (asc(0, 3) === 'GIF') return 'gif';
  if (asc(4, 8) === 'ftyp') { const br = asc(8, 12); if (/^(heic|heix|hevc|hevx|heim|heis|mif1|msf1)/.test(br)) return 'heic'; if (br === 'avif' || br === 'avis') return 'avif'; }
  if (/<svg[\s>]/i.test(new TextDecoder().decode(buf))) return 'svg';
  const ext = (f.name.match(/\.([a-z0-9]+)$/i) || [])[1]?.toLowerCase();
  if (ext === 'heic' || ext === 'heif') return 'heic';
  if (['svg', 'png', 'webp', 'gif', 'bmp', 'avif'].includes(ext)) return ext;
  if (ext === 'jpg' || ext === 'jpeg') return 'jpg';
  const t = (f.type || '').toLowerCase(); if (t.startsWith('image/')) return t.includes('heic') || t.includes('heif') ? 'heic' : t.includes('svg') ? 'svg' : 'img';
  return null;
}
function decode(blob) { return new Promise((res, rej) => { const url = URL.createObjectURL(blob), img = new Image(); img.onload = () => { URL.revokeObjectURL(url); res(img); }; img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('decode')); }; img.src = url; }); }
function loadScript(src) { return new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('script')); document.head.appendChild(s); }); }
async function heicToBlob(f) {
  if (!window.heic2any) await loadScript('https://cdn.jsdelivr.net/npm/heic2any@0.0.4/dist/heic2any.min.js');
  const out = await window.heic2any({ blob: new Blob([await f.arrayBuffer()], { type: 'image/heic' }), toType: 'image/png' });
  return Array.isArray(out) ? out[0] : out;
}
function prepSvg(text) {
  const doc = new DOMParser().parseFromString(text.replace(/^\uFEFF/, ''), 'image/svg+xml'), root = doc.documentElement;
  if (!root || root.nodeName.toLowerCase() !== 'svg' || doc.querySelector('parsererror')) throw new Error('Deze SVG kon niet worden gelezen.');
  const num = (v) => { const m = String(v || '').match(/^\s*([\d.]+)\s*(px)?\s*$/); return m ? parseFloat(m[1]) : 0; };
  let vb = (root.getAttribute('viewBox') || '').trim().split(/[\s,]+/).map(Number);
  if (vb.length !== 4 || vb.some((x) => !isFinite(x)) || vb[2] <= 0 || vb[3] <= 0) { const w = num(root.getAttribute('width')) || 300, h = num(root.getAttribute('height')) || 150; vb = [0, 0, w, h]; }
  const k = 1024 / Math.max(vb[2], vb[3]);
  root.setAttribute('viewBox', vb.join(' ')); root.setAttribute('width', String(Math.round(vb[2] * k))); root.setAttribute('height', String(Math.round(vb[3] * k)));
  if (!root.getAttribute('xmlns')) root.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  return new Blob([new XMLSerializer().serializeToString(root)], { type: 'image/svg+xml' });
}
async function fileToImage(f) {
  const kind = await sniffImage(f);
  if (!kind) throw new Error('Dit is geen plaatje.');
  if (kind === 'svg') return decode(prepSvg(await f.text()));
  if (kind === 'heic') { setStatus('iPhone-foto (HEIC) wordt omgezet…'); try { return await decode(f); } catch { return decode(await heicToBlob(f)); } }
  return decode(f.type ? f : new Blob([f], { type: 'image/' + (kind === 'jpg' ? 'jpeg' : kind === 'img' ? 'png' : kind) }));
}
// alleen het stuk met tekening houden, zodat "breedte" over het logo zelf gaat
function cropHeight(t) {
  let x0 = t.w, y0 = t.h, x1 = -1, y1 = -1;
  for (let y = 0; y < t.h; y++) for (let x = 0; x < t.w; x++) if (t.data[y * t.w + x] > 0.08) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < 0) return null;
  x0 = Math.max(0, x0 - 2); y0 = Math.max(0, y0 - 2); x1 = Math.min(t.w - 1, x1 + 2); y1 = Math.min(t.h - 1, y1 + 2);
  const w = x1 - x0 + 1, h = y1 - y0 + 1, d = new Float32Array(w * h);
  for (let y = 0; y < h; y++) d.set(t.data.subarray((y + y0) * t.w + x0, (y + y0) * t.w + x0 + w), y * w);
  return { w, h, data: d };
}
let stampSrc = null; // { img|canvas, name }
function buildStamp() {
  if (!stampSrc) { stamp = null; return; }
  const t = imgToHeight(stampSrc.img, 1024, $('stInv').checked ? 'stampInv' : 'stamp');
  const c = cropHeight(t);
  if (!c) { setStatus('In dit plaatje staat niets donkers om te stempelen. Probeer “Omkeren”.', 'err'); stamp = null; return; }
  stamp = c;
}
async function loadStampFile(f) {
  if (!f) return;
  try { const img = await fileToImage(f); stampSrc = { img, name: f.name }; showStamp(img); setStatus(''); }
  catch (e) { console.warn(e); setStatus(e.message?.startsWith('Deze SVG') ? e.message : 'Dit plaatje kon niet worden geopend. Probeer een PNG, JPG, SVG of HEIC.', 'err'); }
}
function showStamp(img) {
  const k = Math.min(1, 400 / Math.max(img.naturalWidth || img.width, img.naturalHeight || img.height)), c = document.createElement('canvas');
  c.width = Math.max(1, Math.round((img.naturalWidth || img.width) * k)); c.height = Math.max(1, Math.round((img.naturalHeight || img.height) * k));
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  $('stampBox').hidden = false; $('stampPrev').src = c.toDataURL('image/png');
  if (place === 'wrap' && mode !== 'wrap') setPlace('front');
  buildStamp(); schedule();
}
function textStamp(txt) {
  const c = document.createElement('canvas'); c.width = 2000; c.height = 420; const g = c.getContext('2d');
  g.font = '800 300px system-ui, "Segoe UI", Roboto, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#000';
  g.fillText(txt, 1000, 215, 1950);
  const img = new Image(); img.src = c.toDataURL('image/png');
  return new Promise((res) => { img.onload = () => res(img); });
}
$('pickStamp').onclick = () => $('stampFile').click();
$('stampFile').onchange = (e) => { loadStampFile(e.target.files[0]); e.target.value = ''; };
$('useText').onclick = async () => { const t = $('stampText').value.trim(); if (!t) return; const img = await textStamp(t); stampSrc = { img, name: t }; showStamp(img); };
$('stampText').onkeydown = (e) => { if (e.key === 'Enter') $('useText').click(); };
$('stampOff').onclick = () => { stampSrc = null; stamp = null; $('stampBox').hidden = true; schedule(); };
$('stInv').onchange = () => { buildStamp(); schedule(); };
$('pickPattern').onclick = () => $('patternFile').click();
$('patternFile').onchange = async (e) => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try { const img = await fileToImage(f); patternTex = { ...imgToHeight(img, 512, 'lum'), name: f.name }; curTex = 'eigen'; markTex(); schedule(); setStatus(''); }
  catch (err) { setStatus('Dit plaatje kon niet worden geopend.', 'err'); }
};

// ── Knoppen en schuifjes ────────────────────────────────────────────────────
function seg(id, attr, fn) { for (const b of $(id).children) b.onclick = () => fn(b.dataset[attr]); }
function setMode(m) { mode = m; for (const b of $('mode').children) b.classList.toggle('on', b.dataset.m === m); schedule(); }
function setArea(a) { area = a; for (const b of $('area').children) b.classList.toggle('on', b.dataset.a === a); $('pickHint').hidden = a !== 'selected'; viewer.classList.toggle('picking', a === 'selected'); updateSel(); schedule(); }
function setPlace(p) { place = p; for (const b of $('place').children) b.classList.toggle('on', b.dataset.p === p); schedule(); }
seg('mode', 'm', setMode); seg('area', 'a', setArea); seg('place', 'p', setPlace);
function labels() {
  $('depthV').textContent = fmt(+$('depth').value, 2) + ' mm'; $('scaleV').textContent = fmt(+$('scale').value) + ' mm';
  $('rotV').textContent = $('rot').value + '°'; $('detailV').textContent = fmt(+$('detail').value, 2) + ' mm';
  $('stWV').textContent = $('stW').value + ' mm'; $('stHV').textContent = $('stH').value + ' %'; $('stSV').textContent = $('stS').value + ' mm'; $('stDV').textContent = fmt(+$('stD').value, 2) + ' mm';
}
for (const id of ['depth', 'scale', 'rot', 'detail', 'stW', 'stH', 'stS', 'stD']) $(id).oninput = () => { labels(); schedule(); };
for (const id of ['exBottom', 'exTop', 'invert']) $(id).onchange = () => schedule();

// ── Zelf vlakken kiezen ─────────────────────────────────────────────────────
const ray = new THREE.Raycaster(); let down = null;
renderer.domElement.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY]; });
renderer.domElement.addEventListener('pointerup', (e) => {
  if (area !== 'selected' || !down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5 || !result) return;
  const r = renderer.domElement.getBoundingClientRect();
  ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera);
  const hit = ray.intersectObject(mesh)[0]; if (!hit) return;
  toggleFace(result.par[hit.faceIndex]);
});
function toggleFace(f) {
  const reg = K.growRegion(base, f), on = selected[f] ? 0 : 1;
  for (const t of reg) selected[t] = on;
  updateSel(); schedule();
}
function updateSel() {
  if (!base || area !== 'selected') { selMesh.visible = false; return; }
  const tri = []; const p = base.pos, I = base.idx;
  for (let t = 0; t < selected.length; t++) if (selected[t]) for (let k = 0; k < 3; k++) { const v = I[t * 3 + k] * 3; tri.push(p[v], p[v + 1], p[v + 2]); }
  selMesh.geometry.dispose(); selMesh.geometry = new THREE.BufferGeometry(); selMesh.geometry.setAttribute('position', new THREE.Float32BufferAttribute(tri, 3));
  selMesh.visible = tri.length > 0;
}

// ── Rekenen (in de worker) ──────────────────────────────────────────────────
let timer = 0, reqId = 0, result = null;
function schedule(ms = 300) { clearTimeout(timer); timer = setTimeout(run, ms); }
async function run() {
  if (!base) return;
  const tex = curTex === 'geen' ? null : curTex === 'eigen' ? patternTex : await presetTex(curTex);
  const s = {
    tex: tex ? { w: tex.w, h: tex.h, data: tex.data } : null, depth: +$('depth').value, scale: +$('scale').value, rot: +$('rot').value, mode,
    detail: +$('detail').value, area, excludeBottom: $('exBottom').checked, excludeTop: $('exTop').checked, invert: $('invert').checked,
    selected: area === 'selected' ? selected : null,
    stamp: stamp ? { tex: stamp, place, width: +$('stW').value, height: +$('stH').value / 100, shift: +$('stS').value, depth: +$('stD').value } : null,
  };
  if (!s.tex && !s.stamp) s.depth = 0;
  const id = ++reqId; $('busy').style.display = 'block'; $('busy').textContent = 'rekenen…';
  T.busy = true; worker.postMessage({ type: 'apply', id, s });
}
worker.onmessage = (e) => {
  const m = e.data; if (m.id !== reqId) return;
  if (m.type === 'progress') { $('busy').textContent = `fijnmazig maken… ${m.tris.toLocaleString('nl-NL')} driehoeken`; return; }
  $('busy').style.display = 'none'; T.busy = false;
  if (m.type === 'error') { T.error = m.message; setStatus('Er ging iets mis: ' + m.message, 'err'); return; }
  result = m; T.results++;
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(m.pos, 3)); g.setIndex(new THREE.BufferAttribute(m.idx, 1));
  mesh.geometry.dispose(); mesh.geometry = g;
  showStats(m); $('dl3mf').disabled = $('dlstl').disabled = false;
};
function showStats(m) {
  const n = m.idx.length / 3, b = K.bbox(m.pos), stlMB = (84 + n * 50) / 1e6, mfMB = n * 12 / 1e6;
  const fits = b.size.every((x) => x <= K.SAFE);
  let h = `<b>${n.toLocaleString('nl-NL')}</b> driehoeken · maat ${fmt(b.size[0])} × ${fmt(b.size[1])} × ${fmt(b.size[2])} mm · STL ≈ ${fmt(stlMB, stlMB < 10 ? 1 : 0)} MB, 3MF ≈ ${fmt(mfMB, mfMB < 10 ? 1 : 0)} MB · ${m.ms} ms`;
  h += fits ? '<br><span class="ok">✔ Past op het bed van de U1 (260 × 260 × 260 mm met 5 mm rand).</span>' : '<br><span class="err">✖ Te groot voor de U1: maak het model in je slicer kleiner of splits het eerst.</span>';
  if (m.limited) h += `<br><span class="err">✖ Maximum van ${(K.MAX_TRIS / 1e6)} miljoen driehoeken bereikt; de textuur is niet overal even fijn. Zet Detail hoger (grover).</span>`;
  else if (n > 3e6) h += '<br><span class="err">⚠ Erg veel driehoeken: het bestand wordt heel groot en de slicer kan traag worden of vastlopen. Zet Detail hoger.</span>';
  else if (n > 1.5e6) h += '<br><span class="warn">⚠ Veel driehoeken: het bestand wordt groot en slicen duurt langer. Zet Detail iets hoger als het traag gaat.</span>';
  if (area === 'selected' && !m.active) h += '<br><span class="warn">Klik op een vlak in het beeld om textuur te geven.</span>';
  const d = +$('depth').value; if (curTex !== 'geen' && d < 0.4) h += '<br><span class="warn">⚠ Diepte onder 0,4 mm: veel textuur valt weg bij printen.</span>';
  $('stats').innerHTML = h;
}
function setStatus(t, cls = '') { const s = $('status'); s.innerHTML = t; s.className = 'status ' + cls; }

// ── Downloaden ──────────────────────────────────────────────────────────────
function fileName(ext) { return `${baseName}-${curTex === 'eigen' ? 'eigen-patroon' : curTex}${stamp ? '-stempel' : ''}.${ext}`.toLowerCase().replace(/[^a-z0-9.\-_]+/g, '-'); }
function save(bytes, name, type) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([bytes], { type })); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000); }
T.stl = () => K.toSTL(result.pos, result.idx);
T.threemf = () => zipSync(K.to3MFParts(result.pos, result.idx, baseName), { level: 6 });
$('dlstl').onclick = () => { if (result) { save(T.stl(), fileName('stl'), 'model/stl'); setStatus('STL gedownload.'); } };
$('dl3mf').onclick = () => { if (!result) return; setStatus('3MF inpakken…'); setTimeout(() => { save(T.threemf(), fileName('3mf'), 'model/3mf'); setStatus('3MF gedownload. Open hem in Snapmaker Orca.'); }, 20); };

// hulpjes voor de automatische test
T.useSample = useSample; T.pickTexture = pickTexture; T.setArea = setArea; T.setMode = setMode; T.setPlace = setPlace; T.toggleFace = toggleFace;
T.textStamp = async (t) => { $('stampText').value = t; await $('useText').onclick(); };
T.set = (o) => { for (const [k, v] of Object.entries(o)) { const el = $(k); if (el.type === 'checkbox') el.checked = !!v; else el.value = v; } labels(); schedule(0); };
T.loadModelFile = loadModelFile; T.loadStampFile = loadStampFile;
T.info = () => result && { tris: result.idx.length / 3, active: result.active, limited: result.limited, ms: result.ms, size: K.bbox(result.pos).size };

labels(); markTex(); useSample('vaas'); T.ready = true;
