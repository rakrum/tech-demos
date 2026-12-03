// Hex-splitter: tekenen op canvas (voorbeeld, tegel-PNG op ware grootte, legplan) en PNG-metadata (pHYs).
import { hexPoints, hexBox, SQ3 } from './hex.js';

export function hexPath(ctx, pts) { ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]); ctx.closePath(); }

// de foto op de muur tekenen in muur-millimeters (ctx moet al geschaald zijn)
function paintPhoto(ctx, img, rect, bg, W, H, extra = 0) {
  if (bg) { ctx.fillStyle = bg; ctx.fillRect(-extra, -extra, W + 2 * extra, H + 2 * extra); }
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, rect.x, rect.y, rect.w, rect.h);
}

// voorbeeld: foto alleen binnen de tegels, grijs ertussen
export function drawPreview(canvas, S) {
  const { img, rect, L, bg, sel, orient } = S; const maxW = S.maxW || 760;
  const sc = Math.min(maxW / L.W, 560 / L.H); const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round((L.W * sc + 16) * dpr); canvas.height = Math.round((L.H * sc + 16) * dpr);
  canvas.style.width = (L.W * sc + 16) + 'px'; canvas.style.height = (L.H * sc + 16) + 'px';
  const ctx = canvas.getContext('2d'); ctx.setTransform(dpr * sc, 0, 0, dpr * sc, 8 * dpr, 8 * dpr);
  ctx.clearRect(-20, -20, L.W + 40, L.H + 40); ctx.fillStyle = '#e8eaf2'; ctx.fillRect(-8 / sc, -8 / sc, L.W + 16 / sc, L.H + 16 / sc);
  const outlines = L.tiles.map((t) => hexPoints(t.cx, t.cy, L.a, orient));
  ctx.save(); ctx.beginPath(); for (const o of outlines) hexPath(ctx, o); ctx.clip();
  if (img) paintPhoto(ctx, img, rect, bg, L.W, L.H); else { ctx.fillStyle = '#cfd4e6'; ctx.fillRect(0, 0, L.W, L.H); }
  ctx.restore();
  ctx.lineWidth = 1 / sc; ctx.strokeStyle = 'rgba(30,35,60,.55)';
  for (const o of outlines) { ctx.beginPath(); hexPath(ctx, o); ctx.stroke(); }
  if (sel != null && L.tiles[sel]) { ctx.lineWidth = 3 / sc; ctx.strokeStyle = '#4f6bff'; ctx.beginPath(); hexPath(ctx, outlines[sel]); ctx.stroke(); }
  return sc / 1; // px per mm (css)
}

// één tegel op ware grootte: 'dpi' pixels per inch, transparant buiten de zeshoek, 'bleed' mm uitloop
export function renderTile(S, t, { dpi = 300, bleed = 0.5, aPng }) {
  const { img, rect, L, bg, orient } = S; const k = dpi / 25.4;
  const aa = aPng + bleed; const box = hexBox(aa, orient);
  const w = Math.ceil(box.w * k), h = Math.ceil(box.h * k);
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const ctx = cv.getContext('2d');
  ctx.setTransform(k, 0, 0, k, w / 2 - t.cx * k, h / 2 - t.cy * k);
  ctx.save(); ctx.beginPath(); hexPath(ctx, hexPoints(t.cx, t.cy, aa, orient)); ctx.clip();
  paintPhoto(ctx, img, rect, bg, L.W, L.H, 50);
  ctx.restore();
  return { canvas: cv, w, h, wmm: w / k, hmm: h / k };
}
export const canvasToPng = (cv) => new Promise((res, rej) => cv.toBlob((b) => b ? b.arrayBuffer().then((x) => res(new Uint8Array(x))) : rej(new Error('PNG maken mislukt')), 'image/png'));

// PNG-blokken: pHYs (pixels per meter) zodat de printsoftware de echte grootte kent
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(b) { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
export function setPngDpi(png, dpi) {
  const ppm = Math.round(dpi / 0.0254); // 300 dpi = 11811 px/m
  const chunk = new Uint8Array(21); const dv = new DataView(chunk.buffer);
  dv.setUint32(0, 9); chunk.set([0x70, 0x48, 0x59, 0x73], 4); dv.setUint32(8, ppm); dv.setUint32(12, ppm); chunk[16] = 1;
  dv.setUint32(17, crc32(chunk.subarray(4, 17)));
  // alle bestaande pHYs weghalen en de nieuwe direct na IHDR zetten (offset 33)
  const out = []; let p = 8; const head = png.subarray(0, 33); out.push(head); out.push(chunk); p = 33;
  while (p < png.length) { const len = new DataView(png.buffer, png.byteOffset + p, 4).getUint32(0); const type = String.fromCharCode(...png.subarray(p + 4, p + 8)); const end = p + 12 + len; if (type !== 'pHYs') out.push(png.subarray(p, end)); p = end; }
  const total = out.reduce((s, a) => s + a.length, 0); const res = new Uint8Array(total); let o = 0; for (const a of out) { res.set(a, o); o += a.length; } return res;
}

// legplan: genummerde tegels, optioneel met de foto vaag erachter
export function drawPlan(canvas, S, { labels = 'rk', withPhoto = true, target = 2200 }) {
  const { img, rect, L, bg, orient } = S; const sc = target / Math.max(L.W, L.H); const pad = 60, top = 150;
  canvas.width = Math.round(L.W * sc + 2 * pad); canvas.height = Math.round(L.H * sc + top + pad + 20);
  const ctx = canvas.getContext('2d'); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#1d2333'; ctx.font = '600 44px system-ui, sans-serif'; ctx.textBaseline = 'alphabetic';
  ctx.fillText(`Legplan: ${S.rows} rijen × ${S.cols} kolommen, ${L.tiles.length} tegels`, pad, 70);
  ctx.font = '28px system-ui, sans-serif'; ctx.fillStyle = '#5d6577';
  ctx.fillText(`Muur ${(L.W / 10).toFixed(1).replace('.', ',')} × ${(L.H / 10).toFixed(1).replace('.', ',')} cm · tegel ${(2 * L.a).toFixed(1).replace('.', ',')} mm vlak-tot-vlak · ${orient === 'punt' ? 'punt boven' : 'vlakke kant boven'} · ${labels === 'rk' ? 'R = rij, K = kolom' : 'rij voor rij van links naar rechts'}`, pad, 112);
  ctx.setTransform(sc, 0, 0, sc, pad, top);
  const outlines = L.tiles.map((t) => hexPoints(t.cx, t.cy, L.a, orient));
  if (withPhoto && img) { ctx.save(); ctx.globalAlpha = 0.42; ctx.beginPath(); for (const o of outlines) hexPath(ctx, o); ctx.clip(); paintPhoto(ctx, img, rect, bg, L.W, L.H); ctx.restore(); }
  ctx.lineWidth = 3 / sc; ctx.strokeStyle = '#1d2333';
  L.tiles.forEach((t, i) => { ctx.beginPath(); hexPath(ctx, outlines[i]); ctx.stroke(); if (!withPhoto || !img) { ctx.fillStyle = (t.r + t.c) % 2 ? '#f1f3fb' : '#fff'; ctx.fill(); ctx.stroke(); } });
  const txt = (t) => labels === 'rk' ? t.name : String(t.n);
  const fs = Math.min(L.a * (labels === 'rk' ? 0.5 : 0.8), (L.a * 1.7) / Math.max(2, txt(L.tiles[L.tiles.length - 1]).length * 0.62));
  ctx.font = `700 ${fs}px system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const t of L.tiles) { const s = txt(t); ctx.lineWidth = fs / 6; ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.strokeText(s, t.cx, t.cy); ctx.fillStyle = '#1d2333'; ctx.fillText(s, t.cx, t.cy); }
  // "boven" aanduiding
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.textAlign = 'right'; ctx.textBaseline = 'alphabetic'; ctx.font = '26px system-ui, sans-serif'; ctx.fillStyle = '#5d6577';
  ctx.fillText('↑ boven', canvas.width - pad, 112);
}

// voorbeeldfoto zonder bestand: een kleurige "zonsondergang" om mee te spelen
export function sampleImage() {
  const cv = document.createElement('canvas'); cv.width = 3000; cv.height = 2000; const c = cv.getContext('2d'); c.scale(5 / 3, 5 / 3);
  let g = c.createLinearGradient(0, 0, 0, 1200); g.addColorStop(0, '#26337a'); g.addColorStop(.45, '#c2417a'); g.addColorStop(.7, '#ff9a4d'); g.addColorStop(1, '#ffd37a');
  c.fillStyle = g; c.fillRect(0, 0, 1800, 1200);
  c.fillStyle = 'rgba(255,255,255,.8)'; for (let i = 0; i < 70; i++) { const x = (i * 947) % 1800, y = (i * 389) % 520; c.beginPath(); c.arc(x, y, 1 + (i % 3), 0, 7); c.fill(); }
  g = c.createRadialGradient(900, 700, 10, 900, 700, 330); g.addColorStop(0, '#fff6c8'); g.addColorStop(.35, '#ffd34d'); g.addColorStop(1, 'rgba(255,170,60,0)'); c.fillStyle = g; c.fillRect(0, 300, 1800, 800);
  c.fillStyle = '#fff3b0'; c.beginPath(); c.arc(900, 700, 150, 0, 7); c.fill();
  const hill = (col, y0, amp, f, ph) => { c.fillStyle = col; c.beginPath(); c.moveTo(0, 1200); for (let x = 0; x <= 1800; x += 20) c.lineTo(x, y0 + Math.sin(x / f + ph) * amp + Math.sin(x / (f / 2.3) + ph * 2) * amp * .4); c.lineTo(1800, 1200); c.fill(); };
  hill('#7a2f6b', 800, 60, 210, 1); hill('#4a1f5e', 900, 55, 170, 3); hill('#1d1647', 1010, 45, 140, 5);
  c.fillStyle = '#10102e'; c.fillRect(1230, 760, 14, 240); c.beginPath(); c.moveTo(1237, 760); for (let k = 0; k < 4; k++) { c.moveTo(1237, 770); c.lineTo(1237 + 120 * Math.cos(k * Math.PI / 2 + .5), 770 + 120 * Math.sin(k * Math.PI / 2 + .5)); } c.lineWidth = 12; c.strokeStyle = '#10102e'; c.stroke();
  c.fillStyle = '#10102e'; c.beginPath(); c.moveTo(1190, 1010); c.lineTo(1284, 1010); c.lineTo(1262, 790); c.lineTo(1212, 790); c.fill();
  return cv;
}
