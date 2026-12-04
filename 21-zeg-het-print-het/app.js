import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import ManifoldModule from 'https://cdn.jsdelivr.net/npm/manifold-3d@3.5.4/manifold.js';
import { parse, paramsFrom, OBJECTS, defaultsFor, clampParams } from './parse.js';
import { build, toSTL, to3MF, toPlatesZip, MARGIN } from './shapes.js';
import { partColor } from './split.js';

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
    ['H', 'Hoogte', 10, 600, 1, mm], ['D', 'Doorsnede boven', 20, 260, 1, mm], ['foot', 'Voet (t.o.v. boven)', 0.3, 2.8, 0.05, pct], ['bulge', 'Buik', 0, 1, 0.05, pct], ['neck', 'Hals (smaller bovenin)', 0, 1, 0.05, pct], ['curve', 'Ronding (100 % = recht)', 0.4, 1, 0.05, pct],
    ['sides', 'Aantal kanten', 3, 16, 1, cnt, (p) => p.section === 'veelhoek'], ['points', 'Aantal punten', 3, 12, 1, cnt, (p) => p.section === 'ster'], ['starDepth', 'Diepte tussen de punten (100 % = rond)', 0.4, 0.92, 0.01, pct, (p) => p.section === 'ster'],
    ['flutes', 'Aantal groeven', 4, 40, 1, cnt, (p) => p.section === 'groeven'], ['fluteDepth', 'Diepte groeven', 0.02, 0.2, 0.01, pct, (p) => p.section === 'groeven'],
    ['petals', 'Aantal bloembladen', 3, 12, 1, cnt, (p) => p.section === 'bloem'], ['petalDepth', 'Diepte tussen de blaadjes', 0.05, 0.35, 0.01, pct, (p) => p.section === 'bloem'],
    ['twist', 'Draaiing (van onder naar boven)', -180, 180, 5, deg], ['slant', 'Schuine rand', 0, 35, 1, deg, (p) => !p.lid], ['lean', 'Scheef (leunen)', 0, 20, 1, deg],
    ['wall', 'Wanddikte', 0.6, 5, 0.1, mm, (p) => !p.pocket], ['floor', 'Bodemdikte', 0.8, 6, 0.1, mm, (p) => !p.pocket], ['drainD', 'Afvoergat', 3, 12, 0.5, mm, (p) => p.drain], ['coaster', 'Onderzetter: rand om de voet', 0, 30, 1, mm],
  ],
  bak: [
    ['W', 'Breedte', 20, 800, 1, mm], ['L', 'Lengte', 20, 800, 1, mm, (p) => p.outline === 'rechthoek'], ['H', 'Hoogte', 8, 260, 1, mm], ['corner', 'Afgeronde hoeken', 0, 30, 0.5, mm, (p) => ['rechthoek', 'vierkant', 'veelhoek', 'ster'].includes(p.outline)],
    ['sides', 'Aantal kanten', 3, 12, 1, cnt, (p) => p.outline === 'veelhoek'], ['points', 'Aantal punten', 3, 10, 1, cnt, (p) => p.outline === 'ster'], ['starDepth', 'Diepte tussen de punten', 0.4, 0.85, 0.01, pct, (p) => p.outline === 'ster'],
    ['petals', 'Aantal bloembladen', 3, 12, 1, cnt, (p) => p.outline === 'bloem'], ['petalDepth', 'Diepte tussen de blaadjes', 0.05, 0.35, 0.01, pct, (p) => p.outline === 'bloem'],
    ['wall', 'Wanddikte', 0.8, 5, 0.1, mm], ['floor', 'Bodemdikte', 0.8, 5, 0.1, mm], ['div', 'Aantal vakken', 1, 6, 1, cnt], ['coaster', 'Onderlegger: rand eromheen', 0, 30, 1, mm],
  ],
  plat: [
    ['W', 'Breedte', 15, 800, 1, mm], ['L', 'Hoogte', 15, 800, 1, mm, (p) => p.outline === 'rechthoek'], ['T', 'Dikte (3D-print)', 0.8, 8, 0.2, mm], ['corner', 'Afgeronde hoeken', 0, 30, 0.5, mm, (p) => ['rechthoek', 'vierkant', 'veelhoek', 'ster'].includes(p.outline)],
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
  if (tooBigP(p)) {
    h += `<div class="splitbox"><label class="row"><input type="checkbox" id="f_split"${p.split !== false ? ' checked' : ''}> <b>Te groot voor de U1 → splitsen in delen</b></label>`;
    if (p.split !== false) {
      if (fam === 'bak') h += `<div><div class="hint" style="margin-bottom:4px">Verbinding</div><div class="seg" id="f_joint"><button type="button" data-v="puzzel"${p.joint !== 'pennen' ? ' class="on"' : ''}>🧩 Zwaluwstaart-puzzel</button><button type="button" data-v="pennen"${p.joint === 'pennen' ? ' class="on"' : ''}>📍 Paspennen</button></div></div>`;
      h += `<label><span class="lab">Speling in de naad (per kant)<b id="v_clr">${nl(p.clr ?? 0.2, 2)} mm</b></span><input type="range" id="f_clr" min="0.1" max="0.4" step="0.05" value="${p.clr ?? 0.2}"></label>`;
      if (fam !== 'vat') h += `<label class="row"><input type="checkbox" id="f_glue"${p.glue !== false ? ' checked' : ''}> Lijmgoot (0,4 mm extra ruimte aan de binnenkant)</label>`;
      h += `<div class="hint">${fam === 'bak' ? (p.joint === 'pennen' ? 'Paspennen: rechte naad, pennen van Ø 4 mm vast aan één deel en gaten in het andere. Eerst per rij in elkaar, dan de rijen.' : 'Puzzel: zwaluwstaarten in de bodem en in een verdikte wandstrook; je schuift de delen van bovenaf in elkaar. Het sterkst.') : fam === 'vat' ? 'Een hoge vorm wordt in ringen gesneden met een insteekkraag van 10 mm.' : 'Platte vormen krijgen zwaluwstaart-puzzelnaden.'} Speling 0,2 mm past meestal; zit het te strak, neem 0,25–0,3.</div></div>`;
    }
  }
  f.innerHTML = h;
  if ($('f_split')) $('f_split').onchange = () => { P.split = $('f_split').checked; renderFields(); schedule(); };
  if ($('f_joint')) $('f_joint').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; P.joint = b.dataset.v; renderFields(); schedule(); };
  if ($('f_clr')) $('f_clr').addEventListener('input', () => { P.clr = +$('f_clr').value; $('v_clr').textContent = nl(P.clr, 2) + ' mm'; schedule(250); });
  if ($('f_glue')) $('f_glue').onchange = () => { P.glue = $('f_glue').checked; schedule(); };
  $('f_obj').onchange = () => { const k = $('f_obj').value; const O = OBJECTS[k]; const keep = O.fam === P.fam ? { section: P.section, outline: P.outline } : {}; P = clampParams({ obj: k, fam: O.fam, ...defaultsFor(O.fam), ...O.p, ...keep }); renderFields(); schedule(); };
  $('f_sec').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; P[key] = b.dataset.v; if (fam !== 'vat' && b.dataset.v === 'vierkant') P.L = P.W; renderFields(); schedule(); };
  if ($('f_pocket')) $('f_pocket').onchange = () => { P.pocket = $('f_pocket').value; if (P.pocket) { P.handle = false; P.lid = false; } renderFields(); schedule(); };
  f.querySelectorAll('input[type=range][data-k]').forEach((el) => el.addEventListener('input', () => { const k = el.dataset.k; P[k] = +el.value; const d = F[fam].find((x) => x[0] === k); $('v_' + k).textContent = d[5](P[k]); if (['sides', 'points', 'flutes', 'petals'].includes(k) && fam !== 'vat' && P.outline !== 'rechthoek') P.L = P.W; schedule(); }));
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
for (const id of ['bedX', 'bedY', 'bedZ']) $(id).addEventListener('change', () => { if (P) renderFields(); schedule(); });
const bedNow = () => [+$('bedX').value || 270, +$('bedY').value || 270, +$('bedZ').value || 270];
// grof: is het groter dan het bed? (het echte antwoord komt uit de vorm)
function tooBigP(p) { const b = bedNow();
  if (p.fam === 'vat') return p.H > b[2] || p.D * Math.max(1, p.foot || 1) * (1 + (p.bulge || 0) * 0.6) > Math.min(b[0], b[1]) || (zz.info && zz.info.tooBig && zz.p && zz.p.obj === p.obj);
  const l = p.outline === 'rechthoek' ? p.L : p.W; return p.W > b[0] || l > b[1] || (p.fam === 'bak' && p.H > b[2]) || (zz.info && zz.info.tooBig && zz.p && zz.p.obj === p.obj && zz.p.W === p.W); }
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
  const split = r.info.split && r.parts.length > 1; const b = zz.p ? zz.p.bed : bedNow(); const cols = Math.ceil(Math.sqrt(r.info.plates || 1));
  const plateAt = (k) => [(k % cols) * (b[0] + 40), -Math.floor(k / cols) * (b[1] + 40)];
  r.parts.forEach((q, k) => {
    const mat = split ? new THREE.MeshStandardMaterial({ color: new THREE.Color(partColor(k)), roughness: 0.45 }) : (mats[q.color] || mats[0]);
    const me = new THREE.Mesh(geomFrom(view === 'bed' ? q.printMesh : q.mesh), mat);
    if (view === 'tafel' && q.assemble) { me.rotation.x = Math.PI; me.position.set(q.assemble.dx, 0, q.assemble.dz + (split ? 8 : 0.3)); }
    if (view === 'tafel' && split && r.info.split.kind !== 'vat') { // iets uit elkaar, zodat je de naden ziet
      const bb = new THREE.Box3().setFromBufferAttribute(me.geometry.attributes.position); const c = bb.getCenter(new THREE.Vector3()); if (q.assemble) c.y = -c.y;
      const l = Math.hypot(c.x, c.y) || 1; me.position.x += c.x / l * 3; me.position.y += c.y / l * 3; }
    if (view === 'tafel' && split && r.info.split.kind === 'vat') me.position.z += (q.ring || 0) * 6;
    if (view === 'bed' && q.plate !== undefined) { const [ox, oy] = plateAt(q.plate); me.position.set(ox, oy, 0); }
    meshes.push(me);
  });
  if (view === 'bed') { const np = r.info.split ? r.info.plates : 1;
    for (let k = 0; k < np; k++) { const bed = new THREE.Mesh(new THREE.PlaneGeometry(b[0], b[1]), new THREE.MeshBasicMaterial({ color: 0x9aa3b5, transparent: true, opacity: 0.35, side: THREE.DoubleSide }));
      if (r.info.split) { const [ox, oy] = plateAt(k); bed.position.set(ox + b[0] / 2, oy + b[1] / 2, -0.05); } else { const W = r.info.layout[0], L = r.info.layout[1]; bed.position.set(W / 2, L / 2, -0.05); }
      meshes.push(bed); } }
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
    const p = { ...P, bed: bedNow() };
    const r = build(wasm, p); result = r; zz.info = r.info; zz.p = p; zz.error = null; zz.builds++;
    show(r);
    const i = r.info;
    const sp = i.split && r.parts.length > 1;
    $('info').innerHTML = (sp ? `<b>${r.parts.length} delen op ${i.plates} plat${i.plates > 1 ? 'en' : 'e'}</b>: ` + r.parts.map((q, k) => `<span style="color:${partColor(k)}">■</span> ${esc(q.label)} ${q.size.slice(0, 2).map((v) => nl(v, 0)).join('×')}${q.size[2] > 20 ? '×' + nl(q.size[2], 0) : ''}`).join(' · ') : r.parts.map((q) => `<b>${esc(q.name)}</b> ${q.size.map((v) => nl(v, 0)).join(' × ')} mm`).join(' · ')) + ` · ongeveer <b>${nl(i.grams, 0)} g</b> PLA (massief gerekend, met vulling minder)` + (i.pocket ? ` · gat Ø ${nl(i.pocket.r * 2, 1)} mm, ${nl(i.pocket.d, 0)} mm diep` : '');
    const errs = i.checks.filter((c) => c.lvl === 'err').length, warns = i.checks.filter((c) => c.lvl === 'warn').length;
    $('verdict').className = 'verdict ' + (errs ? 'err' : warns ? 'warn' : 'ok');
    $('verdict').textContent = errs ? `✖ ${errs} probleem${errs > 1 ? 'en' : ''} om eerst op te lossen` : warns ? `✔ Te printen, met ${warns} aandachtspunt${warns > 1 ? 'en' : ''}` : '✔ Printklaar';
    $('checks').innerHTML = i.checks.map((c) => `<li class="${c.lvl}">${esc(c.txt)}</li>`).join('');
    setStatus(`Klaar in ${Math.round(performance.now() - t0)} ms. Pas de schuifjes aan bij stap 2, of typ iets nieuws.`);
    $('dl3mf').disabled = $('dlStl').disabled = false; $('dlStl').hidden = !!(r.info.split && r.parts.length > 1); $('dlSvg').disabled = !r.svg;
    $('dlParts').innerHTML = r.parts.length > 1 ? r.parts.map((q, k) => `<button class="btn" type="button" data-k="${k}">STL ${esc(sp ? q.label : q.name.toLowerCase())}</button>`).join(' ') : '';
    $('dlZip').hidden = !sp; $('dl3mf').textContent = sp ? `⬇ 3MF voor de U1 (${i.plates} plat${i.plates > 1 ? 'en' : 'e'})` : '⬇ 3MF voor de U1';
    $('planCard').hidden = !sp; if (sp) { $('plan').innerHTML = i.split.svg.replace(/ width="[^"]*" height="[^"]*"/, ' style="width:100%;height:auto;max-height:640px"'); $('planInfo').innerHTML = planText(r, i); }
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
zz.zip = () => toPlatesZip(result.parts, fileBase(), ['#D94F45', '#2E8B57'], zz.p.bed, result.info.split && result.info.split.svg, readmeText(result));
zz.plan = () => result.info.split && result.info.split.svg;
function planText(r, i) {
  const s = i.split; const lids = r.parts.filter((q) => q.isLid).length;
  if (s.kind === 'vat') return `Zet de ringen op elkaar, van 1 (onder) naar ${r.parts.length - lids}. De kraag van elke ring schuift in de ring erboven. Lijm de naad rondom.`;
  return `${s.joint === 'pennen' ? 'Leg de delen per rij tegen elkaar (de pennen in de gaten), en schuif daarna de rijen tegen elkaar.' : 'Leg deel 1 neer en schuif de andere delen er <b>van bovenaf</b> in: de zwaluwstaarten haken in elkaar.'} Het cijfer staat ${s.kind === 'plat' ? 'gespiegeld aan de onderkant' : 'aan de binnenkant'} van elk deel.${lids ? ' Het deksel zet je net zo in elkaar (d1, d2 …), met de binnenkant naar boven.' : ''} Eerst droog passen, dan pas lijmen.`;
}
function readmeText(r) {
  const i = r.info; const L = [`Zeg het, print het - ${$('say').value}`, '', `${r.parts.length} delen op ${i.plates} platen (bed ${zz.p.bed.join(' x ')} mm, ${MARGIN} mm marge).`, ''];
  for (const q of r.parts) L.push(`${q.name}: ${q.size.map((v) => Math.round(v)).join(' x ')} mm, plaat ${q.plate + 1}${q.rotated ? `, ${q.rotated} graden gedraaid` : ''}`);
  L.push('', 'In elkaar zetten:', planText(r, i).replace(/<[^>]+>/g, ''), '', 'Lijm (PLA/PETG): secondelijm (CA, gel) met activator is snel; 2K-epoxy is sterker en vult kiertjes; voor PLA kan ook speciale 3D-printlijm.', 'Eerst droog passen, dan lijmen en vastzetten met tape of klemmen.', '');
  return L.join('\r\n');
}
zz.say = (t) => { $('say').value = t; readText(); };
zz.cam = (pos, tgt) => { camera.position.set(...pos); controls.target.set(...tgt); camera.near = 1; camera.updateProjectionMatrix(); controls.update(); };
zz.view = (v) => $('view').querySelector(`[data-v="${v}"]`).click();
$('dl3mf').onclick = () => result && download(zz.threemf(), fileBase() + '_U1.3mf', 'model/3mf');
$('dlStl').onclick = () => result && download(zz.stl(), fileBase() + '.stl', 'model/stl');
$('dlParts').onclick = (e) => { const b = e.target.closest('button'); if (!b || !result) return; const k = +b.dataset.k; download(zz.stl(k), fileBase() + '-' + result.parts[k].name.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '.stl', 'model/stl'); };
$('dlZip').onclick = () => result && download(zz.zip(), fileBase() + '_platen.zip', 'application/zip');
$('dlPlanSvg').onclick = () => result && zz.plan() && download(new TextEncoder().encode(zz.plan()), fileBase() + '_bouwplan.svg', 'image/svg+xml');
$('dlPlanPng').onclick = async () => { if (!result || !zz.plan()) return; const svg = zz.plan(); const img = new Image(); const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  img.onload = () => { const k = 3; const c = document.createElement('canvas'); c.width = img.width * k; c.height = img.height * k; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
    c.toBlob((b) => b.arrayBuffer().then((buf) => download(new Uint8Array(buf), fileBase() + '_bouwplan.png', 'image/png')), 'image/png'); }; img.src = url; };
$('dlSvg').onclick = () => result && download(new TextEncoder().encode(zz.svg()), fileBase() + (P.fam === 'plat' ? '' : '-onderzetter') + '_xtool.svg', 'image/svg+xml');

try {
  const m = await ManifoldModule(); m.setup(); wasm = m; zz.ready = true;
  readText();
} catch (e) {
  console.warn(e); zz.error = String(e.message || e);
  setStatus('Laden mislukt: ' + zz.error + '. Controleer je internetverbinding en herlaad de pagina.', 'err');
}
