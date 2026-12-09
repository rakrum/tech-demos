'use strict';
// Sticker-export: tekst en plaatjes -> één samengevoegde snijvorm in echte millimeters (SVG)
(() => {
  const TW = window.TW, $ = (id) => document.getElementById(id);
  const fontObjs = {};
  async function getFont(key) {
    if (fontObjs[key]) return fontObjs[key];
    await window.loadLibs.opentype();
    const buf = await (await fetch(TW.fontByKey(key).url)).arrayBuffer();
    return (fontObjs[key] = window.opentype.parse(buf));
  }
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  // opentype-/imagetracer-opdrachten (M L Q C Z) -> reeksen punten
  function flatten(cmds, nFn) {
    const out = []; let cur = null, cx = 0, cy = 0;
    for (const c of cmds) {
      if (c.type === 'M') { cur = [[c.x, c.y]]; out.push(cur); cx = c.x; cy = c.y; }
      else if (!cur) continue;
      else if (c.type === 'L') { cur.push([c.x, c.y]); cx = c.x; cy = c.y; }
      else if (c.type === 'Q') {
        const n = nFn(Math.hypot(c.x1 - cx, c.y1 - cy) + Math.hypot(c.x - c.x1, c.y - c.y1));
        for (let i = 1; i <= n; i++) { const t = i / n, u = 1 - t; cur.push([u * u * cx + 2 * u * t * c.x1 + t * t * c.x, u * u * cy + 2 * u * t * c.y1 + t * t * c.y]); }
        cx = c.x; cy = c.y;
      } else if (c.type === 'C') {
        const n = nFn(Math.hypot(c.x1 - cx, c.y1 - cy) + Math.hypot(c.x2 - c.x1, c.y2 - c.y1) + Math.hypot(c.x - c.x2, c.y - c.y2));
        for (let i = 1; i <= n; i++) { const t = i / n, u = 1 - t; cur.push([u * u * u * cx + 3 * u * u * t * c.x1 + 3 * u * t * t * c.x2 + t * t * t * c.x, u * u * u * cy + 3 * u * u * t * c.y1 + 3 * u * t * t * c.y2 + t * t * t * c.y]); }
        cx = c.x; cy = c.y;
      } else if (c.type === 'Z') { cur = null; }
    }
    return out.filter((p) => p.length >= 3);
  }
  // plaatje -> eenkleurige vorm -> paden (in beeldpixels)
  async function traceImage(L, thr, inv) {
    const key = thr + '|' + inv;
    if (L._tr && L._tr.key === key && L._tr.bmp === L.bmp) return L._tr;
    await window.loadLibs.tracer();
    const k = Math.min(1, 500 / Math.max(L.bmp.width, L.bmp.height)), w = Math.max(2, Math.round(L.bmp.width * k)), h = Math.max(2, Math.round(L.bmp.height * k)), pad = 2;
    const c = TW.mk(w + 2 * pad, h + 2 * pad), g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(L.bmp, pad, pad, w, h);
    const im = g.getImageData(0, 0, c.width, c.height), d = im.data;
    let useAlpha = false; for (let y = pad; y < pad + h && !useAlpha; y++) for (let x = pad; x < pad + w; x++) if (d[(y * c.width + x) * 4 + 3] < 250) { useAlpha = true; break; }
    for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) {
      const i = (y * c.width + x) * 4; const inside = x >= pad && y >= pad && x < pad + w && y < pad + h;
      let shape = false;
      if (inside) { if (useAlpha) shape = d[i + 3] > 128; else { const l = d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11; shape = inv ? l >= thr : l < thr; } }
      const v = shape ? 0 : 255; d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255;
    }
    const svg = window.ImageTracer.imagedataToSVG(im, { pal: [{ r: 0, g: 0, b: 0, a: 255 }, { r: 255, g: 255, b: 255, a: 255 }], colorsampling: 0, numberofcolors: 2, ltres: 1, qtres: 1, pathomit: 10, roundcoords: 2, blurradius: 0, strokewidth: 0, viewbox: false });
    const cmds = []; let any = false;
    for (const m of svg.matchAll(/<path[^>]*fill="rgb\(0,0,0\)"[^>]*\sd="([^"]+)"/g)) {
      const t = m[1].trim().split(/\s+/); let i = 0;
      while (i < t.length) {
        const op = t[i++];
        if (op === 'M' || op === 'L') { cmds.push({ type: op, x: +t[i++], y: +t[i++] }); any = true; }
        else if (op === 'Q') { cmds.push({ type: 'Q', x1: +t[i++], y1: +t[i++], x: +t[i++], y: +t[i++] }); }
        else if (op === 'Z') cmds.push({ type: 'Z' });
      }
    }
    return (L._tr = { key, bmp: L.bmp, cmds, w, h, pad, any, useAlpha });
  }
  let globalRot = null; // zonder "draaiing meenemen" staat de eerste laag recht en draaien de andere mee
  function xf(L, pts) { // laag-coördinaten -> sjabloon-pixels (zelfde volgorde als op het canvas: spiegel, draai, verplaats)
    const a = L.rot * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a);
    return pts.map(([x, y]) => {
      if (L.flip) x = -x; let X = x * ca - y * sa + L.x, Y = x * sa + y * ca + L.y;
      if (globalRot) { const dx = X - globalRot.x, dy = Y - globalRot.y; X = globalRot.x + dx * globalRot.c - dy * globalRot.s; Y = globalRot.y + dx * globalRot.s + dy * globalRot.c; }
      return [X, Y];
    });
  }
  async function layerContours(L, nFn, thr, inv) {
    if (L.type === 'text') {
      const font = await getFont(L.font), lines = TW.textLines(L), res = [];
      lines.forEach((t, i) => {
        if (!t.trim()) return; const w = font.getAdvanceWidth(t, L.size);
        const p = font.getPath(t, -w / 2, TW.textBaseline(L, i, lines.length), L.size);
        res.push(...flatten(p.commands, nFn));
      });
      return { rule: 'nonzero', contours: res.map((c) => xf(L, c)) };
    }
    const tr = await traceImage(L, thr, inv); if (!tr.any) return { rule: 'evenodd', contours: [] };
    const kk = L.size / tr.w, h = L.size * L.bmp.height / L.bmp.width;
    const cs = flatten(tr.cmds, (len) => nFn(len * kk));
    return { rule: 'evenodd', contours: cs.map((c) => xf(L, c.map(([x, y]) => [(x - tr.pad) * kk - L.size / 2, (y - tr.pad) * kk - h / 2]))) };
  }
  const CL = () => window.ClipperLib;
  function union(paths, rule) {
    const c = new (CL().Clipper)(); c.AddPaths(paths, CL().PolyType.ptSubject, true); const sol = new (CL().Paths)();
    const ft = rule === 'evenodd' ? CL().PolyFillType.pftEvenOdd : CL().PolyFillType.pftNonZero; c.Execute(CL().ClipType.ctUnion, sol, ft, ft); return sol;
  }
  function offset(paths, delta) { const co = new (CL().ClipperOffset)(2, 15); co.AddPaths(paths, CL().JoinType.jtRound, CL().EndType.etClosedPolygon); const sol = new (CL().Paths)(); co.Execute(sol, delta); return sol; }
  const area = (paths) => Math.abs(paths.reduce((s, p) => s + CL().Clipper.Area(p), 0));
  const f3 = (v) => (Math.round(v) / 1000).toFixed(3).replace(/\.?0+$/, '');

  async function buildSticker() {
    const layers = TW.st.layers.filter((L) => L.sticker); const out = { warnings: [] };
    if (!layers.length) return null;
    const thr = +$('sthr').value, inv = $('sinv').checked; let W = parseFloat($('swidth').value);
    if (!isFinite(W)) W = 150; if (W < 50 || W > 600) { out.warnings.push('Breedte aangepast naar 50–600 mm.'); W = clamp(W, 50, 600); }
    await window.loadLibs.clipper();
    if ($('srot').checked) globalRot = null; else { const g = -layers[0].rot * Math.PI / 180; globalRot = { x: layers[0].x, y: layers[0].y, c: Math.cos(g), s: Math.sin(g) }; }
    const coarse = []; for (const L of layers) coarse.push(await layerContours(L, () => 10, thr, inv));
    let mnx = 1e9, mny = 1e9, mxx = -1e9;
    for (const r of coarse) for (const c of r.contours) for (const [x, y] of c) { mnx = Math.min(mnx, x); mny = Math.min(mny, y); mxx = Math.max(mxx, x); }
    if (!isFinite(mxx) || mxx - mnx < 1e-6) return { empty: true };
    const s = W / (mxx - mnx); // mm per sjabloonpixel
    const parts = [];
    for (const L of layers) {
      const r = await layerContours(L, (len) => clamp(Math.ceil(len * s / 0.15), 3, 300), thr, inv);
      const ints = r.contours.map((c) => c.map(([x, y]) => ({ X: Math.round((x - mnx) * s * 1000), Y: Math.round((y - mny) * s * 1000) })));
      if (ints.length) parts.push(...union(ints, r.rule));
    }
    let U = union(parts, 'nonzero'); U = CL().Clipper.CleanPolygons(U, 15).filter((p) => p.length >= 3);
    if (!U.length) return { empty: true };
    let x0 = 1e12, y0 = 1e12, x1 = -1e12, y1 = -1e12;
    for (const p of U) for (const q of p) { x0 = Math.min(x0, q.X); y0 = Math.min(y0, q.Y); x1 = Math.max(x1, q.X); y1 = Math.max(y1, q.Y); }
    U = U.map((p) => p.map((q) => ({ X: q.X - x0, Y: q.Y - y0 })));
    const wMm = (x1 - x0) / 1000, hMm = (y1 - y0) / 1000;
    // controle op details dunner dan ~0,5 mm
    const A = area(U);
    if (A > 0) {
      const lost = (A - area(offset(offset(U, -250), 250))) / A, gain = (area(offset(offset(U, 250), -250)) - A) / A;
      if (lost > 0.002) out.warnings.push(`Details dunner dan ongeveer 0,5 mm (zo’n ${(lost * 100).toFixed(1).replace('.', ',')}% van de vorm): die laten bij vinyl vaak los of scheuren. Maak de sticker groter of kies een dikker lettertype.`);
      if (gain > 0.002) out.warnings.push('Er zitten spleten of gaatjes smaller dan ongeveer 0,5 mm in: die kunnen bij het snijden dichtlopen.');
    }
    if (U.filter((p) => CL().Clipper.Orientation(p)).length > 150) out.warnings.push('Dit levert veel losse kleine stukjes op, zoals bij een foto. Een logo of tekening met duidelijk contrast werkt veel beter (of pas de drempel aan).');
    if (wMm > 304.8 || hMm > 304.8) out.warnings.push('De sticker is groter dan de standaardmat van de C1 (ca. 304,8 × 304,8 mm); controleer in xTool Studio of hij past.');
    const d = U.map((p) => 'M' + p.map((q) => f3(q.X) + ' ' + f3(q.Y)).join('L') + 'Z').join('');
    const W2 = wMm.toFixed(2), H2 = hMm.toFixed(2);
    const head = `<svg xmlns="http://www.w3.org/2000/svg" width="${W2}mm" height="${H2}mm" viewBox="0 0 ${W2} ${H2}">`;
    const mk = (fill) => head + `<title>Sticker ${W2} x ${H2} mm</title><path id="snijlijn" fill-rule="evenodd" ` + (fill ? 'fill="#1d2333" stroke="none"' : 'fill="none" stroke="#000000" stroke-width="0.1"') + ` d="${d}"/></svg>`;
    return Object.assign(out, { svg: mk(false), preview: mk(true), wMm, hMm, paths: U.length, outer: U.filter((p) => CL().Clipper.Orientation(p)).length, points: U.reduce((n, p) => n + p.length, 0) });
  }

  let timer = 0, ver = 0, last = null, url = '';
  async function run() {
    const my = ++ver, status = $('stStatus'), btn = $('dlSvg');
    status.textContent = 'Sticker maken…'; status.className = 'status';
    try {
      const r = await buildSticker(); if (my !== ver) return;
      last = r; TW.lastSticker = r; TW.stickerDone = (TW.stickerDone || 0) + 1;
      if (!r || r.empty) { btn.disabled = true; $('stickerPrev').removeAttribute('src'); status.textContent = r ? 'Er is geen vorm gevonden in de gekozen lagen. Voor een plaatje: pas de drempel aan of vink “omkeren” aan.' : 'Zet bij minstens één tekst of plaatje het vinkje “sticker” aan.'; status.className = 'status warn'; return; }
      if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(new Blob([r.preview], { type: 'image/svg+xml' })); $('stickerPrev').src = url;
      btn.disabled = false;
      status.innerHTML = `<b>${r.wMm.toFixed(1).replace('.', ',')} × ${r.hMm.toFixed(1).replace('.', ',')} mm</b> · ${r.outer} vorm(en) · ${r.paths} gesloten paden` + (r.warnings.length ? '<br>⚠ ' + r.warnings.join('<br>⚠ ') : ' · ✔ geen te dunne details gevonden');
      status.className = 'status ' + (r.warnings.length ? 'warn' : 'ok');
    } catch (e) { if (my !== ver) return; console.warn(e); btn.disabled = true; status.textContent = 'De sticker maken lukte niet: ' + (e.message || e); status.className = 'status err'; }
  }
  TW.scheduleSticker = () => { clearTimeout(timer); timer = setTimeout(run, 350); };
  TW.buildStickerNow = run;
  ['swidth', 'sthr', 'sinv', 'srot', 'sstyle'].forEach((id) => $(id).addEventListener(id === 'sinv' || id === 'srot' || id === 'sstyle' ? 'change' : 'input', () => (id === 'sstyle' ? null : TW.scheduleSticker())));
  $('dlSvg').onclick = () => {
    if (!last || !last.svg) return;
    const fill = $('sstyle').value === 'fill'; const svg = fill ? last.preview : last.svg;
    TW.saveBlob(new Blob([svg], { type: 'image/svg+xml' }), `sticker-${Math.round(last.wMm)}mm.svg`);
  };
  TW.scheduleSticker();
})();
