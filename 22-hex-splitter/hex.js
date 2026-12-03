// Hex-splitter: honingraat-indeling, foto-plaatsing en plaatindeling. Pure rekenwerk, eigen code.
export const SQ3 = Math.sqrt(3);

// maten van één tegel: a = apothema (halve vlak-tot-vlak), R = straal tot de hoek
export function tileDims(size, measure) {
  const a = measure === 'hoek' ? size * SQ3 / 4 : size / 2;
  return { a, R: a * 2 / SQ3, flat: 2 * a, corner: 4 * a / SQ3 };
}

// hoekpunten van een zeshoek met apothema a om (cx,cy); y wijst omlaag (beeldscherm)
// 'punt' = punt boven, 'vlak' = vlakke kant boven
export function hexPoints(cx, cy, a, orient) {
  const R = a * 2 / SQ3, off = orient === 'punt' ? -Math.PI / 2 : 0, pts = [];
  for (let k = 0; k < 6; k++) { const t = off + k * Math.PI / 3; pts.push([cx + R * Math.cos(t), cy + R * Math.sin(t)]); }
  return pts;
}
export function hexBox(a, orient) { const R = a * 2 / SQ3; return orient === 'punt' ? { w: 2 * a, h: 2 * R } : { w: 2 * R, h: 2 * a }; }

// indeling: rijen x kolommen. 'punt': om de andere rij een halve tegel opgeschoven;
// 'vlak': om de andere kolom een halve tegel opgeschoven. Nummering rij voor rij, van links naar rechts.
export function layout({ rows, cols, size, measure, gap, orient }) {
  const { a, R } = tileDims(size, measure); const p = 2 * a + gap; const tiles = []; let n = 0;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    let cx, cy;
    if (orient === 'punt') { cx = a + c * p + (r % 2 ? p / 2 : 0); cy = R + r * p * SQ3 / 2; }
    else { cx = R + c * p * SQ3 / 2; cy = a + r * p + (c % 2 ? p / 2 : 0); }
    tiles.push({ n: ++n, r: r + 1, c: c + 1, name: `R${r + 1}K${c + 1}`, cx, cy });
  }
  let W, H;
  if (orient === 'punt') { W = (cols - 1) * p + (rows > 1 ? p / 2 : 0) + 2 * a; H = (rows - 1) * p * SQ3 / 2 + 2 * R; }
  else { W = (cols - 1) * p * SQ3 / 2 + 2 * R; H = (rows - 1) * p + (cols > 1 ? p / 2 : 0) + 2 * a; }
  return { tiles, a, R, W, H, pitch: p };
}

// foto op de muur: 'vullen' (cover) of 'passen' (contain), zoom (1 = 100%), verschuiving in % van de muurmaat
export function photoRect(iw, ih, W, H, { fit, zoom, panX, panY }) {
  const s0 = fit === 'passen' ? Math.min(W / iw, H / ih) : Math.max(W / iw, H / ih);
  const s = s0 * zoom, w = iw * s, h = ih * s;
  return { x: W / 2 - w / 2 + panX / 100 * W, y: H / 2 - h / 2 + panY / 100 * H, w, h, mmPerPx: s };
}

// plaatindeling voor de printer: tegels in honingraat-patroon met onderlinge afstand, gecentreerd op het bed
export function platePositions(a, orient, count, bed = 270, spacing = 3, margin = 5) {
  const R = a * 2 / SQ3, p = 2 * a + spacing, pts = [];
  const bw = orient === 'punt' ? 2 * a : 2 * R, bh = orient === 'punt' ? 2 * R : 2 * a;
  const usable = bed - 2 * margin; const all = [];
  if (bw > usable || bh > usable) return { fit: 0, pos: [], bw, bh };
  if (orient === 'punt') {
    const dy = p * SQ3 / 2;
    for (let r = 0; bh + r * dy <= usable + 1e-9; r++) for (let c = 0; ; c++) { const x = a + c * p + (r % 2 ? p / 2 : 0); if (x + a > usable + 1e-9) break; all.push([x, R + r * dy]); }
  } else {
    const dx = p * SQ3 / 2;
    for (let c = 0; bw + c * dx <= usable + 1e-9; c++) for (let r = 0; ; r++) { const y = a + r * p + (c % 2 ? p / 2 : 0); if (y + a > usable + 1e-9) break; all.push([R + c * dx, y]); }
  }
  const use = all.slice(0, Math.max(0, count));
  if (use.length) { // groepeer in het midden van het bed
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const [x, y] of use) { x0 = Math.min(x0, x - bw / 2); x1 = Math.max(x1, x + bw / 2); y0 = Math.min(y0, y - bh / 2); y1 = Math.max(y1, y + bh / 2); }
    const ox = (bed - (x1 - x0)) / 2 - x0, oy = (bed - (y1 - y0)) / 2 - y0;
    for (const q of use) { q[0] += ox; q[1] = bed - (q[1] + oy); } // y omhoog voor de printer
  }
  return { fit: all.length, pos: use, bw, bh };
}
