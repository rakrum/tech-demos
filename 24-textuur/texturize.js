// Textuur op je print — rekenkern (geen DOM, draait in een Web Worker en in Node).
// Eigen, kleinere herbouw geïnspireerd op BumpMesh van CNC Kitchen (AGPL-3.0):
// fijnmazig maken (randen splitsen), textuur langs de normaal uitduwen, onder-/bovenkant vrijlaten.
// Licentie: AGPL-3.0, zie LICENSE-BumpMesh-AGPL-3.0.txt.

export const SAFE = 260;            // bruikbaar bed van de Snapmaker U1 (270 mm min 5 mm rand)
export const MAX_TRIS = 6000000;    // harde grens, anders loopt de browser vast

// ── Inladen ─────────────────────────────────────────────────────────────────
// STL (binair of ASCII) → Float32Array met 9 getallen per driehoek
export function parseSTL(buf) {
  const u8 = new Uint8Array(buf);
  if (u8.length >= 84) {
    const n = new DataView(buf).getUint32(80, true);
    if (84 + n * 50 === u8.length) {
      const dv = new DataView(buf), out = new Float32Array(n * 9);
      for (let i = 0; i < n; i++) { const o = 84 + i * 50 + 12; for (let k = 0; k < 9; k++) out[i * 9 + k] = dv.getFloat32(o + k * 4, true); }
      return out;
    }
  }
  const txt = new TextDecoder().decode(u8);
  if (!/facet/i.test(txt) || !/vertex/i.test(txt)) {
    // laatste kans: binair met afwijkende lengte
    if (u8.length >= 84) {
      const n = new DataView(buf).getUint32(80, true);
      if (n > 0 && 84 + n * 50 <= u8.length) return parseSTL(buf.slice(0, 84 + n * 50));
    }
    throw new Error('Dit lijkt geen STL-bestand.');
  }
  const re = /vertex\s+([-+\d.eE]+)\s+([-+\d.eE]+)\s+([-+\d.eE]+)/g, v = [];
  let m; while ((m = re.exec(txt))) v.push(+m[1], +m[2], +m[3]);
  return new Float32Array(v.slice(0, v.length - (v.length % 9)));
}

// 3MF: files = { pad: Uint8Array } (uitgepakt met fflate). Neemt alle objecten met hun plaatsing mee.
// Gelezen met eenvoudige patronen i.p.v. een XML-boom: dat blijft snel bij miljoenen driehoeken.
export function parse3MF(files) {
  const names = Object.keys(files);
  const key = names.find((k) => /^\/?3d\/.*\.model$/i.test(k)) || names.find((k) => /\.model$/i.test(k));
  if (!key) throw new Error('In deze 3MF zit geen 3D-model.');
  const docs = {};
  const load = (path) => {
    const p = path.replace(/^\//, '').toLowerCase(), k = names.find((x) => x.toLowerCase() === p);
    if (!k) return null;
    if (!docs[k]) {
      const txt = new TextDecoder().decode(files[k]), objs = {};
      const re = /<(?:\w+:)?object\b([^>]*?)(\/?)>([\s\S]*?)(?:<\/(?:\w+:)?object>|(?=<(?:\w+:)?object\b)|$)/g; let m;
      while ((m = re.exec(txt))) { const id = attr(m[1], 'id'); if (id != null) objs[id] = m[2] ? '' : m[3]; }
      const items = []; const ri = /<(?:\w+:)?item\b([^>]*)>/g; while ((m = ri.exec(txt))) items.push(m[1]);
      docs[k] = { objs, items };
    }
    return docs[k];
  };
  const attr = (s, n) => { const m = s.match(new RegExp('(?:^|\\s)(?:\\w+:)?' + n + '\\s*=\\s*"([^"]*)"')); return m ? m[1] : null; };
  const mat = (s) => { if (!s) return null; const a = s.trim().split(/\s+/).map(Number); return a.length === 12 && a.every(isFinite) ? a : null; };
  const mul = (A, B) => { // eerst A, dan B (3MF: rij-vector, laatste rij = verschuiving)
    if (!A) return B; if (!B) return A;
    const r = [];
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) r.push((i < 3 ? 0 : B[9 + j]) + A[i * 3] * B[j] + A[i * 3 + 1] * B[3 + j] + A[i * 3 + 2] * B[6 + j]);
    return r;
  };
  const out = []; let total = 0;
  const emit = (doc, id, T, depth) => {
    if (depth > 8 || !doc) return;
    const body = doc.objs[id]; if (body == null) return;
    const vm = body.match(/<(?:\w+:)?vertices\b[\s\S]*?<\/(?:\w+:)?vertices>/);
    if (vm) {
      const v = []; const rv = /<(?:\w+:)?vertex\b([^>]*)>/g; let m;
      while ((m = rv.exec(vm[0]))) v.push(+attr(m[1], 'x'), +attr(m[1], 'y'), +attr(m[1], 'z'));
      if (T) for (let i = 0; i < v.length; i += 3) { const x = v[i], y = v[i + 1], z = v[i + 2]; v[i] = x * T[0] + y * T[3] + z * T[6] + T[9]; v[i + 1] = x * T[1] + y * T[4] + z * T[7] + T[10]; v[i + 2] = x * T[2] + y * T[5] + z * T[8] + T[11]; }
      const tri = []; const rt = /<(?:\w+:)?triangle\b([^>]*)>/g;
      while ((m = rt.exec(body))) {
        const a = +attr(m[1], 'v1') * 3, b = +attr(m[1], 'v2') * 3, c = +attr(m[1], 'v3') * 3;
        if (a + 2 < v.length && b + 2 < v.length && c + 2 < v.length) tri.push(v[a], v[a + 1], v[a + 2], v[b], v[b + 1], v[b + 2], v[c], v[c + 1], v[c + 2]);
      }
      out.push(tri); total += tri.length;
    }
    const rc = /<(?:\w+:)?component\b([^>]*)>/g; let c;
    while ((c = rc.exec(body))) {
      const path = attr(c[1], 'path');
      emit(path ? load(path) : doc, attr(c[1], 'objectid'), mul(mat(attr(c[1], 'transform')), T), depth + 1);
    }
  };
  const main = load(key);
  if (main.items.length) for (const it of main.items) emit(main, attr(it, 'objectid'), mat(attr(it, 'transform')), 0);
  else for (const id of Object.keys(main.objs)) emit(main, id, null, 0);
  if (!total) throw new Error('In deze 3MF zitten geen driehoeken.');
  const res = new Float32Array(total); let o = 0; for (const a of out) { res.set(a, o); o += a.length; }
  return res;
}

// losse driehoeken → gedeelde punten (zodat de rand dicht blijft na het splitsen)
export function weld(soup) {
  const n = soup.length / 9;
  let mx = 0; for (let i = 0; i < soup.length; i++) { const a = Math.abs(soup[i]); if (a > mx) mx = a; }
  const q = 1e-4 * Math.max(1, mx / 100); // tolerantie meeschalen met de modelgrootte
  const map = new Map(), pos = [], idx = [];
  const vid = (x, y, z) => {
    const k = Math.round(x / q) + ',' + Math.round(y / q) + ',' + Math.round(z / q);
    let i = map.get(k); if (i === undefined) { i = pos.length / 3; pos.push(x, y, z); map.set(k, i); } return i;
  };
  for (let t = 0; t < n; t++) {
    const o = t * 9;
    const a = vid(soup[o], soup[o + 1], soup[o + 2]), b = vid(soup[o + 3], soup[o + 4], soup[o + 5]), c = vid(soup[o + 6], soup[o + 7], soup[o + 8]);
    if (a !== b && b !== c && a !== c) idx.push(a, b, c);
  }
  return { pos: new Float64Array(pos), idx: new Uint32Array(idx) };
}

// model op het bed zetten: midden op x/y = 0, onderkant op z = 0
export function placeOnBed(mesh) {
  const b = bbox(mesh.pos), p = mesh.pos;
  const cx = (b.min[0] + b.max[0]) / 2, cy = (b.min[1] + b.max[1]) / 2, z0 = b.min[2];
  for (let i = 0; i < p.length; i += 3) { p[i] -= cx; p[i + 1] -= cy; p[i + 2] -= z0; }
  return mesh;
}
export function bbox(p) {
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < p.length; i += 3) for (let k = 0; k < 3; k++) { const v = p[i + k]; if (v < min[k]) min[k] = v; if (v > max[k]) max[k] = v; }
  return { min, max, size: [max[0] - min[0], max[1] - min[1], max[2] - min[2]] };
}
export function faceNormals(pos, idx) {
  const n = idx.length / 3, out = new Float32Array(n * 3);
  for (let t = 0; t < n; t++) {
    const a = idx[t * 3] * 3, b = idx[t * 3 + 1] * 3, c = idx[t * 3 + 2] * 3;
    const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2];
    const vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
    let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; const l = Math.hypot(x, y, z) || 1;
    out[t * 3] = x / l; out[t * 3 + 1] = y / l; out[t * 3 + 2] = z / l;
  }
  return out;
}
export function volume(pos, idx) {
  let v = 0;
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3;
    v += pos[a] * (pos[b + 1] * pos[c + 2] - pos[b + 2] * pos[c + 1]) - pos[a + 1] * (pos[b] * pos[c + 2] - pos[b + 2] * pos[c]) + pos[a + 2] * (pos[b] * pos[c + 1] - pos[b + 1] * pos[c]);
  }
  return v / 6;
}
// open randen tellen (0 = dicht/waterdicht)
export function openEdges(idx) {
  const m = new Map();
  for (let t = 0; t < idx.length; t += 3) for (let e = 0; e < 3; e++) {
    const a = idx[t + e], b = idx[t + (e + 1) % 3], k = a < b ? a * 67108864 + b : b * 67108864 + a;
    m.set(k, (m.get(k) || 0) + 1);
  }
  let open = 0; for (const c of m.values()) if (c !== 2) open++;
  return open;
}
// binnenstebuiten? (negatief volume) → omdraaien
export function fixOrientation(mesh) {
  if (volume(mesh.pos, mesh.idx) < 0) { const I = mesh.idx; for (let t = 0; t < I.length; t += 3) { const x = I[t + 1]; I[t + 1] = I[t + 2]; I[t + 2] = x; } return true; }
  return false;
}

// ── Vlakken kiezen ──────────────────────────────────────────────────────────
// één klik: alle aansluitende driehoeken die niet meer dan `deg` graden knikken
export function growRegion(mesh, seed, deg = 30) {
  const { idx } = mesh, n = idx.length / 3, fn = mesh.fn || (mesh.fn = faceNormals(mesh.pos, idx));
  if (!mesh.adj) {
    const em = new Map(), adj = new Int32Array(n * 3).fill(-1);
    for (let t = 0; t < n; t++) for (let e = 0; e < 3; e++) {
      const a = idx[t * 3 + e], b = idx[t * 3 + (e + 1) % 3], k = a < b ? a * 67108864 + b : b * 67108864 + a;
      const o = em.get(k); if (o === undefined) em.set(k, t * 3 + e); else { adj[t * 3 + e] = Math.floor(o / 3); adj[o] = t; }
    }
    mesh.adj = adj;
  }
  const cos = Math.cos(deg * Math.PI / 180), seen = new Uint8Array(n), list = [seed]; seen[seed] = 1;
  for (let i = 0; i < list.length; i++) {
    const t = list[i];
    for (let e = 0; e < 3; e++) {
      const u = mesh.adj[t * 3 + e]; if (u < 0 || seen[u]) continue;
      if (fn[t * 3] * fn[u * 3] + fn[t * 3 + 1] * fn[u * 3 + 1] + fn[t * 3 + 2] * fn[u * 3 + 2] >= cos) { seen[u] = 1; list.push(u); }
    }
  }
  return list;
}

// welke originele vlakken krijgen textuur?
export function activeFaces(mesh, s) {
  const n = mesh.idx.length / 3, fn = mesh.fn || (mesh.fn = faceNormals(mesh.pos, mesh.idx)), act = new Uint8Array(n);
  for (let t = 0; t < n; t++) {
    const nz = fn[t * 3 + 2];
    let on = true;
    if (s.area === 'sides') on = Math.abs(nz) < 0.7;
    else if (s.area === 'selected') on = !!(s.selected && s.selected[t]);
    if (s.excludeBottom && nz < -0.9) on = false;
    if (s.excludeTop && nz > 0.9) on = false;
    act[t] = on ? 1 : 0;
  }
  return act;
}

// ── Fijnmazig maken ─────────────────────────────────────────────────────────
// Splits elke rand langer dan L (alleen rond vlakken met textuur). Per rand beslist,
// dus buurdriehoeken splitsen dezelfde rand op dezelfde plek: het model blijft dicht.
export function subdivide(mesh, act, L, maxTris = MAX_TRIS, onProgress) {
  let pos = Array.from(mesh.pos), idx = mesh.idx, par = new Uint32Array(idx.length / 3).map((_, i) => i);
  const L2 = L * L; let limited = false, passes = 0;
  const len2 = (a, b) => { const x = pos[a * 3] - pos[b * 3], y = pos[a * 3 + 1] - pos[b * 3 + 1], z = pos[a * 3 + 2] - pos[b * 3 + 2]; return x * x + y * y + z * z; };
  for (; passes < 40; passes++) {
    const n = idx.length / 3, mid = new Map(); let cnt = 0;
    for (let t = 0; t < n; t++) {
      if (!act[par[t]]) continue;
      for (let e = 0; e < 3; e++) {
        const a = idx[t * 3 + e], b = idx[t * 3 + (e + 1) % 3];
        if (len2(a, b) > L2) { const k = a < b ? a * 67108864 + b : b * 67108864 + a; if (!mid.has(k)) { mid.set(k, -1); cnt++; } }
      }
    }
    if (!cnt) break;
    if (n + cnt * 2 > maxTris) { limited = true; break; }
    for (const k of mid.keys()) {
      const a = Math.floor(k / 67108864), b = k - a * 67108864, i = pos.length / 3;
      pos.push((pos[a * 3] + pos[b * 3]) / 2, (pos[a * 3 + 1] + pos[b * 3 + 1]) / 2, (pos[a * 3 + 2] + pos[b * 3 + 2]) / 2);
      mid.set(k, i);
    }
    const ni = [], np = [];
    const m = (a, b) => { const v = mid.get(a < b ? a * 67108864 + b : b * 67108864 + a); return v === undefined ? -1 : v; };
    const T = (a, b, c, p) => { ni.push(a, b, c); np.push(p); };
    for (let t = 0; t < n; t++) {
      let a = idx[t * 3], b = idx[t * 3 + 1], c = idx[t * 3 + 2]; const p = par[t];
      let m0 = m(a, b), m1 = m(b, c), m2 = m(c, a);
      const k = (m0 >= 0) + (m1 >= 0) + (m2 >= 0);
      if (k === 0) { T(a, b, c, p); continue; }
      if (k === 3) { T(a, m0, m2, p); T(m0, b, m1, p); T(m2, m1, c, p); T(m0, m1, m2, p); continue; }
      if (k === 1) { // draai zodat de gesplitste rand a-b is
        if (m1 >= 0) { [a, b, c] = [b, c, a]; m0 = m1; } else if (m2 >= 0) { [a, b, c] = [c, a, b]; m0 = m2; }
        T(a, m0, c, p); T(m0, b, c, p); continue;
      }
      // k === 2: draai zodat c-a de niet-gesplitste rand is
      if (m0 < 0) { [a, b, c] = [b, c, a]; [m0, m1] = [m1, m2]; } else if (m1 < 0) { [a, b, c] = [c, a, b]; [m0, m1] = [m2, m0]; }
      T(m0, b, m1, p);
      if (len2(a, m1) <= len2(m0, c)) { T(a, m0, m1, p); T(a, m1, c, p); } else { T(a, m0, c, p); T(m0, m1, c, p); }
    }
    idx = new Uint32Array(ni); par = new Uint32Array(np);
    if (onProgress) onProgress(passes, idx.length / 3);
  }
  return { pos: new Float64Array(pos), idx, par, limited, passes };
}

// gewogen punt-normalen
export function vertexNormals(pos, idx) {
  const nv = pos.length / 3, out = new Float32Array(nv * 3);
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3;
    const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2];
    const vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
    for (const o of [a, b, c]) { out[o] += x; out[o + 1] += y; out[o + 2] += z; }
  }
  for (let i = 0; i < out.length; i += 3) { const l = Math.hypot(out[i], out[i + 1], out[i + 2]) || 1; out[i] /= l; out[i + 1] /= l; out[i + 2] /= l; }
  return out;
}

// ── Textuur bemonsteren ─────────────────────────────────────────────────────
// tex = { w, h, data: Float32Array 0..1 }, herhalend (u,v in tegels)
function sampleWrap(tex, u, v) {
  const x = (u - Math.floor(u)) * tex.w - 0.5, y = (1 - (v - Math.floor(v))) * tex.h - 0.5;
  const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0, W = tex.w, H = tex.h, d = tex.data;
  const X0 = ((x0 % W) + W) % W, X1 = (X0 + 1) % W, Y0 = ((y0 % H) + H) % H, Y1 = (Y0 + 1) % H;
  return (d[Y0 * W + X0] * (1 - fx) + d[Y0 * W + X1] * fx) * (1 - fy) + (d[Y1 * W + X0] * (1 - fx) + d[Y1 * W + X1] * fx) * fy;
}
// stempel: één keer, buiten het plaatje 0
function sampleOnce(tex, u, v) {
  if (u < 0 || u > 1 || v < 0 || v > 1) return 0;
  const x = Math.min(tex.w - 1.001, Math.max(0, u * tex.w - 0.5)), y = Math.min(tex.h - 1.001, Math.max(0, (1 - v) * tex.h - 0.5));
  const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0, W = tex.w, d = tex.data;
  return (d[y0 * W + x0] * (1 - fx) + d[y0 * W + x0 + 1] * fx) * (1 - fy) + (d[(y0 + 1) * W + x0] * (1 - fx) + d[(y0 + 1) * W + x0 + 1] * fx) * fy;
}

// ── Textuur aanbrengen ──────────────────────────────────────────────────────
// s: { tex, depth, scale, rot, mode:'auto'|'wrap'|'box', excludeBottom, invert, stamp:{tex,place,width,height,depth,shift} }
export function displace(sub, act, s, box) {
  const { pos, idx, par } = sub, nv = pos.length / 3;
  const N = vertexNormals(pos, idx);
  // gewicht per punt: 1 alleen als alle buurdriehoeken textuur krijgen (rand naar vrij vlak blijft op zijn plek)
  const w = new Uint8Array(nv).fill(1), touched = new Uint8Array(nv);
  for (let t = 0; t < idx.length / 3; t++) {
    const on = act[par[t]];
    for (let e = 0; e < 3; e++) { const v = idx[t * 3 + e]; touched[v] = 1; if (!on) w[v] = 0; }
  }
  const z0 = box.min[2];
  if (s.excludeBottom) for (let v = 0; v < nv; v++) if (pos[v * 3 + 2] < z0 + 1e-3) w[v] = 0;
  const cx = (box.min[0] + box.max[0]) / 2, cy = (box.min[1] + box.max[1]) / 2;
  const R = Math.max(1, (box.size[0] + box.size[1]) / 4);
  const scale = Math.max(0.2, s.scale || 10), rot = (s.rot || 0) * Math.PI / 180, cr = Math.cos(rot), sr = Math.sin(rot);
  const reps = Math.max(1, Math.round(2 * Math.PI * R / scale));
  const tex = s.tex, inv = !!s.invert, depth = s.depth || 0;
  const st = s.stamp && s.stamp.tex ? s.stamp : null;
  const pw = s.mode === 'box' ? 12 : 4;
  const T = (a, b) => { // gedraaide, geschaalde vlakke projectie
    const u = (a * cr - b * sr) / scale, v = (a * sr + b * cr) / scale;
    const h = sampleWrap(tex, u, v); return inv ? 1 - h : h;
  };
  let stW = 0, stH = 0, stZ = 0, stA0 = 0;
  if (st) {
    stW = Math.max(1, st.width); stH = stW * st.tex.h / st.tex.w;
    stZ = z0 + (st.height ?? 0.5) * box.size[2];
    stA0 = -Math.PI / 2 + (st.shift || 0) / R; // voorkant (−Y), verschuiven in mm langs de omtrek
  }
  const out = new Float32Array(pos.length);
  let moved = 0;
  for (let v = 0; v < nv; v++) {
    const o = v * 3, x = pos[o], y = pos[o + 1], z = pos[o + 2];
    out[o] = x; out[o + 1] = y; out[o + 2] = z;
    if (!w[v] || !touched[v]) continue;
    const nx = N[o], ny = N[o + 1], nz = N[o + 2];
    let h = 0;
    if (tex && depth > 0) {
      if (s.mode === 'wrap' && Math.abs(nz) < 0.7) {
        const th = Math.atan2(y - cy, x - cx), u = (th / (2 * Math.PI) + 0.5) * reps;
        h = sampleWrap(tex, rot ? u * cr - (z / scale) * sr : u, rot ? u * sr + (z / scale) * cr : z / scale); if (inv) h = 1 - h;
      } else {
        let ax = Math.abs(nx) ** pw, ay = Math.abs(ny) ** pw, az = Math.abs(nz) ** pw; const sm = ax + ay + az || 1;
        h = (ax ? ax * T(y, z) : 0) + (ay ? ay * T(x, z) : 0) + (az ? az * T(x, y) : 0); h /= sm;
      }
    }
    let d = h * depth;
    if (st) {
      let u = -1, vv = (z - stZ) / stH + 0.5, face = 0;
      switch (st.place) {
        case 'front': face = -ny; u = (x - cx) / stW + 0.5; break;
        case 'back': face = ny; u = (cx - x) / stW + 0.5; break;
        case 'left': face = -nx; u = (cy - y) / stW + 0.5; break;
        case 'right': face = nx; u = (y - cy) / stW + 0.5; break;
        case 'top': face = nz; u = (x - cx) / stW + 0.5; vv = (y - cy) / stH + 0.5; break;
        default: { // rondom (om de as)
          face = 1 - Math.abs(nz);
          let a = Math.atan2(y - cy, x - cx) - stA0; a = Math.atan2(Math.sin(a), Math.cos(a));
          u = (a * R) / stW + 0.5;
        }
      }
      if (st.place === 'front' || st.place === 'back' || st.place === 'left' || st.place === 'right') {
        if (st.shift) u -= st.shift / stW;
      }
      if (face > 0.25) {
        let k = sampleOnce(st.tex, u, vv); k *= Math.min(1, (face - 0.25) / 0.25);
        d = d * (1 - k) + k * st.depth;
      }
    }
    if (d) { out[o] = x + nx * d; out[o + 1] = y + ny * d; out[o + 2] = z + nz * d; moved++; }
  }
  return { pos: out, idx, moved };
}

// ── Voorbeeldmodellen (mm, z omhoog, dicht) ─────────────────────────────────
function revolve(profile, seg) { // profile: [[r,z],...] van onder naar boven, eerste en laatste krijgen een dop
  const pos = [], idx = [], R = profile.length;
  for (const [r, z] of profile) for (let j = 0; j < seg; j++) { const a = (j / seg) * 2 * Math.PI; pos.push(r * Math.cos(a), r * Math.sin(a), z); }
  const bc = pos.length / 3; pos.push(0, 0, profile[0][1]);
  const tc = pos.length / 3; pos.push(0, 0, profile[R - 1][1]);
  for (let i = 0; i < R - 1; i++) for (let j = 0; j < seg; j++) {
    const a = i * seg + j, b = i * seg + (j + 1) % seg, c = (i + 1) * seg + j, d = (i + 1) * seg + (j + 1) % seg;
    idx.push(a, b, d, a, d, c);
  }
  for (let j = 0; j < seg; j++) { idx.push(bc, (j + 1) % seg, j); idx.push(tc, (R - 1) * seg + j, (R - 1) * seg + (j + 1) % seg); }
  return { pos: new Float64Array(pos), idx: new Uint32Array(idx) };
}
export function sample(name) {
  if (name === 'vaas') {
    const prof = []; for (let i = 0; i <= 60; i++) { const t = i / 60; prof.push([30 + 13 * Math.sin(Math.PI * t * 1.15) - 6 * t, 140 * t]); }
    return revolve(prof, 128);
  }
  if (name === 'handvat') {
    const prof = [];
    for (let i = 0; i <= 40; i++) { const t = i / 40; prof.push([15 - 1.8 * Math.sin(Math.PI * t), 100 * t]); }
    for (let i = 1; i <= 8; i++) { const a = (i / 8) * (Math.PI / 2) * 0.92; prof.push([15 * Math.cos(a), 100 + 7 * Math.sin(a)]); }
    return revolve(prof, 96);
  }
  // doosje 60×40×30
  const X = 30, Y = 20, Z = 30;
  const pos = new Float64Array([-X, -Y, 0, X, -Y, 0, X, Y, 0, -X, Y, 0, -X, -Y, Z, X, -Y, Z, X, Y, Z, -X, Y, Z]);
  const idx = new Uint32Array([0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7, 0, 1, 5, 0, 5, 4, 1, 2, 6, 1, 6, 5, 2, 3, 7, 2, 7, 6, 3, 0, 4, 3, 4, 7]);
  return { pos, idx };
}

// ── Exporteren ──────────────────────────────────────────────────────────────
export function toSTL(pos, idx) {
  const n = idx.length / 3, buf = new ArrayBuffer(84 + n * 50), dv = new DataView(buf);
  const head = 'Textuur op je print - tech-demos 24'; for (let i = 0; i < head.length; i++) dv.setUint8(i, head.charCodeAt(i));
  dv.setUint32(80, n, true);
  const fn = faceNormals(pos, idx);
  for (let t = 0; t < n; t++) {
    let o = 84 + t * 50;
    dv.setFloat32(o, fn[t * 3], true); dv.setFloat32(o + 4, fn[t * 3 + 1], true); dv.setFloat32(o + 8, fn[t * 3 + 2], true); o += 12;
    for (let k = 0; k < 3; k++) { const v = idx[t * 3 + k] * 3; dv.setFloat32(o, pos[v], true); dv.setFloat32(o + 4, pos[v + 1], true); dv.setFloat32(o + 8, pos[v + 2], true); o += 12; }
  }
  return new Uint8Array(buf);
}
// 3MF-onderdelen (de app pakt ze in met fflate)
export function to3MFParts(pos, idx, name = 'Textuur') {
  const enc = new TextEncoder(), chunks = [];
  const b = bbox(pos), dx = 135 - (b.min[0] + b.max[0]) / 2, dy = 135 - (b.min[1] + b.max[1]) / 2, dz = -b.min[2];
  chunks.push('<?xml version="1.0" encoding="UTF-8"?>\n<model unit="millimeter" xml:lang="nl-NL" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02">\n<metadata name="Title">' + name + '</metadata>\n<metadata name="Application">tech-demos 24 Textuur op je print</metadata>\n<resources>\n<object id="1" type="model" name="' + name + '"><mesh><vertices>\n');
  const f = (x) => (Math.round(x * 10000) / 10000).toString();
  let s = '';
  for (let i = 0; i < pos.length; i += 3) { s += '<vertex x="' + f(pos[i]) + '" y="' + f(pos[i + 1]) + '" z="' + f(pos[i + 2]) + '"/>\n'; if (s.length > 1 << 20) { chunks.push(s); s = ''; } }
  s += '</vertices><triangles>\n';
  for (let t = 0; t < idx.length; t += 3) { s += '<triangle v1="' + idx[t] + '" v2="' + idx[t + 1] + '" v3="' + idx[t + 2] + '"/>\n'; if (s.length > 1 << 20) { chunks.push(s); s = ''; } }
  s += '</triangles></mesh></object>\n</resources>\n<build><item objectid="1" transform="1 0 0 0 1 0 0 0 1 ' + f(dx) + ' ' + f(dy) + ' ' + f(dz) + '"/></build>\n</model>\n';
  chunks.push(s);
  const parts = chunks.map((c) => enc.encode(c)); let len = 0; for (const p of parts) len += p.length;
  const model = new Uint8Array(len); let o = 0; for (const p of parts) { model.set(p, o); o += p.length; }
  return {
    '[Content_Types].xml': enc.encode('<?xml version="1.0" encoding="UTF-8"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>'),
    '_rels/.rels': enc.encode('<?xml version="1.0" encoding="UTF-8"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>'),
    '3D/3dmodel.model': model,
  };
}
