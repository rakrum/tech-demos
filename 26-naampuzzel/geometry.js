// Naampuzzel-maker: rekenwerk (geen DOM, draait in de browser en in Node).
// Idee en indeling (plank met vakjes + losse letters met speling) naar okkays/name-puzzle (MIT, zie NOTICE-name-puzzle.txt).
// De code zelf is nieuw geschreven voor deze demo: letters -> contouren (opentype.js), vakjes en plank met Manifold (CrossSection),
// controle op dichte meshes, STL, 3MF en SVG.

export const DEFAULTS = {
  name: 'NOVA',
  upper: true,          // alles in hoofdletters
  capH: 40,             // hoogte van een hoofdletter (mm)
  maxW: 240,            // maximale breedte van de plank (mm); letters worden zo nodig kleiner
  depth: 6,             // dikte van de letters = diepte van de vakjes (mm)
  floor: 2,             // dikte van de bodem van de plank (mm)
  margin: 5,            // rand rond de vakjes (mm)
  wall: 2,              // wand tussen twee vakjes (mm)
  clr: 0.3,             // speling rond elke letter (mm)
  corner: 4,            // afronding van de hoeken van de plank (mm)
  finger: true,         // vingergat onder elke letter
  fingerD: 10,          // grootste doorsnede van het vingergat (mm)
  island: true,         // binnenvlakken (A, B, O...) blijven als eilandje in het vakje staan
  labels: true,         // labels in de SVG
};
export const LIMITS = { maxChars: 12, bed: 270, minCap: 12 };

const esc = (s) => String(s).replace(/[<>&"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]));
const f3 = (v) => String(Math.round(v * 1000) / 1000);

// ---------- lettertype -> contouren ----------
export function glyphContours(font, ch, size) {
  const g = font.charToGlyph(ch);
  if (!g || g.index === 0) return null;
  const path = g.getPath(0, 0, size);
  const out = []; let cur = null; let x0 = 0, y0 = 0;
  const push = (x, y) => cur.push([x, -y]);
  for (const c of path.commands) {
    if (c.type === 'M') { if (cur && cur.length > 2) out.push(cur); cur = []; push(c.x, c.y); x0 = c.x; y0 = c.y; }
    else if (c.type === 'L') { push(c.x, c.y); x0 = c.x; y0 = c.y; }
    else if (c.type === 'Q') { const n = 14; for (let i = 1; i <= n; i++) { const t = i / n, u = 1 - t; push(u * u * x0 + 2 * u * t * c.x1 + t * t * c.x, u * u * y0 + 2 * u * t * c.y1 + t * t * c.y); } x0 = c.x; y0 = c.y; }
    else if (c.type === 'C') { const n = 16; for (let i = 1; i <= n; i++) { const t = i / n, u = 1 - t; push(u * u * u * x0 + 3 * u * u * t * c.x1 + 3 * u * t * t * c.x2 + t * t * t * c.x, u * u * u * y0 + 3 * u * u * t * c.y1 + 3 * u * t * t * c.y2 + t * t * t * c.y); } x0 = c.x; y0 = c.y; }
    else if (c.type === 'Z') { if (cur && cur.length > 2) out.push(cur); cur = null; }
  }
  if (cur && cur.length > 2) out.push(cur);
  return out.map((p) => p.filter((v, i) => { const w = p[(i + 1) % p.length]; return Math.hypot(v[0] - w[0], v[1] - w[1]) > 1e-6; })).filter((p) => p.length > 2);
}
const signedArea = (p) => { let a = 0; for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]; a += p[i][0] * q[1] - q[0] * p[i][1]; } return a / 2; };

// De naam netjes maken: hoofdletters (zonder ß -> SS-gedoe), geen rare tekens, maximaal 12 tekens.
export function cleanName(raw, upper) {
  let s = String(raw || '').normalize('NFC').replace(/\s+/g, ' ').trim();
  const chars = [...s].slice(0, LIMITS.maxChars);
  return chars.map((c) => { if (!upper) return c; const u = c.toUpperCase(); return [...u].length === 1 ? u : c; });
}

// ---------- hulpjes voor vormen ----------
function extents(polys, ys) {   // per hoogte (y) links- en rechtsuiterst van een vorm
  const mn = new Float64Array(ys.length).fill(Infinity), mx = new Float64Array(ys.length).fill(-Infinity);
  for (const p of polys) for (let i = 0; i < p.length; i++) {
    const a = p[i], b = p[(i + 1) % p.length];
    const ylo = Math.min(a[1], b[1]), yhi = Math.max(a[1], b[1]);
    if (yhi - ylo < 1e-12) continue;
    // alle samplehoogtes binnen dit lijnstuk
    const k0 = Math.max(0, Math.ceil((ylo - ys[0]) / (ys[1] - ys[0]) - 1e-9)), k1 = Math.min(ys.length - 1, Math.floor((yhi - ys[0]) / (ys[1] - ys[0]) + 1e-9));
    for (let k = k0; k <= k1; k++) {
      const y = ys[k]; const t = (y - a[1]) / (b[1] - a[1]); const x = a[0] + t * (b[0] - a[0]);
      if (x < mn[k]) mn[k] = x; if (x > mx[k]) mx[k] = x;
    }
  }
  return { mn, mx };
}
function distToPoly(polys, x, y) {   // (min. afstand tot een rand, binnen?)
  let d2 = Infinity, inside = false;
  for (const p of polys) for (let i = 0; i < p.length; i++) {
    const a = p[i], b = p[(i + 1) % p.length];
    if ((a[1] > y) !== (b[1] > y) && x < a[0] + (y - a[1]) / (b[1] - a[1]) * (b[0] - a[0])) inside = !inside;
    const dx = b[0] - a[0], dy = b[1] - a[1]; const l2 = dx * dx + dy * dy;
    let t = l2 ? ((x - a[0]) * dx + (y - a[1]) * dy) / l2 : 0; t = Math.max(0, Math.min(1, t));
    const ex = a[0] + t * dx - x, ey = a[1] + t * dy - y; const e2 = ex * ex + ey * ey; if (e2 < d2) d2 = e2;
  }
  return { d: Math.sqrt(d2), inside };
}
// Punt het dichtst bij het "hart" van de letter: zo ver mogelijk van alle randen (voor het vingergat).
export function innerPoint(polys) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const p of polys) for (const [x, y] of p) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  let best = { d: -1, x: (x0 + x1) / 2, y: (y0 + y1) / 2 };
  let step = Math.max(0.15, Math.min(x1 - x0, y1 - y0) / 24);
  const scan = (ax, ay, bx, by, s) => {
    for (let x = ax; x <= bx + 1e-9; x += s) for (let y = ay; y <= by + 1e-9; y += s) {
      const r = distToPoly(polys, x, y); if (r.inside && r.d > best.d) best = { d: r.d, x, y };
    }
  };
  scan(x0, y0, x1, y1, step);
  for (let k = 0; k < 4; k++) { const c = best; scan(c.x - step, c.y - step, c.x + step, c.y + step, step / 4); step /= 4; }
  return best;
}

const T_ = (trash) => (x) => { if (x) trash.push(x); return x; };
const SEGS = 48;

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
export function moved(m, dx, dy, dz) {
  const pos = new Float32Array(m.pos.length); for (let i = 0; i < pos.length; i += 3) { pos[i] = m.pos[i] + dx; pos[i + 1] = m.pos[i + 1] + dy; pos[i + 2] = m.pos[i + 2] + dz; }
  return { pos, idx: m.idx };
}
// Controle zoals een slicer kijkt: elke rand precies twee keer (heen en terug).
export function checkMesh(m) {
  if (!m || !m.idx.length) return { ok: false, why: 'leeg' };
  const P = new Map(); const id = new Uint32Array(m.pos.length / 3);
  for (let i = 0; i < id.length; i++) { const k = m.pos[i * 3] + ',' + m.pos[i * 3 + 1] + ',' + m.pos[i * 3 + 2]; let v = P.get(k); if (v === undefined) P.set(k, v = P.size); id[i] = v; }
  const E = new Map();
  for (let t = 0; t < m.idx.length; t += 3) for (let j = 0; j < 3; j++) { const a = id[m.idx[t + j]], b = id[m.idx[t + (j + 1) % 3]]; if (a === b) return { ok: false, why: 'gedegenereerde driehoek' }; const k = a * 4294967296 + b; E.set(k, (E.get(k) || 0) + 1); }
  for (const [k, c] of E) { const a = Math.floor(k / 4294967296), b = k % 4294967296; if (c !== 1 || E.get(b * 4294967296 + a) !== 1) return { ok: false, why: 'open of dubbele rand' }; }
  let vol = 0; const Q = m.pos;
  for (let t = 0; t < m.idx.length; t += 3) { const a = m.idx[t] * 3, b = m.idx[t + 1] * 3, c = m.idx[t + 2] * 3; vol += (Q[a] * (Q[b + 1] * Q[c + 2] - Q[b + 2] * Q[c + 1]) - Q[a + 1] * (Q[b] * Q[c + 2] - Q[b + 2] * Q[c]) + Q[a + 2] * (Q[b] * Q[c + 1] - Q[b + 1] * Q[c])) / 6; }
  if (!(vol > 0)) return { ok: false, why: 'volume niet positief' };
  return { ok: true, tris: m.idx.length / 3, volume: vol };
}

// ---------- de puzzel ----------
// W = Manifold-module (na setup()), font = opentype.js-font.
export function buildPuzzle(W, font, opts = {}) {
  const o = { ...DEFAULTS, ...opts };
  for (const k of ['capH', 'maxW', 'depth', 'floor', 'margin', 'wall', 'clr', 'corner', 'fingerD']) o[k] = Number(o[k]);
  const { CrossSection, Manifold } = W;
  const trash = []; const T = T_(trash);
  const warn = [];
  try {
    if (!(o.capH >= 5 && o.depth >= 1 && o.floor >= 0.4 && o.margin >= 1 && o.wall >= 0.8 && o.clr >= 0 && o.clr <= 2)) throw new Error('Controleer de maten: sommige waarden zijn te klein of ongeldig.');
    const chars = cleanName(o.name, o.upper);
    if (!chars.some((c) => c.trim())) throw new Error('Typ eerst een naam.');
    const upm = font.unitsPerEm; const capUnits = font.charToGlyph('H').getBoundingBox().y2 || upm * 0.7;
    const spaceAdv = font.charToGlyph(' ').advanceWidth || upm * 0.3;

    // 1) layout op een gegeven letterhoogte; levert vakjes en letters naast elkaar met minstens `wall` ertussen
    const layout = (capH) => {
      const size = capH * upm / capUnits; const mm = size / upm;
      const items = []; let pendingSpace = 0; const missing = new Set();
      for (const ch of chars) {
        if (!ch.trim()) { pendingSpace += spaceAdv * mm; continue; }
        const cont = glyphContours(font, ch, size);
        if (!cont || !cont.length) { missing.add(ch); continue; }
        const ls = T(new CrossSection(cont, 'NonZero'));
        if (ls.isEmpty() || ls.area() < 0.5) { missing.add(ch); continue; }
        let base = ls;
        if (!o.island) {   // geen eilandje: het vakje heeft de vorm van de buitenrand (letter heeft zelf wel een gat)
          const outers = ls.toPolygons().filter((p) => signedArea(p) > 0);
          base = T(new CrossSection(outers, 'Positive'));
        }
        const pocket = o.clr > 0 ? T(base.offset(o.clr, 'Round', 2, SEGS)) : base;
        items.push({ ch, ls, pocket, polys: pocket.toPolygons(), sx: 0, gapBefore: pendingSpace });
        pendingSpace = 0;
      }
      if (!items.length) throw new Error('Geen enkel teken uit de naam zit in dit lettertype.');
      // samplehoogtes
      let gy0 = 1e9, gy1 = -1e9; for (const it of items) for (const p of it.polys) for (const [, y] of p) { gy0 = Math.min(gy0, y); gy1 = Math.max(gy1, y); }
      const step = 0.2; const ys = []; for (let y = gy0 - 0.2; y <= gy1 + 0.2; y += step) ys.push(y);
      for (const it of items) { const e = extents(it.polys, ys); it.mn = e.mn; it.mx = e.mx; let a = 1e9, b = -1e9; for (let k = 0; k < ys.length; k++) { if (e.mn[k] < a) a = e.mn[k]; if (e.mx[k] > b) b = e.mx[k]; } it.x0 = a; it.x1 = b; }
      const place = (it, i) => {   // schuif i zo ver naar rechts dat alle vorige vakjes minstens `wall` ervan af blijven
        let need = -Infinity;
        for (let j = Math.max(0, i - 4); j < i; j++) { const q = items[j]; for (let k = 0; k < ys.length; k++) if (isFinite(q.mx[k]) && isFinite(it.mn[k])) need = Math.max(need, q.mx[k] + q.sx + o.wall - it.mn[k]); }
        if (i > 0) { const q = items[i - 1]; need = Math.max(need, q.x0 + q.sx + (q.x1 - q.x0) * 0.5 - it.x0 + (it.x1 - it.x0) * 0.0); if (it.gapBefore) need = Math.max(need, q.x1 + q.sx + o.wall + it.gapBefore - it.x0); }
        it.sx = isFinite(need) ? need : 0;
      };
      items.forEach((it, i) => {
        if (i === 0) { it.sx = 0; return; }
        place(it, i);
        // zekerheidscontrole met echte vormen: raken twee vakjes elkaar (of komen ze dichterbij dan `wall`), dan verder schuiven
        for (let tries = 0; tries < 80; tries++) {
          let bad = false;
          for (let j = Math.max(0, i - 3); j < i && !bad; j++) {
            const q = items[j]; if (it.x0 + it.sx - (q.x1 + q.sx) > o.wall + 1) continue;
            const a = T(q.pocket.translate([q.sx, 0])); const b = T(T(it.pocket.translate([it.sx, 0])).offset(o.wall - 0.02, 'Round', 2, 24));
            const x = T(a.intersect(b)); if (x.area() > 1e-6) bad = true;
          }
          if (!bad) break; it.sx += 0.15;
        }
      });
      return { items, missing, mm };
    };

    let capH = o.capH; let L = layout(capH); let shrunk = false;
    const widthOf = (Lx) => { let a = 1e9, b = -1e9; for (const it of Lx.items) { a = Math.min(a, it.x0 + it.sx); b = Math.max(b, it.x1 + it.sx); } return b - a + 2 * o.margin; };
    for (let k = 0; k < 6 && widthOf(L) > o.maxW + 0.01 && capH > LIMITS.minCap; k++) {
      const content = widthOf(L) - 2 * o.margin; const f = (o.maxW - 2 * o.margin) / content;
      capH = Math.max(LIMITS.minCap, capH * f * (k < 3 ? 0.99 : 0.97)); L = layout(capH); shrunk = true;
    }
    if (shrunk) warn.push(`De letters zijn verkleind naar ${f3(Math.round(capH * 10) / 10)} mm hoog, zodat de plank niet breder wordt dan ${o.maxW} mm.`);
    if (L.missing.size) warn.push(`Niet in dit lettertype en overgeslagen: ${[...L.missing].join(' ')}`);
    const items = L.items;

    // 2) alles naar de plank-ruimte schuiven: plank loopt van (0,0) tot (Wb,Hb)
    let bx0 = 1e9, bx1 = -1e9, by0 = 1e9, by1 = -1e9;
    for (const it of items) for (const p of it.polys) for (const [x, y] of p) { bx0 = Math.min(bx0, x + it.sx); bx1 = Math.max(bx1, x + it.sx); by0 = Math.min(by0, y); by1 = Math.max(by1, y); }
    const dx = o.margin - bx0, dy = o.margin - by0;
    const Wb = (bx1 - bx0) + 2 * o.margin, Hb = (by1 - by0) + 2 * o.margin;
    for (const it of items) {
      it.ls2 = T(it.ls.translate([it.sx + dx, dy])); it.pocket2 = T(it.pocket.translate([it.sx + dx, dy]));
    }
    const r = Math.max(0, Math.min(o.corner, Math.min(Wb, Hb) / 2 - 0.1));
    const boardCS = r > 0.05 ? T(T(CrossSection.square([Wb - 2 * r, Hb - 2 * r]).translate([r, r])).offset(r, 'Round', 2, SEGS)) : T(CrossSection.square([Wb, Hb]));
    const pockets = T(CrossSection.union(items.map((it) => it.pocket2)));
    const wallCS = T(boardCS.subtract(pockets));

    // 3) letters in stukken + vingergaten
    const holes = []; const pieces = [];
    items.forEach((it, i) => {
      const comps = it.ls2.decompose().map((c) => T(c));
      const hs = [];
      if (o.finger) {
        comps.forEach((c) => {
          const polys = c.toPolygons(); const ip = innerPoint(polys);
          const rmax = Math.min(o.fingerD / 2, ip.d * 0.8, ip.d - 0.5);
          if (rmax >= 1.0) hs.push({ x: ip.x, y: ip.y, r: rmax });
          else warn.push(`Onderdeel van letter ${i + 1} (${it.ch}) is te klein voor een vingergat; duw hem er met een naald uit.`);
        });
      }
      if (comps.length > 1) {   // accent of punt los van de letter: dun wandje ertussen?
        const pc = it.pocket2.decompose().map((c) => T(c));
        let thin = false;
        for (let a = 0; a < pc.length && !thin; a++) for (let b = a + 1; b < pc.length && !thin; b++) { const g = T(pc[a].offset(0.8, 'Round', 2, 24)); if (T(g.intersect(pc[b])).area() > 1e-6) thin = true; }
        if (thin && pc.length > 1) warn.push(`Letter ${i + 1} (${it.ch}): het wandje tussen de punt of het accent en de letter is dunner dan 0,8 mm (minder dan twee printlijntjes). Maak de letters groter of de speling kleiner.`);
      }
      hs.forEach((h) => holes.push(h));
      pieces.push({ ch: it.ch, index: i + 1, name: `Letter ${i + 1} ${it.ch}`, comps: comps.length, holes: hs });
    });
    const holeCS = holes.length ? T(CrossSection.union(holes.map((h) => T(T(CrossSection.circle(h.r, 40)).translate([h.x, h.y]))))) : null;
    const floorCS = holeCS ? T(boardCS.subtract(holeCS)) : boardCS;
    const boardMan = T(Manifold.union([T(Manifold.extrude(floorCS, o.floor)), T(Manifold.extrude(wallCS, o.floor + o.depth))]));
    const board = { name: 'Plank', mesh: meshOf(boardMan) };
    items.forEach((it, i) => { pieces[i].mesh = meshOf(T(Manifold.extrude(it.ls2, o.depth))); pieces[i].polys = it.ls2.toPolygons(); pieces[i].pocketPolys = it.pocket2.toPolygons(); });

    // 4) afdruk-indeling: letters in een rij onder de plank (vlak, vanaf z = 0)
    let ly0 = 1e9, ly1 = -1e9; for (const p of pieces) for (const poly of p.polys) for (const [, y] of poly) { ly0 = Math.min(ly0, y); ly1 = Math.max(ly1, y); }
    const printDy = -5 - ly1; const printH = Hb - (printDy + ly0);

    const checks = [['Plank', checkMesh(board.mesh)], ...pieces.map((p) => [p.name, checkMesh(p.mesh)])];
    for (const [n, c] of checks) if (!c.ok) warn.push(`${n}: ${c.why}`);
    if (Wb > LIMITS.bed - 5 || printH > LIMITS.bed - 5) warn.push(`Past misschien niet op het bed van de Snapmaker U1 (${LIMITS.bed} × ${LIMITS.bed} mm): de plaat is ${f3(Math.round(Wb))} × ${f3(Math.round(printH))} mm. Verklein de letters of de maximale breedte.`);
    const thin = pieces.filter((p) => p.polys.length).length; void thin;
    return {
      opts: o, capH, shrunk, warn, board, pieces, checks,
      dims: { W: Wb, H: Hb, depth: o.depth, floor: o.floor, total: o.floor + o.depth, printDy, printW: Wb, printH, printY0: printDy + ly0 },
      boardOutline: boardCS.toPolygons(),
      holes: holes,
      allOk: checks.every(([, c]) => c.ok),
    };
  } finally { for (const t of trash) { try { t.delete(); } catch (e) { /* al weg */ } } }
}

// ---------- export ----------
export function toSTL(meshes, name = 'naampuzzel') {
  meshes = meshes.filter(Boolean);
  const n = meshes.reduce((s, m) => s + m.idx.length / 3, 0);
  const buf = new ArrayBuffer(84 + n * 50); const dv = new DataView(buf);
  const head = `binary STL ${name} - naampuzzel`.normalize('NFD').replace(/[^\x20-\x7e]/g, '').slice(0, 80);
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

// Alle onderdelen zoals ze op de printplaat liggen (plank + letters in een rij eronder).
export function printParts(r) {
  const d = r.dims;
  return [{ name: 'Plank', mesh: r.board.mesh }, ...r.pieces.map((p) => ({ name: p.name, mesh: moved(p.mesh, 0, d.printDy, 0) }))];
}
export function safeFile(s) { return String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '') || 'onderdeel'; }

function meshXML(m) {
  const f = (x) => String(parseFloat(x.toPrecision(9))); const P = m.pos; const vs = [];
  for (let i = 0; i < P.length; i += 3) vs.push(`<vertex x="${f(P[i])}" y="${f(P[i + 1])}" z="${f(P[i + 2])}"/>`);
  const ts = []; for (let t = 0; t < m.idx.length; t += 3) ts.push(`<triangle v1="${m.idx[t]}" v2="${m.idx[t + 1]}" v3="${m.idx[t + 2]}"/>`);
  return `<mesh><vertices>${vs.join('')}</vertices><triangles>${ts.join('')}</triangles></mesh>`;
}
export const PALETTE = ['#E53935', '#FB8C00', '#FDD835', '#43A047', '#00ACC1', '#1E88E5', '#8E24AA', '#EC407A', '#6D4C41', '#00897B', '#7CB342', '#5E35B1'];
export const BOARD_COLOR = '#F2EBDD';

// 3MF voor Snapmaker Orca: plank = object (kop 1), elke letter = eigen object (kop 2, 3 of 4 om en om), allemaal met een naam.
// Alles staat midden op het bed van 270 × 270 mm.
export function to3MF(r, title = 'Naampuzzel', boardColor = BOARD_COLOR) {
  const d = r.dims; const parts = printParts(r);
  const cx = LIMITS.bed / 2 - d.printW / 2, cy = LIMITS.bed / 2 - (d.printY0 + (d.H - d.printY0) / 2);
  const objs = [], items = [], cfg = []; let id = 2;
  const colors = [boardColor, ...r.pieces.map((_, i) => PALETTE[i % PALETTE.length])];
  parts.forEach((p, i) => {
    const mesh = moved(p.mesh, cx, cy, 0); const ex = i === 0 ? 1 : 2 + ((i - 1) % 3);
    const pid = id++; objs.push(`<object id="${pid}" name="${esc(p.name)}" type="model" pid="1" pindex="${i}">${meshXML(mesh)}</object>`);
    const oid = id++; objs.push(`<object id="${oid}" name="${esc(p.name)}" type="model"><components><component objectid="${pid}"/></components></object>`);
    items.push(`<item objectid="${oid}" printable="1"/>`); cfg.push({ oid, pid, nm: p.name, ex });
  });
  const model = `<?xml version="1.0" encoding="UTF-8"?>
<model unit="millimeter" xml:lang="nl-NL" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02">
<metadata name="Title">${esc(title)}</metadata>
<metadata name="Application">Tech demo 26 - Naampuzzel</metadata>
<resources>
<basematerials id="1">${colors.map((c, i) => `<base name="${i === 0 ? 'Plank' : 'Letter ' + i}" displaycolor="${c}FF"/>`).join('')}</basematerials>
${objs.join('\n')}
</resources>
<build>${items.join('')}</build>
</model>`;
  const ms = ['<?xml version="1.0" encoding="UTF-8"?>\n<config>'];
  const supKeys = [['enable_support', '0'], ['support_type', 'normal(manual)'], ['support_on_build_plate_only', '1'], ['enforce_support_layers', '0']];
  for (const c of cfg) ms.push(` <object id="${c.oid}">\n  <metadata key="name" value="${esc(c.nm)}"/>\n  <metadata key="extruder" value="${c.ex}"/>\n` +
    supKeys.map(([k, v]) => `  <metadata key="${k}" value="${v}"/>\n`).join('') +
    `  <part id="${c.pid}" subtype="normal_part">\n   <metadata key="name" value="${esc(c.nm)}"/>\n   <metadata key="extruder" value="${c.ex}"/>\n  </part>\n </object>`);
  ms.push(' <plate>\n  <metadata key="plater_id" value="1"/>\n  <metadata key="plater_name" value="Naampuzzel"/>');
  for (const c of cfg) ms.push(`  <model_instance>\n   <metadata key="object_id" value="${c.oid}"/>\n   <metadata key="instance_id" value="0"/>\n  </model_instance>`);
  ms.push(' </plate>\n</config>\n');
  const ct = `<?xml version="1.0" encoding="UTF-8"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/><Default Extension="config" ContentType="text/xml"/></Types>`;
  const rels = `<?xml version="1.0" encoding="UTF-8"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>`;
  return zipStore([['[Content_Types].xml', ct], ['_rels/.rels', rels], ['3D/3dmodel.model', model], ['Metadata/model_settings.config', ms.join('\n')]]);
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

// SVG op ware grootte in mm voor de xTool C1/O1: bovenlaag (buitenrand + vakjes), onderlaag (buitenrand + vingergaten), losse letters.
// Rood = snijden (lijn 0,1 mm, geen vulling). Blauw = labels (niet snijden).
export function puzzleSVG(r, labels = true) {
  const d = r.dims; const gap = 8; const lab = labels ? 5 : 0;
  const rowH = d.H, W = d.W;
  let ly0 = 1e9, ly1 = -1e9; for (const p of r.pieces) for (const poly of p.polys) for (const [, y] of poly) { ly0 = Math.min(ly0, y); ly1 = Math.max(ly1, y); }
  const lettersH = ly1 - ly0;
  const y1 = lab, y2 = y1 + rowH + gap + lab, y3 = y2 + rowH + gap + lab;      // bovenkant van elke rij (SVG-y naar beneden)
  const Htot = y3 + lettersH + 2;
  const pathOf = (polys, ox, oy) => polys.map((p) => 'M' + p.map(([x, y]) => f3(x + ox) + ' ' + f3(oy - y)).join('L') + 'Z').join('');
  // plank-coördinaten: y omhoog, 0..H. In de SVG: y_svg = rijtop + (H - y)
  const top = (rowTop) => (y) => rowTop + (d.H - y);
  const P = (polys, ox, rowTop) => polys.map((p) => 'M' + p.map(([x, y]) => f3(x + ox) + ' ' + f3(top(rowTop)(y))).join('L') + 'Z').join('');
  void pathOf;
  const text = (x, y, s, size = 3) => `<text x="${f3(x)}" y="${f3(y)}" font-size="${size}" font-family="sans-serif" fill="#0000ff" stroke="none">${esc(s)}</text>`;
  const bounds = (polys) => { let a = 1e9, b = -1e9, c = 1e9, e = -1e9; for (const p of polys) for (const [x, y] of p) { a = Math.min(a, x); b = Math.max(b, x); c = Math.min(c, y); e = Math.max(e, y); } return { x0: a, x1: b, y0: c, y1: e }; };
  const circ = (h, rowTop) => `<circle cx="${f3(h.x)}" cy="${f3(top(rowTop)(h.y))}" r="${f3(h.r)}"/>`;
  // losse letters in een rij: bovenkant van de letters op y3
  const letterTop = (y) => y3 + (ly1 - y);
  const lp = (polys) => polys.map((p) => 'M' + p.map(([x, y]) => f3(x) + ' ' + f3(letterTop(y))).join('L') + 'Z').join('');
  const L = [];
  L.push(`<?xml version="1.0" encoding="UTF-8"?>`);
  L.push(`<svg xmlns="http://www.w3.org/2000/svg" width="${f3(W)}mm" height="${f3(Htot)}mm" viewBox="0 0 ${f3(W)} ${f3(Htot)}">`);
  L.push(`<title>Naampuzzel ${esc(r.pieces.map((p) => p.ch).join(''))} (ware grootte in mm, ${f3(W)} x ${f3(Htot)} mm)</title>`);
  L.push(`<g id="snijlijnen-bovenlaag" fill="none" stroke="#ff0000" stroke-width="0.1"><path d="${P(r.boardOutline, 0, y1)}"/>${r.pieces.map((p) => `<path id="vakje-${p.index}" d="${P(p.pocketPolys, 0, y1)}"/>`).join('')}</g>`);
  L.push(`<g id="snijlijnen-onderlaag" fill="none" stroke="#ff0000" stroke-width="0.1"><path d="${P(r.boardOutline, 0, y2)}"/>${r.holes.map((h) => circ(h, y2)).join('')}</g>`);
  L.push(`<g id="snijlijnen-letters" fill="none" stroke="#ff0000" stroke-width="0.1">${r.pieces.map((p) => `<path id="letter-${p.index}" d="${lp(p.polys)}"/>`).join('')}</g>`);
  if (labels) {
    L.push(`<g id="labels-niet-snijden">`);
    L.push(text(0, y1 - 1.5, `BOVENLAAG: buitenrand en vakjes snijden (hout van ongeveer ${f3(d.depth)} mm, of dikker plexiglas)`));
    L.push(text(0, y2 - 1.5, 'ONDERLAAG: buitenrand en vingergaten snijden, daarna de bovenlaag erop lijmen'));
    L.push(text(0, y3 - 1.5, 'LOSSE LETTERS: snijden, ze passen in de vakjes met speling ' + f3(r.opts.clr) + ' mm'));
    for (const p of r.pieces) {
      const b = bounds(p.pocketPolys); L.push(text((b.x0 + b.x1) / 2 - 1, top(y1)((b.y0 + b.y1) / 2) + 1, String(p.index), 3));
      const bl = bounds(p.polys); L.push(text((bl.x0 + bl.x1) / 2 - 1, letterTop((bl.y0 + bl.y1) / 2) + 1, String(p.index), 3));
    }
    L.push(`</g>`);
  }
  L.push(`</svg>`);
  return L.join('\n') + '\n';
}
