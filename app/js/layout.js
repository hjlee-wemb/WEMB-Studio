/* ── 화면 틀 — 백지에서 '헤더 + 3열' 같은 틀을 고르면 칸(slot)이 생기고, 부품은 칸에 쌓인다 ──
   page.layout = { header, footer, side, pad, gap, cols:[비율…], name, key, dt, hollow:[열 번호…] }  (px · 1920×1080 기준)
   칸 id: 'header' · 'strip'(위 띠, L.strip 높이) · 'footer' · 'side' · 'c0' 'c1' …(열) · 'scene'(DT 바탕 3D 장면, 판 전체)
   DT 틀(dt:1)은 판 전체에 3D 장면 칸이 깔리고, hollow 열(가운데)은 칸이 없이 비워 장면이 보인다 — 양옆 열 · 하단만 패널 칸.
   항목: it.slot = 칸 id, it.so = 칸 안 순서(작을수록 위), it.fh = 칸 안 높이 비율(기본 1)
   위치 · 크기는 틀이 정한다(apply) — 열 경계를 끌거나 와이드로 바꾸면 칸 안 부품이 따라 흐른다. 칸이 없는 항목은 자유 배치 그대로.
   템플릿 블록(stock)은 비율을 지킨다 — 칸 너비에 맞춘 높이를 먼저 잡고, 남는 높이를 부품(comp)들이 나눠 갖는다. 넘치면 블록을 같이 줄여 가운데 둔다 */
WEMB2.layout = (function () {
  const PRESETS = [
    { key: 'h3', group: '2d', short: '3열', name: '헤더 + 3열', layout: { header: 72, footer: 0, side: 0, pad: 16, gap: 16, cols: [1, 2, 1] } },
    { key: 'h2', group: '2d', short: '2열', name: '헤더 + 2열', layout: { header: 72, footer: 0, side: 0, pad: 16, gap: 16, cols: [1, 1] } },
    { key: 'h4', group: '2d', short: '4열', name: '헤더 + 4열', layout: { header: 72, footer: 0, side: 0, pad: 16, gap: 16, cols: [1, 1, 1, 1] } },
    { key: 'hs2', group: '2d', short: '메뉴 + 2열', name: '헤더 + 왼쪽 메뉴 + 2열', layout: { header: 72, footer: 0, side: 220, pad: 16, gap: 16, cols: [2, 1] } },
    { key: 'h3f', group: '2d', short: '3열 + 하단', name: '헤더 + 3열 + 하단', layout: { header: 72, footer: 260, side: 0, pad: 16, gap: 16, cols: [1, 2, 1] } },
    { key: 'c1', group: '2d', short: '가운데 넓게', name: '헤더 + 가운데 넓게', layout: { header: 72, footer: 0, side: 0, pad: 16, gap: 16, cols: [1, 3] } },
    { key: 'dt3', group: 'dt', short: '좌우 패널', name: '디지털 트윈 — 3D 장면 + 좌우 패널', layout: { dt: 1, header: 72, footer: 0, side: 0, pad: 16, gap: 16, cols: [1, 2.4, 1], hollow: [1] } },
    { key: 'dtb', group: 'dt', short: '좌우 + 하단', name: '디지털 트윈 — 3D 장면 + 좌우 패널 + 하단', layout: { dt: 1, header: 72, footer: 230, side: 0, pad: 16, gap: 16, cols: [1, 2.4, 1], hollow: [1] } },
    { key: 'dtl', group: 'dt', short: '왼쪽 패널', name: '디지털 트윈 — 3D 장면 + 왼쪽 패널', layout: { dt: 1, header: 72, footer: 0, side: 0, pad: 16, gap: 16, cols: [1, 3], hollow: [1] } },
  ];
  const GROUPS = [['2d', '2D 대시보드'], ['dt', '디지털 트윈']];
  /* 틀을 처음 깔 때 칸마다 넣어 두는 기본 부품(빈 화면에서 고를 때) — 헤더 칸은 헤더, 왼쪽 메뉴 칸은 메뉴, DT 장면 칸은 장면 자리 */
  const FILL = {
    h3: { c0: ['kpi', 'gauge'], c1: ['chart', 'table'], c2: ['events', 'status'] },
    h2: { c0: ['kpi', 'chart'], c1: ['events', 'table'] },
    h4: { c0: ['kpi', 'gauge'], c1: ['chart', 'status'], c2: ['chart', 'table'], c3: ['events'] },
    hs2: { c0: ['kpi', 'chart', 'table'], c1: ['events', 'status'] },
    h3f: { c0: ['kpi', 'gauge'], c1: ['chart'], c2: ['events', 'status'], footer: ['table'] },
    c1: { c0: ['kpi', 'status', 'gauge'], c1: ['chart', 'table'] },
    dt3: { scene: ['scene'], c0: ['kpi', 'status', 'gauge'], c2: ['events', 'chart'] },
    dtb: { scene: ['scene'], c0: ['kpi', 'status'], c2: ['events', 'gauge'], footer: ['chart'] },
    dtl: { scene: ['scene'], c0: ['kpi', 'events', 'gauge'] },
  };
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const isCol = (id) => /^c\d+$/.test(id);
  /* 칸 — [{ id, x, y, w, h, label, bg?, hollow? }] (hollow 열은 칸이 아니라 열 경계 계산용) */
  function slots(L, W, H, items) {
    if (!L) return [];
    const out = [];
    const hd = +L.header || 0, ft = +L.footer || 0, sd = +L.side || 0, pad = +L.pad || 0, gap = +L.gap || 0;
    const hol = new Set(L.hollow || []);
    if (L.dt) out.push({ id: 'scene', x: 0, y: 0, w: W, h: H, label: '3D 장면', bg: true });
    if (hd) out.push({ id: 'header', x: 0, y: 0, w: W, h: hd, label: '헤더' });
    if (sd) out.push({ id: 'side', x: 0, y: hd, w: sd, h: H - hd - (ft ? ft + pad : 0), label: '왼쪽 메뉴' });
    const x0 = sd + pad, y0 = hd + (L.top != null ? +L.top : pad);
    const cw = W - sd - pad * 2;
    const full = H - y0 - pad;
    /* DT 하단은 비운 가운데 열 아래에만(양옆 패널 열은 끝까지), 2D 하단은 열 전체 아래 */
    const dtFoot = L.dt && ft && hol.size && !L.wideFoot;   /* wideFoot — 표준 디지털 트윈처럼 하단이 판 전체 폭 */
    const st = +L.strip || 0;   /* 위 띠 — 열 위 한 줄(큰 숫자) */
    const mid = L.dt && L.stripMid && hol.size;   /* 위 띠를 비운 가운데 열 위에만(표준 디지털 트윈) */
    const chH = full - (ft && !dtFoot ? ft + gap : 0) - (st && !mid ? st + gap : 0);
    const cols = (L.cols && L.cols.length ? L.cols : [1]).map((v) => Math.max(0.05, +v || 1));
    const sum = cols.reduce((a, b) => a + b, 0);
    const free = cw - gap * (cols.length - 1);
    let x = x0, fx = null, fw = 0;
    if (st && !mid) out.push({ id: 'strip', x: x0, y: y0, w: cw, h: st, label: '위 띠' });
    const yc = y0 + (st && !mid ? st + gap : 0);
    cols.forEach((f, i) => {
      const w = (free * f) / sum;
      const h = hol.has(i) && dtFoot ? full - ft - gap : chH;
      out.push({ id: 'c' + i, x, y: yc, w, h, label: (i + 1) + '열', hollow: hol.has(i) });
      if (hol.has(i)) { if (fx == null) fx = x; fw = x + w - fx; }
      x += w + gap;
    });
    if (st && mid && fx != null) out.push({ id: 'strip', x: fx, y: hd + pad, w: fw, h: st, label: '위 띠' });
    if (ft) out.push(dtFoot ? { id: 'footer', x: fx, y: H - pad - ft, w: fw, h: ft, label: '하단' } : { id: 'footer', x: x0, y: H - pad - ft, w: cw, h: ft, label: '하단' });
    const strip = L.flow && items && flowStrip(items, out, gap);
    if (strip) shiftColumns(out, strip.h + gap);
    return out;
  }
  /* 크기 · 배율 규칙(원래 크기 · 열 배율 · 원래 크기 맞추기)은 app/js/fit.js 한 곳 */
  const F = () => WEMB2.fit;
  const colF = (L) => F().colF(L);
  const fixedFit = (it) => it.slotSizing?.fixed ?? (it.t === 'stock' && !F().reflowable(it));
  const ratio = (it) => it.slotSizing?.ratio ?? (fixedFit(it) && it.nw && it.nh ? it.nw / it.nh : 0);
  const natOf = (it) => it.o ? F().natOf(it) : it.slotSizing?.natural || F().natOf(it);
  const sideNatural = (it) => it.slotSizing?.sideNatural ?? (!!it.flex || it.t !== 'stock');
  const insetHeader = (it) => it.slotSizing?.insetHeader ?? (it.fill?.k === 'hdr' && F().reflowable(it));
  /* 교체 뒤에도 같은 자리를 나누도록 기존 블록의 배치 기준을 남긴다. 새 블록은 자신의 짜임으로 그린다. */
  function sizingOf(it) {
    return it.slotSizing || {
      fixed: fixedFit(it), ratio: ratio(it), natural: natOf(it),
      sideNatural: sideNatural(it), insetHeader: insetHeader(it),
      wideNatural: it.t === 'stock' && it.fit !== 'cover' && it.nw > 0,
    };
  }
  function flowStrip(items, S, gap) {
    const list = items.filter((it) => it.slot === 'strip' && !it.hide && !it._drag).sort((a, b) => (a.so || 0) - (b.so || 0) || a.y - b.y);
    const cols = S.filter((s) => isCol(s.id));
    if (!list.length || !cols.length) return null;
    const first = cols[0], last = cols[cols.length - 1];
    const nat = list.map(natOf);
    const avail = last.x + last.w - first.x - gap * (list.length - 1);
    const k = Math.min(1, avail / nat.reduce((p, n) => p + n[0], 0));
    return { list, x: first.x, y: first.y, w: avail / list.length, h: Math.max(...nat.map((n) => n[1])) * k, k };
  }
  function shiftColumns(S, height) {
    S.forEach((s) => { if (isCol(s.id) && !s.hollow) { s.y += height; s.h -= height; } });
  }
  /* 흐름 배치(L.flow — 풀어 깐 템플릿에 틀을 고른 화면). 판 전체를 한 번에 잰다:
     - 원래 크기 = 템플릿에서 잰 상자(it.o) · 스톡 크기 · 기본 부품 크기
     - 틀의 열(col) 하나 = 자리 하나: 블록은 열 폭을 꽉 채우고 위 → 아래로 쌓여 열 높이를 꽉 채운다(열을 다시 쪼개지 않음)
     - 글자 배율 k 는 판 전체에 하나(가장 빡빡한 열 기준, 0.45 ~ 1) — 열마다 글자 크기가 들쭉날쭉하지 않게
     - 다시 흐르는 블록(it.flex, 표준 패널)은 상자 ÷ k 를 원래 크기(nw × nh)로 주어 그 크기에 맞게 다시 흐르고,
       그렇지 않은 템플릿 블록은 줄 폭에 비율 지켜 맞춘다(찌그러짐 없음)
     - 헤더는 원래 높이 그대로 가로만 맞추고, 하단은 원래 폭 비율로 나눠 갖고, 메뉴 칸은 위에서부터 원래 높이로 */
  function flowPage(items, L, W, H) {
    const SA = slots(L, W, H);
    const S = SA.filter((s) => !s.hollow);
    const gap = +L.gap || 0, pad = +L.pad || 0;
    const listOf = (id) => items.filter((it) => it.slot === id && !it.hide && !it._drag).sort((a, b) => (a.so || 0) - (b.so || 0) || a.y - b.y);
    const put = (it, x, y, w, h, k) => {
      if (fixedFit(it)) {
        /* 다시 흐르지 않는 템플릿 블록 — 비율 지켜 상자 안에, 가운데 */
        const nt = natOf(it), q = Math.min(w / nt[0], h / nt[1]);
        x += (w - nt[0] * q) / 2; y += (h - nt[1] * q) / 2; w = nt[0] * q; h = nt[1] * q;
      }
      Object.assign(it, { x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h) });
      F().setNat(it, k);
    };
    /* 위 띠(KPI 줄, slot 'strip') — 열 전체 폭 맨 위 한 줄, 카드는 폭을 똑같이 나눠 갖는다. 열은 그 아래에서 시작 */
    const strip = flowStrip(items, SA, gap);
    if (strip) {
      strip.list.forEach((it, i) => { put(it, strip.x + i * (strip.w + gap), strip.y, strip.w, strip.h, strip.k); });
      shiftColumns(S, strip.h + gap);
    }
    /* 작은 막대(메뉴 버튼 · 도구 모음, 원래 높이 110 미만)는 늘리지 않고 원래 크기 — 원래 오른쪽에 있던 것은 오른쪽에 붙인다 */
    const SMALL = 110;
    const isSmall = (it) => !it.slotSizing?.fill && natOf(it)[1] < SMALL;
    /* 열 — 한 열 = 한 줄. 블록은 열 폭 그대로, 높이는 원래 높이 비율로 나눠 열 높이를 꽉 채운다 */
    /* 열 맨 위 KPI 줄(krow — 비운 열이 있는 DT 틀의 KPI 카드): 한 줄에 카드 폭 180 이상으로 몇 장씩, 높이 = 원래 높이 × k */
    const KROW_MIN = 180;
    const krowOf = (s) => {
      const kr = listOf(s.id).filter((it) => it.krow);
      if (!kr.length) return null;
      const per = Math.max(1, Math.min(kr.length, Math.floor((s.w + gap) / (KROW_MIN + gap)))), rows = Math.ceil(kr.length / per);
      const nh = Math.max(...kr.map((it) => natOf(it)[1]));
      return { kr, per, rows, nh };
    };
    /* 열 배율 — 틀을 앉힌 때의 열 비율(L.c0)을 기준으로, 사람이 열 경계를 끌거나 열 비율을 바꿔 넓힌(줄인) 만큼
       그 열 안 내용도 같은 배율로 커지고(작아지고) 다른 열은 그대로다(사용자 지시 — 열 상자를 넓히고 줄이면 안 내용도 같이).
       판 글자 배율 kG 는 기준 폭으로 잰다. 넓힐 때는 다시 흐르는 블록이 원래 높이의 절반 아래로 눌리지 않을 만큼까지만 */
    const cf = colF(L), fOf = (s) => cf(s.id);
    const plans = S.filter((s) => isCol(s.id)).map((s) => {
      s.f = fOf(s);
      const kro = krowOf(s);
      const list = listOf(s.id).filter((it) => !it.krow);
      if (kro) { s.kro = kro; s.krNat = kro.rows * kro.nh + gap * kro.rows; }
      if (!list.length && !kro) return null;
      if (!list.length) return { s, list, nat: [], fixed: 0, flexH: 0, room: s.h, score: Math.min(1, s.h / Math.max(1, s.krNat)) };
      const nat = list.map(natOf);
      const fixed = list.reduce((p, it, i) => p + (isSmall(it) ? nat[i][1] : 0), 0);
      const flexH = list.reduce((p, it, i) => p + (isSmall(it) ? 0 : nat[i][1]), 0);
      const room = s.h - gap * (list.length - 1) - (s.kro ? gap * s.kro.rows : 0);
      const ws = list.filter((it) => !isSmall(it)).map((it) => natOf(it)[0]).sort((p, q) => p - q);
      const typW = ws.length ? ws[Math.floor(ws.length / 2)] : s.w;
      const kv = room / Math.max(1, fixed + flexH + (s.kro ? s.kro.rows * s.kro.nh : 0)), kw = s.w / s.f / (typW * 0.85);
      const kCap = room / Math.max(1, fixed + flexH * 0.5 + (s.kro ? s.kro.rows * s.kro.nh : 0));
      return { s, list, nat, fixed, flexH, room, kCap, score: Math.min(kv, kw, 1) };
    }).filter(Boolean);
    const kG = Math.max(0.45, Math.min(1, ...plans.map((p) => p.score)));
    plans.forEach(({ s, list, nat, fixed, flexH, room, kCap }) => {
      const k = Math.max(0.3, Math.min(3, s.f > 1 ? Math.min(kG * s.f, Math.max(kG, kCap || kG)) : kG * s.f));
      let y = s.y;
      if (s.kro) {
        const { kr, per, rows, nh } = s.kro, cw = (s.w - gap * (per - 1)) / per, rh = nh * k;
        kr.forEach((it, i) => { put(it, s.x + (i % per) * (cw + gap), s.y + Math.floor(i / per) * (rh + gap), cw, rh, k); it.so = -10000 + i; });
        y += rows * (rh + gap);
        room -= rows * rh;
      }
      const left = Math.max(0, room - fixed * k);
      /* 높이 나누기 — 다시 흐르지 않는 블록은 열 폭에서 비율로 정해지는 높이까지만, 남는 높이는 다시 흐르는 블록이 나눠 갖는다 */
      /* 사람이 손잡이로 높이를 나눈 블록(it.fh — 끈 때의 높이 px)은 그 비율로, 나머지는 원래 높이 비율로 */
      const wt = list.map((it, i) => (isSmall(it) ? 0 : it.fh > 0 ? it.fh : nat[i][1] * k)), wsum = wt.reduce((p, q) => p + q, 0) || 1;
      const hs = list.map((it, i) => (isSmall(it) ? nat[i][1] * k : (left * wt[i]) / wsum));
      let spare = 0, rfH = 0;
      list.forEach((it, i) => {
        if (isSmall(it)) return;
        if (fixedFit(it)) { const cap = (s.w * nat[i][1]) / nat[i][0]; if (hs[i] > cap) { spare += hs[i] - cap; hs[i] = cap; } }
        else rfH += hs[i];
      });
      if (spare && rfH) list.forEach((it, i) => { if (!isSmall(it) && !fixedFit(it)) hs[i] += (spare * hs[i]) / rfH; });
      list.forEach((it, i) => {
        let x = s.x, w = s.w;
        if (isSmall(it)) {
          w = Math.min(s.w, nat[i][0] * k);
          const o = it.o;
          if (o && o[0] + o[2] / 2 > 960) x += s.w - w;
        }
        put(it, x, y, w, hs[i], k);
        it.so = i;
        y += hs[i] + gap;
      });
    });
    S.forEach((s) => {
      const list = listOf(s.id);
      if (!list.length || isCol(s.id)) return;
      if (s.bg) { list.forEach((it, i) => { Object.assign(it, { x: s.x, y: s.y, w: s.w, h: s.h }); it.so = i; }); return; }
      if (list.length === 1 && list[0].slotSizing?.fill) {
        put(list[0], s.x, s.y, s.w, s.h, 1);
        list[0].so = 0;
        return;
      }
      if (s.id === 'header') {
        list.forEach((it, i) => {
          const nt = natOf(it), full = nt[0] >= W - 40;
          const w = full ? s.w : s.w - pad * 2, h = Math.min(s.h, nt[1]);
          put(it, full ? s.x : s.x + pad, s.y + s.h - h, w, h, 1);
          it.so = i;
        });
        return;
      }
      if (s.id === 'footer') {
        const nat = list.map(natOf), wt = list.map((it, i) => (it.fh > 0 ? it.fh : nat[i][0])), tot = wt.reduce((p, q) => p + q, 0) || 1, avail = s.w - gap * (list.length - 1);
        let x = s.x;
        list.forEach((it, i) => { const w = (avail * wt[i]) / tot; put(it, x, s.y, w, s.h, kG); it.so = i; x += w + gap; });
        return;
      }
      /* 왼쪽 메뉴 칸 — 위에서부터 원래 높이 */
      let y = s.y;
      list.forEach((it, i) => { const nt = natOf(it); const h = sideNatural(it) ? nt[1] : s.w * nt[1] / nt[0]; put(it, s.x, y, s.w, h, 1); it.so = i; y += h + gap; });
    });
  }
  /* 칸 안 항목 위치 — 헤더 · 하단은 칸을 가로로 나눠 갖고, 열 · 왼쪽 메뉴는 위에서부터 쌓는다. 장면 칸은 판 전체 */
  function apply(items, L, W, H) {
    if (!L) return;
    if (L.flow) { flowPage(items, L, W, H); return; }
    const S = slots(L, W, H).filter((s) => !s.hollow);
    const gap = +L.gap || 0, pad = +L.pad || 0;
    const cf = colF(L);
    S.forEach((s) => {
      const list = items.filter((it) => it.slot === s.id && !it.hide && !it._drag).sort((a, b) => (a.so || 0) - (b.so || 0) || a.y - b.y);
      if (!list.length) return;
      if (s.bg) { list.forEach((it, i) => { Object.assign(it, { x: s.x, y: s.y, w: s.w, h: s.h }); it.so = i; }); return; }
      const horiz = s.id === 'header' || s.id === 'footer' || s.id === 'strip';
      const g = horiz && s.id === 'header' ? 0 : gap;
      const main = horiz ? s.w : s.h, cross = horiz ? s.h : s.w;
      const avail = main - g * (list.length - 1);
      /* 비율 지키는 블록의 바라는 길이(가로 칸은 너비, 세로 칸은 높이) */
      const pref = list.map((it) => { const r = ratio(it); return r ? (horiz ? cross * r : cross / r) : 0; });
      const flex = list.filter((it, i) => !pref[i]);
      const fixedSum = pref.reduce((a, b) => a + b, 0);
      const minFlex = flex.length ? Math.min(160, avail / (list.length + 1)) : 0;
      const q = fixedSum ? Math.min(1, Math.max(0.1, (avail - minFlex * flex.length) / fixedSum)) : 1;
      const rest = Math.max(0, avail - fixedSum * q);
      const tot = flex.reduce((a, it) => a + Math.max(0.1, +it.fh || 1), 0);
      let p = horiz ? s.x : s.y;
      list.forEach((it, i) => {
        let len, side = cross, off = 0;
        if (pref[i]) { len = pref[i] * q; side = cross * q; off = (cross - side) / 2; }
        else { len = (rest * Math.max(0.1, +it.fh || 1)) / tot; if (it.mh && !horiz) len = Math.min(len, it.mh); }   /* mh — 내용만큼만(디지털 트윈 옆 패널). 사람이 높이를 바꾸면 없어진다 */
        if (horiz) Object.assign(it, { x: Math.round(p), y: Math.round(s.y + off), w: Math.round(len), h: Math.round(side) });
        else Object.assign(it, { x: Math.round(s.x + off), y: Math.round(p), w: Math.round(side), h: Math.round(len) });
        if (it.t === 'comp') F().setNat(it, cf(s.id));
        /* 표준 템플릿 헤더 — 글자 크기는 원래대로, 가로만 맞춘다(2D 는 좌우 여백 안, 세로 가운데) */
        if (s.id === 'header' && insetHeader(it)) { const hh = Math.min(36, s.h); Object.assign(it, { x: s.x + pad, y: Math.round(s.y + (s.h - hh) / 2 + 3), w: Math.round(s.w - pad * 2), h: hh }); }
        if (s.id === 'header' && (insetHeader(it) || (it.fill && F().reflowable(it)))) F().setNat(it, 1);
        it.so = i;
        p += len + g;
      });
    });
  }
  /* 그 점이 든 칸 — 작은 칸(헤더 · 메뉴 · 열 · 하단)이 먼저, 장면 칸은 bg 가 참일 때만(장면 · 바탕 블록) */
  function slotAt(L, W, H, x, y, bg, items) {
    const S = slots(L, W, H, items).filter((s) => !s.hollow);
    const inS = (s) => x >= s.x && x <= s.x + s.w && y >= s.y && y <= s.y + s.h;
    if (bg) return S.find((s) => s.bg) || null;
    return S.find((s) => !s.bg && inS(s)) || null;
  }
  /* 칸 안에서 넣을 순서 — 가로로 나누는 칸은 x 좌표로 */
  function orderAt(items, slotId, y, self, x) {
    const list = items.filter((it) => it.slot === slotId && it !== self).sort((a, b) => (a.so || 0) - (b.so || 0));
    const horizontal = x != null && /^(header|footer|strip)$/.test(slotId);
    const mid = horizontal ? (it) => it.x + it.w / 2 : (it) => it.y + it.h / 2;
    const pos = horizontal ? x : y;
    let i = 0;
    while (i < list.length && mid(list[i]) < pos) i++;
    return i - 0.5;
  }
  /* 다시 번호 매기기 — 0.5 같은 끼워 넣은 순서를 정수로 */
  function renumber(items) {
    const by = {};
    items.forEach((it) => { if (it.slot) (by[it.slot] = by[it.slot] || []).push(it); });
    Object.values(by).forEach((l) => l.sort((a, b) => (a.so || 0) - (b.so || 0)).forEach((it, i) => { it.so = i; }));
  }
  /* 틀 미리 그림(블록 패널 타일 · 빈 화면 고르기) — 헤더 · 메뉴는 칠하고, DT 는 장면을 옅게 */
  function art(L, w, h) {
    const W = w || 64, Hh = h || 36, S = slots(L, 1920, 1080), k = W / 1920, kh = Hh / 1080;
    const r = (s, fill, op, dash) => '<rect x="' + (s.x * k + 0.5).toFixed(1) + '" y="' + (s.y * kh + 0.5).toFixed(1) + '" width="' + Math.max(1, s.w * k - 1).toFixed(1) + '" height="' + Math.max(1, s.h * kh - 1).toFixed(1) + '" rx="1.5" fill="' + fill + '" fill-opacity="' + op + '" stroke="currentColor" stroke-width="1"' + (dash ? ' stroke-dasharray="2 1.5" stroke-opacity=".6"' : '') + '/>';
    return '<svg viewBox="0 0 ' + W + ' ' + Hh + '" width="' + W + '" height="' + Hh + '">' + S.filter((s) => !s.hollow).map((s) => (s.bg ? r(s, 'currentColor', 0.12, true) : r(s, s.id === 'header' || s.id === 'side' ? 'currentColor' : L.dt ? 'currentColor' : 'none', s.id === 'header' || s.id === 'side' ? 0.35 : L.dt ? 0.2 : 0.35))).join('') + '</svg>';
  }
  return { PRESETS, GROUPS, FILL, slots, apply, sizingOf, slotAt, orderAt, renumber, clone, art, isCol };
})();
