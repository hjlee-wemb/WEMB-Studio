/* ═══════════════════════════════════════════════════════════════
   Figma 벡터 — SVG 도형 → Figma 벡터 네트워크(꼭짓점 · 선분 · 영역). DOM 없이 순수 계산.
   경로 = [{ start:[x,y], segs:[{ p:[x,y], c1?:[x,y], c2?:[x,y] }], closed }] — c1 · c2 가 있으면 3차 곡선, 없으면 직선.
   행렬 = { a, b, c, d, e, f } (x' = a·x + c·y + e, y' = b·x + d·y + f — SVG/DOMMatrix 와 같음).
   네트워크 덩어리(Figma .fig 'vectorNetworkBlob'): u32 꼭짓점 수 · 선분 수 · 영역 수,
     꼭짓점 = u32 스타일 · f32 x · f32 y, 선분 = u32 스타일 · u32 시작 · f32 접선x · f32 접선y · u32 끝 · f32 접선x · f32 접선y,
     영역 = u32 (스타일<<1 | 0 짝수-홀수 · 1 0 아닌 수) · u32 고리 수 · 고리마다 u32 선분 수 + 선분 번호들.
   열린 고리도 영역에 넣으면 Figma 가 닫힌 것처럼 채우고 닫는 변은 선을 안 그린다(SVG 와 같음 — 실제 Figma 로 확인).
   ═══════════════════════════════════════════════════════════════ */
(function (root) {
  const KAPPA = 0.5522847498307936;
  const I = { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 };
  const mul = (A, B) => ({ a: A.a * B.a + A.c * B.b, b: A.b * B.a + A.d * B.b, c: A.a * B.c + A.c * B.d, d: A.b * B.c + A.d * B.d, e: A.a * B.e + A.c * B.f + A.e, f: A.b * B.e + A.d * B.f + A.f });
  function inv(M) {
    const det = M.a * M.d - M.b * M.c;
    if (!det) return null;
    return { a: M.d / det, b: -M.b / det, c: -M.c / det, d: M.a / det, e: (M.c * M.f - M.d * M.e) / det, f: (M.b * M.e - M.a * M.f) / det };
  }
  const ap = (M, p) => [M.a * p[0] + M.c * p[1] + M.e, M.b * p[0] + M.d * p[1] + M.f];
  const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

  /* ── 경로 글자(d) 읽기 ── */
  function arc(x1, y1, rx, ry, phiDeg, fa, fs, x2, y2) {
    if (x1 === x2 && y1 === y2) return [];
    rx = Math.abs(rx); ry = Math.abs(ry);
    if (!rx || !ry) return [{ p: [x2, y2] }];
    const phi = phiDeg * Math.PI / 180, cs = Math.cos(phi), sn = Math.sin(phi);
    const dx = (x1 - x2) / 2, dy = (y1 - y2) / 2;
    const xp = cs * dx + sn * dy, yp = -sn * dx + cs * dy;
    const lam = (xp * xp) / (rx * rx) + (yp * yp) / (ry * ry);
    if (lam > 1) { const s = Math.sqrt(lam); rx *= s; ry *= s; }
    const rx2 = rx * rx, ry2 = ry * ry;
    let num = rx2 * ry2 - rx2 * yp * yp - ry2 * xp * xp; if (num < 0) num = 0;
    const den = rx2 * yp * yp + ry2 * xp * xp;
    let co = den ? Math.sqrt(num / den) : 0; if (fa === fs) co = -co;
    const cxp = co * rx * yp / ry, cyp = -co * ry * xp / rx;
    const cx = cs * cxp - sn * cyp + (x1 + x2) / 2, cy = sn * cxp + cs * cyp + (y1 + y2) / 2;
    const ang = (ux, uy, vx, vy) => Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy);
    const t1 = ang(1, 0, (xp - cxp) / rx, (yp - cyp) / ry);
    let dt = ang((xp - cxp) / rx, (yp - cyp) / ry, (-xp - cxp) / rx, (-yp - cyp) / ry);
    if (!fs && dt > 0) dt -= 2 * Math.PI; else if (fs && dt < 0) dt += 2 * Math.PI;
    const n = Math.max(1, Math.ceil(Math.abs(dt) / (Math.PI / 2) - 1e-9));
    const d = dt / n, k = 4 / 3 * Math.tan(d / 4);
    const pt = (t) => [cx + rx * Math.cos(t) * cs - ry * Math.sin(t) * sn, cy + rx * Math.cos(t) * sn + ry * Math.sin(t) * cs];
    const dp = (t) => [-rx * Math.sin(t) * cs - ry * Math.cos(t) * sn, -rx * Math.sin(t) * sn + ry * Math.cos(t) * cs];
    const out = [];
    for (let j = 0, a = t1; j < n; j++, a += d) {
      const b = a + d, p0 = pt(a), p1 = j === n - 1 ? [x2, y2] : pt(b), d0 = dp(a), d1 = dp(b);
      out.push({ c1: [p0[0] + k * d0[0], p0[1] + k * d0[1]], c2: [p1[0] - k * d1[0], p1[1] - k * d1[1]], p: p1 });
    }
    return out;
  }
  function parsePath(d) {
    const s = String(d || ''), n = s.length;
    let i = 0;
    const NUM = /[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/y;
    const ws = () => { while (i < n && (s.charCodeAt(i) <= 32 || s[i] === ',')) i++; };
    const num = () => { ws(); NUM.lastIndex = i; const m = NUM.exec(s); if (!m) return NaN; i = NUM.lastIndex; return +m[0]; };
    const flag = () => { ws(); const c = s[i]; if (c === '0' || c === '1') { i++; return c === '1'; } return NaN; };
    const subs = [];
    let cur = null, x = 0, y = 0, sx = 0, sy = 0, pc = null, pq = null;
    const begin = (nx, ny) => { cur = { start: [nx, ny], segs: [], closed: false }; subs.push(cur); x = sx = nx; y = sy = ny; };
    const ensure = () => { if (!cur) begin(x, y); };
    const line = (nx, ny) => { ensure(); cur.segs.push({ p: [nx, ny] }); x = nx; y = ny; pc = pq = null; };
    const cubic = (c1, c2, p) => { ensure(); cur.segs.push({ c1, c2, p }); x = p[0]; y = p[1]; pc = c2; pq = null; };
    const quad = (q, p) => { const p0 = [x, y]; cubic(lerp(p0, q, 2 / 3), lerp(p, q, 2 / 3), p); pq = q; pc = null; };
    while (i < n) {
      ws(); if (i >= n) break;
      const c = s[i];
      if (!/[MmZzLlHhVvCcSsQqTtAa]/.test(c)) { i++; continue; }
      i++;
      const rel = c >= 'a', C = c.toUpperCase();
      if (C === 'Z') { if (cur) { cur.closed = true; cur = null; } x = sx; y = sy; pc = pq = null; continue; }
      let first = true;
      for (;;) {
        const save = i;
        const ox = rel ? x : 0, oy = rel ? y : 0;
        let ok = true;
        if (C === 'M') { const a = num(), b = num(); if (isNaN(b)) ok = false; else if (first) { begin(ox + a, oy + b); pc = pq = null; } else line(ox + a, oy + b); }
        else if (C === 'L') { const a = num(), b = num(); if (isNaN(b)) ok = false; else line(ox + a, oy + b); }
        else if (C === 'H') { const a = num(); if (isNaN(a)) ok = false; else line(ox + a, y); }
        else if (C === 'V') { const a = num(); if (isNaN(a)) ok = false; else line(x, oy + a); }
        else if (C === 'C') { const v = [num(), num(), num(), num(), num(), num()]; if (isNaN(v[5])) ok = false; else cubic([ox + v[0], oy + v[1]], [ox + v[2], oy + v[3]], [ox + v[4], oy + v[5]]); }
        else if (C === 'S') { const v = [num(), num(), num(), num()]; if (isNaN(v[3])) ok = false; else { const c1 = pc ? [2 * x - pc[0], 2 * y - pc[1]] : [x, y]; cubic(c1, [ox + v[0], oy + v[1]], [ox + v[2], oy + v[3]]); } }
        else if (C === 'Q') { const v = [num(), num(), num(), num()]; if (isNaN(v[3])) ok = false; else quad([ox + v[0], oy + v[1]], [ox + v[2], oy + v[3]]); }
        else if (C === 'T') { const v = [num(), num()]; if (isNaN(v[1])) ok = false; else { const q = pq ? [2 * x - pq[0], 2 * y - pq[1]] : [x, y]; quad(q, [ox + v[0], oy + v[1]]); } }
        else if (C === 'A') {
          const rx = num(), ry = num(), rot = num(), fa = flag(), fs = flag(), ex = num(), ey = num();
          if (isNaN(ey) || isNaN(fa) || isNaN(fs)) ok = false;
          else { ensure(); const p = [ox + ex, oy + ey]; const segs = arc(x, y, rx, ry, rot, fa, fs, p[0], p[1]); segs.forEach((sg) => cur.segs.push(sg)); x = p[0]; y = p[1]; pc = pq = null; }
        }
        if (!ok) { i = save; break; }
        first = false;
        ws();
        if (i >= n || !/[-+.\d]/.test(s[i])) break;
      }
    }
    return subs.filter((sp) => sp.segs.length);
  }

  /* ── 기본 도형 ── */
  function ellipse(cx, cy, rx, ry) {
    if (!(rx > 0 && ry > 0)) return [];
    const kx = KAPPA * rx, ky = KAPPA * ry;
    /* SVG 규칙: 3시에서 시작해 6시 쪽으로(점선 시작점이 같아야 함) */
    return [{ start: [cx + rx, cy], closed: true, segs: [
      { c1: [cx + rx, cy + ky], c2: [cx + kx, cy + ry], p: [cx, cy + ry] },
      { c1: [cx - kx, cy + ry], c2: [cx - rx, cy + ky], p: [cx - rx, cy] },
      { c1: [cx - rx, cy - ky], c2: [cx - kx, cy - ry], p: [cx, cy - ry] },
      { c1: [cx + kx, cy - ry], c2: [cx + rx, cy - ky], p: [cx + rx, cy] }] }];
  }
  function rect(x, y, w, h, rx, ry) {
    if (!(w > 0 && h > 0)) return [];
    rx = Math.min(Math.max(0, rx || 0), w / 2); ry = Math.min(Math.max(0, ry || 0), h / 2);
    if (!rx || !ry) return [{ start: [x, y], closed: true, segs: [{ p: [x + w, y] }, { p: [x + w, y + h] }, { p: [x, y + h] }, { p: [x, y] }] }];
    const kx = KAPPA * rx, ky = KAPPA * ry, r = x + w, b = y + h;
    const segs = [];
    const L = (px, py) => segs.push({ p: [px, py] });
    const C = (a, b2, c, d, e, f) => segs.push({ c1: [a, b2], c2: [c, d], p: [e, f] });
    L(r - rx, y); C(r - rx + kx, y, r, y + ry - ky, r, y + ry);
    L(r, b - ry); C(r, b - ry + ky, r - rx + kx, b, r - rx, b);
    L(x + rx, b); C(x + rx - kx, b, x, b - ry + ky, x, b - ry);
    L(x, y + ry); C(x, y + ry - ky, x + rx - kx, y, x + rx, y);
    return [{ start: [x + rx, y], closed: true, segs }];
  }
  const line = (x1, y1, x2, y2) => [{ start: [x1, y1], closed: false, segs: [{ p: [x2, y2] }] }];
  function poly(pts, closed) {
    if (pts.length < 2) return [];
    return [{ start: pts[0], closed: !!closed, segs: pts.slice(1).map((p) => ({ p })) }];
  }
  function points(s) {
    const v = String(s || '').trim().split(/[\s,]+/).map(Number).filter((x) => Number.isFinite(x));
    const out = []; for (let i = 0; i + 1 < v.length; i += 2) out.push([v[i], v[i + 1]]);
    return out;
  }

  /* ── 변환 · 경계 ── */
  function transform(subs, M) {
    return subs.map((sp) => ({ start: ap(M, sp.start), closed: sp.closed, segs: sp.segs.map((sg) => (sg.c1 ? { c1: ap(M, sg.c1), c2: ap(M, sg.c2), p: ap(M, sg.p) } : { p: ap(M, sg.p) })) }));
  }
  function cubicAt(p0, c1, c2, p1, t) {
    const u = 1 - t, a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t;
    return [a * p0[0] + b * c1[0] + c * c2[0] + d * p1[0], a * p0[1] + b * c1[1] + c * c2[1] + d * p1[1]];
  }
  function bbox(subs) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    const add = (p) => { if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0]; if (p[1] < y0) y0 = p[1]; if (p[1] > y1) y1 = p[1]; };
    subs.forEach((sp) => {
      let p0 = sp.start; add(p0);
      sp.segs.forEach((sg) => {
        add(sg.p);
        if (sg.c1) {
          for (let ax = 0; ax < 2; ax++) {
            /* B'(t)/3 = A t² + B t + C */
            const a = sg.p[ax] - 3 * sg.c2[ax] + 3 * sg.c1[ax] - p0[ax], b = 2 * (sg.c2[ax] - 2 * sg.c1[ax] + p0[ax]), c = sg.c1[ax] - p0[ax];
            const ts = [];
            if (Math.abs(a) < 1e-12) { if (Math.abs(b) > 1e-12) ts.push(-c / b); }
            else { const D = b * b - 4 * a * c; if (D >= 0) { const r = Math.sqrt(D); ts.push((-b + r) / (2 * a), (-b - r) / (2 * a)); } }
            ts.forEach((t) => { if (t > 0 && t < 1) add(cubicAt(p0, sg.c1, sg.c2, sg.p, t)); });
          }
        }
        p0 = sg.p;
      });
    });
    if (!Number.isFinite(x0)) return { x: 0, y: 0, w: 0, h: 0 };
    return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  }

  /* ── 길이 · 자르기(점선) ── */
  const GX = [-0.9602898564975363, -0.7966664774136267, -0.5255324099163290, -0.1834346424956498, 0.1834346424956498, 0.5255324099163290, 0.7966664774136267, 0.9602898564975363];
  const GW = [0.1012285362903763, 0.2223810344533745, 0.3137066458778873, 0.3626837833783620, 0.3626837833783620, 0.3137066458778873, 0.2223810344533745, 0.1012285362903763];
  function speed(p0, c1, c2, p1, t) {
    const u = 1 - t;
    const dx = 3 * (u * u * (c1[0] - p0[0]) + 2 * u * t * (c2[0] - c1[0]) + t * t * (p1[0] - c2[0]));
    const dy = 3 * (u * u * (c1[1] - p0[1]) + 2 * u * t * (c2[1] - c1[1]) + t * t * (p1[1] - c2[1]));
    return Math.hypot(dx, dy);
  }
  function lenTo(p0, sg, t) {
    if (!sg.c1) return Math.hypot(sg.p[0] - p0[0], sg.p[1] - p0[1]) * t;
    /* 구간을 넷으로 나눠 가우스-르장드르 8점 */
    let L = 0; const N = 4;
    for (let k = 0; k < N; k++) {
      const a = t * k / N, b = t * (k + 1) / N, h = (b - a) / 2, m = (a + b) / 2;
      for (let j = 0; j < 8; j++) L += GW[j] * h * speed(p0, sg.c1, sg.c2, sg.p, m + h * GX[j]);
    }
    return L;
  }
  function tAt(p0, sg, L, total) {
    if (!sg.c1) return total ? L / total : 0;
    let lo = 0, hi = 1;
    for (let k = 0; k < 30; k++) { const m = (lo + hi) / 2; if (lenTo(p0, sg, m) < L) lo = m; else hi = m; }
    return (lo + hi) / 2;
  }
  /* 선분 [t0, t1] 조각 → { start, seg } */
  function piece(p0, sg, t0, t1) {
    if (!sg.c1) return { start: lerp(p0, sg.p, t0), seg: { p: lerp(p0, sg.p, t1) } };
    const split = (a, b, c, d, t) => { const ab = lerp(a, b, t), bc = lerp(b, c, t), cd = lerp(c, d, t), abc = lerp(ab, bc, t), bcd = lerp(bc, cd, t), m = lerp(abc, bcd, t); return [[a, ab, abc, m], [m, bcd, cd, d]]; };
    let q = [p0, sg.c1, sg.c2, sg.p];
    if (t1 < 1) q = split(q[0], q[1], q[2], q[3], t1)[0];
    if (t0 > 0) q = split(q[0], q[1], q[2], q[3], t1 > 0 ? t0 / t1 : 0)[1];
    return { start: q[0], seg: { c1: q[1], c2: q[2], p: q[3] } };
  }
  function dash(subs, arr, off) {
    let pat = arr.map((v) => Math.max(0, +v || 0));
    if (pat.length % 2) pat = pat.concat(pat);
    const P = pat.reduce((a, b) => a + b, 0);
    if (!(P > 0)) return subs;
    const out = [];
    subs.forEach((sp) => {
      const segs = sp.segs.slice();
      const last = segs.length ? segs[segs.length - 1].p : sp.start;
      if (sp.closed && Math.hypot(last[0] - sp.start[0], last[1] - sp.start[1]) > 1e-6) segs.push({ p: sp.start });
      let ph = ((off % P) + P) % P, idx = 0;
      while (ph >= pat[idx]) { ph -= pat[idx]; idx = (idx + 1) % pat.length; }
      let rem = pat[idx] - ph, cur = null, p0 = sp.start, guard = 0;
      for (const sg of segs) {
        const L = lenTo(p0, sg, 1);
        let s = 0;
        while (s < L - 1e-9 && guard++ < 200000) {
          const step = Math.min(rem, L - s);
          if (idx % 2 === 0 && step > 1e-9) {
            const t0 = tAt(p0, sg, s, L), t1 = tAt(p0, sg, s + step, L);
            const pc = piece(p0, sg, t0, t1);
            if (!cur) { cur = { start: pc.start, segs: [], closed: false }; out.push(cur); }
            cur.segs.push(pc.seg);
          }
          s += step; rem -= step;
          if (rem <= 1e-9) { idx = (idx + 1) % pat.length; rem = pat[idx]; if (idx % 2 === 1) cur = null; }
        }
        p0 = sg.p;
      }
    });
    return out;
  }
  const straight = (subs) => subs.every((sp) => sp.segs.every((sg) => !sg.c1));

  /* ── Figma 네트워크 덩어리 ── */
  function encode(subs, fill, evenodd, ox, oy) {
    const V = [], S = [], loops = [];
    const near = (a, b) => Math.abs(a[0] - b[0]) < 1e-4 && Math.abs(a[1] - b[1]) < 1e-4;
    subs.forEach((sp) => {
      if (!sp.segs.length) return;
      const v0 = V.length; V.push(sp.start);
      let prev = v0;
      const loop = [];
      sp.segs.forEach((sg, j) => {
        const lastSeg = j === sp.segs.length - 1;
        let vi;
        if (lastSeg && sp.closed && near(sg.p, sp.start)) vi = v0; else { vi = V.length; V.push(sg.p); }
        const pp = V[prev];
        const t0 = sg.c1 ? [sg.c1[0] - pp[0], sg.c1[1] - pp[1]] : [0, 0];
        const t1 = sg.c2 ? [sg.c2[0] - sg.p[0], sg.c2[1] - sg.p[1]] : [0, 0];
        loop.push(S.length); S.push([prev, t0, vi, t1]);
        prev = vi;
      });
      if (sp.closed && prev !== v0) { loop.push(S.length); S.push([prev, [0, 0], v0, [0, 0]]); }
      loops.push(loop);
    });
    const R = fill && loops.length ? [{ st: evenodd ? 0 : 1, loops }] : [];
    const size = 12 + V.length * 12 + S.length * 28 + R.reduce((a, r) => a + 8 + r.loops.reduce((b, l) => b + 4 + l.length * 4, 0), 0);
    const buf = new ArrayBuffer(size), dv = new DataView(buf);
    let o = 0;
    const u = (x) => { dv.setUint32(o, x, true); o += 4; }, f = (x) => { dv.setFloat32(o, x, true); o += 4; };
    u(V.length); u(S.length); u(R.length);
    V.forEach((p) => { u(0); f(p[0] - ox); f(p[1] - oy); });
    S.forEach((s) => { u(0); u(s[0]); f(s[1][0]); f(s[1][1]); u(s[2]); f(s[3][0]); f(s[3][1]); });
    R.forEach((r) => { u(r.st); u(r.loops.length); r.loops.forEach((l) => { u(l.length); l.forEach(u); }); });
    return new Uint8Array(buf);
  }
  /* 경로 → canvas Path2D (미리보기 그림용) */
  function toPath2D(subs, ox, oy, s) {
    const P = new Path2D();
    subs.forEach((sp) => {
      P.moveTo((sp.start[0] - ox) * s, (sp.start[1] - oy) * s);
      sp.segs.forEach((sg) => { if (sg.c1) P.bezierCurveTo((sg.c1[0] - ox) * s, (sg.c1[1] - oy) * s, (sg.c2[0] - ox) * s, (sg.c2[1] - oy) * s, (sg.p[0] - ox) * s, (sg.p[1] - oy) * s); else P.lineTo((sg.p[0] - ox) * s, (sg.p[1] - oy) * s); });
      if (sp.closed) P.closePath();
    });
    return P;
  }

  const api = { I, mul, inv, ap, parsePath, arc, ellipse, rect, line, poly, points, transform, bbox, dash, straight, encode, toPath2D, lenTo };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) { root.WEMB2 = root.WEMB2 || {}; root.WEMB2.figVec = api; }
})(typeof window !== 'undefined' ? window : null);
