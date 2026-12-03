// Hex-splitter: 3D-tegels (Manifold) en export naar STL en 3MF voor de Snapmaker U1, plus ZIP-hulpjes.
// De mesh-, controle-, STL- en ZIP-hulpfuncties komen uit demo 21 (eigen code).
import { hexPoints, SQ3, platePositions } from './hex.js';

export function meshOf(man0) {
  const man = man0.simplify(0.002);
  const m = man.getMesh(); man.delete(); const k = m.numProp; const n = m.vertProperties.length / k;
  const pos = new Float32Array(n * 3); for (let i = 0; i < n; i++) { pos[i * 3] = m.vertProperties[i * k]; pos[i * 3 + 1] = m.vertProperties[i * k + 1]; pos[i * 3 + 2] = m.vertProperties[i * k + 2]; }
  const remap = new Uint32Array(n); for (let i = 0; i < n; i++) remap[i] = i;
  if (m.mergeFromVert) for (let i = 0; i < m.mergeFromVert.length; i++) remap[m.mergeFromVert[i]] = m.mergeToVert[i];
  const byPos = new Map();
  for (let i = 0; i < n; i++) { const r = remap[i]; const key = pos[r * 3] + ',' + pos[r * 3 + 1] + ',' + pos[r * 3 + 2]; const v = byPos.get(key); if (v === undefined) byPos.set(key, r); else remap[i] = v; }
  const used = new Int32Array(n).fill(-1); const out = []; let c = 0; const tri = [];
  for (let t = 0; t < m.triVerts.length; t += 3) {
    const a = remap[m.triVerts[t]], b = remap[m.triVerts[t + 1]], d = remap[m.triVerts[t + 2]];
    if (a === b || b === d || a === d) continue;
    for (const v of [a, b, d]) { if (used[v] < 0) { used[v] = c++; out.push(v); } tri.push(used[v]); }
  }
  const pos2 = new Float32Array(c * 3); out.forEach((v, j) => { pos2[j * 3] = pos[v * 3]; pos2[j * 3 + 1] = pos[v * 3 + 1]; pos2[j * 3 + 2] = pos[v * 3 + 2]; });
  return { pos: pos2, idx: Uint32Array.from(tri) };
}
// zoals een slicer kijkt: elke rand precies twee keer (heen en terug)
export function checkMesh(m) {
  if (!m || !m.idx.length) return { ok: false, why: 'leeg' };
  const P = new Map(); const id = new Uint32Array(m.pos.length / 3);
  for (let i = 0; i < id.length; i++) { const k = m.pos[i * 3] + ',' + m.pos[i * 3 + 1] + ',' + m.pos[i * 3 + 2]; let v = P.get(k); if (v === undefined) P.set(k, v = P.size); id[i] = v; }
  const E = new Map();
  for (let t = 0; t < m.idx.length; t += 3) for (let j = 0; j < 3; j++) { const a = id[m.idx[t + j]], b = id[m.idx[t + (j + 1) % 3]]; if (a === b) return { ok: false, why: 'gedegenereerde driehoek' }; const k = a * 4294967296 + b; E.set(k, (E.get(k) || 0) + 1); }
  for (const [k, c] of E) { const a = Math.floor(k / 4294967296), b = k % 4294967296; if (c !== 1 || E.get(b * 4294967296 + a) !== 1) return { ok: false, why: 'open of dubbele rand' }; }
  return { ok: true, tris: m.idx.length / 3 };
}
export function bboxOf(m) {
const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < m.pos.length; i += 3) for (let j = 0; j < 3; j++) { lo[j] = Math.min(lo[j], m.pos[i + j]); hi[j] = Math.max(hi[j], m.pos[i + j]); } return { lo, hi, size: hi.map((h, j) => h - lo[j]) }; }
export function toSTL(meshes, name = 'hex-splitter') {
  meshes = meshes.filter(Boolean);
  const n = meshes.reduce((s, m) => s + m.idx.length / 3, 0);
  const buf = new ArrayBuffer(84 + n * 50); const dv = new DataView(buf);
  const head = `binary STL ${name} - hex splitter`.normalize('NFD').replace(/[^\x20-\x7e]/g, '').slice(0, 80);
  for (let i = 0; i < head.length; i++) dv.setUint8(i, head.charCodeAt(i));
  dv.setUint32(80, n, true); let off = 84;
  for (const m of meshes) {
    const P = m.pos;
    for (let t = 0; t < m.idx.length; t += 3) {
      const a = m.idx[t] * 3, b = m.idx[t + 1] * 3, c = m.idx[t + 2] * 3;
      const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2];
      const vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1;
      for (const v of [nx / l, ny / l, nz / l]) { dv.setFloat32(off, v, true); off += 4; }
      for (const i of [a, b, c]) for (let j = 0; j < 3; j++) { dv.setFloat32(off, P[i + j], true); off += 4; }
      dv.setUint16(off, 0, true); off += 2;
    }
  }
  return new Uint8Array(buf);
}
const esc = (s) => String(s).replace(/[<>&"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]));
function meshXML(m) {
  const f = (x) => String(parseFloat(x.toPrecision(9))); const P = m.pos; const vs = [];
  for (let i = 0; i < P.length; i += 3) vs.push(`<vertex x="${f(P[i])}" y="${f(P[i + 1])}" z="${f(P[i + 2])}"/>`);
  const ts = []; for (let t = 0; t < m.idx.length; t += 3) ts.push(`<triangle v1="${m.idx[t]}" v2="${m.idx[t + 1]}" v3="${m.idx[t + 2]}"/>`);
  return `<mesh><vertices>${vs.join('')}</vertices><triangles>${ts.join('')}</triangles></mesh>`;
}
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(b) { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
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
  const out = new Uint8Array(all.reduce((s, p) => s + p.length, 0)); let p = 0; for (const a of all) { out.set(a, p); p += a.length; }
  return out;
}

// ---------- de tegel zelf ----------
// p: { a (apothema, mm), orient, variant: 'blanco' | 'lijst', T (dikte), rimW, rimH, recess (bool), recessD }
// geeft { parts: [{ name, mesh, color }], merged (één mesh), vol (mm3) }
export function buildTile(W, p) {
  const { CrossSection } = W; const trash = []; const T = (x) => { trash.push(x); return x; };
  try {
    const hex = (a) => T(new CrossSection([hexPoints(0, 0, a, p.orient).map(([x, y]) => [x, -y])], 'NonZero'));
    const rimW = Math.min(p.rimW, p.a - 1);
    let base = T(hex(p.a).extrude(p.T)); let recessInfo = null;
    if (p.recess) {
      const d = Math.min(p.recessD, p.T - 0.8);
      if (d > 0.05) { const pocket = T(T(hex(p.a - rimW).extrude(d + 1)).translate([0, 0, p.T - d])); base = T(base.subtract(pocket)); recessInfo = { d, a: p.a - rimW }; }
    }
    const parts = [{ name: p.variant === 'lijst' ? 'Basis' : 'Tegel', mesh: meshOf(base), color: 0 }];
    let merged;
    if (p.variant === 'lijst') {
      const ring = T(hex(p.a).subtract(hex(p.a - rimW)));
      const rim = T(T(ring.extrude(p.rimH)).translate([0, 0, p.T]));
      parts.push({ name: 'Rand', mesh: meshOf(rim), color: 1 });
      const all = T(base.add(rim)); merged = meshOf(all);
    } else merged = parts[0].mesh;
    return { parts, merged, recessInfo, vol: massVol(merged) };
  } finally { for (const x of trash) { try { x.delete(); } catch { } } }
}
function massVol(m) { let v = 0; const P = m.pos; for (let t = 0; t < m.idx.length; t += 3) { const a = m.idx[t] * 3, b = m.idx[t + 1] * 3, c = m.idx[t + 2] * 3; v += (P[a] * (P[b + 1] * P[c + 2] - P[b + 2] * P[c + 1]) - P[a + 1] * (P[b] * P[c + 2] - P[b + 2] * P[c]) + P[a + 2] * (P[b] * P[c + 1] - P[b + 1] * P[c])) / 6; } return Math.abs(v); }

// ---------- 3MF: een plaat met 'count' tegels; bij een lijstje zijn Basis en Rand aparte onderdelen (andere kleur) ----------
export function to3MF(tile, { count, a, orient, bed = 270, spacing = 3, name = 'Hex-splitter', colors = ['#E8E2D6', '#C0392B'] }) {
  const plate = platePositions(a, orient, count, bed, spacing);
  if (!plate.pos.length) throw new Error('tegel past niet op de plaat');
  const res = [], items = [], cfg = []; let id = 2;
  const multi = tile.parts.length > 1;
  plate.pos.forEach(([x, y], i) => {
    const label = `Tegel ${i + 1}`;
    if (!multi) {
      const oid = id++; res.push(`<object id="${oid}" name="${esc(label)}" type="model" pid="1" pindex="0">${meshXML(tile.parts[0].mesh)}</object>`);
      items.push(`<item objectid="${oid}" transform="1 0 0 0 1 0 0 0 1 ${x.toFixed(3)} ${y.toFixed(3)} 0" printable="1"/>`);
      cfg.push({ oid, nm: label, parts: [{ id: oid, nm: label, ex: 1 }] });
    } else {
      const ids = tile.parts.map((q) => { const pid = id++; res.push(`<object id="${pid}" name="${esc(q.name)}" type="model" pid="1" pindex="${q.color}">${meshXML(q.mesh)}</object>`); return pid; });
      const oid = id++; res.push(`<object id="${oid}" name="${esc(label)}" type="model"><components>${ids.map((k) => `<component objectid="${k}"/>`).join('')}</components></object>`);
      items.push(`<item objectid="${oid}" transform="1 0 0 0 1 0 0 0 1 ${x.toFixed(3)} ${y.toFixed(3)} 0" printable="1"/>`);
      cfg.push({ oid, nm: label, parts: tile.parts.map((q, j) => ({ id: ids[j], nm: q.name, ex: q.color + 1 })) });
    }
  });
  const model = `<?xml version="1.0" encoding="UTF-8"?>
<model unit="millimeter" xml:lang="nl-NL" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02">
<metadata name="Title">${esc(name)}</metadata>
<metadata name="Application">Tech demo 22 - Hex-splitter</metadata>
<resources>
<basematerials id="1">${colors.map((c, i) => `<base name="T${i + 1}" displaycolor="${c}FF"/>`).join('')}</basematerials>
${res.join('\n')}
</resources>
<build>${items.join('')}</build>
</model>`;
  const ms = ['<?xml version="1.0" encoding="UTF-8"?>\n<config>'];
  for (const c of cfg) ms.push(` <object id="${c.oid}">\n  <metadata key="name" value="${esc(c.nm)}"/>\n${c.parts.map((q) => `  <part id="${q.id}" subtype="normal_part">\n   <metadata key="name" value="${esc(q.nm)}"/>\n   <metadata key="extruder" value="${q.ex}"/>\n  </part>`).join('\n')}\n </object>`);
  ms.push('</config>\n');
  const ct = `<?xml version="1.0" encoding="UTF-8"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/><Default Extension="config" ContentType="text/xml"/></Types>`;
  const rels = `<?xml version="1.0" encoding="UTF-8"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>`;
  return { bytes: zipStore([['[Content_Types].xml', ct], ['_rels/.rels', rels], ['3D/3dmodel.model', model], ['Metadata/model_settings.config', ms.join('\n')]]), placed: plate.pos.length, fitMax: plate.fit };
}
