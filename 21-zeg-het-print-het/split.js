// Zeg het, print het: te groot voor de U1? Splitsen in delen. Eigen code met Manifold (wasm).
// Bakjes, dozen (ook deksel en vakken), dienbladen en platte vormen: verticale puzzelnaden (zwaluwstaart)
// of een rechte naad met paspennen. Hoge vazen/potten: in ringen met een insteekkraag.
const BIG = 4000;
export const MARGIN = 5; // mm vrij aan de rand van het bed
const FT = { n: 6, h: 10, d: 6 };     // zwaluwstaart in de bodem: hals 6, kop 10, 6 diep
const PT = { n: 3.6, h: 5.6, d: 4 };  // zwaluwstaart in de wandverdikking
const PD = 8;                          // wandverdikking (binnenkant) bij een naad
const PIN = { r: 2, len: 5.5, hole: 6, rib: 6 };
const GLUE = 0.4;                      // extra ruimte voor lijm (lijmgoot)
const ANG = [0, 90, 45, 30, 60, 15, 75, 40, 50, 35, 55, 20, 70, 25, 65, 10, 80, 5, 85];
const nl = (x, d = 0) => Number(x).toLocaleString('nl-NL', { minimumFractionDigits: 0, maximumFractionDigits: d });

// ---------- 2D-hulpjes ----------
function strip(W, T, axis, c, w) { const { CrossSection } = W; return axis === 0 ? T(T(CrossSection.square([w, 2 * BIG])).translate([c - w / 2, -BIG])) : T(T(CrossSection.square([2 * BIG, w])).translate([-BIG, c - w / 2])); }
// waar ligt een naadlijn binnen een vlak? -> intervallen langs de naad
function lineIntervals(W, T, cs, axis, c) {
  const s = T(strip(W, T, axis, c, 0.02).intersect(cs));
  return s.toPolygons().map((poly) => { const us = poly.map((q) => (axis === 0 ? q[1] : q[0])); return [Math.min(...us), Math.max(...us)]; }).sort((a, b) => a[0] - b[0]);
}
function ptIn(polys, x, y) { let inside = false; for (const P of polys) for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, yi] = P[i], [xj, yj] = P[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside; } return inside; }
// naadlijn met zwaluwstaarten -> het vlak aan de A-kant (x < c of y < c)
function seamPoly(axis, c, tabs) {
  tabs = tabs.slice().sort((a, b) => a.t - b.t); const pts = [[-BIG, c]];
  for (const t of tabs) { const s = t.dir; pts.push([t.t - t.n / 2, c], [t.t - t.h / 2, c + s * t.d], [t.t + t.h / 2, c + s * t.d], [t.t + t.n / 2, c]); }
  pts.push([BIG, c], [BIG, c - BIG], [-BIG, c - BIG]);
  return axis === 0 ? pts.map(([u, v]) => [v, u]) : pts;
}
// past een vorm (punten) op het bed, eventueel gedraaid?
export function fitAngle(pts, U) {
  for (const a of ANG) { const r = a * Math.PI / 180, co = Math.cos(r), si = Math.sin(r); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const [x, y] of pts) { const u = x * co - y * si, v = x * si + y * co; x0 = Math.min(x0, u); x1 = Math.max(x1, u); y0 = Math.min(y0, v); y1 = Math.max(y1, v); }
    if (x1 - x0 <= U[0] && y1 - y0 <= U[1]) return { deg: a, w: x1 - x0, h: y1 - y0 }; }
  return null;
}
const rectFits = (w, h, U) => ANG.some((a) => { const r = a * Math.PI / 180, c = Math.abs(Math.cos(r)), s = Math.abs(Math.sin(r)); return w * c + h * s <= U[0] && w * s + h * c <= U[1]; });
function hull2D(pts) {
  pts = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]); const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], up = []; for (const q of pts) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
  for (let i = pts.length - 1; i >= 0; i--) { const q = pts[i]; while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
  return lo.slice(0, -1).concat(up.slice(0, -1));
}
const meshHull = (m) => { const pts = []; for (let i = 0; i < m.pos.length; i += 3) pts.push([m.pos[i], m.pos[i + 1]]); return hull2D(pts); };

// ---------- welke verdeling (aantal stukken) ----------
function gridCandidates(bx, by, U, extra, avoid) {
  const out = [];
  for (let nx = 1; nx <= 8; nx++) for (let ny = 1; ny <= 8; ny++) {
    const cuts = (lo, hi, n, ax) => { const c = []; for (let k = 1; k < n; k++) { let v = lo + (hi - lo) * k / n;
      if (avoid && avoid.axis === ax) for (const d of avoid.pos) if (Math.abs(v - d) < avoid.w) v = d + (v >= d ? 1 : -1) * avoid.w; c.push(v); } return c; };
    const xs = cuts(bx[0], bx[1], nx, 0), ys = cuts(by[0], by[1], ny, 1);
    const ex = [bx[0], ...xs, bx[1]], ey = [by[0], ...ys, by[1]]; let ok = true, worst = 0;
    for (let i = 0; i < nx && ok; i++) for (let j = 0; j < ny && ok; j++) {
      const w = ex[i + 1] - ex[i] + (nx > 1 ? extra : 0), h = ey[j + 1] - ey[j] + (ny > 1 ? extra : 0); worst = Math.max(worst, w, h);
      if (!rectFits(w, h, U)) ok = false; }
    if (ok) out.push({ nx, ny, xs, ys, n: nx * ny, worst });
  }
  return out.sort((a, b) => a.n - b.n || Math.abs(a.nx - a.ny) - Math.abs(b.nx - b.ny) || a.worst - b.worst).slice(0, 6);
}

// zwaluwstaart-plekken langs een naad binnen 'safe', niet te dicht bij andere naden of schotten
function tabSpots(W, T, safe, axis, c, others, keep = 16, every = 55) {
  const spots = [];
  for (let [a, b] of lineIntervals(W, T, safe, axis, c)) {
    let parts = [[a, b]];
    for (const o of others) parts = parts.flatMap(([s, e]) => (o - keep > e || o + keep < s ? [[s, e]] : [[s, Math.min(e, o - keep)], [Math.max(s, o + keep), e]].filter(([x, y]) => y - x > 0)));
    for (const [s, e] of parts) { const L = e - s; if (L < 12) continue; const n = Math.max(1, Math.round(L / every)); for (let i = 0; i < n; i++) spots.push(s + L * (i + 0.5) / n); }
  }
  return spots;
}

// ---------- labels: 7-segment cijfers en een kleine 'd' (deksel) ----------
const SEGS = { a: [0, 10, 6, 10], b: [6, 10, 6, 5], c: [6, 5, 6, 0], d: [0, 0, 6, 0], e: [0, 0, 0, 5], f: [0, 5, 0, 10], g: [0, 5, 6, 5] };
const GLY = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg', d: 'bcdeg' };
function labelCS(W, T, text, cx, cy, hgt = 10, mirror = false) {
  const k = hgt / 10, s = 1.6, adv = 8.5; const polys = []; const n = text.length; const x0 = -((n - 1) * adv + 6) / 2;
  [...text].forEach((ch, i) => { for (const sg of GLY[ch] || '') { const [a, b, c, d] = SEGS[sg]; const lx = Math.min(a, c) - s / 2 + x0 + i * adv, hx = Math.max(a, c) + s / 2 + x0 + i * adv, ly = Math.min(b, d) - s / 2 - 5, hy = Math.max(b, d) + s / 2 - 5;
    const q = [[lx, ly], [hx, ly], [hx, hy], [lx, hy]].map(([x, y]) => [cx + (mirror ? -x : x) * k, cy + y * k]); polys.push(mirror ? q.reverse() : q); } });
  return T(new W.CrossSection(polys, 'NonZero'));
}
// plek voor een label: midden in het stuk, weg van naden, wanden en schotten
function labelSpot(W, T, cell, safe, blockers, half) {
  let r = T(T(cell.offset(-12, 'Miter', 2, 16)).intersect(safe)); for (const b of blockers) r = T(r.subtract(b));
  const r2 = T(r.offset(-half, 'Miter', 2, 16)); if (r2.isEmpty()) return null;
  const polys = r2.toPolygons(); const bb = r2.bounds(); const cx = (bb.min[0] + bb.max[0]) / 2, cy = (bb.min[1] + bb.max[1]) / 2;
  if (ptIn(polys, cx, cy)) return [cx, cy];
  let best = null, bd = 1e18; for (const P of polys) for (const [x, y] of P) { const d = (x - cx) ** 2 + (y - cy) ** 2; if (d < bd) { bd = d; best = [x, y]; } }
  return best;
}

// ---------- stukken maken ----------
function cellCS(W, T, sx, sy, i, j) {
  let cs = T(W.CrossSection.square([2 * BIG, 2 * BIG], true));
  sx.forEach((s, k) => { cs = T(k < i ? cs.subtract(s.Rc) : cs.intersect(s.R)); });
  sy.forEach((s, k) => { cs = T(k < j ? cs.subtract(s.Rc) : cs.intersect(s.R)); });
  return cs;
}
function pinMan(W, T, axis, c, u, z, r, v0, v1) {
  const cyl = T(W.Manifold.cylinder(v1 - v0, r, r, 24));
  return axis === 0 ? T(T(cyl.rotate([0, 90, 0])).translate([v0, u, z])) : T(T(cyl.rotate([-90, 0, 0])).translate([u, v0, z]));
}
// naden opbouwen voor één vlak (bak of deksel)
function makeSeams(W, T, o) {
  const { xs, ys, clr, joint } = o; const mk = (axis, c, others) => {
    const s = { axis, c };
    const cross = o.mid ? lineIntervals(W, T, o.mid, axis, c).flatMap(([a, b]) => [a, b]) : [];
    const spots = tabSpots(W, T, o.safe, axis, c, [...others, ...((o.avoid && o.avoid.axis !== axis) ? o.avoid.pos : [])]);
    s.cross = cross; s.spots = spots;
    const tabs = joint === 'pennen' ? [] : [...spots.map((t, i) => ({ t, ...FT, dir: i % 2 ? -1 : 1 })), ...cross.map((t) => ({ t, ...PT, dir: 1 }))];
    s.tabs = tabs.length;
    s.R = T(new W.CrossSection([seamPoly(axis, c, tabs)], 'NonZero'));
    s.Rc = T(s.R.offset(clr, 'Round', 2, 24));
    return s;
  };
  return { sx: xs.map((c) => mk(0, c, ys)), sy: ys.map((c) => mk(1, c, xs)) };
}

// algemene splitser: man (bak of deksel), naden, extra's; geeft stukken per cel
function cutAll(W, T, man, S, o) {
  const { sx, sy } = S; const nx = sx.length + 1, ny = sy.length + 1; const zlo = o.zlo, zhi = o.zhi;
  // lijmgoot: iets meer ruimte aan de B-kant, alleen aan de binnenkant
  if (o.glue) for (const s of [...sx, ...sy]) {
    const band = T(T(T(s.Rc.offset(GLUE, 'Round', 2, 24)).subtract(T(s.R.offset(o.clr / 2, 'Round', 2, 24)))).intersect(o.glueSafe)); // binnenrand ligt in de kier: geen samenvallende vlakken
    if (!band.isEmpty()) man = T(man.subtract(T(T(band.extrude(o.glueZ[1] - o.glueZ[0])).translate([0, 0, o.glueZ[0]]))));
  }
  // paspennen: gaten aan de B-kant, pennen aan de A-kant
  const pins = [];
  if (o.joint === 'pennen' && o.pinSpots) for (const s of [...sx, ...sy]) for (const [u, z] of o.pinSpots(s)) {
    man = T(man.subtract(pinMan(W, T, s.axis, s.c, u, z, PIN.r + o.clr, s.c + o.clr / 2, s.c + PIN.hole)));
    pins.push({ s, u, z, m: pinMan(W, T, s.axis, s.c, u, z, PIN.r, s.c - 1.5, s.c + PIN.len) });
  }
  const ex = [-BIG, ...sx.map((s) => s.c), BIG], ey = [-BIG, ...sy.map((s) => s.c), BIG];
  const cells = [];
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const cs = cellCS(W, T, sx, sy, i, j);
    let piece = T(man.intersect(T(T(cs.extrude(zhi - zlo)).translate([0, 0, zlo]))));
    if (piece.isEmpty()) continue;
    for (const pn of pins) { const own = pn.s.axis === 0 ? (sx.indexOf(pn.s) === i && pn.u >= ey[j] && pn.u < ey[j + 1]) : (sy.indexOf(pn.s) === j && pn.u >= ex[i] && pn.u < ex[i + 1]); if (own) piece = T(piece.add(pn.m)); }
    const comps = piece.decompose().map(T).filter((m) => m.volume() > 5);
    for (const m of comps) cells.push({ i, j, cs, man: m });
  }
  return { cells, pins: pins.length };
}

// ---------- bak / doos / dienblad ----------
// c: { p, out, inn, body, H, U, lid: { man, lidT, lipH, lipI, outM }, avoid, dividerCS, meshOf }
export function splitBak(W, T, c) {
  const { Manifold, CrossSection } = W; const { p, out, inn, H, U } = c; const clr = p.clr ?? 0.2, joint = p.joint || 'puzzel', glue = p.glue !== false;
  if (H > U[2]) return { fail: `Te hoog: ${nl(H)} mm. In de hoogte splits ik een bak niet; maak hem lager dan ${nl(U[2])} mm.` };
  const b = out.bounds(); const extra = (joint === 'pennen' ? PIN.len : FT.d) + 1;
  const cands = gridCandidates([b.min[0], b.max[0]], [b.min[1], b.max[1]], U, extra, c.avoid);
  if (!cands.length) return { fail: 'Te groot om in maximaal 8 × 8 stukken te verdelen.' };
  const floor = p.floor, wall = p.wall;
  const pilTop = c.lid ? H - c.lid.lipH - 1.5 : H;
  for (const g of cands) {
    const res = { grid: [g.nx, g.ny], parts: [], joint, clr, glue };
    let body = c.body;
    const mid = T(out.offset(-(wall + PD) / 2, 'Round', 2, 32)), safe = T(inn.offset(-14, 'Round', 2, 32));
    const S = makeSeams(W, T, { xs: g.xs, ys: g.ys, clr, joint, mid, safe, avoid: c.avoid });
    // wandverdikking bij elke naad (en een lage rib over de bodem bij paspennen)
    for (const s of [...S.sx, ...S.sy]) {
      const pil = T(T(strip(W, T, s.axis, s.c, 2 * (Math.max(PT.d, PIN.len) + 6)).intersect(out)).subtract(T(inn.offset(-PD, 'Round', 2, 32))));
      if (!pil.isEmpty()) body = T(body.add(T(T(pil.extrude(pilTop - floor + 0.02)).translate([0, 0, floor - 0.01]))));
      if (joint === 'pennen') { const rib = T(strip(W, T, s.axis, s.c, 12).intersect(inn)); if (!rib.isEmpty()) body = T(body.add(T(T(rib.extrude(PIN.rib + 0.01)).translate([0, 0, floor - 0.01])))); }
    }
    const pinZ = []; for (let z = floor + 10; z <= pilTop - 6; z += 45) pinZ.push(z);
    const pinSpots = (s) => [...s.cross.flatMap((u) => pinZ.map((z) => [u, z])), ...s.spots.map((u) => [u, (floor + PIN.rib) / 2 + 0.5])];
    const glueSafe = T(inn.offset(-1, 'Round', 2, 32));
    const C = cutAll(W, T, body, S, { zlo: -1, zhi: H + 1, glue, glueSafe, glueZ: [floor * 0.35, H + 1], joint, clr, pinSpots });
    // deksel: dezelfde naden, gespiegeld (y -> -y)
    let L = null;
    if (c.lid) {
      const lt = c.lid; let lid = lt.man; const lsafe = T(lt.lipI.offset(-8, 'Round', 2, 32));
      const SL = makeSeams(W, T, { xs: g.xs, ys: g.ys.map((y) => -y).reverse(), clr, joint, mid: null, safe: lsafe, avoid: null });
      if (joint === 'pennen') for (const s of [...SL.sx, ...SL.sy]) { const rib = T(strip(W, T, s.axis, s.c, 12).intersect(T(lt.lipI.offset(-0.6, 'Round', 2, 32)))); if (!rib.isEmpty()) lid = T(lid.add(T(T(rib.extrude(5.01)).translate([0, 0, lt.lidT - 0.01])))); }
      const lSpots = (s) => s.spots.map((u) => [u, (lt.lidT + 5) / 2]);
      L = cutAll(W, T, lid, SL, { zlo: -1, zhi: lt.lidT + lt.lipH + 1, glue, glueSafe: T(lt.lipI.offset(-1, 'Round', 2, 32)), glueZ: [lt.lidT * 0.35, lt.lidT + lt.lipH + 1], joint, clr, pinSpots: lSpots });
      L.S = SL;
    }
    // labels en onderdelen
    let num = 0, ok = true; const blockers = c.dividerCS ? [c.dividerCS] : [];
    for (const cell of C.cells) {
      num++; const txt = String(num); const spot = labelSpot(W, T, cell.cs, T(inn.offset(-10, 'Round', 2, 32)), blockers, 14);
      let m = cell.man; const dz = floor < 1.6 ? 0.4 : floor < 2.4 ? 0.6 : 0.8;
      if (spot) m = T(m.subtract(T(T(labelCS(W, T, txt, spot[0], spot[1], 16).extrude(dz + 1)).translate([0, 0, floor - dz]))));
      const foot = T(cell.cs.intersect(out)).toPolygons();
      res.parts.push({ name: `Deel ${txt}`, label: txt, mesh: c.meshOf(m), color: 0, cell: [cell.i, cell.j], foot, spot });
    }
    if (L) { let k = 0; L.cells.sort((a, b) => b.j - a.j || a.i - b.i); // nummer zoals op de bak: d1 ligt boven deel 1
      for (const cell of L.cells) { k++; const txt = 'd' + k; const spot = labelSpot(W, T, cell.cs, T(c.lid.lipI.offset(-6, 'Round', 2, 32)), [], 16);
        let m = cell.man; const ldz = c.lid.lidT >= 3 ? 0.8 : 0.6; if (spot) m = T(m.subtract(T(T(labelCS(W, T, txt, spot[0], spot[1], 14).extrude(ldz + 1)).translate([0, 0, c.lid.lidT - ldz]))));
        const foot = T(cell.cs.intersect(c.lid.outM)).toPolygons().map((P) => P.map(([x, y]) => [x, -y]));
        res.parts.push({ name: `Deksel d${k}`, label: txt, mesh: c.meshOf(m), color: 1, isLid: true, assemble: { dx: 0, dz: H + c.lid.lidT }, cell: [cell.i, cell.j], foot, spot: spot ? [spot[0], -spot[1]] : null }); }
    }
    for (const q of res.parts) { const f = fitAngle(meshHull(q.mesh), U); if (!f) { ok = false; break; } q.fit = f; }
    if (!ok) continue;
    res.tabs = [...S.sx, ...S.sy].reduce((s, x) => s + x.tabs, 0) + (L ? [...L.S.sx, ...L.S.sy].reduce((s, x) => s + x.tabs, 0) : 0);
    res.pins = C.pins + (L ? L.pins : 0); res.seams = { xs: g.xs, ys: g.ys };
    res.outline = out.toPolygons(); res.kind = 'bak';
    return res;
  }
  return { fail: 'De stukken passen niet op het bed, ook niet schuin.' };
}

// ---------- platte vorm (onderzetter, label, boekenlegger) ----------
export function splitPlat(W, T, c) {
  const { p, out, plate, U } = c; const clr = p.clr ?? 0.2, glue = p.glue !== false; const Tk = p.T;
  const b = out.bounds(); const cands = gridCandidates([b.min[0], b.max[0]], [b.min[1], b.max[1]], U, FT.d + 1, null);
  if (!cands.length) return { fail: 'Te groot om in maximaal 8 × 8 stukken te verdelen.' };
  for (const g of cands) {
    const res = { grid: [g.nx, g.ny], parts: [], joint: 'puzzel', clr, glue };
    const safe = T(out.offset(-8, 'Round', 2, 32));
    const S = makeSeams(W, T, { xs: g.xs, ys: g.ys, clr, joint: 'puzzel', mid: null, safe });
    const C = cutAll(W, T, plate, S, { zlo: -1, zhi: Tk + 3, glue, glueSafe: T(out.offset(-1, 'Round', 2, 32)), glueZ: [-1, Tk * 0.6], joint: 'puzzel', clr });
    let num = 0, ok = true;
    for (const cell of C.cells) { num++; const txt = String(num); const h = g.nx * g.ny > 1 ? 8 : 0;
      const spot = h ? labelSpot(W, T, cell.cs, T(out.offset(-6, 'Round', 2, 32)), [], 7) : null; let m = cell.man;
      if (spot) m = T(m.subtract(T(T(labelCS(W, T, txt, spot[0], spot[1], h, true).extrude(1 + (Tk < 2 ? 0.4 : 0.5))).translate([0, 0, -1]))));
      res.parts.push({ name: `Deel ${txt}`, label: txt, mesh: c.meshOf(m), color: 0, cell: [cell.i, cell.j], foot: T(cell.cs.intersect(out)).toPolygons(), spot }); }
    for (const q of res.parts) { const f = fitAngle(meshHull(q.mesh), U); if (!f) { ok = false; break; } q.fit = f; }
    if (!ok) continue;
    res.tabs = [...S.sx, ...S.sy].reduce((s, x) => s + x.tabs, 0); res.pins = 0; res.seams = { xs: g.xs, ys: g.ys }; res.outline = out.toPolygons(); res.kind = 'plat';
    return res;
  }
  return { fail: 'De stukken passen niet op het bed, ook niet schuin.' };
}

// ---------- hoge vaas / pot: ringen met een insteekkraag ----------
// c: { p, body, H, U, innerAt(z) -> CrossSection, floorZ, meshOf }
export function splitVat(W, T, c) {
  const { p, H, U } = c; const clr = p.clr ?? 0.2, glue = p.glue !== false; const sh = 10, sw = 2;
  if (p.handle) return { fail: 'Een mok of kopje met oor splits ik niet: de naad zou door het oor gaan. Maak hem lager of zet het oor uit.' };
  if (p.pocket) return { fail: 'Een kaarsen- of waxinehouder splits ik niet.' };
  if (p.lean > 0) return { fail: 'Een scheve (leunende) vorm splits ik niet: de ringen zouden niet recht op elkaar passen.' };
  if (p.slant > 0) return { fail: 'Met een schuine rand splits ik niet; zet de schuine rand uit.' };
  if (c.width > Math.min(U[0], U[1])) return { fail: `Te breed (${nl(c.width)} mm): een ronde vorm snijd ik niet in de breedte, alleen in ringen in de hoogte. Maak hem smaller dan ${nl(Math.min(U[0], U[1]))} mm.` };
  const n = Math.ceil(H / (U[2] - sh - 1)); const zs = []; for (let k = 1; k < n; k++) zs.push(H * k / n);
  if (zs.length && zs[0] < c.floorZ + sh + 3) return { fail: 'Te laag voor een ring-naad.' };
  const { Manifold } = W; let rest = c.body; const parts = []; const cols = [];
  for (let k = 0; k < n; k++) {
    const zc = zs[k];
    let piece = k < n - 1 ? T(rest.trimByPlane([0, 0, -1], -zc)) : rest;
    if (k < n - 1) {
      rest = T(rest.trimByPlane([0, 0, 1], zc));
      // kraag past in het nauwste stuk van de ring erboven (zc .. zc+sh)
      let I = c.innerAt(zc); for (let z = zc + 1; z <= zc + sh + 0.01; z += 1) I = T(I.intersect(c.innerAt(z)));
      const inner = T(I.offset(-(clr + sw), 'Round', 2, 64));
      if (inner.isEmpty() || inner.area() < 0.2 * I.area()) return { fail: 'Bij de naad verandert de vorm te sterk (sterk gedraaid of heel bol): een insteekkraag past daar niet. Minder draaiing of een rechtere vorm lukt wel.' };
      // onder de naad: de holte opvullen tot een schuine kegel (vast aan de wand, geen overhang)
      const base = T(c.innerAt(zc - sh).offset(1.5, 'Round', 2, 64)); let g = 1.02; const innerC = T(T(inner.offset(-0.4, 'Round', 2, 64)).rotate(0.05)); // 0,4 mm kleiner: geen samenvallende vlakken met de kraag
      for (let it = 0; it < 80; it++, g += 0.02) if (T(base.subtract(T(innerC.scale([g, g])))).isEmpty()) break;
      const cone = T(T(T(innerC.scale([g, g])).extrude(sh, 0, 0, [1 / g, 1 / g])).translate([0, 0, zc - sh]));
      const low = T(T(c.cavFat(zc - sh, zc - 0.3)).subtract(cone)); // holte iets in de wand: geen samenvallende vlakken
      const up = T(T(T(T(I.offset(-clr, 'Round', 2, 64)).subtract(inner)).extrude(sh + 0.31)).translate([0, 0, zc - 0.31]));
      piece = T(T(piece.add(low)).add(up));
      cols.push({ zc, sh, clr });
    }
    const comps = piece.decompose().map(T).filter((m) => m.volume() > 5);
    if (comps.length !== 1) return { fail: 'Een ring valt in losse stukken uiteen; deze vorm kan ik niet netjes splitsen.' };
    parts.push({ name: `Ring ${k + 1}${k === 0 ? ' (onder)' : k === n - 1 ? ' (boven)' : ''}`, label: String(k + 1), mesh: c.meshOf(comps[0]), color: 0, ring: k, zlo: k ? zs[k - 1] : 0, zhi: k < n - 1 ? zs[k] : H });
  }
  for (const q of parts) { let hz = -1e9, lz = 1e9; for (let i = 2; i < q.mesh.pos.length; i += 3) { hz = Math.max(hz, q.mesh.pos[i]); lz = Math.min(lz, q.mesh.pos[i]); } if (hz - lz > U[2]) return { fail: 'Een ring wordt te hoog voor het bed.' }; q.fit = fitAngle(meshHull(q.mesh), U); if (!q.fit) return { fail: 'Een ring past niet op het bed.' }; }
  return { grid: [1, n], parts, joint: 'kraag', clr, glue, collars: cols, kind: 'vat', tabs: 0, pins: 0 };
}

// ---------- op platen leggen ----------
// zet printMesh (gedraaid en geplaatst op de plaat) en q.plate; geeft het aantal platen
export function layoutPlates(parts, bed, U) {
  const gap = 6; const items = parts.map((q, k) => {
    const r = (q.fit ? q.fit.deg : 0) * Math.PI / 180, co = Math.cos(r), si = Math.sin(r); const P = q.printSrc.pos.slice();
    let lo = [1e9, 1e9, 1e9]; for (let i = 0; i < P.length; i += 3) { const x = P[i], y = P[i + 1]; P[i] = x * co - y * si; P[i + 1] = x * si + y * co; for (let j = 0; j < 3; j++) lo[j] = Math.min(lo[j], P[i + j]); }
    for (let i = 0; i < P.length; i += 3) for (let j = 0; j < 3; j++) P[i + j] -= lo[j];
    let w = 0, h = 0; for (let i = 0; i < P.length; i += 3) { w = Math.max(w, P[i]); h = Math.max(h, P[i + 1]); }
    return { k, P, w, h };
  });
  const plates = []; const order = items.slice().sort((a, b) => (Math.abs(b.h - a.h) > 3 ? b.h - a.h : 0) || (parts[a.k].isLid ? 1 : 0) - (parts[b.k].isLid ? 1 : 0) || a.k - b.k);
  for (const it of order) {
    let placed = false;
    for (let pi = 0; pi < plates.length && !placed; pi++) { const pl = plates[pi];
      for (const sh of pl.shelves) if (it.h <= sh.h && sh.x + it.w <= U[0]) { it.x = sh.x; it.y = sh.y; sh.x += it.w + gap; it.plate = pi; placed = true; break; }
      if (!placed && pl.y + it.h <= U[1]) { pl.shelves.push({ y: pl.y, h: it.h, x: it.w + gap }); it.x = 0; it.y = pl.y; pl.y += it.h + gap; it.plate = pi; placed = true; } }
    if (!placed) { plates.push({ shelves: [{ y: 0, h: it.h, x: it.w + gap }], y: it.h + gap }); it.x = 0; it.y = 0; it.plate = plates.length - 1; }
  }
  // per plaat in het midden van het bed
  for (let pi = 0; pi < plates.length; pi++) { const its = items.filter((t) => t.plate === pi); const w = Math.max(...its.map((t) => t.x + t.w)), h = Math.max(...its.map((t) => t.y + t.h)); const ox = (bed[0] - w) / 2, oy = (bed[1] - h) / 2;
    for (const t of its) { const P = t.P; for (let i = 0; i < P.length; i += 3) { P[i] += ox + t.x; P[i + 1] += oy + t.y; } const q = parts[t.k]; q.printMesh = { pos: P, idx: q.printSrc.idx }; q.plate = pi; q.rotated = q.fit ? q.fit.deg : 0; } }
  return plates.length;
}

// ---------- bouwplan (SVG) ----------
const PAL = ['#D94F45', '#2E8B57', '#4F6BFF', '#E0A030', '#8E5BD0', '#2BA3B5', '#C2577E', '#6B8E23', '#B5651D', '#5D6577'];
export const partColor = (k) => PAL[k % PAL.length];
export function planSVG(sp, title) {
  const esc = (s) => String(s).replace(/[<>&"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]));
  const f = (v) => (Math.round(v * 10) / 10).toString();
  if (sp.kind === 'vat') { // zijaanzicht: ringen op elkaar
    const H = sp.parts[sp.parts.length - 1].zhi, w = 220, s = Math.min(1, 300 / H), rows = sp.parts.map((q, k) => { const y0 = 20 + (H - q.zhi) * s, y1 = 20 + (H - q.zlo) * s;
      return `<rect x="60" y="${f(y0)}" width="${w - 120}" height="${f(y1 - y0)}" fill="${PAL[k % PAL.length]}" fill-opacity=".25" stroke="#1d2333"/><text x="${w / 2}" y="${f((y0 + y1) / 2 + 5)}" text-anchor="middle" font-size="14" font-weight="700">${esc(q.name)}</text>`; }).join('');
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${f(H * s + 70)}" width="${w}" height="${f(H * s + 70)}" font-family="system-ui,sans-serif"><rect width="100%" height="100%" fill="#fff"/>${rows}<text x="${w / 2}" y="${f(H * s + 50)}" text-anchor="middle" font-size="11" fill="#5d6577">Zijaanzicht: de kraag van de onderste ring schuift in de ring erboven</text></svg>`;
  }
  const panels = [['Bak (van boven)', sp.parts.filter((q) => !q.isLid)], ['Deksel (van boven, zoals hij op de bak ligt)', sp.parts.filter((q) => q.isLid)]].filter(([, ps]) => ps.length);
  if (sp.kind === 'plat') panels[0][0] = 'Van boven (de cijfers staan gespiegeld aan de onderkant)';
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const P of sp.outline) for (const [x, y] of P) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const pw = 300, sc = pw / Math.max(x1 - x0, y1 - y0), ph = (y1 - y0) * sc; let out = ''; let oy = 10;
  panels.forEach(([t, ps]) => {
    out += `<text x="10" y="${f(oy + 14)}" font-size="13" font-weight="700" fill="#1d2333">${esc(t)}</text>`; const top = oy + 24;
    for (const q of ps) { const k = sp.parts.indexOf(q); const d = q.foot.map((P) => 'M' + P.map(([x, y]) => f(10 + (x - x0) * sc) + ' ' + f(top + (y1 - y) * sc)).join('L') + 'Z').join('');
      out += `<path d="${d}" fill="${PAL[k % PAL.length]}" fill-opacity=".22" stroke="#1d2333" stroke-width="1" fill-rule="evenodd"/>`;
      let cx, cy; if (q.spot) { cx = q.spot[0]; cy = q.spot[1]; } else { let a = 1e9, b = -1e9, c2 = 1e9, d2 = -1e9; for (const P of q.foot) for (const [x, y] of P) { a = Math.min(a, x); b = Math.max(b, x); c2 = Math.min(c2, y); d2 = Math.max(d2, y); } cx = (a + b) / 2; cy = (c2 + d2) / 2; }
      out += `<circle cx="${f(10 + (cx - x0) * sc)}" cy="${f(top + (y1 - cy) * sc)}" r="15" fill="#fff" stroke="${PAL[k % PAL.length]}" stroke-width="2"/><text x="${f(10 + (cx - x0) * sc)}" y="${f(top + (y1 - cy) * sc + 5)}" text-anchor="middle" font-size="14" font-weight="700" fill="#1d2333">${esc(q.label)}</text>`; }
    oy = top + ph + 16;
  });
  const legend = sp.parts.map((q, k) => `${q.label}: ${q.size ? q.size.map((v) => Math.round(v)).join('×') + ' mm' : ''}${q.plate !== undefined ? ', plaat ' + (q.plate + 1) : ''}`);
  const lh = 15; legend.forEach((l, k) => { out += `<text x="10" y="${f(oy + 12 + k * lh)}" font-size="11" fill="#5d6577">${esc(l)}</text>`; });
  oy += legend.length * lh + 20;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${pw + 20} ${f(oy)}" width="${pw + 20}" height="${f(oy)}" font-family="system-ui,sans-serif"><title>${esc(title)}</title><rect width="100%" height="100%" fill="#fff"/>${out}</svg>`;
}
