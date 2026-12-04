import ManifoldModule from 'https://cdn.jsdelivr.net/npm/manifold-3d@3.5.4/manifold.js';
import { NL, renderInterlaced, pngBytes, buildTestStrip, TEST_STEPS } from './lens.js';
import { buildStand, toSTL, to3MF, bboxOf } from './solid.js';

const $ = (id) => document.getElementById(id);
const S = { lpi: 60, dpi: 720, cardW: 63, cardH: 88, vertical: true, mirror: true, reverse: false, patchLen: 100, thick: 1.0, clear: 0.2, tilt: 12, depth: 8, notch: true };
const slots = [null, null, null];
let active = 0; let wasm = null; let stand = null; let testInfo = null; let viewV = 0; let busy = false;
const ln = (window.__ln = { ready: false, builds: 0, error: null });

// ---------- foto's laden ----------
const MAXSIDE = 3600;
function say(t, kind = '') { const m = $('msg'); m.textContent = t; m.className = 'msg ' + kind; }
function loadScript(src) { return new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('script')); document.head.appendChild(s); }); }
function decodeBlob(blob) {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(blob); const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); img.naturalWidth ? res(img) : rej(new Error('leeg')); };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('decode')); };
    img.src = url;
  });
}
// verkleinen in stappen van de helft: scherper dan in één keer
function toCanvas(img) {
  const w = img.naturalWidth || img.width, h = img.naturalHeight || img.height; const sc = Math.min(1, MAXSIDE / Math.max(w, h));
  const tw = Math.max(1, Math.round(w * sc)), th = Math.max(1, Math.round(h * sc));
  let cur = img, cw = w, ch = h;
  while (cw / 2 >= tw && ch / 2 >= th) {
    const c = document.createElement('canvas'); c.width = Math.round(cw / 2); c.height = Math.round(ch / 2); const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(cur, 0, 0, c.width, c.height); cur = c; cw = c.width; ch = c.height;
  }
  const c = document.createElement('canvas'); c.width = tw; c.height = th; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(cur, 0, 0, tw, th); return c;
}
async function fileToCanvas(file) {
  const isHeic = /hei[cf]/i.test(file.type) || /\.(heic|heif)$/i.test(file.name);
  if (!isHeic && file.type && !/^image\//.test(file.type)) throw new Error('Dit is geen afbeelding: ' + file.name);
  try { return toCanvas(await decodeBlob(file)); } catch (e) {
    if (!isHeic) throw new Error('Deze foto kon niet gelezen worden (' + file.name + '). Probeer een JPG of PNG.');
  }
  say('HEIC-foto wordt omgezet…');
  try {
    if (!window.heic2any) await loadScript('https://cdn.jsdelivr.net/npm/heic2any@0.0.4/dist/heic2any.min.js');
    let out = await window.heic2any({ blob: file, toType: 'image/jpeg', quality: 0.92 }); if (Array.isArray(out)) out = out[0];
    return toCanvas(await decodeBlob(out));
  } catch (e) {
    throw new Error('Deze browser kan HEIC niet openen en het omzetten lukte niet. Zet de foto om naar JPG (iPhone: Instellingen › Camera › Formaten › Meest compatibel, of kies de foto via de Foto\u2019s-app: die geeft een JPG) en probeer opnieuw.');
  }
}
async function setSlot(i, file) {
  try { const c = await fileToCanvas(file); slots[i] = { canvas: c, name: file.name || 'foto', zoom: 1, px: 0, py: 0 }; say(`Beeld ${i + 1}: ${file.name || 'foto'} geladen (${c.width} × ${c.height}).`, 'ok'); return true; }
  catch (e) { say(e.message, 'err'); return false; }
}
async function addFiles(files, start = active) {
  files = [...files].filter((f) => f && (!f.type || /^image\//.test(f.type) || /\.(heic|heif)$/i.test(f.name)));
  if (!files.length) { say('Geen afbeelding gevonden. Kies een JPG, PNG, WebP of HEIC.', 'err'); return; }
  if (files.length === 1) await setSlot(start, files[0]);
  else { for (let k = 0; k < files.length && k < 3; k++) await setSlot(k, files[k]); if (files.length > 3) say('Alleen de eerste 3 foto\u2019s zijn gebruikt.', 'err'); }
  renderSlots(); schedule();
}

// ---------- voorbeeldplaatjes (zelf getekend) ----------
function makeSample(k) {
  const W = 1600, H = 1600; const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
  const pal = [['#ffd27a', '#ff7a45', '#7a2e12', 'TOEN'], ['#7ad7ff', '#3d5afe', '#0b1b5a', 'NU'], ['#f6a6ff', '#a03cd6', '#31104a', 'STRAKS']][k];
  const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, pal[0]); g.addColorStop(1, pal[1]); x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.fillStyle = 'rgba(255,255,255,.9)'; x.beginPath(); x.arc(k === 1 ? 1150 : 450, 430, 190, 0, 7); x.fill();
  x.fillStyle = pal[2];
  if (k === 0) { x.beginPath(); x.moveTo(0, 1150); x.quadraticCurveTo(500, 850, 1000, 1100); x.quadraticCurveTo(1300, 1000, 1600, 1150); x.lineTo(1600, 1600); x.lineTo(0, 1600); x.fill(); }
  else if (k === 1) { for (let i = 0; i < 9; i++) { const bw = 150 + (i * 37) % 70, bh = 350 + ((i * 131) % 450); x.fillRect(i * 178, 1600 - bh, bw, bh); } }
  else { for (let i = 0; i < 40; i++) { x.fillStyle = '#fff'; x.beginPath(); x.arc((i * 397) % 1600, (i * 211) % 1100, 5 + (i % 4) * 4, 0, 7); x.fill(); } x.fillStyle = pal[2]; x.fillRect(0, 1300, 1600, 300); }
  x.fillStyle = '#fff'; x.font = 'bold 330px system-ui, Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.strokeStyle = pal[2]; x.lineWidth = 24; x.lineJoin = 'round';
  while (x.measureText(pal[3]).width > 1400) x.font = `bold ${parseInt(x.font.match(/(\d+)px/)[1], 10) - 20}px system-ui, Arial, sans-serif`;
  x.strokeText(pal[3], W / 2, 880); x.fillText(pal[3], W / 2, 880);
  return c;
}
function loadSamples() { for (let k = 0; k < 3; k++) slots[k] = { canvas: makeSample(k), name: ['toen', 'nu', 'straks'][k] + ' (voorbeeld)', zoom: 1, px: 0, py: 0 }; say('Voorbeeldfoto\u2019s geladen. Vervang ze door je eigen foto\u2019s.', 'ok'); renderSlots(); schedule(); }

// ---------- uitsnede (vullen + verschuiven) ----------
function coverRect(iw, ih, W, H, zoom, px, py) {
  const s = Math.max(W / iw, H / ih) * zoom; const sw = Math.min(iw, W / s), sh = Math.min(ih, H / s);
  return { s, sw, sh, sx: (iw - sw) * (0.5 + px / 2), sy: (ih - sh) * (0.5 + py / 2) };
}
const bandCv = document.createElement('canvas'); const bandCtx = bandCv.getContext('2d', { willReadFrequently: true });
function makeGetBand(imgs, W, H) {
  return async (j, x, y, w, h) => {
    const im = imgs[j]; const r = coverRect(im.canvas.width, im.canvas.height, W, H, im.zoom, im.px, im.py);
    bandCv.width = w; bandCv.height = h; bandCtx.imageSmoothingEnabled = true; bandCtx.imageSmoothingQuality = 'high';
    let sx = r.sx + x / r.s, sy = r.sy + y / r.s, sw = w / r.s, sh = h / r.s;
    sx = Math.max(0, Math.min(sx, im.canvas.width - sw)); sy = Math.max(0, Math.min(sy, im.canvas.height - sh));
    bandCtx.drawImage(im.canvas, sx, sy, Math.min(sw, im.canvas.width), Math.min(sh, im.canvas.height), 0, 0, w, h);
    return bandCtx.getImageData(0, 0, w, h).data;
  };
}
const used = () => slots.filter(Boolean);
const dims = () => ({ W: Math.round(S.cardW / 25.4 * S.dpi), H: Math.round(S.cardH / 25.4 * S.dpi) });

// ---------- slots tekenen ----------
function renderSlots() {
  const el = $('slots'); el.innerHTML = '';
  for (let i = 0; i < 3; i++) {
    const s = slots[i]; const d = document.createElement('div'); d.className = 'slot' + (s ? ' full' : '') + (i === active ? ' act' : ''); d.dataset.i = i;
    d.innerHTML = `<h3>Beeld ${i + 1}${i === 2 ? ' (optioneel)' : ''}</h3>
      <label class="ph" for="f${i}">${s ? '<canvas></canvas>' : '<span class="empty"><b>+</b><span>Tik of sleep een foto</span></span>'}</label>
      <input class="filein" type="file" id="f${i}" accept="image/*,.heic,.heif">
      ${s ? `<input type="range" min="100" max="400" value="${Math.round(s.zoom * 100)}" aria-label="Zoom beeld ${i + 1}"><div class="mini"><label class="btn" for="f${i}">Andere foto</label><button class="btn" type="button" data-clear>Wissen</button></div>` : ''}`;
    el.appendChild(d);
    d.addEventListener('click', () => { active = i; [...el.children].forEach((c, k) => c.classList.toggle('act', k === i)); });
    d.addEventListener('dragover', (e) => { e.preventDefault(); d.classList.add('over'); });
    d.addEventListener('dragleave', () => d.classList.remove('over'));
    d.addEventListener('drop', (e) => { e.preventDefault(); e.stopPropagation(); d.classList.remove('over'); addFiles(e.dataTransfer.files, i); });
    d.querySelector('input[type=file]').addEventListener('change', (e) => { const f = e.target.files; if (f && f.length) { active = i; addFiles(f, i); } e.target.value = ''; });
    if (s) {
      const cv = d.querySelector('canvas'); cv.width = 150; cv.height = Math.round(150 * S.cardH / S.cardW); s.cv = cv; drawThumb(i);
      d.querySelector('input[type=range]').addEventListener('input', (e) => { s.zoom = e.target.value / 100; drawThumb(i); schedule(); });
      d.querySelector('[data-clear]').addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); slots[i] = null; renderSlots(); schedule(); });
      let drag = null;
      cv.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); cv.setPointerCapture(e.pointerId); drag = { x: e.clientX, y: e.clientY }; });
      cv.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); });
      cv.addEventListener('pointermove', (e) => {
        if (!drag) return; const r = coverRect(s.canvas.width, s.canvas.height, cv.width, cv.height, s.zoom, s.px, s.py); const k = cv.width / cv.getBoundingClientRect().width;
        const dx = (e.clientX - drag.x) * k, dy = (e.clientY - drag.y) * k; drag = { x: e.clientX, y: e.clientY };
        const slx = s.canvas.width - r.sw, sly = s.canvas.height - r.sh;
        if (slx > 1e-6) s.px = Math.max(-1, Math.min(1, ((r.sx - dx / r.s) / slx - 0.5) * 2));
        if (sly > 1e-6) s.py = Math.max(-1, Math.min(1, ((r.sy - dy / r.s) / sly - 0.5) * 2));
        drawThumb(i); schedule();
      });
      const end = () => { drag = null; }; cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
      cv.addEventListener('wheel', (e) => { e.preventDefault(); s.zoom = Math.max(1, Math.min(4, s.zoom * (e.deltaY < 0 ? 1.06 : 1 / 1.06))); d.querySelector('input[type=range]').value = Math.round(s.zoom * 100); drawThumb(i); schedule(); }, { passive: false });
    }
  }
}
function drawThumb(i) {
  const s = slots[i]; if (!s || !s.cv) return; const cv = s.cv; const x = cv.getContext('2d'); const r = coverRect(s.canvas.width, s.canvas.height, cv.width, cv.height, s.zoom, s.px, s.py);
  x.imageSmoothingQuality = 'high'; x.drawImage(s.canvas, r.sx, r.sy, r.sw, r.sh, 0, 0, cv.width, cv.height);
}
function fixThumbRatio() { slots.forEach((s, i) => { if (s && s.cv) { s.cv.height = Math.round(150 * S.cardH / S.cardW); drawThumb(i); } }); document.querySelectorAll('.slot .ph').forEach((p) => { p.style.aspectRatio = `${S.cardW} / ${S.cardH}`; }); }

// ---------- simulatie ----------
let simData = null;
function buildSim() {
  const u = used(); const cv = $('sim'); const PW = 360, PH = Math.max(120, Math.min(560, Math.round(PW * S.cardH / S.cardW))); cv.width = PW; cv.height = PH;
  simData = u.map((im) => { bandCv.width = PW; bandCv.height = PH; const r = coverRect(im.canvas.width, im.canvas.height, PW, PH, im.zoom, im.px, im.py); bandCtx.imageSmoothingQuality = 'high'; bandCtx.drawImage(im.canvas, r.sx, r.sy, r.sw, r.sh, 0, 0, PW, PH); return bandCtx.getImageData(0, 0, PW, PH); });
  drawSim();
}
function simWeights(N, v) { // v 0..1 over the viewing range
  const u = v * N, bl = 0.15; const w = []; let s = 0;
  for (let j = 0; j < N; j++) { const d = Math.abs(u - (j + 0.5)); const a = Math.max(0, Math.min(1, (0.5 + bl - d) / (2 * bl))); w.push(a); s += a; }
  return s > 0 ? w.map((a) => a / s) : w.map((_, j) => (j === Math.min(N - 1, Math.floor(u)) ? 1 : 0));
}
function drawSim() {
  const cv = $('sim'); const x = cv.getContext('2d'); if (!simData || !simData.length) { x.clearRect(0, 0, cv.width, cv.height); x.fillStyle = '#eee'; x.fillRect(0, 0, cv.width, cv.height); x.fillStyle = '#5d6577'; x.font = '16px system-ui'; x.textAlign = 'center'; x.fillText('Kies eerst 2 of 3 foto\u2019s', cv.width / 2, cv.height / 2); $('seeing').textContent = ''; return; }
  const N = simData.length; const w = simWeights(N, viewV); const out = x.createImageData(cv.width, cv.height); const o = out.data;
  for (let k = 0; k < o.length; k += 4) { let r = 0, g = 0, b = 0; for (let j = 0; j < N; j++) { const a = w[j]; if (a > 0) { const d = simData[j].data; r += a * d[k]; g += a * d[k + 1]; b += a * d[k + 2]; } } o[k] = r; o[k + 1] = g; o[k + 2] = b; o[k + 3] = 255; }
  x.putImageData(out, 0, 0);
  let best = 0; w.forEach((a, j) => { if (a > w[best]) best = j; });
  $('seeing').textContent = `Je ziet nu: beeld ${best + 1}` + (w[best] < 0.95 ? ' (het wisselt)' : '');
}

// ---------- loep: stukje van het echte bestand ----------
let loepTok = 0;
async function drawLoep() {
  const u = used(); const cv = $('loep'); const x = cv.getContext('2d'); if (u.length < 2) { x.clearRect(0, 0, 160, 80); return; }
  const tok = ++loepTok; const { W, H } = dims(); const rw = Math.min(160, W), rh = Math.min(80, H);
  const data = await renderInterlaced({ W, H, N: u.length, P: S.dpi / S.lpi, vertical: S.vertical, reverse: S.reverse, region: { x: Math.max(0, Math.floor(W / 2 - rw / 2)), y: Math.max(0, Math.floor(H / 2 - rh / 2)), w: rw, h: rh }, getBand: makeGetBand(u, W, H) });
  if (tok !== loepTok) return; cv.width = rw; cv.height = rh; x.putImageData(new ImageData(data, rw, rh), 0, 0);
}

// ---------- controle ----------
function checks() {
  const ul = $('checks'); const items = []; const u = used(); const N = Math.max(2, u.length || 2); const { W, H } = dims();
  const P = S.dpi / S.lpi; const sp = P / N;
  items.push(['tip', `<b>${NL(P, 2)}</b> pixels per lens, <b>${NL(sp, 2)}</b> per strookje (${N} beelden). Een breuk is geen probleem: de steek wordt exact gehouden door te herberekenen, niet af te ronden.`]);
  if (sp >= 3) items.push(['ok', 'Genoeg pixels per strookje voor een scherpe flip.']);
  else if (sp >= 2) items.push(['warn', 'Strookjes van 2–3 pixels: kan, maar de randen worden zachter. Een hogere dpi helpt.']);
  else items.push(['err', 'Te weinig pixels per strookje: de beelden lopen door elkaar. Verhoog de dpi (Omni: 720) of kies een lens met minder LPI.']);
  const mp = W * H / 1e6; const mb = W * H * 4 / 1048576;
  items.push([mp > 16.7 ? 'warn' : 'ok', `Afdruk: ${W} × ${H} pixels (${NL(mp, 1)} megapixel, werkgeheugen ca. ${Math.round(mb)} MB).` + (mp > 16.7 ? ' Op iPhone/iPad is dit waarschijnlijk te groot; kies een lagere dpi of doe het op een computer.' : '')]);
  const lenses = (S.vertical ? S.cardW : S.cardH) / 25.4 * S.lpi;
  items.push(['tip', `Over de kaart liggen ca. ${Math.round(lenses)} lenzen. Een LPI die 1% afwijkt, schuift het beeld over de kaart ongeveer ${NL(lenses / 100, 1)} lens op: ijk dus met de testplaat.`]);
  u.forEach((im, i) => { const r = coverRect(im.canvas.width, im.canvas.height, W, H, im.zoom, im.px, im.py); const d = r.sw / (S.cardW / 25.4); if (d < 150) items.push(['warn', `Beeld ${i + 1}: ca. ${Math.round(d)} dpi effectief; wat korrelig. Een grotere foto of minder inzoomen geeft meer detail.`]); });
  if (u.length < 2) items.push(['err', 'Kies minstens 2 foto\u2019s om een bestand te maken.']);
  else items.push(['ok', `${u.length} beelden klaar${S.mirror ? '; de afdruk wordt gespiegeld (print op de achterkant van de lens)' : '; niet gespiegeld (los geprint, achter de lens)'}.`]);
  ul.innerHTML = items.map(([k, t]) => `<li class="${k}">${t}</li>`).join('');
  $('dlPng').disabled = u.length < 2 || busy;
}

// ---------- testplaat ----------
function fillBest() {
  const sel = $('best'); const keep = sel.value || '0'; sel.innerHTML = '';
  TEST_STEPS.forEach((d, i) => { const v = S.lpi * (1 + d / 100); const o = document.createElement('option'); o.value = String(d); o.textContent = `${d > 0 ? '+' : d < 0 ? '\u2212' : '\u00b1'}${NL(Math.abs(d))}% → ${NL(v)} LPI`; sel.appendChild(o); });
  sel.value = keep;
}
function drawTestPreview() {
  testInfo = buildTestStrip({ dpi: S.dpi, lpi: S.lpi, vertical: S.vertical, mirror: S.mirror, patchLen: S.patchLen });
  const cv = $('testprev'); cv.width = testInfo.canvas.width; cv.height = testInfo.canvas.height; cv.getContext('2d').drawImage(testInfo.canvas, 0, 0);
  $('testinfo').textContent = `Testplaat: ${NL(testInfo.widthMm, 0)} × ${NL(testInfo.heightMm, 0)} mm bij ${NL(S.lpi, 2)} LPI en ${S.dpi} dpi (13 blokken van \u22121,5% tot +1,5%).` + (S.mirror ? ' De tekst staat gespiegeld in beeld, omdat je op de achterkant van de lens print.' : '');
}

// ---------- standaard ----------
let viewer = null;
async function initViewer() {
  try {
    const THREE = await import('three'); const { OrbitControls } = await import('three/addons/controls/OrbitControls.js');
    const el = $('viewer'); const r = new THREE.WebGLRenderer({ antialias: true, alpha: true }); r.setPixelRatio(Math.min(2, devicePixelRatio || 1)); el.appendChild(r.domElement);
    const scene = new THREE.Scene(); const cam = new THREE.PerspectiveCamera(40, 1, 1, 2000); cam.up.set(0, 0, 1);
    scene.add(new THREE.HemisphereLight(0xffffff, 0x8a8478, 1.0)); const dl = new THREE.DirectionalLight(0xffffff, 1.6); dl.position.set(60, -120, 160); scene.add(dl);
    const ctl = new OrbitControls(cam, r.domElement); ctl.enableDamping = true;
    viewer = { THREE, r, scene, cam, ctl, mesh: null, card: null, el };
    const fit = () => { const w = el.clientWidth || 300, h = el.clientHeight || 300; r.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); };
    new ResizeObserver(fit).observe(el); fit();
    const loop = () => { ctl.update(); r.render(scene, cam); requestAnimationFrame(loop); }; loop();
  } catch (e) { viewer = null; $('viewer').innerHTML = '<div class="vhint" style="position:static;padding:12px">De 3D-weergave kon niet laden; de bestanden werken wel.</div>'; }
}
function showStand() {
  if (!viewer || !stand) return; const { THREE, scene, cam, ctl } = viewer; const m = stand.mesh; const d = stand.dims;
  if (viewer.mesh) { viewer.mesh.geometry.dispose(); scene.remove(viewer.mesh); } if (viewer.card) { viewer.card.geometry.dispose(); scene.remove(viewer.card); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(m.pos, 3)); g.setIndex(new THREE.BufferAttribute(m.idx, 1)); g.computeVertexNormals();
  viewer.mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0xe8e2d6, roughness: 0.6, metalness: 0.05, flatShading: true })); scene.add(viewer.mesh);
  const cg = new THREE.BoxGeometry(S.cardW, S.thick, S.cardH); cg.translate(0, 0, S.cardH / 2);
  const card = new THREE.Mesh(cg, new THREE.MeshStandardMaterial({ color: 0x4f6bff, transparent: true, opacity: 0.55 })); card.rotation.x = -S.tilt * Math.PI / 180; card.position.set(d.L / 2, d.front, d.zb); scene.add(card); viewer.card = card;
  if (!viewer.framed) { viewer.framed = true; const c = new THREE.Vector3(d.L / 2, d.D / 2, S.cardH / 3); ctl.target.copy(c); const R = Math.max(d.L, S.cardH) * 2.3; cam.position.set(c.x + R * 0.35, c.y - R, c.z + R * 0.45); ctl.update(); }
}
async function rebuildStand() {
  if (!wasm) return; const old = stand;
  try { stand = buildStand(wasm, { cardW: S.cardW, cardH: S.cardH, thick: S.thick, clear: S.clear, tilt: S.tilt, depth: S.depth, notch: S.notch }); }
  catch (e) { stand = null; $('standInfo').textContent = 'Standaard maken lukte niet: ' + e.message; $('dlStl').disabled = $('dl3mf').disabled = true; return; }
  const d = stand.dims; const bb = bboxOf(stand.mesh);
  $('standInfo').innerHTML = `Formaat: <b>${NL(bb.size[0], 1)} × ${NL(bb.size[1], 1)} × ${NL(bb.size[2], 1)} mm</b> (breed × diep × hoog). Gleuf: ${NL(d.ts, 2)} mm breed × ${NL(d.slotW, 1)} mm lang, ${S.tilt}° achterover. Print met de onderkant op het bed, zonder support. ` +
    (stand.check.ok ? `<span style="color:var(--ok)">✔ Dicht (${stand.check.tris} driehoeken).</span>` : `<span style="color:var(--err)">✖ Mesh niet dicht: ${stand.check.why}</span>`) +
    (bb.size[0] > 270 || bb.size[1] > 270 ? ' <span style="color:var(--err)">✖ Past niet op het bed van 270 mm.</span>' : '');
  $('dlStl').disabled = $('dl3mf').disabled = !stand.check.ok; showStand(); ln.builds++; if (old) old.mesh = null;
}

// ---------- downloads ----------
function save(bytes, name, type) { const b = new Blob([bytes], { type }); const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000); }
const fname = (base) => `${base}-${NL(S.cardW, 0)}x${NL(S.cardH, 0)}mm-${NL(S.lpi, 2).replace(',', '_')}lpi-${S.dpi}dpi`;
async function weaveBytes(onProgress) {
  const u = used(); if (u.length < 2) throw new Error('Kies minstens 2 foto\u2019s.'); const { W, H } = dims();
  if (W * H > 120e6) throw new Error('Dit bestand wordt te groot. Kies een lagere dpi of een kleiner kaartformaat.');
  const data = await renderInterlaced({ W, H, N: u.length, P: S.dpi / S.lpi, vertical: S.vertical, reverse: S.reverse, mirror: S.mirror, getBand: makeGetBand(u, W, H), onProgress });
  const c = document.createElement('canvas'); c.width = W; c.height = H; c.getContext('2d').putImageData(new ImageData(data, W, H), 0, 0);
  const bytes = await pngBytes(c, S.dpi); c.width = c.height = 1; return bytes;
}
async function dlPng() {
  busy = true; $('dlPng').disabled = true;
  try { const bytes = await weaveBytes((p) => { $('prog').textContent = `Bezig… ${Math.round(p * 100)}%`; }); save(bytes, fname('lenticulair') + '.png', 'image/png'); $('prog').textContent = `Klaar (${NL(bytes.length / 1048576, 1)} MB).`; }
  catch (e) { $('prog').textContent = ''; say(e.message, 'err'); }
  busy = false; checks();
}
async function testBytes() { const t = buildTestStrip({ dpi: S.dpi, lpi: S.lpi, vertical: S.vertical, mirror: S.mirror, patchLen: S.patchLen }); return pngBytes(t.canvas, S.dpi); }

// ---------- bediening ----------
let tmr = 0;
function schedule() { clearTimeout(tmr); tmr = setTimeout(update, 120); }
function readInputs() {
  const sel = $('lpiSel').value; S.lpi = sel === 'eigen' ? Math.max(10, Math.min(200, parseFloat($('lpiCustom').value) || 60)) : parseFloat(sel);
  $('lpiCustomRow').hidden = sel !== 'eigen';
  S.dpi = parseInt($('dpi').value, 10);
  S.cardW = Math.max(20, parseFloat($('cardW').value) || 63); S.cardH = Math.max(20, parseFloat($('cardH').value) || 88);
  S.vertical = $('dir').value === 'v'; S.mirror = $('mirror').value === '1'; S.reverse = $('reverse').checked;
  S.patchLen = Math.max(40, Math.min(300, parseFloat($('patchLen').value) || 100));
  S.thick = parseFloat($('thick').value); S.clear = Math.max(0, parseFloat($('clear').value) || 0); S.tilt = Math.max(0, Math.min(25, parseFloat($('tilt').value) || 0)); S.depth = Math.max(4, Math.min(20, parseFloat($('depth').value) || 8)); S.notch = $('notch').checked;
  $('o-thick').textContent = NL(S.thick, 2) + ' mm';
}
let lastKey = '';
function update() {
  readInputs(); fixThumbRatio(); checks(); buildSim(); drawLoep().catch(() => {});
  const tk = [S.lpi, S.dpi, S.vertical, S.mirror, S.patchLen].join('|'); if (tk !== lastKey) { lastKey = tk; fillBest(); drawTestPreview(); }
  const sk = [S.cardW, S.cardH, S.thick, S.clear, S.tilt, S.depth, S.notch].join('|'); if (sk !== update.sk) { update.sk = sk; rebuildStand(); }
}
for (const id of ['lpiSel', 'lpiCustom', 'dpi', 'cardW', 'cardH', 'dir', 'mirror', 'reverse', 'patchLen', 'thick', 'clear', 'tilt', 'depth', 'notch']) $(id).addEventListener('input', () => { if (id === 'cardW' || id === 'cardH') { $('cardSel').value = 'eigen'; } schedule(); });
$('cardSel').addEventListener('change', () => { const v = $('cardSel').value; if (v !== 'eigen') { const [w, h] = v.split('x'); $('cardW').value = w; $('cardH').value = h; } schedule(); });
$('swap').addEventListener('click', () => { const w = $('cardW').value; $('cardW').value = $('cardH').value; $('cardH').value = w; $('cardSel').value = 'eigen'; schedule(); });
$('sample').addEventListener('click', loadSamples);
$('fileMulti').addEventListener('change', (e) => { if (e.target.files.length) addFiles(e.target.files, 0); e.target.value = ''; });
$('dlPng').addEventListener('click', dlPng);
$('dlTest').addEventListener('click', async () => { try { save(await testBytes(), fname('lpi-testplaat') + '.png', 'image/png'); } catch (e) { say(e.message, 'err'); } });
$('useBest').addEventListener('click', () => {
  const d = parseFloat($('best').value); const v = Math.round(S.lpi * (1 + d / 100) * 100) / 100; $('lpiSel').value = 'eigen'; $('lpiCustom').value = String(v); lastKey = ''; schedule(); say(`Lens-LPI is nu ${NL(v)}. Maak de PNG opnieuw met deze waarde.`, 'ok');
});
$('dlStl').addEventListener('click', () => { if (stand) save(toSTL(stand.mesh), `kaartstandaard-${NL(S.cardW, 0)}mm-${NL(S.thick, 2).replace(',', '_')}mm.stl`, 'model/stl'); });
$('dl3mf').addEventListener('click', () => { if (stand) save(to3MF(stand.mesh, { dims: stand.dims }), `kaartstandaard-${NL(S.cardW, 0)}mm-${NL(S.thick, 2).replace(',', '_')}mm.3mf`, 'model/3mf'); });
$('view').addEventListener('input', () => { viewV = $('view').value / 1000; drawSim(); });
$('sim').addEventListener('pointermove', (e) => { if ($('auto').checked) return; const r = $('sim').getBoundingClientRect(); viewV = Math.max(0, Math.min(0.999, (e.clientX - r.left) / r.width)); $('view').value = Math.round(viewV * 1000); drawSim(); });
$('sim').addEventListener('pointerdown', (e) => { $('sim').setPointerCapture(e.pointerId); });
let raf = 0; $('auto').addEventListener('change', () => { cancelAnimationFrame(raf); if ($('auto').checked) { const t0 = performance.now(); const f = (t) => { viewV = (1 - Math.cos((t - t0) / 1500)) / 2 * 0.999; $('view').value = Math.round(viewV * 1000); drawSim(); raf = requestAnimationFrame(f); }; raf = requestAnimationFrame(f); } });
// slepen en plakken overal op de pagina
window.addEventListener('dragover', (e) => { e.preventDefault(); });
window.addEventListener('drop', (e) => { e.preventDefault(); if (e.dataTransfer && e.dataTransfer.files.length) addFiles(e.dataTransfer.files, slots.findIndex((s) => !s) < 0 ? 0 : slots.findIndex((s) => !s)); });
window.addEventListener('paste', (e) => { const fs = []; for (const it of e.clipboardData ? e.clipboardData.items : []) if (it.kind === 'file' && /^image\//.test(it.type)) fs.push(it.getAsFile()); if (fs.length) { e.preventDefault(); const i = slots.findIndex((s) => !s); addFiles(fs, i < 0 ? active : i); } });

renderSlots(); readInputs(); update(); initViewer().then(showStand);
try { const m = await ManifoldModule(); m.setup(); wasm = m; update.sk = ''; update(); ln.ready = true; } catch (e) { ln.error = String(e); $('standInfo').textContent = 'Manifold kon niet laden (internet nodig voor jsDelivr). De PNG\u2019s werken wel.'; }

// hulp voor tests
Object.assign(ln, {
  S, slots, setSlots: async (files) => { for (let i = 0; i < files.length; i++) await setSlot(i, files[i]); renderSlots(); update(); },
  set: (o) => { Object.assign(S, o); const ids = { lpi: ['lpiSel', 'eigen'] }; if ('lpi' in o) { $('lpiSel').value = [40, 50, 60, 75, 100].includes(o.lpi) ? String(o.lpi) : 'eigen'; $('lpiCustom').value = o.lpi; } if ('dpi' in o) $('dpi').value = o.dpi; if ('cardW' in o) $('cardW').value = o.cardW; if ('cardH' in o) $('cardH').value = o.cardH; if ('vertical' in o) $('dir').value = o.vertical ? 'v' : 'h'; if ('mirror' in o) $('mirror').value = o.mirror ? '1' : '0'; if ('reverse' in o) $('reverse').checked = o.reverse; if ('thick' in o) $('thick').value = o.thick; if ('tilt' in o) $('tilt').value = o.tilt; if ('depth' in o) $('depth').value = o.depth; if ('notch' in o) $('notch').checked = o.notch; if ('clear' in o) $('clear').value = o.clear; if ('patchLen' in o) $('patchLen').value = o.patchLen; update.sk = ''; update(); },
  png: async () => Array.from(await weaveBytes()), test: async () => Array.from(await testBytes()),
  stl: () => Array.from(toSTL(stand.mesh)), threemf: () => Array.from(to3MF(stand.mesh, { dims: stand.dims })), stand: () => ({ dims: stand.dims, check: stand.check, vol: stand.vol }),
  addFiles,
});
