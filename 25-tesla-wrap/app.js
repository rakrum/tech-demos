'use strict';
// Tesla wrap- & stickermaker · Tech demo 25
const $ = (id) => document.getElementById(id);
const S = 1024;
const REPO = 'teslamotors/custom-wraps';
const SHA = '86c7d31454caf0f20af6f6af105f577643f13bce'; // vaste versie van Tesla's repo
const MODELS = [
  { id: 'modely', name: 'Model Y (t/m 2024, ook 2022)' },
  { id: 'modely-2025-base', name: 'Model Y 2025+ Standard' },
  { id: 'modely-2025-premium', name: 'Model Y 2025+ Premium' },
  { id: 'modely-2025-performance', name: 'Model Y 2025+ Performance' },
  { id: 'modely-l', name: 'Model Y L' },
];
const CDN = 'https://cdn.jsdelivr.net/npm/';
const FONTS = [
  { key: 'bebas', name: 'Bebas Neue', fam: 'Bebas Neue', file: 'bebas-neue/files/bebas-neue-latin-400-normal.woff' },
  { key: 'oswald', name: 'Oswald Bold', fam: 'Oswald', file: 'oswald/files/oswald-latin-700-normal.woff' },
  { key: 'anton', name: 'Anton', fam: 'Anton', file: 'anton/files/anton-latin-400-normal.woff' },
  { key: 'roboto', name: 'Roboto Black', fam: 'Roboto', file: 'roboto/files/roboto-latin-900-normal.woff' },
  { key: 'orbitron', name: 'Orbitron (techniek)', fam: 'Orbitron', file: 'orbitron/files/orbitron-latin-900-normal.woff' },
  { key: 'marker', name: 'Permanent Marker (handschrift)', fam: 'Permanent Marker', file: 'permanent-marker/files/permanent-marker-latin-400-normal.woff' },
  { key: 'lobster', name: 'Lobster (schrijfletters)', fam: 'Lobster', file: 'lobster/files/lobster-latin-400-normal.woff' },
  { key: 'pacifico', name: 'Pacifico (schrijfletters)', fam: 'Pacifico', file: 'pacifico/files/pacifico-latin-400-normal.woff' },
].map((f) => ({ ...f, url: CDN + '@fontsource/' + f.file }));
const PATTERNS = [
  ['plain', 'Effen'], ['gradient', 'Verloop'], ['stripes', 'Strepen'], ['checker', 'Ruiten'],
  ['dots', 'Stippen'], ['carbon', 'Carbon'], ['camo', 'Camouflage'],
];
const PRESETS = [
  { name: 'Zonsondergang', pattern: 'gradient', c1: '#ff4e6a', c2: '#ffb347', c3: '#ffffff', scale: 50, angle: 90, texts: [{ text: 'MIJN Y', font: 'bebas', color: '#ffffff', size: 150 }] },
  { name: 'Racegroen', pattern: 'stripes', c1: '#0b3d2e', c2: '#d4af37', c3: '#ffffff', scale: 12, angle: 90, texts: [] },
  { name: 'Camo', pattern: 'camo', c1: '#5b6236', c2: '#2c3320', c3: '#b3a77d', scale: 20, angle: 0, texts: [] },
  { name: 'Carbon', pattern: 'carbon', c1: '#0f0f10', c2: '#4a4a4f', c3: '#ffffff', scale: 20, angle: 0, texts: [] },
  { name: 'Kerst', pattern: 'dots', c1: '#a60f1f', c2: '#ffffff', c3: '#ffffff', scale: 25, angle: 30, texts: [{ text: 'Fijne feestdagen', font: 'lobster', color: '#ffffff', size: 120, outline: '#0b5d1e', ow: 8 }] },
  { name: 'Schaakbord', pattern: 'checker', c1: '#111111', c2: '#f2f2f2', c3: '#ffffff', scale: 30, angle: 0, texts: [] },
];

const st = {
  model: 'modely', pattern: 'gradient', c1: '#ff4e6a', c2: '#ffb347', c3: '#ffffff', scale: 50, angle: 90, seed: 7,
  overrides: {}, layers: [], sel: -1, tool: 'move', showLines: true, panelColor: '#ffffff',
};
let nextId = 1;
const mk = (w = S, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const tpl = { ready: false, mask: null, outline: null, labels: null, panels: [], home: { x: 512, y: 512 }, img: null };
const view = $('view'), vg = view.getContext('2d');
const fontOk = {};

// ---------- laden ----------
function loadImg(src, cors = true) {
  return new Promise((res, rej) => { const i = new Image(); if (cors) i.crossOrigin = 'anonymous'; i.onload = () => res(i); i.onerror = () => rej(new Error('laden mislukt: ' + src)); i.src = src; });
}
async function loadRemote(path) {
  const urls = [`https://cdn.jsdelivr.net/gh/${REPO}@${SHA}/${path}`, `https://raw.githubusercontent.com/${REPO}/${SHA}/${path}`];
  let last;
  for (const u of urls) { try { return await loadImg(u); } catch (e) { last = e; } }
  throw last;
}
function loadScript(src) {
  return new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('script ' + src)); document.head.appendChild(s); });
}
const libs = {};
function lib(name, src, test) { if (test()) return Promise.resolve(); return (libs[name] ||= loadScript(src)); }
window.loadLibs = {
  opentype: () => lib('ot', CDN + 'opentype.js@1.3.4/dist/opentype.min.js', () => window.opentype),
  tracer: () => lib('it', CDN + 'imagetracerjs@1.2.6/imagetracer_v1.2.6.js', () => window.ImageTracer),
  clipper: () => lib('cl', CDN + 'clipper-lib@6.4.2/clipper.js', () => window.ClipperLib),
};
FONTS.forEach((f) => {
  try {
    new FontFace(f.fam, `url(${f.url})`).load().then((ff) => { document.fonts.add(ff); fontOk[f.key] = true; dirty(); }).catch(() => {});
  } catch {}
});

function setTemplate(img) {
  const c = mk(); const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(img, 0, 0, S, S);
  const d = g.getImageData(0, 0, S, S).data;
  const maskC = mk(), mg = maskC.getContext('2d'); const mi = mg.createImageData(S, S);
  const outC = mk(), og = outC.getContext('2d'); const oi = og.createImageData(S, S);
  const lab = new Int16Array(S * S);
  for (let i = 0; i < S * S; i++) {
    const a = d[i * 4 + 3]; const l = (d[i * 4] + d[i * 4 + 1] + d[i * 4 + 2]) / 3;
    mi.data[i * 4 + 3] = a;
    oi.data[i * 4 + 3] = a * (1 - l / 255) * (1 - l / 255) | 0; oi.data[i * 4] = 20; oi.data[i * 4 + 1] = 28; oi.data[i * 4 + 2] = 45;
  }
  mg.putImageData(mi, 0, 0); og.putImageData(oi, 0, 0);
  // panelen = aaneengesloten delen van het sjabloon
  const q = new Int32Array(S * S); let n = 0; const panels = [];
  for (let s = 0; s < S * S; s++) {
    if (d[s * 4 + 3] === 0 || lab[s]) continue;
    n++; let h = 0, t = 0, cnt = 0, sx = 0, sy = 0; q[t++] = s; lab[s] = n;
    while (h < t) {
      const p = q[h++]; cnt++; const x = p % S, y = (p / S) | 0; sx += x; sy += y;
      if (x > 0 && !lab[p - 1] && d[(p - 1) * 4 + 3]) { lab[p - 1] = n; q[t++] = p - 1; }
      if (x < S - 1 && !lab[p + 1] && d[(p + 1) * 4 + 3]) { lab[p + 1] = n; q[t++] = p + 1; }
      if (y > 0 && !lab[p - S] && d[(p - S) * 4 + 3]) { lab[p - S] = n; q[t++] = p - S; }
      if (y < S - 1 && !lab[p + S] && d[(p + S) * 4 + 3]) { lab[p + S] = n; q[t++] = p + S; }
    }
    panels.push({ id: n, area: cnt, cx: sx / cnt, cy: sy / cnt });
  }
  // beginplek voor nieuwe lagen: een punt in het grootste paneel
  const big = panels.slice().sort((a, b) => b.area - a.area)[0];
  let home = { x: 512, y: 512 };
  if (big) {
    let best = null, bd = 1e12;
    for (let y = 0; y < S; y += 4) for (let x = 0; x < S; x += 4) if (lab[y * S + x] === big.id) { const dd = (x - big.cx) ** 2 + (y - big.cy) ** 2; if (dd < bd) { bd = dd; best = { x, y }; } }
    if (best) home = best;
  }
  Object.assign(tpl, { ready: true, mask: maskC, outline: outC, labels: lab, panels, home, img });
  panelCache.clear(); st.overrides = {};
  $('panelInfo').textContent = panels.length + ' panelen in dit sjabloon';
  $('tplFallback').hidden = true;
  dirty();
}
const panelCache = new Map();
function panelFill(id, col) {
  const key = id + col; if (panelCache.has(key)) return panelCache.get(key);
  const c = mk(), g = c.getContext('2d'); const im = g.createImageData(S, S);
  const r = parseInt(col.slice(1, 3), 16), gg = parseInt(col.slice(3, 5), 16), b = parseInt(col.slice(5, 7), 16);
  for (let i = 0; i < S * S; i++) if (tpl.labels[i] === id) { im.data[i * 4] = r; im.data[i * 4 + 1] = gg; im.data[i * 4 + 2] = b; im.data[i * 4 + 3] = 255; }
  g.putImageData(im, 0, 0);
  if (panelCache.size > 40) panelCache.clear();
  panelCache.set(key, c); return c;
}
let carImg = null;
async function loadModel(id) {
  st.model = id; tpl.ready = false; $('modelHint').textContent = 'Sjabloon laden…';
  try {
    const t = await loadRemote(id + '/template.png');
    setTemplate(t);
    $('modelHint').textContent = id === 'modely' ? 'Voor een Model Y uit 2022 is dit sjabloon (“Model Y”) bedoeld.' : 'Let op: dit sjabloon is voor nieuwere Model Y-uitvoeringen; een 2022 Model Y gebruikt “Model Y” bovenaan.';
    loadRemote(id + '/vehicle_image.png').then((i) => { carImg = i; updateCar(); }).catch(() => { carImg = null; });
  } catch (e) {
    console.warn(e); $('modelHint').textContent = ''; $('tplFallback').hidden = false;
  }
}
MODELS.forEach((m) => { const o = document.createElement('option'); o.value = m.id; o.textContent = m.name; $('model').appendChild(o); });
$('model').onchange = () => loadModel($('model').value);
$('pickTpl').onclick = () => $('tplFile').click();
$('tplFile').onchange = async (e) => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { setTemplate(await loadImg(URL.createObjectURL(f), false)); } catch { $('tplFallback').hidden = false; } };

// ---------- patronen ----------
function rng(seed) { let s = seed >>> 0; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; }
function noise2(seed, cell) {
  const N = 256, g = new Float32Array(N * N), r = rng(seed); for (let i = 0; i < g.length; i++) g[i] = r();
  const sm = (t) => t * t * (3 - 2 * t);
  return (x, y) => {
    const gx = x / cell, gy = y / cell, x0 = Math.floor(gx), y0 = Math.floor(gy), fx = sm(gx - x0), fy = sm(gy - y0);
    const a = g[(y0 & 255) * N + (x0 & 255)], b = g[(y0 & 255) * N + ((x0 + 1) & 255)], c = g[((y0 + 1) & 255) * N + (x0 & 255)], d = g[((y0 + 1) & 255) * N + ((x0 + 1) & 255)];
    return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy;
  };
}
const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const shade = (h, k) => { const [r, g, b] = hex(h); const f = (v) => Math.max(0, Math.min(255, Math.round(v * k))); return '#' + [f(r), f(g), f(b)].map((v) => v.toString(16).padStart(2, '0')).join(''); };
let patKey = '', patCanvas = null;
function patternCanvas() {
  const key = [st.pattern, st.c1, st.c2, st.c3, st.scale, st.angle, st.seed].join('|');
  if (key === patKey && patCanvas) return patCanvas;
  const c = mk(), g = c.getContext('2d'); const fs = 8 + st.scale * 4; const a = st.angle * Math.PI / 180;
  g.fillStyle = st.c1; g.fillRect(0, 0, S, S);
  const rotated = (fn) => { g.save(); g.translate(S / 2, S / 2); g.rotate(a); fn(); g.restore(); };
  switch (st.pattern) {
    case 'gradient': {
      const r = S * 0.72, dx = Math.cos(a) * r, dy = Math.sin(a) * r, gr = g.createLinearGradient(S / 2 - dx, S / 2 - dy, S / 2 + dx, S / 2 + dy);
      gr.addColorStop(0, st.c1); gr.addColorStop(1, st.c2); g.fillStyle = gr; g.fillRect(0, 0, S, S); break;
    }
    case 'stripes': rotated(() => { g.fillStyle = st.c2; const n = Math.ceil(S * 1.5 / fs / 2) + 2; for (let i = -n; i <= n; i++) g.fillRect(i * 2 * fs - fs / 2, -S * 1.5, fs, S * 3); }); break;
    case 'checker': rotated(() => { g.fillStyle = st.c2; const n = Math.ceil(S * 1.5 / fs) + 2; for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) if ((i + j) & 1) g.fillRect(i * fs - fs / 2, j * fs - fs / 2, fs, fs); }); break;
    case 'dots': rotated(() => { g.fillStyle = st.c2; const p = fs * 1.4, n = Math.ceil(S * 1.5 / p) + 2; for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) { g.beginPath(); g.arc(i * p + (j & 1 ? p / 2 : 0), j * p * 0.87, fs * 0.34, 0, 7); g.fill(); } }); break;
    case 'carbon': {
      const t = mk(16), tg = t.getContext('2d'); const im = tg.createImageData(16, 16); const [r1, g1, b1] = hex(st.c1), [r2, g2, b2] = hex(st.c2);
      for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
        const blk = ((x >> 2) + (y >> 2)) & 1; const v = blk ? (y & 3) / 3 : (x & 3) / 3; const k = 0.15 + 0.85 * (blk ? v : 1 - v) * 0.8; const i = (y * 16 + x) * 4;
        im.data[i] = r1 + (r2 - r1) * k; im.data[i + 1] = g1 + (g2 - g1) * k; im.data[i + 2] = b1 + (b2 - b1) * k; im.data[i + 3] = 255;
      }
      tg.putImageData(im, 0, 0); const pat = g.createPattern(t, 'repeat'); const z = Math.max(0.5, st.scale / 12);
      g.save(); g.scale(z, z); g.fillStyle = pat; g.fillRect(0, 0, S / z, S / z); g.restore(); break;
    }
    case 'camo': {
      const cell = fs * 2.2, nA = noise2(st.seed, cell), nA2 = noise2(st.seed + 11, cell / 2.3), nB = noise2(st.seed + 101, cell), nB2 = noise2(st.seed + 211, cell / 2.1);
      const im = g.createImageData(S, S); const col = [hex(st.c1), hex(st.c2), hex(st.c3), hex(shade(st.c1, 0.45))];
      for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
        const A = 0.7 * nA(x, y) + 0.3 * nA2(x, y), B = 0.7 * nB(x, y) + 0.3 * nB2(x, y);
        const k = A > 0.56 ? 1 : B > 0.58 ? 2 : (A + B < 0.82 ? 3 : 0); const i = (y * S + x) * 4;
        im.data[i] = col[k][0]; im.data[i + 1] = col[k][1]; im.data[i + 2] = col[k][2]; im.data[i + 3] = 255;
      }
      g.putImageData(im, 0, 0); break;
    }
  }
  patKey = key; patCanvas = c; return c;
}

// ---------- lagen ----------
const fontByKey = (k) => FONTS.find((f) => f.key === k) || FONTS[0];
function textLines(L) { return String(L.text || '').split('\n'); }
function textBaseline(L, i, n) { const lh = L.size * 1.15; return (i - (n - 1) / 2) * lh + L.size * 0.35; }
function layerBox(L) { // halve breedte/hoogte in sjabloonpixels (voor selectiekader en klikken)
  if (L.type === 'image') { const w = L.size, h = L.size * L.bmp.height / L.bmp.width; return { w: w / 2, h: h / 2 }; }
  const g = vg; g.save(); g.font = `${L.size}px "${fontByKey(L.font).fam}", sans-serif`;
  const lines = textLines(L); let w = 1; for (const l of lines) w = Math.max(w, g.measureText(l).width); g.restore();
  return { w: w / 2 + L.ow / 2, h: lines.length * L.size * 1.15 / 2 };
}
function drawLayer(g, L) {
  g.save(); g.globalAlpha = L.opacity; g.translate(L.x, L.y); g.rotate(L.rot * Math.PI / 180); g.scale(L.flip ? -1 : 1, 1);
  if (L.type === 'image') { const w = L.size, h = L.size * L.bmp.height / L.bmp.width; g.drawImage(L.bmp, -w / 2, -h / 2, w, h); }
  else {
    g.font = `${L.size}px "${fontByKey(L.font).fam}", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.lineJoin = 'round';
    const lines = textLines(L);
    lines.forEach((t, i) => {
      const y = textBaseline(L, i, lines.length);
      if (L.ow > 0) { g.lineWidth = L.ow; g.strokeStyle = L.outline; g.strokeText(t, 0, y); }
      g.fillStyle = L.color; g.fillText(t, 0, y);
    });
  }
  g.restore();
}
function compose() {
  const c = mk(), g = c.getContext('2d');
  g.drawImage(patternCanvas(), 0, 0);
  if (tpl.ready) for (const [id, col] of Object.entries(st.overrides)) g.drawImage(panelFill(+id, col), 0, 0);
  for (const L of st.layers) drawLayer(g, L);
  if (tpl.ready) { g.globalCompositeOperation = 'destination-in'; g.drawImage(tpl.mask, 0, 0); }
  return c;
}
let composed = null;
function render() {
  composed = compose();
  vg.clearRect(0, 0, S, S);
  const sq = 32; for (let y = 0; y < S; y += sq) for (let x = 0; x < S; x += sq) { vg.fillStyle = ((x + y) / sq) & 1 ? '#f0f1f5' : '#ffffff'; vg.fillRect(x, y, sq, sq); }
  vg.drawImage(composed, 0, 0);
  if (st.showLines && tpl.ready) vg.drawImage(tpl.outline, 0, 0);
  const L = st.layers[st.sel];
  if (L && st.tool === 'move') {
    const b = layerBox(L); vg.save(); vg.translate(L.x, L.y); vg.rotate(L.rot * Math.PI / 180);
    vg.strokeStyle = '#4f6bff'; vg.lineWidth = 3; vg.setLineDash([10, 8]); vg.strokeRect(-b.w, -b.h, b.w * 2, b.h * 2); vg.restore();
  }
  window.TW.renders++;
}
let rafId = 0, carTimer = 0;
function dirty() { if (rafId) return; rafId = requestAnimationFrame(() => { rafId = 0; render(); clearTimeout(carTimer); carTimer = setTimeout(updateCar, 160); }); }

// ---------- voorbeeld op de auto ----------
function avgColor() {
  if (!composed) return null;
  const t = mk(48), g = t.getContext('2d', { willReadFrequently: true }); g.drawImage(composed, 0, 0, 48, 48);
  const d = g.getImageData(0, 0, 48, 48).data; let r = 0, gg = 0, b = 0, a = 0;
  for (let i = 0; i < d.length; i += 4) { r += d[i] * d[i + 3]; gg += d[i + 1] * d[i + 3]; b += d[i + 2] * d[i + 3]; a += d[i + 3]; }
  return a ? [r / a, gg / a, b / a] : null;
}
function updateCar() {
  const cv = $('car'), g = cv.getContext('2d', { willReadFrequently: true }); const col = avgColor();
  if (!carImg || !col) { g.fillStyle = '#000'; g.fillRect(0, 0, cv.width, cv.height); return; }
  g.drawImage(carImg, 0, 0, cv.width, cv.height);
  const im = g.getImageData(0, 0, cv.width, cv.height), d = im.data;
  for (let i = 0; i < d.length; i += 4) {
    const L = d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11;
    let w = (L - 55) / 45; w = w < 0 ? 0 : w > 1 ? 1 : w * w * (3 - 2 * w); if (!w) continue;
    const k = Math.min(L / 170, 1), hl = L > 170 ? Math.min((L - 170) / 85, 1) * 0.55 : 0;
    for (let c = 0; c < 3; c++) { const t = col[c] * k + (255 - col[c]) * hl; d[i + c] = d[i + c] * (1 - w) + t * w; }
  }
  g.putImageData(im, 0, 0);
  const h = '#' + col.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
  $('avgSw').style.background = h; $('avgHex').textContent = h;
}

// ---------- bedieningen ----------
function buildUi() {
  const pb = $('patterns'); PATTERNS.forEach(([k, n]) => { const b = document.createElement('button'); b.type = 'button'; b.dataset.v = k; b.textContent = n; b.onclick = () => { st.pattern = k; syncPattern(); dirty(); }; pb.appendChild(b); });
  const pr = $('presets'); PRESETS.forEach((p, i) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = p.name; b.onclick = () => applyPreset(i); pr.appendChild(b); });
  FONTS.forEach((f) => { const o = document.createElement('option'); o.value = f.key; o.textContent = f.name; $('lfont').appendChild(o); });
  for (const k of ['c1', 'c2', 'c3']) $(k).oninput = () => { st[k] = $(k).value; dirty(); };
  $('scale').oninput = () => { st.scale = +$('scale').value; dirty(); };
  $('angle').oninput = () => { st.angle = +$('angle').value; $('angleV').textContent = st.angle + '°'; dirty(); };
  $('seed').onclick = () => { st.seed = (Math.random() * 1e6) | 0; dirty(); };
  $('showLines').onchange = () => { st.showLines = $('showLines').checked; dirty(); };
  document.querySelectorAll('#tool button').forEach((b) => b.onclick = () => { st.tool = b.dataset.v; document.querySelectorAll('#tool button').forEach((x) => x.classList.toggle('on', x === b)); $('paintBar').hidden = st.tool !== 'paint'; view.classList.toggle('paint', st.tool === 'paint'); dirty(); });
  $('pc').oninput = () => { st.panelColor = $('pc').value; };
  $('clearPanels').onclick = () => { st.overrides = {}; dirty(); };
  syncPattern();
}
function syncPattern() {
  document.querySelectorAll('#patterns button').forEach((b) => b.classList.toggle('on', b.dataset.v === st.pattern));
  for (const k of ['c1', 'c2', 'c3']) $(k).value = st[k];
  $('scale').value = st.scale; $('angle').value = st.angle; $('angleV').textContent = st.angle + '°';
  const p = st.pattern;
  $('c2w').style.display = p === 'plain' ? 'none' : ''; $('c3w').style.display = p === 'camo' ? '' : 'none';
  $('scaleW').style.display = p === 'plain' || p === 'gradient' ? 'none' : ''; $('angleW').style.display = ['gradient', 'stripes', 'checker', 'dots'].includes(p) ? '' : 'none';
  $('seedW').style.display = p === 'camo' ? '' : 'none';
}
function applyPreset(i) {
  const p = PRESETS[i]; Object.assign(st, { pattern: p.pattern, c1: p.c1, c2: p.c2, c3: p.c3, scale: p.scale, angle: p.angle });
  st.overrides = {}; st.layers = []; st.sel = -1; syncPattern();
  for (const t of p.texts) addSideTexts(t);
  refreshLayers(); dirty(); scheduleSticker();
}
function newLayer(o) { return { id: nextId++, type: 'text', x: tpl.home.x, y: tpl.home.y, rot: 0, size: 120, opacity: 1, flip: false, sticker: true, text: 'Tekst', font: 'bebas', color: '#ffffff', outline: '#000000', ow: 0, ...o }; }
function addSideTexts(t) { // tekst op beide zijstroken, rechtop zoals in Tesla's voorbeelden
  const left = tpl.panels.filter((p) => p.cx < 330 && p.area > 20000).sort((a, b) => b.area - a.area)[0];
  const base = { type: 'text', text: t.text, font: t.font, color: t.color, size: t.size, outline: t.outline || '#000000', ow: t.ow || 0 };
  const lx = left ? left.cx : 120, ly = left ? left.cy : 420;
  st.layers.push(newLayer({ ...base, x: lx, y: ly, rot: 90 }));
  st.layers.push(newLayer({ ...base, x: S - lx, y: ly, rot: -90, sticker: false }));
  st.sel = st.layers.length - 1;
}
function selLayer() { return st.layers[st.sel]; }
function layerName(L) { return L.type === 'text' ? '“' + String(L.text).split('\n')[0].slice(0, 22) + '”' : (L.name || 'plaatje'); }
function refreshLayers() {
  const ul = $('layerList'); ul.innerHTML = '';
  st.layers.forEach((L, i) => {
    const li = document.createElement('li'); li.className = i === st.sel ? 'on' : '';
    const nm = document.createElement('span'); nm.className = 'nm'; nm.textContent = (L.type === 'text' ? 'T  ' : '▣  ') + layerName(L);
    const lb = document.createElement('label'); const cb = document.createElement('input'); cb.type = 'checkbox'; cb.checked = L.sticker; cb.title = 'In de sticker opnemen';
    cb.onclick = (e) => e.stopPropagation(); cb.onchange = () => { L.sticker = cb.checked; scheduleSticker(); };
    lb.append(cb, 'sticker'); li.append(nm, lb); li.onclick = () => { st.sel = i; refreshLayers(); dirty(); };
    ul.appendChild(li);
  });
  const L = selLayer(); $('layerCtl').hidden = !L;
  if (L) {
    $('textCtl').hidden = L.type !== 'text';
    if (L.type === 'text') { $('ltext').value = L.text; $('lfont').value = L.font; $('lcolor').value = L.color; $('locolor').value = L.outline; $('low').value = L.ow; }
    $('lsize').value = L.size; $('lrot').value = L.rot; $('lrotV').textContent = Math.round(L.rot) + '°'; $('lop').value = Math.round(L.opacity * 100);
  }
}
function bindLayerCtl() {
  const on = (id, fn, ev = 'input') => { $(id).addEventListener(ev, () => { const L = selLayer(); if (!L) return; fn(L); dirty(); }); };
  const done = (id) => $(id).addEventListener('change', scheduleSticker);
  on('ltext', (L) => { L.text = $('ltext').value; refreshNames(); }); on('lfont', (L) => { L.font = $('lfont').value; });
  on('lcolor', (L) => { L.color = $('lcolor').value; }); on('locolor', (L) => { L.outline = $('locolor').value; }); on('low', (L) => { L.ow = +$('low').value; });
  on('lsize', (L) => { L.size = +$('lsize').value; }); on('lrot', (L) => { L.rot = +$('lrot').value; $('lrotV').textContent = Math.round(L.rot) + '°'; }); on('lop', (L) => { L.opacity = +$('lop').value / 100; });
  ['ltext', 'lfont', 'lsize', 'lrot'].forEach(done);
  const act = (id, fn) => { $(id).onclick = () => { const L = selLayer(); if (!L) return; fn(L); refreshLayers(); dirty(); scheduleSticker(); }; };
  act('rotL', (L) => { L.rot = 90; }); act('rotR', (L) => { L.rot = -90; }); act('flip', (L) => { L.flip = !L.flip; });
  act('dup', (L) => { const c = { ...L, id: nextId++, x: L.x + 30, y: L.y + 30 }; st.layers.push(c); st.sel = st.layers.length - 1; });
  act('mirror', (L) => { const c = { ...L, id: nextId++, x: S - L.x, rot: -L.rot, sticker: false }; st.layers.push(c); st.sel = st.layers.length - 1; });
  act('up', (L) => { const i = st.layers.indexOf(L); if (i < st.layers.length - 1) { st.layers.splice(i, 1); st.layers.splice(i + 1, 0, L); st.sel = i + 1; } });
  act('down', (L) => { const i = st.layers.indexOf(L); if (i > 0) { st.layers.splice(i, 1); st.layers.splice(i - 1, 0, L); st.sel = i - 1; } });
  act('del', (L) => { st.layers.splice(st.layers.indexOf(L), 1); st.sel = st.layers.length - 1; });
  $('addText').onclick = () => { st.layers.push(newLayer({ type: 'text' })); st.sel = st.layers.length - 1; refreshLayers(); dirty(); scheduleSticker(); };
}
function refreshNames() { const L = selLayer(); const li = $('layerList').children[st.sel]; if (li && L) li.querySelector('.nm').textContent = (L.type === 'text' ? 'T  ' : '▣  ') + layerName(L); }

// ---------- slepen op het sjabloon ----------
function pt(e) { const r = view.getBoundingClientRect(); return { x: (e.clientX - r.left) * S / r.width, y: (e.clientY - r.top) * S / r.height }; }
function hit(p) {
  for (let i = st.layers.length - 1; i >= 0; i--) {
    const L = st.layers[i], b = layerBox(L), a = -L.rot * Math.PI / 180, dx = p.x - L.x, dy = p.y - L.y;
    const lx = dx * Math.cos(a) - dy * Math.sin(a), ly = dx * Math.sin(a) + dy * Math.cos(a);
    if (Math.abs(lx) <= b.w && Math.abs(ly) <= b.h) return i;
  }
  return -1;
}
let drag = null;
view.addEventListener('pointerdown', (e) => {
  const p = pt(e);
  if (st.tool === 'paint') {
    if (!tpl.ready) return; const id = tpl.labels[Math.min(S - 1, Math.max(0, Math.round(p.y))) * S + Math.min(S - 1, Math.max(0, Math.round(p.x)))];
    if (id) { st.overrides[id] = st.panelColor; dirty(); } return;
  }
  const i = hit(p);
  st.sel = i; refreshLayers(); dirty();
  if (i >= 0) { drag = { dx: st.layers[i].x - p.x, dy: st.layers[i].y - p.y }; view.setPointerCapture(e.pointerId); }
});
view.addEventListener('pointermove', (e) => { if (!drag) return; const L = selLayer(), p = pt(e); L.x = p.x + drag.dx; L.y = p.y + drag.dy; dirty(); });
const endDrag = () => { if (drag) { drag = null; scheduleSticker(); } };
view.addEventListener('pointerup', endDrag); view.addEventListener('pointercancel', endDrag);
view.addEventListener('wheel', (e) => { const L = selLayer(); if (!L || st.tool !== 'move') return; e.preventDefault(); L.size = Math.max(10, Math.min(2000, L.size * Math.exp(-e.deltaY * 0.0015))); $('lsize').value = Math.min(1400, L.size); dirty(); scheduleSticker(); }, { passive: false });

// ---------- bestanden ----------
const MAXPX = 1500;
async function sniff(f) {
  const buf = new Uint8Array(await f.slice(0, 65536).arrayBuffer());
  const asc = (a, b) => String.fromCharCode(...buf.subarray(a, b));
  if (buf[0] === 0x89 && asc(1, 4) === 'PNG') return 'png';
  if (buf[0] === 0xFF && buf[1] === 0xD8) return 'jpg';
  if (asc(0, 4) === 'RIFF' && asc(8, 12) === 'WEBP') return 'webp';
  if (asc(0, 3) === 'GIF') return 'gif';
  if (asc(0, 2) === 'BM') return 'bmp';
  if (asc(4, 8) === 'ftyp') { const br = asc(8, 12); if (/^(heic|heix|hevc|hevx|heim|heis|mif1|msf1)/.test(br)) return 'heic'; if (br === 'avif' || br === 'avis') return 'avif'; }
  const txt = new TextDecoder().decode(buf).replace(/^\uFEFF/, '');
  if (/<svg[\s>]/i.test(txt)) return 'svg';
  const ext = (f.name.match(/\.([a-z0-9]+)$/i) || [])[1]?.toLowerCase();
  if (ext === 'heic' || ext === 'heif') return 'heic';
  if (ext === 'svg') return 'svg';
  if (['png', 'webp', 'gif', 'bmp', 'avif'].includes(ext)) return ext;
  if (ext === 'jpg' || ext === 'jpeg') return 'jpg';
  const t = (f.type || '').toLowerCase();
  if (t.includes('svg')) return 'svg'; if (t.includes('heic') || t.includes('heif')) return 'heic';
  return null;
}
function decode(blob) {
  return new Promise((res, rej) => { const url = URL.createObjectURL(blob); const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); res(img); }; img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('decode')); }; img.src = url; });
}
async function heicToBlob(f) {
  if (!window.heic2any) await loadScript(CDN + 'heic2any@0.0.4/dist/heic2any.min.js');
  const out = await window.heic2any({ blob: new Blob([await f.arrayBuffer()], { type: 'image/heic' }), toType: 'image/png' });
  return Array.isArray(out) ? out[0] : out;
}
function prepSvg(text) {
  const doc = new DOMParser().parseFromString(text.replace(/^\uFEFF/, ''), 'image/svg+xml');
  const root = doc.documentElement;
  if (!root || root.nodeName.toLowerCase() !== 'svg' || doc.querySelector('parsererror')) throw new Error('Deze SVG kon niet worden gelezen.');
  const num = (v) => { const m = String(v || '').match(/^\s*([\d.]+)\s*(px)?\s*$/); return m ? parseFloat(m[1]) : 0; };
  let vb = (root.getAttribute('viewBox') || '').trim().split(/[\s,]+/).map(Number);
  if (vb.length !== 4 || vb.some((x) => !isFinite(x)) || vb[2] <= 0 || vb[3] <= 0) {
    const w = num(root.getAttribute('width')), h = num(root.getAttribute('height'));
    if (w && h) vb = [0, 0, w, h];
    else {
      const host = document.createElement('div'); host.style.cssText = 'position:absolute;left:-9999px;top:0;width:10px;height:10px;overflow:hidden';
      const clone = document.importNode(root, true); host.appendChild(clone); document.body.appendChild(host);
      let bb = null; try { bb = clone.getBBox(); } catch {} host.remove();
      if (!bb || !bb.width || !bb.height) throw new Error('Deze SVG heeft geen maat en geen zichtbare vormen.');
      const pad = Math.max(bb.width, bb.height) * 0.02; vb = [bb.x - pad, bb.y - pad, bb.width + 2 * pad, bb.height + 2 * pad];
    }
  }
  const k = MAXPX / Math.max(vb[2], vb[3]);
  root.setAttribute('viewBox', vb.join(' ')); root.setAttribute('width', String(Math.round(vb[2] * k))); root.setAttribute('height', String(Math.round(vb[3] * k)));
  if (!root.getAttribute('xmlns')) root.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  return new Blob([new XMLSerializer().serializeToString(root)], { type: 'image/svg+xml' });
}
function setStatus(h, cls = '') { const s = $('status'); s.innerHTML = h; s.className = 'status ' + cls; }
async function loadFile(f) {
  if (!f) return;
  if (f.size > 25e6) { setStatus('Dit bestand is te groot (max. 25 MB).', 'err'); return; }
  try {
    const kind = await sniff(f); let img;
    if (kind === 'svg') img = await decode(prepSvg(await f.text()));
    else if (kind === 'heic') { setStatus('iPhone-foto (HEIC) wordt omgezet…'); try { img = await decode(f); } catch { img = await decode(await heicToBlob(f)); } }
    else if (kind) img = await decode(f.type ? f : new Blob([f], { type: 'image/' + (kind === 'jpg' ? 'jpeg' : kind) }));
    else img = await decode(f);
    const k = Math.min(1, MAXPX / Math.max(img.naturalWidth || img.width, img.naturalHeight || img.height));
    const w = Math.max(1, Math.round((img.naturalWidth || img.width) * k)), h = Math.max(1, Math.round((img.naturalHeight || img.height) * k));
    const bmp = mk(w, h); bmp.getContext('2d').drawImage(img, 0, 0, w, h);
    const L = newLayer({ type: 'image', bmp, name: f.name || 'plaatje', size: 300 }); st.layers.push(L); st.sel = st.layers.length - 1;
    setStatus('Plaatje toegevoegd. Sleep het naar de plek die je wilt.', 'ok'); refreshLayers(); dirty(); scheduleSticker();
  } catch (e) {
    console.warn(e); setStatus(String(e.message || '').startsWith('Deze SVG') ? e.message : 'Dit plaatje kon niet worden geopend. Probeer een SVG, PNG, JPG, WEBP of HEIC.', 'err');
  }
}
$('addImg').onclick = () => $('file').click();
$('file').onchange = (e) => { loadFile(e.target.files[0]); e.target.value = ''; };
const drop = $('drop');
['dragenter', 'dragover'].forEach((t) => drop.addEventListener(t, (e) => { e.preventDefault(); drop.classList.add('drag'); }));
['dragleave', 'drop'].forEach((t) => drop.addEventListener(t, (e) => { e.preventDefault(); drop.classList.remove('drag'); }));
drop.addEventListener('drop', (e) => loadFile(e.dataTransfer.files[0]));
window.addEventListener('dragover', (e) => e.preventDefault());
window.addEventListener('drop', (e) => { e.preventDefault(); if (e.target !== drop) loadFile(e.dataTransfer?.files?.[0]); });
document.addEventListener('paste', (e) => {
  if (/^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName) && !(e.clipboardData?.files?.length)) return;
  const cd = e.clipboardData; if (!cd) return;
  let f = cd.files && cd.files[0]; if (!f) for (const it of cd.items || []) if (it.kind === 'file') { f = it.getAsFile(); break; }
  if (f) { e.preventDefault(); loadFile(f); return; }
  const t = cd.getData('text/plain'); if (/<svg[\s>]/i.test(t)) { e.preventDefault(); loadFile(new File([t], 'geplakt.svg', { type: 'image/svg+xml' })); }
});

// ---------- PNG-export ----------
const LIMIT = 1000000; // ruim onder 1 MB (1.048.576 bytes)
const toBlob = (c) => new Promise((res) => c.toBlob(res, 'image/png'));
const fmtSize = (n) => n >= 1e6 ? (n / 1e6).toFixed(2).replace('.', ',') + ' MB' : Math.round(n / 1000) + ' kB';
async function makePng() {
  const full = compose();
  let blob = await toBlob(full), note = '';
  if (blob.size <= LIMIT) return { blob, w: S, h: S, note, size: blob.size };
  const UPNG = (await import(CDN + 'upng-js@2.1.0/+esm')).default;
  for (const side of [1024, 896, 768, 640, 512]) {
    let c = full; if (side !== S) { c = mk(side); const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(full, 0, 0, side, side); }
    const data = c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, side, side).data;
    for (const cn of [256, 128, 64, 32]) {
      const out = UPNG.encode([data.buffer.slice(0)], side, side, cn); const b = new Blob([out], { type: 'image/png' });
      if (b.size <= LIMIT) return { blob: b, w: side, h: side, size: b.size, note: `Het bestand was te groot; de kleuren zijn teruggebracht tot ${cn}` + (side !== S ? ` en het formaat tot ${side}×${side}` : '') + '.' };
    }
  }
  throw new Error('Het bestand kreeg ik niet onder 1 MB.');
}
function wrapName() { const n = $('wname').value.replace(/[^A-Za-z0-9_\- ]/g, '').trim().slice(0, 30); return n || 'wrap'; }
function saveBlob(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }
$('dlPng').onclick = async () => {
  const s = $('pngStatus'); if (!tpl.ready) { s.textContent = 'Wacht tot het sjabloon geladen is.'; s.className = 'status err'; return; }
  s.textContent = 'Bezig…'; s.className = 'status';
  try {
    const r = await makePng(); window.TW.lastPng = { w: r.w, h: r.h, size: r.size, name: wrapName() + '.png' };
    saveBlob(r.blob, wrapName() + '.png');
    s.innerHTML = `<b>${wrapName()}.png</b> · ${r.w}×${r.h} px · ${fmtSize(r.size)} (max. 1 MB) ✔ ${r.note || ''}`; s.className = 'status ok';
  } catch (e) { s.textContent = String(e.message || e); s.className = 'status err'; }
};

// ---------- start ----------
window.TW = { st, S, FONTS, fontByKey, textLines, textBaseline, layerBox, mk, compose, makePng, tpl, renders: 0, ready: false, loadFile, wrapName, saveBlob, setStatus, applyPreset, PRESETS };
function scheduleSticker() { if (window.TW.scheduleSticker) window.TW.scheduleSticker(); }
buildUi(); bindLayerCtl();
loadModel('modely').then(() => { applyPreset(0); window.TW.ready = tpl.ready; });
