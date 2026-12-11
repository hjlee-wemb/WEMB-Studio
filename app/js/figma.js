/* ── Figma 파일로 내보내기(.fig) ──
   지금 화면(또는 모든 화면)을 Figma 레이어 — 프레임 · 사각형 · 글자 · 그림 — 로 바꿔 .fig 한 개로 내려받는다.
   받은 .fig 를 Figma 에 끌어다 놓거나(파일 목록 · 캔버스), 데스크톱 앱에서 두 번 누르면 새 파일로 바로 열린다.

   파일 짜임(Figma 가 내보내는 .fig 와 같음)
     zip { canvas.fig, meta.json, thumbnail.png, images/<sha1> }
     canvas.fig = 'fig-kiwi' + 버전(u32) + [길이 + 스키마(deflate-raw)] + [길이 + 메시지(deflate-raw)]
   스키마는 Figma 가 내보낸 .fig 에서 떼어 온 것(app/js/figma-schema.js, 처음 내보낼 때만 불러옴).
   글자 배치 · 도형 외곽선 같은 '계산된 값'은 비워 두면 Figma 가 열면서 다시 계산한다.

   바꾸는 규칙
     · 배경 · 테두리 · 둥근 모서리 · 그림자 · 흐림이 있는 요소 = 프레임(자식 있음) / 사각형(자식 없음)
     · overflow 가 잘리는 요소 = 자르는 프레임, 템플릿 레이어 이름(data-name)이 있고 자식이 둘 이상 = 이름 그대로 프레임
     · 아무것도 그리지 않는 껍데기 요소는 납작하게(자식만 부모로)
     · 글자 = 글자 레이어(글꼴 · 굵기 · 크기 · 줄 높이 · 자간 · 색 · 그림자), 브라우저에서 줄이 바뀐 자리는 그대로 줄바꿈
     · img · canvas · CSS 배경 그림 = 그림 채우기(PNG/JPG/GIF 원본, 그 밖은 PNG 로), SVG = 2배 PNG(안의 글자는 글자 레이어로 따로)
     · 선형 · 원형 그라데이션 = Figma 그라데이션, mask-image = 칠한 PNG
   ── */
window.WEMB2 = window.WEMB2 || {};
WEMB2.figma = (function () {
  /* ═════════ kiwi 인코더 ═════════ */
  const TYPES = ['bool', 'byte', 'int', 'uint', 'float', 'string', 'int64', 'uint64'];
  const KINDS = ['ENUM', 'STRUCT', 'MESSAGE'];
  const f32 = new Float32Array(1), i32 = new Int32Array(f32.buffer);
  const te = new TextEncoder(), td = new TextDecoder();

  function decodeSchema(u8) {
    let i = 0;
    const byte = () => u8[i++];
    const vuint = () => { let v = 0, s = 0, b; do { b = byte(); v |= (b & 127) << s; s += 7; } while (b & 128 && s < 35); return v >>> 0; };
    const vint = () => { const v = vuint(); return v & 1 ? ~(v >>> 1) : v >>> 1; };
    const str = () => { const s = i; while (u8[i] !== 0) i++; const r = td.decode(u8.subarray(s, i)); i++; return r; };
    const defs = [], n = vuint();
    for (let d = 0; d < n; d++) {
      const name = str(), kind = KINDS[byte()], fc = vuint(), fields = [];
      for (let j = 0; j < fc; j++) { const fname = str(), type = vint(), isArray = !!(byte() & 1), value = vuint(); fields.push({ name: fname, type, isArray, value }); }
      defs.push({ name, kind, fields });
    }
    const map = {};
    defs.forEach((d) => {
      d.fields.forEach((f) => { f.type = d.kind === 'ENUM' ? null : f.type < 0 ? TYPES[~f.type] : defs[f.type].name; });
      d.byName = {}; d.fields.forEach((f) => { d.byName[f.name] = f; });
      map[d.name] = d;
    });
    return map;
  }

  class Writer {
    constructor() { this.d = new Uint8Array(1 << 20); this.n = 0; }
    grow(k) { if (this.n + k > this.d.length) { const x = new Uint8Array(Math.max(this.d.length * 2, this.n + k)); x.set(this.d.subarray(0, this.n)); this.d = x; } }
    byte(b) { this.grow(1); this.d[this.n++] = b & 255; }
    vuint(v) { v >>>= 0; do { let b = v & 127; v >>>= 7; if (v) b |= 128; this.byte(b); } while (v); }
    vint(v) { v |= 0; this.vuint((v << 1) ^ (v >> 31)); }
    vfloat(v) {
      f32[0] = Number.isFinite(v) ? v : 0; let bits = i32[0];
      bits = (bits >>> 23) | (bits << 9);
      if ((bits & 255) === 0) { this.byte(0); return; }
      this.byte(bits); this.byte(bits >> 8); this.byte(bits >> 16); this.byte(bits >>> 24);
    }
    str(s) { const b = te.encode(String(s == null ? '' : s).replace(/\0/g, '')); this.grow(b.length + 1); this.d.set(b, this.n); this.n += b.length; this.byte(0); }
    vuint64(v) { v = BigInt(v); for (let i = 0; v > 127n && i < 8; i++) { this.byte(Number(v & 127n) | 128); v >>= 7n; } this.byte(Number(v)); }
    vint64(v) { v = BigInt(v); this.vuint64(v < 0n ? ((-v) << 1n) - 1n : v << 1n); }
    bytes() { return this.d.subarray(0, this.n); }
  }
  function writeValue(S, w, type, v) {
    switch (type) {
      case 'bool': return w.byte(v ? 1 : 0);
      case 'byte': return w.byte(v);
      case 'int': return w.vint(v);
      case 'uint': return w.vuint(v);
      case 'float': return w.vfloat(v);
      case 'string': return w.str(v);
      case 'int64': return w.vint64(v);
      case 'uint64': return w.vuint64(v);
    }
    const d = S[type];
    if (!d) throw new Error('figma schema: no type ' + type);
    if (d.kind === 'ENUM') { const f = d.byName[v]; if (!f) throw new Error('figma schema: bad enum ' + type + '.' + v); return w.vuint(f.value); }
    if (d.kind === 'STRUCT') { d.fields.forEach((f) => { if (v[f.name] === undefined) throw new Error('figma schema: ' + type + ' needs ' + f.name); writeField(S, w, f, v[f.name]); }); return; }
    for (const k of Object.keys(v)) {
      if (v[k] === undefined || v[k] === null) continue;
      const f = d.byName[k];
      if (!f) throw new Error('figma schema: unknown field ' + type + '.' + k);
      w.vuint(f.value); writeField(S, w, f, v[k]);
    }
    w.vuint(0);
  }
  function writeField(S, w, f, v) {
    if (!f.isArray) return writeValue(S, w, f.type, v);
    w.vuint(v.length);
    if (f.type === 'byte') { w.grow(v.length); w.d.set(v, w.n); w.n += v.length; return; }
    for (const x of v) writeValue(S, w, f.type, x);
  }
  const encode = (S, type, v) => { const w = new Writer(); writeValue(S, w, type, v); return w.bytes(); };

  /* ═════════ 압축 · 스키마 · zip ═════════ */
  async function pipe(u8, stream) { return new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(stream)).arrayBuffer()); }
  const inflate = (u8) => pipe(u8, new DecompressionStream('deflate-raw'));
  const deflate = (u8) => pipe(u8, new CompressionStream('deflate-raw'));
  const fromB64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  let SCHEMA = null;
  function loadScript(src) {
    return new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('load ' + src)); document.head.appendChild(s); });
  }
  async function schema() {
    if (SCHEMA) return SCHEMA;
    if (!WEMB2.FIG_SCHEMA) await loadScript('app/js/figma-schema.js?v=1');
    const F = WEMB2.FIG_SCHEMA, deflated = fromB64(F.deflated);
    SCHEMA = { version: F.version, deflated, map: decodeSchema(await inflate(deflated)) };
    return SCHEMA;
  }
  const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  const crc32 = (u8) => { let c = 0xffffffff; for (let i = 0; i < u8.length; i++) c = CRC[(c ^ u8[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  /* 압축 없이 담는 zip(Figma 가 내보내는 .fig 도 canvas · 그림은 저장만 한다) */
  function zip(files) {
    const parts = [], central = [];
    let off = 0;
    const d = new Date();
    const time = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1);
    const date = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
    for (const f of files) {
      const name = te.encode(f.name), data = f.data || new Uint8Array(0), crc = crc32(data), dir = f.name.endsWith('/');
      const h = new DataView(new ArrayBuffer(30));
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true);
      h.setUint16(10, time, true); h.setUint16(12, date, true); h.setUint32(14, crc, true);
      h.setUint32(18, data.length, true); h.setUint32(22, data.length, true); h.setUint16(26, name.length, true); h.setUint16(28, 0, true);
      parts.push(new Uint8Array(h.buffer), name, data);
      const c = new DataView(new ArrayBuffer(46));
      c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(10, 0, true);
      c.setUint16(12, time, true); c.setUint16(14, date, true); c.setUint32(16, crc, true);
      c.setUint32(20, data.length, true); c.setUint32(24, data.length, true); c.setUint16(28, name.length, true);
      c.setUint16(30, 0, true); c.setUint16(32, 0, true); c.setUint16(34, 0, true); c.setUint16(36, 0, true);
      c.setUint32(38, dir ? 0x10 : 0, true); c.setUint32(42, off, true);
      central.push(new Uint8Array(c.buffer), name);
      off += 30 + name.length + data.length;
    }
    const csize = central.reduce((s, x) => s + x.length, 0);
    const e = new DataView(new ArrayBuffer(22));
    e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true);
    e.setUint32(12, csize, true); e.setUint32(16, off, true);
    return new Blob([...parts, ...central, new Uint8Array(e.buffer)], { type: 'application/octet-stream' });
  }
  const u32 = (n) => { const b = new Uint8Array(4); new DataView(b.buffer).setUint32(0, n, true); return b; };
  const concat = (arr) => { const n = arr.reduce((s, x) => s + x.length, 0), out = new Uint8Array(n); let o = 0; arr.forEach((x) => { out.set(x, o); o += x.length; }); return out; };
  async function sha1(u8) { return [...new Uint8Array(await crypto.subtle.digest('SHA-1', u8))].map((b) => b.toString(16).padStart(2, '0')).join(''); }
  const hexBytes = (h) => Uint8Array.from(h.match(/../g), (x) => parseInt(x, 16));

  /* ═════════ CSS 값 읽기 ═════════ */
  const colorCache = new Map();
  let cctx = null;
  function color(s) {
    if (!s || s === 'transparent' || s === 'none' || s === 'currentcolor') return null;
    if (colorCache.has(s)) return colorCache.get(s);
    const m = s.match(/^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:\s*[,/]\s*([\d.]+)(%)?)?\s*\)$/);
    let c;
    if (m) c = { r: m[1] / 255, g: m[2] / 255, b: m[3] / 255, a: m[4] == null ? 1 : m[5] ? m[4] / 100 : +m[4] };
    else {
      cctx = cctx || Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true });
      cctx.clearRect(0, 0, 1, 1); cctx.fillStyle = 'rgba(0,0,0,0)'; cctx.fillStyle = s; cctx.fillRect(0, 0, 1, 1);
      const d = cctx.getImageData(0, 0, 1, 1).data;
      c = { r: d[0] / 255, g: d[1] / 255, b: d[2] / 255, a: d[3] / 255 };
    }
    if (!(c.a > 0.003)) c = null;
    colorCache.set(s, c);
    return c;
  }
  const rawColor = (s) => color(s) || (s && /rgba?\(/.test(s) ? Object.assign({}, colorOf0(s), { a: 0 }) : null);
  function colorOf0(s) { const m = s.match(/([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/); return m ? { r: m[1] / 255, g: m[2] / 255, b: m[3] / 255 } : { r: 0, g: 0, b: 0 }; }
  /* 괄호 밖의 구분자로 자르기 */
  function splitTop(s, sep) {
    sep = sep || ',';
    const out = []; let depth = 0, cur = '', q = '';
    for (const ch of s) {
      if (q) { cur += ch; if (ch === q) q = ''; continue; }
      if (ch === '"' || ch === "'") { q = ch; cur += ch; continue; }
      if (ch === '(') depth++; else if (ch === ')') depth--;
      if (depth === 0 && (sep === ' ' ? /\s/.test(ch) : ch === sep)) { if (cur.trim()) out.push(cur.trim()); cur = ''; } else cur += ch;
    }
    if (cur.trim()) out.push(cur.trim());
    return out;
  }
  const px = (v) => { const n = parseFloat(v); return Number.isFinite(n) ? n : NaN; };
  const BLEND = { multiply: 'MULTIPLY', screen: 'SCREEN', overlay: 'OVERLAY', darken: 'DARKEN', lighten: 'LIGHTEN', 'color-dodge': 'COLOR_DODGE', 'color-burn': 'COLOR_BURN', 'hard-light': 'HARD_LIGHT', 'soft-light': 'SOFT_LIGHT', difference: 'DIFFERENCE', exclusion: 'EXCLUSION', hue: 'HUE', saturation: 'SATURATION', color: 'COLOR', luminosity: 'LUMINOSITY', 'plus-lighter': 'LINEAR_DODGE' };
  const ALIGN = { left: 'LEFT', start: 'LEFT', center: 'CENTER', '-webkit-center': 'CENTER', right: 'RIGHT', end: 'RIGHT', justify: 'JUSTIFIED' };
  const inv = (a, b, c, d, e, f) => { const det = a * e - b * d || 1e-9; return { m00: e / det, m01: -b / det, m02: (b * f - c * e) / det, m10: -d / det, m11: a / det, m12: (c * d - a * f) / det }; };

  /* 선형 · 원형 그라데이션 → Figma 채우기(변환 행렬은 레이어 0~1 좌표 → 그라데이션 좌표) */
  function angleOf(t) {
    const n = parseFloat(t);
    if (/deg$/.test(t)) return n; if (/grad$/.test(t)) return n * 0.9; if (/rad$/.test(t)) return n * 180 / Math.PI; if (/turn$/.test(t)) return n * 360;
    return 180;
  }
  function sideAngle(t, w, h) {
    const s = t.replace(/^to\s+/, '');
    const map = { top: 0, right: 90, bottom: 180, left: 270 };
    if (map[s] != null) return map[s];
    const v = /top/.test(s) ? -1 : 1, hz = /left/.test(s) ? -1 : 1;
    /* 모서리 쪽 — 모서리 두 점을 잇는 대각선에 수직 */
    const a = Math.atan2(hz * h, -v * w) * 180 / Math.PI;
    return (a + 360) % 360;
  }
  function gradient(s, w, h) {
    const m = s.match(/^(repeating-)?(linear|radial)-gradient\((.*)\)$/);
    if (!m || m[1] || w <= 0 || h <= 0) return null;
    const args = splitTop(m[3]);
    let stopArgs = args, transform, L;
    if (m[2] === 'linear') {
      let ang = 180;
      if (/^-?[\d.]+(deg|rad|turn|grad)$/.test(args[0])) { ang = angleOf(args[0]); stopArgs = args.slice(1); }
      else if (/^to\s/.test(args[0])) { ang = sideAngle(args[0], w, h); stopArgs = args.slice(1); }
      const t = ang * Math.PI / 180, dx = Math.sin(t), dy = -Math.cos(t);
      L = Math.abs(w * dx) + Math.abs(h * dy) || 1;
      const Sx = (w / 2 - dx * L / 2) / w, Sy = (h / 2 - dy * L / 2) / h, Ex = (w / 2 + dx * L / 2) / w, Ey = (h / 2 + dy * L / 2) / h;
      const Vx = -dy * L / w, Vy = dx * L / h;
      transform = inv(Ex - Sx, Vx, Sx - 0.5 * Vx, Ey - Sy, Vy, Sy - 0.5 * Vy);
    } else {
      let shape = 'ellipse', size = 'farthest-corner', cx = w / 2, cy = h / 2, rx = null, ry = null;
      if (!rawColor(splitTop(args[0], ' ')[0])) {
        stopArgs = args.slice(1);
        const toks = splitTop(args[0], ' ');
        const at = toks.indexOf('at');
        const head = at < 0 ? toks : toks.slice(0, at), pos = at < 0 ? [] : toks.slice(at + 1);
        const lens = [];
        head.forEach((t) => { if (t === 'circle' || t === 'ellipse') shape = t; else if (/^(closest|farthest)-(side|corner)$/.test(t)) size = t; else lens.push(t); });
        const len = (t, full) => (/%$/.test(t) ? parseFloat(t) / 100 * full : px(t));
        const kw = { left: 0, center: 0.5, right: 1, top: 0, bottom: 1 };
        if (pos.length) {
          let [a, b] = pos; if (b == null) b = 'center';
          if (/^(top|bottom)$/.test(a) || /^(left|right)$/.test(b)) [a, b] = [b, a];
          cx = kw[a] != null ? kw[a] * w : len(a, w); cy = kw[b] != null ? kw[b] * h : len(b, h);
        }
        if (lens.length) { rx = len(lens[0], w); ry = lens[1] != null ? len(lens[1], h) : rx; if (lens.length === 1) shape = 'circle'; }
      }
      if (rx == null) {
        const fx = Math.max(cx, w - cx), fy = Math.max(cy, h - cy), nx = Math.min(cx, w - cx), ny = Math.min(cy, h - cy);
        if (shape === 'circle') {
          const r = size === 'closest-side' ? Math.min(nx, ny) : size === 'farthest-side' ? Math.max(fx, fy) : size === 'closest-corner' ? Math.hypot(nx, ny) : Math.hypot(fx, fy);
          rx = ry = r;
        } else if (size === 'closest-side') { rx = nx; ry = ny; }
        else if (size === 'farthest-side') { rx = fx; ry = fy; }
        else if (size === 'closest-corner') { rx = nx * Math.SQRT2; ry = ny * Math.SQRT2; }
        else { rx = fx * Math.SQRT2; ry = fy * Math.SQRT2; }
      }
      rx = Math.max(rx, 0.5); ry = Math.max(ry, 0.5); L = rx;
      const rxn = rx / w, ryn = ry / h, cxn = cx / w, cyn = cy / h;
      transform = inv(2 * rxn, 0, cxn - rxn, 0, 2 * ryn, cyn - ryn);
    }
    /* 색 멈춤 — 위치 없는 것은 CSS 처럼 앞뒤 사이를 고르게 */
    const stops = [];
    stopArgs.forEach((a) => {
      const toks = splitTop(a, ' ');
      const c = rawColor(toks[0]);
      if (!c) return;
      const ps = toks.slice(1).map((t) => (/%$/.test(t) ? parseFloat(t) / 100 : /px$/.test(t) ? parseFloat(t) / L : NaN));
      if (!ps.length) stops.push({ c, p: NaN });
      ps.forEach((p) => stops.push({ c, p }));
    });
    if (stops.length < 2) return null;
    if (isNaN(stops[0].p)) stops[0].p = 0;
    if (isNaN(stops[stops.length - 1].p)) stops[stops.length - 1].p = 1;
    for (let i = 1; i < stops.length; i++) if (stops[i].p < stops[i - 1].p) stops[i].p = stops[i - 1].p;
    for (let i = 1; i < stops.length - 1; i++) {
      if (!isNaN(stops[i].p)) continue;
      let j = i; while (isNaN(stops[j].p)) j++;
      const a = stops[i - 1].p, b = stops[j].p;
      for (let k = i; k < j; k++) stops[k].p = a + (b - a) * (k - i + 1) / (j - i + 1);
    }
    /* 투명 멈춤은 옆 색을 빌린다(Figma 는 미리 곱하지 않고 섞어 회색 띠가 생김) */
    stops.forEach((s, i) => {
      if (s.c.a > 0.003) return;
      const nb = stops[i - 1] && stops[i - 1].c.a > 0.003 ? stops[i - 1] : stops[i + 1];
      if (nb) s.c = { r: nb.c.r, g: nb.c.g, b: nb.c.b, a: 0 };
    });
    return { type: m[2] === 'linear' ? 'GRADIENT_LINEAR' : 'GRADIENT_RADIAL', transform, stops: stops.map((s) => ({ color: { r: s.c.r, g: s.c.g, b: s.c.b, a: s.c.a }, position: Math.max(0, Math.min(1, s.p)) })) };
  }
  function shadows(s, k, text) {
    if (!s || s === 'none') return [];
    return splitTop(s).map((one) => {
      const toks = splitTop(one, ' '); let col = null, inset = false; const nums = [];
      toks.forEach((t) => { if (t === 'inset') inset = true; else if (/^-?[\d.]+(px)?$/.test(t)) nums.push(parseFloat(t)); else col = color(t); });
      if (!col) return null;
      return { type: inset ? 'INNER_SHADOW' : 'DROP_SHADOW', offset: { x: (nums[0] || 0) * k, y: (nums[1] || 0) * k }, radius: (nums[2] || 0) * k, spread: text ? 0 : (nums[3] || 0) * k, color: col };
    }).filter(Boolean).reverse();
  }
  function filters(cs, k) {
    const out = [];
    const f = cs.filter;
    if (f && f !== 'none') {
      const b = f.match(/blur\(([\d.]+)px\)/); if (b && +b[1] > 0) out.push({ type: 'FOREGROUND_BLUR', radius: b[1] * 2 * k });
      (f.match(/drop-shadow\(([^()]*(?:\([^()]*\)[^()]*)*)\)/g) || []).forEach((d) => out.push(...shadows(d.slice(12, -1), k, true)));
    }
    const bd = cs.backdropFilter || cs.webkitBackdropFilter;
    const bb = bd && bd.match(/blur\(([\d.]+)px\)/);
    if (bb && +bb[1] > 0) out.push({ type: 'BACKGROUND_BLUR', radius: bb[1] * 2 * k });
    return out;
  }
  const GENERIC = /^(serif|sans-serif|monospace|cursive|fantasy|system-ui|ui-sans-serif|ui-serif|ui-monospace|-apple-system|blinkmacsystemfont|emoji|math|fangsong)$/i;
  const KO_FONT = /pretendard|noto\s*sans\s*(kr|cjk)|suit|spoqa|nanum|malgun|맑은|gothic\s*a1|plex\s*sans\s*kr|gmarket|s-core|nexon|apple\s*sd|본고딕|source\s*han|elice|wanted|paperlogy|krafton|kopub/i;
  const WEIGHTS = { 100: 'Thin', 200: 'ExtraLight', 300: 'Light', 400: 'Regular', 500: 'Medium', 600: 'SemiBold', 700: 'Bold', 800: 'ExtraBold', 900: 'Black' };
  function fontOf(cs, chars) {
    const fams = cs.fontFamily.split(',').map((f) => f.trim().replace(/^["']|["']$/g, '')).filter((f) => f && !GENERIC.test(f));
    let fam = fams[0] || 'Pretendard';
    /* 한글이 있는데 첫 글꼴이 한글 없는 글꼴이면 목록에서 한글 글꼴로(Figma 는 글자마다 대체하지 않음) */
    if (/[ㄱ-ㆎ가-힣]/.test(chars) && !KO_FONT.test(fam)) fam = fams.find((f) => KO_FONT.test(f)) || 'Pretendard';
    if (/^pretendard/i.test(fam)) fam = 'Pretendard';
    const w = Math.min(900, Math.max(100, Math.round((parseInt(cs.fontWeight, 10) || 400) / 100) * 100));
    let style = WEIGHTS[w];
    /* Figma 의 Inter 는 스타일 이름에 띄어쓰기('Semi Bold') — 'SemiBold' 로 쓰면 글꼴 없음으로 글자가 안 그려진다 */
    if (/^inter$/i.test(fam)) { fam = 'Inter'; style = style.replace(/^(Semi|Extra)(Bold|Light)/, '$1 $2'); }
    if (/italic|oblique/.test(cs.fontStyle)) style = style === 'Regular' ? 'Italic' : style + ' Italic';
    return { family: fam, style, postscript: '' };
  }
  function caseOf(s, tt) {
    if (tt === 'uppercase') return s.toUpperCase();
    if (tt === 'lowercase') return s.toLowerCase();
    if (tt === 'capitalize') return s.replace(/(^|\s)(\S)/g, (a, b, c) => b + c.toUpperCase());
    return s;
  }
  const collapse = (s, ws) => (/^(pre|pre-wrap|break-spaces)$/.test(ws) ? s.replace(/\r/g, '') : ws === 'pre-line' ? s.replace(/[ \t\r]+/g, ' ').replace(/ *\n */g, '\n') : s.replace(/[\s ]+/g, (x) => (/ /.test(x) ? x.replace(/[^ ]/g, '') || ' ' : ' ')));

  /* ═════════ 그림 ═════════ */
  function loadImg(src) {
    return new Promise((ok, no) => { const im = new Image(); im.decoding = 'async'; im.onload = () => ok(im); im.onerror = () => no(new Error('img ' + String(src).slice(0, 80))); im.src = src; });
  }
  const canvasBytes = (cv) => new Promise((ok) => cv.toBlob((b) => (b ? b.arrayBuffer().then((a) => ok(new Uint8Array(a))) : ok(null)), 'image/png'));
  function sniff(u8) {
    if (u8[0] === 0x89 && u8[1] === 0x50) return 'png';
    if (u8[0] === 0xff && u8[1] === 0xd8) return 'jpg';
    if (u8[0] === 0x47 && u8[1] === 0x49 && u8[2] === 0x46) return 'gif';
    return '';
  }
  async function toDataUrl(url) {
    const b = await (await fetch(url)).blob();
    return new Promise((ok) => { const fr = new FileReader(); fr.onload = () => ok(fr.result); fr.readAsDataURL(b); });
  }
  async function cleanSvg(src) {
    const txt = await (await fetch(src)).text();
    if (!/<foreignObject|<image/i.test(txt)) return src;
    const doc = new DOMParser().parseFromString(txt, 'image/svg+xml');
    if (doc.querySelector('parsererror')) return src;
    doc.querySelectorAll('foreignObject').forEach((n) => n.remove());
    for (const im of doc.querySelectorAll('image')) {
      const h = im.getAttribute('href') || im.getAttributeNS('http://www.w3.org/1999/xlink', 'href');
      if (!h || /^data:/.test(h)) continue;
      try { im.setAttribute('href', await toDataUrl(new URL(h, src).href)); im.removeAttributeNS('http://www.w3.org/1999/xlink', 'href'); } catch (e) { /* 그대로 */ }
    }
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(doc));
  }
  const isSvgSrc = (src) => /^data:image\/svg/i.test(src) || /\.svg(\?|#|$)/i.test(src);

  function Ctx() {
    const files = new Map();      /* sha1 → bytes */
    const cache = new Map();
    const jobs = [];
    async function store(bytes, w, h) {
      const hash = await sha1(bytes);
      files.set(hash, bytes);
      return { hash, w, h };
    }
    /* 주소 그림 → { hash, w, h }  (SVG · 필터는 그려서 PNG) */
    function image(src, opt) {
      opt = opt || {};
      const svg = isSvgSrc(src);
      const key = src + '|' + (opt.filter || '') + '|' + (svg || opt.filter ? Math.round(opt.w || 0) + 'x' + Math.round(opt.h || 0) : '');
      if (cache.has(key)) return cache.get(key);
      const p = (async () => {
        if (!svg && !opt.filter && !/^blob:/.test(src)) {
          try {
            const res = await fetch(src);
            if (res.ok) {
              const u8 = new Uint8Array(await res.arrayBuffer());
              if (sniff(u8)) {
                const bm = await createImageBitmap(new Blob([u8]));
                const r = await store(u8, bm.width, bm.height); bm.close && bm.close();
                return r;
              }
            }
          } catch (e) { /* 아래 그리기로 */ }
        }
        let from = src;
        if (svg && !/^data:/.test(src)) from = await cleanSvg(src).catch(() => src);
        const im = await loadImg(from);
        let W = im.naturalWidth || opt.w || 64, H = im.naturalHeight || opt.h || 64;
        if (svg && opt.w && opt.h) { const s = Math.min(4096 / Math.max(opt.w, opt.h), 2); W = Math.max(1, Math.round(opt.w * s)); H = Math.max(1, Math.round(opt.h * s)); }
        const cv = Object.assign(document.createElement('canvas'), { width: W, height: H });
        const g = cv.getContext('2d');
        if (opt.filter) g.filter = opt.filter;
        g.drawImage(im, 0, 0, W, H);
        const bytes = await canvasBytes(cv);
        return bytes ? store(bytes, W, H) : null;
      })().catch((e) => { console.warn('[figma] 그림', String(src).slice(0, 90), e.message); return null; });
      cache.set(key, p);
      return p;
    }
    async function canvasImage(cv, w, h) {
      const bytes = await canvasBytes(cv);
      return bytes ? store(bytes, w || cv.width, h || cv.height) : null;
    }
    /* 그림 본래 크기 { w, h, ratio } — SVG 는 width/height 속성(없으면 NaN) · viewBox 비율 */
    const infos = new Map();
    function info(src) {
      if (infos.has(src)) return infos.get(src);
      const p = (async () => {
        if (isSvgSrc(src)) {
          const txt = await (await fetch(src)).text();
          const s = new DOMParser().parseFromString(txt, 'image/svg+xml').documentElement;
          if (!s || s.nodeName.toLowerCase() !== 'svg') return null;
          const len = (v) => { const m = String(v || '').trim().match(/^([\d.]+)(px)?$/); return m ? parseFloat(m[1]) : NaN; };
          let w = len(s.getAttribute('width')), h = len(s.getAttribute('height'));
          const vb = String(s.getAttribute('viewBox') || '').trim().split(/[\s,]+/).map(Number);
          const ratio = vb.length === 4 && vb[2] > 0 && vb[3] > 0 ? vb[2] / vb[3] : w > 0 && h > 0 ? w / h : NaN;
          if (isNaN(w) && h > 0 && ratio > 0) w = h * ratio;
          if (isNaN(h) && w > 0 && ratio > 0) h = w / ratio;
          return { w: w > 0 ? w : NaN, h: h > 0 ? h : NaN, ratio };
        }
        const im = await image(src);
        return im ? { w: im.w, h: im.h, ratio: im.w / im.h } : null;
      })().catch(() => null);
      infos.set(src, p);
      return p;
    }
    return { files, jobs, image, canvasImage, store, info };
  }

  /* ═════════ DOM → 나무 ═════════ */
  const SKIP = new Set(['SCRIPT', 'STYLE', 'TEMPLATE', 'NOSCRIPT', 'LINK', 'META', 'TITLE', 'HEAD', 'BR', 'WBR', 'IFRAME', 'OBJECT', 'EMBED', 'AUDIO', 'SOURCE', 'TRACK', 'MAP', 'AREA', 'DIALOG']);
  const ITEM_KIND = { text: '텍스트', rect: '사각형', img: '이미지', icon: '아이콘', chart: '차트', comp: '부품', stock: '블록' };

  function capture(box, page, ctx, W, H) {
    const O = box.getBoundingClientRect();
    const Z = O.width / (box.offsetWidth || W) || 1;
    const rel = (r) => ({ x: (r.left - O.left) / Z, y: (r.top - O.top) / Z, w: r.width / Z, h: r.height / Z });
    let seq = 0;
    /* 화면(box) 안에서 쌓인 변형 — 요소 좌표 → 화면 좌표의 2×2 (이동 빼고) */
    const ID2 = { a: 1, b: 0, c: 0, d: 1 };
    const chainMemo = new WeakMap();
    function ownX(e) {
      const s = getComputedStyle(e);
      if (s.display === 'contents') return null; /* 상자가 없으면 transform 도 안 먹는다 */
      const t = s.transform;
      if (!t || t === 'none') return null;
      let m = t.match(/^matrix\(([^)]+)\)$/);
      if (m) { const v = m[1].split(',').map(Number); return { a: v[0], b: v[1], c: v[2], d: v[3] }; }
      m = t.match(/^matrix3d\(([^)]+)\)$/);
      if (m) { const v = m[1].split(',').map(Number); return { a: v[0], b: v[1], c: v[4], d: v[5] }; }
      return null;
    }
    function chain(e) {
      if (!e || e === box || e.nodeType !== 1) return ID2;
      if (chainMemo.has(e)) return chainMemo.get(e);
      const P = chain(e.parentElement), o = ownX(e);
      const T = o ? { a: P.a * o.a + P.c * o.b, b: P.b * o.a + P.d * o.b, c: P.a * o.c + P.c * o.d, d: P.b * o.c + P.d * o.d } : P;
      chainMemo.set(e, T);
      return T;
    }
    function scaleOf(el) { const T = chain(el); return Math.hypot(T.a, T.b) || 1; }
    /* 돌리기 · 뒤집기만 남긴 방향(크기 1) — 축 그대로면 null */
    function turnOf(el) {
      const T = chain(el), k = Math.hypot(T.a, T.b);
      if (!(k > 0)) return null;
      const M = { a: T.a / k, b: T.b / k, c: T.c / k, d: T.d / k };
      const rot = Math.abs(M.a - M.d) < 0.01 && Math.abs(M.b + M.c) < 0.01;
      const ref = Math.abs(M.a + M.d) < 0.01 && Math.abs(M.b - M.c) < 0.01;
      if (!rot && !ref) return null;
      if (rot && M.a > 0 && Math.abs(M.b) < 0.004) return null;
      return { M, k };
    }
    const mk = (kind, name, r, extra) => Object.assign({ kind, name: name || kind, x: r.x, y: r.y, w: Math.max(0.01, r.w), h: Math.max(0.01, r.h), opacity: 1, fills: [], strokes: null, effects: [], radius: null, clip: false, children: [], z: 0, seq: seq++ }, extra || {});
    const zLayer = (cs) => {
      if (cs.position === 'static') return 0;
      const z = parseInt(cs.zIndex, 10);
      return isNaN(z) ? 1 : z < 0 ? z - 1 : 1 + z;
    };
    const itemName = (id) => {
      const it = page.items.find((i) => i.id === id);
      if (!it) return '블록';
      return it.name || (it.ref && WEMB2.stock.get(it.ref) && WEMB2.stock.get(it.ref).name) || ITEM_KIND[it.t] || '블록';
    };
    function nameOf(el) {
      if (el.classList.contains('v2-item')) return itemName(el.dataset.id);
      if (el.dataset && el.dataset.name) return el.dataset.name;
      const c = typeof el.className === 'string' && el.className.trim().split(/\s+/)[0];
      return c || el.tagName.toLowerCase();
    }
    const visibleIn = (r) => r.x < W + 2 && r.y < H + 2 && r.x + r.w > -2 && r.y + r.h > -2;

    /* 돌리기 전 크기 — 90° 배수는 바깥 상자에서 정확히, 그 밖은 offset 크기 × 배율 */
    function size0(el, R, bw, bh) {
      const { M, k } = R;
      if (Math.abs(M.b) < 0.004) return [bw, bh];
      if (Math.abs(M.a) < 0.004) return [bh, bw];
      const w = el.offsetWidth != null ? el.offsetWidth : el.clientWidth, h = el.offsetHeight != null ? el.offsetHeight : el.clientHeight;
      return [(w || 0) * k, (h || 0) * k];
    }
    /* 돌거나 뒤집힌 끝 요소(조상 변형 포함) — 돌리기 전 크기 · 가운데로 */
    function setRot(node, el) {
      const R = turnOf(el);
      if (!R) return;
      const [w0, h0] = size0(el, R, node.w, node.h);
      if (!(w0 > 0 && h0 > 0)) return;
      node.mat = R.M; node.cx = node.x + node.w / 2; node.cy = node.y + node.h / 2; node.w = w0; node.h = h0;
    }

    /* CSS 마스크 두 장(불투명 단색 그라데이션)이 상자 테두리 영역만 남기는지 — 남기면 변별 굵기 [위, 오른쪽, 아래, 왼쪽] */
    function maskRing(cs, k) {
      const mi = cs.maskImage && cs.maskImage !== 'none' ? cs.maskImage : cs.webkitMaskImage && cs.webkitMaskImage !== 'none' ? cs.webkitMaskImage : '';
      if (!mi || /url\(/.test(mi)) return null;
      const L = splitTop(mi);
      if (L.length !== 2) return null;
      const solid = (g) => { const m = g.match(/^linear-gradient\((.*)\)$/); if (!m) return false; const cs2 = splitTop(m[1]).filter((a) => !/^(to\s|-?[\d.]+(deg|rad|turn|grad)$)/.test(a.trim())); return cs2.length > 0 && cs2.every((a) => { const c = rawColor(splitTop(a.trim(), ' ')[0]); return c && c.a > 0.999; }); };
      if (!L.every(solid)) return null;
      const clips = splitTop(cs.maskClip || cs.webkitMaskClip || 'border-box').map((s) => s.trim());
      const comps = splitTop(cs.maskComposite || cs.webkitMaskComposite || 'add').map((s) => s.trim());
      const c0 = clips[0] || 'border-box', c1 = clips[1 % clips.length] || 'border-box', op = comps[0];
      const depth = { 'border-box': 0, 'padding-box': 1, 'content-box': 2 };
      if (depth[c0] == null || depth[c1] == null || c0 === c1) return null;
      if (!(op === 'exclude' || op === 'xor' || (op === 'subtract' && depth[c0] < depth[c1]) || (op === 'source-out' && depth[c0] < depth[c1]))) return null;
      const outer = Math.min(depth[c0], depth[c1]), inner = Math.max(depth[c0], depth[c1]);
      return ['Top', 'Right', 'Bottom', 'Left'].map((s) => {
        let w = 0;
        if (outer < 1 && inner >= 1) w += px(cs['border' + s + 'Width']) || 0;
        if (outer < 2 && inner >= 2) w += px(cs['padding' + s]) || 0;
        return w * k;
      });
    }
    function paintBox(el, cs, r, k, node) {
      const fills = [];
      const bg = color(cs.backgroundColor);
      if (bg) fills.push({ type: 'SOLID', color: bg });
      const bi = cs.backgroundImage;
      const clipText = cs.backgroundClip === 'text' || cs.webkitBackgroundClip === 'text';
      if (bi && bi !== 'none') {
        const layers = splitTop(bi), sizes = splitTop(cs.backgroundSize || 'auto'), reps = splitTop(cs.backgroundRepeat || 'repeat'), poss = splitTop(cs.backgroundPosition || '0% 0%');
        for (let i = layers.length - 1; i >= 0; i--) {
          const L = layers[i];
          if (/^conic-gradient\(/.test(L)) { const cp = conic(L, r); if (cp) fills.push(cp); continue; }
          if (/gradient\(/.test(L)) { const g = gradient(L, r.w, r.h); if (g) fills.push(g); continue; }
          const u = L.match(/^url\(\s*["']?(.*?)["']?\s*\)$/);
          if (!u) continue;
          bgImage(new URL(u[1], document.baseURI).href, sizes[i % sizes.length], reps[i % reps.length], poss[i % poss.length], r, k, node, fills);
        }
      }
      if (clipText) { node.textFills = fills.filter((f) => f.type !== 'IMAGE'); }
      else node.fills = fills;
      /* 그라데이션 테두리 고리(mask: 단색 content-box, 단색 border-box + exclude) → 배경을 안쪽 테두리 칠로 */
      const ring = !clipText && maskRing(cs, k);
      if (ring) {
        node.fills = [];
        if (fills.length && ring.some((w) => w > 0.01)) node.strokes = { paints: fills, weights: ring, align: 'INSIDE' };
      }
      /* 테두리 — 변마다 굵기가 달라도(아래만 등) Figma 의 변별 굵기로 */
      const sides = ring ? [] : ['Top', 'Right', 'Bottom', 'Left'].map((s) => {
        const st = cs['border' + s + 'Style'];
        return { w: st === 'none' || st === 'hidden' ? 0 : px(cs['border' + s + 'Width']) || 0, c: color(cs['border' + s + 'Color']), st };
      });
      const vis = sides.filter((s) => s.w > 0 && s.c);
      if (vis.length) {
        const ws = sides.map((s) => (s.w > 0 && s.c ? s.w * k : 0));
        const w0 = vis[0].w * k;
        node.strokes = { color: vis[0].c, weights: ws, dash: vis[0].st === 'dashed' ? [w0 * 3, w0 * 2] : vis[0].st === 'dotted' ? [w0, w0] : null };
      }
      const rad = ['TopLeft', 'TopRight', 'BottomRight', 'BottomLeft'].map((c) => {
        const v = String(cs['border' + c + 'Radius'] || '0').split(' ')[0];
        const n = /%$/.test(v) ? parseFloat(v) / 100 * Math.min(r.w, r.h) : (px(v) || 0) * k;
        return Math.max(0, Math.min(n, Math.min(r.w, r.h) / 2));
      });
      if (rad.some((x) => x > 0.01)) node.radius = rad;
      node.effects = shadows(cs.boxShadow, k).concat(filters(cs, k));
    }
    /* 원뿔 그라데이션(도넛 · 게이지) — 캔버스로 그대로 그려 그림 채우기 */
    function conic(L, r) {
      const args = splitTop(L.slice(15, -1));
      let from = 0, cx = 0.5, cy = 0.5, list = args;
      if (/^(from|at)\s/.test(args[0])) {
        list = args.slice(1);
        const f = args[0].match(/from\s+(-?[\d.]+(?:deg|rad|turn|grad))/); if (f) from = angleOf(f[1]);
        const a = args[0].match(/at\s+(\S+)\s+(\S+)/);
        const kw = { left: 0, center: 0.5, right: 1, top: 0, bottom: 1 };
        const v = (t, full) => (kw[t] != null ? kw[t] : /%$/.test(t) ? parseFloat(t) / 100 : (px(t) || 0) / full);
        if (a) { cx = v(a[1], r.w); cy = v(a[2], r.h); }
      }
      const stops = [];
      list.forEach((a) => {
        const toks = splitTop(a, ' '), c = rawColor(toks[0]);
        if (!c) return;
        const ps = toks.slice(1).map((t) => (/%$/.test(t) ? parseFloat(t) / 100 : /(deg|rad|turn|grad)$/.test(t) ? angleOf(t) / 360 : NaN));
        if (!ps.length) stops.push({ c, p: NaN }); ps.forEach((p) => stops.push({ c, p }));
      });
      if (stops.length < 2) return null;
      if (isNaN(stops[0].p)) stops[0].p = 0;
      if (isNaN(stops[stops.length - 1].p)) stops[stops.length - 1].p = 1;
      for (let i = 1; i < stops.length - 1; i++) if (isNaN(stops[i].p)) { let j = i; while (isNaN(stops[j].p)) j++; for (let q = i; q < j; q++) stops[q].p = stops[i - 1].p + (stops[j].p - stops[i - 1].p) * (q - i + 1) / (j - i + 1); }
      /* Figma 각도 그라데이션 — 그라데이션 공간 (0.5,0.5) 가운데, +u 방향에서 시작해 +v 쪽(시계 방향)으로.
         CSS conic 은 12시(from 각도만큼 시계 방향)에서 시작 → u = 시작 방향, v = 시계 방향 90° */
      if (!conic.raster) {
        let last = 0;
        const st = stops.map((s) => { last = Math.max(last, Math.min(1, Math.max(0, s.p))); return { color: { r: s.c.r, g: s.c.g, b: s.c.b, a: s.c.a }, position: last }; });
        const W = Math.max(r.w, 0.01), H = Math.max(r.h, 0.01), ph = from * Math.PI / 180;
        const dX = Math.sin(ph), dY = -Math.cos(ph), pX = Math.cos(ph), pY = Math.sin(ph);
        const CX = cx * W, CY = cy * H, sc = 1 / Math.max(W, H);
        return {
          type: 'GRADIENT_ANGULAR', stops: st,
          transform: { m00: sc * dX * W, m01: sc * dY * H, m02: 0.5 - sc * (dX * CX + dY * CY), m10: sc * pX * W, m11: sc * pY * H, m12: 0.5 - sc * (pX * CX + pY * CY) },
        };
      }
      const p = { type: 'IMAGE', mode: 'STRETCH', img: null };
      const s = Math.min(2, 2048 / Math.max(r.w, r.h, 1));
      const W2 = Math.max(1, Math.round(r.w * s)), H2 = Math.max(1, Math.round(r.h * s));
      const cv = Object.assign(document.createElement('canvas'), { width: W2, height: H2 });
      const g = cv.getContext('2d');
      if (!g.createConicGradient) return null;
      const grad = g.createConicGradient((from - 90) * Math.PI / 180, cx * W2, cy * H2);
      let last = 0;
      stops.forEach((st) => { last = Math.max(last, Math.min(1, Math.max(0, st.p))); grad.addColorStop(last, 'rgba(' + Math.round(st.c.r * 255) + ',' + Math.round(st.c.g * 255) + ',' + Math.round(st.c.b * 255) + ',' + st.c.a + ')'); });
      g.fillStyle = grad; g.fillRect(0, 0, W2, H2);
      ctx.jobs.push(ctx.canvasImage(cv, W2, H2).then((im) => { p.img = im; }));
      return p;
    }
    /* CSS 배경 그림 — cover/contain/100% = 채우기 방식, 반복 = 타일, 그 밖은 계산한 자리에 그림 사각형 */
    function bgImage(src, size, rep, pos, r, k, node, fills) {
      size = (size || 'auto').trim();
      const repeat = !/no-repeat/.test(rep || '') && !/^(round|space)/.test(rep || '');
      const mode = size === 'cover' ? 'FILL' : size === 'contain' ? 'FIT' : /^100% 100%$/.test(size) ? 'STRETCH' : null;
      if (mode) {
        const p = { type: 'IMAGE', mode, img: null };
        ctx.jobs.push((async () => {
          let w = r.w, h = r.h;
          if (mode !== 'STRETCH' && isSvgSrc(src)) { const inf = await ctx.info(src); if (inf && inf.ratio > 0) [w, h] = fitBox(r.w, r.h, inf.ratio, mode === 'FILL'); }
          p.img = await ctx.image(src, { w, h });
        })());
        fills.push(p);
        return;
      }
      const child = mk('rect', 'background', r, { z: -1e9 });
      const p = { type: 'IMAGE', mode: 'STRETCH', img: null };
      child.fills.push(p);
      node.children.push(child);
      node.clip = true;
      ctx.jobs.push((async () => {
        /* CSS 배경 크기 규칙 — 본래 크기가 없는 SVG 는 비율로 contain, 비율도 없으면 칸 크기 */
        const inf = await ctx.info(src);
        if (!inf) { child.dead = true; return; }
        const parts = size.split(/\s+/);
        const len = (t, full) => (t === 'auto' || t == null ? NaN : /%$/.test(t) ? parseFloat(t) / 100 * full : px(t) * k);
        let w = len(parts[0], r.w), h = len(parts[1], r.h);
        const iw = inf.w * k, ih = inf.h * k, R = inf.ratio;
        if (isNaN(w) && isNaN(h)) {
          if (iw > 0 && ih > 0) { w = iw; h = ih; } else if (R > 0) [w, h] = fitBox(r.w, r.h, R, false); else { w = r.w; h = r.h; }
        } else if (isNaN(w)) w = R > 0 ? h * R : iw > 0 ? iw : r.w;
        else if (isNaN(h)) h = R > 0 ? w / R : ih > 0 ? ih : r.h;
        if (!(w > 0.05 && h > 0.05)) { child.dead = true; return; }
        const im = await ctx.image(src, { w, h });
        if (!im) { child.dead = true; return; }
        if (repeat && (w < r.w - 1 || h < r.h - 1)) {
          /* 타일 — 그 크기로 되풀이 */
          child.x = r.x; child.y = r.y; child.w = r.w; child.h = r.h;
          p.mode = 'TILE'; p.scale = w / im.w;
        } else {
          const ps = (pos || '0% 0%').split(/\s+/);
          const at = (t, free) => (/%$/.test(t) ? parseFloat(t) / 100 * free : (px(t) || 0) * k);
          child.x = r.x + at(ps[0] || '0%', r.w - w); child.y = r.y + at(ps[1] || '50%', r.h - h); child.w = w; child.h = h;
        }
        p.img = im;
      })());
    }
    /* 비율 R(가로/세로) 그림을 W×H 칸에 contain(cover=false) / cover 로 넣은 크기 */
    function fitBox(W, H, R, cover) {
      const wide = W / H > R;
      return wide !== cover ? [H * R, H] : [W, W / R];
    }

    function addText(parent, chars, box, firstLine, cs, k, el, opt) {
      opt = opt || {};
      if (!chars || !chars.replace(/\s/g, '')) return;
      const size = px(cs.fontSize) * k;
      if (!(size > 0.5)) return;
      let lh = px(cs.lineHeight);
      if (!isNaN(lh) && !/px$/.test(cs.lineHeight) && lh < 6) lh *= px(cs.fontSize);
      lh = isNaN(lh) ? firstLine.h : lh * k;
      const n = chars.split('\n').length;
      const top = firstLine.y + firstLine.h / 2 - lh / 2;
      const node = mk('text', chars.replace(/\s+/g, ' ').slice(0, 60), { x: box.x, y: top, w: Math.max(box.w, 1), h: lh * n }, { z: opt.z || 0 });
      let fills = opt.fills;
      if (!fills) {
        const tf = cs.webkitTextFillColor;
        const host = el && el.__fxTextFills;
        if (host && host.length && (!tf || color(tf) == null)) fills = host;
        else { const c = color(tf && tf !== cs.color ? tf : cs.color); fills = c ? [{ type: 'SOLID', color: c }] : []; }
      }
      if (!fills.length) return;
      const deco = /underline/.test(cs.textDecorationLine || cs.textDecoration || '') ? 'UNDERLINE' : /line-through/.test(cs.textDecorationLine || cs.textDecoration || '') ? 'STRIKETHROUGH' : null;
      const ls = /px$/.test(cs.letterSpacing) ? px(cs.letterSpacing) * k : 0;
      node.text = {
        chars, font: fontOf(cs, chars), size, lh, ls, deco,
        align: ALIGN[cs.textAlign] || 'LEFT', auto: opt.auto || 'WIDTH_AND_HEIGHT', truncate: !!opt.truncate,
        tnum: /tabular-nums/.test(cs.fontVariantNumeric || '') || /"tnum"/.test(cs.fontFeatureSettings || ''),
        zero: /slashed-zero/.test(cs.fontVariantNumeric || '') || /"zero"/.test(cs.fontFeatureSettings || ''),
        lnum: /lining-nums/.test(cs.fontVariantNumeric || ''),
      };
      if (node.text.align === 'JUSTIFIED' && n === 1) node.text.align = 'LEFT';
      node.fills = fills;
      node.effects = shadows(cs.textShadow, k, true);
      if (visibleIn(node)) { parent.children.push(node); return node; }
      return null;
    }
    /* 글자 노드 하나 — 브라우저가 줄을 바꾼 자리를 그대로 줄바꿈으로 */
    function textRun(tn, el, cs, k, parent) {
      const raw = tn.nodeValue;
      if (!raw || (!raw.trim() && !/^pre/.test(cs.whiteSpace))) return;
      const range = document.createRange();
      range.selectNodeContents(tn);
      const rects = [...range.getClientRects()].filter((q) => q.width > 0.1 && q.height > 0.1);
      if (!rects.length) return;
      const lines = [];
      rects.forEach((q) => {
        const l = lines.find((L) => Math.abs(L.t - q.top) < q.height * 0.5);
        if (l) { l.l = Math.min(l.l, q.left); l.r = Math.max(l.r, q.right); l.b = Math.max(l.b, q.bottom); }
        else lines.push({ t: q.top, l: q.left, r: q.right, b: q.bottom });
      });
      lines.sort((a, b) => a.t - b.t);
      const U = rel({ left: Math.min(...lines.map((l) => l.l)), top: lines[0].t, width: Math.max(...lines.map((l) => l.r)) - Math.min(...lines.map((l) => l.l)), height: lines[lines.length - 1].b - lines[0].t });
      const first = rel({ left: lines[0].l, top: lines[0].t, width: lines[0].r - lines[0].l, height: lines[0].b - lines[0].t });
      let chars;
      let auto = 'WIDTH_AND_HEIGHT', truncate = false, box = U;
      if (lines.length > 1 && lines.length <= 12 && raw.length < 1200) {
        /* 줄마다 글자 모으기 */
        const out = []; let cur = null;
        for (let i = 0; i < raw.length; i++) {
          range.setStart(tn, i); range.setEnd(tn, i + 1);
          const q = range.getClientRects()[0];
          if (!q || q.width === 0 && /\s/.test(raw[i])) { if (cur) cur.s += raw[i]; continue; }
          if (!cur || Math.abs(q.top - cur.t) > q.height * 0.5) { cur = { t: q.top, s: '' }; out.push(cur); }
          cur.s += raw[i];
        }
        chars = out.map((L) => collapse(L.s, cs.whiteSpace).trim()).filter((s, i, a) => s || i < a.length - 1).join('\n');
      } else if (lines.length > 12) {
        chars = collapse(raw, cs.whiteSpace).trim();
        auto = 'HEIGHT';
      } else chars = collapse(raw, cs.whiteSpace).trim();
      chars = caseOf(chars, cs.textTransform);
      /* 말줄임(…) 한 줄 — 칸 폭에서 자르기 */
      if (lines.length === 1 && cs.textOverflow === 'ellipsis' && el.scrollWidth > el.clientWidth + 1) {
        const er = rel(el.getBoundingClientRect());
        const pl = px(cs.paddingLeft) * k || 0, pr = px(cs.paddingRight) * k || 0;
        box = { x: er.x + pl, y: U.y, w: Math.max(4, er.w - pl - pr), h: U.h };
        auto = 'NONE'; truncate = true;
      }
      /* 돌거나 뒤집힌 글자(조상 변형 포함) — 돌리기 전 크기로 놓고 같은 방향으로 */
      const R = lines.length === 1 && el.offsetWidth > 0 ? turnOf(el) : null;
      if (R) {
        const er = rel(el.getBoundingClientRect());
        const [w0, h0] = size0(el, R, er.w, er.h);
        const cx = er.x + er.w / 2, cy = er.y + er.h / 2;
        const b0 = { x: cx - w0 / 2, y: cy - h0 / 2, w: w0, h: h0 };
        const n0 = parent.children.length;
        addText(parent, chars, b0, b0, Object.assign({}, cssLite(cs), { lineHeight: h0 / R.k + 'px' }), R.k, el, { auto: 'NONE' });
        const tn = parent.children[n0];
        if (tn && tn.kind === 'text') { tn.mat = R.M; tn.cx = cx; tn.cy = cy; tn.x = b0.x; tn.y = b0.y; tn.w = w0; tn.h = h0; }
        return;
      }
      addText(parent, chars, box, first, cs, k, el, { auto, truncate });
    }
    const cssLite = (cs) => ({ fontFamily: cs.fontFamily, fontWeight: cs.fontWeight, fontStyle: cs.fontStyle, fontSize: cs.fontSize, lineHeight: cs.lineHeight, letterSpacing: cs.letterSpacing, textAlign: cs.textAlign, textShadow: cs.textShadow, textTransform: cs.textTransform, textDecorationLine: cs.textDecorationLine, color: cs.color, webkitTextFillColor: cs.webkitTextFillColor, fontVariantNumeric: cs.fontVariantNumeric, fontFeatureSettings: cs.fontFeatureSettings });

    const PSEUDO = new Map();
    function cssText(v) {
      const out = []; const re = /"((?:[^"\\]|\\.)*)"|'((?:[^'\\]|\\.)*)'|attr\(\s*([\w-]+)\s*\)/g; let m;
      while ((m = re.exec(v))) out.push(m[3] ? '\u0000' + m[3] : (m[1] != null ? m[1] : m[2]).replace(/\\([0-9a-fA-F]{1,6})\s?/g, (a, h) => String.fromCodePoint(parseInt(h, 16))).replace(/\\(.)/g, '$1'));
      return out;
    }
    function measurePseudos() {
      const st = document.createElement('style');
      st.textContent = '.__fxnb::before{content:none!important}.__fxna::after{content:none!important}';
      document.head.appendChild(st);
      const list = [];
      box.querySelectorAll('*').forEach((el) => {
        if (el instanceof SVGElement || SKIP.has(el.tagName) || /^(IMG|INPUT|TEXTAREA|SELECT|CANVAS|VIDEO|HR|OPTION)$/.test(el.tagName)) return;
        ['::before', '::after'].forEach((which) => {
          const ps = getComputedStyle(el, which);
          const c = ps.content;
          if (!c || c === 'none' || c === 'normal' || ps.display === 'none' || /url\(/.test(c)) return;
          list.push([el, which, ps]);
        });
      });
      list.forEach(([el, which, ps]) => {
        if (getComputedStyle(el).display === 'none') return;
        const css = []; for (let i = 0; i < ps.length; i++) { const p = ps[i]; if (p !== 'content') css.push(p + ':' + ps.getPropertyValue(p)); }
        const text = cssText(ps.content).map((t) => (t[0] === '\u0000' ? el.getAttribute(t.slice(1)) || '' : t)).join('');
        const sp = document.createElement('wemb-fx');
        sp.style.cssText = css.join(';');
        sp.dataset.name = which.slice(2);
        if (text) sp.textContent = text;
        const cls = which === '::before' ? '__fxnb' : '__fxna';
        el.classList.add(cls);
        if (which === '::before') el.insertBefore(sp, el.firstChild); else el.appendChild(sp);
        const holder = { children: [] };
        try { visit(sp, holder); } catch (e) { /* 이 가상 요소만 건너뜀 */ }
        sp.remove(); el.classList.remove(cls);
        if (!holder.children.length) return;
        const rec = PSEUDO.get(el) || {};
        rec[which] = holder.children;
        PSEUDO.set(el, rec);
      });
      st.remove();
    }
    function addPseudo(el, which, node) {
      const rec = PSEUDO.get(el);
      if (!rec || !rec[which]) return;
      rec[which].forEach((n) => { n.seq = seq++; node.children.push(n); });
    }
    /* 인라인 SVG — 계산된 스타일을 박아 2배 PNG, 안 돌아간 <text> 는 글자 레이어로 */
    /* mix-blend-mode 는 넣지 않는다 — 혼합하는 조각은 따로 그려 Figma 레이어 혼합으로 */
    const SVG_PROPS = ['fill', 'fill-opacity', 'fill-rule', 'stroke', 'stroke-width', 'stroke-opacity', 'stroke-dasharray', 'stroke-dashoffset', 'stroke-linecap', 'stroke-linejoin', 'stroke-miterlimit', 'opacity', 'visibility', 'display', 'stop-color', 'stop-opacity', 'font-family', 'font-size', 'font-weight', 'font-style', 'text-anchor', 'dominant-baseline', 'letter-spacing', 'clip-rule', 'transform', 'transform-origin', 'transform-box', 'flood-color', 'flood-opacity', 'lighting-color', 'paint-order', 'vector-effect'];
    const SVG_LEAF = 'path,rect,circle,ellipse,line,polyline,polygon,use,image,text';
    const SVG_DEFS = 'defs,clipPath,mask,pattern,marker,symbol,linearGradient,radialGradient,filter';
    /* only = 이 도형들만 남기고 그린다(벡터로 못 옮기는 무늬 채우기 등) */
    function svgNode(el, cs, r, k, parent, name, op, z, blend, only) {
      const texts = [];
      if (!only) el.querySelectorAll('text').forEach((t) => {
        const ctm = t.getScreenCTM && t.getScreenCTM();
        if (!ctm || Math.abs(ctm.b) > 1e-3 || Math.abs(ctm.c) > 1e-3) return;
        const tcs = getComputedStyle(t);
        if (tcs.display === 'none' || tcs.visibility === 'hidden') return;
        const fill = color(tcs.fill);
        const chars = caseOf(collapse(t.textContent || '', 'normal').trim(), tcs.textTransform);
        const tr = rel(t.getBoundingClientRect());
        if (!fill || !chars || tr.w < 0.3 || tr.h < 0.3) return;
        texts.push({ t, tcs, fill, chars, tr, s: Math.sqrt(Math.abs(ctm.a * ctm.d)) / Z });
      });
      const W0 = el.clientWidth || r.w / k, H0 = el.clientHeight || r.h / k;
      const clone = el.cloneNode(true);
      const orig = [el, ...el.querySelectorAll('*')], copy = [clone, ...clone.querySelectorAll('*')];
      const hrefs = [];
      orig.forEach((o, i) => {
        const c = copy[i];
        if (!c) return;
        const ocs = getComputedStyle(o);
        c.setAttribute('style', SVG_PROPS.map((p) => { const v = ocs.getPropertyValue(p); return v && v !== 'none' || p === 'fill' || p === 'stroke' || p === 'display' ? p + ':' + v : ''; }).filter(Boolean).join(';'));
        if (o.tagName.toLowerCase() === 'image') hrefs.push([c, o.getAttribute('href') || o.getAttribute('xlink:href')]);
      });
      texts.forEach((x) => { const i = orig.indexOf(x.t); if (i > 0 && copy[i]) copy[i].remove(); });
      clone.querySelectorAll('foreignObject').forEach((n) => n.remove());
      clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
      clone.setAttribute('xmlns:xlink', 'http://www.w3.org/1999/xlink');
      clone.setAttribute('width', W0); clone.setAttribute('height', H0);
      const st = clone.getAttribute('style') || '';
      clone.setAttribute('style', st.replace(/(^|;)\s*transform[^;]*/g, '') + ';overflow:' + (cs.overflow === 'visible' ? 'visible' : 'hidden'));
      /* 그리는 조각을 문서 순서대로 — 혼합 방식이 같은 것끼리 이어 묶는다 */
      const removed = new Set(texts.map((x) => x.t));
      const leaves = [...el.querySelectorAll(SVG_LEAF)].filter((n) => !removed.has(n) && !n.closest(SVG_DEFS));
      const blendOf = (n) => { for (let e = n; e && e !== el; e = e.parentElement) { const b = getComputedStyle(e).mixBlendMode; if (b && b !== 'normal') return b; } return 'normal'; };
      const segs = [];
      leaves.forEach((n) => { const b = blendOf(n); const last = segs[segs.length - 1]; if (last && last.b === b) last.list.push(n); else segs.push({ b, list: [n] }); });
      if (only) segs.splice(0, segs.length, { b: 'normal', list: [...only] });
      else if (!segs.length || (segs.length === 1 && segs[0].b === 'normal')) segs.splice(0, segs.length, { b: 'normal', list: null });
      const layers = segs.map((sg, i) => {
        const node = mk('rect', (name || 'svg') + (segs.length > 1 ? ' ' + (i + 1) + (sg.b !== 'normal' ? ' · ' + sg.b : '') : ''), r, { opacity: segs.length > 1 ? 1 : op, z, blend: sg.b !== 'normal' ? BLEND[sg.b] || null : segs.length > 1 ? null : blend });
        setRot(node, el);
        const p = { type: 'IMAGE', mode: 'STRETCH', img: null };
        node.fills.push(p);
        return { sg, node, p };
      });
      ctx.jobs.push((async () => {
        for (const [c, h] of hrefs) {
          if (!h || /^data:/.test(h)) continue;
          try { const b = await (await fetch(new URL(h, document.baseURI).href)).blob(); const d = await new Promise((ok) => { const fr = new FileReader(); fr.onload = () => ok(fr.result); fr.readAsDataURL(b); }); c.setAttribute('href', d); c.removeAttribute('xlink:href'); } catch (e) { /* 그대로 */ }
        }
        const copyOf = (n) => copy[orig.indexOf(n)];
        const xmls = layers.map(({ sg }) => {
          if (!sg.list) return new XMLSerializer().serializeToString(clone);
          const keep = new Set(sg.list);
          const hid = leaves.filter((n) => !keep.has(n)).map(copyOf).filter(Boolean);
          hid.forEach((c) => c.setAttribute('style', (c.getAttribute('style') || '') + ';visibility:hidden'));
          const xml = new XMLSerializer().serializeToString(clone);
          hid.forEach((c) => c.setAttribute('style', (c.getAttribute('style') || '').replace(/;visibility:hidden$/, '')));
          return xml;
        });
        await Promise.all(layers.map(async ({ node, p }, i) => { p.img = await ctx.image('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(xmls[i]), { w: node.w, h: node.h }); }));
      })());
      let host = parent;
      if (layers.length > 1) {
        /* 여러 조각 — 투명도 · 회전 없는 묶음(통과 혼합)에 담아 아래 화면과 섞이게 */
        host = mk('frame', name || 'svg', r, { opacity: op, z, blend });
        parent.children.push(host);
      }
      layers.forEach(({ node }) => host.children.push(node));
      texts.forEach((x) => {
        const fake = Object.assign({}, { fontFamily: x.tcs.fontFamily, fontWeight: x.tcs.fontWeight, fontStyle: x.tcs.fontStyle, fontSize: (px(x.tcs.fontSize) * x.s) + 'px', lineHeight: 'normal', letterSpacing: /px$/.test(x.tcs.letterSpacing) ? px(x.tcs.letterSpacing) * x.s + 'px' : 'normal', textAlign: 'left', textShadow: 'none', textTransform: 'none', textDecorationLine: x.tcs.textDecorationLine, color: x.tcs.fill });
        addText(parent, x.chars, x.tr, x.tr, fake, 1, null, { z, fills: [{ type: 'SOLID', color: Object.assign({}, x.fill, { a: x.fill.a * (px(x.tcs.fillOpacity) >= 0 ? px(x.tcs.fillOpacity) : 1) }) }] });
      });
    }

    /* ═════ SVG → Figma 벡터 ═════
       도형(path · rect · circle · ellipse · line · polyline · polygon) = VECTOR(벡터 네트워크),
       <g> 는 투명도 · 혼합 · 필터 · 잘라내기 · 마스크가 있을 때만 묶음(GROUP), clip-path · <mask> = 마스크 묶음,
       그라데이션 = Figma 그라데이션(변환 행렬 정확히), 점선 = 직선 하나면 Figma 점선 · 곡선은 조각으로 잘라서,
       Figma 내보내기 필터(그림자 · 안쪽 그림자 · 흐림) = 효과, <text> = 글자, <image> · 무늬 채우기만 그림. */
    const FV = WEMB2.figVec;
    const M0 = (m) => ({ a: m.a, b: m.b, c: m.c, d: m.d, e: m.e, f: m.f });
    const CAP = { butt: 'NONE', round: 'ROUND', square: 'SQUARE' };
    const JOIN = { miter: 'MITER', 'miter-clip': 'MITER', arcs: 'MITER', round: 'ROUND', bevel: 'BEVEL' };
    const NOT_DRAWN = new Set(['defs', 'clippath', 'mask', 'pattern', 'marker', 'symbol', 'lineargradient', 'radialgradient', 'filter', 'metadata', 'title', 'desc', 'style', 'script']);
    const SHAPES = /^(path|rect|circle|ellipse|line|polyline|polygon)$/;
    function svgLen(a) { try { return a && a.baseVal ? a.baseVal.value : 0; } catch (e) { return 0; } }
    /* 요소 하나의 도형(사용자 좌표) */
    function shapeOf(n) {
      const t = n.tagName.toLowerCase();
      if (t === 'path') {
        let d = n.getAttribute('d');
        if (!d) { const cd = getComputedStyle(n).d; const m = cd && cd.match(/path\(["'](.*)["']\)/); d = m ? m[1] : ''; }
        return FV.parsePath(d);
      }
      if (t === 'rect') {
        const w = svgLen(n.width), h = svgLen(n.height);
        let rx = n.getAttribute('rx'), ry = n.getAttribute('ry');
        const ccs = getComputedStyle(n);
        let RX = rx != null ? svgLen(n.rx) : px(ccs.rx), RY = ry != null ? svgLen(n.ry) : px(ccs.ry);
        if (!(RX > 0)) RX = NaN; if (!(RY > 0)) RY = NaN;
        if (isNaN(RX)) RX = isNaN(RY) ? 0 : RY; if (isNaN(RY)) RY = RX;
        return FV.rect(svgLen(n.x), svgLen(n.y), w, h, RX, RY);
      }
      if (t === 'circle') { const r = svgLen(n.r); return FV.ellipse(svgLen(n.cx), svgLen(n.cy), r, r); }
      if (t === 'ellipse') {
        let rx = svgLen(n.rx), ry = svgLen(n.ry);
        if (!(rx > 0) && ry > 0 && n.getAttribute('rx') == null) rx = ry; if (!(ry > 0) && rx > 0 && n.getAttribute('ry') == null) ry = rx;
        return FV.ellipse(svgLen(n.cx), svgLen(n.cy), rx, ry);
      }
      if (t === 'line') return FV.line(svgLen(n.x1), svgLen(n.y1), svgLen(n.x2), svgLen(n.y2));
      if (t === 'polyline' || t === 'polygon') return FV.poly(FV.points(n.getAttribute('points')), t === 'polygon');
      return [];
    }
    /* 속성 transform 만(그려지지 않는 clipPath · mask 안쪽용) */
    function attrT(n) {
      try { const l = n.transform && n.transform.baseVal; if (l && l.numberOfItems) return M0(l.consolidate().matrix); } catch (e) { /* 없음 */ }
      return FV.I;
    }
    const ctmOf = (n) => { try { const m = n.getScreenCTM(); return m ? M0(m) : null; } catch (e) { return null; } };
    /* url(#id) 참조 — 같은 SVG 안에서 먼저(문서에 같은 id 가 여러 개일 수 있음) */
    function refOf(rootSvg, v) {
      const m = String(v || '').match(/url\(\s*["']?[^#"')]*#([^"')]+)["']?\s*\)/);
      if (!m) return null;
      const id = m[1];
      try { const e = rootSvg.querySelector('[id="' + id.replace(/"/g, '\\"') + '"]'); if (e) return e; } catch (e) { /* 아래 */ }
      return rootSvg.ownerDocument.getElementById(id);
    }
    /* SVG 그라데이션 → Figma 칠(정확한 변환 — 레이어 0~1 → 그라데이션 공간) */
    function svgGradient(rootSvg, g, M, nb, ubb, alpha) {
      const chain = [];
      for (let e = g, i = 0; e && i < 8; i++) { chain.push(e); const h = e.getAttribute('href') || e.getAttribute('xlink:href'); e = h && h[0] === '#' ? refOf(rootSvg, 'url(' + h + ')') : null; }
      const attr = (name) => { for (const e of chain) { const v = e.getAttribute(name); if (v != null) return v; } return null; };
      const src = chain.find((e) => e.querySelector('stop'));
      if (!src) return null;
      const radial = g.tagName.toLowerCase() === 'radialgradient';
      const obb = (attr('gradientUnits') || 'objectBoundingBox') === 'objectBoundingBox';
      if (obb && (!(ubb.w > 1e-6) || !(ubb.h > 1e-6))) return null;
      const num = (v, def, full) => { if (v == null || v === '') return def; const s = String(v).trim(); if (/%$/.test(s)) return parseFloat(s) / 100 * (obb ? 1 : full); return parseFloat(s); };
      const vb = rootSvg.viewBox && rootSvg.viewBox.baseVal && rootSvg.viewBox.baseVal.width ? rootSvg.viewBox.baseVal : { width: rootSvg.clientWidth || 100, height: rootSvg.clientHeight || 100 };
      const VW = vb.width, VH = vb.height, VD = Math.hypot(VW, VH) / Math.SQRT2;
      let G = obb ? { a: ubb.w, b: 0, c: 0, d: ubb.h, e: ubb.x, f: ubb.y } : FV.I;
      const gt = attr('gradientTransform');
      if (gt) { const tmp = document.createElementNS('http://www.w3.org/2000/svg', 'g'); tmp.setAttribute('transform', gt); try { const l = tmp.transform.baseVal; if (l.numberOfItems) G = FV.mul(G, M0(l.consolidate().matrix)); } catch (e) { /* 무시 */ } }
      const pageFromGrad = FV.mul(M, G);
      const gradFromPage = FV.inv(pageFromGrad);
      if (!gradFromPage) return null;
      /* 레이어 0~1 → 화면 */
      const N = { a: nb.w, b: 0, c: 0, d: nb.h, e: nb.x, f: nb.y };
      const Q = FV.mul(gradFromPage, N);
      let L;
      if (!radial) {
        const x1 = num(attr('x1'), 0, VW), y1 = num(attr('y1'), 0, VH), x2 = num(attr('x2'), 1, VW), y2 = num(attr('y2'), 0, VH);
        const dx = x2 - x1, dy = y2 - y1, L2 = dx * dx + dy * dy;
        if (!(L2 > 1e-12)) return null;
        L = { a: dx / L2, b: -dy / L2, c: dy / L2, d: dx / L2, e: -(dx * x1 + dy * y1) / L2, f: 0.5 - (-dy * x1 + dx * y1) / L2 };
      } else {
        const cx = num(attr('cx'), 0.5, VW), cy = num(attr('cy'), 0.5, VH), rr = num(attr('r'), 0.5, VD);
        if (!(rr > 1e-9)) return null;
        L = { a: 0.5 / rr, b: 0, c: 0, d: 0.5 / rr, e: 0.5 - 0.5 * cx / rr, f: 0.5 - 0.5 * cy / rr };
      }
      const A = FV.mul(L, Q);
      const stops = [];
      src.querySelectorAll('stop').forEach((s) => {
        const scs = getComputedStyle(s);
        const c = rawColor(scs.stopColor) || { r: 0, g: 0, b: 0, a: 1 };
        const so = px(scs.stopOpacity);
        let off = String(s.getAttribute('offset') || '0').trim();
        off = /%$/.test(off) ? parseFloat(off) / 100 : parseFloat(off);
        stops.push({ c: { r: c.r, g: c.g, b: c.b, a: c.a * (so >= 0 ? so : 1) }, p: Math.max(0, Math.min(1, off || 0)) });
      });
      if (!stops.length) return null;
      if (stops.length === 1) return { type: 'SOLID', color: Object.assign({}, stops[0].c, { a: stops[0].c.a * alpha }) };
      for (let i = 1; i < stops.length; i++) if (stops[i].p < stops[i - 1].p) stops[i].p = stops[i - 1].p;
      stops.forEach((s, i) => { if (s.c.a > 0.003) return; const nbS = stops[i - 1] && stops[i - 1].c.a > 0.003 ? stops[i - 1] : stops[i + 1]; if (nbS) s.c = { r: nbS.c.r, g: nbS.c.g, b: nbS.c.b, a: 0 }; });
      return {
        type: radial ? 'GRADIENT_RADIAL' : 'GRADIENT_LINEAR', opacity: alpha,
        transform: { m00: A.a, m01: A.c, m02: A.e, m10: A.b, m11: A.d, m12: A.f },
        stops: stops.map((s) => ({ color: s.c, position: s.p })),
      };
    }
    /* fill · stroke 계산값 → 칠 목록 */
    function svgPaint(rootSvg, v, alpha, M, nb, ubb) {
      if (!v || v === 'none') return [];
      if (/^url\(/.test(v)) {
        const ref = refOf(rootSvg, v);
        const tag = ref && ref.tagName.toLowerCase();
        if (tag === 'lineargradient' || tag === 'radialgradient') { const p = svgGradient(rootSvg, ref, M, nb, ubb, alpha); return p ? [p] : []; }
        if (tag === 'pattern') return ['pattern'];
        const fb = v.replace(/^url\([^)]*\)\s*/, '');
        if (!ref && fb && fb !== 'none') { const c = color(fb); return c ? [{ type: 'SOLID', color: Object.assign({}, c, { a: c.a * alpha }) }] : []; }
        return [];
      }
      const c = color(v);
      return c ? [{ type: 'SOLID', color: Object.assign({}, c, { a: c.a * alpha }) }] : [];
    }
    /* Figma 가 내보낸 SVG 필터 → 효과(그림자 · 안쪽 그림자 · 흐림) */
    function svgFilter(rootSvg, v, M) {
      const f = refOf(rootSvg, v);
      if (!f || f.tagName.toLowerCase() !== 'filter') return null;
      const s = Math.sqrt(Math.abs(M.a * M.d - M.b * M.c)) || 1;
      const lin = (x, y) => ({ x: M.a * x + M.c * y, y: M.b * x + M.d * y });
      const out = [];
      let cur = null;
      for (const p of f.children) {
        const t = p.tagName.toLowerCase(), g = (n) => p.getAttribute(n);
        const sd = () => parseFloat(String(g('stdDeviation') || '0').trim().split(/[\s,]+/)[0]) || 0;
        if (t === 'fedropshadow') {
          const fc = rawColor(getComputedStyle(p).floodColor) || { r: 0, g: 0, b: 0, a: 1 }, fo = px(getComputedStyle(p).floodOpacity);
          out.push({ type: 'DROP_SHADOW', offset: lin(+g('dx') || 0, +g('dy') || 0), radius: sd() * 2 * s, spread: 0, color: Object.assign({}, fc, { a: fc.a * (fo >= 0 ? fo : 1) }) });
        } else if (t === 'fecolormatrix') {
          const vals = String(g('values') || '').trim().split(/[\s,]+/).map(Number);
          if (g('in') === 'SourceAlpha') cur = { dx: 0, dy: 0, blur: 0, spread: 0 };
          else if (cur && vals.length === 20 && [0, 1, 2, 3, 5, 6, 7, 8, 10, 11, 12, 13, 15, 16, 17].every((i) => Math.abs(vals[i]) < 1e-6)) cur.color = { r: vals[4], g: vals[9], b: vals[14], a: vals[18] };
        } else if (t === 'feoffset') { if (cur) { cur.dx = +g('dx') || 0; cur.dy = +g('dy') || 0; } }
        else if (t === 'femorphology') { if (cur) cur.spread = (parseFloat(g('radius')) || 0) * (g('operator') === 'erode' ? -1 : 1); }
        else if (t === 'fegaussianblur') {
          if (cur) cur.blur = sd();
          else if (sd() > 0) out.push({ type: 'FOREGROUND_BLUR', radius: sd() * 2 * s });
        } else if (t === 'fecomposite') { if (cur && g('operator') === 'arithmetic' && +g('k2') === -1 && +g('k3') === 1) cur.inner = true; }
        else if (t === 'feblend') {
          if (cur && cur.color) out.push({ type: cur.inner ? 'INNER_SHADOW' : 'DROP_SHADOW', offset: lin(cur.dx, cur.dy), radius: cur.blur * 2 * s, spread: cur.spread * s, color: cur.color });
          cur = null;
        }
      }
      return out;
    }
    /* <use> 를 참조 원본의 복제로 잠시 바꿔 끼운다 — 상속 스타일 · 화면 변환이 그대로 계산되게. 되돌리기 함수를 돌려준다 */
    function expandUses(rootSvg) {
      const undo = [];
      for (let pass = 0; pass < 6; pass++) {
        const uses = [...rootSvg.querySelectorAll('use')];
        if (!uses.length) break;
        uses.forEach((u) => {
          const h = u.getAttribute('href') || u.getAttribute('xlink:href');
          const ref = h && h[0] === '#' ? refOf(rootSvg, 'url(' + h + ')') : null;
          const NS = 'http://www.w3.org/2000/svg';
          const g = document.createElementNS(NS, 'g');
          for (const a of u.attributes) if (!/^(href|xlink:href|x|y|width|height|id)$/.test(a.name)) g.setAttribute(a.name, a.value);
          const x = svgLen(u.x), y = svgLen(u.y);
          if (x || y) {
            const inner = document.createElementNS(NS, 'g');
            inner.setAttribute('transform', 'translate(' + x + ' ' + y + ')');
            g.appendChild(inner);
          }
          const host = g.firstChild || g;
          if (ref && !ref.contains(u)) {
            let c;
            if (ref.tagName.toLowerCase() === 'symbol' || ref.tagName.toLowerCase() === 'svg') {
              c = document.createElementNS(NS, 'svg');
              for (const a of ref.attributes) if (a.name !== 'id') c.setAttribute(a.name, a.value);
              const w = u.getAttribute('width'), hh = u.getAttribute('height');
              c.setAttribute('width', w || ref.getAttribute('width') || '100%'); c.setAttribute('height', hh || ref.getAttribute('height') || '100%');
              c.setAttribute('overflow', 'visible');
              for (const ch of ref.childNodes) c.appendChild(ch.cloneNode(true));
            } else { c = ref.cloneNode(true); c.removeAttribute('id'); }
            c.querySelectorAll('[id]').forEach((e) => { if (!/^(linearGradient|radialGradient|clipPath|mask|filter|pattern)$/.test(e.tagName)) e.removeAttribute('id'); });
            host.appendChild(c);
          }
          u.replaceWith(g);
          undo.push(() => g.replaceWith(u));
        });
      }
      return () => { for (let i = undo.length - 1; i >= 0; i--) undo[i](); };
    }
    /* clip-path · mask 안쪽 도형들을 하나의 경로로(사용자 좌표 → 화면) */
    function clipGeo(rootSvg, cp, M, ubb) {
      let B = M;
      if ((cp.getAttribute('clipPathUnits') || cp.getAttribute('maskContentUnits')) === 'objectBoundingBox') B = FV.mul(M, { a: ubb.w, b: 0, c: 0, d: ubb.h, e: ubb.x, f: ubb.y });
      const subs = []; let evenodd = false;
      const walkC = (n, T) => {
        for (const ch of n.children) {
          const t = ch.tagName.toLowerCase();
          const ccs = getComputedStyle(ch);
          if (ccs.display === 'none' || ccs.visibility === 'hidden') continue;
          const TT = FV.mul(T, attrT(ch));
          if (t === 'g') walkC(ch, TT);
          else if (SHAPES.test(t)) { subs.push(...FV.transform(shapeOf(ch), TT)); if (ccs.clipRule === 'evenodd') evenodd = true; }
          else if (t === 'use') {
            const h = ch.getAttribute('href') || ch.getAttribute('xlink:href'); const ref = h ? refOf(rootSvg, 'url(' + h + ')') : null;
            if (ref && SHAPES.test(ref.tagName.toLowerCase())) subs.push(...FV.transform(shapeOf(ref), FV.mul(FV.mul(TT, { a: 1, b: 0, c: 0, d: 1, e: svgLen(ch.x), f: svgLen(ch.y) }), attrT(ref))));
          }
        }
      };
      walkC(cp, FV.mul(B, attrT(cp)));
      return { subs, evenodd };
    }
    /* 벡터 노드 만들기 — subs 는 화면(페이지) 좌표 */
    function vecNode(name, subs, fills, stroke, evenodd, extra) {
      const bb = FV.bbox(subs);
      if (!subs.length || !Number.isFinite(bb.x)) return null;
      const node = mk('vector', name, { x: bb.x, y: bb.y, w: bb.w, h: bb.h }, extra || {});
      node.w = Math.max(bb.w, 0.01); node.h = Math.max(bb.h, 0.01);
      node.geo = subs; node.evenodd = !!evenodd;
      node.fills = fills; node.vstroke = stroke;
      return node;
    }
    /* SVG 하나를 벡터 나무로. P = 화면(client) → 페이지 좌표, host = 담을 프레임, o = { recolor, svgK } */
    function svgWalk(rootSvg, P, host, o) {
      o = o || {};
      const restore = expandUses(rootSvg);
      let pendingBg = 0;
      const rasterLeaves = [];
      const kScale = o.svgK || 1;
      const walk = (n, parent) => {
        for (const ch of n.children) {
          const t = ch.tagName.toLowerCase();
          if (NOT_DRAWN.has(t)) continue;
          const ccs = getComputedStyle(ch);
          if (ccs.display === 'none') continue;
          const op = parseFloat(ccs.opacity); if (!(op > 0.001)) continue;
          const C = ctmOf(ch);
          const M = C ? FV.mul(P, C) : null;
          const blendM = BLEND[ccs.mixBlendMode] || null;
          const name = ch.getAttribute('data-name') || ch.getAttribute('id') || t;
          const clipRef = ccs.clipPath && ccs.clipPath !== 'none' ? refOf(rootSvg, ccs.clipPath) : null;
          const maskRef = ccs.maskImage && /url\(/.test(ccs.maskImage) ? refOf(rootSvg, ccs.maskImage) : (ch.getAttribute('mask') ? refOf(rootSvg, ch.getAttribute('mask')) : null);
          const fx = ccs.filter && ccs.filter !== 'none' && M ? (/url\(/.test(ccs.filter) ? svgFilter(rootSvg, ccs.filter, M) || [] : filters({ filter: ccs.filter }, Math.sqrt(Math.abs(M.a * M.d - M.b * M.c)) || 1)) : [];
          const needGroup = op < 0.999 || blendM || fx.length || clipRef || maskRef;
          let target = parent, grp = null;
          if (needGroup && (t === 'g' || t === 'svg' || t === 'a' || t === 'switch' || clipRef || maskRef)) {
            grp = mk('group', name, { x: 0, y: 0, w: 1, h: 1 }, { opacity: op, blend: blendM, effects: fx });
            parent.children.push(grp);
            target = grp;
            /* 마스크 · 잘라내기 — 묶음 맨 아래에 마스크 레이어 */
            const ubb = (() => { try { const b = ch.getBBox(); return { x: b.x, y: b.y, w: b.width, h: b.height }; } catch (e) { return { x: 0, y: 0, w: 0, h: 0 }; } })();
            if (M && clipRef && clipRef.tagName.toLowerCase() === 'clippath') {
              const cg = clipGeo(rootSvg, clipRef, M, ubb);
              const mn = vecNode('Clip', cg.subs, [{ type: 'SOLID', color: { r: 0, g: 0, b: 0, a: 1 } }], null, cg.evenodd, { mask: 'ALPHA', seq: -1 });
              if (mn) grp.children.push(mn);
            }
            if (M && maskRef && maskRef.tagName.toLowerCase() === 'mask') {
              const alphaType = /alpha/.test(getComputedStyle(maskRef).maskType || maskRef.getAttribute('mask-type') || '');
              const mg = mk('group', 'Mask', { x: 0, y: 0, w: 1, h: 1 }, { mask: alphaType ? 'ALPHA' : 'LUMINANCE', seq: -1 });
              const MM = FV.mul(P, ctmOf(ch) || FV.I);
              svgMaskContent(rootSvg, maskRef, MM, ubb, mg);
              if (mg.children.length === 1) { const only = mg.children[0]; only.mask = mg.mask; only.seq = -1; grp.children.push(only); }
              else if (mg.children.length) grp.children.push(mg);
            }
          }
          if (t === 'g' || t === 'svg' || t === 'a' || t === 'switch') { walk(ch, target); continue; }
          if (t === 'foreignobject') {
            /* Figma 내보내기의 배경 흐림 — 다음 도형에 BACKGROUND_BLUR */
            const d = ch.querySelector('div');
            const bd = d && (getComputedStyle(d).backdropFilter || getComputedStyle(d).webkitBackdropFilter);
            const m = bd && bd.match(/blur\(([\d.]+)px\)/);
            if (m && M) pendingBg = parseFloat(m[1]) * 2 * (Math.sqrt(Math.abs(M.a * M.d - M.b * M.c)) || 1);
            continue;
          }
          if (ccs.visibility === 'hidden' || ccs.visibility === 'collapse' || !M) continue;
          if (t === 'text') { svgText(ch, ccs, M, target, o); continue; }
          if (t === 'image') { svgImage(ch, ccs, M, target); continue; }
          if (!SHAPES.test(t)) continue;
          const user = shapeOf(ch);
          if (!user.length) continue;
          const ubb = FV.bbox(user);
          const subs = FV.transform(user, M);
          const nb = FV.bbox(subs);
          nb.w = Math.max(nb.w, 0.01); nb.h = Math.max(nb.h, 0.01);
          const fo = px(ccs.fillOpacity), so = px(ccs.strokeOpacity);
          /* <line> 과 넓이 없는 경로는 채우지 않는다(SVG 도 안 그림) */
          const flat = t === 'line' || ubb.w < 1e-6 || ubb.h < 1e-6;
          let fills = flat ? [] : svgPaint(rootSvg, ccs.fill, fo >= 0 ? fo : 1, M, nb, ubb);
          const det = Math.sqrt(Math.abs(M.a * M.d - M.b * M.c)) || 1;
          const nonScale = ccs.vectorEffect === 'non-scaling-stroke';
          const sk = nonScale ? kScale : det;
          const sw = (px(ccs.strokeWidth) || 0) * sk;
          let stroke = null, dashSubs = null;
          if (ccs.stroke && ccs.stroke !== 'none' && sw > 0.001) {
            let simpleDash = null, gone = false;
            const da = ccs.strokeDasharray && ccs.strokeDasharray !== 'none' ? ccs.strokeDasharray.split(/[\s,]+/).map(px).filter((x) => x >= 0) : null;
            if (da && da.length && da.some((x) => x > 0)) {
              const off = px(ccs.strokeDashoffset) || 0;
              const simple = user.length === 1 && user[0].segs.length === 1 && !user[0].segs[0].c1 && !user[0].closed && Math.abs(off) < 1e-6;
              if (simple) simpleDash = (da.length % 2 ? da.concat(da) : da).map((x) => x * sk);
              else if (nonScale) dashSubs = FV.dash(subs, da.map((x) => x * sk), off * sk);
              else dashSubs = FV.transform(FV.dash(user, da, off), M);
              if (dashSubs && !dashSubs.length) { dashSubs = null; gone = true; }
            }
            if (!gone) {
              /* 선 그라데이션은 실제 레이어(점선 조각) 경계 기준 */
              const nbS = dashSubs ? FV.bbox(dashSubs) : Object.assign({}, nb);
              nbS.w = Math.max(nbS.w, 0.01); nbS.h = Math.max(nbS.h, 0.01);
              const sp = svgPaint(rootSvg, ccs.stroke, so >= 0 ? so : 1, M, nbS, ubb);
              if (sp.length) stroke = { paints: sp, weight: sw, cap: CAP[ccs.strokeLinecap] || 'NONE', join: JOIN[ccs.strokeLinejoin] || 'MITER', miter: px(ccs.strokeMiterlimit) || 4, dash: simpleDash };
            }
          }
          if (fills.includes('pattern') || (stroke && stroke.paints.includes('pattern'))) {
            rasterLeaves.push(ch);
            fills = fills.filter((p) => p !== 'pattern');
            if (stroke) { stroke.paints = stroke.paints.filter((p) => p !== 'pattern'); if (!stroke.paints.length) stroke = null; }
            if (!fills.length && !stroke) continue;
          }
          if (!stroke) dashSubs = null;
          const fx2 = fx.slice();
          if (pendingBg) { fx2.push({ type: 'BACKGROUND_BLUR', radius: pendingBg }); pendingBg = 0; }
          const leafExtra = grp ? {} : { opacity: op, blend: blendM, effects: fx2 };
          const evenodd = ccs.fillRule === 'evenodd';
          if (dashSubs) {
            if (fills.length) { const fnode = vecNode(name, subs, fills, null, evenodd, Object.assign({}, leafExtra)); if (fnode) target.children.push(fnode); }
            const snode = vecNode(fills.length ? name + ' stroke' : name, dashSubs, [], stroke, false, fills.length ? Object.assign({}, leafExtra, { effects: [] }) : leafExtra);
            if (snode) target.children.push(snode);
          } else {
            if (!fills.length && !stroke) continue;
            const node = vecNode(name, subs, fills, stroke, evenodd, leafExtra);
            if (node) target.children.push(node);
          }
          if (grp && fx2.length > fx.length) grp.effects = grp.effects.concat(fx2.slice(fx.length));
        }
      };
      try { walk(rootSvg, host); } finally { restore(); }
      return rasterLeaves;
    }
    /* <mask> 안쪽(휘도 · 알파) — 마스크 묶음 안 벡터들 */
    function svgMaskContent(rootSvg, maskEl, M, ubb, mg) {
      const objUnits = maskEl.getAttribute('maskContentUnits') === 'objectBoundingBox';
      const B = objUnits ? FV.mul(M, { a: ubb.w, b: 0, c: 0, d: ubb.h, e: ubb.x, f: ubb.y }) : M;
      const walkM = (n, T) => {
        for (const ch of n.children) {
          const t = ch.tagName.toLowerCase();
          const ccs = getComputedStyle(ch);
          if (ccs.display === 'none') continue;
          const TT = FV.mul(T, attrT(ch));
          if (t === 'g') { walkM(ch, TT); continue; }
          if (!SHAPES.test(t) || ccs.visibility === 'hidden') continue;
          const user = shapeOf(ch); if (!user.length) continue;
          const ubb2 = FV.bbox(user), subs = FV.transform(user, TT), nb = FV.bbox(subs);
          nb.w = Math.max(nb.w, 0.01); nb.h = Math.max(nb.h, 0.01);
          const fo = px(ccs.fillOpacity), so = px(ccs.strokeOpacity), op = parseFloat(ccs.opacity);
          const fills = svgPaint(rootSvg, ccs.fill, fo >= 0 ? fo : 1, TT, nb, ubb2).filter((p) => p !== 'pattern');
          const sp = svgPaint(rootSvg, ccs.stroke, so >= 0 ? so : 1, TT, nb, ubb2).filter((p) => p !== 'pattern');
          const det = Math.sqrt(Math.abs(TT.a * TT.d - TT.b * TT.c)) || 1, sw = (px(ccs.strokeWidth) || 0) * det;
          const stroke = sp.length && sw > 0 ? { paints: sp, weight: sw, cap: CAP[ccs.strokeLinecap] || 'NONE', join: JOIN[ccs.strokeLinejoin] || 'MITER', miter: px(ccs.strokeMiterlimit) || 4, dash: null } : null;
          if (!fills.length && !stroke) continue;
          const v = vecNode(t, subs, fills, stroke, ccs.fillRule === 'evenodd', { opacity: op >= 0 ? op : 1 });
          if (v) mg.children.push(v);
        }
      };
      walkM(maskEl, B);
    }
    /* SVG <text> → 글자(돌아간 글자도 돌린 채로) */
    function svgText(t, tcs, M, parent, o) {
      const fill = color(tcs.fill);
      const chars = caseOf(collapse(t.textContent || '', 'normal').trim(), tcs.textTransform);
      if (!fill || !chars) return;
      let bb; try { bb = t.getBBox(); } catch (e) { return; }
      if (!(bb.width > 0.01 && bb.height > 0.01)) return;
      const s = Math.sqrt(Math.abs(M.a * M.d - M.b * M.c)) || 1;
      const w = bb.width * s, h = bb.height * s;
      const c = FV.ap(M, [bb.x + bb.width / 2, bb.y + bb.height / 2]);
      const box = { x: c[0] - w / 2, y: c[1] - h / 2, w, h };
      const fo = px(tcs.fillOpacity);
      const fake = { fontFamily: tcs.fontFamily, fontWeight: tcs.fontWeight, fontStyle: tcs.fontStyle, fontSize: (px(tcs.fontSize) * s) + 'px', lineHeight: h + 'px', letterSpacing: /px$/.test(tcs.letterSpacing) ? px(tcs.letterSpacing) * s + 'px' : 'normal', textAlign: 'left', textShadow: 'none', textTransform: 'none', textDecorationLine: tcs.textDecorationLine, color: tcs.fill };
      const op = parseFloat(tcs.opacity);
      const node = addText(parent, chars, box, box, fake, 1, null, { fills: [{ type: 'SOLID', color: Object.assign({}, fill, { a: fill.a * (fo >= 0 ? fo : 1) }) }] });
      if (!node) return;
      if (op < 0.999) node.opacity = op;
      const R = { a: M.a / s, b: M.b / s, c: M.c / s, d: M.d / s };
      if (Math.abs(R.b) > 1e-3 || Math.abs(R.c) > 1e-3 || R.a < 0 || R.d < 0) { node.mat = R; node.cx = c[0]; node.cy = c[1]; }
    }
    /* SVG <image> — 그림 사각형(벡터로 바꿀 수 없는 사진) */
    function svgImage(im, ics, M, parent) {
      const href = im.getAttribute('href') || im.getAttribute('xlink:href');
      if (!href) return;
      const x = svgLen(im.x), y = svgLen(im.y), w = svgLen(im.width), h = svgLen(im.height);
      if (!(w > 0 && h > 0)) return;
      const s = Math.sqrt(Math.abs(M.a * M.d - M.b * M.c)) || 1;
      const c = FV.ap(M, [x + w / 2, y + h / 2]);
      const node = mk('rect', im.getAttribute('data-name') || 'image', { x: c[0] - w * s / 2, y: c[1] - h * s / 2, w: w * s, h: h * s }, { opacity: parseFloat(ics.opacity) || 1 });
      const R = { a: M.a / s, b: M.b / s, c: M.c / s, d: M.d / s };
      if (Math.abs(R.b) > 1e-3 || Math.abs(R.c) > 1e-3 || R.a < 0 || R.d < 0) { node.mat = R; node.cx = c[0]; node.cy = c[1]; }
      const par = im.getAttribute('preserveAspectRatio') || '';
      const p = { type: 'IMAGE', mode: /none/.test(par) ? 'STRETCH' : /slice/.test(par) ? 'FILL' : 'FIT', img: null };
      node.fills.push(p);
      const src = new URL(href, document.baseURI).href;
      ctx.jobs.push(ctx.image(src, { w: node.w, h: node.h }).then((r) => { p.img = r; }));
      parent.children.push(node);
    }
    /* 묶음(GROUP) 크기 = 아이들 경계 — 아래에서 위로 */
    function fitGroups(n) {
      n.children = n.children.filter((c) => !c.dead);
      n.children.forEach(fitGroups);
      if (n.kind !== 'group') return;
      const kids = n.children;
      if (!kids.length) { n.dead = true; return; }
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      kids.forEach((c) => {
        let bx = c.x, by = c.y, bw = c.w, bh = c.h;
        if (c.mat) { const R = Math.hypot(c.w, c.h) / 2; bx = c.cx - R; by = c.cy - R; bw = bh = R * 2; }
        x0 = Math.min(x0, bx); y0 = Math.min(y0, by); x1 = Math.max(x1, bx + bw); y1 = Math.max(y1, by + bh);
      });
      n.x = x0; n.y = y0; n.w = Math.max(0.01, x1 - x0); n.h = Math.max(0.01, y1 - y0);
    }
    /* 효과 · 색 거르기 — CSS filter 의 색 함수(밝기 · 반전 · 회색조 …)를 칠 색에 그대로 */
    function colorFilter(f) {
      if (!f || f === 'none') return null;
      const fns = [];
      const re = /(brightness|contrast|grayscale|invert|opacity|saturate|sepia|hue-rotate)\(([^)]*)\)/g;
      let m;
      while ((m = re.exec(f))) {
        const raw = m[2].trim();
        const v = /deg$/.test(raw) ? parseFloat(raw) : /%$/.test(raw) ? parseFloat(raw) / 100 : raw === '' ? 1 : parseFloat(raw);
        fns.push([m[1], v]);
      }
      if (!fns.length) return null;
      const mat = (c, Mx) => ({ r: Mx[0] * c.r + Mx[1] * c.g + Mx[2] * c.b, g: Mx[3] * c.r + Mx[4] * c.g + Mx[5] * c.b, b: Mx[6] * c.r + Mx[7] * c.g + Mx[8] * c.b, a: c.a });
      const cl = (x) => Math.max(0, Math.min(1, x));
      return (c0) => {
        let c = Object.assign({}, c0);
        fns.forEach(([fn, v]) => {
          if (fn === 'brightness') c = { r: c.r * v, g: c.g * v, b: c.b * v, a: c.a };
          else if (fn === 'contrast') c = { r: (c.r - 0.5) * v + 0.5, g: (c.g - 0.5) * v + 0.5, b: (c.b - 0.5) * v + 0.5, a: c.a };
          else if (fn === 'invert') c = { r: v * (1 - c.r) + (1 - v) * c.r, g: v * (1 - c.g) + (1 - v) * c.g, b: v * (1 - c.b) + (1 - v) * c.b, a: c.a };
          else if (fn === 'opacity') c = Object.assign(c, { a: c.a * v });
          else if (fn === 'grayscale') { const a = 1 - Math.min(1, v); c = mat(c, [0.2126 + 0.7874 * a, 0.7152 - 0.7152 * a, 0.0722 - 0.0722 * a, 0.2126 - 0.2126 * a, 0.7152 + 0.2848 * a, 0.0722 - 0.0722 * a, 0.2126 - 0.2126 * a, 0.7152 - 0.7152 * a, 0.0722 + 0.9278 * a]); }
          else if (fn === 'sepia') { const a = 1 - Math.min(1, v); c = mat(c, [0.393 + 0.607 * a, 0.769 - 0.769 * a, 0.189 - 0.189 * a, 0.349 - 0.349 * a, 0.686 + 0.314 * a, 0.168 - 0.168 * a, 0.272 - 0.272 * a, 0.534 - 0.534 * a, 0.131 + 0.869 * a]); }
          else if (fn === 'saturate') c = mat(c, [0.213 + 0.787 * v, 0.715 - 0.715 * v, 0.072 - 0.072 * v, 0.213 - 0.213 * v, 0.715 + 0.285 * v, 0.072 - 0.072 * v, 0.213 - 0.213 * v, 0.715 - 0.715 * v, 0.072 + 0.928 * v]);
          else if (fn === 'hue-rotate') { const a = v * Math.PI / 180, co = Math.cos(a), si = Math.sin(a); c = mat(c, [0.213 + co * 0.787 - si * 0.213, 0.715 - co * 0.715 - si * 0.715, 0.072 - co * 0.072 + si * 0.928, 0.213 - co * 0.213 + si * 0.143, 0.715 + co * 0.285 + si * 0.140, 0.072 - co * 0.072 - si * 0.283, 0.213 - co * 0.213 - si * 0.787, 0.715 - co * 0.715 + si * 0.715, 0.072 + co * 0.928 + si * 0.072]); }
          c = { r: cl(c.r), g: c.g == null ? 0 : cl(c.g), b: cl(c.b), a: cl(c.a) };
        });
        return c;
      };
    }
    /* 아래 모든 칠 색을 바꾼다(필터 · 마스크 색 칠하기) */
    function recolor(n, fn) {
      const one = (p) => {
        if (!p || typeof p !== 'object') return p;
        if (p.type === 'SOLID') return Object.assign({}, p, { color: fn(p.color) });
        if (p.stops) return Object.assign({}, p, { stops: p.stops.map((s) => ({ color: fn(s.color), position: s.position })) });
        return p;
      };
      n.fills = (n.fills || []).map(one);
      if (n.vstroke) n.vstroke = Object.assign({}, n.vstroke, { paints: n.vstroke.paints.map(one) });
      if (n.strokes && n.strokes.color) n.strokes = Object.assign({}, n.strokes, { color: fn(n.strokes.color) });
      if (n.strokes && n.strokes.paints) n.strokes = Object.assign({}, n.strokes, { paints: n.strokes.paints.map(one) });
      (n.children || []).forEach((c) => recolor(c, fn));
    }
    /* 인라인 SVG → 프레임 + 벡터 */
    function svgVector(el, cs, r, k, parent, name, op, z, blend) {
      const turned = turnOf(el);
      const root = mk('frame', name || 'svg', r, { opacity: op, z, blend, named: true, keep: true });
      paintBox(el, cs, r, k, root);
      root.clip = !turned && cs.overflow !== 'visible' && cs.overflowX !== 'visible';
      const Pm = { a: 1 / Z, b: 0, c: 0, d: 1 / Z, e: -O.left / Z, f: -O.top / Z };
      const raster = svgWalk(el, Pm, root, { svgK: k });
      fitGroups(root);
      if (raster.length) svgNode(el, cs, r, k, root, (name || 'svg') + ' · 무늬', 1, 0, null, raster);
      if (!root.children.length && !root.fills.length && !root.strokes && !root.effects.length) return;
      parent.children.push(root);
    }
    /* SVG 문서 글자 → 판 밖에 잠시 그려 벡터로(<img src=svg> · mask 아이콘). box = 그릴 자리(페이지 좌표) */
    const svgTextCache = new Map();
    function svgText0(src) {
      if (!svgTextCache.has(src)) svgTextCache.set(src, fetch(src).then((r) => (r.ok ? r.text() : null)).catch(() => null));
      return svgTextCache.get(src);
    }
    async function svgDocVector(src, box, frameNode) {
      const txt = await svgText0(src);
      if (!txt) return false;
      const doc = new DOMParser().parseFromString(txt, 'image/svg+xml');
      const s = doc.documentElement;
      if (!s || s.nodeName.toLowerCase() !== 'svg' || doc.querySelector('parsererror')) return false;
      const holder = document.createElement('div');
      holder.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;overflow:visible;opacity:0;pointer-events:none;z-index:-1;contain:layout style';
      const svg = document.importNode(s, true);
      /* 다른 SVG 와 id 가 겹치지 않게 — 참조는 refOf 가 이 SVG 안에서 먼저 찾는다 */
      svg.setAttribute('width', box.w); svg.setAttribute('height', box.h);
      Object.assign(svg.style, { position: 'absolute', left: '0', top: '0', display: 'block', overflow: 'hidden', margin: '0', transform: 'none' });
      holder.appendChild(svg);
      document.body.appendChild(holder);
      try {
        const hr = svg.getBoundingClientRect();
        const Pm = { a: box.w / (hr.width || box.w), b: 0, c: 0, d: box.h / (hr.height || box.h), e: 0, f: 0 };
        Pm.e = box.x - hr.left * Pm.a; Pm.f = box.y - hr.top * Pm.d;
        const raster = svgWalk(svg, Pm, frameNode, { svgK: Pm.a });
        fitGroups(frameNode);
        return { raster: raster.length };
      } finally { holder.remove(); }
    }
    /* <img src=…svg> → 벡터 프레임(실패하면 그림으로) */
    function svgImgVector(el, cs, r, k, parent, name, op, z, blend, src) {
      const node = mk('frame', name === 'img' ? 'icon' : name, r, { opacity: op, z, blend, named: true, keep: true });
      paintBox(el, cs, r, k, node);
      setRot(node, el);
      if (node.mat) { node.x = node.cx - node.w / 2; node.y = node.cy - node.h / 2; }
      node.clip = true;
      const fit = cs.objectFit;
      const filt = cs.filter !== 'none' ? cs.filter : '';
      const cf = colorFilter(filt);
      parent.children.push(node);
      ctx.jobs.push((async () => {
        let box = { x: node.x, y: node.y, w: node.w, h: node.h };
        if (fit === 'cover') {
          const inf = await ctx.info(src);
          if (inf && inf.ratio > 0) { const [w, h] = fitBox(node.w, node.h, inf.ratio, true); box = { x: node.x + (node.w - w) / 2, y: node.y + (node.h - h) / 2, w, h }; }
        }
        const ok = await svgDocVector(src, box, node).catch((e) => { console.warn('[figma] svg 벡터', src.slice(0, 80), e.message); return false; });
        if (!ok || ok.raster) {
          /* 벡터로 못 옮긴 부분이 있으면 그림 한 장으로 */
          node.children = [];
          const p = { type: 'IMAGE', mode: fit === 'contain' || fit === 'scale-down' || fit === 'none' ? 'FIT' : fit === 'cover' ? 'FILL' : 'STRETCH', img: null };
          node.fills = node.fills.concat([p]);
          p.img = await ctx.image(src, { w: node.w, h: node.h, filter: filt });
          return;
        }
        if (cf) recolor({ fills: [], children: node.children }, cf);
      })());
    }

    /* mask-image 요소 — SVG 마스크면 벡터(배경색으로 칠함), 아니면 PNG */
    function maskVector(el, cs, r, k, parent, name, op, z, src, fill, size, pos) {
      const node = mk('frame', name, r, { opacity: op, z, named: true, keep: true });
      setRot(node, el);
      if (node.mat) { node.x = node.cx - node.w / 2; node.y = node.cy - node.h / 2; }
      parent.children.push(node);
      ctx.jobs.push((async () => {
        const inf = await ctx.info(src);
        const W2 = node.w, H2 = node.h;
        const nw = inf && inf.w > 0 ? inf.w * k : W2, nh = inf && inf.h > 0 ? inf.h * k : H2, R = inf && inf.ratio > 0 ? inf.ratio : nw / nh;
        let w, h;
        if (size === 'contain' || size === 'cover') [w, h] = fitBox(W2, H2, R, size === 'cover');
        else if (/^100% 100%$/.test(size)) { w = W2; h = H2; }
        else {
          const parts = size.split(/\s+/);
          const len = (t, full) => (t === 'auto' || t == null ? NaN : /%$/.test(t) ? parseFloat(t) / 100 * full : px(t) * k);
          w = len(parts[0], W2); h = len(parts[1], H2);
          if (isNaN(w) && isNaN(h)) { w = nw; h = nh; } else if (isNaN(w)) w = h * R; else if (isNaN(h)) h = w / R;
        }
        const ps = pos.split(/\s+/);
        const at = (t, free) => (/%$/.test(t) ? parseFloat(t) / 100 * free : (px(t) || 0) * k);
        const box = { x: node.x + at(ps[0] || '50%', W2 - w), y: node.y + at(ps[1] || '50%', H2 - h), w, h };
        const ok = await svgDocVector(src, box, node).catch(() => false);
        if (!ok || ok.raster) { node.children = []; await maskRaster(node, src, fill, size, pos, k); return; }
        recolor({ fills: [], children: node.children }, (c) => ({ r: fill.r, g: fill.g, b: fill.b, a: fill.a * (c.a == null ? 1 : c.a) }));
        if (!node.children.length) node.dead = true;
      })());
      return true;
    }

    /* mask-image 요소 — 배경색을 마스크 모양으로 칠한 PNG */
    function maskNode(el, cs, r, k, parent, name, op, z) {
      const mi = cs.maskImage && cs.maskImage !== 'none' ? cs.maskImage : cs.webkitMaskImage;
      const u = mi && mi.match(/url\(\s*["']?(.*?)["']?\s*\)/);
      const fill = color(cs.backgroundColor) || (() => { const g = /gradient/.test(cs.backgroundImage) && gradient(splitTop(cs.backgroundImage)[0], r.w, r.h); return g ? g.stops[0].color : null; })();
      const size = (cs.maskSize || cs.webkitMaskSize || 'auto').split(',')[0].trim();
      const pos = (cs.maskPosition || cs.webkitMaskPosition || '50% 50%').split(',')[0].trim();
      const src0 = u && new URL(u[1], document.baseURI).href;
      /* SVG 마스크 아이콘 → 벡터 */
      if (src0 && fill && isSvgSrc(src0)) return maskVector(el, cs, r, k, parent, name, op, z, src0, fill, size, pos);
      const node = mk('rect', name, r, { opacity: op, z });
      setRot(node, el);
      if (!u) return false;
      if (!fill) return true;
      ctx.jobs.push(maskRaster(node, src0, fill, size, pos, k));
      parent.children.push(node);
      return true;
    }
    /* 마스크 그림을 배경색으로 칠한 PNG(벡터로 못 옮길 때) */
    function maskRaster(node, src, fill, size, pos, k) {
      const p = { type: 'IMAGE', mode: 'STRETCH', img: null };
      node.fills.push(p);
      return (async () => {
        const im = await loadImg(src).catch(() => null);
        if (!im) return;
        const s = Math.min(3, 2048 / Math.max(node.w, node.h, 1));
        const W2 = Math.max(1, Math.round(node.w * s)), H2 = Math.max(1, Math.round(node.h * s));
        const cv = Object.assign(document.createElement('canvas'), { width: W2, height: H2 });
        const g = cv.getContext('2d');
        const nw = im.naturalWidth || W2, nh = im.naturalHeight || H2;
        let w, h;
        if (size === 'contain' || size === 'cover') { const f = size === 'contain' ? Math.min(W2 / nw, H2 / nh) : Math.max(W2 / nw, H2 / nh); w = nw * f; h = nh * f; }
        else if (/^100% 100%$/.test(size)) { w = W2; h = H2; }
        else {
          const parts = size.split(/\s+/);
          const len = (t, full) => (t === 'auto' || t == null ? NaN : /%$/.test(t) ? parseFloat(t) / 100 * full : px(t) * k * s);
          w = len(parts[0], W2); h = len(parts[1], H2);
          if (isNaN(w) && isNaN(h)) { w = W2; h = H2; } else if (isNaN(w)) w = h * nw / nh; else if (isNaN(h)) h = w * nh / nw;
        }
        const ps = pos.split(/\s+/);
        const at = (t, free) => (/%$/.test(t) ? parseFloat(t) / 100 * free : (px(t) || 0) * k * s);
        g.drawImage(im, at(ps[0] || '50%', W2 - w), at(ps[1] || '50%', H2 - h), w, h);
        g.globalCompositeOperation = 'source-in';
        g.fillStyle = 'rgba(' + Math.round(fill.r * 255) + ',' + Math.round(fill.g * 255) + ',' + Math.round(fill.b * 255) + ',' + fill.a + ')';
        g.fillRect(0, 0, W2, H2);
        p.img = await ctx.canvasImage(cv, W2, H2);
      })();
    }

    function visit(el, parent) {
      if (el.nodeType !== 1 || SKIP.has(el.tagName) || el.classList.contains('v2-loading')) return;
      const cs = getComputedStyle(el);
      if (cs.display === 'none') return;
      /* display:contents 껍데기(표준 블록의 .std-scope · .stage 등) — 자기 상자가 없어 크기 0 · 배경 · 잘라내기 · 투명도도 없다.
         프레임으로 만들면 0×0 + 잘라내기라 Figma 에서 안쪽이 통째로 안 보인다 → 아이들을 부모에 바로 */
      if (cs.display === 'contents') {
        const hid = cs.visibility === 'hidden' || cs.visibility === 'collapse';
        if (!hid) addPseudo(el, '::before', parent);
        for (const ch of el.childNodes) {
          if (ch.nodeType === 3) { if (!hid) textRun(ch, el, cs, scaleOf(el), parent); }
          else if (ch.nodeType === 1) visit(ch, parent);
        }
        if (!hid) addPseudo(el, '::after', parent);
        return;
      }
      const op = parseFloat(cs.opacity);
      if (!(op > 0.001)) return;
      const hidden = cs.visibility === 'hidden' || cs.visibility === 'collapse';
      const r = rel(el.getBoundingClientRect());
      const k = scaleOf(el);
      const name = nameOf(el);
      const z = zLayer(cs);
      const blend = BLEND[cs.mixBlendMode] || null;
      const tag = el.tagName;
      const big = r.w > 0.3 && r.h > 0.3 && visibleIn(r);
      if (el instanceof SVGSVGElement) {
        const sn = (el.dataset && el.dataset.name) || el.getAttribute('aria-label') || ((el.getAttribute('class') || '').trim().split(/\s+/)[0] || '').replace(/^v2-chart$/, 'Chart') || 'svg';
        if (!hidden && big) svgVector(el, cs, r, k, parent, sn, op, z, blend);
        return;
      }
      if (el instanceof SVGElement) return;
      if (tag === 'IMG') {
        /* CSS content:url() 로 바꿔 끼운 그림(라이트 테마 아이콘 등)이 화면에 보이는 그림 */
        const cu = /^url\(/.test(cs.content || '') && cs.content.match(/^url\(\s*["']?(.*?)["']?\s*\)$/);
        const src = cu ? new URL(cu[1], document.baseURI).href : el.currentSrc || el.src;
        if (hidden || !big || !src) return;
        /* SVG 그림 → 벡터(색 필터는 칠 색에 적용, url() 필터만 그림으로) */
        if (isSvgSrc(src) && !/url\(/.test(cs.filter || '')) { svgImgVector(el, cs, r, k, parent, name, op, z, blend, src); return; }
        const node = mk('rect', name === 'img' ? 'image' : name, r, { opacity: op, z, blend });
        paintBox(el, cs, r, k, node);
        setRot(node, el);
        const fit = cs.objectFit;
        const mode = fit === 'contain' || fit === 'scale-down' || fit === 'none' ? 'FIT' : fit === 'cover' ? 'FILL' : 'STRETCH';
        const p = { type: 'IMAGE', mode, img: null };
        node.fills.push(p);
        const filter = cs.filter !== 'none' ? cs.filter : '';
        ctx.jobs.push((async () => {
          let w = node.w, h = node.h;
          if (mode !== 'STRETCH' && isSvgSrc(src)) { const inf = await ctx.info(src); if (inf && inf.ratio > 0) [w, h] = fitBox(node.w, node.h, inf.ratio, mode === 'FILL'); }
          p.img = await ctx.image(src, { w, h, filter });
        })());
        node.effects = node.effects.filter((e) => e.type !== 'FOREGROUND_BLUR' || !cs.filter.includes('blur'));
        parent.children.push(node);
        return;
      }
      if (tag === 'CANVAS') {
        if (hidden || !big || !el.width || !el.height) return;
        const node = mk('rect', name, r, { opacity: op, z, blend });
        paintBox(el, cs, r, k, node);
        const p = { type: 'IMAGE', mode: 'STRETCH', img: null };
        try {
          const cv = Object.assign(document.createElement('canvas'), { width: el.width, height: el.height });
          cv.getContext('2d').drawImage(el, 0, 0);
          node.fills.push(p);
          ctx.jobs.push(ctx.canvasImage(cv).then((im) => { p.img = im; }));
        } catch (e) { /* 그릴 수 없는 캔버스 */ }
        parent.children.push(node);
        return;
      }
      if (tag === 'VIDEO') {
        if (hidden || !big || !el.poster) return;
        const node = mk('rect', name, r, { opacity: op, z });
        const p = { type: 'IMAGE', mode: 'FILL', img: null };
        node.fills.push(p);
        ctx.jobs.push(ctx.image(el.poster).then((im) => { p.img = im; }));
        parent.children.push(node);
        return;
      }
      const mi = cs.maskImage && cs.maskImage !== 'none' ? cs.maskImage : cs.webkitMaskImage && cs.webkitMaskImage !== 'none' ? cs.webkitMaskImage : '';
      if (mi && /url\(/.test(mi) && !hidden && big && !el.querySelector('*') && !el.textContent.trim()) { maskNode(el, cs, r, k, parent, name, op, z); return; }

      const node = mk('frame', name, r, { opacity: op, z, blend, named: !!(el.dataset && el.dataset.name), item: el.classList.contains('v2-item') });
      if (!hidden) {
        paintBox(el, cs, r, k, node);
        if (node.textFills) el.__fxTextFills = node.textFills;
      }
      /* overflow 는 인라인 상자에는 안 먹는다 */
      node.clip = node.clip || (cs.display !== 'inline' && (/^(hidden|clip|scroll|auto)$/.test(cs.overflowX) || /^(hidden|clip|scroll|auto)$/.test(cs.overflowY)));
      const leaf = !el.firstElementChild && !el.textContent.trim();
      if (leaf) setRot(node, el);
      if (!hidden) addPseudo(el, '::before', node);
      for (const ch of el.childNodes) {
        if (ch.nodeType === 3) { if (!hidden) textRun(ch, el, cs, k, node); }
        else if (ch.nodeType === 1) visit(ch, node);
      }
      if (!hidden) addPseudo(el, '::after', node);
      if (!hidden && (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT')) formText(el, cs, k, r, node);
      if (!hidden && cs.outlineStyle !== 'none' && px(cs.outlineWidth) > 0) {
        const oc = color(cs.outlineColor);
        if (oc) {
          const off = (px(cs.outlineOffset) || 0) * k, ow = px(cs.outlineWidth) * k;
          const ob = { x: r.x - off, y: r.y - off, w: r.w + off * 2, h: r.h + off * 2 };
          if (ob.w > 0 && ob.h > 0) {
            const on = mk('rect', 'outline', ob, { z, seq: 0 });
            on.strokes = { color: oc, weights: [ow, ow, ow, ow], align: 'OUTSIDE', dash: cs.outlineStyle === 'dashed' ? [ow * 3, ow * 2] : cs.outlineStyle === 'dotted' ? [ow, ow] : null };
            if (node.radius) on.radius = node.radius.map((v) => (v > 0 ? v + off : 0));
            node.__outline = on;
          }
        }
      }
      delete el.__fxTextFills;
      finish(node, parent, r);
    }
    function formText(el, cs, k, r, node) {
      const type = (el.type || '').toLowerCase();
      if (/^(checkbox|radio|range|color|file|hidden|image)$/.test(type)) return;
      let s = el.tagName === 'SELECT' ? (el.selectedOptions[0] && el.selectedOptions[0].text) || '' : el.value;
      let tcs = cs;
      if (!s && el.placeholder) { s = el.placeholder; tcs = getComputedStyle(el, '::placeholder'); }
      if (!s) return;
      if (type === 'password') s = '•'.repeat(s.length);
      const pl = (px(cs.paddingLeft) || 0) * k, pr = (px(cs.paddingRight) || 0) * k, bl = (px(cs.borderLeftWidth) || 0) * k;
      const fsz = px(tcs.fontSize || cs.fontSize) * k;
      const lh = fsz * 1.3;
      const line = { x: r.x + bl + pl, y: r.y + r.h / 2 - lh / 2, w: Math.max(4, r.w - pl - pr - bl * 2), h: lh };
      const fcs = { fontFamily: cs.fontFamily, fontWeight: cs.fontWeight, fontStyle: cs.fontStyle, fontSize: cs.fontSize, lineHeight: (lh / k) + 'px', letterSpacing: cs.letterSpacing, textAlign: cs.textAlign, textShadow: 'none', textTransform: cs.textTransform, textDecorationLine: 'none', color: tcs.color || cs.color };
      addText(node, s, line, line, fcs, k, null, { auto: 'NONE', truncate: true });
    }
    function finish(node, parent, r) {
      if (node.__outline) { const o = node.__outline; delete node.__outline; o.seq = seq++; parent.children.push(o); }
      node.children = node.children.filter((c) => !c.dead);
      const painted = node.fills.length || node.strokes || node.effects.length;
      const tiny = r.w < 0.3 || r.h < 0.3;
      if (tiny && !node.children.length) return;
      const group = node.item || (node.named && node.children.length > 1);
      if ((!painted || tiny) && !node.clip && node.opacity >= 0.999 && !node.blend && !group) {
        if (node.z !== 0) node.children.forEach((c) => { if (c.z === 0 || c.z === 1) c.z = node.z; });
        parent.children.push(...node.children);
        return;
      }
      if (!node.children.length && !painted) return;
      if (!node.children.length && !node.mat && !visibleIn(node)) return;
      parent.children.push(node);
    }

    const root = mk('frame', page.name || '화면', { x: 0, y: 0, w: W, h: H }, { root: true, clip: true });
    const bcs = getComputedStyle(box);
    paintBox(box, bcs, root, 1, root);
    root.effects = []; root.radius = null; root.strokes = null;
    measurePseudos();
    for (const ch of box.children) visit(ch, root);
    return root;
  }

  /* ═════════ 나무 → Figma 노드 ═════════ */
  const SYM = []; for (let c = 0x22; c <= 0x7e; c++) SYM.push(String.fromCharCode(c));
  function position(i, n) {
    const B = SYM.length;
    let width = 1; while (Math.pow(B, width) <= n) width++;
    let v = i + 1, s = '';
    for (let d = 0; d < width; d++) { s = SYM[v % B] + s; v = Math.floor(v / B); }
    return s;
  }
  const I = () => ({ m00: 1, m01: 0, m02: 0, m10: 0, m11: 1, m12: 0 });
  const C4 = (c, a) => ({ r: c.r, g: c.g, b: c.b, a: a == null ? 1 : a });
  function paintOut(p) {
    if (p.type === 'SOLID') return { type: 'SOLID', color: C4(p.color, 1), opacity: p.color.a, visible: true, blendMode: 'NORMAL' };
    if (p.type === 'IMAGE') {
      if (!p.img) return null;
      const hash = hexBytes(p.img.hash);
      return {
        type: 'IMAGE', opacity: 1, visible: true, blendMode: 'NORMAL', transform: I(),
        image: { hash, name: 'image' }, imageThumbnail: { hash, name: 'image' }, animationFrame: 0,
        imageScaleMode: p.mode || 'FILL', imageShouldColorManage: false, rotation: 0, scale: p.scale || 0.5,
        originalImageWidth: p.img.w, originalImageHeight: p.img.h, thumbHash: new Uint8Array(0), altText: '',
      };
    }
    return {
      type: p.type, opacity: p.opacity == null ? 1 : p.opacity, visible: true, blendMode: 'NORMAL', stops: p.stops, transform: p.transform,
      stopsVar: p.stops.map((s) => ({ color: s.color, colorVar: { value: { colorValue: s.color }, dataType: 'COLOR', resolvedDataType: 'COLOR' }, position: s.position })),
    };
  }
  const effectOut = (e) => (e.type === 'FOREGROUND_BLUR' || e.type === 'BACKGROUND_BLUR'
    ? { type: e.type, radius: e.radius, visible: true }
    : { type: e.type, offset: e.offset, radius: e.radius, visible: true, blendMode: 'NORMAL', spread: e.spread || 0, showShadowBehindNode: false, color: e.color });
  const LINE = () => ({ lineType: 'PLAIN', styleId: 0, indentationLevel: 0, sourceDirectionality: 'AUTO', listStartOffset: 0, isFirstLineOfList: false });

  function build(roots, opt) {
    const NC = [];
    const g = (s, l) => ({ sessionID: s, localID: l });
    const base = { visible: true, opacity: 1, transform: I(), strokeWeight: 0, strokeAlign: 'CENTER', strokeJoin: 'BEVEL' };
    NC.push(Object.assign({ guid: g(0, 0), phase: 'CREATED', type: 'DOCUMENT', name: 'Document' }, base, { documentColorProfile: 'SRGB' }));
    NC.push(Object.assign({ guid: g(0, 1), phase: 'CREATED', parentIndex: { guid: g(0, 0), position: '!' }, type: 'CANVAS', name: opt.pageName || 'WEMB Studio' }, base,
      { backgroundOpacity: 1, backgroundColor: opt.canvasBg, backgroundEnabled: true, isPageDivider: false }));
    NC.push(Object.assign({ guid: g(0, 2), phase: 'CREATED', parentIndex: { guid: g(0, 0), position: '~' }, type: 'CANVAS', name: 'Internal Only Canvas' }, base, { visible: false, internalOnly: true }));
    let lid = 2;
    const stats = { frame: 0, rect: 0, text: 0, image: 0, vector: 0, group: 0 };
    const blobs = [];
    function emit(n, pg, pos, po) {
      const guid = g(1, lid++);
      const kids = n.children.filter((c) => !c.dead).sort((a, b) => a.z - b.z || a.seq - b.seq);
      if (n.kind === 'group' && !kids.length) return;
      const type = n.kind === 'text' ? 'TEXT' : n.kind === 'vector' ? 'VECTOR' : n.kind === 'group' ? 'FRAME' : (n.kind === 'frame' && (kids.length || n.root)) ? 'FRAME' : 'ROUNDED_RECTANGLE';
      const nc = { guid, phase: 'CREATED', parentIndex: { guid: pg, position: pos }, type, name: String(n.name || type).slice(0, 120), visible: true, opacity: Math.max(0, Math.min(1, n.opacity)) };
      let tf = { m00: 1, m01: 0, m02: n.x - po.x, m10: 0, m11: 1, m12: n.y - po.y };
      if (n.mat) {
        /* CSS matrix(a,b,c,d) 와 같은 방향 — 가운데가 (cx,cy) 에 오도록 */
        const { a, b, c, d } = n.mat;
        const lx = n.cx - po.x, ly = n.cy - po.y;
        tf = { m00: a, m01: c, m02: lx - (a * n.w / 2 + c * n.h / 2), m10: b, m11: d, m12: ly - (b * n.w / 2 + d * n.h / 2) };
      }
      nc.size = { x: Math.max(0.01, n.w), y: Math.max(0.01, n.h) };
      nc.transform = tf;
      nc.blendMode = n.blend || (type === 'FRAME' ? 'PASS_THROUGH' : 'NORMAL');
      nc.strokeJoin = 'MITER';
      const fills = n.fills.map(paintOut).filter(Boolean);
      if (fills.some((f) => f.type === 'IMAGE')) stats.image++;
      nc.fillPaints = fills;
      if (n.kind === 'text') {
        const t = n.text;
        stats.text++;
        Object.assign(nc, {
          fontSize: t.size, fontName: t.font, textAlignHorizontal: t.align, textAlignVertical: 'TOP',
          lineHeight: { value: t.lh, units: 'PIXELS' }, letterSpacing: { value: t.ls, units: 'PIXELS' },
          textData: { characters: t.chars, lines: t.chars.split('\n').map(LINE) },
          textAutoResize: t.auto, autoRename: false, fontVariantCommonLigatures: true, fontVariantContextualLigatures: true,
          fontVersion: '', textUserLayoutVersion: 5, textExplicitLayoutVersion: 1, textBidiVersion: 1, textDecorationSkipInk: true,
          strokeWeight: 1, strokeAlign: 'OUTSIDE',
        });
        if (t.deco) nc.textDecoration = t.deco;
        if (t.truncate) nc.textTruncation = 'ENDING';
        if (t.tnum) nc.fontVariantNumericSpacing = 'TABULAR';
        if (t.zero) nc.fontVariantSlashedZero = true;
        if (t.lnum) nc.fontVariantNumericFigure = 'LINING';
      } else if (type === 'VECTOR') {
        /* 벡터 네트워크 — 꼭짓점은 레이어 왼쪽 위 기준 */
        stats.vector++;
        const st = n.vstroke;
        blobs.push({ bytes: WEMB2.figVec.encode(n.geo, fills.length > 0, n.evenodd, n.x, n.y) });
        Object.assign(nc, {
          strokeWeight: st ? st.weight : 0, strokeAlign: 'CENTER',
          strokeCap: st ? st.cap : 'NONE', strokeJoin: st ? st.join : 'MITER', miterLimit: st ? st.miter : 4,
          strokePaints: st ? st.paints.map(paintOut).filter(Boolean) : [],
          vectorData: { vectorNetworkBlob: blobs.length - 1, normalizedSize: { x: nc.size.x, y: nc.size.y }, styleOverrideTable: [] },
        });
        if (st && st.dash && st.dash.length) nc.dashPattern = st.dash;
      } else if (n.kind === 'group') {
        /* 묶음(GROUP) = 크기가 아이들에 맞춰지는 칠 없는 프레임 */
        stats.group++;
        Object.assign(nc, { resizeToFit: true, frameMaskDisabled: true, fillPaints: [], strokeWeight: 0, strokeAlign: 'INSIDE' });
      } else {
        stats[type === 'FRAME' ? 'frame' : 'rect']++;
        nc.strokeWeight = 0; nc.strokeAlign = 'INSIDE';
        if (n.strokes) {
          const ws = n.strokes.weights, mx = Math.max(...ws);
          nc.strokePaints = n.strokes.paints ? n.strokes.paints.map(paintOut).filter(Boolean) : [{ type: 'SOLID', color: C4(n.strokes.color, 1), opacity: n.strokes.color.a, visible: true, blendMode: 'NORMAL' }];
          nc.strokeWeight = mx;
          if (n.strokes.align) nc.strokeAlign = n.strokes.align;
          if (ws.some((w) => Math.abs(w - mx) > 0.01)) {
            Object.assign(nc, { borderStrokeWeightsIndependent: true, borderTopWeight: ws[0], borderRightWeight: ws[1], borderBottomWeight: ws[2], borderLeftWeight: ws[3] });
          }
          if (n.strokes.dash) nc.dashPattern = n.strokes.dash;
        }
        if (n.radius) {
          const [tl, tr, br, bl] = n.radius;
          nc.cornerRadius = tl;
          Object.assign(nc, { rectangleTopLeftCornerRadius: tl, rectangleTopRightCornerRadius: tr, rectangleBottomRightCornerRadius: br, rectangleBottomLeftCornerRadius: bl });
          if (!(tl === tr && tr === br && br === bl)) nc.rectangleCornerRadiiIndependent = true;
        }
        if (type === 'FRAME') nc.frameMaskDisabled = !n.clip;
      }
      if (n.effects && n.effects.length) nc.effects = n.effects.map(effectOut);
      if (n.mask) { nc.mask = true; nc.maskType = n.mask; }
      NC.push(nc);
      const origin = { x: n.x, y: n.y };
      kids.forEach((c, i) => emit(c, guid, position(i, kids.length), origin));
    }
    const gap = 200;
    let x = 0;
    roots.forEach((r, i) => { emit(r, g(0, 1), position(i, roots.length), { x: -x, y: 0 }); x += r.w + gap; });
    return { message: { type: 'NODE_CHANGES', sessionID: 0, ackID: 0, nodeChanges: NC, blobs }, stats, width: x - gap };
  }

  /* 미리보기 그림(파일 목록 썸네일) — 첫 화면을 간단히 그려서 */
  async function thumbnail(root, files) {
    const TW = 400, TH = Math.max(1, Math.round(400 * root.h / root.w)), s = TW / root.w;
    const cv = Object.assign(document.createElement('canvas'), { width: TW, height: TH });
    const g = cv.getContext('2d');
    const bms = new Map();
    const bitmap = async (hash) => { if (!bms.has(hash)) bms.set(hash, createImageBitmap(new Blob([files.get(hash)])).catch(() => null)); return bms.get(hash); };
    const css = (c) => 'rgba(' + Math.round(c.r * 255) + ',' + Math.round(c.g * 255) + ',' + Math.round(c.b * 255) + ',' + (c.a == null ? 1 : c.a) + ')';
    const paintCss = (p) => (p.type === 'SOLID' ? css(p.color) : p.stops ? css(p.stops[0].color) : null);
    async function draw(n, ox, oy) {
      if (n.dead || n.mask) return;
      ox = ox || 0; oy = oy || 0;
      g.save();
      g.globalAlpha *= n.opacity;
      if (n.kind === 'vector') {
        const P = WEMB2.figVec.toPath2D(n.geo, -ox, -oy, s);
        const f = n.fills.map(paintCss).find(Boolean);
        if (f) { g.fillStyle = f; g.fill(P, n.evenodd ? 'evenodd' : 'nonzero'); }
        const st = n.vstroke && n.vstroke.paints.map(paintCss).find(Boolean);
        if (st) { g.strokeStyle = st; g.lineWidth = Math.max(0.5, n.vstroke.weight * s); g.stroke(P); }
        g.restore();
        return;
      }
      const x = (n.x + ox) * s, y = (n.y + oy) * s, w = n.w * s, h = n.h * s;
      for (const p of n.fills) {
        if (n.kind === 'text') { g.fillStyle = p.type === 'SOLID' ? css(p.color) : '#888'; g.font = Math.max(1, n.text.size * s) + 'px sans-serif'; g.textBaseline = 'top'; g.fillText(n.text.chars.split('\n')[0], x, y); break; }
        if (p.type === 'SOLID') { g.fillStyle = css(p.color); g.fillRect(x, y, w, h); }
        else if (p.type === 'IMAGE' && p.img && files.has(p.img.hash)) { const bm = await bitmap(p.img.hash); if (bm) g.drawImage(bm, x, y, w, h); }
        else if (p.stops) { g.fillStyle = css(p.stops[0].color); g.fillRect(x, y, w, h); }
      }
      if (n.clip) { g.beginPath(); g.rect(x, y, w, h); g.clip(); }
      const kids = n.children.slice().sort((a, b) => a.z - b.z || a.seq - b.seq);
      for (const c of kids) await draw(c);
      g.restore();
    }
    await draw(root);
    return { bytes: await canvasBytes(cv), w: TW, h: TH };
  }

  /* ═════════ 내보내기 ═════════ */
  const fileName = (s) => String(s || 'WEMB Studio').replace(/[\\/:*?"<>|]+/g, '_').trim() || 'WEMB Studio';
  const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
  const frame = () => new Promise((ok) => requestAnimationFrame(() => ok()));
  let busy = false;

  /* 한 화면을 판 밖에 그려 나무로 */
  async function capturePage(E, page, ctx) {
    const size = E.P.size || { w: E.W || 1920, h: E.H || 1080 };
    const W = size.w || 1920, H = size.h || 1080;
    const host = document.createElement('div');
    host.className = 'gs-offscreen';
    const box = WEMB2.render.pageBox(page, E.P.theme, '', { w: W, h: H });
    box.style.background = page.bg || (E.P.globals && E.P.globals.canvasBg) || (E.P.theme === 'light' ? '#f3f5f9' : '#0b0d14');
    host.appendChild(box);
    document.body.appendChild(host);
    try {
      await WEMB2.stock.ready(page.items.flatMap(WEMB2.render.assets));
      WEMB2.render.sync(box, page, E.P.theme, { offscreen: true });
      if (document.fonts && document.fonts.ready) await document.fonts.ready;
      await frame(); await frame(); await sleep(350);
      /* 움직이는 효과는 끝 모습(무한 반복은 처음 모습)으로 멈춘다 */
      box.getAnimations({ subtree: true }).forEach((a) => { try { a.finish(); } catch (e) { try { a.cancel(); } catch (x) { /* 무시 */ } } });
      await frame();
      return capture(box, page, ctx, W, H);
    } finally { host.remove(); }
  }

  async function make(E, opts) {
    opts = opts || {};
    const S = await schema();
    const pages = opts.all ? E.P.pages : [E.page];
    const ctx = Ctx();
    const roots = [];
    for (let i = 0; i < pages.length; i++) {
      if (opts.progress) opts.progress(i, pages.length);
      roots.push(await capturePage(E, pages[i], ctx));
    }
    /* 그림 작업은 서로를 다시 부를 수 있어 빌 때까지 기다린다 */
    for (let n = 0; n < ctx.jobs.length;) { const batch = ctx.jobs.slice(n); n = ctx.jobs.length; await Promise.all(batch.map((p) => p.catch(() => null))); }
    const bgc = E.P.theme === 'light' ? { r: 0.898, g: 0.898, b: 0.898, a: 1 } : { r: 0.118, g: 0.118, b: 0.118, a: 1 };
    const { message, stats, width } = build(roots, { pageName: E.P.name || 'WEMB Studio', canvasBg: C4(bgc, 1) });
    const data = encode(S.map, 'Message', message);
    const canvasFig = concat([te.encode('fig-kiwi'), u32(S.version), u32(S.deflated.length), S.deflated, ...(await (async () => { const d = await deflate(data); return [u32(d.length), d]; })())]);
    const th = await thumbnail(roots[0], ctx.files);
    const meta = {
      client_meta: { background_color: C4(bgc, 1), thumbnail_size: { width: th.w, height: th.h }, render_coordinates: { x: 0, y: 0, width: Math.round(width), height: Math.round(Math.max(...roots.map((r) => r.h))) } },
      file_name: fileName(E.P.name), developer_related_links: [], exported_at: new Date().toISOString(),
    };
    const files = [{ name: 'canvas.fig', data: canvasFig }, { name: 'thumbnail.png', data: th.bytes }, { name: 'meta.json', data: te.encode(JSON.stringify(meta)) }, { name: 'images/' }];
    ctx.files.forEach((bytes, hash) => files.push({ name: 'images/' + hash, data: bytes }));
    const blob = zip(files);
    return { blob, stats: Object.assign(stats, { pages: roots.length, images: ctx.files.size, nodes: message.nodeChanges.length, bytes: blob.size }), name: fileName(E.P.name) + (opts.all || E.P.pages.length < 2 ? '' : ' - ' + fileName(E.page.name)) + '.fig' };
  }

  async function exportFig(E, opts) {
    if (busy) return WEMB2.toast('Figma 파일을 만들고 있어요 — 잠시만요');
    busy = true;
    const t0 = performance.now();
    WEMB2.toast('Figma 파일 만드는 중… 화면이 많으면 몇 초 걸려요');
    try {
      const r = await make(E, Object.assign({}, opts, { progress: (i, n) => n > 1 && WEMB2.toast('Figma 파일 만드는 중… ' + (i + 1) + ' / ' + n + ' 화면') }));
      const a = document.createElement('a');
      a.href = URL.createObjectURL(r.blob);
      a.download = r.name;
      document.body.appendChild(a); a.click();
      setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
      WEMB2.toast('“' + r.name + '” 파일을 내려받았어요 — Figma 에 끌어다 놓으면 새 파일로 열려요 (레이어 ' + r.stats.nodes + '개 · ' + ((performance.now() - t0) / 1000).toFixed(1) + '초)');
      return r.stats;
    } catch (err) {
      console.error('[figma]', err);
      WEMB2.toast('Figma 파일을 만들지 못했어요 — ' + (err && err.message ? err.message.slice(0, 80) : '알 수 없는 오류'), 'err');
      return null;
    } finally { busy = false; }
  }

  return { exportFig, make, _capture: capture, _build: build, _gradient: gradient, _position: position };
})();
