import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import ManifoldModule from 'https://cdn.jsdelivr.net/npm/manifold-3d@3.5.4/manifold.js';
import { parse, paramsFrom, OBJECTS, defaultsFor, clampParams } from './parse.js';
import { build, toSTL, to3MF } from './shapes.js';

const $ = (id) => document.getElementById(id);
const nl = (x, d = 1) => Number(x).toLocaleString('nl-NL', { minimumFractionDigits: 0, maximumFractionDigits: d });
const esc = (s) => String(s).replace(/[<>&"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]));
const zz = window.__zz = { ready: false, busy: false, info: null, error: null, builds: 0 };
let wasm = null, result = null, P = null, view = 'tafel';

// ---------- schuifjes per soort ----------
const mm = (v) => nl(v, 1) + ' mm', pct = (v) => nl(v * 100, 0) + ' %', deg = (v) => nl(v, 0) + '°', cnt = (v) => nl(v, 0);
const SEC = { vat: [['rond', '◯ Rond'], ['veelhoek', '⬡ Veelhoek'], ['ster', '☆ Ster'], ['groeven', '≋ Groeven'], ['bloem', '✿ Bloem']],
  bak: [['rechthoek', '▭ Rechthoek'], ['vierkant', '▢ Vierkant'], ['rond', '◯ Rond'], ['veelhoek', '⬡ Veelhoek'], ['ster', '☆ Ster'], ['bloem', '✿ Bloem'], ['hart', '♡ Hart']] };
SEC.plat = SEC.bak;
const F = {
  vat: [
    ['H', 'Hoogte', 10, 270, 1, mm], ['D', 'Doorsnede boven', 20, 260, 1, mm], ['foot', 'Voet (t.o.v. boven)', 0.3, 2.8, 0.05, pct], ['bulge', 'Buik', 0, 1, 0.05, pct], ['neck', 'Hals (smaller bovenin)', 0, 1, 0.05, pct], ['curve', 'Ronding (100 % = recht)', 0.4, 1, 0.05, pct],
    ['sides', 'Aantal kanten', 3, 16, 1, cnt, (p) => p.section === 'veelhoek'], ['points', 'Aantal punten', 3, 12, 1, cnt, (p) => p.section === 'ster'], ['starDepth', 'Diepte tussen de punten (100 % = rond)', 0.4, 0.92, 0.01, pct, (p) => p.section === 'ster'],
    ['flutes', 'Aantal groeven', 4, 40, 1, cnt, (p) => p.section === 'groeven'], ['fluteDepth', 'Diepte groeven', 0.02, 0.2, 0.01, pct, (p) => p.section === 'groeven'],
    ['petals', 'Aantal bloembladen', 3, 12, 1, cnt, (p) => p.section === 'bloem'], ['petalDepth', 'Diepte tussen de blaadjes', 0.05, 0.35, 0.01, pct, (p) => p.section === 'bloem'],
    ['twist', 'Draaiing (van onder naar boven)', -180, 180, 5, deg], ['slant', 'Schuine rand', 0, 35, 1, deg, (p) => !p.lid], ['lean', 'Scheef (leunen)', 0, 20, 1, deg],
    ['wall', 'Wanddikte', 0.6, 5, 0.1, mm, (p) => !p.pocket], ['floor', 'Bodemdikte', 0.8, 6, 0.1, mm, (p) => !p.pocket], ['drainD', 'Afvoergat', 3, 12, 0.5, mm, (p) => p.drain], ['coaster', 'Onderzetter: rand om de voet', 0, 30, 1, mm],
  ],
  bak: [
    ['W', 'Breedte', 20, 260, 1, mm], ['L', 'Lengte', 20, 260, 1, mm, (p) => p.outline === 'rechthoek'], ['H', 'Hoogte', 8, 150, 1, mm], ['corner', 'Afgeronde hoeken', 0, 30, 0.5, mm, (p) => ['rechthoek', 'vierkant', 'veelhoek', 'ster'].includes(p.outline)],
    ['sides', 'Aantal kanten', 3, 12, 1, cnt, (p) => p.outline === 'veelhoek'], ['points', 'Aantal punten', 3, 10, 1, cnt, (p) => p.outline === 'ster'], ['starDepth', 'Diepte tussen de punten', 0.4, 0.85, 0.01, pct, (p) => p.outline === 'ster'],
    ['petals', 'Aantal bloembladen', 3, 12, 1, cnt, (p) => p.outline === 'bloem'], ['petalDepth', 'Diepte tussen de blaadjes', 0.05, 0.35, 0.01, pct, (p) => p.outline === 'bloem'],
    ['wall', 'Wanddikte', 0.8, 5, 0.1, mm], ['floor', 'Bodemdikte', 0.8, 5, 0.1, mm], ['div', 'Aantal vakken', 1, 6, 1, cnt], ['coaster', 'Onderlegger: rand eromheen', 0, 30, 1, mm],
  ],
  plat: [
    ['W', 'Breedte', 15, 260, 1, mm], ['L', 'Hoogte', 15, 260, 1, mm, (p) => p.outline === 'rechthoek'], ['T', 'Dikte (3D-print)', 0.8, 8, 0.2, mm], ['corner', 'Afgeronde hoeken', 0, 30, 0.5, mm, (p) => ['rechthoek', 'vierkant', 'veelhoek', 'ster'].includes(p.outline)],
    ['sides', 'Aantal kanten', 3, 12, 1, cnt, (p) => p.outline === 'veelhoek'], ['points', 'Aantal punten', 3, 10, 1, cnt, (p) => p.outline === 'ster'], ['starDepth', 'Diepte tussen de punten', 0.3, 0.85, 0.01, pct, (p) => p.outline === 'ster'],
    ['petals', 'Aantal bloembladen', 3, 12, 1, cnt, (p) => p.outline === 'bloem'], ['petalDepth', 'Diepte tussen de blaadjes', 0.05, 0.35, 0.01, pct, (p) => p.outline === 'bloem'],
    ['holeD', 'Ophanggat', 2, 10, 0.5, mm, (p) => p.hole],
  ],
};
const CHK = { vat: [['drain', 'Afvoergat(en) in de bodem'], ['footring', 'Voetring (holle onderkant)'], ['handle', 'Oor'], ['lid', 'Deksel (los onderdeel)']], bak: [['lid', 'Deksel (los onderdeel)']], plat: [['hole', 'Ophanggat'], ['border', 'Rand (opstaand bij 3D, graveerlijn in de SVG)']] };

function renderFields() {
  const p = P; const fam = p.fam; const f = $('fields'); let h = '';
  h += `<label>Wat<select id="f_obj">${Object.entries(OBJECTS).map(([k, o]) => `<option value="${k}"${k === p.obj ? ' selected' : ''}>${o.naam}</option>`).join('')}</select></label>`;
  const key = fam === 'vat' ? 'section' : 'outline';
  h += `<div><div class="hint" style="margin-bottom:4px">${fam === 'vat' ? 'Doorsnede' : 'Vorm'}</div><div class="seg" id="f_sec">${SEC[fam].map(([v, l]) => `<button type="button" data-v="${v}"${p[key] === v ? ' class="on"' : ''}>${l}</button>`).join('')}</div></div>`;
  if (fam === 'vat') h += `<label>Gat bovenin<select id="f_pocket"><option value="">Gewoon hol (vaas, pot, beker)</option><option value="waxine"${p.pocket === 'waxine' ? ' selected' : ''}>Waxinelichtje (Ø 40 mm, LED)</option><option value="kaars"${p.pocket === 'kaars' ? ' selected' : ''}>Dinerkaars (Ø 22 mm, LED)</option></select></label>`;
  for (const [k, l, lo, hi, st, fmt, show] of F[fam]) {
    if (show && !show(p)) continue; const v = Math.min(hi, Math.max(lo, p[k] ?? lo));
    h += `<label><span class="lab">${l}<b id="v_${k}">${fmt(v)}</b></span><input type="range" data-k="${k}" min="${lo}" max="${hi}" step="${st}" value="${v}"></label>`;
  }
  for (const [k, l] of CHK[fam]) h += `<label class="row"><input type="checkbox" data-c="${k}"${p[k] ? ' checked' : ''}> ${l}</label>`;
  f.innerHTML = h;
  $('f_obj').onchange = () => { const k = $('f_obj').value; const O = OBJECTS[k]; const keep = O.fam === P.fam ? { section: P.section, outline: P.outline } : {}; P = clampParams({ obj: k, fam: O.fam, ...defaultsFor(O.fam), ...O.p, ...keep }); renderFields(); schedule(); };
  $('f_sec').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; P[key] = b.dataset.v; if (fam !== 'vat' && b.dataset.v === 'vierkant') P.L = P.W; renderFields(); schedule(); };
  if ($('f_pocket')) $('f_pocket').onchange = () => { P.pocket = $('f_pocket').value; if (P.pocket) { P.handle = false; P.lid = false; } renderFields(); schedule(); };
  f.querySelectorAll('input[type=range]').forEach((el) => el.addEventListener('input', () => { const k = el.dataset.k; P[k] = +el.value; const d = F[fam].find((x) => x[0] === k); $('v_' + k).textContent = d[5](P[k]); if (['sides', 'points', 'flutes', 'petals'].includes(k) && fam !== 'vat' && P.outline !== 'rechthoek') P.L = P.W; schedule(); }));
  f.querySelectorAll('input[type=checkbox]').forEach((el) => el.addEventListener('change', () => { P[el.dataset.c] = el.checked; if (el.dataset.c === 'lid' && el.checked) P.slant = 0; renderFields(); schedule(); }));
}

// ---------- woorden lezen ----------
function readText() {
  const t = $('say').value.trim(); if (!t) return;
  const R = parse(t); P = paramsFrom(R); zz.read = R;
  let h = '<div class="hint" style="margin-bottom:4px">Zo las ik het:</div>';
  if (R.guessed) h += `<span class="tag obj">Vaas <q>(geen ding herkend, ik begin met een vaas)</q></span>`;
  for (const r of R.read) h += `<span class="tag ${r.kind}">${esc(r.l)}${r.kind !== 'obj' || norm(r.t) !== norm(r.l) ? ` <q>"${esc(r.t)}"</q>` : ''}</span>`;
  if (R.typos.length) h += `<div class="miss">✎ Tikfout verbeterd: ${R.typos.map(([a, b]) => `${esc(a)} → ${esc(b)}`).join(', ')}</div>`;
  if (R.unknown.length) h += `<div class="miss">❓ Niet begrepen: ${R.unknown.map(esc).join(', ')}</div>`;
  if (R.unused.length) h += `<div class="miss">↷ Niet gebruikt: ${R.unused.map(esc).join(', ')}</div>`;
  if (R.notyet.length) h += `<div class="miss">⏳ Kan ik (nog) niet: ${R.notyet.map(esc).join(', ')}</div>`;
  $('read').innerHTML = h; renderFields(); schedule(0);
}
const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
$('sayForm').addEventListener('submit', (e) => { e.preventDefault(); readText(); });
$('presets').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; $('say').value = b.dataset.t; readText(); });
for (const id of ['bedX', 'bedY', 'bedZ']) $(id).addEventListener('change', () => schedule());
$('view').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; $('view').querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); view = b.dataset.v; show(result, true); });

// ---------- three.js ----------
const viewer = $('viewer');
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setClearColor(0x000000, 0); renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
viewer.prepend(renderer.domElement);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(35, 1, 1, 6000);
const controls = new OrbitControls(camera, renderer.domElement); controls.enableDamping = true;
scene.add(new THREE.HemisphereLight(0xffffff, 0x9a8f7a, 1.5));
const sun = new THREE.DirectionalLight(0xffffff, 2.1); sun.position.set(80, 200, 120); scene.add(sun);
const sun2 = new THREE.DirectionalLight(0xffffff, 0.6); sun2.position.set(-120, 60, -90); scene.add(sun2);
const group = new THREE.Group(); group.rotation.x = -Math.PI / 2; scene.add(group);
const mats = [new THREE.MeshStandardMaterial({ color: 0xd94f45, roughness: 0.45 }), new THREE.MeshStandardMaterial({ color: 0x2e8b57, roughness: 0.45 })];
let meshes = [];
function geomFrom(m) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(m.pos, 3)); g.setIndex(new THREE.BufferAttribute(m.idx, 1)); const flat = g.toNonIndexed(); flat.computeVertexNormals(); g.dispose(); return flat; }
function fitView() {
  const box = new THREE.Box3().setFromObject(group); if (box.isEmpty()) return;
  const c = box.getCenter(new THREE.Vector3()); const s = box.getSize(new THREE.Vector3());
  const vf = THREE.MathUtils.degToRad(camera.fov) / 2, hf = Math.atan(Math.tan(vf) * camera.aspect);
  const r = s.length() / 2; const d = Math.max(r / Math.sin(Math.min(vf, hf)), 40) * 1.05;
  controls.target.copy(c); const dir = new THREE.Vector3(0.55, 0.55, 0.95).normalize(); camera.position.copy(c).addScaledVector(dir, d); camera.near = d / 50; camera.far = d * 20; camera.updateProjectionMatrix(); controls.update();
}
function resize() { const w = viewer.clientWidth, h = viewer.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); if (meshes.length) fitView(); }
new ResizeObserver(resize).observe(viewer); resize();
(function loop() { requestAnimationFrame(loop); controls.update(); renderer.render(scene, camera); })();
let lastKey = '';
function show(r, refit = false) {
  if (!r) return;
  $('svgView').hidden = view !== 'snijden'; if (view === 'snijden') { $('svgView').innerHTML = r.svg.replace(/width="[^"]*mm" height="[^"]*mm"/, 'style="max-width:100%;max-height:100%;width:100%;height:100%"'); return; }
  for (const m of meshes) { group.remove(m); m.geometry.dispose(); } meshes = [];
  for (const q of r.parts) {
    const me = new THREE.Mesh(geomFrom(view === 'bed' ? q.printMesh : q.mesh), mats[q.color] || mats[0]);
    if (view === 'tafel' && q.assemble) { me.rotation.x = Math.PI; me.position.set(q.assemble.dx, 0, q.assemble.dz + 0.3); }
    meshes.push(me);
  }
  if (view === 'bed') { const b = [+$('bedX').value || 270, +$('bedY').value || 270]; const bed = new THREE.Mesh(new THREE.PlaneGeometry(b[0], b[1]), new THREE.MeshBasicMaterial({ color: 0x9aa3b5, transparent: true, opacity: 0.35, side: THREE.DoubleSide }));
    const W = r.info.layout[0], L = r.info.layout[1]; bed.position.set(W / 2, L / 2, -0.05); meshes.push(bed); }
  group.add(...meshes);
  const key = view + P.obj; if (refit || key !== lastKey) fitView(); lastKey = key;
}

// ---------- opbouwen ----------
let timer = null, pending = false;
function schedule(ms = 120) { clearTimeout(timer); timer = setTimeout(rebuild, ms); }
async function rebuild() {
  if (!wasm || !P) return;
  if (zz.busy) { pending = true; return; }
  zz.busy = true; $('busy').style.display = 'block';
  await new Promise((r) => setTimeout(r, 0));
  try {
    const t0 = performance.now();
    const p = { ...P, bed: [+$('bedX').value || 270, +$('bedY').value || 270, +$('bedZ').value || 270] };
    const r = build(wasm, p); result = r; zz.info = r.info; zz.p = p; zz.error = null; zz.builds++;
    show(r);
    const i = r.info;
    $('info').innerHTML = r.parts.map((q) => `<b>${esc(q.name)}</b> ${q.size.map((v) => nl(v, 0)).join(' × ')} mm`).join(' · ') + ` · ongeveer <b>${nl(i.grams, 0)} g</b> PLA (massief gerekend, met vulling minder)` + (i.pocket ? ` · gat Ø ${nl(i.pocket.r * 2, 1)} mm, ${nl(i.pocket.d, 0)} mm diep` : '');
    const errs = i.checks.filter((c) => c.lvl === 'err').length, warns = i.checks.filter((c) => c.lvl === 'warn').length;
    $('verdict').className = 'verdict ' + (errs ? 'err' : warns ? 'warn' : 'ok');
    $('verdict').textContent = errs ? `✖ ${errs} probleem${errs > 1 ? 'en' : ''} om eerst op te lossen` : warns ? `✔ Te printen, met ${warns} aandachtspunt${warns > 1 ? 'en' : ''}` : '✔ Printklaar';
    $('checks').innerHTML = i.checks.map((c) => `<li class="${c.lvl}">${esc(c.txt)}</li>`).join('');
    setStatus(`Klaar in ${Math.round(performance.now() - t0)} ms. Pas de schuifjes aan bij stap 2, of typ iets nieuws.`);
    $('dl3mf').disabled = $('dlStl').disabled = false; $('dlSvg').disabled = !r.svg;
    $('dlParts').innerHTML = r.parts.length > 1 ? r.parts.map((q, k) => `<button class="btn" type="button" data-k="${k}">STL ${esc(q.name.toLowerCase())}</button>`).join(' ') : '';
  } catch (e) {
    console.warn(e); zz.error = String(e.message || e);
    setStatus('Dit lukte niet: ' + zz.error + '. Verander een schuifje of typ het anders.', 'err');
  } finally {
    zz.busy = false; $('busy').style.display = 'none';
    if (pending) { pending = false; schedule(); }
  }
}
function setStatus(html, cls = '') { const s = $('status'); s.innerHTML = html; s.className = 'status ' + cls; }
function fileBase() { return ($('say').value || P.obj).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase().slice(0, 50) || 'vorm'; }
function download(bytes, name, type) { const url = URL.createObjectURL(new Blob([bytes], { type })); const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 5000); }
zz.threemf = () => to3MF(result.parts, fileBase(), ['#D94F45', '#2E8B57'], zz.p.bed);
zz.stl = (k) => toSTL(k === undefined ? result.parts.map((q) => q.printMesh) : [result.parts[k].printMesh], fileBase());
zz.svg = () => result.svg;
zz.say = (t) => { $('say').value = t; readText(); };
zz.view = (v) => $('view').querySelector(`[data-v="${v}"]`).click();
$('dl3mf').onclick = () => result && download(zz.threemf(), fileBase() + '_U1.3mf', 'model/3mf');
$('dlStl').onclick = () => result && download(zz.stl(), fileBase() + '.stl', 'model/stl');
$('dlParts').onclick = (e) => { const b = e.target.closest('button'); if (!b || !result) return; const k = +b.dataset.k; download(zz.stl(k), fileBase() + '-' + result.parts[k].name.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '.stl', 'model/stl'); };
$('dlSvg').onclick = () => result && download(new TextEncoder().encode(zz.svg()), fileBase() + (P.fam === 'plat' ? '' : '-onderzetter') + '_xtool.svg', 'image/svg+xml');

try {
  const m = await ManifoldModule(); m.setup(); wasm = m; zz.ready = true;
  readText();
} catch (e) {
  console.warn(e); zz.error = String(e.message || e);
  setStatus('Laden mislukt: ' + zz.error + '. Controleer je internetverbinding en herlaad de pagina.', 'err');
}
