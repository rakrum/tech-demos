// Lenticulair: eigen code voor het inweven van beelden, de LPI-testplaat en PNG-metadata (pHYs).
// Het idee (beelden in dunne strookjes per lens) komt van Aetherlens (MIT); de code is zelf geschreven.

export const NL = (x, d = 2) => Number(x).toFixed(d).replace('.', ',');

// Gewicht van elk beeld voor elke pixel langs de lensrichting.
// P = pixels per lens (mag een breuk zijn), N = aantal beelden. Elke lens wordt in N gelijke strookjes
// verdeeld; een pixel dat over een strookgrens valt krijgt voor elk beeld het stuk dat erin valt (oppervlakte-
// gewogen). Zo blijft de steek op de exacte (niet-gehele) afstand en loopt er niets uit de pas.
export function axisWeights(len, P, N, reverse = false) {
  const out = new Float32Array(len * N); const sw = P / N; const eps = 1e-9;
  for (let i = 0; i < len; i++) {
    let u = i; const end = i + 1; let guard = 0;
    while (u < end - eps && guard++ < 64) {
      const m = Math.floor(u / P + eps); const t = u - m * P;
      const j = Math.min(N - 1, Math.max(0, Math.floor(t / sw + eps)));
      const se = j === N - 1 ? (m + 1) * P : m * P + (j + 1) * sw;
      let e = Math.min(end, se); if (e <= u + 1e-12) e = Math.min(end, u + 1e-6);
      out[i * N + (reverse ? N - 1 - j : j)] += e - u; u = e;
    }
  }
  return out;
}

// Weeft N beelden in elkaar. getBand(j, x, y, w, h) geeft RGBA-pixels van beeld j (al op afdrukformaat).
// vertical = strookjes lopen verticaal (flip links/rechts); anders horizontaal (kantelen omhoog/omlaag).
export async function renderInterlaced({ W, H, N, P, vertical, reverse = false, mirror = false, region, getBand, onProgress }) {
  const rx = region ? region.x : 0, ry = region ? region.y : 0, rw = region ? region.w : W, rh = region ? region.h : H;
  const wts = axisWeights(vertical ? W : H, P, N, reverse);
  const out = new Uint8ClampedArray(rw * rh * 4);
  const bh = Math.max(1, Math.min(rh, Math.floor(1.2e6 / rw)));
  for (let y0 = 0; y0 < rh; y0 += bh) {
    const h = Math.min(bh, rh - y0); const bands = [];
    for (let j = 0; j < N; j++) bands.push(await getBand(j, rx, ry + y0, rw, h));
    for (let yy = 0; yy < h; yy++) {
      const Y = ry + y0 + yy;
      for (let xx = 0; xx < rw; xx++) {
        const wi = (vertical ? rx + xx : Y) * N; let r = 0, g = 0, b = 0; const k = (yy * rw + xx) * 4;
        for (let j = 0; j < N; j++) { const w = wts[wi + j]; if (w > 1e-6) { const B = bands[j]; r += w * B[k]; g += w * B[k + 1]; b += w * B[k + 2]; } }
        const o = ((y0 + yy) * rw + (mirror ? rw - 1 - xx : xx)) * 4;
        out[o] = r + 0.5; out[o + 1] = g + 0.5; out[o + 2] = b + 0.5; out[o + 3] = 255;
      }
    }
    if (onProgress) onProgress((y0 + h) / rh);
    await new Promise((r) => setTimeout(r, 0));
  }
  return out;
}

// ---------- PNG met afmeting (pHYs) ----------
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
export function crc32(b, start = 0, end = b.length) { let c = 0xFFFFFFFF; for (let i = start; i < end; i++) c = CRC[(c ^ b[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
export function setPngDpi(bytes, dpi) {
  const ppm = Math.round(dpi / 0.0254); const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const sig = [137, 80, 78, 71, 13, 10, 26, 10]; for (let i = 0; i < 8; i++) if (bytes[i] !== sig[i]) throw new Error('geen PNG');
  const chunk = new Uint8Array(21); const cv = new DataView(chunk.buffer);
  cv.setUint32(0, 9); chunk.set([0x70, 0x48, 0x59, 0x73], 4); cv.setUint32(8, ppm); cv.setUint32(12, ppm); chunk[16] = 1; cv.setUint32(17, crc32(chunk, 4, 17));
  // bestaande pHYs weghalen, de nieuwe direct na IHDR zetten
  const parts = [bytes.subarray(0, 33), chunk]; let p = 33;
  while (p < bytes.length) { const len = dv.getUint32(p); const type = String.fromCharCode(bytes[p + 4], bytes[p + 5], bytes[p + 6], bytes[p + 7]); const tot = 12 + len; if (type !== 'pHYs') parts.push(bytes.subarray(p, p + tot)); p += tot; }
  const out = new Uint8Array(parts.reduce((s, a) => s + a.length, 0)); let o = 0; for (const a of parts) { out.set(a, o); o += a.length; }
  return out;
}
export async function pngBytes(canvas, dpi) {
  const blob = await new Promise((res) => canvas.toBlob(res, 'image/png'));
  if (!blob) throw new Error('De browser kan dit plaatje niet maken (te groot). Kies een lagere dpi of een kleiner kaartformaat.');
  return setPngDpi(new Uint8Array(await blob.arrayBuffer()), dpi);
}

// ---------- LPI-testplaat ----------
export const TEST_STEPS = Array.from({ length: 13 }, (_, i) => (i - 6) * 0.25); // -1,5 % .. +1,5 %
export function buildTestStrip({ dpi, lpi, vertical, mirror, patchLen = 100, patchThick = 8, gap = 1.5 }) {
  const mm = (v) => Math.round(v / 25.4 * dpi);
  const labelW = mm(34), L = mm(patchLen), th = mm(patchThick), gp = mm(gap), titleH = mm(12), margin = mm(2);
  const cw = margin + labelW + L + margin, ch = titleH + TEST_STEPS.length * (th + gp) + margin;
  const c = document.createElement('canvas'); c.width = cw; c.height = ch; const ctx = c.getContext('2d');
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cw, ch); ctx.fillStyle = '#000'; ctx.textBaseline = 'middle';
  ctx.font = `bold ${mm(3.6)}px system-ui, Arial, sans-serif`;
  ctx.fillText(`LPI-test  ${NL(lpi, 2)} LPI  ·  ${dpi} dpi  ·  ${patchLen} mm breed`, margin, mm(4));
  ctx.font = `${mm(2.8)}px system-ui, Arial, sans-serif`;
  ctx.fillText('Leg de lens erop; kies het blok dat overal egaal zwart of egaal wit is.', margin, mm(8.6));
  const patches = [];
  TEST_STEPS.forEach((d, k) => {
    const v = lpi * (1 + d / 100); const P = dpi / v; const w = axisWeights(L, P, 2, false);
    const img = ctx.createImageData(L, th);
    for (let x = 0; x < L; x++) { const g = Math.round(255 * w[x * 2 + 1]); for (let y = 0; y < th; y++) { const o = (y * L + x) * 4; img.data[o] = img.data[o + 1] = img.data[o + 2] = g; img.data[o + 3] = 255; } }
    const top = titleH + k * (th + gp); ctx.putImageData(img, margin + labelW, top);
    const zero = d === 0; ctx.fillStyle = '#000'; ctx.font = `${zero ? 'bold ' : ''}${mm(3.4)}px system-ui, Arial, sans-serif`;
    const sign = d > 0 ? '+' : d < 0 ? '\u2212' : '\u00b1';
    ctx.fillText(`${zero ? '\u25B6 ' : ''}${sign}${NL(Math.abs(d), 2)}%  ${NL(v, 2)}`, margin, top + th / 2);
    patches.push({ delta: d, lpi: v });
  });
  let out = c;
  if (!vertical) { // strookjes horizontaal: de hele plaat een kwartslag draaien
    out = document.createElement('canvas'); out.width = ch; out.height = cw; const o = out.getContext('2d'); o.imageSmoothingEnabled = false;
    o.translate(0, cw); o.rotate(-Math.PI / 2); o.drawImage(c, 0, 0);
  }
  if (mirror) { const m = document.createElement('canvas'); m.width = out.width; m.height = out.height; const o = m.getContext('2d'); o.imageSmoothingEnabled = false; o.translate(m.width, 0); o.scale(-1, 1); o.drawImage(out, 0, 0); out = m; }
  return { canvas: out, patches, widthMm: out.width / dpi * 25.4, heightMm: out.height / dpi * 25.4 };
}
