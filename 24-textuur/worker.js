// Web Worker: zwaar rekenwerk buiten de pagina, zodat de knoppen blijven reageren.
import * as K from './texturize.js';
let base = null, subKey = '', sub = null, box = null;
self.onmessage = (e) => {
  const m = e.data;
  try {
    if (m.type === 'mesh') { base = { pos: m.pos, idx: m.idx }; box = K.bbox(base.pos); sub = null; subKey = ''; return; }
    if (m.type === 'apply') {
      const s = m.s, t0 = performance.now();
      const act = K.activeFaces(base, s);
      let sum = 0; for (let i = 0; i < act.length; i++) if (act[i]) sum = (sum * 31 + i) % 2147483647;
      const key = s.detail + '|' + s.area + '|' + s.excludeBottom + '|' + s.excludeTop + '|' + sum;
      if (key !== subKey) {
        sub = K.subdivide(base, act, s.detail, K.MAX_TRIS, (p, n) => self.postMessage({ type: 'progress', id: m.id, pass: p, tris: n }));
        subKey = key;
      }
      const r = K.displace(sub, act, s, box);
      const idx = sub.idx.slice(), par = sub.par.slice();
      self.postMessage({ type: 'result', id: m.id, pos: r.pos, idx, par, limited: sub.limited, ms: Math.round(performance.now() - t0), active: act.reduce((a, b) => a + b, 0) }, [r.pos.buffer, idx.buffer, par.buffer]);
    }
  } catch (err) { self.postMessage({ type: 'error', id: m.id, message: String(err && err.message || err) }); }
};
