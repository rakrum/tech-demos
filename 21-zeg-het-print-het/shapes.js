// Zeg het, print het: vormen, printcontrole en export (STL, 3MF, SVG). Eigen code met Manifold (wasm).
// Werkt in de browser en in Node (voor de tests).

import { splitBak, splitPlat, splitVat, layoutPlates, MARGIN, planSVG } from './split.js';
export { planSVG, MARGIN };
const TAU = Math.PI * 2;
const ringPts = (fn, z, seg) => { const pts = []; for (let j = 0; j < seg; j++) { const th = TAU * j / seg; const r = fn(z, th); pts.push([r * Math.cos(th), r * Math.sin(th)]); } return pts; };
const ss = (a, b, t) => { const x = Math.min(1, Math.max(0, (t - a) / (b - a))); return x * x * (3 - 2 * x); };

// ---------- doorsnede (vat): straal-factor per hoek, max 1 ----------
function polyFn(radii) { // hoekpunten op gelijke hoeken, rechte zijden ertussen
  const n = radii.length; const step = TAU / n;
  const P = radii.map((r, k) => [r * Math.cos(k * step), r * Math.sin(k * step)]);
  return (th) => {
    th = ((th % TAU) + TAU) % TAU; const k = Math.floor(th / step) % n; const A = P[k], B = P[(k + 1) % n];
    const dx = Math.cos(th), dy = Math.sin(th); const ex = B[0] - A[0], ey = B[1] - A[1];
    return (A[0] * B[1] - A[1] * B[0]) / (dx * ey - dy * ex);
  };
}
export function sectionOf(p) {
  const S = p.section;
  if (S === 'veelhoek') { const n = Math.round(p.sides); return { fn: polyFn(new Array(n).fill(1)), seg: n * Math.ceil(96 / n), min: Math.cos(Math.PI / n), sharp: true }; }
  if (S === 'ster') { const n = Math.round(p.points), k = p.starDepth; const r = []; for (let i = 0; i < n; i++) r.push(1, k); return { fn: polyFn(r), seg: 2 * n * Math.ceil(64 / n), min: k * Math.cos(Math.PI / n) * 0.95, sharp: true }; }
  if (S === 'groeven') { const n = Math.round(p.flutes), a = p.fluteDepth; return { fn: (t) => 1 - a * (1 - Math.cos(n * t)) / 2, seg: n * Math.max(8, Math.ceil(160 / n)), min: 1 - a }; }
  if (S === 'bloem') { const n = Math.round(p.petals), a = p.petalDepth; return { fn: (t) => 1 - a * (1 - Math.abs(Math.cos(n * t / 2))), seg: n * Math.max(12, Math.ceil(192 / n)), min: 1 - a }; }
  return { fn: () => 1, seg: 128, min: 1 };
}
// profiel: straal (mm) op hoogte z, zonder doorsnede-factor
export function profileOf(p) {
  const R = p.D / 2, rb = R * p.foot, H = p.H, e = Math.max(0.2, p.curve || 1);
  return (z) => {
    const t = Math.min(1, Math.max(0, z / H));
    const g = e >= 0.999 ? t : 1 - Math.pow(1 - t, 1 / e);
    let r = rb + (R - rb) * g;
    r += R * (p.bulge || 0) * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.85)), 1.3) * 0.6;
    r *= 1 - (p.neck || 0) * 0.5 * ss(0.5, 0.92, t);
    return Math.max(1, r);
  };
}
export const POCKETS = { waxine: { r: 20.4, d: 15, naam: 'waxinelichtje (Ø 40 mm)' }, kaars: { r: 11.4, d: 18, naam: 'dinerkaars (Ø 22 mm)' } };

// ---------- mesh-hulpjes ----------
// gesloten draaivorm: ringen op hoogtes zs, straal R(z, th); onder- en bovenkant plat met een middelpunt
function revMesh(zs, nt, R, rot = () => 0) { // rot(z): hoekpunten draaien mee met de vorm (scherpe randen bij draaiing)
  const nz = zs.length; const V = new Float32Array((nz * nt + 2) * 3); let v = 0;
  V[v++] = 0; V[v++] = 0; V[v++] = zs[0];
  for (let i = 0; i < nz; i++) for (let j = 0; j < nt; j++) { const th = TAU * j / nt - rot(zs[i]); const r = R(zs[i], th); V[v++] = r * Math.cos(th); V[v++] = r * Math.sin(th); V[v++] = zs[i]; }
  V[v++] = 0; V[v++] = 0; V[v++] = zs[nz - 1];
  const top = nz * nt + 1; const T = []; const id = (i, j) => 1 + i * nt + (j % nt);
  for (let j = 0; j < nt; j++) T.push(0, id(0, j + 1), id(0, j));
  for (let i = 0; i < nz - 1; i++) for (let j = 0; j < nt; j++) { const a = id(i, j), b = id(i, j + 1), c = id(i + 1, j + 1), d = id(i + 1, j); T.push(a, b, c, a, c, d); }
  for (let j = 0; j < nt; j++) T.push(top, id(nz - 1, j), id(nz - 1, j + 1));
  return { V, T: Uint32Array.from(T) };
}
function toManifold(W, m) {
  const mesh = new W.Mesh({ numProp: 3, vertProperties: m.V, triVerts: m.T }); mesh.merge();
  const man = new W.Manifold(mesh); if (man.status() !== 'NoError') throw new Error('vorm niet dicht: ' + man.status());
  return man;
}
function meshOf(man0, tol = 0.002) {
  const man = man0.simplify(tol);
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
function bboxOf(m) { const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < m.pos.length; i += 3) for (let j = 0; j < 3; j++) { lo[j] = Math.min(lo[j], m.pos[i + j]); hi[j] = Math.max(hi[j], m.pos[i + j]); } return { lo, hi, size: hi.map((h, j) => h - lo[j]) }; }
function moveMesh(m, dx, dy, dz) { const pos = m.pos.slice(); for (let i = 0; i < pos.length; i += 3) { pos[i] += dx; pos[i + 1] += dy; pos[i + 2] += dz; } return { pos, idx: m.idx }; }

// ---------- 2D-omtrekken (bak en plat) ----------
function heartPts(w, n = 160) {
  const pts = []; for (let i = 0; i < n; i++) { const t = TAU * i / n; pts.push([16 * Math.sin(t) ** 3, 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)]); }
  const k = w / 32.5; return pts.map(([x, y]) => [x * k, (y + 2.5) * k]);
}
function outlineCS(W, p) {
  const { CrossSection } = W; const w = p.W, l = p.L || p.W; const SEG = 64; let cs;
  const pol = (fn, seg) => { const pts = []; for (let i = 0; i < seg; i++) { const t = TAU * i / seg + Math.PI / 2; const r = fn(t - Math.PI / 2); pts.push([r * Math.cos(t), r * Math.sin(t)]); } return pts; };
  if (p.outline === 'rond') cs = CrossSection.circle(w / 2, 128);
  else if (p.outline === 'hart') cs = new CrossSection([heartPts(w)], 'NonZero');
  else if (p.outline === 'veelhoek') { const n = Math.round(p.sides); const f = polyFn(new Array(n).fill(1)); cs = new CrossSection([pol((t) => f(t) * w / 2, n * 12)], 'NonZero'); }
  else if (p.outline === 'ster') { const n = Math.round(p.points); const r = []; for (let i = 0; i < n; i++) r.push(1, p.starDepth); const f = polyFn(r); cs = new CrossSection([pol((t) => f(t) * w / 2, 2 * n * 8)], 'NonZero'); }
  else if (p.outline === 'bloem') { const n = Math.round(p.petals), a = p.petalDepth; cs = new CrossSection([pol((t) => (1 - a * (1 - Math.abs(Math.cos(n * t / 2)))) * w / 2, n * 24)], 'NonZero'); }
  else { const ww = p.outline === 'vierkant' ? w : w, ll = p.outline === 'vierkant' ? w : l; cs = CrossSection.square([ww, ll], true); }
  const c = Math.min((p.corner || 0) * (p.outline === 'ster' ? 0.25 : 1), Math.min(w, l) / 2 - 1);
  if (c > 0.3 && p.outline !== 'rond' && p.outline !== 'hart' && p.outline !== 'bloem') { const a = cs.offset(-c, 'Round', 2, SEG); const b = a.offset(c, 'Round', 2, SEG); cs.delete(); a.delete(); cs = b; }
  return cs;
}
const polysOf = (cs) => cs.toPolygons().map((poly) => poly.map((q) => [q[0], q[1]]));

// ---------- bouwen ----------
// geeft { parts: [{ name, mesh, color, place: {dx,dy,dz,flip} }], svg, info }
export function build(W, p) {
  const trash = []; const T = (x) => { trash.push(x); return x; };
  try {
    if (p.fam === 'vat') return buildVat(W, p, T);
    if (p.fam === 'bak') return buildBak(W, p, T);
    return buildPlat(W, p, T);
  } finally { for (const x of trash) { try { x.delete(); } catch { } } }
}

function buildVat(W, p, T) {
  const { Manifold, CrossSection } = W;
  const H = p.H, prof = profileOf(p), sec = sectionOf(p);
  const tw = (z) => (p.twist || 0) * Math.PI / 180 * (z / H);
  const nt = sec.seg; const nz = Math.round(Math.min(220, Math.max(48, H / (p.twist ? 0.9 : 1.6))));
  const zs = []; for (let i = 0; i <= nz; i++) zs.push(H * i / nz);
  const Rout = (z, th) => prof(z) * sec.fn(th + tw(z));
  // radiale wand zo, dat de wand loodrecht gemeten ongeveer p.wall is
  const dth = 1e-3; const kth = (th) => { const s0 = sec.fn(th), a = Math.abs(sec.fn(th + dth) - s0) / dth, b = Math.abs(s0 - sec.fn(th - dth)) / dth; return Math.sqrt(1 + (Math.max(a, b) / s0) ** 2); };
  const kz = (z) => { const e = 0.5; const d = (prof(Math.min(H, z + e)) - prof(Math.max(0, z - e))) / (2 * e); return Math.sqrt(1 + d * d); };
  const floorZ = p.pocket ? 0 : Math.max(p.floor, p.footring ? 1.5 + 1.2 : 0);
  const pocket = p.pocket ? POCKETS[p.pocket] : null;
  const Rin = (z, th) => { const zz = Math.min(H, z); return Math.max(0.6, prof(zz) * sec.fn(th + tw(zz)) - p.wall * kth(th + tw(zz)) * kz(zz)); };
  let body = T(toManifold(W, revMesh(zs, nt, Rout, tw)));
  // oor (half torus, ingebed in de wand)
  let handleInfo = null;
  if (p.handle && !pocket) {
    const ht = Math.min(7, Math.max(3.5, p.D * 0.055)); let Rh = Math.min(32, Math.max(12, H * 0.3)); Rh = Math.min(Rh, H / 2 - ht - 3);
    if (Rh > 6) {
      const zc = H * 0.52; let x0 = 1e9; for (let z = zc - Rh - ht; z <= zc + Rh + ht; z += 1) x0 = Math.min(x0, Rout(Math.max(0, Math.min(H, z)), 0));
      x0 -= Math.max(1, p.wall * 0.5);
      const ring = T(T(CrossSection.circle(ht, 32)).translate([Rh, 0]));
      let tor = T(Manifold.revolve(ring, 64, 180)); // xy-vlak, y >= 0
      tor = T(T(T(tor.rotate([0, 0, -90])).rotate([90, 0, 0])).scale([0.85, 1, 1]));
      tor = T(tor.translate([x0, 0, zc]));
      body = T(body.add(tor)); handleInfo = { span: Rh * 2, ht };
    }
  }
  // holte
  let cav;
  if (pocket) cav = T(Manifold.cylinder(pocket.d + 2, pocket.r, pocket.r, 96).translate([0, 0, H - pocket.d]));
  else { const zc = []; const n2 = nz; for (let i = 0; i <= n2; i++) zc.push(floorZ + (H + 2 - floorZ) * i / n2); cav = T(toManifold(W, revMesh(zc, nt, Rin, (z) => tw(Math.min(H, z))))); }
  body = T(body.subtract(cav));
  // voetring: ondiepe uitsparing onder de bodem
  const rb = prof(0) * sec.min;
  if (p.footring && !pocket && rb - 3 > 5) body = T(body.subtract(T(Manifold.cylinder(1.5 + 0.01, rb - 3, rb - 3, 96).translate([0, 0, -0.01]))));
  // afvoer
  let drains = 0;
  if (p.drain && !pocket) {
    const r = (p.drainD || 6) / 2; const holes = [[0, 0]]; if (rb > 32) for (let k = 0; k < 3; k++) holes.push([Math.cos(k * TAU / 3) * rb * 0.45, Math.sin(k * TAU / 3) * rb * 0.45]);
    for (const [x, y] of holes) body = T(body.subtract(T(Manifold.cylinder(floorZ + 4, r, r, 32).translate([x, y, -1]))));
    drains = holes.length;
  }
  // schuine rand
  if (p.slant > 0) { const a = p.slant * Math.PI / 180; const R = p.D / 2 * 1.2; body = T(body.trimByPlane([Math.sin(a), 0, -Math.cos(a)], -Math.cos(a) * (H - R * Math.tan(a)))); }
  // scheef (leunen)
  if (p.lean > 0) { const k = Math.tan(p.lean * Math.PI / 180); body = T(body.warp((v) => { v[0] += v[2] * k; })); }
  const parts = [{ name: OBJN(p), mesh: meshOf(body), color: 0, man: body }];
  // deksel
  let lidInfo = null;
  if (p.lid && !pocket && !(p.slant > 0)) {
    const ring = ringPts;
    // gespiegeld (y -> -y): omgedraaid om de X-as past hij precies, ook bij een gedraaide vorm
    const outer = T(T(new CrossSection([ring(Rout, H, nt)], 'NonZero')).mirror([0, 1])); let innerU = T(new CrossSection([ring(Rin, H - 0.01, nt)], 'NonZero'));
    for (let z = H - 1; z >= H - 8.5; z -= 1) innerU = T(innerU.intersect(T(new CrossSection([ring(Rin, z, nt)], 'NonZero')))); // de rand zakt 6 mm in de holte: past op elke hoogte
    const inner = T(innerU.mirror([0, 1]));
    const lidT = 2.4, lipH = 6, clr = 0.35, lipW = 1.6;
    const lipO = T(inner.offset(-clr, 'Round', 2, 64)), lipI = T(lipO.offset(-lipW, 'Round', 2, 64));
    if (!lipO.isEmpty()) {
      let lid = T(outer.extrude(lidT)); const lip = T(T(T(lipO.subtract(lipI)).extrude(lipH)).translate([0, 0, lidT - 0.01]));
      lid = T(lid.add(lip)); if (p.lean > 0) { /* deksel blijft recht; past omdat scheef zetten horizontaal schuift */ }
      parts.push({ name: 'Deksel', mesh: meshOf(lid), color: 1, man: lid, isLid: true, assemble: { dx: p.lean > 0 ? H * Math.tan(p.lean * Math.PI / 180) : 0, dz: H + lidT } }); lidInfo = { lidT, lipH, clr };
    }
  }
  // 2D-controles: wanddikte op een paar hoogtes
  let minWall = 1e9, minWallZ = 0;
  if (pocket) {
    for (let z = H - pocket.d; z <= H; z += pocket.d / 4) { let m = 1e9; for (let j = 0; j < nt; j++) m = Math.min(m, Rout(z, TAU * j / nt) * Math.cos(Math.PI / nt) - pocket.r); if (m < minWall) { minWall = m; minWallZ = z; } }
  } else {
    for (let s = 0; s <= 8; s++) { const z = floorZ + 0.5 + (H - floorZ - 1) * s / 8; const w = wall2D(Rout, Rin, z, nt); if (w < minWall) { minWall = w; minWallZ = z; } }
  }
  const openR = pocket ? pocket.r : Math.min(...Array.from({ length: 16 }, (_, j) => Rin(H, TAU * j / 16)));
  // SVG: bijpassende onderzetter (voetafdruk + rand)
  const foot = []; for (let j = 0; j < nt; j++) { const th = TAU * j / nt; const r = Rout(0, th); foot.push([r * Math.cos(th), r * Math.sin(th)]); }
  const footCS = T(new CrossSection([foot], 'NonZero')); const coast = T(footCS.offset(p.coaster ?? 12, 'Round', 2, 96));
  const svg = toSVG({ cut: polysOf(coast), score: polysOf(footCS), title: `Onderzetter voor ${OBJN(p).toLowerCase()}` });
  const bedV = p.bed || [270, 270, 270]; const bbV = bboxOf(parts[0].mesh); let split = null, splitFail = null; const wholeV = parts[0].mesh;
  const tooBig = bbV.size[0] > bedV[0] || bbV.size[1] > bedV[1] || bbV.size[2] > bedV[2];
  if (tooBig && p.split !== false) {
    const ringF = (z) => T(new CrossSection([ringPts(Rin, Math.max(floorZ + 0.01, Math.min(H, z)), nt)], 'NonZero'));
    const cavFat = (z0, z1) => { const d = Math.min(0.6, p.wall * 0.45); const zz = []; const n = Math.max(4, Math.ceil(z1 - z0)); for (let i = 0; i <= n; i++) zz.push(z0 + (z1 - z0) * i / n);
      return T(toManifold(W, revMesh(zz, nt, (z, th) => Rin(z, th) + d, (z) => tw(Math.min(H, z))))); };
    const sp = splitVat(W, T, { p, body, cavFat, H, U: bedV.map((v) => v - MARGIN), innerAt: ringF, floorZ, width: Math.max(bbV.size[0], bbV.size[1]), meshOf: (m) => meshOf(m, 0.01) });
    if (sp.fail) splitFail = sp.fail; else { split = sp; parts.splice(0, 1, ...sp.parts); }
  }
  return finish(p, parts, svg, { split, splitFail, tooBig, whole: wholeV, minWall, minWallZ, floor: pocket ? H - pocket.d : floorZ, openR, pocket, drains, handleInfo, lidInfo, footR: prof(0), coasterD: bboxOf({ pos: Float32Array.from(polysOf(coast).flat(2).flatMap((v, i) => (i % 2 ? [v, 0] : [v]))) }) });
}
// kleinste afstand van de binnenring tot de buitenring op hoogte z
function wall2D(Rout, Rin, z, nt) {
  const O = [], I = []; for (let j = 0; j < nt; j++) { const th = TAU * j / nt; const a = Rout(z, th), b = Rin(z, th); O.push([a * Math.cos(th), a * Math.sin(th)]); I.push([b * Math.cos(th), b * Math.sin(th)]); }
  let m = 1e9; const n = O.length;
  for (let i = 0; i < n; i += 1) { const [px, py] = I[i];
    for (let k = 0; k < n; k++) { const A = O[k], B = O[(k + 1) % n]; const ex = B[0] - A[0], ey = B[1] - A[1]; const L = ex * ex + ey * ey || 1; let t = ((px - A[0]) * ex + (py - A[1]) * ey) / L; t = Math.max(0, Math.min(1, t)); const d = Math.hypot(A[0] + t * ex - px, A[1] + t * ey - py); if (d < m) m = d; } }
  return m;
}

function buildBak(W, p, T) {
  const { Manifold, CrossSection } = W;
  const out = T(outlineCS(W, p)); const H = p.H;
  const inn = T(out.offset(-p.wall, 'Round', 2, 64));
  if (inn.isEmpty()) throw new Error('de wand is te dik voor deze maat');
  const bed = p.bed || [270, 270, 270]; const ob = out.bounds(); const bw = ob.max[0] - ob.min[0], bl = ob.max[1] - ob.min[1];
  const tooBig = bw > bed[0] || bl > bed[1] || H > bed[2]; const doSplit = tooBig && p.split !== false;
  const lidT = doSplit || Math.max(bw, bl) > 200 ? 3 : 2, lipH = 5, clr = 0.35, lipW = 1.6;
  let body = T(out.extrude(H)); body = T(body.subtract(T(T(inn.extrude(H + 2)).translate([0, 0, p.floor]))));
  const div = Math.round(p.div || 1); const divTop = p.lid ? H - lipH - 1 : H - 1.5; const divPos = []; let divCS = null, along = 0;
  if (div > 1) { // tussenschotten over de lange kant (bij een deksel lager dan de rand van het deksel)
    const b = out.bounds(); along = (b.max[0] - b.min[0]) >= (b.max[1] - b.min[1]) ? 0 : 1; const lo = b.min[along], hi = b.max[along];
    for (let k = 1; k < div; k++) { const c = lo + (hi - lo) * k / div; const big = 2 * Math.max(b.max[0] - b.min[0], b.max[1] - b.min[1]); divPos.push(c);
      const r = T(CrossSection.square(along === 0 ? [p.wall, big] : [big, p.wall], true)); const rr = T(r.translate(along === 0 ? [c, 0] : [0, c])); const cut = T(rr.intersect(out));
      body = T(body.add(T(T(cut.extrude(divTop - p.floor)).translate([0, 0, p.floor - 0.01]))));
      const blk = T(cut.offset(7, 'Miter', 2, 8)); divCS = divCS ? T(divCS.add(blk)) : blk; }
  }
  let parts = [{ name: OBJN(p), mesh: meshOf(body), color: 0, man: body }];
  let lidInfo = null, lidMan = null, lipIk = null, outMk = null;
  if (p.lid) {
    const outM = T(out.mirror([0, 1])), innM = T(inn.mirror([0, 1])); // gespiegeld: omgedraaid past hij
    const lipO = T(innM.offset(-clr, 'Round', 2, 64)), lipI = T(lipO.offset(-lipW, 'Round', 2, 64));
    let lid = T(outM.extrude(lidT)); if (!lipO.isEmpty()) lid = T(lid.add(T(T(T(lipO.subtract(lipI)).extrude(lipH)).translate([0, 0, lidT - 0.01]))));
    parts.push({ name: 'Deksel', mesh: meshOf(lid), color: 1, man: lid, isLid: true, assemble: { dx: 0, dz: H + lidT } }); lidInfo = { lidT, lipH, clr };
    lidMan = lid; lipIk = lipI; outMk = outM;
  }
  let split = null, splitFail = null; const whole = parts[0].mesh;
  if (doSplit) {
    const sp = splitBak(W, T, { p, out, inn, body, H, U: bed.map((v) => v - MARGIN), lid: p.lid ? { man: lidMan, lidT, lipH, lipI: lipIk, outM: outMk } : null,
      avoid: divPos.length ? { axis: along, pos: divPos, w: p.wall / 2 + 14 } : null, dividerCS: divCS, meshOf });
    if (sp.fail) splitFail = sp.fail; else { split = sp; parts = sp.parts; }
  }
  const coast = T(out.offset(p.coaster ?? 12, 'Round', 2, 96));
  const svg = toSVG({ cut: polysOf(coast), score: polysOf(out), title: `Onderlegger voor ${OBJN(p).toLowerCase()}` });
  return finish(p, parts, svg, { split, splitFail, tooBig, whole, minWall: p.wall, floor: p.floor, lidInfo, div, dividerTop: divTop });
}

function buildPlat(W, p, T) {
  const { Manifold, CrossSection } = W;
  let out = T(outlineCS(W, p)); const b0 = out.bounds(); const out0 = out;
  let hole = null, holeR = 0;
  if (p.hole) { // ophanggat zo hoog mogelijk, met minstens 2 mm materiaal eromheen
    const r = (p.holeD || 5) / 2; let y = b0.max[1] - r - 2.2;
    for (let k = 0; k < 80; k++, y -= 0.5) { const probe = T(T(CrossSection.circle(r + 2, 32)).translate([0, y])); const rest = T(probe.subtract(out)); if (rest.area() < 0.05) break; }
    hole = T(T(CrossSection.circle(r, 48)).translate([0, y])); out = T(out.subtract(hole)); holeR = r; hole.cy = y;
  }
  let plate = T(out.extrude(p.T));
  let border = null;
  if (p.border) { // smalle opstaande rand (3D) / graveerlijn (SVG)
    const inner = T(out0.offset(-2.2, 'Round', 2, 64)); const inner2 = T(inner.offset(-1.4, 'Round', 2, 64));
    if (!inner2.isEmpty()) { let band = T(inner.subtract(inner2)); if (hole) band = T(band.subtract(T(T(CrossSection.circle(holeR + 3.2, 48)).translate([0, hole.cy]))));
      if (!band.isEmpty()) { plate = T(plate.add(T(T(band.extrude(0.8)).translate([0, 0, p.T - 0.01])))); border = band; } }
  }
  let parts = [{ name: OBJN(p), mesh: meshOf(plate), color: 0, man: plate }];
  const bed = p.bed || [270, 270, 270]; const pb = out0.bounds(); const tooBig = pb.max[0] - pb.min[0] > bed[0] || pb.max[1] - pb.min[1] > bed[1];
  let split = null, splitFail = null; const whole = parts[0].mesh;
  if (tooBig && p.split !== false) { const sp = splitPlat(W, T, { p, out, plate, U: bed.map((v) => v - MARGIN), meshOf }); if (sp.fail) splitFail = sp.fail; else { split = sp; parts = sp.parts; } }
  const score = border ? polysOf(border.isEmpty() ? border : T(T(out0.offset(-2.9, 'Round', 2, 64)))).filter((q) => q.length > 2) : [];
  const svg = toSVG({ cut: polysOf(out), score: hole ? score.filter(Boolean) : score, title: OBJN(p) });
  return finish(p, parts, svg, { split, splitFail, tooBig, whole, minWall: p.T, floor: p.T, plat: true, hole: !!hole });
}
const OBJN = (p) => ({ vaas: 'Vaas', knopvaas: 'Knopvaasje', fles: 'Fles', beker: 'Beker', mok: 'Mok', kopje: 'Kopje', kom: 'Kom', schaal: 'Schaal', schaaltje: 'Schaaltje', plantenpot: 'Plantenpot', potje: 'Potje', pennenbak: 'Pennenbak', waxine: 'Waxinelichthouder', kandelaar: 'Kandelaar', bakje: 'Bakje', dienblad: 'Dienblad', doosje: 'Doosje', onderzetter: 'Onderzetter', label: 'Label', hanger: 'Hanger', boekenlegger: 'Boekenlegger' }[p.obj] || 'Vorm');

// ---------- printcontrole ----------
function massProps(m) { // volume (mm³) en zwaartepunt
  let V = 0, cx = 0, cy = 0, cz = 0; const P = m.pos;
  for (let t = 0; t < m.idx.length; t += 3) { const a = m.idx[t] * 3, b = m.idx[t + 1] * 3, c = m.idx[t + 2] * 3;
    const v = (P[a] * (P[b + 1] * P[c + 2] - P[b + 2] * P[c + 1]) - P[a + 1] * (P[b] * P[c + 2] - P[b + 2] * P[c]) + P[a + 2] * (P[b] * P[c + 1] - P[b + 1] * P[c])) / 6;
    V += v; cx += v * (P[a] + P[b] + P[c]) / 4; cy += v * (P[a + 1] + P[b + 1] + P[c + 1]) / 4; cz += v * (P[a + 2] + P[b + 2] + P[c + 2]) / 4; }
  return { V, c: [cx / V, cy / V, cz / V] };
}
function hull2D(pts) {
  pts = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]); const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], up = []; for (const q of pts) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
  for (let i = pts.length - 1; i >= 0; i--) { const q = pts[i]; while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
  return lo.slice(0, -1).concat(up.slice(0, -1));
}
// hoek (graden) waarover je het ding kunt kantelen voor het omvalt; <0 = valt al om
function tipAngle(m, com) {
  const P = m.pos; const lo = bboxOf(m).lo[2]; const pts = [];
  for (let i = 0; i < P.length; i += 3) if (P[i + 2] < lo + 0.05) pts.push([P[i], P[i + 1]]);
  if (pts.length < 3) return { deg: -1, base: 0 };
  const h = hull2D(pts); let d = 1e9, inside = true;
  for (let i = 0; i < h.length; i++) { const A = h[i], B = h[(i + 1) % h.length]; const ex = B[0] - A[0], ey = B[1] - A[1]; const L = Math.hypot(ex, ey) || 1; const s = (ex * (com[1] - A[1]) - ey * (com[0] - A[0])) / L; if (s < 0) inside = false; d = Math.min(d, Math.abs(s)); }
  let bw = 0; for (const q of h) for (const r of h) bw = Math.max(bw, Math.hypot(q[0] - r[0], q[1] - r[1]));
  const ht = com[2] - lo; return { deg: inside ? Math.atan2(d, ht) * 180 / Math.PI : -Math.atan2(d, ht) * 180 / Math.PI, base: bw, dist: d };
}
function overhang(m, maxDeg = 45) { // naar beneden gerichte vlakken steiler dan maxDeg van verticaal, niet op het bed
  const P = m.pos; const lo = bboxOf(m).lo[2]; let area = 0, flat = 0, zmin = 1e9, zmax = -1e9; const lim = -Math.sin(maxDeg * Math.PI / 180);
  for (let t = 0; t < m.idx.length; t += 3) { const a = m.idx[t] * 3, b = m.idx[t + 1] * 3, c = m.idx[t + 2] * 3;
    const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const L = Math.hypot(nx, ny, nz); if (!L) continue;
    const zc = (P[a + 2] + P[b + 2] + P[c + 2]) / 3; if (zc < lo + 0.2) continue;
    if (nz / L < lim) { area += L / 2; zmin = Math.min(zmin, zc); zmax = Math.max(zmax, zc); if (nz / L < -0.985) flat += L / 2; } }
  return { area, flat, zmin, zmax };
}
const PIN_D = 4;
const nl = (x, d = 1) => Number(x).toLocaleString('nl-NL', { minimumFractionDigits: 0, maximumFractionDigits: d });

function finish(p, parts, svg, x) {
  const bed = p.bed || [270, 270, 270];
  const checks = []; const add = (lvl, txt) => checks.push({ lvl, txt }); // lvl: ok | warn | err | tip
  // op het bed zetten (in print-stand), naast elkaar
  let layoutW, layoutL, nPlates = 1; const U = bed.map((v) => v - MARGIN); const sp = x.split;
  if (sp) { // gesplitst: elk deel (eventueel gedraaid) op een plaat
    for (const q of parts) { const b = bboxOf(q.mesh); q.size = b.size; q.printSrc = q.mesh; q.closed = checkMesh(q.mesh); }
    nPlates = layoutPlates(parts, bed, U); for (const q of parts) delete q.printSrc; layoutW = bed[0]; layoutL = bed[1];
  } else {
    let cursor = 0; const gap = 8;
    for (const q of parts) { const b = bboxOf(q.mesh); q.size = b.size; const dz = -b.lo[2]; q.printMesh = moveMesh(q.mesh, -b.lo[0] + cursor, -b.lo[1], dz); cursor += b.size[0] + gap; q.closed = checkMesh(q.mesh); }
    layoutW = cursor - gap; layoutL = Math.max(...parts.map((q) => q.size[1]));
  }
  // 1. dicht
  const allClosed = parts.every((q) => q.closed.ok);
  if (allClosed) add('ok', `Dicht en waterdicht: ${sp ? `alle ${parts.length} delen zijn elk` : parts.length > 1 ? 'elk onderdeel (' + parts.map((q) => q.name.toLowerCase()).join(' en ') + ') is' : 'het is'} één gesloten geheel.`);
  else add('err', 'Niet dicht: ' + parts.filter((q) => !q.closed.ok).map((q) => q.name + ' (' + q.closed.why + ')').join(', ') + '. Verander een schuifje een beetje.');
  // 2. wand
  if (x.plat) { if (p.T < 1.2) add('warn', `Dun: ${nl(p.T)} mm dik. Onder 1,2 mm buigt hij makkelijk door.`); else add('ok', `Dikte ${nl(p.T)} mm.`); }
  else {
    const w = x.minWall;
    if (w < 0.8) add('err', `Wand te dun: op zijn dunst ${nl(w, 2)} mm${x.minWallZ ? ' (op ' + nl(x.minWallZ, 0) + ' mm hoogte)' : ''}. Minimaal 0,8 mm (twee lijnen van een 0,4-spuitmond). Maak de wand dikker of de groeven/punten minder diep.`);
    else if (w < 1.2) add('warn', `Dunne wand: op zijn dunst ${nl(w, 2)} mm. Het lukt, maar is breekbaar; 1,2 mm of meer is steviger.`);
    else add('ok', `Wand op zijn dunst ${nl(w, 1)} mm (minimaal 0,8 mm).`);
    if (x.floor < 0.8) add('err', `Bodem te dun (${nl(x.floor)} mm).`);
    if (x.openR !== undefined && !x.pocket && x.openR < 4) add('warn', `De opening bovenin is heel nauw (Ø ${nl(x.openR * 2)} mm): maak de hals minder smal.`);
  }
  // 3. overhang (in print-stand)
  if (sp) { let a = 0, z0 = 1e9, z1 = -1e9; for (const q of parts) { const o = overhang(q.printMesh); if (o.area >= 25) { a += o.area; z0 = Math.min(z0, o.zmin); z1 = Math.max(z1, o.zmax); } }
    let fl = 0; for (const q of parts) { const o = overhang(q.printMesh); if (o.area >= 25) fl += o.flat; }
    if (a > 0 && fl > a * 0.85 && p.fam === 'plat') add('ok', `Alleen kleine bruggen aan de onderkant (lijmgoot en cijfers, samen ${nl(a / 100, 1)} cm²): die lukken zonder support.`);
    else if (a > 0) add('warn', `Overhang: samen ${nl(a / 100, 1)} cm² hangt schuiner dan 45° (tussen ${nl(z0, 0)} en ${nl(z1, 0)} mm hoogte)${sp.joint === 'pennen' ? ', vooral de liggende paspennen. Die lukken zonder support' : '. Zet support aan of maak de vorm minder schuin'}.`); }
  for (const q of sp ? [] : parts) {
    const o = overhang(q.printMesh); if (o.area < 25) continue;
    const where = q.isLid ? 'aan het deksel' : (q.name.toLowerCase().includes(' ') ? '' : 'aan de ' + q.name.toLowerCase());
    if (o.flat > 25 && o.flat > o.area * 0.5) add('warn', `Plat plafond ${where} (${nl(o.flat / 100, 1)} cm², op ${nl(o.zmin, 0)} mm hoogte): dat is een brug${p.footring ? ' (de holle voetring)' : ''}. Kleine bruggen lukken met PLA meestal zonder support.`);
    else add('warn', `Overhang ${where}: ${nl(o.area / 100, 1)} cm² hangt schuiner dan 45° (tussen ${nl(o.zmin, 0)} en ${nl(o.zmax, 0)} mm hoogte)${x.handleInfo ? '. Het oor is een boog: dat lukt meestal zonder support, anders "support op het bed" aanzetten' : '. Zet support aan of maak de vorm minder schuin (minder bol, smaller of een kleinere hoek)'}.`);
  }
  if (!checks.some((c) => c.txt.startsWith('Overhang') || c.txt.startsWith('Plat'))) add('ok', 'Geen overhang boven 45°: print zonder support.');
  // 4. stabiliteit (het ding zelf, zoals het op tafel staat)
  const main = sp ? { mesh: x.whole, size: bboxOf(x.whole).size } : parts[0]; const mp = massProps(main.mesh); const tip = tipAngle(main.mesh, mp.c);
  if (!x.plat) {
    if (tip.deg < 0) add('err', `Valt om: het zwaartepunt ligt buiten de voet. Minder scheef, of een bredere voet.`);
    else if (tip.deg < 12) add('err', `Erg wiebelig: hij kantelt al om bij ${nl(tip.deg, 0)}°. Maak de voet breder of het ding lager.`);
    else if (tip.deg < 22) add('warn', `Kan omvallen bij een stootje (kantelt bij ${nl(tip.deg, 0)}°)${['vaas', 'knopvaas', 'fles'].includes(p.obj) ? '. Met water erin staat hij vaak steviger; een bredere voet helpt' : ''}.`);
    else add('ok', `Staat stevig: kantelt pas bij ${nl(tip.deg, 0)}°.`);
    const H = main.size[2]; if (tip.base > 0 && H / tip.base > 3.2) add('warn', `Hoog en smal (${nl(H, 0)} mm hoog op een voet van ${nl(tip.base, 0)} mm): gebruik een brim in de slicer, zodat hij tijdens het printen niet loskomt.`);
  }
  // 5. printbed
  const big = sp ? [] : parts.filter((q) => q.size[0] > bed[0] || q.size[1] > bed[1] || q.size[2] > bed[2]);
  if (sp) {
    const off = parts.filter((q) => { const b = bboxOf(q.printMesh); return b.lo[0] < -0.01 || b.lo[1] < -0.01 || b.hi[0] > bed[0] + 0.01 || b.hi[1] > bed[1] + 0.01 || b.hi[2] > bed[2] - MARGIN + 0.01; });
    const nb = parts.filter((q) => !q.isLid).length, nd = parts.length - nb, rot = parts.filter((q) => q.rotated).length;
    const sz = parts.map((q) => q.size); const mx = sz.reduce((a, b) => (b[0] * b[1] > a[0] * a[1] ? b : a));
    if (parts.length === 1) add('ok', `Te groot voor het bed als hij recht ligt, maar schuin (${nl(parts[0].rotated, 0)}° gedraaid) past hij wel. Niet splitsen nodig.`);
    else add('ok', `Te groot voor de U1, dus gesplitst in ${parts.length} delen${nd ? ` (${nb} voor de ${p.fam === 'vat' ? 'vorm' : 'bak'}, ${nd} voor het deksel)` : ''} op ${nPlates} plat${nPlates > 1 ? 'en' : 'e'}. Grootste deel: ${mx.map((v) => nl(v, 0)).join(' × ')} mm${rot ? `; ${rot} deel${rot > 1 ? 'en liggen' : ' ligt'} schuin om te passen` : ''}.`);
    if (off.length) add('err', `Deel ${off.map((q) => q.label).join(', ')} past niet binnen het bed met ${MARGIN} mm marge.`);
    else add('ok', `Elk deel past op het bed (${bed.join(' × ')} mm, met ${MARGIN} mm marge rondom).`);
    if (parts.length > 1) {
      if (sp.joint === 'puzzel') add('tip', `Verbinding: zwaluwstaart-puzzelnaden (${sp.tabs} stuks)${p.fam === 'bak' ? ' in de bodem en in een verdikte wandstrook bij elke naad' : ''}. Schuif de delen van bovenaf in elkaar; trekken gaat dan niet meer. Speling ${nl(sp.clr, 2)} mm per kant.`);
      if (sp.joint === 'pennen') add('tip', `Verbinding: rechte naad met ${sp.pins} paspennen (Ø ${PIN_D} mm, vast aan één deel) in de verdikte wand en een lage rib over de bodem. In elkaar zetten: eerst de delen per rij, daarna de rijen tegen elkaar. Speling ${nl(sp.clr, 2)} mm.`);
      if (sp.joint === 'kraag') add('tip', `Verbinding: elke ring heeft bovenin een insteekkraag van 10 mm die in de ring erboven schuift (speling ${nl(sp.clr, 2)} mm). Ring 1 is de onderste.`);
      add('tip', `Lijmen (PLA en PETG): secondelijm (CA, liefst gel) met activatorspray is snel; 2K-epoxy is sterker en vult kiertjes; voor PLA kan ook speciale 3D-printlijm. Eerst droog passen, dan lijmen en vastzetten met tape of klemmen.${sp.glue && sp.joint !== 'kraag' ? ' In de lijmgoot (0,4 mm extra) aan de binnenkant kun je dunne secondelijm laten inlopen.' : ''}`);
      if (sp.kind !== 'vat') add('tip', `Elk deel heeft zijn nummer ${sp.kind === 'plat' ? 'gespiegeld aan de onderkant' : 'aan de binnenkant'}${parts.some((q) => q.isLid) ? '; de deksel-delen heten d1, d2 enzovoort' : ''}. Het bouwplan laat zien welk deel waar hoort.`);
    }
  } else if (x.tooBig && x.splitFail) add('err', `Te groot voor het bed (${bed.join(' × ')} mm) en niet te splitsen: ${x.splitFail}`);
  else if (x.tooBig && p.split === false) add('err', `Past niet op het printbed (${bed.join(' × ')} mm): ${parts.map((q) => q.name.toLowerCase() + ' is ' + q.size.map((v) => nl(v, 0)).join(' × ') + ' mm').join(', ')}. Zet "splitsen in delen" aan bij stap 2.`);
  else if (big.length) add('err', `Past niet op het printbed (${bed.join(' × ')} mm): ${big.map((q) => q.name.toLowerCase() + ' is ' + q.size.map((v) => nl(v, 0)).join(' × ') + ' mm').join(', ')}.`);
  else if (sp) { /* hierboven */ }
  else if (parts.length > 1 && (layoutW > bed[0] || layoutL > bed[1])) add('warn', `Elk onderdeel past op het bed, maar niet tegelijk: print ze los (samen ${nl(layoutW, 0)} × ${nl(layoutL, 0)} mm).`);
  else add('ok', `Past op het printbed van de Snapmaker U1 (${bed.join(' × ')} mm)${parts.length > 1 ? ', alle onderdelen tegelijk' : ''}.`);
  // 6. tips per object
  if (x.pocket) add('tip', `Gat voor een ${x.pocket.naam}. Let op: PLA wordt zacht bij ongeveer 60 °C. Gebruik alleen LED-lichtjes, geen echte vlam.`);
  if (p.obj === 'plantenpot' && !p.drain) add('tip', 'Geen afvoer: typ "met afvoer" of zet hem aan, anders blijft water staan.');
  if (x.drains) add('tip', `${x.drains} afvoergat${x.drains > 1 ? 'en' : ''} van Ø ${nl(p.drainD || 6)} mm.`);
  if (['mok', 'beker', 'kopje', 'kom', 'schaal', 'schaaltje'].includes(p.obj)) add('tip', 'Voor eten of drinken: gewone PLA-prints zijn niet voedselveilig (bacteriën in de lagen). Prima voor snoep in een zakje, pennen, sieraden of decoratie.');
  if (['vaas', 'knopvaas', 'fles'].includes(p.obj)) add('tip', 'Voor water: print met 3 of meer wanden. Een lekje dicht je met een laagje heldere lak.');
  if (x.lidInfo && !(sp && parts.length > 1)) add('tip', `Deksel: print hem met de bovenkant op het bed (zoals in de 3MF). Speling ${nl(x.lidInfo.clr, 2)} mm; zit hij te strak, schuur de rand even of maak de wand iets dikker.`);
  if (p.fam === 'plat') add('tip', 'Snijden met de xTool: open de SVG in xTool Creative Space. Rood = snijden, blauw gestippeld = graveren of scoren. De maat is echt (mm).');
  const vol = parts.reduce((s, q) => s + massProps(q.mesh).V, 0);
  if (sp) { sp.plates = nPlates; sp.svg = planSVG({ ...sp, parts }, 'Bouwplan ' + OBJN(p).toLowerCase()); }
  const splitSum = sp ? { n: parts.length, plates: nPlates, grid: sp.grid, joint: sp.joint, clr: sp.clr, glue: sp.glue, tabs: sp.tabs, pins: sp.pins, svg: sp.svg, kind: sp.kind } : null;
  const info = { plates: nPlates,
    parts: parts.map((q) => ({ name: q.name, label: q.label, size: q.size, closed: q.closed.ok, plate: q.plate, rotated: q.rotated, isLid: !!q.isLid })), volume: vol, grams: vol / 1000 * 1.24, tip, checks, ok: allClosed && !checks.some((c) => c.lvl === 'err'), layout: [layoutW, layoutL], ...x };
  delete info.coasterD; delete info.whole; info.split = splitSum; info.splitFail = x.splitFail || null; info.tooBig = !!x.tooBig;
  for (const q of parts) delete q.man;
  return { parts, svg, info };
}

// ---------- export ----------
export function toSTL(meshes, name = 'zeg-het-print-het') {
  meshes = meshes.filter(Boolean);
  const n = meshes.reduce((s, m) => s + m.idx.length / 3, 0);
  const buf = new ArrayBuffer(84 + n * 50); const dv = new DataView(buf);
  const head = `binary STL ${name} - zeg het print het`.normalize('NFD').replace(/[^\x20-\x7e]/g, '').slice(0, 80);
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
// 3MF: elk onderdeel (vorm, deksel) een eigen object, naast elkaar op het bed; kleur per onderdeel
// Gesplitste delen (q.plate gezet): elke plaat krijgt zijn eigen plek, zoals Snapmaker Orca/Bambu-achtige slicers platen naast elkaar leggen
// (plaat k: kolom k % n, rij k / n, afstand 1,2 × bed). opts.plate = k: alleen die plaat, gewoon op het bed.
export function to3MF(parts, name = 'Zeg het, print het', colors = ['#E8E2D6', '#C0392B'], bed = [270, 270, 270], opts = {}) {
  const objs = [], items = [], cfg = [], plates = []; let id = 2;
  const multi = parts.some((q) => q.plate !== undefined);
  if (opts.plate !== undefined) parts = parts.filter((q) => q.plate === opts.plate);
  const W = Math.max(...parts.map((q) => bboxOf(q.printMesh).hi[0])), L = Math.max(...parts.map((q) => bboxOf(q.printMesh).hi[1]));
  const nP = multi ? Math.max(...parts.map((q) => q.plate)) + 1 : 1, cols = Math.ceil(Math.sqrt(nP));
  for (const q of parts) { const oid = id++; const ex = q.color + 1; let ox = Math.max(0, (bed[0] - W) / 2), oy = Math.max(0, (bed[1] - L) / 2);
    if (multi) { ox = 0; oy = 0; if (opts.plate === undefined) { ox = (q.plate % cols) * bed[0] * 1.2; oy = -Math.floor(q.plate / cols) * bed[1] * 1.2; } (plates[q.plate] = plates[q.plate] || []).push(oid); }
    objs.push(`<object id="${oid}" name="${esc(q.name)}" type="model" pid="1" pindex="${q.color}">${meshXML(q.printMesh)}</object>`);
    items.push(`<item objectid="${oid}" transform="1 0 0 0 1 0 0 0 1 ${ox.toFixed(3)} ${oy.toFixed(3)} 0" printable="1"/>`); cfg.push({ oid, nm: q.name, ex }); }
  const model = `<?xml version="1.0" encoding="UTF-8"?>
<model unit="millimeter" xml:lang="nl-NL" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02">
<metadata name="Title">${esc(name)}</metadata>
<metadata name="Application">Tech demo 21 - Zeg het, print het</metadata>
<resources>
<basematerials id="1">${colors.map((c, i) => `<base name="T${i + 1}" displaycolor="${c}FF"/>`).join('')}</basematerials>
${objs.join('\n')}
</resources>
<build>${items.join('')}</build>
</model>`;
  const ms = ['<?xml version="1.0" encoding="UTF-8"?>\n<config>'];
  for (const c of cfg) ms.push(` <object id="${c.oid}">\n  <metadata key="name" value="${esc(c.nm)}"/>\n  <metadata key="extruder" value="${c.ex}"/>\n  <part id="${c.oid}" subtype="normal_part">\n   <metadata key="name" value="${esc(c.nm)}"/>\n   <metadata key="extruder" value="${c.ex}"/>\n  </part>\n </object>`);
  if (multi && opts.plate === undefined) plates.forEach((ids, k) => { if (!ids) return; ms.push(` <plate>\n  <metadata key="plater_id" value="${k + 1}"/>\n  <metadata key="plater_name" value="Plaat ${k + 1}"/>\n  <metadata key="locked" value="false"/>`);
    for (const oid of ids) ms.push(`  <model_instance>\n   <metadata key="object_id" value="${oid}"/>\n   <metadata key="instance_id" value="0"/>\n  </model_instance>`); ms.push(' </plate>'); });
  ms.push('</config>\n');
  const ct = `<?xml version="1.0" encoding="UTF-8"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/><Default Extension="config" ContentType="text/xml"/></Types>`;
  const rels = `<?xml version="1.0" encoding="UTF-8"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>`;
  return zipStore([['[Content_Types].xml', ct], ['_rels/.rels', rels], ['3D/3dmodel.model', model], ['Metadata/model_settings.config', ms.join('\n')]]);
}
// SVG op ware grootte (mm): rood = snijden, blauw gestippeld = graveren/scoren
export function toSVG({ cut, score = [], title = '' }) {
  const all = [...cut, ...score].flat(); if (!all.length) return '';
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [x, y] of all) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  const m = 2, w = x1 - x0 + 2 * m, h = y1 - y0 + 2 * m; const f = (v) => (Math.round(v * 1000) / 1000).toString();
  const path = (polys) => polys.map((q) => 'M' + q.map(([x, y]) => f(x - x0 + m) + ' ' + f(y1 - y + m)).join(' L') + ' Z').join(' ');
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${f(w)}mm" height="${f(h)}mm" viewBox="0 0 ${f(w)} ${f(h)}">
<title>${esc(title)} (${f(x1 - x0)} × ${f(y1 - y0)} mm)</title>
<g id="snijden" fill="none" stroke="#ff0000" stroke-width="0.1"><path d="${path(cut)}"/></g>
${score.length ? `<g id="graveren" fill="none" stroke="#0000ff" stroke-width="0.1" stroke-dasharray="1 1"><path d="${path(score)}"/></g>` : ''}
</svg>
`;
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

// ZIP: één 3MF per plaat, een STL per deel, het bouwplan en een korte uitleg
export function toPlatesZip(parts, name, colors, bed, plan, readme) {
  const n = Math.max(...parts.map((q) => q.plate)) + 1; const e = [];
  for (let k = 0; k < n; k++) e.push([`${name}_plaat-${k + 1}.3mf`, to3MF(parts, `${name} plaat ${k + 1}`, colors, bed, { plate: k })]);
  for (const q of parts) e.push([`stl/${name}_${q.isLid ? 'deksel-' : 'deel-'}${q.label}.stl`, toSTL([q.printMesh], name + ' ' + q.name)]);
  if (plan) e.push([`${name}_bouwplan.svg`, plan]);
  if (readme) e.push(['LEESMIJ.txt', readme]);
  return zipStore(e);
}
