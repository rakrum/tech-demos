import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import ManifoldModule from 'https://cdn.jsdelivr.net/npm/manifold-3d@3.5.4/manifold.js';
import { tileDims, layout, photoRect, platePositions, hexBox } from './hex.js';
import { drawPreview, renderTile, canvasToPng, setPngDpi, drawPlan, sampleImage } from './render.js';
import { buildTile, toSTL, to3MF, zipStore, checkMesh, bboxOf } from './solid.js';

const $ = (id) => document.getElementById(id);
const nl = (v, d = 1) => Number(v).toFixed(d).replace('.', ',');
const hx = window.__hx = { ready: false, builds: 0 };
const BED = 270;
let img = null, iw = 0, ih = 0, photoName = 'voorbeeld', sel = 0, wasm = null, tile = null, previewScale = 1, variant = 'blanco';
let L = null, rect = null, P = null;

function readParams() {
  const f = (id) => parseFloat($(id).value);
  return {
    rows: Math.round(f('rows')), cols: Math.round(f('cols')), orient: $('orient').value, size: Math.min(300, Math.max(10, f('size') || 60)), measure: $('measure').value, gap: f('gap'),
    fit: $('fit').value, zoom: f('zoom') / 100, panX: f('panX'), panY: f('panY'), bg: $('bg').value,
    area: $('area').value, bleed: f('bleed'), dpi: Math.round(f('dpi')),
    variant, T: f('T'), rimW: f('rimW'), rimH: f('rimH'), recess: $('recess').checked, recD: f('recD'), clr: f('clr'), copies: Math.max(1, Math.min(200, Math.round(f('copies')) || 1)),
    labels: $('labels').value, planPhoto: $('planPhoto').checked,
  };
}
const outs = { zoom: (v) => v + '%', panX: (v) => v + '%', panY: (v) => v + '%', rows: (v) => v, cols: (v) => v, gap: (v) => nl(v) + ' mm', bleed: (v) => nl(v) + ' mm', T: (v) => nl(v) + ' mm', rimW: (v) => nl(v) + ' mm', rimH: (v) => nl(v) + ' mm', recD: (v) => nl(v) + ' mm', clr: (v) => nl(v, 2) + ' mm' };

function showOuts() { for (const k in outs) { const o = $('o-' + k); if (o) o.textContent = outs[k]($(k).value); } }

function setStatus(t, cls = '') { const s = $('status'); s.textContent = t; s.className = 'status ' + cls; }
function pad(n, w) { return String(n).padStart(w, '0'); }
function download(bytes, name, type) { const url = URL.createObjectURL(new Blob([bytes], { type })); const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000); }
const stateS = () => ({ img, rect, L, bg: P.bg, orient: P.orient, rows: P.rows, cols: P.cols, sel });
function aPngOf() { return P.area === 'venster' ? L.a - P.rimW - P.clr : L.a; }

// ---------- alles opnieuw berekenen en tekenen ----------
function update(rebuild = true) {
  P = readParams(); showOuts();
  $('rimBox').hidden = !(P.variant === 'lijst' || P.recess); $('rimH').closest('label').hidden = P.variant !== 'lijst'; $('recBox').hidden = !P.recess;
  L = layout(P); sel = Math.min(sel, L.tiles.length - 1);
  rect = img ? photoRect(iw, ih, L.W, L.H, P) : null;
  const S = stateS(); previewScale = drawPreview($('pv'), S);
  drawPlan($('plan'), S, { labels: P.labels, withPhoto: P.planPhoto });
  const n = L.tiles.length; const d = tileDims(P.size, P.measure);
  $('wallInfo').innerHTML = `Muur: <b>${nl(L.W / 10)} × ${nl(L.H / 10)} cm</b> · ${n} tegels (${P.rows} rijen × ${P.cols} kolommen) · tegel ${nl(2 * L.a)} mm vlak-tot-vlak, ${nl(d.corner)} mm hoek-tot-hoek`;
  renderTileList(); runChecks();
  for (const b of ['dlZip', 'dlPlan']) $(b).disabled = !img;
  if (rebuild) scheduleBuild();
  else { $('dl3mf').disabled = !tile; $('dlStl').disabled = !tile; }
}

function renderTileList() {
  const box = $('tileList'); if (box.childElementCount !== L.tiles.length || box.dataset.key !== P.rows + 'x' + P.cols) {
    box.dataset.key = P.rows + 'x' + P.cols; box.innerHTML = '';
    for (const t of L.tiles) { const b = document.createElement('button'); b.type = 'button'; b.textContent = `${t.n} · ${t.name}`; b.dataset.i = t.n - 1; b.disabled = !img; box.appendChild(b); }
  }
  for (const b of box.children) { b.classList.toggle('on', +b.dataset.i === sel); b.disabled = !img; }
}
$('tileList').onclick = async (e) => { const b = e.target.closest('button'); if (!b || !img) return; sel = +b.dataset.i; update(false); const t = L.tiles[sel]; await downloadTile(t); };

// ---------- tegel-PNG ----------
async function tilePng(t) {
  const aPng = aPngOf(); if (aPng <= 0.5) throw new Error('het venster is te klein: maak de rand smaller of de tegel groter');
  const r = renderTile(stateS(), t, { dpi: P.dpi, bleed: P.bleed, aPng });
  const png = setPngDpi(await canvasToPng(r.canvas), P.dpi);
  return { png, w: r.w, h: r.h, wmm: r.wmm, hmm: r.hmm };
}
const tileFile = (t) => `tegel-${pad(t.n, String(L.tiles.length).length)}_${t.name}.png`;
async function downloadTile(t) {
  try { const r = await tilePng(t); download(r.png, tileFile(t), 'image/png'); setStatus(`${tileFile(t)}: ${r.w} × ${r.h} px, ${nl(r.wmm)} × ${nl(r.hmm)} mm bij ${P.dpi} dpi.`); }
  catch (e) { setStatus('PNG maken mislukt: ' + e.message, 'err'); }
}
const planPng = async () => { const cv = $('plan'); return new Promise((res) => cv.toBlob((b) => b.arrayBuffer().then((x) => res(new Uint8Array(x))), 'image/png')); };
async function makeZip(onProgress) {
  const files = []; const n = L.tiles.length;
  for (let i = 0; i < n; i++) { const t = L.tiles[i]; const r = await tilePng(t); files.push([tileFile(t), r.png]); onProgress && onProgress(i + 1, n); await new Promise((r2) => setTimeout(r2)); }
  files.push(['legplan.png', await planPng()]);
  const first = await tilePng(L.tiles[0]);
  const txt = [`Hex-splitter (tech demo 22)`, `Tegels: ${n} (${P.rows} rijen x ${P.cols} kolommen), ${P.orient === 'punt' ? 'punt boven' : 'vlakke kant boven'}`,
    `Tegelmaat: ${nl(2 * L.a)} mm vlak-tot-vlak, ${nl(L.a * 4 / Math.sqrt(3))} mm hoek-tot-hoek`, `Muur: ${nl(L.W / 10)} x ${nl(L.H / 10)} cm (voeg ${nl(P.gap)} mm)`,
    `PNG: ${P.dpi} dpi, ${first.w} x ${first.h} px = ${nl(first.wmm)} x ${nl(first.hmm)} mm per tegel, uitloop ${nl(P.bleed)} mm, doorzichtig buiten de zeshoek`,
    `Printen: importeer de PNG in xTool Studio en laat de grootte staan. Zie legplan.png voor de plek van elke tegel.`].join('\n');
  files.push(['lees-mij.txt', txt]);
  if (window.JSZip) { const z = new JSZip(); for (const [k, v] of files) z.file(k, v); return { bytes: await z.generateAsync({ type: 'uint8array', compression: 'STORE' }), jszip: true }; }
  return { bytes: zipStore(files), jszip: false };
}
$('dlZip').onclick = async () => {
  $('dlZip').disabled = true;
  try { const z = await makeZip((i, n) => setStatus(`Tegels maken: ${i} van ${n}…`)); download(z.bytes, `hex-splitter_${P.rows}x${P.cols}_${nl(2 * L.a, 0)}mm.zip`, 'application/zip'); setStatus(`ZIP klaar: ${L.tiles.length} tegel-PNG's, het legplan en een lees-mij.`); }
  catch (e) { setStatus('ZIP maken mislukt: ' + e.message, 'err'); }
  $('dlZip').disabled = !img;
};
$('dlPlan').onclick = async () => download(await planPng(), `legplan_${P.rows}x${P.cols}.png`, 'image/png');

// ---------- 3D-tegel ----------
let buildTimer = 0;
function scheduleBuild() { clearTimeout(buildTimer); buildTimer = setTimeout(doBuild, 60); }
function doBuild() {
  if (!wasm) return;
  try {
    tile = buildTile(wasm, { a: L.a, orient: P.orient, variant: P.variant, T: P.T, rimW: P.rimW, rimH: P.rimH, recess: P.recess, recessD: P.recD });
    tile.check = tile.parts.map((q) => checkMesh(q.mesh)); tile.checkMerged = checkMesh(tile.merged); tile.bbox = bboxOf(tile.merged);
    show3D(); hx.builds++;
    $('dl3mf').disabled = false; $('dlStl').disabled = false;
    const g = tile.vol / 1000 * 1.24;
    $('tileInfo').innerHTML = `Eén tegel: ${nl(tile.bbox.size[0])} × ${nl(tile.bbox.size[1])} × ${nl(tile.bbox.size[2])} mm · ongeveer ${nl(g)} g PLA (${nl(g * L.tiles.length, 0)} g voor alle ${L.tiles.length}) · ${tile.checkMerged.ok && tile.check.every((c) => c.ok) ? '<b style="color:var(--ok)">dicht (watertight)</b>' : '<b style="color:var(--err)">niet dicht!</b>'}`;
    setStatus('');
  } catch (e) { console.warn(e); tile = null; $('dl3mf').disabled = true; $('dlStl').disabled = true; setStatus('3D-tegel maken mislukt: ' + e.message, 'err'); }
  runChecks();
}

let three = null;
function initThree() {
  try {
    const el = $('viewer'); const r = new THREE.WebGLRenderer({ antialias: true, alpha: true }); r.setPixelRatio(Math.min(2, devicePixelRatio)); el.prepend(r.domElement);
    const scene = new THREE.Scene(); const cam = new THREE.PerspectiveCamera(35, 1, 0.5, 2000); cam.up.set(0, 0, 1);
    scene.add(new THREE.HemisphereLight(0xffffff, 0x8a8478, 1.6)); const dl = new THREE.DirectionalLight(0xffffff, 1.7); dl.position.set(40, -60, 90); scene.add(dl);
    const controls = new OrbitControls(cam, r.domElement); controls.enableDamping = true;
    const grp = new THREE.Group(); scene.add(grp); three = { r, scene, cam, controls, grp, el };
    const resize = () => { const w = el.clientWidth, h = el.clientHeight; r.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); };
    new ResizeObserver(resize).observe(el); resize();
    r.setAnimationLoop(() => { controls.update(); r.render(scene, cam); });
  } catch (e) { console.warn('3D niet beschikbaar', e); three = null; $('viewer').innerHTML = '<div class="vhint" style="position:static;padding:14px">Het 3D-voorbeeld is niet beschikbaar in deze browser; de downloads werken wel.</div>'; }
}
function show3D() {
  if (!three) return; const { grp } = three; while (grp.children.length) { const o = grp.children.pop(); o.geometry.dispose(); o.material.dispose(); }
  for (const q of tile.parts) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(q.mesh.pos, 3)); g.setIndex(new THREE.BufferAttribute(q.mesh.idx, 1)); const gg = g.toNonIndexed(); gg.computeVertexNormals(); g.dispose();
    grp.add(new THREE.Mesh(gg, new THREE.MeshStandardMaterial({ color: q.color ? 0xc0392b : 0xe8e2d6, roughness: .6, metalness: 0 })));
  }
  const b = tile.bbox; const R = Math.max(b.size[0], b.size[1]); const fresh = three.fitted !== Math.round(R);
  if (fresh) { three.fitted = Math.round(R); three.cam.position.set(R * 0.55, -R * 1.25, R * 0.95); three.controls.target.set(0, 0, b.size[2] / 2); three.controls.update(); }
}

// ---------- printcontrole ----------
function runChecks() {
  if (!L) return; const list = []; const add = (lvl, t) => list.push({ lvl, t });
  const n = L.tiles.length, d = tileDims(P.size, P.measure); const box = hexBox(L.a, P.orient);
  const fitsBed = box.w <= BED && box.h <= BED;
  add(fitsBed ? 'ok' : 'err', fitsBed ? `Eén tegel (${nl(box.w)} × ${nl(box.h)} mm) past op het bed van de Snapmaker U1 (${BED} × ${BED} mm).` : `Eén tegel (${nl(box.w)} × ${nl(box.h)} mm) past niet op het bed van de Snapmaker U1 (${BED} × ${BED} mm). Maak de tegel kleiner.`);
  add('ok', `Totale muur: ${nl(L.W / 10)} × ${nl(L.H / 10)} cm (${nl(L.W)} × ${nl(L.H)} mm), ${n} tegels.`);
  if (fitsBed) { const pl = platePositions(L.a, P.orient, 9999, BED); const plates = Math.ceil(n / pl.fit); add('ok', `Op één plaat passen ${pl.fit} tegels (3 mm tussenruimte). Voor ${n} tegels heb je ${plates} ${plates === 1 ? 'plaat' : 'platen'} nodig.`); if (P.copies > pl.fit) add('warn', `Je vroeg ${P.copies} tegels op de plaat, maar er passen er ${pl.fit}. De 3MF krijgt er ${pl.fit}.`); }
  if (img) {
    const ppi = 25.4 / rect.mmPerPx; const lvl = ppi >= 150 ? 'ok' : 'warn';
    add(lvl, `De foto is ${iw} × ${ih} px; op de muur is dat ongeveer ${Math.round(ppi)} dpi${ppi >= 150 ? '.' : ': dat kan wat korrelig worden. Gebruik een grotere foto of maak de muur kleiner.'}`);
    if (rect.x > 0.01 || rect.y > 0.01 || rect.x + rect.w < L.W - 0.01 || rect.y + rect.h < L.H - 0.01) add('warn', P.fit === 'passen' ? 'De foto dekt niet de hele muur; de rest krijgt de achtergrondkleur.' : 'De foto dekt de muur niet helemaal (je hebt ingezoomd of weggeschoven); de rest blijft leeg.');
  } else add('tip', 'Kies een foto of de voorbeeldfoto om PNG\'s en het legplan te maken.');
  const aPng = aPngOf(); if (P.area === 'venster') add(aPng > 0.5 ? 'ok' : 'err', aPng > 0.5 ? `PNG-maat (venster): ${nl(2 * aPng)} mm vlak-tot-vlak (tegel min rand ${nl(P.rimW)} mm aan elke kant, min ${nl(P.clr, 2)} mm speling), plus ${nl(P.bleed)} mm uitloop.` : 'Het venster is te klein: maak de rand smaller.');
  else add('ok', `PNG-maat: ${nl(2 * aPng + 2 * P.bleed)} mm vlak-tot-vlak (tegel ${nl(2 * aPng)} mm plus ${nl(P.bleed)} mm uitloop aan elke kant) bij ${P.dpi} dpi.`);
  if (P.variant === 'lijst' || P.recess) { if (P.rimW < 1.2) add('warn', 'Een rand smaller dan 1,2 mm print met een 0,4 mm-nozzle niet stevig (minder dan 3 lijnen).'); if (P.rimW > L.a - 3) add('err', 'De rand is bijna zo breed als de tegel zelf; maak hem smaller.'); }
  if (P.variant === 'lijst') { if (P.rimH > 3) add('tip', 'Een hoge rand is lastig om direct op te UV-printen (de rand staat in de weg). Houd hem laag of print op een inlegtegel.'); add('tip', 'Print het lijstje met de bovenkant omhoog; er zijn geen supports nodig.'); }
  if (P.recess) { const d2 = P.T - 0.8; if (P.recD > d2) add('warn', `De uitsparing is te diep voor ${nl(P.T)} mm dikte: hij wordt ${nl(Math.max(0, d2))} mm (er blijft minstens 0,8 mm bodem).`); else add('ok', `Uitsparing ${nl(P.recD)} mm diep, bodem ${nl(P.T - P.recD)} mm.`); }
  if (P.T < 1.6 && !P.recess) add('warn', 'Onder 1,6 mm wordt een tegel flexibel en kromtrekken is waarschijnlijk.');
  if (tile) { const okAll = tile.checkMerged.ok && tile.check.every((c) => c.ok); add(okAll ? 'ok' : 'err', okAll ? `3D-controle: elke rand zit aan twee driehoeken (dicht, klaar voor de slicer).` : '3D-controle mislukt: het model is niet dicht.'); }
  $('checks').innerHTML = list.map((c) => `<li class="${c.lvl}">${c.t}</li>`).join('');
  const bad = list.some((c) => c.lvl === 'err'), warn = list.some((c) => c.lvl === 'warn');
  const v = $('verdict'); v.className = 'verdict ' + (bad ? 'err' : warn ? 'warn' : 'ok'); v.textContent = bad ? 'Dit past nog niet, zie hieronder.' : warn ? 'Kan printen, met een paar aandachtspunten.' : 'Alles past en kan geprint worden.';
}

// ---------- 3D-export ----------
hx.stl = () => toSTL(P.variant === 'lijst' ? [tile.merged] : [tile.parts[0].mesh], `tegel-${nl(2 * L.a, 0)}mm`);
hx.threemf = () => to3MF(tile, { count: P.copies, a: L.a, orient: P.orient, bed: BED, name: `Hex-splitter ${nl(2 * L.a, 0)} mm` });
$('dlStl').onclick = () => { if (!tile) return; download(hx.stl(), `hex-tegel_${nl(2 * L.a, 0)}mm_${P.variant}.stl`, 'model/stl'); };
$('dl3mf').onclick = () => { if (!tile) return; try { const r = hx.threemf(); download(r.bytes, `hex-tegels_${nl(2 * L.a, 0)}mm_${P.variant}_U1.3mf`, 'model/3mf'); setStatus(`3MF met ${r.placed} tegel${r.placed === 1 ? '' : 's'} op de plaat (er passen er ${r.fitMax}).`); } catch (e) { setStatus('3MF maken mislukt: ' + e.message, 'err'); } };
$('variant').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; variant = b.dataset.v; for (const x of $('variant').children) x.classList.toggle('on', x === b); update(); };

// ---------- foto laden ----------
const MAX_PIXELS = 16e6, MAX_DIM = 8192; // iOS/Safari laat canvassen boven ~16,7 MP vaak niet toe
const IMAGE_EXT = /\.(jpe?g|png|webp|gif|bmp|avif|heic|heif|tif{1,2})$/i;
function isHeicLike(file) { return /heic|heif/i.test(file.type || '') || /\.(heic|heif)$/i.test(file.name || ''); }
function isLikelyImage(file) {
  if (!file) return false;
  const t = file.type || '';
  if (t.startsWith('image/')) return true;
  if (!t || t === 'application/octet-stream' || t === 'application/heic') return IMAGE_EXT.test(file.name);
  return false;
}
async function looksLikeHeic(file) {
  try {
    const s = new TextDecoder('latin1').decode(await file.slice(0, 16).arrayBuffer());
    if (s.slice(4, 8) !== 'ftyp') return false;
    const brand = s.slice(8, 12).toLowerCase();
    if (brand === 'avif' || brand === 'avis' || brand.startsWith('avi')) return false;
    return /heic|heif|heix|heis|mif1|msf1/.test(brand);
  } catch { return false; }
}
function decodeBitmap(blob) {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(blob); const im = new Image();
    im.onload = () => { URL.revokeObjectURL(url); res(im); };
    im.onerror = () => { URL.revokeObjectURL(url); rej(new Error('decode')); };
    im.src = url;
  });
}
async function decodeImage(blob) {
  if (typeof createImageBitmap === 'function') {
    try { return await createImageBitmap(blob, { imageOrientation: 'from-image' }); } catch { /* val terug op Image */ }
    try { return await createImageBitmap(blob); } catch { /* val terug op Image */ }
  }
  return decodeBitmap(blob);
}
function rasterize(src) {
  const w = src.naturalWidth || src.width, h = src.naturalHeight || src.height;
  if (!w || !h) throw new Error('leeg');
  let s = 1;
  if (w * h > MAX_PIXELS) s = Math.min(s, Math.sqrt(MAX_PIXELS / (w * h)));
  if (w > MAX_DIM) s = Math.min(s, MAX_DIM / w);
  if (h > MAX_DIM) s = Math.min(s, MAX_DIM / h);
  const cw = Math.max(1, Math.round(w * s)), ch = Math.max(1, Math.round(h * s));
  const scaled = s < 0.999;
  if (!scaled && src instanceof HTMLImageElement) return { src, w, h, scaled: false };
  const cv = document.createElement('canvas'); cv.width = cw; cv.height = ch;
  const ctx = cv.getContext('2d'); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(src, 0, 0, cw, ch);
  if (src.close) try { src.close(); } catch { }
  return { src: cv, w: cw, h: ch, scaled, origW: w, origH: h };
}
async function heicToBlob(file) {
  const fn = window.heic2any;
  if (typeof fn !== 'function') throw new Error('geen-heic2any');
  const out = await fn({ blob: file, toType: 'image/jpeg', quality: 0.92 });
  return Array.isArray(out) ? out[0] : out;
}
function setImage(src, name) { img = src; iw = src.naturalWidth || src.width; ih = src.naturalHeight || src.height; photoName = name; $('photoInfo').textContent = `${name}: ${iw} × ${ih} px`; update(false); }
async function loadFile(file) {
  if (!file) return;
  hx.loads = (hx.loads || 0) + 1;
  if (!isLikelyImage(file) && !(await looksLikeHeic(file))) {
    setStatus('Dat is geen afbeelding. Kies een JPG, PNG, WebP of een iPhone-foto (HEIC).', 'err');
    return;
  }
  setStatus('Foto wordt geladen…');
  let converted = false, scaled = false, origW = 0, origH = 0;
  try {
    let blob = file;
    const tryDecode = async (b) => { const r = rasterize(await decodeImage(b)); scaled = r.scaled; origW = r.origW || r.w; origH = r.origH || r.h; return r.src; };
    let src;
    try { src = await tryDecode(blob); }
    catch (e) {
      const heic = isHeicLike(file) || await looksLikeHeic(file);
      if (!heic) throw e;
      setStatus('iPhone-foto (HEIC) wordt omgezet…');
      blob = await heicToBlob(file); converted = true;
      src = await tryDecode(blob);
    }
    // Safari kan HEIC vaak zelf lezen; als dat lukt, slaan we de omzetting over.
    setImage(src, file.name || 'foto');
    const bits = [];
    if (converted) bits.push('omgezet uit HEIC');
    if (scaled) bits.push(`verkleind van ${origW} × ${origH} px, zodat hij in het geheugen past`);
    setStatus(`Foto geladen: ${file.name || 'foto'} (${iw} × ${ih} px)${bits.length ? ' — ' + bits.join(', ') : ''}.`);
  } catch (e) {
    console.warn(e);
    if (String(e.message || e) === 'geen-heic2any' || isHeicLike(file)) {
      setStatus('Deze iPhone-foto (HEIC) kon niet worden omgezet. Open hem in Foto’s en exporteer als JPG, of kies een andere foto.', 'err');
    } else if ((file.size || 0) > 15e6) {
      setStatus('Deze foto is te groot voor deze browser. Maak hem kleiner of kies een andere foto.', 'err');
    } else {
      setStatus('Deze foto kon niet worden gelezen. Probeer een JPG of PNG, of een iPhone-foto (HEIC).', 'err');
    }
  }
}
function openPicker() { $('file').value = ''; $('file').click(); }
$('pick').onclick = (e) => { e.stopPropagation(); openPicker(); };
$('photodrop').onclick = (e) => { if (e.target.closest('button, input, a')) return; openPicker(); };
$('photodrop').onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (e.target.closest('button')) return; openPicker(); } };
$('file').onchange = (e) => { const f = e.target.files[0]; e.target.value = ''; loadFile(f); };
$('sample').onclick = (e) => { e.stopPropagation(); $('resetPhoto').click(); setImage(sampleImage(), 'voorbeeldfoto'); setStatus('Voorbeeldfoto geladen.'); };
$('resetPhoto').onclick = () => { $('zoom').value = 100; $('panX').value = 0; $('panY').value = 0; update(false); };
function bindDrop(el) {
  el.addEventListener('dragover', (e) => { e.preventDefault(); el.classList.add('over'); });
  el.addEventListener('dragleave', () => el.classList.remove('over'));
  el.addEventListener('drop', (e) => { e.preventDefault(); el.classList.remove('over'); loadFile(e.dataTransfer && e.dataTransfer.files[0]); });
}
bindDrop($('photodrop')); bindDrop($('stage'));
addEventListener('paste', (e) => {
  const cd = e.clipboardData; if (!cd) return;
  const files = [...(cd.files || [])];
  if (!files.length && cd.items) for (const it of cd.items) { if (it.kind === 'file') { const f = it.getAsFile(); if (f) files.push(f); } }
  if (files.length) { e.preventDefault(); loadFile(files[0]); }
});

// ---------- slepen, zoomen en tegel kiezen op het voorbeeld ----------
const pv = $('pv'); const ptrs = new Map(); let moved = 0, pinch0 = 0, zoom0 = 1;
pv.addEventListener('pointerdown', (e) => { pv.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); moved = 0; if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch0 = Math.hypot(a.x - b.x, a.y - b.y); zoom0 = +$('zoom').value; } pv.classList.add('drag'); });
pv.addEventListener('pointermove', (e) => {
  const p = ptrs.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; moved += Math.abs(dx) + Math.abs(dy);
  if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y); $('zoom').value = Math.max(50, Math.min(400, zoom0 * d / pinch0)); update(false); return; }
  if (!img) return; $('panX').value = Math.max(-100, Math.min(100, +$('panX').value + dx / (L.W * previewScale) * 100)); $('panY').value = Math.max(-100, Math.min(100, +$('panY').value + dy / (L.H * previewScale) * 100)); update(false);
});
const endPtr = (e) => {
  if (ptrs.has(e.pointerId) && ptrs.size === 1 && moved < 5) { const r = pv.getBoundingClientRect(); const x = (e.clientX - r.left - 8) / previewScale, y = (e.clientY - r.top - 8) / previewScale; let best = -1, bd = 1e9; L.tiles.forEach((t, i) => { const dd = Math.hypot(t.cx - x, t.cy - y); if (dd < bd) { bd = dd; best = i; } }); if (best >= 0 && bd < L.a * 1.16) { sel = best; update(false); setStatus(`Tegel ${L.tiles[sel].name} (nummer ${L.tiles[sel].n}) gekozen; download hem onder "Eén tegel apart downloaden".`); } }
  ptrs.delete(e.pointerId); pv.classList.remove('drag');
};
pv.addEventListener('pointerup', endPtr); pv.addEventListener('pointercancel', endPtr);
pv.addEventListener('wheel', (e) => { if (!img) return; e.preventDefault(); $('zoom').value = Math.max(50, Math.min(400, +$('zoom').value * Math.exp(-e.deltaY * 0.0015))); update(false); }, { passive: false });

// ---------- invoer ----------
for (const id of ['fit', 'bg', 'zoom', 'panX', 'panY', 'area', 'bleed', 'dpi', 'labels', 'planPhoto']) $(id).addEventListener('input', () => update(false));
for (const id of ['rows', 'cols', 'orient', 'size', 'measure', 'gap', 'T', 'rimW', 'rimH', 'recess', 'recD', 'clr', 'copies']) $(id).addEventListener('input', () => update(true));

// testhaken
hx.set = (o) => { for (const k in o) { const el = $(k); if (el.type === 'checkbox') el.checked = o[k]; else el.value = o[k]; } update(true); };
hx.setVariant = (v) => { variant = v; for (const x of $('variant').children) x.classList.toggle('on', x.dataset.v === v); update(true); };
hx.sample = () => $('sample').click();
hx.tilePng = async (i) => (await tilePng(L.tiles[i])).png;
hx.zip = async () => (await makeZip()).bytes;
hx.plan = planPng;
hx.P = () => P; hx.L = () => L; hx.tile = () => tile; hx.imgSize = () => [iw, ih]; hx.photoName = () => photoName;
hx.loadFile = (f) => loadFile(f);

setImage(sampleImage(), 'voorbeeldfoto');
initThree();
try { const m = await ManifoldModule(); m.setup(); wasm = m; hx.ready = true; update(true); }
catch (e) { console.warn(e); hx.error = String(e.message || e); setStatus('3D laden mislukt: ' + hx.error + '. Controleer je internetverbinding en herlaad de pagina. De PNG\'s en het legplan werken wel.', 'err'); }
