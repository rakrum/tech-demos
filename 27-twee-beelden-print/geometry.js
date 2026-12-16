// Twee-beelden-print · geometrie (eigen code, tech demo 27)
// Een basisplaat met ribbels. Elke ribbel heeft een linkervlak (beeld A) en een rechtervlak (beeld B).
// Elk vlak is opgedeeld in vakjes langs de ribbel; een donker beeldpunt wordt een zwart vakje (eigen lichaam).
// Tussen de vlakken zit altijd een smal wit randje (top en dal), zodat zwarte vakjes van verschillende vlakken
// elkaar nooit raken: zo blijven het witte en het zwarte lichaam allebei netjes dicht (manifold).
export const LIMITS = { minW: 60, maxW: 240, maxH: 240, minPitch: 3, maxPitch: 8, bed: 270 };
export const DEFAULTS = { width: 120, aspect: 4 / 5, pitch: 3.4, angle: 60, base: 1.6, valley: 0.6, sep: 0.5, margin: 3 };

// Bepaalt alle maten en het raster. aspect = hoogte / breedte van de hele print.
export function layout(o = {}) {
  const p = { ...DEFAULTS, ...o };
  const warn = [];
  let W = Math.min(LIMITS.maxW, Math.max(LIMITS.minW, +p.width || DEFAULTS.width));
  const aspect = Math.max(0.25, Math.min(4, +p.aspect || DEFAULTS.aspect));
  let H = W * aspect;
  if (H > LIMITS.maxH) { H = LIMITS.maxH; W = H / aspect; warn.push('De print zou hoger worden dan ' + LIMITS.maxH + ' mm; de breedte is verkleind naar ' + W.toFixed(0) + ' mm.'); }
  if (W < LIMITS.minW) { W = LIMITS.minW; H = W * aspect; }
  const pitch = Math.min(LIMITS.maxPitch, Math.max(LIMITS.minPitch, +p.pitch || DEFAULTS.pitch));
  const sep = p.sep, cw = (pitch - 2 * sep) / 2;                  // breedte van één beeldvlak (horizontaal gemeten)
  const ang = Math.min(70, Math.max(40, +p.angle || 60)) * Math.PI / 180;
  const rise = cw * Math.tan(ang);
  const m0 = Math.max(2, +p.margin || 3);
  const n = Math.max(2, Math.floor((W - 2 * m0 + sep) / pitch));  // aantal ribbels
  const fieldW = n * pitch - sep;
  const mx = (W - fieldW) / 2;
  const rowTarget = Math.max(1.2, pitch / 2);
  const Ly = H - 2 * m0;
  const nr = Math.max(2, Math.round(Ly / rowTarget));
  const rh = Ly / nr;
  const B = Math.max(0.8, +p.base || 1.6), zv = Math.max(0.4, +p.valley || 0.6);
  const zLow = B + zv, zHigh = B + zv + rise;
  // kolommen in x: rand, dan per ribbel L (stijgend), top, R (dalend), dal ... rand
  const X = [0], T = [zLow], kind = [], ridge = [];
  let x = mx; X.push(x); T.push(zLow); kind.push('m'); ridge.push(-1);
  for (let k = 0; k < n; k++) {
    x += cw; X.push(x); T.push(zHigh); kind.push('L'); ridge.push(k);
    x += sep; X.push(x); T.push(zHigh); kind.push('p'); ridge.push(k);
    x += cw; X.push(x); T.push(zLow); kind.push('R'); ridge.push(k);
    if (k < n - 1) { x += sep; X.push(x); T.push(zLow); kind.push('v'); ridge.push(-1); }
  }
  X.push(W); T.push(zLow); kind.push('m'); ridge.push(-1);
  const Y = [0]; for (let r = 0; r <= nr; r++) Y.push(m0 + r * rh); Y.push(H);
  return { W, H, aspect, pitch, cw, sep, angle: ang * 180 / Math.PI, rise, n, nr, rh, B, zv, zLow, zHigh, mx, my: m0, fieldW, fieldH: Ly, X, T, kind, ridge, Y, warn };
}

// maskA / maskB: Uint8Array van n*nr, index k*nr + r, r = 0 is de BOVENSTE rij van het beeld; 1 = zwart.
export function buildMeshes(L, maskA, maskB) {
  const nc = L.X.length - 1, nrow = L.Y.length - 1; // rijen inclusief 2 randrijen
  const black = (c, r) => {
    if (r <= 0 || r >= nrow - 1) return 0;
    const kd = L.kind[c]; if (kd !== 'L' && kd !== 'R') return 0;
    const img = L.nr - r; // rij r (van onder) -> beeldrij van boven
    const m = kd === 'L' ? maskA : maskB; return m[L.ridge[c] * L.nr + img] ? 1 : 0;
  };
  function makeMesh() {
    const pos = [], idx = [], map = new Map();
    const v = (i, j, l) => { const key = (i * (nrow + 1) + j) * 3 + l; let id = map.get(key); if (id === undefined) { id = pos.length / 3; map.set(key, id); pos.push(L.X[i], L.Y[j], l === 0 ? 0 : l === 1 ? L.B : L.T[i]); } return id; };
    // vierhoek met gewenste normaalrichting (nx,ny,nz): draait de volgorde om als dat nodig is
    const quad = (a, b, c, d, nx, ny, nz) => {
      const P = (q) => [pos[q * 3], pos[q * 3 + 1], pos[q * 3 + 2]];
      const A = P(a), Bp = P(b), C = P(c);
      const u = [Bp[0] - A[0], Bp[1] - A[1], Bp[2] - A[2]], w = [C[0] - A[0], C[1] - A[1], C[2] - A[2]];
      const cr = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
      if (cr[0] * nx + cr[1] * ny + cr[2] * nz < 0) idx.push(a, d, c, a, c, b); else idx.push(a, b, c, a, c, d);
    };
    return { pos, idx, v, quad };
  }
  // ---------- wit lichaam: basisplaat + alle witte bovendelen ----------
  const Wm = makeMesh(); { const { v, quad } = Wm;
    for (let c = 0; c < nc; c++) for (let r = 0; r < nrow; r++) {
      const i = c, j = r, bk = black(c, r);
      quad(v(i, j, 0), v(i + 1, j, 0), v(i + 1, j + 1, 0), v(i, j + 1, 0), 0, 0, -1);           // onderkant
      if (bk) quad(v(i, j, 1), v(i + 1, j, 1), v(i + 1, j + 1, 1), v(i, j + 1, 1), 0, 0, 1);    // onder een zwart vakje
      else quad(v(i, j, 2), v(i + 1, j, 2), v(i + 1, j + 1, 2), v(i, j + 1, 2), 0, 0, 1);      // bovenvlak
      // wand links (x = X[i])
      if (c === 0) { quad(v(i, j, 0), v(i, j + 1, 0), v(i, j + 1, 1), v(i, j, 1), -1, 0, 0); quad(v(i, j, 1), v(i, j + 1, 1), v(i, j + 1, 2), v(i, j, 2), -1, 0, 0); }
      else if (!bk && black(c - 1, r)) quad(v(i, j, 1), v(i, j + 1, 1), v(i, j + 1, 2), v(i, j, 2), -1, 0, 0);
      // wand rechts
      if (c === nc - 1) { quad(v(i + 1, j, 0), v(i + 1, j + 1, 0), v(i + 1, j + 1, 1), v(i + 1, j, 1), 1, 0, 0); quad(v(i + 1, j, 1), v(i + 1, j + 1, 1), v(i + 1, j + 1, 2), v(i + 1, j, 2), 1, 0, 0); }
      else if (!bk && black(c + 1, r)) quad(v(i + 1, j, 1), v(i + 1, j + 1, 1), v(i + 1, j + 1, 2), v(i + 1, j, 2), 1, 0, 0);
      // wand voor (y = Y[j])
      if (r === 0) { quad(v(i, j, 0), v(i + 1, j, 0), v(i + 1, j, 1), v(i, j, 1), 0, -1, 0); quad(v(i, j, 1), v(i + 1, j, 1), v(i + 1, j, 2), v(i, j, 2), 0, -1, 0); }
      else if (!bk && black(c, r - 1)) quad(v(i, j, 1), v(i + 1, j, 1), v(i + 1, j, 2), v(i, j, 2), 0, -1, 0);
      // wand achter
      if (r === nrow - 1) { quad(v(i, j + 1, 0), v(i + 1, j + 1, 0), v(i + 1, j + 1, 1), v(i, j + 1, 1), 0, 1, 0); quad(v(i, j + 1, 1), v(i + 1, j + 1, 1), v(i + 1, j + 1, 2), v(i, j + 1, 2), 0, 1, 0); }
      else if (!bk && black(c, r + 1)) quad(v(i, j + 1, 1), v(i + 1, j + 1, 1), v(i + 1, j + 1, 2), v(i, j + 1, 2), 0, 1, 0);
    } }
  // ---------- zwart lichaam: alle zwarte vakjes (raken alleen elkaar in dezelfde kolom) ----------
  const Bm = makeMesh(); let nBlack = 0; { const { v, quad } = Bm;
    for (let c = 0; c < nc; c++) for (let r = 0; r < nrow; r++) {
      if (!black(c, r)) continue; nBlack++; const i = c, j = r;
      quad(v(i, j, 1), v(i + 1, j, 1), v(i + 1, j + 1, 1), v(i, j + 1, 1), 0, 0, -1);
      quad(v(i, j, 2), v(i + 1, j, 2), v(i + 1, j + 1, 2), v(i, j + 1, 2), 0, 0, 1);
      quad(v(i, j, 1), v(i, j + 1, 1), v(i, j + 1, 2), v(i, j, 2), -1, 0, 0);          // links grenst altijd aan wit
      quad(v(i + 1, j, 1), v(i + 1, j + 1, 1), v(i + 1, j + 1, 2), v(i + 1, j, 2), 1, 0, 0);
      if (!black(c, r - 1)) quad(v(i, j, 1), v(i + 1, j, 1), v(i + 1, j, 2), v(i, j, 2), 0, -1, 0);
      if (!black(c, r + 1)) quad(v(i, j + 1, 1), v(i + 1, j + 1, 1), v(i + 1, j + 1, 2), v(i, j + 1, 2), 0, 1, 0);
    } }
  const pack = (M) => ({ pos: Float32Array.from(M.pos), idx: Uint32Array.from(M.idx) });
  return { white: pack(Wm), black: pack(Bm), nBlack };
}

// Controle: elke rand precies 2 keer gebruikt en in tegengestelde richting (dicht en consistent georiënteerd).
export function checkClosed(m) {
  const e = new Map(); const nv = m.pos.length / 3;
  for (let t = 0; t < m.idx.length; t += 3) for (let k = 0; k < 3; k++) {
    const a = m.idx[t + k], b = m.idx[t + (k + 1) % 3]; const key = a < b ? a * nv + b : b * nv + a; const s = a < b ? 1 : -1;
    const cur = e.get(key) || [0, 0]; cur[0]++; cur[1] += s; e.set(key, cur);
  }
  let bad = 0; for (const [, [cnt, s]] of e) if (cnt !== 2 || s !== 0) bad++;
  return { ok: bad === 0 && m.idx.length > 0, badEdges: bad, tris: m.idx.length / 3, volume: volume(m) };
}
export function volume(m) {
  let V = 0; const P = m.pos;
  for (let t = 0; t < m.idx.length; t += 3) { const a = m.idx[t] * 3, b = m.idx[t + 1] * 3, c = m.idx[t + 2] * 3;
    V += P[a] * (P[b + 1] * P[c + 2] - P[b + 2] * P[c + 1]) - P[a + 1] * (P[b] * P[c + 2] - P[b + 2] * P[c]) + P[a + 2] * (P[b] * P[c + 1] - P[b + 1] * P[c]); }
  return V / 6;
}
// verwacht totaalvolume (plaat + ribbelprofiel), om overlap of gaten tussen de twee lichamen uit te sluiten
export function expectedVolume(L) {
  let A = 0; for (let i = 0; i < L.X.length - 1; i++) A += (L.X[i + 1] - L.X[i]) * (L.T[i] + L.T[i + 1]) / 2;
  return A * L.H;
}

export function moved(m, dx, dy, dz) { const p = Float32Array.from(m.pos); for (let i = 0; i < p.length; i += 3) { p[i] += dx; p[i + 1] += dy; p[i + 2] += dz; } return { pos: p, idx: m.idx }; }

export function toSTL(m, name = 'deel') {
  const nt = m.idx.length / 3; const buf = new ArrayBuffer(84 + nt * 50); const dv = new DataView(buf);
  const head = ('Tech demo 27 ' + name).slice(0, 79); for (let i = 0; i < head.length; i++) dv.setUint8(i, head.charCodeAt(i) & 127);
  dv.setUint32(80, nt, true); const P = m.pos; let o = 84;
  for (let t = 0; t < nt; t++) {
    const a = m.idx[t * 3] * 3, b = m.idx[t * 3 + 1] * 3, c = m.idx[t * 3 + 2] * 3;
    const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], wx = P[c] - P[a], wy = P[c + 1] - P[a + 1], wz = P[c + 2] - P[a + 2];
    let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    dv.setFloat32(o, nx, true); dv.setFloat32(o + 4, ny, true); dv.setFloat32(o + 8, nz, true); o += 12;
    for (const q of [a, b, c]) { dv.setFloat32(o, P[q], true); dv.setFloat32(o + 4, P[q + 1], true); dv.setFloat32(o + 8, P[q + 2], true); o += 12; }
    dv.setUint16(o, 0, true); o += 2;
  }
  return new Uint8Array(buf);
}

const esc = (s) => String(s).replace(/[<>&"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]));
function meshXML(m) {
  const f = (x) => String(Math.round(x * 10000) / 10000); const P = m.pos; const out = ['<mesh><vertices>'];
  for (let i = 0; i < P.length; i += 3) out.push('<vertex x="' + f(P[i]) + '" y="' + f(P[i + 1]) + '" z="' + f(P[i + 2]) + '"/>');
  out.push('</vertices><triangles>');
  for (let t = 0; t < m.idx.length; t += 3) out.push('<triangle v1="' + m.idx[t] + '" v2="' + m.idx[t + 1] + '" v3="' + m.idx[t + 2] + '"/>');
  out.push('</triangles></mesh>'); return out.join('');
}
export const COLORS = { white: '#F4F4F0', black: '#1B1B1B' };

// 3MF voor Snapmaker Orca (U1): één object "Twee-beelden-print" met twee onderdelen:
// wit (basis + ribbels) op kop 1 en zwart (beeldvlakjes) op kop 2. Midden op het bed van 270 × 270 mm.
export function to3MF(L, meshes, opts = {}) {
  const exW = opts.extruderWhite || 1, exB = opts.extruderBlack || 2, title = opts.title || 'Twee-beelden-print';
  const dx = LIMITS.bed / 2 - L.W / 2, dy = LIMITS.bed / 2 - L.H / 2;
  const parts = [{ name: 'Wit - basis en ribbels', mesh: moved(meshes.white, dx, dy, 0), ex: exW, col: COLORS.white }];
  if (meshes.black.idx.length) parts.push({ name: 'Zwart - beeldvlakjes', mesh: moved(meshes.black, dx, dy, 0), ex: exB, col: COLORS.black });
  const objs = []; const comps = []; let id = 2;
  parts.forEach((p, i) => { p.pid = id++; objs.push('<object id="' + p.pid + '" name="' + esc(p.name) + '" type="model" pid="1" pindex="' + i + '">' + meshXML(p.mesh) + '</object>'); comps.push('<component objectid="' + p.pid + '"/>'); });
  const oid = id++;
  objs.push('<object id="' + oid + '" name="' + esc(title) + '" type="model"><components>' + comps.join('') + '</components></object>');
  const model = '<?xml version="1.0" encoding="UTF-8"?>\n<model unit="millimeter" xml:lang="nl-NL" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02">\n' +
    '<metadata name="Title">' + esc(title) + '</metadata>\n<metadata name="Application">Tech demo 27 - Twee-beelden-print</metadata>\n<resources>\n' +
    '<basematerials id="1">' + parts.map((p) => '<base name="' + esc(p.name) + '" displaycolor="' + p.col + 'FF"/>').join('') + '</basematerials>\n' +
    objs.join('\n') + '\n</resources>\n<build><item objectid="' + oid + '" printable="1"/></build>\n</model>';
  const ms = ['<?xml version="1.0" encoding="UTF-8"?>\n<config>', ' <object id="' + oid + '">', '  <metadata key="name" value="' + esc(title) + '"/>', '  <metadata key="extruder" value="' + exW + '"/>',
    '  <metadata key="enable_support" value="0"/>'];
  for (const p of parts) ms.push('  <part id="' + p.pid + '" subtype="normal_part">\n   <metadata key="name" value="' + esc(p.name) + '"/>\n   <metadata key="extruder" value="' + p.ex + '"/>\n  </part>');
  ms.push(' </object>', ' <plate>\n  <metadata key="plater_id" value="1"/>\n  <metadata key="plater_name" value="Twee-beelden-print"/>\n  <model_instance>\n   <metadata key="object_id" value="' + oid + '"/>\n   <metadata key="instance_id" value="0"/>\n  </model_instance>\n </plate>', '</config>\n');
  const ct = '<?xml version="1.0" encoding="UTF-8"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/><Default Extension="config" ContentType="text/xml"/></Types>';
  const rels = '<?xml version="1.0" encoding="UTF-8"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>';
  return zipStore([['[Content_Types].xml', ct], ['_rels/.rels', rels], ['3D/3dmodel.model', model], ['Metadata/model_settings.config', ms.join('\n')]]);
}

const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(b) { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
// eenvoudige ZIP zonder compressie (3MF mag dat)
export function zipStore(entries) {
  const enc = new TextEncoder(); const parts = []; const central = []; let off = 0;
  for (const [name, content] of entries) {
    const nb = enc.encode(name), data = typeof content === 'string' ? enc.encode(content) : content, crc = crc32(data);
    const lh = new DataView(new ArrayBuffer(30));
    lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true); lh.setUint16(8, 0, true);
    lh.setUint16(10, 0, true); lh.setUint16(12, 0x21, true); lh.setUint32(14, crc, true); lh.setUint32(18, data.length, true);
    lh.setUint32(22, data.length, true); lh.setUint16(26, nb.length, true); lh.setUint16(28, 0, true);
    parts.push(new Uint8Array(lh.buffer), nb, data);
    const ch = new DataView(new ArrayBuffer(46));
    ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true);
    ch.setUint16(10, 0, true); ch.setUint16(12, 0, true); ch.setUint16(14, 0x21, true); ch.setUint32(16, crc, true);
    ch.setUint32(20, data.length, true); ch.setUint32(24, data.length, true); ch.setUint16(28, nb.length, true);
    ch.setUint32(42, off, true);
    central.push(new Uint8Array(ch.buffer), nb);
    off += 30 + nb.length + data.length;
  }
  const csize = central.reduce((s, p) => s + p.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, entries.length, true); end.setUint16(10, entries.length, true);
  end.setUint32(12, csize, true); end.setUint32(16, off, true);
  const all = [...parts, ...central, new Uint8Array(end.buffer)];
  const out = new Uint8Array(all.reduce((s, p) => s + p.length, 0)); let q = 0; for (const a of all) { out.set(a, q); q += a.length; }
  return out;
}

// ---------- beeldbewerking: grijswaarden -> zwart/wit-masker ----------
// gray: Float32Array n*nr (0..255, index k*nr + r, r=0 boven). Geeft Uint8Array (1 = zwart).
export function toMask(gray, n, nr, o = {}) {
  const C = Math.max(-100, Math.min(100, +o.contrast || 0)) * 2.55; const f = (259 * (C + 255)) / (255 * (259 - C));
  const thr = o.threshold == null ? 128 : +o.threshold; const g = new Float32Array(gray.length);
  for (let i = 0; i < g.length; i++) { let x = f * (gray[i] - 128) + 128; if (o.invert) x = 255 - x; g[i] = Math.max(0, Math.min(255, x)); }
  const out = new Uint8Array(g.length);
  if (o.dither) {
    // Floyd–Steinberg, rij voor rij van boven naar beneden; de drempel verschuift de helderheid
    const off = 128 - thr;
    for (let r = 0; r < nr; r++) for (let k = 0; k < n; k++) {
      const i = k * nr + r; const old = g[i] + off; const nw = old < 128 ? 0 : 255; out[i] = nw === 0 ? 1 : 0; const e = old - nw;
      if (k + 1 < n) g[(k + 1) * nr + r] += e * 7 / 16;
      if (r + 1 < nr) { if (k > 0) g[(k - 1) * nr + r + 1] += e * 3 / 16; g[k * nr + r + 1] += e * 5 / 16; if (k + 1 < n) g[(k + 1) * nr + r + 1] += e / 16; }
    }
  } else for (let i = 0; i < g.length; i++) out[i] = g[i] < thr ? 1 : 0;
  return out;
}
