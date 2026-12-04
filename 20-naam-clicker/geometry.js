// Naam-clicker: geometrie met Manifold (wasm). Werkt in de browser en in Node.
// Elke letter is een eigen toets op een MX-schakelaar; de voet heeft per toets een schakelaarvak.
// Eigen ontwerp. Alleen het idee (naam per toets, MX-schakelaar, letter in eigen kleur) komt van
// "Parametric Name Clicker Generator" (MakerWorld 2953074); daar is geen code of vorm van overgenomen.

export const DEFAULTS = {
  name: 'Sigviënnely',
  layout: 'cirkel',     // cirkel | hart | ster | krans | wolk | bloem | boog | regenboog | lijn | tweeregels | toetsenbord | huisje | gameboy | controller | scrabble | iphone | test
  orient: 'auto',       // auto | rechtop | meedraaien
  upper: false,
  capStyle: 'auto',     // auto | bol | schaal | vierkant
  key: 0,               // toetsmaat in mm; 0 = automatisch (rond 23, vierkant 19)
  spacing: 1.0,
  textH: 12,
  arc: 160,
  gap: 1,
  fill: true,           // dichte (verdiepte) middenplaat bij cirkel, hart en ster
  centerKey: true,
  rim: 2.5,
  floor: 1.6,
  fillet: 1.2,          // afronding bovenrand van de voet
  loop: true,
  stand: true,          // regenboog: losse standaard
  spacebar: true,       // mini-toetsenbord: vaste spatiebalk (klikt niet)
  fillKeys: true,       // mini-toetsenbord: onderste rij aanvullen met lege toetsen
  fillIcons: false,     // iPhone: laatste rij aanvullen met lege app-icoontjes
  dock: 'icons',        // iPhone: dock-rij met echte toetsen: uit | blanco | icons
  dockIcons: ['telefoon', 'chat', 'hart', 'huisje', 'smiley', 'camera'],   // per dock-toets een pictogram (of 'leeg')
  smooth: false,        // gladde toetsen: helemaal vlakke bovenkant zonder letters (om te bedrukken met de xTool Omni)
  jigClr: 0.25,         // Omni-mal: speling per kant rond een toets
  pushHole: false,
  collar: true,         // 'Switch verbergen (kraag)': rand om elke schakelaar, de rok van de toets valt eroverheen
  press: 0,             // alleen voor het 3D-beeld: 0 = in rust, 1 = helemaal ingedrukt
  label: 'verzonken',   // verzonken | gegraveerd
  inlay: 0.6,
  colors: 'gelijk',
  sw: 'mx', cut: 14.0, plateT: 1.5, holeTol: 0.1, stemTol: 0.15,
};

// MX-maten (Cherry): onderkant huis 5,0 mm onder plaat-bovenkant, pinnen 3,3 mm daaronder;
// bovenhuis 6,6 mm boven de plaat (voet ca. 14,6 mm breed), steeltop 10,2 mm, slag 4 mm.
// kraag en rok: maten rond het schakelaarhuis (MX-bovenhuis 15,6 × 15,6 mm)
export const COLLAR = { hous: 15.6, housR: 1.0, clr: 0.35, wall: 1.2, skirtClr: 0.45, skirtWall: 1.0, taper: 0.3, overlap: 1.2, chamfer: 0.3, topClr: 1.2 };   // topClr: ruimte boven de kraag bij helemaal ingedrukt (ruim, want de echte rusthoogte van de toets verschilt per merk)
// toetsmaat: standaard en minimum, per vorm van de toets en met of zonder kraag
export function keySizes(round, collar) {
  if (!collar) return round ? { def: 23, min: 22.4 } : { def: 19, min: 18.6 };
  const C = COLLAR; const inHalf = C.hous / 2 + C.clr;
  const collarOut = round ? (inHalf - C.housR - C.clr) * Math.SQRT2 + C.housR + C.clr + 1.0 : inHalf + C.wall;
  const min = Math.ceil(2 * (collarOut + C.skirtClr + C.skirtWall + C.taper) * 10) / 10;
  return { def: Math.ceil(min * 2) / 2, min };
}
export const SWITCHES = {
  mx: { name: 'MX (Cherry, Gateron, Outemu, Kailh Box, Akko)', below: 8.6, housTop: 6.6, stemTop: 10.2, travel: 4.0, cavity: 15.0 },
};

export const LAYOUTS = {
  cirkel: { name: 'Cirkel', closed: true, round: true, fill: 'verdiept' },
  hart: { name: 'Hart', closed: true, round: true, fill: 'verdiept' },
  ster: { name: 'Ster', closed: true, round: true, fill: 'vol' },
  krans: { name: 'Kerstkrans', closed: true, round: true, fill: null },
  wolk: { name: 'Wolk', closed: true, round: true, fill: 'vol' },
  bloem: { name: 'Bloem', closed: true, round: true, fill: 'vol' },
  boog: { name: 'Boog', closed: false, round: false },
  regenboog: { name: 'Regenboog', closed: false, round: false },
  lijn: { name: 'Eén regel', closed: false, round: false },
  tweeregels: { name: 'Twee regels', closed: false, round: false },
  toetsenbord: { name: 'Mini-toetsenbord', closed: false, round: false, grid: true },
  huisje: { name: 'Huisje', closed: false, round: false, grid: true },
  gameboy: { name: 'Spelcomputer', closed: false, round: false, grid: true },
  controller: { name: 'Controller', closed: false, round: true, grid: true },
  scrabble: { name: 'Scrabble-tegels', closed: false, round: false, grid: true },
  iphone: { name: 'iPhone', closed: false, round: false, grid: true },
  test: { name: 'Passtest', closed: false, round: false },
};

const SEG = 96;
const segs = (r) => Math.max(48, Math.min(256, Math.ceil(2 * Math.PI * r / 0.45)));

// ---------- lettertype -> contouren ----------
function glyphContours(font, ch, size) {
  const g = font.charToGlyph(ch);
  if (!g || g.index === 0) return null;
  const path = g.getPath(0, 0, size);
  const out = []; let cur = null; let x0 = 0, y0 = 0;
  const push = (x, y) => cur.push([x, -y]);
  for (const c of path.commands) {
    if (c.type === 'M') { if (cur && cur.length > 2) out.push(cur); cur = []; push(c.x, c.y); x0 = c.x; y0 = c.y; }
    else if (c.type === 'L') { push(c.x, c.y); x0 = c.x; y0 = c.y; }
    else if (c.type === 'Q') { const n = 10; for (let i = 1; i <= n; i++) { const t = i / n, u = 1 - t; push(u * u * x0 + 2 * u * t * c.x1 + t * t * c.x, u * u * y0 + 2 * u * t * c.y1 + t * t * c.y); } x0 = c.x; y0 = c.y; }
    else if (c.type === 'C') { const n = 12; for (let i = 1; i <= n; i++) { const t = i / n, u = 1 - t; push(u * u * u * x0 + 3 * u * u * t * c.x1 + 3 * u * t * t * c.x2 + t * t * t * c.x, u * u * u * y0 + 3 * u * u * t * c.y1 + 3 * u * t * t * c.y2 + t * t * t * c.y); } x0 = c.x; y0 = c.y; }
    else if (c.type === 'Z') { if (cur && cur.length > 2) out.push(cur); cur = null; }
  }
  if (cur && cur.length > 2) out.push(cur);
  return out.map((p) => p.filter((v, i) => { const w = p[(i + 1) % p.length]; return Math.hypot(v[0] - w[0], v[1] - w[1]) > 1e-6; })).filter((p) => p.length > 2);
}
function bboxOf(cs) { let a = [1e9, 1e9], b = [-1e9, -1e9]; for (const p of cs) for (const [x, y] of p) { a = [Math.min(a[0], x), Math.min(a[1], y)]; b = [Math.max(b[0], x), Math.max(b[1], y)]; } return { min: a, max: b }; }

export function heartPts(k = 1, n = 240) {
  const p = []; for (let i = 0; i < n; i++) { const t = (i / n) * Math.PI * 2;
    p.push([k * 16 * Math.sin(t) ** 3, k * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t))]); }
  return p.reverse();
}

export function splitName(name, upper) {
  let s = (name || '').normalize('NFC').trim(); if (upper) s = s.toLocaleUpperCase('nl-NL');
  return Array.from(s);
}

// ---------- gesloten middellijnen (met de klok mee, start bovenaan = plek van het oogje) ----------
// geven punten op eenheidsschaal; de schaal k groeit tot de toetsen elkaar niet raken
function starPolyRounded(p, ratio, n = 2400) {
  // ster met afgeronde punten: hoeken met cirkelboogjes afronden via een gladde "superformule"-achtige lus
  const V = []; for (let i = 0; i < 2 * p; i++) { const a = Math.PI / 2 - i * Math.PI / p; const r = i % 2 ? ratio : 1; V.push([r * Math.cos(a), r * Math.sin(a)]); }
  // Chaikin-afronding (5 keer) geeft gladde, ronde punten en binnenhoeken
  let P = V; for (let it = 0; it < 3; it++) { const Q = []; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; Q.push([0.75 * a[0] + 0.25 * b[0], 0.75 * a[1] + 0.25 * b[1]], [0.25 * a[0] + 0.75 * b[0], 0.25 * a[1] + 0.75 * b[1]]); } P = Q; }
  // start precies op de bovenste punt laten beginnen
  let best = 0; for (let i = 0; i < P.length; i++) if (P[i][1] > P[best][1]) best = i;
  return [...P.slice(best), ...P.slice(0, best)];
}
function closedCurve(L, nChars) {
  const M = 2400; const pts = [];
  if (L === 'cirkel' || L === 'krans' || L === 'bloem') for (let i = 0; i < M; i++) { const t = i / M * 2 * Math.PI; pts.push([Math.sin(t), Math.cos(t)]); }
  else if (L === 'wolk') for (let i = 0; i < M; i++) { const t = i / M * 2 * Math.PI; pts.push([1.45 * Math.sin(t), Math.cos(t)]); }
  else if (L === 'hart') for (let i = 0; i < M; i++) { const t = i / M * 2 * Math.PI; pts.push([16 * Math.sin(t) ** 3 / 16, (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 16]); }
  else if (L === 'ster') { // scherpe ster: bij een even aantal plekken staat elke letter precies op een punt of binnenhoek
    const p = Math.max(5, Math.ceil(nChars / 2)), ratio = p >= 7 ? 0.62 : 0.5; const V = [];
    for (let i = 0; i < 2 * p; i++) { const a = Math.PI / 2 - i * Math.PI / p; const r = i % 2 ? ratio : 1; V.push([r * Math.cos(a), r * Math.sin(a)]); }
    return V; }
  return pts;
}
function curveSampler(base) {
  const M = base.length; const cum = [0];
  for (let i = 1; i <= M; i++) { const a = base[i - 1], b = base[i % M]; cum.push(cum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
  const L = cum[M];
  const at = (s) => { s = ((s % L) + L) % L; let lo = 0, hi = M; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m] <= s) lo = m; else hi = m; }
    const a = base[lo], b = base[(lo + 1) % M]; const f = (s - cum[lo]) / ((cum[lo + 1] - cum[lo]) || 1); return [a[0] + f * (b[0] - a[0]), a[1] + f * (b[1] - a[1])]; };
  const normal = (s) => { const e = L / 400; const a = at(s - e), b = at(s + e); const T = [b[0] - a[0], b[1] - a[1]]; const l = Math.hypot(T[0], T[1]) || 1; return [-T[1] / l, T[0] / l]; };
  return { L, at, normal };
}

// ---------- rastervormen: mini-toetsenbord, huisje, spelcomputer, controller, scrabble ----------
// Letters in rechte rijen (zoals een toetsenbordje). De voet krijgt per vorm een eigen omtrek, en sommige vormen
// krijgen vaste versiering in een eigen kleur (spatiebalk, scherm, dak, kruisknop). Versiering ligt altijd buiten
// de rok van de toetsen, dus de toetsen kunnen vrij in- en uitveren.
const SCRABBLE_NL = { A: 1, B: 3, C: 5, D: 2, E: 1, F: 4, G: 3, H: 4, I: 1, J: 4, K: 3, L: 3, M: 3, N: 1, O: 1, P: 3, Q: 10, R: 2, S: 2, T: 2, U: 4, V: 4, W: 5, X: 8, Y: 8, Z: 4 };
export function scrabblePoints(ch) { const b = String(ch).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase(); return SCRABBLE_NL[b] ?? null; }
export const SPACE_H = 15;   // hoogte vaste spatiebalk boven de voet (toetsen in rust ca. 17 mm, ingedrukt ca. 13 mm)
function gridSlots(chars, o, L, p) {
  const cs = chars.slice(); while (cs.length && !cs[0].trim()) cs.shift(); while (cs.length && !cs[cs.length - 1].trim()) cs.pop();
  const n = cs.length; let cols;
  if (L === 'toetsenbord') cols = n <= 3 ? n : n <= 8 ? Math.ceil(n / 2) : Math.ceil(n / 3);
  else if (L === 'huisje') cols = n <= 3 ? n : n <= 6 ? 3 : n <= 12 ? 4 : 5;
  else if (L === 'gameboy') cols = n <= 4 ? 2 : n <= 9 ? 3 : n <= 16 ? 4 : 5;
  else if (L === 'iphone') return phoneSlots(cs, o, p);
  else if (L === 'controller') cols = n <= 7 ? n : Math.ceil(n / (n <= 14 ? 2 : n <= 21 ? 3 : 4));   // één rij, lange namen in meer rijen
  else cols = n <= 8 ? n : Math.ceil(n / (n <= 16 ? 2 : 3));   // scrabble: één rij, lange namen in 2 of 3 rijen
  const rows = []; for (let i = 0; i < n; i += cols) rows.push(cs.slice(i, i + cols));
  const fillBlank = L === 'toetsenbord' && o.fillKeys;
  const slots = [], rowSlots = [];
  rows.forEach((r, j) => {
    const y = (rows.length - 1) * p / 2 - j * p; const cnt = fillBlank ? cols : r.length; const rs = [];
    for (let i = 0; i < cnt; i++) { const c = r[i]; const empty = c === undefined || !c.trim();
      const s = { x: (i - (cnt - 1) / 2) * p, y, rot: 0, ch: empty ? (fillBlank ? '·' : null) : c, blank: empty && fillBlank };
      if (L === 'scrabble' && !empty) s.points = scrabblePoints(c);
      slots.push(s); rs.push(s); }
    rowSlots.push(rs);
  });
  return { slots, closed: false, rows: rowSlots, grid: true, cols };
}
// iPhone-beginscherm: 2 tot 4 kolommen (zo smal mogelijk, dus hoger dan breed), hoogstens 4 rijen letters,
// daaronder een dock-rij met echte toetsen. Meer dan 16 letters: automatisch een iPad (5 of 6 kolommen, 4 rijen).
export const DOCK_ICONS = { hart: '❤ Hart', smiley: '😊 Smiley', huisje: '🏠 Huisje', telefoon: '📞 Telefoon', chat: '💬 Chatballon', ster: '⭐ Ster', muziek: '🎵 Muziek', camera: '📷 Camera' };
function phoneSlots(cs, o, p) {
  const n = cs.length; const ipad = n > 16; const FW = o.key + 2 * o.rim;
  const cols = ipad ? Math.min(6, Math.max(5, Math.ceil(n / 4))) : Math.min(4, Math.max(2, Math.ceil(n / 4)));
  const rows = []; for (let i = 0; i < n; i += cols) rows.push(cs.slice(i, i + cols));
  const fill = o.fillIcons; const slots = [], rowSlots = [];
  rows.forEach((r, j) => { const rs = [];
    for (let i = 0; i < (fill ? cols : r.length); i++) { const c = r[i]; const empty = c === undefined || !c.trim();
      const s = { x: (i - (cols - 1) / 2) * p, y: -j * p, rot: 0, ch: empty ? (fill ? '·' : null) : c, blank: empty && fill }; slots.push(s); rs.push(s); }
    rowSlots.push(rs); });
  const side = ipad ? 9 : 5, gx = (cols - 1) / 2 * p + FW / 2;
  const bx0 = -gx - side, bx1 = gx + side, bw = bx1 - bx0;
  const top = FW / 2 + 13; const lastY = -(rows.length - 1) * p;
  const useDock = o.dock === 'blanco' || o.dock === 'icons';
  let dockY = lastY - p - 6; let bot = useDock ? dockY - FW / 2 - 8 : lastY - FW / 2 - 10;
  const minH = bw * (ipad ? 0.75 : 1.75);   // telefoon minstens 1,75 keer zo hoog als breed (iPad liggend 4:3)
  if (top - bot < minH) { const extra = minH - (top - bot); bot -= extra; dockY -= extra; }   // extra ruimte = 'achtergrond' tussen de apps en het dock
  const dockKeys = [];
  if (useDock) for (let i = 0; i < cols; i++) {
    const ic = o.dock === 'icons' ? (o.dockIcons || [])[i] || 'leeg' : 'leeg'; const blank = !DOCK_ICONS[ic];
    const s = { x: (i - (cols - 1) / 2) * p, y: dockY, rot: 0, ch: blank ? '·' : ic, blank, icon: blank ? null : ic, dock: true }; slots.push(s); dockKeys.push(s); }
  return { slots, closed: false, rows: rowSlots, grid: true, cols, phone: { ipad, cols, rows: rows.length, bx0, bx1, top, bot, dockKeys } };
}
// eenvoudige pictogrammen voor de dock-toetsen (eigen tekening; de chatballon is een gewone tekstballon met een hoorn, geen merklogo)
function arcPts(cx, cy, r0, r1, a0, a1, n = 40) { const P = [];
  for (let i = 0; i <= n; i++) { const a = (a0 + (a1 - a0) * i / n) * Math.PI / 180; P.push([cx + r1 * Math.cos(a), cy + r1 * Math.sin(a)]); }
  for (let i = n; i >= 0; i--) { const a = (a0 + (a1 - a0) * i / n) * Math.PI / 180; P.push([cx + r0 * Math.cos(a), cy + r0 * Math.sin(a)]); }
  return P; }
export function iconCS(W, name, T) {
  const CS = W.CrossSection; const c = (r, x = 0, y = 0) => T(T(circ(W, r)).translate([x, y])); const P = (pts) => T(polyCS(W, pts)); const U = (a) => T(CS.union(a));
  const rr = (x0, y0, x1, y1, r) => P(rrPts(x0, y0, x1, y1, r));
  const handset = (k = 1) => { const at = (a, r) => [r * Math.cos(a * Math.PI / 180), r * Math.sin(a * Math.PI / 180)];
    const band = P(arcPts(0, 0, 4.4 * k, 6.8 * k, 105, 255)); const e1 = at(105, 5.6 * k), e2 = at(255, 5.6 * k);
    return T(U([band, c(2.3 * k, e1[0] + 0.6 * k, e1[1]), c(2.3 * k, e2[0] + 0.6 * k, e2[1])]).rotate(45)); };
  if (name === 'hart') return T(new CS([heartPts(1)], 'NonZero'));
  if (name === 'smiley') { const cut = U([c(1.15, -2.4, 2.0), c(1.15, 2.4, 2.0), P(arcPts(0, 0.2, 3.0, 4.5, 205, 335)), c(0.75, 3.75 * Math.cos(205 * Math.PI / 180), 0.2 + 3.75 * Math.sin(205 * Math.PI / 180)), c(0.75, 3.75 * Math.cos(335 * Math.PI / 180), 0.2 + 3.75 * Math.sin(335 * Math.PI / 180))]);
    return T(c(7).subtract(cut)); }
  if (name === 'huisje') return T(P([[-5.8, -6.5], [5.8, -6.5], [5.8, 1.2], [7.8, 1.2], [0, 7.8], [-7.8, 1.2], [-5.8, 1.2]]).subtract(rr(-1.7, -7, 1.7, -1.5, 0.6)));
  if (name === 'telefoon') return handset(1.1);
  if (name === 'chat') return T(U([c(6.8, 0, 0.6), P([[-5.9, -2.6], [-2.0, -5.6], [-7.8, -7.6]])]).subtract(T(handset(0.6).translate([0.2, 0.6]))));
  if (name === 'ster') { const V = []; for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 3.2 : 7.6; V.push([r * Math.cos(a), r * Math.sin(a)]); } return P(V); }
  if (name === 'muziek') { const head = (x, y) => T(T(T(T(circ(W, 1)).scale([2.1, 1.5])).rotate(20)).translate([x, y]));
    return U([T(head(-4.2, -4.6)), T(head(3.6, -3.1)), rr(-2.5, -4.4, -1.3, 5.2, 0.3), rr(5.3, -2.9, 6.5, 6.7, 0.3), P([[-2.5, 4.6], [6.5, 6.1], [6.5, 8.4], [-2.5, 6.9]])]); }
  if (name === 'camera') return T(T(U([rr(-7.6, -5.4, 7.6, 4.2, 1.8), rr(-3.2, 3.2, 2.0, 6.2, 1)]).subtract(c(3.5, 0, -0.7))).add(c(1.8, 0, -0.7)));
  return c(5);
}
// afgeronde rechthoek met per hoek een eigen straal: [linksonder, rechtsonder, rechtsboven, linksboven]
function rrPts(x0, y0, x1, y1, r) {
  const rs = Array.isArray(r) ? r : [r, r, r, r]; const P = [];
  const C = [[x0 + rs[0], y0 + rs[0], 180], [x1 - rs[1], y0 + rs[1], 270], [x1 - rs[2], y1 - rs[2], 0], [x0 + rs[3], y1 - rs[3], 90]];
  C.forEach(([cx, cy, a0], i) => { const rr = Math.max(0.2, rs[i]); for (let j = 0; j <= 16; j++) { const a = (a0 + j * 90 / 16) * Math.PI / 180; P.push([cx + rr * Math.cos(a), cy + rr * Math.sin(a)]); } });
  return P;
}
function gridGeom(W, lay, o, T, keysAll) {
  const { CrossSection } = W; const L = o.layout;
  const FW = o.key + 2 * o.rim; const p = o.key + o.spacing;
  const ks = keysAll; const xs = ks.map((s) => s.x), ys = ks.map((s) => s.y);
  const kx0 = Math.min(...xs), kx1 = Math.max(...xs), ky0 = Math.min(...ys), ky1 = Math.max(...ys);
  const x0 = kx0 - FW / 2, x1 = kx1 + FW / 2, y0 = ky0 - FW / 2, y1 = ky1 + FW / 2;
  const P = (pts) => T(polyCS(W, pts));
  const rr = (a, b, c, d, r) => P(rrPts(a, b, c, d, r));
  const smooth = (cs, r) => T(T(cs.offset(r, 'Round', 2, SEG)).offset(-r, 'Round', 2, SEG));   // holle hoeken rond
  const ease = (cs, r) => T(T(cs.offset(-r, 'Round', 2, SEG)).offset(r, 'Round', 2, SEG));    // bolle hoeken rond
  const slab = (cs, z, h) => T(T(cs.extrude(h)).translate([0, 0, z]));
  const inside = (cs, f) => T(cs.offset(-(f + 0.8), 'Round', 2, SEG));    // binnen de afgeronde bovenrand
  const keyFree = (cs, extra = 0.6) => T(cs.subtract(T(CrossSection.union(ks.map((k) => T(T(rsq(W, FW + 2 * extra, 3)).translate([k.x, k.y])))))));
  const g = { outline: null, tab: null, deco: () => [], roofKey: null, ridge: null, ridgeH: 0, x0, x1, y0, y1 };
  if (L === 'toetsenbord') {
    const pad = 3; let yb = y0, bar = null;
    if (o.spacebar) { const by = ky0 - p; bar = rr(kx0 - o.key / 2, by - o.key / 2, kx1 + o.key / 2, by + o.key / 2, 3); yb = by - FW / 2; }
    g.outline = rr(x0 - pad, yb - pad, x1 + pad, y1 + pad, 7);
    g.tab = { P: [0, y1 + pad - FW / 2], dir: [0, 1] };   // oogje midden boven, waar bij een echt toetsenbord de kabel zit
    if (bar) g.deco = (baseH) => [{ m: T(filletPrism(W, bar, SPACE_H, 1.5, T).translate([0, 0, baseH])), nm: 'Spatiebalk', ex: 4 }];
  } else if (L === 'huisje') {
    const pad = 3, e = 6; const wx0 = x0 - pad, wx1 = x1 + pad, wy0 = y0 - pad, wy1 = y1 + pad;
    const walls = rr(wx0, wy0, wx1, wy1, [4, 4, 1, 1]);
    const Wr = (wx1 - wx0) + 2 * e, cx = (wx0 + wx1) / 2;
    const q = (FW + 6) / Wr; const canKey = q < 0.75;
    const roofH = Math.max(Wr * 0.42, canKey ? (FW + 3) / (1 - q) + 2 : 0, 24);
    const roof = ease(P([[wx0 - e, wy1 - 1], [wx1 + e, wy1 - 1], [cx, wy1 + roofH]]), 2.5);
    const chx = cx + Wr * 0.2; const chim = rr(chx, wy1 + roofH * 0.3, chx + 9, wy1 + roofH * 0.86, 1.5);
    g.outline = smooth(T(CrossSection.union([walls, roof, chim])), 1.5);
    if (canKey && o.centerKey) g.roofKey = { x: cx, y: wy1 + 2.5 + FW / 2, rot: 0, ch: '♥', symbol: true };
    g.tab = { P: [cx, wy1 + roofH - FW / 2], dir: [0, 1] };
    g.deco = (baseH, f) => { let d = T(inside(g.outline, f).intersect(T(rr(wx0 - e - 20, wy1 + 1.2, wx1 + e + 20, wy1 + roofH + 30, 0.5))));
      if (g.roofKey) d = T(d.subtract(T(T(rsq(W, FW + 1.2, 3)).translate([g.roofKey.x, g.roofKey.y]))));
      return [{ m: slab(d, baseH, 1.0), nm: 'Dak', ex: 4 }]; };
  } else if (L === 'gameboy') {
    const pad = 6; const bx0 = Math.min(x0 - pad, -36), bx1 = Math.max(x1 + pad, 36);
    const sw0 = bx1 - bx0 - 2 * pad; const scrH = Math.max(36, Math.min(sw0 * 0.62, 70));
    const sy0 = y1 + 6, sy1 = sy0 + scrH; const top = sy1 + 9, bot = y0 - 12;
    g.outline = rr(bx0, bot, bx1, top, [5, 24, 5, 5]);
    const bezel = rr(bx0 + pad, sy0, bx1 - pad, sy1, [3, 12, 3, 3]);
    const disp = rr(bx0 + pad + 8, sy0 + 7, bx1 - pad - 8, sy1 - 6, 1.5);
    g.tab = { P: [bx0 + 14, top - FW / 2], dir: [0, 1] };
    g.deco = (baseH) => [{ m: slab(T(bezel.subtract(disp)), baseH, 0.8), nm: 'Schermrand', ex: 4 }, { m: slab(disp, baseH, 0.8), nm: 'Scherm', ex: 2 }];
  } else if (L === 'controller') {
    const pad = 4; const rx0 = x0 - pad, rx1 = x1 + pad, ry0 = y0 - pad, ry1 = y1 + pad;
    const rect = rr(rx0, ry0, rx1, ry1, 10);
    const Rg = 26; const lc = [rx0 + 12, ry0 - 15], rc = [rx1 - 12, ry0 - 15];
    const grip = (c, sgn) => T(CrossSection.hull([T(T(circ(W, Rg)).translate(c)), T(T(circ(W, 16)).translate([c[0] + sgn * 14, ry0 + 8]))]));
    g.outline = smooth(T(CrossSection.union([rect, grip(lc, 1), grip(rc, -1)])), 10);
    g.tab = { P: [0, ry1 - FW / 2], dir: [0, 1] };
    g.deco = (baseH) => {
      const dpad = T(CrossSection.union([rr(lc[0] - 10, lc[1] - 3.4, lc[0] + 10, lc[1] + 3.4, 1.2), rr(lc[0] - 3.4, lc[1] - 10, lc[0] + 3.4, lc[1] + 10, 1.2)]));
      const btn = T(CrossSection.union([[0, 7.5], [7.5, 0], [0, -7.5], [-7.5, 0]].map(([dx, dy]) => T(T(circ(W, 3.6)).translate([rc[0] + dx, rc[1] + dy])))));
      return [{ m: slab(keyFree(dpad), baseH, 1.2), nm: 'Kruisknop', ex: 4 }, { m: slab(keyFree(btn), baseH, 1.2), nm: 'Knopjes', ex: 4 }]; };
  } else if (L === 'iphone') {
    // telefoon (of iPad): maat volgt het raster; Dynamic Island (iPad: camera) boven, dockrand om de dock-toetsen, thuisbalk onder
    const ph = lay.phone; const { bx0, bx1, top, bot, ipad } = ph; const bw = bx1 - bx0, bh = top - bot;
    g.outline = rr(bx0, bot, bx1, top, Math.max(6, Math.min(bw, bh) * (ipad ? 0.09 : 0.16)));
    g.tab = { P: [0, top - FW / 2], dir: [0, 1] };
    const iw = Math.min(24, bw * 0.3);
    const cam = ipad ? T(T(circ(W, 1.8)).translate([0, top - 6.5])) : rr(-iw / 2, top - 10.25, iw / 2, top - 4.75, 2.75);
    const home = rr(-bw * 0.16, bot + 3.2, bw * 0.16, bot + 4.8, 0.8);
    g.deco = (baseH) => {
      const d = [{ m: slab(cam, baseH, 1.0), nm: ipad ? 'Camera' : 'Dynamic Island', ex: 4 }, { m: slab(home, baseH, 0.6), nm: 'Thuisbalk', ex: 3 }];
      if (ph.dockKeys.length) { const dk = ph.dockKeys; const dx0 = Math.min(...dk.map((k) => k.x)) - FW / 2 - 2.5, dx1 = Math.max(...dk.map((k) => k.x)) + FW / 2 + 2.5, dy = dk[0].y;
        const frame = keyFree(rr(dx0, dy - FW / 2 - 2.5, dx1, dy + FW / 2 + 2.5, 8));
        d.push({ m: slab(frame, baseH, 0.6), nm: 'Dockrand', ex: 3 }); }
      return d; };
  } else if (L === 'scrabble') {
    const ridgeD = 7; const rx0 = x0 - 2, rx1 = x1 + 2;
    g.outline = rr(rx0, y0 - 2, rx1, y1 + 0.8 + ridgeD, 4);
    g.ridge = rr(rx0, y1 + 0.8, rx1, y1 + 0.8 + ridgeD, 3); g.ridgeH = 9;   // achterrand van het plankje
    g.tab = { P: [kx0, (y0 + y1) / 2], dir: [-1, 0] };
  }
  return g;
}

// ---------- indeling ----------
function layoutSlots(chars, o, round) {
  const p = o.key + o.spacing; const L = o.layout;
  const meedraaien = o.orient === 'meedraaien' || (o.orient === 'auto' && (L === 'boog' || L === 'regenboog'));
  const rotFor = (deg) => (meedraaien ? deg : 0);
  if (LAYOUTS[L] && LAYOUTS[L].grid) return gridSlots(chars, o, L, p);
  if (L === 'test') return { slots: [{ x: 0, y: 0, rot: 0, ch: chars.find((c) => c.trim()) || 'S' }], closed: false };
  if (L === 'lijn' || L === 'tweeregels') {
    let rows = [chars];
    if (L === 'tweeregels') {
      const cut = chars.findIndex((c) => c === '/' || c === '|');
      if (cut >= 0) rows = [chars.slice(0, cut), chars.slice(cut + 1)];
      else { const h = Math.ceil(chars.length / 2); rows = [chars.slice(0, h), chars.slice(h)]; }
      rows = rows.map((r) => { while (r.length && !r[0].trim()) r.shift(); while (r.length && !r[r.length - 1].trim()) r.pop(); return r; });
    }
    const slots = []; const rowSlots = [];
    rows.forEach((r, j) => { const y = (rows.length - 1) * p / 2 - j * p; const rs = []; r.forEach((c, i) => { const s = { x: (i - (r.length - 1) / 2) * p, y, rot: 0, ch: c.trim() ? c : null }; slots.push(s); rs.push(s); }); rowSlots.push(rs); });
    return { slots, closed: false, rows: rowSlots };
  }
  if (L === 'boog' || L === 'regenboog') {
    const A = L === 'regenboog' ? 180 : o.arc; const n = chars.length;
    const make = (R) => chars.map((c, i) => { const phi = -A / 2 + (i + 0.5) * A / n; const a = phi * Math.PI / 180;
      return { x: R * Math.sin(a), y: R * Math.cos(a), rot: rotFor(-phi), ch: c.trim() ? c : null }; });
    return { make, start: n * p / (A * Math.PI / 180), closed: false, arc: A, grow: true };
  }
  // gesloten vormen
  let g = o.gap; if (o.loop) g = Math.max(1, g); if (L === 'hart' && o.loop) g = Math.max(2, g);
  let N = chars.length + g;
  if (L === 'ster' && N % 2) { g++; N++; } // letters precies op de punten en binnenhoeken
  const C = curveSampler(closedCurve(L, N));
  const make = (k) => chars.map((c, i) => { const s = (i + (g + 1) / 2) / N * C.L; const P = C.at(s); const n = C.normal(s);
    return { x: P[0] * k, y: P[1] * k, rot: rotFor(Math.atan2(-n[0], n[1]) * 180 / Math.PI), ch: c.trim() ? c : null }; });
  // middellijn als polygoon op schaal k
  const curve = (k) => { const out = []; const M = 720; for (let i = 0; i < M; i++) { const P = C.at(i / M * C.L); out.push([P[0] * k, P[1] * k]); } return out; };
  const gap = (k) => { const P = C.at(0); return { pos: [P[0] * k, P[1] * k], dir: C.normal(0) }; };
  let sharp = null;
  if (L === 'ster') { const pp = Math.max(5, Math.ceil(N / 2)), ratio = pp >= 7 ? 0.62 : 0.5; const V = [];
    for (let i = 0; i < 2 * pp; i++) { const a = Math.PI / 2 - i * Math.PI / pp; const r = i % 2 ? ratio : 1; V.push([r * Math.cos(a), r * Math.sin(a)]); }
    sharp = (k) => V.map(([x, y]) => [x * k, y * k]); }
  return { make, start: N * p / C.L, closed: true, curve, sharp, gap, grow: true, N, g };
}

const T_ = (trash) => (x) => { if (x) trash.push(x); return x; };
function rsq(W, s, r) { const { CrossSection } = W; const a = CrossSection.square([Math.max(0.01, s - 2 * r), Math.max(0.01, s - 2 * r)], true); const b = a.offset(r, 'Round', 2, SEG); a.delete(); return b; }
function circ(W, r) { return W.CrossSection.circle(r, segs(r)); }
function kshape(W, round, s, r) { return round ? circ(W, s / 2) : rsq(W, s, r); }
function placed(cs, sl, T) { return T(T(cs.rotate(sl.rot)).translate([sl.x, sl.y])); }
function polyCS(W, pts) { return new W.CrossSection([pts], 'Positive').area() > 0 ? new W.CrossSection([pts], 'Positive') : new W.CrossSection([pts.slice().reverse()], 'Positive'); }

function overlaps(W, slots, size, round, onlyLast = false) {
  const T = []; const t = T_(T);
  try {
    const fp = slots.map((s) => placed(t(kshape(W, round, size, 1)), s, t));
    for (let i = 0; i < fp.length; i++) for (let j = i + 1; j < fp.length; j++) {
      if (onlyLast && j !== fp.length - 1) continue;
      const bi = fp[i].bounds(), bj = fp[j].bounds();
      if (bi.max[0] < bj.min[0] || bj.max[0] < bi.min[0] || bi.max[1] < bj.min[1] || bj.max[1] < bi.min[1]) continue;
      const x = t(fp[i].intersect(fp[j])); if (x.area() > 0.01) return true;
    }
    return false;
  } finally { for (const x of T) try { x.delete(); } catch { } }
}

// Prisma met afgeronde bovenrand (kwartcirkel, straal f): de bovenste f mm wordt in laagjes
// opgebouwd en elke rand schuift naar binnen langs de bissectrice van de omtrek (gladde afronding).
export function filletPrism(W, cs0, h, f, T, steps = 8) {
  f = Math.min(f, h - 0.2);
  // holle hoeken eerst rond maken (straal > f), anders lopen de randjes in een scherpe binnenhoek over elkaar
  const rc = Math.max(0, f) + 1;
  const cs = f > 0.05 ? T(T(T(cs0.offset(rc, 'Round', 2, SEG)).offset(-rc, 'Round', 2, SEG)).simplify(0.005)) : T(cs0.simplify(0.005));
  if (!(f > 0.05)) return T(cs.extrude(h));
  // f niet groter dan wat de vorm toelaat (smalle stukken)
  const probe = T(cs.offset(-f * 1.05, 'Round', 2, 24));
  if (probe.isEmpty() || Math.abs(probe.decompose().map((x) => { T(x); return x; }).length - cs.decompose().map((x) => { T(x); return x; }).length) > 0) f = f * 0.5;
  const N = new Map(); const key = (x, y) => Math.round(x * 1e4) + ',' + Math.round(y * 1e4);
  for (const poly of cs.toPolygons()) {
    const n = poly.length;
    for (let i = 0; i < n; i++) {
      const a = poly[(i - 1 + n) % n], b = poly[i], c = poly[(i + 1) % n];
      const e1 = [b[0] - a[0], b[1] - a[1]], e2 = [c[0] - b[0], c[1] - b[1]];
      const l1 = Math.hypot(e1[0], e1[1]) || 1, l2 = Math.hypot(e2[0], e2[1]) || 1;
      const n1 = [-e1[1] / l1, e1[0] / l1], n2 = [-e2[1] / l2, e2[0] / l2];
      let m = [n1[0] + n2[0], n1[1] + n2[1]]; const lm = Math.hypot(m[0], m[1]);
      if (lm < 1e-6) m = n1; else m = [m[0] / lm, m[1] / lm];
      const sc = 1 / Math.max(0.35, m[0] * n1[0] + m[1] * n1[1]);
      N.set(key(b[0], b[1]), [m[0] * sc, m[1] * sc]);
    }
  }
  const low = T(cs.extrude(h - f));
  const top0 = T(T(cs.extrude(f, steps)).translate([0, 0, h - f]));
  const z0 = h - f;
  const top = T(top0.warp((v) => {
    const n = N.get(key(v[0], v[1])); if (!n) return;
    const t = Math.min(1, Math.max(0, (v[2] - z0) / f)); const th = t * Math.PI / 2; const d = f * (1 - Math.cos(th));
    v[0] += n[0] * d; v[1] += n[1] * d; v[2] = z0 + f * Math.sin(th);
  }));
  return T(low.add(top));
}

// ---------- toetsen ----------
// Geprint met de steel naar beneden (rok en steel staan op het bed), de bolle of holle bovenkant komt
// er als laatste op. Alle plafonds binnenin (holte en kruisgat) lopen spits onder 45° toe: geen support nodig.
function capSolid(W, o, round, style, ceil, T, minTop = 0) {
  const { Manifold } = W;
  const R = o.key / 2; const fr = Math.min(1.6, R * 0.15); const taper = 0.3;
  const dish = style === 'schaal' && !o.smooth ? 0.9 : 0; const thick = Math.max(style === 'schaal' ? 2.4 : 1.6, minTop + dish - ceil); const zE = ceil + thick; const hd = o.smooth ? 0 : style === 'bol' ? 1.1 : style === 'vierkant' ? 0.5 : 0;   // glad: bovenkant helemaal vlak
  const pts = [];
  const ring = (delta, z) => {
    if (round) { const r = R - delta; const n = Math.max(24, Math.round(segs(r) * 1.5)); for (let i = 0; i < n; i++) { const a = i / n * 2 * Math.PI; pts.push([r * Math.cos(a), r * Math.sin(a), z]); } }
    else { const A = R - delta, c = Math.max(0.4, (o.layout === 'iphone' ? 4.8 : 4) - delta);   /* iPhone: rondere app-icoon-hoeken */ const a = Math.max(0.01, A - c); const per = 24;
      for (const [sx, sy, a0] of [[1, 1, 0], [-1, 1, 90], [-1, -1, 180], [1, -1, 270]]) for (let i = 0; i <= per; i++) { const ang = (a0 + i * 90 / per) * Math.PI / 180; pts.push([sx * a + c * Math.cos(ang), sy * a + c * Math.sin(ang), z]); } }
  };
  const lift = (delta) => { const r = Math.max(0, R - delta) / R; return hd * (1 - r * r); };
  ring(taper, 0); ring(0, zE - fr);
  for (let i = 1; i <= 12; i++) { const th = i / 12 * Math.PI / 2; const d = fr * (1 - Math.cos(th)); ring(d, zE - fr + fr * Math.sin(th) + lift(d)); }
  if (hd > 0) { for (let i = 1; i <= 10; i++) { const d = fr + (R - fr - 2.5) * i / 10; ring(d, zE + lift(d)); } pts.push([0, 0, zE + hd]); }
  let outer = T(Manifold.hull(pts));
  if (dish > 0) {
    const a = R - fr - 0.6, dd = dish; const Rs = (a * a + dd * dd) / (2 * dd);
    outer = T(outer.subtract(T(T(Manifold.sphere(Rs, 256)).translate([0, 0, zE - dd + Rs]))));
  }
  return { outer, zTop: zE + hd };
}

// ---------- hoofdfunctie ----------
export function buildClicker(W, font, opts = {}) {
  const o = { ...DEFAULTS, ...opts };
  if (o.layout === 'scrabble') o.upper = true;   // scrabble-tegels hebben altijd hoofdletters
  const { CrossSection, Manifold } = W;
  const trash = []; const T = T_(trash);
  const sw = SWITCHES[o.sw] || SWITCHES.mx;
  const warn = [];
  const LD = LAYOUTS[o.layout]; if (!LD) throw new Error('Onbekende vorm: ' + o.layout);
  try {
    const chars = splitName(o.name, o.upper).filter((c) => !(o.layout !== 'tweeregels' && (c === '/' || c === '|')));
    const letters = chars.filter((c) => c.trim() && c !== '/' && c !== '|');
    if (!letters.length) throw new Error('Typ eerst een naam.');
    if (letters.length > 24) throw new Error('Maximaal 24 letters, anders wordt hij te groot voor het printbed.');

    const style = o.capStyle === 'auto' ? (LD.round ? 'bol' : 'vierkant') : o.capStyle;
    const round = style !== 'vierkant';
    // rok moet rond het schakelaarhuis passen (vak in de toets 16 × 16 mm)
    const ks0 = keySizes(round, o.collar); const minKey = ks0.min;
    if (!o.key) o.key = ks0.def;
    if (o.key < minKey) { warn.push(`Toetsmaat verhoogd naar ${String(minKey).replace('.', ',')} mm, anders past de rok niet om de schakelaar.`); o.key = minKey; }
    const isCenterLayout = ['cirkel', 'hart', 'ster', 'wolk', 'bloem'].includes(o.layout);

    // --- indeling ---
    const lay = layoutSlots(chars, o, round);
    let slots = lay.slots, scale = null;
    if (lay.grow) {
      scale = lay.start; let ok = false;
      for (let it = 0; it < 120; it++) { slots = lay.make(scale); if (!overlaps(W, slots.filter((s) => s.ch), o.key + Math.min(o.spacing, 0.8), round)) { ok = true; break; } scale *= 1.02; }
      if (!ok) warn.push('Toetsen raken elkaar nog; maak de ruimte tussen toetsen groter.');
      // ster: iets groter maken tot de hartjestoets in het midden past
      if (ok && o.layout === 'ster' && o.centerKey) for (let it = 0; it < 40; it++) {
        const ks = slots.filter((q) => q.ch); const c = { x: 0, y: ks.reduce((a, k) => a + k.y, 0) / ks.length, rot: 0 };
        if (!overlaps(W, [...ks, c], o.key + 4, round, true)) break; scale *= 1.02; slots = lay.make(scale);
      }
    }
    const keys = slots.filter((s) => s.ch);
    let center = null;
    if (lay.closed && o.centerKey && isCenterLayout && (LD.fill === 'vol' || o.fill)) {
      const cx = keys.reduce((s, k) => s + k.x, 0) / keys.length, cy = keys.reduce((s, k) => s + k.y, 0) / keys.length;
      const c = { x: cx, y: o.layout === 'hart' ? cy + 3 : cy, rot: 0, ch: '♥', symbol: true };
      if (!overlaps(W, [...keys, c], o.key + 4, round, true)) center = c; else warn.push('Geen plek voor de hartjestoets in het midden.');
    }
    let gridG = null;
    if (lay.grid) { gridG = gridGeom(W, lay, o, T, keys); if (gridG.roofKey) center = gridG.roofKey; }
    const allKeys = center ? [...keys, center] : keys;

    // --- voet: omtrek (2D) ---
    const FW = o.key + 2 * o.rim; const fr = Math.min(o.rim + 2, FW / 2 - 0.1);
    const fps = allKeys.map((k) => placed(T(kshape(W, round, FW, fr)), k, T));
    const parts = [...fps];
    let outlineFull = null;    // buitenomtrek (voor oogje en vulling)
    let bandOuterExtra = 0;
    const L = o.layout;
    if (lay.closed) {
      const R0 = scale;
      if (L === 'cirkel' || L === 'krans') {
        bandOuterExtra = L === 'krans' ? 9 : 0;
        const Rk = Math.hypot(keys[0].x, keys[0].y);
        const ring = T(T(circ(W, Rk + FW / 2 + bandOuterExtra)).subtract(T(circ(W, Rk - FW / 2))));
        parts.push(ring); outlineFull = T(circ(W, Rk + FW / 2 + bandOuterExtra));
      } else if (L === 'hart' || L === 'ster') {
        const cur = T(polyCS(W, L === 'ster' ? lay.sharp(R0) : lay.curve(R0)));
        // ster: spitse punten (verstek) en daarna licht afgerond, zodat het echt een ster blijft
        const join = L === 'ster' ? 'Miter' : 'Round';
        let outer = T(cur.offset(FW / 2, join, 2.6, SEG)); let inner = T(cur.offset(-FW / 2, join, 2.6, SEG));
        if (L === 'ster') { outer = T(T(outer.offset(-5, 'Round', 2, SEG)).offset(5, 'Round', 2, SEG)); inner = T(T(inner.offset(-3, 'Round', 2, SEG)).offset(3, 'Round', 2, SEG)); }
        parts.push(LD.fill === 'vol' ? outer : T(outer.subtract(inner))); outlineFull = outer;
      } else if (L === 'bloem') {
        // blaadjes: een grote cirkel per plek (ook de lege), plus het hart van de bloem; holle hoekjes afronden
        const petals = slots.map((s) => T(T(circ(W, FW / 2 + 4)).translate([s.x * 1.05, s.y * 1.05])));
        const gp = lay.gap(R0).pos; petals.push(T(T(circ(W, FW / 2 + 4)).translate([gp[0] * 1.05, gp[1] * 1.05])));
        const Rk = Math.hypot(keys[0].x, keys[0].y);
        petals.push(circ(W, Rk)); T(petals[petals.length - 1]);
        const u = T(CrossSection.union(petals));
        outlineFull = T(T(u.offset(2.5, 'Round', 2, SEG)).offset(-2.5, 'Round', 2, SEG)); parts.push(outlineFull);
      } else if (L === 'wolk') {
        const bumps = []; slots.forEach((s, i) => bumps.push(T(T(circ(W, FW / 2 + (i % 2 ? 2 : 5))).translate([s.x * 1.04, s.y * 1.04]))));
        const gp = lay.gap(R0).pos; bumps.push(T(T(circ(W, FW / 2 + 4)).translate(gp)));
        bumps.push(T(polyCS(W, lay.curve(R0))));
        const u = T(CrossSection.union(bumps));
        outlineFull = T(T(u.offset(3, 'Round', 2, SEG)).offset(-3, 'Round', 2, SEG)); parts.push(outlineFull);
      }
    } else if (L === 'boog' || L === 'regenboog') {
      const R = Math.hypot(keys[0].x, keys[0].y); const A = lay.arc * Math.PI / 180;
      const ann = T(T(circ(W, R + FW / 2)).subtract(T(circ(W, R - FW / 2))));
      // wig van -A/2 tot A/2 rond de y-as (met de klok mee vanaf boven), ruim
      const wp = [[0, 0]]; for (let i = 0; i <= 64; i++) { const a = -A / 2 + i / 64 * A; wp.push([2 * R * Math.sin(a) * 1.5, 2 * R * Math.cos(a) * 1.5]); }
      const wedge = T(polyCS(W, wp));
      parts.push(T(ann.intersect(wedge)));
      for (const sgn of [-1, 1]) { const a = sgn * A / 2; parts.push(T(T(circ(W, FW / 2)).translate([R * Math.sin(a), R * Math.cos(a)]))); }
      if (L === 'regenboog' && o.stand) {
        // voetbalk onder de uiteinden, waarmee hij in de standaard staat
        const u0 = T(CrossSection.union(parts)); const b = u0.bounds();
        // balk van onder de standaard tot halverwege de laatste toetsen: geen inkepingen bij de uiteinden
        const yEnd = Math.min(keys[0].y, keys[keys.length - 1].y);
        const barW = b.max[0] - b.min[0], y0 = b.min[1] - 12, y1 = yEnd;
        parts.push(T(T(T(rsq(W, 10, 0.6)).scale([barW / 10, (y1 - y0) / 10])).translate([(b.min[0] + b.max[0]) / 2, (y0 + y1) / 2])));
      }
    } else if (lay.grid) {
      parts.push(gridG.outline); outlineFull = gridG.outline;
    } else if (L === 'lijn' || L === 'tweeregels') {
      for (const rs of lay.rows) if (rs.length) {
        const a = T(kshape(W, round, FW, fr)); const first = rs[0], last = rs[rs.length - 1];
        parts.push(T(CrossSection.hull([T(a.translate([first.x, first.y])), T(a.translate([last.x, last.y]))])));
      }
    }
    // oogje: los lipje buiten tegen de rand, nooit in de band
    let tab = null, tabHole = null;
    if (o.loop && L !== 'test' && !(L === 'regenboog' && o.stand)) {
      let P, dir;
      if (lay.closed) { const gq = lay.gap(scale); P = gq.pos; dir = gq.dir; }
      else { const f = slots[0]; const s2 = slots[1] || { x: f.x + 1, y: f.y }; const d = [f.x - s2.x, f.y - s2.y]; const l = Math.hypot(d[0], d[1]) || 1; dir = [d[0] / l, d[1] / l]; P = [f.x, f.y]; if (L === 'tweeregels') dir = [-1, 0];
        if (L === 'lijn') { const span = Math.abs(slots[slots.length - 1].x - f.x) + FW; if (span + 22 > 266) dir = [0, 1]; } }   // lange regel: oogje boven de eerste letter, anders past hij niet op het bed
      if (gridG && gridG.tab) { P = gridG.tab.P; dir = gridG.tab.dir; }
      const body = T(CrossSection.union(parts));
      let ok = false;
      for (let off = FW / 2 + bandOuterExtra + 2; off <= FW / 2 + bandOuterExtra + 40 && !ok; off += 0.5) {
        const C = [P[0] + dir[0] * off, P[1] + dir[1] * off];
        const zone = T(T(circ(W, 3 + 1.8)).translate(C));
        if (T(zone.intersect(body)).area() < 0.01) {
          const disk = T(T(circ(W, 6.2)).translate(C));
          const neckP = [P[0] + dir[0] * (off - 8), P[1] + dir[1] * (off - 8)];
          tab = T(CrossSection.hull([disk, T(T(circ(W, 5)).translate(neckP))]));
          tabHole = T(T(circ(W, 3)).translate(C)); ok = true;
        }
      }
      if (!ok) warn.push('Geen plek voor het oogje gevonden.');
    }
    if (tab) parts.push(tab); // lipje hoort bij de omtrek: één gladde, afgeronde rand
    const ring = T(CrossSection.union(parts));
    const baseH = o.floor + sw.below;
    const f = o.fillet;
    let base = filletPrism(W, ring, baseH, f, T);
    if (gridG && gridG.ridge) base = T(base.add(filletPrism(W, gridG.ridge, baseH + gridG.ridgeH, Math.max(f, 1), T)));
    let fillInfo = null;
    if (lay.closed && outlineFull) {
      if (LD.fill === 'verdiept' && o.fill && !center) { base = T(base.add(filletPrism(W, outlineFull, baseH, f, T))); fillInfo = 'vol'; }
      else if (LD.fill === 'verdiept' && o.fill) { const fh = baseH - 2; base = T(base.add(filletPrism(W, outlineFull, fh, Math.min(f, 1), T))); fillInfo = 'verdiept'; }
    }
    // vakken
    const holes = [];
    const cut = o.cut + o.holeTol, cav = sw.cavity + o.holeTol;
    for (const k of allKeys) {
      const plateHole = T(T(T(CrossSection.square([cut, cut], true)).extrude(o.plateT + 2)).translate([0, 0, baseH - o.plateT - 0.5]));
      const cavity = T(T(T(CrossSection.square([cav, cav], true)).extrude(baseH - o.plateT - o.floor)).translate([0, 0, o.floor]));
      let h = T(plateHole.add(cavity));
      if (o.pushHole) h = T(h.add(T(T(Manifold.cylinder(o.floor + 2, 4, 4, 64)).translate([0, 0, -1]))));
      holes.push(T(T(h.rotate([0, 0, k.rot])).translate([k.x, k.y, 0])));
    }
    if (tabHole) holes.push(T(T(tabHole.extrude(baseH + 2)).translate([0, 0, -1])));
    base = T(base.subtract(T(Manifold.union(holes))));

    // kraag: per schakelaar een rand die tot net boven de onderkant van de toetsrok komt (verbergt de schakelaar)
    const C = COLLAR; const collarH = sw.housTop + C.overlap + C.chamfer;   // 8,1 mm boven de voet; de rok overlapt 1,2 mm in rust en 5,2 mm ingedrukt
    let collarIn = null, collarOutCS = null, skirtIn = null, colOne = null;
    if (o.collar) {
      const inS = C.hous + 2 * C.clr, inR = C.housR + C.clr;
      collarIn = T(rsq(W, inS, inR));
      if (round) { const Rin = (inS / 2 - inR) * Math.SQRT2 + inR; collarOutCS = T(circ(W, Rin + 1.0)); skirtIn = T(circ(W, Rin + 1.0 + C.skirtClr)); }
      else { collarOutCS = T(rsq(W, inS + 2 * C.wall, inR + C.wall)); skirtIn = T(rsq(W, inS + 2 * C.wall + 2 * C.skirtClr, inR + C.wall + C.skirtClr)); }
      const topCS = T(collarOutCS.offset(-C.chamfer, 'Round', 2, SEG));
      const col = T(T(T(T(collarOutCS.extrude(collarH - C.chamfer + 0.01)).translate([0, 0, baseH - 0.01]))
        .add(T(Manifold.hull([T(T(collarOutCS.extrude(0.01)).translate([0, 0, baseH + collarH - C.chamfer - 0.01])), T(T(topCS.extrude(0.01)).translate([0, 0, baseH + collarH - 0.01]))]))))
        .subtract(T(T(collarIn.extrude(collarH + 2)).translate([0, 0, baseH - 1]))));
      colOne = col;
      base = T(base.add(T(Manifold.union(allKeys.map((k) => T(T(col.rotate([0, 0, k.rot])).translate([k.x, k.y, 0])))))));
    }

    // krans: hulstblaadjes en besjes op de buitenrand
    let decoLeaves = null, decoBerries = null;
    if (L === 'krans') {
      const Rk = Math.hypot(keys[0].x, keys[0].y); const rr = Rk + FW / 2 + 4.2; const N = lay.N;
      const leaf = (() => { const pts = []; for (let i = 0; i < 160; i++) { const t = i / 160 * 2 * Math.PI; pts.push([6.2 * Math.cos(t), 2.7 * Math.sin(t)]); }
        let e = T(polyCS(W, pts)); const bites = [];
        for (const sx of [-3.4, 0, 3.4]) for (const sy of [-1, 1]) bites.push(T(T(circ(W, 1.35)).translate([sx, sy * 3.25])));
        e = T(e.subtract(T(CrossSection.union(bites))));
        return T(T(e.offset(0.25, 'Round', 2, 24)).offset(-0.25, 'Round', 2, 24)); })();
      const lv = [], bs = [];
      for (let i = 0; i < N; i++) {
        const phi = (i + 0.5 + (lay.g + 1) / 2) / N * 360; if (o.loop && Math.abs(((phi % 360) + 360) % 360) < 20) continue;
        const a = phi * Math.PI / 180; const C = [rr * Math.sin(a), rr * Math.cos(a)];
        for (const sg of [-1, 1]) { const l = T(T(T(leaf.rotate(sg * 14)).translate([sg * 6.2, 0])).rotate(-phi)); lv.push(T(l.translate(C))); }
        for (const [dx, dy] of [[0, 1.6], [-1.5, -0.8], [1.5, -0.8]]) bs.push(T(T(circ(W, 1.3)).translate([C[0] + dx, C[1] + dy])));
      }
      const B = T(CrossSection.union(bs));
      const Lv = T(T(CrossSection.union(lv)).subtract(B));
      const lim = T(circ(W, Rk + FW / 2 + bandOuterExtra - f - 0.3)).subtract(T(circ(W, Rk + o.key / 2 + 0.6))); T(lim);
      const Lc = T(Lv.intersect(lim)), Bc = T(B.intersect(lim));
      decoLeaves = T(T(Lc.extrude(1.0)).translate([0, 0, baseH]));
      decoBerries = T(T(Bc.extrude(1.4)).translate([0, 0, baseH]));
    }

    // rastervormen: vaste versiering in eigen kleur (spatiebalk, scherm, dak, kruisknop)
    const extras = gridG ? gridG.deco(baseH, f) : [];

    // regenboog-standaard (los onderdeel): blok met een schuine sleuf waar de voetbalk in staat
    let standM = null;
    if (L === 'regenboog' && o.stand) {
      const bb0 = base.boundingBox(); const len = bb0.max[0] - bb0.min[0] + 10, depth = 34, hgt = 15, tilt = 12;
      const blk = filletPrism(W, T(T(CrossSection.square([len - 8, depth - 8], true)).offset(4, 'Round', 2, SEG)), hgt, 2, T);
      const slotW = baseH + 0.5, slotD = 10;
      const slot = T(T(T(T(Manifold.cube([len - 8, slotW, slotD + 20], true)).translate([0, 0, (slotD + 20) / 2])).rotate([-tilt, 0, 0])).translate([0, 2, hgt - slotD]));
      standM = T(blk.subtract(slot));
    }

    // --- toetsen ---
    const skirtGap = sw.housTop;                 // onderkant rok/steel in rust = bovenkant schakelaarhuis
    const stemTopL = sw.stemTop - skirtGap;      // 3,6 mm
    const socketD = Math.min(3.6, stemTopL);
    const ceil = sw.housTop + sw.travel + 0.4 - skirtGap;   // 4,4 mm: plafond vrij van het huis bij indrukken
    // holte onder de toets, helemaal zelfdragend bij printen met de steel omlaag:
    // rechte rok tot cavZ, daarboven loopt het plafond onder 45° naar binnen; de steel loopt vanaf flareZ
    // onder 45° naar buiten. Waar die twee schuine vlakken elkaar raken ontstaat een spitse nok: geen plat plafond.
    const flareZ = sw.travel + 0.1;   // 4,1 mm: net boven de 4 mm slag
    const slab = (cs, z0, h) => T(T(cs.extrude(h)).translate([0, 0, z0]));
    const H = 7.5, HF = 20;   // H: hoogte van de schuine holte-afschuining; HF: steel-uitloop (ruim boven de toets)
    let cavity, roundCav = false;
    if (o.collar) {
      // rok valt over de kraag: plafond boven de kraag moet bij indrukken nog 0,5 mm vrij blijven
      const cavZ = (collarH - sw.housTop) + sw.travel + C.topClr - (C.skirtClr + C.chamfer);   // 5,95 mm boven de onderkant van de rok
      roundCav = round;
      const base0 = slab(skirtIn, -1, cavZ + 1);
      if (round) { const Rs = skirtIn.bounds().max[0];
        cavity = T(base0.add(T(Manifold.hull([slab(T(circ(W, Rs)), cavZ - 0.01, 0.01), slab(T(circ(W, Rs - H)), cavZ + H - 0.01, 0.01)])))); }
      else { const sb = skirtIn.bounds(); const side = sb.max[0] - sb.min[0], rr = C.housR + C.clr + C.wall + C.skirtClr;
        const offSq = (t) => { const sd = side - 2 * t, r2 = rr - t; return r2 > 0.05 ? T(rsq(W, sd, r2)) : T(CrossSection.square([sd, sd], true)); };
        cavity = T(base0.add(T(Manifold.hull([slab(offSq(0), cavZ - 0.01, 0.01), slab(offSq(rr), cavZ + rr - 0.01, 0.01), slab(offSq(H), cavZ + H - 0.01, 0.01)])))); }
    } else {
      // zonder kraag: vak 16 × 16 mm, plafond vanaf 2,6 mm onder 45° naar binnen
      const cavS = 16, cavR = 2.5, cavZ = ceil - 1.8;
      const offSq = (side, r, t) => { const sd = side - 2 * t, rr = r - t; return rr > 0.05 ? T(rsq(W, sd, rr)) : T(CrossSection.square([sd, sd], true)); };
      cavity = T(T(slab(T(rsq(W, cavS, cavR)), -1, cavZ + 1)).add(T(Manifold.hull([
        slab(offSq(cavS, cavR, 0), cavZ - 0.01, 0.01), slab(offSq(cavS, cavR, cavR), cavZ + cavR - 0.01, 0.01), slab(offSq(cavS, cavR, 7), cavZ + 7 - 0.01, 0.01)]))));
    }
    // steel: Ø5,5, onderrand 0,3 mm afgeschuind (olifantspoot); vanaf flareZ loopt hij onder 45° uit
    // (kegel bij een ronde holte, vierkante piramide bij een vierkante holte)
    const postR = 2.75, postFoot = 0.3, pA = 2 * postR / Math.SQRT2 - 0.02;
    const flare = roundCav ? T(Manifold.cylinder(HF, postR - 0.02, postR - 0.02 + HF, 96).translate([0, 0, flareZ]))
      : T(Manifold.hull([slab(T(CrossSection.square([pA, pA], true)), flareZ, 0.01), slab(T(CrossSection.square([pA + 2 * HF, pA + 2 * HF], true)), flareZ + HF, 0.01)]));
    const post = T(T(Manifold.hull([T(Manifold.cylinder(0.01, postR - postFoot, postR - postFoot, 64)), T(T(Manifold.cylinder(flareZ + 0.2 - postFoot, postR, postR, 64)).translate([0, 0, postFoot]))])).add(flare));
    const voidM = T(cavity.subtract(post));
    const ridge = voidM.boundingBox().max[2];
    const { outer, zTop } = capSolid(W, o, round, style, ceil, T, ridge + Math.max(Math.min(o.inlay, 1.2), 0.8) + 0.5);
    const armL = 4.0 + o.stemTol, armW = 1.2 + o.stemTol;
    const crossCS = T(CrossSection.union([T(CrossSection.square([armL, armW], true)), T(CrossSection.square([armW, armL], true))]));
    // kruisgat: volle 3,6 mm diep, met daarboven een 45°-zadeldak per arm (spits plafond, zelfdragend)
    // kruisgat: volle 3,6 mm diep; daarboven per arm een spits zadeldak onder 60° (ruim boven Orca's 30°-drempel,
    // ook voor kleine smalle gaatjes) en aan de mond een afschuining van 0,35 mm, ook onder 60°.
    // Gebouwd als bolle romp van punten: de nok is een echte lijn, dus er is nergens een plat vlakje.
    const roofA = 60 * Math.PI / 180, rh = (armW / 2) * Math.tan(roofA), ch = 0.35, chH = ch * Math.tan(roofA);
    const rect = (lx, ly, z) => [[-lx / 2, -ly / 2, z], [lx / 2, -ly / 2, z], [lx / 2, ly / 2, z], [-lx / 2, ly / 2, z]];
    const arm = (rotZ) => {
      const box = T(T(Manifold.cube([armL, armW, socketD + 1], true)).translate([0, 0, (socketD + 1) / 2 - 1]));
      const roof = T(Manifold.hull([...rect(armL, armW, socketD - 0.2), ...rect(armL, armW, socketD), [-armL / 2, 0, socketD + rh], [armL / 2, 0, socketD + rh]]));
      const mouth = T(Manifold.hull([...rect(armL + 2 * ch, armW + 2 * ch, -1), ...rect(armL + 2 * ch, armW + 2 * ch, 0), ...rect(armL, armW, chH)]));
      let a = T(T(box.add(roof)).add(mouth)); if (rotZ) a = T(a.rotate([0, 0, rotZ])); return a;
    };
    const cross = T(arm(0).add(arm(90)));
    const capShell = T(T(outer.subtract(voidM)).subtract(cross));

    // letters
    const em = 100; const glyphs = new Map(); const missing = [];
    for (const c of new Set(letters)) { const g = glyphContours(font, c, em); if (!g || !g.length) missing.push(c); else glyphs.set(c, g); }
    if (missing.length) throw new Error('Dit lettertype kent deze teken(s) niet: ' + missing.join(' ') + '. Kies een ander lettertype.');
    let yMin = 1e9, yMax = -1e9, wMax = 0;
    for (const g of glyphs.values()) { const b = bboxOf(g); yMin = Math.min(yMin, b.min[1]); yMax = Math.max(yMax, b.max[1]); wMax = Math.max(wMax, b.max[0] - b.min[0]); }
    const usable = round ? (o.key - 6) * 0.86 : o.key - 6;
    let s = o.textH / (yMax - yMin);
    if (o.layout === 'scrabble') s = Math.min(s, 10.5 / (yMax - yMin));   // ruimte voor het puntengetal
    if (s * (yMax - yMin) > usable) s = usable / (yMax - yMin);
    if (s * wMax > usable) { s = usable / wMax; warn.push('Letters iets kleiner gemaakt zodat de breedste letter past.'); }
    const yMid = (yMin + yMax) / 2;
    const face = T(round ? circ(W, o.key / 2 - 2.6) : rsq(W, o.key - 5, o.layout === 'iphone' ? 3.3 : 2.5));
    // scrabble: puntengetal rechtsonder op de tegel
    const digitCS = (str, h) => { let x = 0; const polys = [];
      for (const ch of str) { const gg = glyphContours(font, ch, em); if (!gg) return null; const b = bboxOf(gg); for (const q of gg) polys.push(q.map(([a, c]) => [a - b.min[0] + x, c])); x += (b.max[0] - b.min[0]) + 8; }
      const cs = T(new CrossSection(polys, 'NonZero')); const bb = cs.bounds(); const k = h / (bb.max[1] - bb.min[1]);
      return T(T(cs.translate([-(bb.min[0] + bb.max[0]) / 2, -(bb.min[1] + bb.max[1]) / 2])).scale([k, k])); };
    const letterCS = (c, pts, icon) => {
      if (icon) { const ic = iconCS(W, icon, T); const b = ic.bounds(); const k = (o.key - 9) / Math.max(b.max[0] - b.min[0], b.max[1] - b.min[1]);
        return T(T(T(ic.translate([-(b.min[0] + b.max[0]) / 2, -(b.min[1] + b.max[1]) / 2])).scale([k, k])).intersect(face)); }
      if (pts) { const dcs = digitCS(String(pts), 4.6); const g0 = glyphs.get(c); const b = bboxOf(g0); const half = (o.key - 5) / 2;
        const lcs = T(T(T(new CrossSection(g0, 'NonZero')).translate([-(b.min[0] + b.max[0]) / 2, -yMid])).scale([s, s]));
        const parts2 = [T(lcs.translate([-1.3, 1.1]))];
        if (dcs) { const db = dcs.bounds(); parts2.push(T(dcs.translate([half - 1.0 - db.max[0], -half + 1.0 - db.min[1]]))); }
        return T(T(T(CrossSection.union(parts2)).simplify(0.005)).intersect(face)); }
      if (c === '♥') { const hp = T(new CrossSection([heartPts(1)], 'NonZero')); const b = hp.bounds(); const k = (o.key - 9) / Math.max(b.max[0] - b.min[0], b.max[1] - b.min[1]);
        return T(T(T(hp.translate([-(b.min[0] + b.max[0]) / 2, -(b.min[1] + b.max[1]) / 2])).scale([k, k])).intersect(face)); }
      const g = glyphs.get(c); const b = bboxOf(g);
      let cs = T(new CrossSection(g, 'NonZero'));
      cs = T(T(cs.translate([-(b.min[0] + b.max[0]) / 2, -yMid])).scale([s, s]));
      return T(T(cs.simplify(0.005)).intersect(face));
    };
    // bovenschil van de toets (volgt de bolling): buitenvorm min dezelfde vorm iets lager
    const d = Math.min(o.inlay, 1.2);
    const lowTop = T(outer.translate([0, 0, -d])), lowEng = T(outer.translate([0, 0, -0.8]));
    const caps = []; const thin = []; const tpl = [];
    allKeys.forEach((k, i) => {
      const Lt = k.blank ? null : letterCS(k.ch, k.points, k.icon);
      if (o.smooth) { tpl.push(Lt ? Lt.toPolygons() : []); }   // glad: letter alleen voor het Omni-printvel, niet in de toets
      const Lcs = o.smooth ? null : Lt;
      const isl = !Lcs ? [] : Lcs.decompose().filter((p) => { trash.push(p); return p.area() > 0.3; });
      const Lc = isl.length ? T(CrossSection.union(isl)) : null;
      if (Lc) { const sh = T(Lc.offset(-0.25, 'Round', 2, 16)); const n0 = isl.length; const n1 = sh.decompose().map((p) => { trash.push(p); return p; }).length; if (n1 < n0 || sh.isEmpty()) thin.push(k.ch); }
      let body = capShell, letter = null;
      if (Lc) {
        const prism = T(T(Lc.extrude(zTop + 2)).translate([0, 0, -0.5]));
        // snijvorm = letterprisma boven de verlaagde bovenkant (steekt boven de toets uit: geen samenvallende vlakken)
        if (o.label === 'gegraveerd') body = T(capShell.subtract(T(prism.subtract(lowEng))));
        else { const cutter = T(prism.subtract(lowTop)); letter = T(capShell.intersect(cutter)); body = T(capShell.subtract(cutter)); }
      }
      caps.push({ ch: k.ch, slot: k, body, letter, symbol: !!k.symbol, blank: !!k.blank, icon: k.icon || null, nIslands: isl.length });
    });
    if (thin.length) warn.push('Dunne lijntjes (< 0,5 mm) in: ' + [...new Set(thin)].join(' ') + '. Maak de letters groter.');

    // --- in elkaar (3D-beeld) ---
    const pz = -sw.travel * Math.max(0, Math.min(1, o.press || 0));   // alleen voor het beeld: ingedrukt
    const assembled = caps.map((c) => { const pl = (m) => T(T(T(m.rotate([0, 0, c.slot.rot])).translate([c.slot.x, c.slot.y, baseH + skirtGap + pz]))); return { body: pl(c.body), letter: c.letter ? pl(c.letter) : null }; });
    const swParts = allKeys.map((k) => {
      const hous = T(Manifold.hull([T(T(T(rsq(W, COLLAR.hous, COLLAR.housR)).extrude(1.5)).translate([0, 0, baseH])), T(T(T(rsq(W, 11.4, 1.5)).extrude(0.5)).translate([0, 0, baseH + sw.housTop - 0.5]))]));
      const st = T(T(crossCS.extrude(sw.stemTop - sw.housTop)).translate([0, 0, baseH + sw.housTop + pz]));
      return T(T(T(hous.add(st)).rotate([0, 0, k.rot])).translate([k.x, k.y, 0]));
    });
    const switchesM = T(Manifold.union(swParts));

    // --- printplaat: voet, (standaard), toetsen met de steel omlaag in een raster ---
    const bed = 270, margin = 5, g = 4;
    const bb = base.boundingBox(); const bw = bb.max[0] - bb.min[0], bh = bb.max[1] - bb.min[1];
    const baseP = T(base.translate([-(bb.min[0] + bb.max[0]) / 2, -bb.min[1], 0]));
    const decoP = [decoLeaves, decoBerries].map((m) => (m ? T(m.translate([-(bb.min[0] + bb.max[0]) / 2, -bb.min[1], 0])) : null));
    const extrasP = extras.map((e) => ({ ...e, m: T(e.m.translate([-(bb.min[0] + bb.max[0]) / 2, -bb.min[1], 0])) }));
    let y = -g; let standP = null;
    if (standM) { const sb = standM.boundingBox(); standP = T(standM.translate([-(sb.min[0] + sb.max[0]) / 2, y - sb.max[1], 0])); y -= (sb.max[1] - sb.min[1]) + g; }
    const cell = o.key + g;
    // A: toetsen in rijen onder de voet; B (als A niet past): toetsen in kolommen rechts naast de voet
    const placeA = () => { let cols = Math.max(1, Math.min(Math.floor((bed - 2 * margin + g) / cell), Math.max(Math.floor((bw + g) / cell), Math.ceil(caps.length / 3))));
      return caps.map((c, i) => { const col = i % cols, row = Math.floor(i / cols); const rowN = Math.min(cols, caps.length - row * cols);
        return [(col - (rowN - 1) / 2) * cell, y - o.key / 2 - row * cell]; }); };
    const placeB = () => { const x0 = bw / 2 + g + o.key / 2, top = bh - o.key / 2; const rows = Math.max(1, Math.floor((Math.max(bh, bed - 2 * margin) + g) / cell));
      return caps.map((c, i) => [x0 + Math.floor(i / rows) * cell, top - (i % rows) * cell]); };
    const span = (pos) => { let a = [1e9, 1e9], b2 = [-1e9, -1e9]; const add = (x0, y0, x1, y1) => { a = [Math.min(a[0], x0), Math.min(a[1], y0)]; b2 = [Math.max(b2[0], x1), Math.max(b2[1], y1)]; };
      add(-bw / 2, 0, bw / 2, bh); if (standP) { const sb = standP.boundingBox(); add(sb.min[0], sb.min[1], sb.max[0], sb.max[1]); }
      pos.forEach(([x, yy]) => add(x - o.key / 2, yy - o.key / 2, x + o.key / 2, yy + o.key / 2)); return Math.max(b2[0] - a[0], b2[1] - a[1]); };
    let pos = placeA(); if (span(pos) > bed - 2) { const pB = placeB(); if (span(pB) < span(pos)) pos = pB; }
    const printed = caps.map((c, i) => { const [x, yy] = pos[i]; return { body: T(c.body.translate([x, yy, 0])), letter: c.letter ? T(c.letter.translate([x, yy, 0])) : null }; });
    let mn = [1e9, 1e9], mx = [-1e9, -1e9];
    const acc = (m) => { if (!m) return; const b = m.boundingBox(); mn = [Math.min(mn[0], b.min[0]), Math.min(mn[1], b.min[1])]; mx = [Math.max(mx[0], b.max[0]), Math.max(mx[1], b.max[1])]; };
    acc(baseP); acc(standP); printed.forEach((p) => acc(p.body));
    const dx = bed / 2 - (mn[0] + mx[0]) / 2, dy = bed / 2 - (mn[1] + mx[1]) / 2;
    const mv = (m) => (m ? T(m.translate([dx, dy, 0])) : null);
    const fitsBed = (mx[0] - mn[0]) <= bed - 2 && (mx[1] - mn[1]) <= bed - 2;
    if (!fitsBed) warn.push('Past niet in één keer op het printbed (270 × 270 mm): print de voet en de toetsen apart.');
    const fitsBase = bw <= bed - 2 && bh <= bed - 2;

    // --- Omni: mal (jig) met vakjes waar de losse gladde toetsen rechtop in staan, en het printvel met de letters ---
    let jigM = null, omni = null;
    if (o.smooth) {
      const n = caps.length, cols = Math.max(1, Math.min(n, Math.ceil(Math.sqrt(n * 1.4)))), rows = Math.ceil(n / cols);
      const P = o.key + 2 * o.jigClr, pitch = P + 3, m0 = 6, JT = 5, depth = 3.2;
      const JW = cols * pitch - 3 + 2 * m0, JH = rows * pitch - 3 + 2 * m0;
      const outlinePts = rrPts(0, 0, JW, JH, [4, 4, 4, 12]);   // linksboven extra rond: zo weet je hoe de mal ligt
      const capC = o.layout === 'iphone' ? 4.8 : 4;
      const pocketCS = T(round ? circ(W, P / 2) : rsq(W, P, capC + o.jigClr));
      const pockets = caps.map((c, i) => { const col = i % cols, row = Math.floor(i / cols); return { x: m0 + P / 2 + col * pitch, y: JH - m0 - P / 2 - row * pitch }; });
      let jig = filletPrism(W, T(polyCS(W, outlinePts)), JT, 1, T);
      jig = T(jig.subtract(T(Manifold.union(pockets.map((q) => T(T(pocketCS.extrude(depth + 1)).translate([q.x, q.y, JT - depth])))))));
      jigM = jig;
      const tm = (mx, my) => ({ x: mx, y: my });
      omni = { W: JW, H: JH, T: JT, depth, floor: JT - depth, cols, rows, pocket: P, round, capCorner: capC, key: o.key, capTop: JT - depth + zTop, outline: outlinePts,
        pockets: pockets.map((q, i) => ({ ...q, ch: caps[i].ch, symbol: caps[i].symbol, blank: caps[i].blank, letter: (tpl[i] || []).map((poly) => poly.map(([x, y]) => [q.x + x, q.y + y])) })) };
    }

    // --- meshes + controle ---
    const mesh = (m) => (m ? meshOf(m) : null);
    const capPreview = { body: mesh(caps[0].body), letter: mesh(caps[0].letter), sw: mesh(T(T(swParts[0].translate([-allKeys[0].x, -allKeys[0].y, -baseH - skirtGap])).rotate([0, 0, -allKeys[0].rot]))),
      collar: colOne ? mesh(T(colOne.translate([0, 0, -baseH - skirtGap]))) : null };
    const out = {
      base: mesh(base), deco: { leaves: mesh(decoLeaves), berries: mesh(decoBerries), extra: extras.map((e) => ({ mesh: mesh(e.m), nm: e.nm, ex: e.ex })) }, stand: mesh(standM),
      assembled: assembled.map((a) => ({ body: mesh(a.body), letter: mesh(a.letter) })),
      switches: mesh(switchesM), capPreview, omni: omni ? { ...omni, jig: mesh(jigM) } : null,
      plate: { base: mesh(mv(baseP)), leaves: mesh(mv(decoP[0])), berries: mesh(mv(decoP[1])), stand: mesh(mv(standP)), extra: extrasP.map((e) => ({ mesh: mesh(mv(e.m)), nm: e.nm, ex: e.ex })),
        caps: printed.map((c, i) => ({ body: mesh(mv(c.body)), letter: mesh(mv(c.letter)), ch: caps[i].ch, symbol: caps[i].symbol, blank: caps[i].blank, icon: caps[i].icon })) },
    };
    const one = (m) => m.decompose().map((x) => { trash.push(x); return x; }).length === 1;
    const solids = [out.plate.base, out.plate.stand, ...out.plate.caps.map((c) => c.body), out.omni && out.omni.jig].filter(Boolean);
    const checks = [...solids, out.plate.leaves, out.plate.berries, ...out.plate.extra.map((e) => e.mesh), ...out.plate.caps.map((c) => c.letter)].filter(Boolean).map(checkMesh);
    const vol = { base: base.volume() + (standM ? standM.volume() : 0), caps: caps.reduce((a, c) => a + c.body.volume(), 0), letters: caps.reduce((a, c) => a + (c.letter ? c.letter.volume() : 0), 0) + (decoLeaves ? decoLeaves.volume() + decoBerries.volume() : 0) + extras.reduce((a, e) => a + e.m.volume(), 0) };
    const box = (m) => { const b = m.boundingBox(); return [b.max[0] - b.min[0], b.max[1] - b.min[1], b.max[2] - b.min[2]]; };
    const info = {
      letters: letters.length, blanks: allKeys.filter((k) => k.blank).length, extras: extras.map((e) => e.nm), switches: allKeys.length, keycaps: caps.length, center: !!center, style, round,
      baseSize: box(base), standSize: standM ? box(standM) : null, capSize: [o.key, o.key, zTop], baseH, capH: zTop, assembledH: baseH + skirtGap + zTop, collar: !!o.collar, collarH: o.collar ? collarH : 0,
      fitsBed, fitsBase, layout: o.layout, scale, textMM: s * (yMax - yMin), fill: fillInfo, tab: !!tab,
      volumes: vol, grams: { base: vol.base / 1000 * 1.24, caps: vol.caps / 1000 * 1.24, letters: vol.letters / 1000 * 1.24 },
      ok: checks.every((c) => c.ok) && one(base) && (!standM || one(standM)) && caps.every((c) => one(c.body)) && (!jigM || one(jigM)),
      phone: lay.phone ? { ipad: lay.phone.ipad, cols: lay.phone.cols, rows: lay.phone.rows, dock: lay.phone.dockKeys.length, size: [lay.phone.bx1 - lay.phone.bx0, lay.phone.top - lay.phone.bot] } : null,
      smooth: !!o.smooth, jigSize: jigM ? box(jigM) : null, jigFits: jigM ? Math.max(...box(jigM).slice(0, 2)) <= bed - 2 : null,
      checks, warn, islands: caps.map((c) => c.nIslands), status: base.status(),
    };
    return { ...out, info, opts: o };
  } finally {
    for (const x of trash) { try { x.delete(); } catch { } }
  }
}

function meshOf(man0) {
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

// Controle zoals een slicer kijkt: elke rand precies twee keer (heen en terug).
export function checkMesh(m) {
  if (!m || !m.idx.length) return { ok: false, why: 'leeg' };
  const P = new Map(); const id = new Uint32Array(m.pos.length / 3);
  for (let i = 0; i < id.length; i++) { const k = m.pos[i * 3] + ',' + m.pos[i * 3 + 1] + ',' + m.pos[i * 3 + 2]; let v = P.get(k); if (v === undefined) P.set(k, v = P.size); id[i] = v; }
  const E = new Map();
  for (let t = 0; t < m.idx.length; t += 3) for (let j = 0; j < 3; j++) { const a = id[m.idx[t + j]], b = id[m.idx[t + (j + 1) % 3]]; if (a === b) return { ok: false, why: 'gedegenereerde driehoek' }; const k = a * 4294967296 + b; E.set(k, (E.get(k) || 0) + 1); }
  for (const [k, c] of E) { const a = Math.floor(k / 4294967296), b = k % 4294967296; if (c !== 1 || E.get(b * 4294967296 + a) !== 1) return { ok: false, why: 'open of dubbele rand' }; }
  return { ok: true, tris: m.idx.length / 3 };
}

// ---------- export ----------
export function toSTL(meshes, name = 'naam-clicker') {
  meshes = meshes.filter(Boolean);
  const n = meshes.reduce((s, m) => s + m.idx.length / 3, 0);
  const buf = new ArrayBuffer(84 + n * 50); const dv = new DataView(buf);
  const head = `binary STL ${name} - naam-clicker`.normalize('NFD').replace(/[^\x20-\x7e]/g, '').slice(0, 80);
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

// 3MF voor Snapmaker Orca: voet = object (T1, met hulst T4 en besjes T2 bij de krans), standaard = object (T1),
// elke toets = eigen object met twee delen: toets (T2, of om en om T2/T4) en letter (T3).
export function to3MF(r, name = 'Naam-clicker', colors = ['#FFFFFF', '#F4A6C9', '#7B2D8E', '#8FD3F4'], baseName = 'Voet') {
  const objs = [], items = [], cfg = []; let id = 2;
  const part = (m, nm, ex) => { const pid = id++; objs.push(`<object id="${pid}" name="${esc(nm)}" type="model" pid="1" pindex="${ex - 1}">${meshXML(m)}</object>`); return { pid, nm, ex }; };
  const group = (nm, parts) => { const oid = id++;
    objs.push(`<object id="${oid}" name="${esc(nm)}" type="model"><components>${parts.map((p) => `<component objectid="${p.pid}"/>`).join('')}</components></object>`);
    items.push(`<item objectid="${oid}" printable="1"/>`); cfg.push({ oid, nm, ex: parts[0].ex, parts }); };
  const bp = [part(r.plate.base, baseName, 1)];
  if (r.plate.leaves) bp.push(part(r.plate.leaves, 'Hulstblaadjes', 4));
  if (r.plate.berries) bp.push(part(r.plate.berries, 'Besjes', 2));
  for (const e of (r.plate.extra || [])) if (e.mesh) bp.push(part(e.mesh, e.nm, e.ex));
  group(baseName, bp);
  if (r.plate.stand) group('Standaard', [part(r.plate.stand, 'Standaard', 1)]);
  const alt = r.opts.colors === 'omenom';
  r.plate.caps.forEach((c, i) => {
    const ex = alt && i % 2 ? 4 : 2; const label = c.icon ? 'dock ' + c.icon : c.symbol ? 'hartje' : c.blank ? 'leeg' : c.ch;
    const ps = [part(c.body, `Toets ${i + 1} ${label}`, ex)]; if (c.letter) ps.push(part(c.letter, `Letter ${i + 1} ${label}`, 3));
    group(`Toets ${i + 1} ${label}`, ps); if (r.opts.smooth) cfg[cfg.length - 1].iron = true;   // gladde toets: strijken (ironing) op de bovenkant
  });
  const model = `<?xml version="1.0" encoding="UTF-8"?>
<model unit="millimeter" xml:lang="nl-NL" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02">
<metadata name="Title">${esc(name)}</metadata>
<metadata name="Application">Tech demo 20 - Naam-clicker</metadata>
<resources>
<basematerials id="1">${colors.map((c, i) => `<base name="T${i + 1}" displaycolor="${c}FF"/>`).join('')}</basematerials>
${objs.join('\n')}
</resources>
<build>${items.join('')}</build>
</model>`;
  const ms = ['<?xml version="1.0" encoding="UTF-8"?>\n<config>'];
  // per object support UIT (Orca/Bambu-sleutels): ook als support in het procesprofiel aan staat, krijgen
  // voet, standaard en toetsen geen support. Niets in dit ontwerp heeft support nodig.
  const noSup = ['enable_support', '0'], supKeys = [noSup, ['support_type', 'normal(manual)'], ['support_on_build_plate_only', '1'], ['enforce_support_layers', '0']];
  for (const c of cfg) ms.push(` <object id="${c.oid}">\n  <metadata key="name" value="${esc(c.nm)}"/>\n  <metadata key="extruder" value="${c.ex}"/>\n` +
    supKeys.map(([k, v]) => `  <metadata key="${k}" value="${v}"/>\n`).join('') + (c.iron ? '  <metadata key="ironing_type" value="top"/>\n' : '') +
    c.parts.map((p) => `  <part id="${p.pid}" subtype="normal_part">\n   <metadata key="name" value="${esc(p.nm)}"/>\n   <metadata key="extruder" value="${p.ex}"/>\n  </part>`).join('\n') + '\n </object>');
  ms.push(' <plate>\n  <metadata key="plater_id" value="1"/>\n  <metadata key="plater_name" value="Naam-clicker"/>');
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

// Omni-mal als 3MF (één object, kop 1)
export function jigTo3MF(r, name = 'Omni-mal', color = '#FFFFFF') {
  return to3MF({ plate: { base: r.omni.jig, caps: [], extra: [] }, opts: {} }, name, [color, '#FFFFFF', '#FFFFFF', '#FFFFFF'], 'Omni-mal');
}
// Omni-printvel als SVG op ware grootte (mm): letters in de kleur van kop 3 precies op de plek van de toetsen in de mal.
// De laag "hulplijnen" (omtrek van de mal en de vakjes) is alleen om uit te lijnen: zet die in xTool Studio op niet printen.
export function omniSVG(r, color = '#000000', guides = true) {
  const O = r.omni; const f = (v) => (Math.round(v * 1000) / 1000).toString();
  const path = (pts) => 'M' + pts.map(([x, y]) => f(x) + ' ' + f(O.H - y)).join('L') + 'Z';
  const rr = (cx, cy) => { if (O.round) return `<circle cx="${f(cx)}" cy="${f(O.H - cy)}" r="${f(O.pocket / 2)}"/>`; const s = O.pocket; return `<rect x="${f(cx - s / 2)}" y="${f(O.H - cy - s / 2)}" width="${f(s)}" height="${f(s)}" rx="${f(O.capCorner)}"/>`; };
  const letters = O.pockets.map((q) => q.letter.length ? `<path d="${q.letter.map(path).join('')}"/>` : '').join('');
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${f(O.W)}mm" height="${f(O.H)}mm" viewBox="0 0 ${f(O.W)} ${f(O.H)}">
<title>Omni-printvel naam-clicker (ware grootte, ${f(O.W)} x ${f(O.H)} mm)</title>
${guides ? `<g id="hulplijnen-niet-printen" fill="none" stroke="#00b4ff" stroke-width="0.2"><path d="${path(O.outline)}"/>${O.pockets.map((q) => rr(q.x, q.y)).join('')}</g>` : ''}
<g id="letters" fill="${color}" fill-rule="nonzero" stroke="none">${letters}</g>
</svg>
`;
}
