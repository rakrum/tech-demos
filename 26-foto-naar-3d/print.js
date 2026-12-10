// Tech demo 26 · van AI-model naar printklare, waterdichte vaste vorm.
// Werkt in de browser en (voor tests) in Node. Geen DOM nodig.
//
// Stappen: driehoeken (mm, Z omhoog) -> voxels -> gaten dichten + binnenkant vullen
// -> marching cubes -> Manifold (controle + vereenvoudigen) -> voet/sokkel -> STL / 3MF.
import { edgeTable, triTable } from 'three/addons/objects/MarchingCubes.js';

// ---------- 1. Driehoeken uit het AI-model naar millimeters ----------
// tris: Float32Array met x,y,z per hoekpunt (3 hoekpunten per driehoek), Y omhoog (glTF).
// Geeft driehoeken terug met Z omhoog, onderkant op z=0, midden op x=y=0, hoogte = heightMm.
export function toPrintSpace(tris, heightMm, rotDeg = 0) {
  const n = tris.length / 3;
  const out = new Float32Array(tris.length);
  const c = Math.cos(rotDeg * Math.PI / 180), s = Math.sin(rotDeg * Math.PI / 180);
  let minX = Infinity, minY = Infinity, minZ = Infinity, maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
  for (let i = 0; i < n; i++) {
    const gx = tris[i * 3], gy = tris[i * 3 + 1], gz = tris[i * 3 + 2];
    // glTF (x, y-omhoog, z-naar-voren) -> print (x, -z, y), daarna draaien om Z
    const x0 = gx, y0 = -gz, z0 = gy;
    const x = x0 * c - y0 * s, y = x0 * s + y0 * c, z = z0;
    out[i * 3] = x; out[i * 3 + 1] = y; out[i * 3 + 2] = z;
    if (x < minX) minX = x; if (x > maxX) maxX = x;
    if (y < minY) minY = y; if (y > maxY) maxY = y;
    if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
  }
  const k = heightMm / Math.max(1e-9, maxZ - minZ);
  const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
  for (let i = 0; i < n; i++) {
    out[i * 3] = (out[i * 3] - cx) * k;
    out[i * 3 + 1] = (out[i * 3 + 1] - cy) * k;
    out[i * 3 + 2] = (out[i * 3 + 2] - minZ) * k;
  }
  return out;
}

// ---------- 2. Voxels: oppervlak tekenen, gaten dichten, binnenkant vullen ----------
// res = aantal voxels over de grootste maat. close = hoeveel voxels gaten worden gedicht.
export function voxelize(tris, res = 160, close = 1) {
  let minX = Infinity, minY = Infinity, minZ = Infinity, maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
  for (let i = 0; i < tris.length; i += 3) {
    const x = tris[i], y = tris[i + 1], z = tris[i + 2];
    if (x < minX) minX = x; if (x > maxX) maxX = x;
    if (y < minY) minY = y; if (y > maxY) maxY = y;
    if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
  }
  const h = Math.max(maxX - minX, maxY - minY, maxZ - minZ) / res;
  const pad = close + 3;
  const ox = minX - pad * h, oy = minY - pad * h, oz = minZ - pad * h;
  const nx = Math.ceil((maxX - minX) / h) + 2 * pad + 1;
  const ny = Math.ceil((maxY - minY) / h) + 2 * pad + 1;
  const nz = Math.ceil((maxZ - minZ) / h) + 2 * pad + 1;
  const N = nx * ny * nz, sxy = nx * ny;
  const surf = new Uint8Array(N);
  const mark = (x, y, z) => {
    const i = Math.floor((x - ox) / h), j = Math.floor((y - oy) / h), k = Math.floor((z - oz) / h);
    surf[i + j * nx + k * sxy] = 1;
  };
  // elk driehoekje bemonsteren met stapjes van een halve voxel
  for (let t = 0; t < tris.length; t += 9) {
    const ax = tris[t], ay = tris[t + 1], az = tris[t + 2];
    const bx = tris[t + 3], by = tris[t + 4], bz = tris[t + 5];
    const cx = tris[t + 6], cy = tris[t + 7], cz = tris[t + 8];
    const e = Math.max(Math.hypot(bx - ax, by - ay, bz - az), Math.hypot(cx - ax, cy - ay, cz - az), Math.hypot(cx - bx, cy - by, cz - bz));
    const m = Math.max(1, Math.ceil(e / (0.45 * h)));
    for (let a = 0; a <= m; a++) for (let b = 0; b <= m - a; b++) {
      const u = a / m, v = b / m, w = 1 - u - v;
      mark(ax * w + bx * u + cx * v, ay * w + by * u + cy * v, az * w + bz * u + cz * v);
    }
  }
  // gaten dichten: oppervlak 'close' voxels dikker maken (26-buren)
  let shell = surf;
  for (let r = 0; r < close; r++) shell = dilate(shell, nx, ny, nz);
  // buitenkant vullen vanaf de rand (6-buren); wat niet bereikt wordt is 'binnen'
  const outside = new Uint8Array(N);
  const q = new Int32Array(N); let qh = 0, qt = 0;
  q[qt++] = 0; outside[0] = 1;
  while (qh < qt) {
    const p = q[qh++];
    const i = p % nx, j = ((p / nx) | 0) % ny, k = (p / sxy) | 0;
    const tryP = (pp) => { if (!outside[pp] && !shell[pp]) { outside[pp] = 1; q[qt++] = pp; } };
    if (i > 0) tryP(p - 1); if (i < nx - 1) tryP(p + 1);
    if (j > 0) tryP(p - nx); if (j < ny - 1) tryP(p + nx);
    if (k > 0) tryP(p - sxy); if (k < nz - 1) tryP(p + sxy);
  }
  let solid = new Uint8Array(N);
  for (let p = 0; p < N; p++) solid[p] = outside[p] ? 0 : 1;
  // even veel weer afhalen, zodat de maat klopt (morfologisch 'sluiten')
  for (let r = 0; r < close; r++) solid = erode(solid, nx, ny, nz);
  return { solid, nx, ny, nz, h, ox, oy, oz };
}

function dilate(src, nx, ny, nz) {
  const dst = new Uint8Array(src.length), sxy = nx * ny;
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const p = i + j * nx + k * sxy;
    if (!src[p]) continue;
    for (let dk = -1; dk <= 1; dk++) for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) dst[p + di + dj * nx + dk * sxy] = 1;
  }
  return dst;
}
function erode(src, nx, ny, nz) {
  const dst = new Uint8Array(src.length), sxy = nx * ny;
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const p = i + j * nx + k * sxy;
    if (!src[p]) continue;
    let all = 1;
    for (let dk = -1; dk <= 1 && all; dk++) for (let dj = -1; dj <= 1 && all; dj++) for (let di = -1; di <= 1; di++) if (!src[p + di + dj * nx + dk * sxy]) { all = 0; break; }
    dst[p] = all;
  }
  return dst;
}

// ---------- 3. Glad veld + marching cubes ----------
// 3x3x3-gemiddelde van het blok (oneven aantal, dus nooit precies 0,5) en dan het 0,5-oppervlak.
export function marchingCubes(vox) {
  const { solid, nx, ny, nz, h, ox, oy, oz } = vox;
  const sxy = nx * ny, N = nx * ny * nz;
  // scheidbaar 3x3x3 vervagen
  const a = new Float32Array(N), b = new Float32Array(N);
  for (let p = 0; p < N; p++) a[p] = solid[p];
  const blur = (s, d, st, lim, coord) => {
    for (let p = 0; p < N; p++) {
      const c = coord(p);
      d[p] = (s[p] + (c > 0 ? s[p - st] : 0) + (c < lim - 1 ? s[p + st] : 0)) / 3;
    }
  };
  blur(a, b, 1, nx, (p) => p % nx);
  blur(b, a, nx, ny, (p) => ((p / nx) | 0) % ny);
  blur(a, b, sxy, nz, (p) => (p / sxy) | 0);
  const f = b, iso = 0.5;
  // één hoekpunt per doorsneden roosterlijn (gedeeld door de buurkubussen => gesloten net)
  const eid = new Int32Array(N * 3).fill(-1);
  const verts = []; const tris = [];
  const vertOn = (p, axis) => {
    const key = p * 3 + axis;
    let id = eid[key];
    if (id >= 0) return id;
    const st = axis === 0 ? 1 : axis === 1 ? nx : sxy;
    const v0 = f[p], v1 = f[p + st];
    const t = (iso - v0) / (v1 - v0);
    const i = p % nx, j = ((p / nx) | 0) % ny, k = (p / sxy) | 0;
    let x = i, y = j, z = k;
    if (axis === 0) x += t; else if (axis === 1) y += t; else z += t;
    id = verts.length / 3;
    verts.push(ox + (x + 0.5) * h, oy + (y + 0.5) * h, oz + (z + 0.5) * h);
    eid[key] = id;
    return id;
  };
  // kubushoeken en ribben volgens de tabellen van Paul Bourke (zoals three.js)
  const C = [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0], [0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]];
  const E = [[0, 0], [1, 1], [3, 0], [0, 1], [4, 0], [5, 1], [7, 0], [4, 1], [0, 2], [1, 2], [2, 2], [3, 2]]; // [starthoek, as]
  const cornerOff = C.map(([dx, dy, dz]) => dx + dy * nx + dz * sxy);
  const ids = new Int32Array(12);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const p = i + j * nx + k * sxy;
    let ci = 0;
    for (let c = 0; c < 8; c++) if (f[p + cornerOff[c]] < iso) ci |= 1 << c;
    const em = edgeTable[ci];
    if (!em) continue;
    for (let e = 0; e < 12; e++) if (em & (1 << e)) ids[e] = vertOn(p + cornerOff[E[e][0]], E[e][1]);
    const o = ci << 4;
    for (let t = 0; triTable[o + t] !== -1; t += 3) tris.push(ids[triTable[o + t]], ids[triTable[o + t + 1]], ids[triTable[o + t + 2]]);
  }
  const V = new Float32Array(verts), T = new Uint32Array(tris);
  // richting controleren: volume moet positief zijn (normalen naar buiten)
  let vol = 0;
  for (let t = 0; t < T.length; t += 3) {
    const a0 = T[t] * 3, b0 = T[t + 1] * 3, c0 = T[t + 2] * 3;
    vol += V[a0] * (V[b0 + 1] * V[c0 + 2] - V[b0 + 2] * V[c0 + 1]) - V[a0 + 1] * (V[b0] * V[c0 + 2] - V[b0 + 2] * V[c0]) + V[a0 + 2] * (V[b0] * V[c0 + 1] - V[b0 + 1] * V[c0]);
  }
  if (vol < 0) for (let t = 0; t < T.length; t += 3) { const x = T[t + 1]; T[t + 1] = T[t + 2]; T[t + 2] = x; }
  return { vertProperties: V, triVerts: T };
}

// ---------- 4. Manifold: figuur + voet ----------
// W = geladen manifold-3d module (na setup()). opts: { base: 'plaat'|'sokkel'|'geen', heightMm }
export function buildParts(W, mesh, opts) {
  const { Manifold, CrossSection, Mesh } = W;
  let fig = new Manifold(new Mesh({ numProp: 3, vertProperties: mesh.vertProperties, triVerts: mesh.triVerts }));
  if (fig.status() !== 'NoError' && fig.status?.() !== 0) throw new Error('Manifold: ' + fig.status());
  // losse snippers weg: alleen stukken van minstens 0,5% van het grootste volume houden
  const pieces = fig.decompose();
  if (pieces.length > 1) {
    const vols = pieces.map((m) => m.volume());
    const vmax = Math.max(...vols);
    const keep = pieces.filter((m, i) => vols[i] >= vmax * 0.005);
    fig.delete(); fig = Manifold.union(keep);
    pieces.forEach((m) => m.delete());
  }
  const tol = opts.simplify ?? 0;
  if (tol > 0 && fig.simplify) { const s = fig.simplify(tol); fig.delete(); fig = s; }
  const bb0 = fig.boundingBox();
  const H = bb0.max[1] !== undefined ? bb0.max[2] - bb0.min[2] : 0;
  // voetafdruk: punten in de onderste 6% (min 1,5 mm) van de figuur
  const mm = fig.getMesh();
  const vp = mm.vertProperties, np = mm.numProp;
  const zb = bb0.min[2] + Math.max(1.5, 0.06 * H);
  const pts = [];
  for (let i = 0; i < vp.length; i += np) if (vp[i + 2] <= zb) pts.push([vp[i], vp[i + 1]]);
  if (pts.length < 3) for (let i = 0; i < vp.length; i += np) pts.push([vp[i], vp[i + 1]]);
  let base = null, baseH = 0;
  const sink = Math.max(0.8, 0.015 * H); // figuur zakt iets in de voet, zodat ze echt vastzitten
  let cx = 0, cy = 0;
  for (const p of pts) { cx += p[0]; cy += p[1]; }
  cx /= pts.length; cy /= pts.length;
  if (opts.base === 'plaat') {
    baseH = opts.plateMm ?? 2.4;
    const hull = CrossSection.hull(pts);
    const off0 = hull.offset(opts.marginMm ?? 3, 'Round', 2, 48);
    const off = off0.simplify ? off0.simplify(0.05) : off0;
    if (off !== off0) off0.delete();
    base = off.extrude(baseH).translate([0, 0, bb0.min[2] - baseH + sink]);
    hull.delete(); off.delete();
  } else if (opts.base === 'sokkel') {
    let R = 0;
    for (const p of pts) R = Math.max(R, Math.hypot(p[0] - cx, p[1] - cy));
    R = Math.max(R + (opts.marginMm ?? 4), 10);
    baseH = opts.pedestalMm ?? Math.max(6, Math.min(14, 0.1 * H + 3));
    const seg = 96, z0 = bb0.min[2] - baseH + sink;
    const lip = Math.min(1.6, baseH * 0.2), ch = Math.min(1, baseH * 0.12);
    const p1 = Manifold.cylinder(lip, R + 1.5, R + 1.5, seg);
    const p2 = Manifold.cylinder(baseH - lip - ch, R + 0.8, R, seg).translate([0, 0, lip]);
    const p3 = Manifold.cylinder(ch, R, R - ch, seg).translate([0, 0, baseH - ch]);
    base = Manifold.union([p1, p2, p3]).translate([cx, cy, z0]);
    p1.delete(); p2.delete(); p3.delete();
  }
  let figPart = fig, all = fig;
  if (base) {
    figPart = fig.subtract(base);   // los lichaam voor de 3MF, raakt de voet precies
    all = fig.add(base);            // één geheel voor de STL
  }
  // alles op het bed: onderkant z=0, midden x=y=0
  const bb = all.boundingBox();
  const dx = -(bb.min[0] + bb.max[0]) / 2, dy = -(bb.min[1] + bb.max[1]) / 2, dz = -bb.min[2];
  const mv = (m) => m && m.translate([dx, dy, dz]);
  const res = { all: mv(all), figure: mv(figPart), base: mv(base), baseH, size: [bb.max[0] - bb.min[0], bb.max[1] - bb.min[1], bb.max[2] - bb.min[2]] };
  if (base) { fig.delete(); figPart.delete(); all.delete(); base.delete(); } else { fig.delete(); }
  return res;
}

// ---------- 5. Export ----------
export function toSTL(mesh) {
  const vp = mesh.vertProperties, tv = mesh.triVerts, np = mesh.numProp;
  const nt = tv.length / 3;
  const buf = new ArrayBuffer(84 + nt * 50), dv = new DataView(buf);
  const head = 'NovoCrafts tech demo 26 - foto naar 3D figuur';
  for (let i = 0; i < head.length; i++) dv.setUint8(i, head.charCodeAt(i));
  dv.setUint32(80, nt, true);
  let o = 84;
  for (let t = 0; t < nt; t++) {
    const a = tv[t * 3] * np, b = tv[t * 3 + 1] * np, c = tv[t * 3 + 2] * np;
    const ux = vp[b] - vp[a], uy = vp[b + 1] - vp[a + 1], uz = vp[b + 2] - vp[a + 2];
    const wx = vp[c] - vp[a], wy = vp[c + 1] - vp[a + 1], wz = vp[c + 2] - vp[a + 2];
    let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
    const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    dv.setFloat32(o, nx, true); dv.setFloat32(o + 4, ny, true); dv.setFloat32(o + 8, nz, true); o += 12;
    for (const v of [a, b, c]) { dv.setFloat32(o, vp[v], true); dv.setFloat32(o + 4, vp[v + 1], true); dv.setFloat32(o + 8, vp[v + 2], true); o += 12; }
    o += 2;
  }
  return new Uint8Array(buf);
}

// 3MF-bestanden (in te pakken met fflate.zipSync). parts = [{ name, mesh, color }]
// Eén object 'Figuur' dat bestaat uit losse lichamen (figuur + voet), zodat de slicer ze
// samen houdt maar je elk lichaam een eigen filament/kop kunt geven.
export function to3MFFiles(parts, title = 'Figuur') {
  const enc = new TextEncoder();
  const esc = (s) => String(s).replace(/[<>&"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]));
  const f = (x) => (Math.round(x * 1e5) / 1e5).toString();
  let objs = '', comps = '';
  parts.forEach((p, idx) => {
    const id = idx + 1;
    const vp = p.mesh.vertProperties, tv = p.mesh.triVerts, np = p.mesh.numProp;
    const vs = [], ts = [];
    for (let i = 0; i < vp.length; i += np) vs.push(`<vertex x="${f(vp[i])}" y="${f(vp[i + 1])}" z="${f(vp[i + 2])}"/>`);
    for (let i = 0; i < tv.length; i += 3) ts.push(`<triangle v1="${tv[i]}" v2="${tv[i + 1]}" v3="${tv[i + 2]}"/>`);
    objs += `<object id="${id}" name="${esc(p.name)}" type="model"><mesh><vertices>${vs.join('')}</vertices><triangles>${ts.join('')}</triangles></mesh></object>\n`;
    comps += `<component objectid="${id}"/>`;
  });
  const top = parts.length + 1;
  const model = `<?xml version="1.0" encoding="UTF-8"?>\n<model unit="millimeter" xml:lang="nl-NL" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02"><metadata name="Title">${esc(title)}</metadata><metadata name="Application">NovoCrafts tech demo 26</metadata><resources>\n${objs}<object id="${top}" name="${esc(title)}" type="model"><components>${comps}</components></object></resources><build><item objectid="${top}"/></build></model>`;
  return {
    '[Content_Types].xml': enc.encode('<?xml version="1.0" encoding="UTF-8"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>'),
    '_rels/.rels': enc.encode('<?xml version="1.0" encoding="UTF-8"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>'),
    '3D/3dmodel.model': enc.encode(model),
  };
}
