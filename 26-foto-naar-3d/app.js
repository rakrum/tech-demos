// Tech demo 26 · Foto naar 3D-figuur
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { zipSync } from 'fflate';
import { Client, handle_file } from '@gradio/client';
import ManifoldModule from 'manifold-3d';
import { toPrintSpace, voxelize, marchingCubes, buildParts, toSTL, to3MFFiles } from './print.js';

const $ = (id) => document.getElementById(id);
const TF_URL = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.1';
const HEIC_URL = 'https://cdn.jsdelivr.net/npm/heic2any@0.0.4/dist/heic2any.min.js';
const MAX_WAIT_S = 300;   // langer in de wachtrij? Dan de volgende Space proberen
const st = { photo: null, cut: null, glb: null, srcTris: null, parts: null, base: 'sokkel', busy: false, cancel: null, engineUsed: '', name: 'figuur' };
window.TD26 = st; // voor tests
st.cam = (x, y, z) => { camera.position.set(x, y, z); };

// ---------- status ----------
function setStatus(msg, kind = '') { const el = $('status'); el.innerHTML = msg; el.className = 'status' + (kind ? ' ' + kind : ''); }
function setPrint(msg, kind = '') { const el = $('printStatus'); el.innerHTML = msg; el.className = 'status' + (kind ? ' ' + kind : ''); }
function prog(p) { const el = $('prog'); if (p === null) { el.hidden = true; return; } el.hidden = false; el.classList.toggle('indet', p < 0); el.firstElementChild.style.width = p < 0 ? '' : Math.round(p * 100) + '%'; }
const esc = (s) => String(s).replace(/[<>&]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' }[c]));

// ---------- Spaces ----------
const SPACES = {
  blip: { id: 'weikaih/BLIP-3D', name: 'BLIP-3D', lic: 'CC BY-NC 4.0 (niet-commercieel)', note: 'vraagt 270 s GPU per model; zonder Hugging Face PRO geweigerd' },
  trellis2: { id: 'microsoft/TRELLIS.2', name: 'TRELLIS.2 (Microsoft)', lic: 'MIT', note: 'vraagt 360 s GPU per model; zonder PRO geweigerd' },
  trellis2b: { id: 'cpuai/TRELLIS-2', name: 'TRELLIS.2 (kopie cpuai)', lic: 'MIT', note: 'vraagt 180 s + 120 s GPU; lukt alleen als je gratis GPU-tijd nog (bijna) vol is' },
  trellis: { id: 'trellis-community/TRELLIS', name: 'TRELLIS (community)', lic: 'MIT', rot: -90, note: 'vraagt 120 s GPU, klaar in ±30 s; werkt zonder account' },
};
const ORDER = ['blip', 'trellis2', 'trellis2b', 'trellis'];
function renderSpaces() {
  $('spaces').innerHTML = ORDER.map((k) => {
    const s = SPACES[k];
    return `<li><span class="dot ${s.dot || ''}"></span><span><span class="nm">${s.name}</span> · <a href="https://huggingface.co/spaces/${s.id}" target="_blank" rel="noopener">Space openen</a></span><span class="st">${esc(s.live || 'status ophalen…')} · ${esc(s.note)} · licentie ${s.lic}</span></li>`;
  }).join('');
}
async function checkSpaces() {
  renderSpaces();
  await Promise.all(ORDER.map(async (k) => {
    const s = SPACES[k];
    try {
      const r = await fetch('https://huggingface.co/api/spaces/' + s.id);
      const j = await r.json();
      const stage = j.runtime?.stage || 'onbekend';
      s.stage = stage;
      s.live = { RUNNING: 'draait', SLEEPING: 'slaapt (wordt bij gebruik wakker, duurt even)', BUILDING: 'wordt gebouwd', PAUSED: 'gepauzeerd', RUNTIME_ERROR: 'kapot (fout)', CONFIG_ERROR: 'kapot (configuratiefout)' }[stage] || stage;
      s.dot = stage === 'RUNNING' ? (k === 'trellis' ? 'ok' : 'warn') : stage === 'SLEEPING' || stage === 'BUILDING' ? 'warn' : 'err';
    } catch { s.live = 'status onbekend'; }
  }));
  renderSpaces();
}

function explain(err) {
  const m = String(err?.message || err || '');
  if (/GPU duration|larger than the maximum allowed/i.test(m)) return { code: 'pro', text: 'vraagt meer GPU-tijd per model dan zonder Hugging Face PRO mag' };
  if (/quota/i.test(m)) {
    const r = m.match(/(\d+)s requested vs\.? (\d+)s left/), t = m.match(/Try again in (\d+:\d+:\d+)/);
    let extra = r ? ` (nodig ${r[1]} s, over ${r[2]} s)` : '';
    if (t && t[1] !== '0:00:00') extra += `; weer beschikbaar over ${t[1]} (uu:mm:ss)`;
    return { code: 'quota', text: 'je gratis GPU-tijd (ZeroGPU-quotum, per internetverbinding) is nu op' + extra };
  }
  if (/queue.*full|too many/i.test(m)) return { code: 'queue', text: 'de wachtrij is vol' };
  if (/wachtrij te lang/i.test(m)) return { code: 'queue', text: m };
  if (/sleep|starting|building|Could not resolve app config|Space metadata/i.test(m)) return { code: 'down', text: 'de Space is niet bereikbaar of start nog op' };
  if (/abort|gestopt/i.test(m)) return { code: 'stop', text: 'gestopt' };
  return { code: 'err', text: m.slice(0, 200) || 'onbekende fout' };
}

// één opdracht met wachtrij-meldingen; gooit een fout bij fout/te lange wachtrij
async function runJob(client, label, ep, data) {
  const job = client.submit(ep, data);
  const t0 = performance.now();
  let out = null, lastErr = null;
  st.cancel = () => { try { job.cancel(); } catch {} lastErr = new Error('gestopt'); };
  for await (const m of job) {
    if (m.type === 'status') {
      const waited = (performance.now() - t0) / 1000;
      if (m.stage === 'pending' && m.queue && m.position > 0) {
        setStatus(`⏳ ${label}: in de wachtrij, plek ${m.position + 1}${m.size ? ' van ' + m.size : ''}${m.eta ? `, nog ongeveer ${Math.round(m.eta)} s` : ''}…`);
        if (m.eta && m.eta > MAX_WAIT_S) { try { job.cancel(); } catch {} lastErr = new Error(`wachtrij te lang (ongeveer ${Math.round(m.eta / 60)} min)`); break; }
      } else if (m.stage === 'pending' || m.stage === 'generating') {
        setStatus(`⚙️ ${label}: bezig${m.progress_data?.[0]?.desc ? ' (' + esc(m.progress_data[0].desc) + ')' : ''}… ${Math.round(waited)} s`);
      }
      if (waited > MAX_WAIT_S + 240) { try { job.cancel(); } catch {} lastErr = new Error('wachtrij te lang (meer dan 9 minuten)'); break; }
      if (m.stage === 'error') { lastErr = new Error(m.message || m.title || 'fout in de Space'); break; }
      if (m.stage === 'complete') break;
    } else if (m.type === 'data') out = m.data;
    if (lastErr) break;
  }
  st.cancel = null;
  if (lastErr) throw lastErr;
  if (!out) throw new Error('geen resultaat van de Space');
  return out;
}

const fileUrl = (x) => (Array.isArray(x) ? fileUrl(x[0]) : x && typeof x === 'object' ? (x.url || x.value?.url || (x.path ? null : null)) : typeof x === 'string' ? x : null);

async function generateWith(key, blob) {
  const s = SPACES[key];
  setStatus(`🔌 Verbinden met ${s.name}…`);
  const client = await Client.connect(s.id, { events: ['data', 'status'] });
  if (key === 'blip') {
    const d = await runJob(client, s.name, '/dispatch', { i: handle_file(blob), g: [], t: '', s: 0, r: true, k1: 24, k2: 7.5, k3: 24, k4: 7.5, k5: 24, k6: 2, nf: 200000, tr: 1024, rm: true });
    return fileUrl(d[1]);
  }
  if (key === 'trellis2') {
    await client.predict('/start_session', {}).catch(() => {});
    const pre = await runJob(client, s.name + ' (voorbereiden)', '/preprocess_image', { input: handle_file(blob) });
    const d = await runJob(client, s.name, '/generate_glb', { image: pre[0], seed: Math.floor(Math.random() * 1e6), resolution: '512', ss_guidance_strength: 7.5, ss_guidance_rescale: 0.7, ss_sampling_steps: 12, ss_rescale_t: 5, shape_slat_guidance_strength: 7.5, shape_slat_guidance_rescale: 0.5, shape_slat_sampling_steps: 12, shape_slat_rescale_t: 3, tex_slat_guidance_strength: 1, tex_slat_guidance_rescale: 0, tex_slat_sampling_steps: 12, tex_slat_rescale_t: 3, decimation_target: 200000, texture_size: 1024 });
    return fileUrl(d[0]);
  }
  if (key === 'trellis2b') {
    await client.predict('/start_session', {}).catch(() => {});
    const pre = await runJob(client, s.name + ' (voorbereiden)', '/preprocess_image', [handle_file(blob)]);
    await runJob(client, s.name, '/image_to_3d', [pre[0], Math.floor(Math.random() * 1e6), '512', 7.5, 0.7, 12, 5, 7.5, 0.5, 12, 3, 1, 0, 12, 3]);
    const d = await runJob(client, s.name + ' (GLB maken)', '/extract_glb', [null, 200000, 1024]);
    return fileUrl(d[0]) || fileUrl(d[1]);
  }
  // trellis (v1)
  await client.predict('/start_session', {}).catch(() => {});
  const pre = await runJob(client, s.name + ' (voorbereiden)', '/preprocess_image', [handle_file(blob)]);
  const d = await runJob(client, s.name, '/generate_and_extract_glb', [pre[0], [], null, Math.floor(Math.random() * 1e6), 7.5, 12, 3, 12, 'stochastic', 0.95, 1024]);
  return fileUrl(d[2]) || fileUrl(d[3]);
}

async function generate() {
  if (st.busy || !st.photo) return;
  st.busy = true; lockUi(true); $('cancel').hidden = false; prog(-1);
  const blob = st.cut || st.photo.blob;
  const pick = $('engine').value;
  const order = pick === 'auto' ? ORDER : [pick];
  const notes = [];
  try {
    for (const key of order) {
      try {
        const url = await generateWith(key, blob);
        if (!url) throw new Error('de Space gaf geen GLB-bestand terug');
        setStatus(`⬇️ 3D-model downloaden van ${SPACES[key].name}…`);
        const r = await fetch(url);
        if (!r.ok) throw new Error('GLB downloaden mislukt (HTTP ' + r.status + ')');
        st.engineUsed = SPACES[key].name;
        st.baseRot = SPACES[key].rot || 0;
        await loadGlb(await r.arrayBuffer(), `gemaakt met ${SPACES[key].name}`);
        if (notes.length) setStatus(`✅ Klaar met <b>${SPACES[key].name}</b>. Eerder geprobeerd: ${notes.join('; ')}.`, 'ok');
        return;
      } catch (e) {
        console.warn(key, e);
        const x = explain(e);
        if (x.code === 'stop') { setStatus('Gestopt.', 'warn'); return; }
        notes.push(`${SPACES[key].name}: ${x.text}`);
        SPACES[key].live = 'net geprobeerd: ' + x.text; SPACES[key].dot = 'err'; renderSpaces();
        if (order.indexOf(key) < order.length - 1) setStatus(`↪️ ${SPACES[key].name} lukt niet (${esc(x.text)}). Ik probeer de volgende…`, 'warn');
      }
    }
    const quota = notes.some((n) => /quotum/.test(n));
    setStatus(`❌ Geen enkele Space kon nu een model maken.<br>${notes.map((n) => '• ' + esc(n)).join('<br>')}<br>${quota ? 'Je gratis GPU-tijd is op: probeer het later (meestal binnen een dag) opnieuw, of ' : 'Probeer het later nog eens, of '}open een Space hierboven, maak daar het model en laad de GLB hier met <b>Eigen GLB laden</b>.`, 'err');
  } finally {
    st.busy = false; lockUi(false); $('cancel').hidden = true; prog(null);
  }
}

// ---------- foto laden ----------
function loadScript(src) { return new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('kon ' + src + ' niet laden')); document.head.appendChild(s); }); }
async function sniff(file) {
  const b = new Uint8Array(await file.slice(0, 32).arrayBuffer());
  const asc = String.fromCharCode(...b.slice(4, 12));
  if (/ftyp(heic|heix|hevc|heim|heis|mif1|msf1)/.test(asc)) return 'heic';
  if (b[0] === 0xff && b[1] === 0xd8) return 'jpeg';
  if (b[0] === 0x89 && b[1] === 0x50) return 'png';
  if (String.fromCharCode(...b.slice(8, 12)) === 'WEBP') return 'webp';
  if (/ftypavif/.test(asc)) return 'avif';
  if (b[0] === 0x47 && b[1] === 0x49) return 'gif';
  return '';
}
async function toImageBlob(file) {
  const kind = (await sniff(file)) || (/\.(heic|heif)$/i.test(file.name || '') ? 'heic' : '');
  if (kind === 'heic' || /heic|heif/i.test(file.type)) {
    setStatus('iPhone-foto (HEIC) omzetten…');
    if (!window.heic2any) await loadScript(HEIC_URL);
    const out = await window.heic2any({ blob: new Blob([await file.arrayBuffer()], { type: 'image/heic' }), toType: 'image/jpeg', quality: 0.92 });
    return Array.isArray(out) ? out[0] : out;
  }
  if (!kind && !/^image\//.test(file.type)) throw new Error('Dit bestand herken ik niet als foto. Kies een JPG, PNG, WEBP of HEIC.');
  return file.type ? file : new Blob([await file.arrayBuffer()], { type: 'image/' + (kind || 'jpeg') });
}
function blobToImage(blob) { return new Promise((res, rej) => { const u = URL.createObjectURL(blob); const im = new Image(); im.onload = () => res(im); im.onerror = () => rej(new Error('Kon de foto niet openen.')); im.src = u; }); }
const canvasBlob = (c, type = 'image/png', q) => new Promise((res) => c.toBlob(res, type, q));

async function handlePhoto(file, name) {
  if (st.busy) return;
  st.busy = true; lockUi(true);
  try {
    const blob = await toImageBlob(file);
    const im = await blobToImage(blob);
    // verkleinen tot max 1024 px
    const s = Math.min(1, 1024 / Math.max(im.naturalWidth, im.naturalHeight));
    const c = document.createElement('canvas'); c.width = Math.round(im.naturalWidth * s); c.height = Math.round(im.naturalHeight * s);
    c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
    const small = await canvasBlob(c, 'image/jpeg', 0.92);
    st.photo = { blob: small, canvas: c, name: name || 'foto' };
    st.name = (name || 'figuur').replace(/\.[^.]+$/, '').replace(/[^\w\- ]+/g, '').trim().slice(0, 40) || 'figuur';
    st.cut = null;
    $('origBox').innerHTML = ''; const i1 = new Image(); i1.src = URL.createObjectURL(small); $('origBox').appendChild(i1);
    $('cutBox').textContent = $('cutout').checked ? 'Bezig…' : 'Doet de Space';
    if ($('cutout').checked) {
      try { await cutout(c); }
      catch (e) { console.warn(e); st.cut = null; $('cutBox').textContent = 'Lukt niet; de Space doet het'; setStatus('⚠️ Achtergrond weghalen in je browser lukte niet (' + esc(e.message || e) + '). Geen probleem: de Space haalt hem zelf weg.', 'warn'); }
    }
    $('go').disabled = false;
    if (!/⚠️/.test($('status').innerHTML)) setStatus(`Foto klaar${st.cut ? ', achtergrond weg' : ''}. Klik op <b>Maak 3D-model</b>.`, 'ok');
  } catch (e) {
    console.error(e); setStatus('❌ ' + esc(e.message || e), 'err');
  } finally { st.busy = false; lockUi(false); prog(null); }
}

// ---------- achtergrond weghalen (zoals demo 04) ----------
let ai = null;
async function loadAi() {
  if (ai) return ai;
  const tf = await import(TF_URL);
  let useGpu = false, dtype = 'fp32';
  try { const a = navigator.gpu && await navigator.gpu.requestAdapter(); if (a && a.limits.maxStorageBuffersPerShaderStage >= 11) { useGpu = true; dtype = a.features.has('shader-f16') ? 'fp16' : 'fp32'; } } catch {}
  const files = {};
  const progress_callback = (e) => {
    if (e.status === 'progress' && e.file) {
      files[e.file] = { l: e.loaded || 0, t: e.total || 0 };
      let l = 0, t = 0; for (const f of Object.values(files)) { l += f.l; t += f.t; }
      if (t) { prog(l / t); setStatus(`Uitknip-model downloaden (eenmalig): ${(l / 1e6).toFixed(0)} van ${(t / 1e6).toFixed(0)} MB…`); }
    }
  };
  const tryLoad = async (id, device, dt, input, logits) => {
    const processor = await tf.AutoProcessor.from_pretrained(id);
    const model = await tf.AutoModel.from_pretrained(id, { device, dtype: dt, progress_callback });
    return { tf, processor, model, input, logits };
  };
  if (useGpu) { try { ai = await tryLoad('onnx-community/BiRefNet_lite-ONNX', 'webgpu', dtype, 'input_image', true); return ai; } catch (e) { console.warn('BiRefNet faalde, ormbg', e); } }
  ai = await tryLoad('onnx-community/ormbg-ONNX', 'wasm', 'q8', 'pixel_values', false);
  return ai;
}
async function cutout(c) {
  setStatus('Uitknip-model laden…'); prog(-1);
  const A = await loadAi();
  setStatus('Achtergrond weghalen…'); prog(-1);
  const img = A.tf.RawImage.fromCanvas(c).rgb();
  const { pixel_values } = await A.processor(img);
  const out = await A.model({ [A.input]: pixel_values });
  let t = out.output_image ?? out.alphas ?? Object.values(out)[0];
  if (t.type !== 'float32') t = t.to('float32');
  const [, , mh, mw] = t.dims, d = t.data;
  const mc = document.createElement('canvas'); mc.width = mw; mc.height = mh;
  const md = mc.getContext('2d').createImageData(mw, mh);
  for (let i = 0; i < mw * mh; i++) { const v = A.logits ? 255 / (1 + Math.exp(-d[i])) : d[i] * 255; md.data[i * 4 + 3] = v; }
  mc.getContext('2d').putImageData(md, 0, 0);
  const W = c.width, H = c.height;
  const out2 = document.createElement('canvas'); out2.width = W; out2.height = H;
  const o = out2.getContext('2d', { willReadFrequently: true });
  o.drawImage(mc, 0, 0, W, H); o.globalCompositeOperation = 'source-in'; o.drawImage(c, 0, 0);
  // bijsnijden tot het onderwerp + 10% rand, vierkant
  const px = o.getImageData(0, 0, W, H).data;
  let x0 = W, y0 = H, x1 = -1, y1 = -1;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (px[(y * W + x) * 4 + 3] > 128) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < 0) throw new Error('geen onderwerp gevonden op de foto');
  const side = Math.round(Math.max(x1 - x0, y1 - y0) * 1.2);
  const sq = document.createElement('canvas'); sq.width = sq.height = Math.min(1024, side);
  const k = sq.width / side;
  sq.getContext('2d').drawImage(out2, ((x0 + x1) / 2 - side / 2), ((y0 + y1) / 2 - side / 2), side, side, 0, 0, sq.width, sq.height);
  st.cut = await canvasBlob(sq, 'image/png');
  $('cutBox').innerHTML = ''; const i2 = new Image(); i2.src = URL.createObjectURL(st.cut); $('cutBox').appendChild(i2);
  prog(null);
  void k;
}

// ---------- 3D-weergave ----------
const canvas = $('view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setClearColor(0x000000, 0);
renderer.setPixelRatio(Math.min(2, devicePixelRatio));
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.9;
const camera = new THREE.PerspectiveCamera(35, 1, 1, 5000);
camera.position.set(170, -230, 150); camera.up.set(0, 0, 1);
const controls = new OrbitControls(camera, canvas); controls.target.set(0, 0, 40); controls.enableDamping = true;
scene.add(new THREE.HemisphereLight(0xffffff, 0x8890a0, 0.8));
const sun = new THREE.DirectionalLight(0xffffff, 1.2); sun.position.set(120, -160, 260); scene.add(sun);
const fill = new THREE.DirectionalLight(0xffffff, 0.6); fill.position.set(-150, 120, 80); scene.add(fill);
const grid = new THREE.GridHelper(270, 27, 0x8a93a8, 0xc3c8d4); grid.rotation.x = Math.PI / 2; scene.add(grid);
const colorGroup = new THREE.Group(), printGroup = new THREE.Group(); scene.add(colorGroup, printGroup);
let viewMode = 'color';
function resize() { const w = canvas.clientWidth, h = canvas.clientHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
new ResizeObserver(resize).observe(canvas); resize();
renderer.setAnimationLoop(() => { controls.update(); renderer.render(scene, camera); });
function setView(v) {
  viewMode = v;
  for (const b of $('viewSeg').children) b.classList.toggle('on', b.dataset.v === v);
  colorGroup.visible = v === 'color'; printGroup.visible = v === 'print';
}
function frame(h, w) { const d = Math.max(h, w) * 2.3 + 60; controls.target.set(0, 0, h * 0.45); camera.position.set(d * 0.55, -d * 0.75, h * 0.45 + d * 0.45); }

// ---------- GLB inlezen ----------
async function loadGlb(buf, label) {
  const gltf = await new GLTFLoader().parseAsync(buf, '');
  const root = gltf.scene; root.updateMatrixWorld(true);
  const tris = []; const v = new THREE.Vector3();
  root.traverse((o) => {
    if (!o.isMesh || !o.geometry?.attributes?.position) return;
    const g = o.geometry, pos = g.attributes.position, idx = g.index;
    const n = idx ? idx.count : pos.count;
    for (let i = 0; i < n; i++) { v.fromBufferAttribute(pos, idx ? idx.getX(i) : i).applyMatrix4(o.matrixWorld); tris.push(v.x, v.y, v.z); }
  });
  if (!tris.length) throw new Error('Het GLB-bestand bevat geen 3D-vorm.');
  st.srcTris = new Float32Array(tris); st.glb = buf;
  // kleurmodel in printstand zetten (Z omhoog, schaal = hoogte)
  colorGroup.clear();
  const holder = new THREE.Group(); holder.add(root);
  root.rotation.x = Math.PI / 2; // glTF Y-omhoog -> Z-omhoog
  colorGroup.add(holder); st.colorRoot = holder;
  $('vempty').hidden = true;
  setStatus(`✅ 3D-model geladen (${label}, ${(st.srcTris.length / 9).toLocaleString('nl-NL')} driehoeken). Printversie maken…`, 'ok');
  setView('color');
  await rebuild();
  if (st.parts) setStatus(`✅ 3D-model klaar (${label}). Stel hieronder de hoogte en de voet in; staat de voorkant niet naar je toe, gebruik dan <b>Draaien op de voet</b>.`, 'ok');
}
function placeColorModel(heightMm, rotDeg) {
  const h = st.colorRoot; if (!h) return;
  h.scale.setScalar(1); h.position.set(0, 0, 0); h.rotation.set(0, 0, rotDeg * Math.PI / 180); h.updateMatrixWorld(true);
  const bb = new THREE.Box3().setFromObject(h);
  const k = heightMm / (bb.max.z - bb.min.z);
  h.scale.setScalar(k); h.updateMatrixWorld(true);
  const b2 = new THREE.Box3().setFromObject(h);
  h.position.set(-(b2.min.x + b2.max.x) / 2, -(b2.min.y + b2.max.y) / 2, -b2.min.z);
}

// ---------- printversie ----------
let W = null;
async function manifold() { if (!W) { W = await ManifoldModule(); W.setup(); } return W; }
let rebuildTimer = null, rebuildRun = 0;
function scheduleRebuild() { clearTimeout(rebuildTimer); rebuildTimer = setTimeout(rebuild, 350); }
const tick = () => new Promise((r) => setTimeout(r, 20));
async function rebuild() {
  if (!st.srcTris) return;
  const run = ++rebuildRun;
  const height = +$('height').value, res = +$('detail').value, rot = +$('rot').value;
  $('dlStl').disabled = $('dl3mf').disabled = true;
  try {
    setPrint('🧱 Printversie maken: vorm dichtmaken…'); await tick();
    const t0 = performance.now();
    const Wm = await manifold();
    const pt = toPrintSpace(st.srcTris, height, rot + (st.baseRot || 0));
    const vox = voxelize(pt, res, 1); if (run !== rebuildRun) return;
    setPrint('🧱 Printversie maken: oppervlak berekenen…'); await tick();
    const mc = marchingCubes(vox); if (run !== rebuildRun) return;
    setPrint('🧱 Printversie maken: controleren en voet erbij…'); await tick();
    if (st.parts) for (const k of ['all', 'figure', 'base']) st.parts[k]?.delete();
    st.parts = buildParts(Wm, mc, { base: st.base, simplify: vox.h * 0.2 });
    const all = st.parts.all.getMesh();
    showPrintMesh(st.parts);
    // kleurmodel netjes op de voet zetten
    placeColorModel(height, rot + (st.baseRot || 0));
    if (st.colorRoot && st.parts.base) { const bb = new THREE.Box3().setFromObject(st.colorRoot); st.colorRoot.position.z += st.parts.size[2] - bb.max.z; }
    frame(st.parts.size[2], Math.max(st.parts.size[0], st.parts.size[1]));
    const [sx, sy, sz] = st.parts.size;
    const vol = st.parts.all.volume() / 1000;
    const fits = sx <= 270 && sy <= 270 && sz <= 270;
    st.stats = { tris: all.triVerts.length / 3, genus: st.parts.all.genus(), status: String(st.parts.all.status?.() ?? 'NoError'), size: [sx, sy, sz] };
    $('stats').innerHTML = `Maat: <b>${sx.toFixed(1)} × ${sy.toFixed(1)} × ${sz.toFixed(1)} mm</b> (b × d × h, met voet)<br>Volume: ${vol.toFixed(1)} cm³ massief (de slicer maakt er met vulling veel minder van)<br>${st.stats.tris.toLocaleString('nl-NL')} driehoeken · gesloten en waterdicht (Manifold-controle: ${st.stats.status === 'NoError' || st.stats.status === '0' ? 'in orde' : esc(st.stats.status)}) · ${((performance.now() - t0) / 1000).toFixed(1)} s`;
    setPrint(fits ? '✅ Printversie klaar. Download de 3MF (aanrader) of de STL.' : '⚠️ Klaar, maar groter dan het bed van de Snapmaker U1 (270 × 270 × 270 mm). Maak de figuur kleiner.', fits ? 'ok' : 'warn');
    $('dlStl').disabled = $('dl3mf').disabled = false;
  } catch (e) {
    console.error(e);
    setPrint('❌ Printversie maken mislukte: ' + esc(e.message || e) + '. Probeer een ander detailniveau.', 'err');
  }
}
function meshToGeom(m) {
  const g = new THREE.BufferGeometry();
  const np = m.numProp, vp = m.vertProperties;
  const p = new Float32Array((vp.length / np) * 3);
  for (let i = 0, j = 0; i < vp.length; i += np, j += 3) { p[j] = vp[i]; p[j + 1] = vp[i + 1]; p[j + 2] = vp[i + 2]; }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setIndex(new THREE.BufferAttribute(m.triVerts, 1)); g.computeVertexNormals();
  return g;
}
function showPrintMesh(parts) {
  printGroup.clear();
  printGroup.add(new THREE.Mesh(meshToGeom(parts.figure.getMesh()), new THREE.MeshStandardMaterial({ color: 0xd9895b, roughness: 0.7, flatShading: false })));
  const old = colorGroup.getObjectByName('voet'); if (old) colorGroup.remove(old);
  if (parts.base) {
    const g = meshToGeom(parts.base.getMesh()), mat = new THREE.MeshStandardMaterial({ color: 0x4b1d78, roughness: 0.6 });
    printGroup.add(new THREE.Mesh(g, mat));
    const c = new THREE.Mesh(g, mat); c.name = 'voet'; colorGroup.add(c);
  }
}

function download(bytes, name, type) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([bytes], { type })); a.download = name;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
}
const fname = (ext) => `${st.name}-${$('height').value}mm-${st.base}.${ext}`;
$('dlStl').onclick = () => { if (!st.parts) return; download(toSTL(st.parts.all.getMesh()), fname('stl'), 'model/stl'); };
$('dl3mf').onclick = () => {
  if (!st.parts) return;
  const parts = [{ name: 'Figuur', mesh: st.parts.figure.getMesh() }];
  if (st.parts.base) parts.push({ name: st.base === 'sokkel' ? 'Sokkel' : 'Voet', mesh: st.parts.base.getMesh() });
  download(zipSync(to3MFFiles(parts, st.name)), fname('3mf'), 'model/3mf');
};

// ---------- knoppen ----------
function lockUi(b) { for (const id of ['pick', 'sample', 'go', 'pickGlb', 'sampleGlb', 'engine']) $(id).disabled = b || (id === 'go' && !st.photo); }
$('pick').onclick = () => $('file').click();
$('file').onchange = (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) handlePhoto(f, f.name); };
$('sample').onclick = async () => { const r = await fetch('voorbeeld-uil.jpg'); handlePhoto(new File([await r.blob()], 'voorbeeld-uil.jpg', { type: 'image/jpeg' }), 'uiltje'); };
$('go').onclick = generate;
$('cancel').onclick = () => st.cancel && st.cancel();
$('pickGlb').onclick = () => $('glbFile').click();
$('glbFile').onchange = async (e) => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { st.name = f.name.replace(/\.[^.]+$/, '').replace(/[^\w\- ]+/g, '').slice(0, 40) || 'figuur'; st.baseRot = 0; await loadGlb(await f.arrayBuffer(), 'eigen bestand'); } catch (er) { setStatus('❌ Kon de GLB niet lezen: ' + esc(er.message || er), 'err'); } };
$('sampleGlb').onclick = async () => { try { setStatus('Voorbeeldresultaat laden…'); const r = await fetch('voorbeeld-uil.glb'); st.name = 'uiltje'; st.baseRot = -90; await loadGlb(await r.arrayBuffer(), 'voorbeeldresultaat, eerder gemaakt met TRELLIS'); } catch (er) { setStatus('❌ ' + esc(er.message || er), 'err'); } };
const drop = $('drop');
drop.addEventListener('dragover', (e) => { e.preventDefault(); drop.classList.add('drag'); });
drop.addEventListener('dragleave', () => drop.classList.remove('drag'));
drop.addEventListener('drop', (e) => { e.preventDefault(); drop.classList.remove('drag'); const f = e.dataTransfer.files[0]; if (!f) return; if (/\.glb$/i.test(f.name)) f.arrayBuffer().then((b) => { st.baseRot = 0; return loadGlb(b, 'eigen bestand'); }); else handlePhoto(f, f.name); });
$('height').oninput = () => { $('hVal').textContent = $('height').value; scheduleRebuild(); };
$('rot').oninput = () => { $('rotVal').textContent = $('rot').value; scheduleRebuild(); };
$('detail').onchange = scheduleRebuild;
for (const b of $('baseSeg').children) b.onclick = () => { st.base = b.dataset.v; for (const x of $('baseSeg').children) x.classList.toggle('on', x === b); scheduleRebuild(); };
for (const b of $('viewSeg').children) b.onclick = () => setView(b.dataset.v);
lockUi(false);
checkSpaces();
st.ready = true;
