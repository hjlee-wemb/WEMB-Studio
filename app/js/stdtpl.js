/* ── 표준 템플릿으로 짜기 — AI 어시스턴트의 기본 디자인 ──
   고객 말로 짠 화면은 WEMB 표준 템플릿(2D 대시보드 Overview · Production, 디지털 트윈 종합현황)의 실제 블록으로 나온다.
   헤더 · KPI 줄 · 패널 · 이벤트 표를 템플릿에서 그대로 가져오고, 안에 든 이름 · 값만 고객 말로 채운다(it.fill).

   fill(inner, it)   render.sync 가 블록을 그린 뒤 부른다 — 템플릿 마크업 · 클래스는 그대로 두고 글자 · 줄 수 · 차트 선만 데이터로 바꾼다.
                     it.fill = { k: 채우는 법, d: 데이터 }. 사람이 고친 글자(it.edits.text)는 이 뒤에 덮인다
   build(E, a, …)    요구(needs) → 표준 화면. brief.build 가 부른다(a.lib 이 'standard' 일 때)
   REF               용도 → 표준 블록 id */
WEMB2.std = (function () {
  const ST = () => WEMB2.stock;
  const LY = () => WEMB2.layout;
  const AI = () => WEMB2.ai;
  const M = () => WEMB2.meaning;
  const REF = {
    kpi: 'std_std2o_s', line: 'std_std2o_1o', area: 'std_std2o_3s', bar: 'std_std2o_2o', pair: 'std_std2p_i1', hbar: 'std_std2p_qk', donut: 'std_std2o_cl', goal: 'std_std2p_rk',
    gauge: 'std_std2o_8a', rank: 'std_std2o_au', status: 'std_std2p_pj', heat: 'std_std2o_e2', events: 'std_std2o_db', table: 'std_std2o_6v', gantt: 'std_std2p_oc', flow: 'std_std2p_h2',
    cctv: 'std_std2p_pj', weather: 'std_std2p_pj', dtev: 'cut:stddt:stddt:5z', hdr: 'hdr:std2o:std2o:9', dthdr: 'hdr:stddt:stddt:4', view: 'cut:stddt:stddt:u', tools: 'cut:stddt:stddt:14',
  };
  /* 답에 쓰는 이름 — 템플릿에 적힌 그 블록 이름 */
  const TNAME = { kpi: 'KPI 카드', line: 'Throughput', area: '회선 사용량 정보', bar: 'Connected', pair: '시간대별 생산 실적', hbar: '불량 유형 분석', donut: 'CPU(Core)', goal: '라인별 목표 달성', gauge: '주요 업무 그룹 CPU 현황', rank: '자원 사용 현황 TOP5', status: '라인 안돈 현황판', heat: '주간 가동 현황', events: '가동 현황 로그', table: '지연 TOP5 표', gantt: '작업지시 스케줄', flow: '공정 흐름 현황', dtev: '이벤트 현황', list: '자산 리스트' };

  /* 답에 쓰는 말 — 고객이 알아듣는 모양 이름 */
  const SHAPE = { kpi: '큰 숫자', line: '꺾은선 차트', area: '영역 차트', bar: '막대 차트', pair: '막대 차트', hbar: '가로 막대', donut: '도넛 차트', goal: '목표 막대', gauge: '게이지', rank: '순위 막대', status: '상태판', heat: '요일별 상태표', events: '알람 목록', dtev: '이벤트 표', table: '표', gantt: '일정 막대', flow: '흐름도', cctv: '영상', weather: '날씨판' };

  /* ── 작은 도구 ── */
  const q = (r, s) => r && r.querySelector(s);
  const qa = (r, s) => [...r.querySelectorAll(s)];
  const txt = (el, s) => { if (el) el.textContent = s == null ? '' : String(s); };
  /* 자식 요소는 두고 첫 글자만 */
  const lead = (el, s) => {
    if (!el) return;
    const ns = [...el.childNodes].filter((x) => x.nodeType === 3 && x.data.trim());
    if (ns.length) { ns[0].data = s + ' '; ns.slice(1).forEach((x) => { x.data = ''; }); } else el.insertBefore(document.createTextNode(s + ' '), el.firstChild);
  };
  const css = (el, o) => { if (el) Object.keys(o).forEach((k) => el.style.setProperty(k, o[k])); };
  /* 줄 수 맞추기 — 첫 줄을 견본으로 늘리고 남는 줄은 뺀다. 사본 노드 id 는 '원래 id~k'(요소 편집이 줄마다 따로 붙는다) */
  function rows(list, n) {
    const out = list.slice(0, n);
    list.slice(n).forEach((x) => x.remove());
    const tpl = list[0];
    for (let k = out.length; tpl && k < n; k++) {
      const c = tpl.cloneNode(true);
      [c, ...c.querySelectorAll('[data-node-id]')].forEach((e) => { if (e.hasAttribute('data-node-id')) e.setAttribute('data-node-id', e.getAttribute('data-node-id') + '~' + k); });
      c.querySelectorAll('[id]').forEach((e) => e.removeAttribute('id'));
      out[out.length - 1].after(c);
      out.push(c);
    }
    return out;
  }
  const LVC = { 정상: '#22b07d', 경고: '#3b82f6', 주의: '#facc15', 경계: '#f97316', 위험: '#ef4444' };
  const lvName = (w) => { const C = WEMB2.comps; const k = C.lvOf ? C.lvOf(w) : 'normal'; return { normal: '정상', warning: '경고', minor: '주의', major: '경계', critical: '위험' }[k] || '정상'; };
  const num = (v, dec) => (dec ? (+v).toFixed(dec) : Math.round(+v).toLocaleString());
  /* 제목줄 — 쓰이지 않는 탭(tab01 …)은 빼고, 힌트는 있으면 채우고 없으면 뺀다 */
  function head(root, d, hint) {
    txt(q(root, '.ph h3'), d.title);
    const tabs = q(root, '.ph .tabs');
    if (tabs) tabs.remove();
    const h = q(root, '.ph .hint');
    if (h) { if (hint && hint[1]) { lead(h, hint[0]); txt(q(h, 'b'), hint[1]); } else h.remove(); }
  }

  /* 칸의 원래 크기(배율 뺀 것) */
  const dims = (it) => { const k = it && it.nw && it.w ? it.w / it.nw : 1; return { k, W: it ? it.w / k : 460, H: it ? it.h / k : 280 }; };
  const U = (v, d) => WEMB2.smp.withU(v, Math.abs(v) >= 1000 ? 0 : d.dec, d.unit);
  /* 새로 만드는 글자에도 노드 id — 눌러서 고칠 수 있게 */
  const mk = (root, tag, cls, text, key) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; if (key) e.setAttribute('data-node-id', (root.getAttribute('data-node-id') || 'std') + '~' + key); return e; };
  /* 요약 — row 는 차트 위 한 줄(현재 · 평균 · 최고), list 는 아래 줄 목록 */
  function stats(root, list, mode) {
    const b = q(root, '.pbody'), box = mk(root, 'div', mode === 'list' ? 'std-list' : 'std-stats');
    list.forEach(([nm, v, t], i) => { const r = mk(root, 'div', 'r'); r.appendChild(mk(root, 'span', '', nm, 'sn' + i)); r.appendChild(mk(root, 'b', '', v, 'sv' + i)); if (t) r.appendChild(mk(root, 'i', '', t, 'st' + i)); box.appendChild(r); });
    if (mode === 'list') { b.appendChild(box); return box; }
    const l = q(root, '.clegend');
    if (l) { const top = mk(root, 'div', 'std-top'); b.insertBefore(top, l); top.appendChild(box); top.appendChild(l); } else b.insertBefore(box, b.firstChild);
    return box;
  }
  const isClock = (d) => /^\d\d:00$/.test(String(d.chart.labels[0]));
  function sumUp(d, long) {
    const s = ser(d)[0], v = s.values, L = d.chart.labels, n = v.length, o = ser(d)[1], mx = Math.max(...v), mn = Math.min(...v), clock = isClock(d);
    const out = [[clock ? '현재' : L[n - 1], U(v[n - 1], d)]];
    if (long && o && o.values.length === n) out.push([o.name + (clock ? ' 같은 시각' : ''), U(o.values[n - 1], d)]);
    out.push(['평균', U(v.reduce((a, b) => a + b, 0) / n, d)], ['최고', U(mx, d), L[v.indexOf(mx)]]);
    if (long) out.push(['최저', U(mn, d), L[v.indexOf(mn)]]);
    return out;
  }
  /* 차트 칸 모양에 맞춰 요약을 어디에 둘지 — 세로로 긴 칸은 아래 목록, 넉넉하면 위 한 줄, 작으면 제목 오른쪽 */
  function summary(root, d, it) {
    const z = dims(it);
    if (d.pasted || !ser(d)[0]) return;
    if (z.H > z.W * 1.12 && z.H > 430) stats(root, sumUp(d, true), 'list');
    else if (z.H >= 262 && z.W >= 400) stats(root, sumUp(d).slice(0, z.W >= 460 ? 3 : 2), 'row');
    else { const x = sumUp(d)[0]; hintOf(root, x[0], x[1]); }
  }
  const hintOf = (root, a, b) => { const ph = q(root, '.ph'); if (!ph || q(ph, '.hint')) return; const h = mk(root, 'div', 'hint std-hint'); h.appendChild(document.createTextNode(a + ' ')); h.appendChild(mk(root, 'b', '', b, 'hb')); ph.appendChild(h); };

  /* ── 차트 공통 ── */
  function ticksOf(vals, zero, o) {
    o = o || {};
    let lo = Math.min(...vals), hi = Math.max(...vals);
    if (!isFinite(lo) || !isFinite(hi)) { lo = 0; hi = 100; }
    if (zero) { lo = Math.min(0, lo); hi = Math.max(0, hi); } else if (lo >= 0 && lo < hi * (o.zoom || 0.86)) lo = 0;
    if (o.head && hi > 0) hi += (hi - lo) * o.head;
    if (hi <= lo) hi = lo + 1;
    /* 개수처럼 소수점이 없는 값은 눈금도 정수로 */
    const raw = Math.max(o.int ? 1 : 0, (hi - lo) / (o.n || 4)), p = Math.pow(10, Math.floor(Math.log10(raw))), st = [1, 2, 2.5, 5, 10].map((x) => x * p).filter((x) => !o.int || x % 1 === 0).find((x) => x >= raw - 1e-9) || p * 10;
    const a = Math.floor(lo / st + 1e-9) * st, b = Math.ceil(hi / st - 1e-9) * st, out = [];
    for (let v = b; v >= a - st * 0.01; v -= st) out.push(Math.abs(v) < st * 1e-6 ? 0 : v);
    const dec = st >= 1 ? (st % 1 ? 1 : 0) : Math.min(3, Math.ceil(-Math.log10(st)) + (String(+(st * Math.pow(10, Math.ceil(-Math.log10(st)))).toFixed(3)).includes('.') ? 1 : 0));
    return { list: out, a, b, txt: out.map((v) => num(v, dec)) };
  }
  function axes(root, T, labels, band, it) {
    const y = q(root, '.yax'), x = q(root, '.xax'), ch = q(root, '.chart');
    rows(qa(y, 'span'), T.txt.length).forEach((s, i) => txt(s, T.txt[i]));
    const wide = Math.max(...T.txt.map((s) => s.length)), yw = Math.max(20, wide * 7.2);
    css(ch, { 'grid-template-columns': yw + 'px 1fr' });
    let L = labels;
    if (!band && it) {
      /* 이름표가 겹치지 않게 고르게 덜어 낸다(끝 이름표는 남긴다) */
      const n = labels.length, long = Math.max(...labels.map((s) => String(s).length)), fit = Math.max(2, Math.floor((dims(it).W - yw - 40) / (long * 7.4 + 14)));
      if (n > fit) { const st = [2, 3, 4, 6, 8, 12].find((k) => (n - 1) % k === 0 && (n - 1) / k + 1 <= fit) || Math.ceil(n / fit); L = labels.filter((_, i) => (n - 1 - i) % st === 0); }
    }
    rows(qa(x, 'span'), L.length).forEach((s, i) => { txt(s, L[i]); css(s, band ? { flex: '1 1 0', 'text-align': 'center', 'min-width': '0', 'white-space': 'nowrap' } : { 'white-space': 'nowrap' }); });
  }
  const grid = (n) => '<g>' + Array.from({ length: n }, (_, i) => { const y = n > 1 ? (200 * i) / (n - 1) : 0; return '<line x1="0" y1="' + y + '" x2="400" y2="' + y + '" stroke="var(--line)" stroke-dasharray="2 4" stroke-width="1" opacity="0.5"></line>'; }).join('') + '</g>';
  const pt = (T, v) => 200 - ((v - T.a) / (T.b - T.a || 1)) * 200;
  /* 템플릿과 같은 곡선 — 가로 중간에서 휘는 선 */
  const curve = (ps) => {
    /* 점이 많으면 가로 접선 곡선은 계단처럼 보인다 — 기울기를 이어 주는 곡선(값을 넘어서 휘지 않는다) */
    const n = ps.length, f = (v) => v.toFixed(2);
    if (n < 2) return n ? 'M ' + f(ps[0][0]) + ' ' + f(ps[0][1]) : '';
    const dx = [], s = [], t = [];
    for (let i = 0; i < n - 1; i++) { dx[i] = ps[i + 1][0] - ps[i][0]; s[i] = (ps[i + 1][1] - ps[i][1]) / (dx[i] || 1); }
    t[0] = s[0]; t[n - 1] = s[n - 2];
    for (let i = 1; i < n - 1; i++) t[i] = s[i - 1] * s[i] <= 0 ? 0 : (2 * s[i - 1] * s[i]) / (s[i - 1] + s[i]);
    let d = 'M ' + f(ps[0][0]) + ' ' + f(ps[0][1]);
    for (let i = 0; i < n - 1; i++) d += ' C ' + f(ps[i][0] + dx[i] / 3) + ' ' + f(ps[i][1] + (t[i] * dx[i]) / 3) + ' ' + f(ps[i + 1][0] - dx[i] / 3) + ' ' + f(ps[i + 1][1] - (t[i + 1] * dx[i]) / 3) + ' ' + f(ps[i + 1][0]) + ' ' + f(ps[i + 1][1]);
    return d;
  };
  const stick = (T, v) => { const y = pt(T, v), z = Math.max(0, Math.min(200, pt(T, 0))); return [Math.min(y, z), Math.abs(y - z)]; };
  const spots = (T, vs) => vs.map((v, i) => [vs.length > 1 ? (400 * i) / (vs.length - 1) : 200, pt(T, v)]);
  const path = (d, c, extra) => '<path fill="none" stroke="' + c + '" stroke-width="2" stroke-linejoin="round" vector-effect="non-scaling-stroke" d="' + d + '"' + (extra || '') + '></path>';
  /* 끝 점 — 그래프가 가로로 늘어나도 찌그러지지 않게 글자처럼 얹는다 */
  const spot = (root, p, c) => { const e = mk(root, 'i', 'std-dot'); css(e, { left: (p[0] / 4).toFixed(2) + '%', top: (p[1] / 2).toFixed(2) + '%', background: c, color: c }); q(root, '.plot').appendChild(e); };
  /* 막대 위 값 */
  const tops = (root, T, vs, d, W) => { const n = vs.length; if (n > 8 || W / n < 46) return; vs.forEach((v, i) => { const e = mk(root, 'span', 'std-top-v', WEMB2.smp.fmt(v, Math.abs(v) >= 1000 ? 0 : d.dec), 'bv' + i); const y = v < 0 ? Math.max(pt(T, v), pt(T, 0)) : Math.min(pt(T, v), pt(T, 0)); css(e, { left: (((i + 0.5) / n) * 100).toFixed(2) + '%' }); css(e, v < 0 ? { top: (y / 2).toFixed(2) + '%', 'padding-top': '4px' } : { bottom: (100 - y / 2).toFixed(2) + '%' }); q(root, '.plot').appendChild(e); }); };
  const gradId = (it, k) => 'stdg-' + k + '-' + String(it.id).replace(/[^\w-]/g, '');
  /* 범례 — 있으면 채우고 없으면 만든다(템플릿의 .clegend 모양) */
  function legend(root, names) {
    let l = q(root, '.clegend');
    if (!l) { l = document.createElement('div'); l.className = 'clegend'; const b = q(root, '.pbody'); b.insertBefore(l, b.firstChild); }
    if (!names.length) { l.remove(); return; }
    const have = qa(l, 'span');
    names.forEach(([nm, cls], i) => { let s = have[i]; if (!s) { s = document.createElement('span'); l.appendChild(s); } s.className = cls; txt(s, nm); });
    have.slice(names.length).forEach((s) => s.remove());
  }
  const ser = (d) => (d.chart.series || []).slice(0, 2);
  const COLS = ['var(--point-main)', 'var(--point-sub)', 'color-mix(in srgb,var(--point-main) 50%,var(--line))', 'color-mix(in srgb,var(--text-weak) 55%,var(--line))', 'color-mix(in srgb,var(--point-sub) 45%,var(--line))', 'var(--line)'];

  /* 고객사 이름 — 로고를 따로 올리지 않았으면 헤더의 로고 자리에 이름을 글자로 */
  function coName(root) {
    const b = WEMB2.brand && WEMB2.brand.cur, lg = q(root, '.wlogo');
    if (!b || !b.name || b.logo || b.symbol || !lg) return;
    lg.style.setProperty('display', 'none', 'important');
    const s = document.createElement('span');
    s.className = 'std-co';
    s.textContent = b.name;
    lg.after(s);
  }
  const sysOf = (d) => { const b = WEMB2.brand && WEMB2.brand.cur; return (b && b.system) || d.system || ''; };
  const FN = {
    hdr(root, d) {
      const sy = sysOf(d);
      coName(root);
      txt(q(root, '.sub'), sy);
      const bar = q(root, '.bar');
      if (bar && !sy) bar.style.visibility = 'hidden';
      rows(qa(root, '.nav a'), d.menus.length).forEach((a, i) => { txt(a, d.menus[i]); a.classList.toggle('active', i === 0); });
    },
    dthdr(root, d) {
      coName(root);
      txt(q(root, '.dt-bname'), sysOf(d));
      rows(qa(root, '.dt-nav a'), d.menus.length).forEach((a, i) => { txt(a, d.menus[i]); a.classList.toggle('on', i === 0); });
    },
    /* 디자인 묶음의 실제 헤더(템플릿 블록) — 메뉴 · 시스템 이름만 고객 말로 */
    khdr(root, d) { if (WEMB2.kits) WEMB2.kits.hdrFill(root, d); },
    view() {},
    tools(root, d) {
      rows(qa(root, '.dt-sym'), d.items.length).forEach((b, i) => { txt(q(b, ':scope > span:last-child'), d.items[i]); b.classList.toggle('on', i === 0); });
    },
    kpi(root, d, it) {
      /* 칸이 낮으면(열을 넓혔거나 와이드) 글자를 줄여 잘리지 않게 */
      const z = dims(it), hh = z.H, need = it && it.fill && it.fill.card ? 134 : 112, tall = hh >= 270 && z.W >= 250 && d.trend;
      if (hh && hh < need) [...root.children].forEach((c) => css(c, { zoom: Math.max(0.6, hh / need).toFixed(3) }));
      txt(q(root, '.lab'), d.label);
      const v = q(root, '.val');
      txt(v, d.value);
      if (d.unit) { const u = document.createElement('span'); u.className = 'std-u' + (d.unit === '%' ? ' pc' : ''); u.textContent = d.unit; v.appendChild(u); }
      const c = q(root, '.kchg');
      if (c) { const dn = /^-/.test(d.delta || ''), n = String(d.delta || '').replace(/^[+-]/, ''), g = d.good == null ? (dn ? -1 : 1) : d.good; c.className = 'kchg ' + (!d.delta || !g ? 'flat' : g < 0 ? 'down' : 'up'); txt(c, d.delta ? (dn ? '▼ ' : '▲ ') + n : ''); if (!d.delta) c.remove(); }
      const s = q(root, '.sub');
      if (s) { if (d.prev) { lead(s, d.prevName || '어제'); txt(q(s, 'b'), '| ' + d.prev); } else s.remove(); }
      if (!d.trend || !d.trend.length) return;
      const T = ticksOf(d.trend, false, { zoom: 0.4, n: 3, int: tall && !d.dec && Math.max(...d.trend) - Math.min(...d.trend) > 2 }), P = spots(T, d.trend), gid = gradId(it, 'k');
      const art = '<svg viewBox="0 0 400 200" preserveAspectRatio="none"><defs><linearGradient id="' + gid + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="var(--point-main)" stop-opacity="' + (tall ? 0.32 : 0.2) + '"></stop><stop offset="100%" stop-color="var(--point-main)" stop-opacity="0"></stop></linearGradient></defs>';
      if (tall) {
        /* 크게 본 숫자 — 남는 자리에 하루 흐름 */
        root.classList.add('std-tall');
        css(v, { 'font-size': Math.max(40, Math.min(84, hh * 0.17, z.W * 0.16)).toFixed(0) + 'px' });
        const box = mk(root, 'div', 'std-trend'), L = d.tl || (d.hs || []).map((h) => String(h).padStart(2, '0') + ':00'), st = d.tl ? (z.W > 420 ? 1 : 3) : L.length === 25 ? (z.W > 520 ? 4 : z.W > 340 ? 6 : 12) : 1;
        box.innerHTML = '<div class="y">' + T.txt.map((x) => '<span>' + x + '</span>').join('') + '</div><div class="p">' + art + grid(T.list.length) + '<path fill="url(#' + gid + ')" d="' + curve(P) + ' L 400 200 L 0 200 Z"></path>' + path(curve(P), 'var(--point-main)') + '</svg></div><div class="x">' + L.filter((_, i) => (L.length - 1 - i) % st === 0).map((x) => '<span>' + x + '</span>').join('') + '</div>';
        root.appendChild(box);
        const e = mk(root, 'i', 'std-dot'); css(e, { left: '100%', top: (P[P.length - 1][1] / 2).toFixed(2) + '%', background: 'var(--point-main)', color: 'var(--point-main)' });
        q(box, '.p').appendChild(e);
      } else if (it.w >= 400 && z.W >= 270 && hh >= need) {
        const w = Math.round(Math.min(z.W * 0.42, 300, z.W - 40 - Math.max(150, String(d.value).length * 22 + String(d.unit || '').length * 15)));
        if (w < 90) return;
        const box = mk(root, 'div', 'std-spark');
        css(box, { width: w + 'px' });
        box.innerHTML = art + '<path fill="url(#' + gid + ')" d="' + curve(P) + ' L 400 200 L 0 200 Z"></path>' + path(curve(P), 'var(--point-main)') + '</svg>';
        root.appendChild(box);
        const e = mk(root, 'i', 'std-dot'); css(e, { left: '100%', top: (P[P.length - 1][1] / 2).toFixed(2) + '%', background: 'var(--point-main)', color: 'var(--point-main)' });
        box.appendChild(e);
      }
    },
    line(root, d, it) {
      head(root, d);
      const z = dims(it), S = ser(d), T = ticksOf([].concat(...S.map((s) => s.values)), false, { int: !d.dec, zoom: 0.5, n: z.H > 520 ? 6 : 4 });
      axes(root, T, d.chart.labels, false, it);
      const two = S.length > 1;
      legend(root, two ? [[S[1].name, 's-sub'], [S[0].name, 's-main']] : []);
      summary(root, d, it);
      const A = spots(T, S[0].values), B = two ? spots(T, S[1].values) : null;
      q(root, '.plot svg').innerHTML = grid(T.list.length) + '<defs></defs><g>' + (B ? path(curve(B), 'var(--point-sub)', ' opacity="0.75"') : '') + path(curve(A), 'var(--point-main)') + '</g>';
      spot(root, A[A.length - 1], 'var(--point-main)');
    },
    area(root, d, it) {
      head(root, d);
      const z = dims(it), s = ser(d)[0], T = ticksOf(s.values, false, { int: !d.dec, n: z.H > 520 ? 6 : 4 }), P = spots(T, s.values), g = gradId(it, 'a');
      axes(root, T, d.chart.labels, false, it);
      summary(root, d, it);
      q(root, '.plot svg').innerHTML = grid(T.list.length) + '<defs><linearGradient id="' + g + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="var(--point-main)" stop-opacity="0.35"></stop><stop offset="100%" stop-color="var(--point-main)" stop-opacity="0"></stop></linearGradient></defs><g><path fill="url(#' + g + ')" d="' + curve(P) + ' L 400 200 L 0 200 Z"></path>' + path(curve(P), 'var(--point-main)') + '</g>';
      spot(root, P[P.length - 1], 'var(--point-main)');
    },
    bar(root, d, it) {
      head(root, d);
      const z = dims(it), s = ser(d)[0], T = ticksOf(s.values, true, { int: !d.dec, head: s.values.length <= 8 ? 0.06 : 0, n: z.H > 520 ? 6 : 4 }), n = s.values.length, g = gradId(it, 'b'), bw = 400 / n, pw = Math.max(120, z.W - 70), w = Math.min(bw * 0.48, (48 * 400) / pw);
      axes(root, T, d.chart.labels, true);
      const tot = s.values.reduce((x, y) => x + y, 0);
      if (!d.pasted) hintOf(root, d.sum ? '합계' : '평균', U(d.sum ? tot : tot / n, d));
      q(root, '.plot svg').innerHTML = grid(T.list.length) + '<defs><linearGradient id="' + g + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="var(--point-main)"></stop><stop offset="100%" stop-color="var(--point-sub)"></stop></linearGradient></defs><g>' + s.values.map((v, i) => { const [y, hh] = stick(T, v); return '<rect x="' + (bw * (i + 0.5) - w / 2).toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + w.toFixed(1) + '" height="' + hh.toFixed(1) + '" rx="2" fill="url(#' + g + ')"></rect>'; }).join('') + '</g>';
      tops(root, T, s.values, d, pw);
    },
    pair(root, d, it) {
      head(root, d);
      const z = dims(it);
      const S = ser(d), two = S.length > 1, T = ticksOf([].concat(...S.map((s) => s.values)), true, { int: !d.dec }), n = S[0].values.length, bw = 400 / n, w = Math.min(bw * 0.3, (26 * 400) / Math.max(120, z.W - 70));
      axes(root, T, d.chart.labels, true);
      legend(root, two ? [[S[1].name, 's-sub'], [S[0].name, 's-main']] : []);
      summary(root, d, it);
      const R = (v, x, c) => { const [y, hh] = stick(T, v); return '<rect x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + w.toFixed(1) + '" height="' + hh.toFixed(1) + '" rx="2" fill="' + c + '"></rect>'; };
      q(root, '.plot svg').innerHTML = grid(T.list.length) + '<defs></defs><g>' + S[0].values.map((v, i) => (two ? R(S[1].values[i], bw * (i + 0.5) - w - 1, 'var(--point-sub)') + R(v, bw * (i + 0.5) + 1, 'var(--point-main)') : R(v, bw * (i + 0.5) - w / 2, 'var(--point-main)'))).join('') + '</g>';
    },
    donut(root, d, it) {
      head(root, d);
      const z = dims(it), down = z.H > z.W * 0.95, side = down ? Math.max(130, Math.min(250, z.W * 0.62, z.H - 110 - 40 * Math.min(6, d.chart.labels.length))) : Math.max(112, Math.min(240, z.H - 84, z.W * 0.42));
      const L = d.chart.labels.slice(0, 6), V = ser(d)[0].values.slice(0, 6), tot = V.reduce((a, b) => a + b, 0) || 1, C = 2 * Math.PI * 46, gap = 5;
      let at = 0;
      const svg = q(root, '.donut-svg');
      svg.removeAttribute('id');
      css(svg, { width: side + 'px', height: side + 'px' });
      css(q(root, '.donut-wrap'), Object.assign({ padding: '0 4px' }, down ? { 'flex-direction': 'column', 'justify-content': 'space-evenly', 'align-items': 'center', gap: '10px' } : { 'justify-content': 'center', gap: Math.round(Math.max(18, Math.min(48, z.W * 0.05))) + 'px' }));
      css(q(root, '.dleg'), down ? { width: '100%', flex: '0 0 auto' } : { 'max-width': '420px', gap: Math.max(4, Math.min(10, (z.H - 80) / L.length - 34)) + 'px' });
      svg.innerHTML = V.map((v, i) => { const len = Math.max(1, (C * v) / tot - gap), s = '<circle cx="64" cy="64" r="46" fill="none" stroke="' + COLS[i % 6] + '" stroke-width="16" stroke-dasharray="' + len.toFixed(1) + ' ' + (C - len).toFixed(1) + '" stroke-dashoffset="' + (-at).toFixed(1) + '" transform="rotate(-90 64 64)" data-tip="' + ST().esc(L[i]) + '"></circle>'; at += (C * v) / tot; return s; }).join('') + (d.total ? '<text x="64" y="60" text-anchor="middle" font-size="9" fill="var(--text-weak)">합계</text><text x="64" y="75" text-anchor="middle" font-size="13" font-weight="700" fill="var(--text-strong)">' + ST().esc(U(d.total, d)) + '</text>' : '');
      const rs = rows(qa(root, '.dleg .row'), L.length);
      rs.forEach((r, i) => { lead(r, ''); const t = [...r.childNodes].find((x) => x.nodeType === 3); if (t) t.data = ''; let nm = q(r, 'span'); if (!nm) { nm = document.createElement('span'); r.insertBefore(nm, q(r, 'b')); } txt(nm, L[i]); css(q(r, 'i'), { background: COLS[i % 6] }); txt(q(r, 'b'), Math.round((V[i] / tot) * 100) + '%'); });
    },
    hbar(root, d, it) {
      const s = ser(d)[0], L = d.chart.labels, ix = s.values.map((v, i) => i).sort((a, b) => s.values[b] - s.values[a]).slice(0, 8), mx = Math.max(...s.values.map(Math.abs), 1e-9);
      if (d.sum && !d.pasted) { head(root, d); hintOf(root, '총', U(s.values.reduce((x, y) => x + y, 0), d)); } else head(root, d, d.unit ? ['단위', d.unit] : null);
      bars(root, ix.map((i) => [L[i], s.values[i], Math.abs(s.values[i]) / mx, d.dec]), it);
    },
    goal(root, d) {
      const s = ser(d)[0], L = d.chart.labels, mx = Math.max(...s.values) * 1.25 || 1, goal = (s.values.reduce((a, b) => a + b, 0) / s.values.length) * 1.02;
      head(root, d, d.unit ? ['단위', d.unit] : null);
      const long = Math.max(...L.map((x) => String(x).length));
      rows(qa(root, '.blrow'), Math.min(8, L.length)).forEach((r, i) => {
        css(r, { 'grid-template-columns': Math.max(42, Math.min(130, long * 12.5)) + 'px 1fr 62px' });
        txt(q(r, '.nm'), L[i]); txt(q(r, '.vv'), num(s.values[i], d.dec));
        const m = q(r, '.blmeasure'); css(m, { width: ((s.values[i] / mx) * 100).toFixed(1) + '%' }); m.classList.toggle('warn', s.values[i] < goal);
        css(q(r, '.bltarget'), { left: ((goal / mx) * 100).toFixed(1) + '%' });
        r.removeAttribute('data-tip-h'); r.setAttribute('data-tip', L[i]);
      });
    },
    gauge(root, d, it) {
      head(root, d);
      const z = dims(it), n = d.items.length, one = n === 1 && d.items[0].sub, side = one && z.W >= z.H * 1.25 && z.W > 380, down = one && !side && z.H >= 360;
      const list = one ? [['목표', d.items[0].sub[1]], ['어제', d.items[0].sub[0] === '어제' ? '' : d.items[0].prev]].concat(d.items[0].max != null ? [['오늘 최고', d.items[0].max + '%'], ['오늘 최저', d.items[0].min + '%']] : []).filter((x) => x[1]) : [];
      if (one && list[0]) list[0][0] = d.items[0].sub[0];
      const W = side ? z.W * 0.46 : z.W - 40, H = z.H - 62 - (down ? list.length * 36 + 26 : 0);
      /* 고리가 가장 커지는 줄 나눔 — 좁고 긴 칸이면 세로로 쌓는다 */
      let per = n, s = 0;
      const cap = down ? 330 : side ? 260 : 220;
      for (let j = n; j >= 1; j--) { const rh = H / Math.ceil(n / j), lab = n > 1 ? (rh > 120 && d.items.some((x) => x.sub) ? 76 : 56) : 40, v = Math.min(W / j - 26, rh - lab, cap) - (n % j ? 12 : 0); if (v > s + 6) { s = v; per = j; } }
      s = Math.max(58, s);
      const row = q(root, '.mini-row');
      q(root, '.pbody').style.setProperty('overflow', 'hidden', 'important');
      css(row, { 'justify-content': 'space-around', 'align-content': 'space-around', 'flex-wrap': per < n ? 'wrap' : 'nowrap' });
      rows(qa(root, '.mini'), n).forEach((m, i) => {
        const x = d.items[i];
        lead(m, x.label);
        css(m, { 'font-size': Math.max(12, Math.min(15, s / 9)) + 'px', 'flex': '0 0 ' + (per < n ? Math.floor(100 / per) - 1 + '%' : 'auto'), 'text-align': 'center' });
        const g = q(m, '.d');
        css(g, { '--v': x.value + '%', width: s + 'px', height: s + 'px' });
        const b = q(g, 'b'); txt(b, x.value + '%'); css(b, { 'font-size': Math.max(12, s / 4.6) + 'px', 'z-index': '1' });
        if (n > 1 && x.sub && H / Math.ceil(n / per) > 120) { const e = mk(root, 'span', 'std-gsub', null, 'gs' + i); e.appendChild(document.createTextNode(x.sub[0] + ' ')); e.appendChild(mk(root, 'b', '', x.sub[1], 'gv' + i)); m.appendChild(e); }
      });
      if (side || down) { const l = stats(root, list, 'list'); if (side) { const wrap = mk(root, 'div', 'std-side'); q(root, '.pbody').insertBefore(wrap, row); wrap.appendChild(row); wrap.appendChild(l); } else css(row, { flex: '1 1 0' }); }
    },
    status(root, d, it) {
      const n = d.items.length, main = d.main || '정상', ok = d.items.filter((x) => (x.st || lvName(x.lv)) === main).length;
      head(root, d, [main, ok + ' / ' + n]);
      const z = dims(it), W = z.W - 26, H0 = z.H - 62;
      /* 넉넉하면 등급마다 몇 개인지 한 줄 */
      const cnt = {}; d.items.forEach((x) => { const w = x.st || lvName(x.lv); (cnt[w] = cnt[w] || [0, lvName(x.lv)])[0]++; });
      const sumRow = H0 / Math.ceil(n / Math.max(1, Math.round(W / 190))) > 92 && n >= 4 && Object.keys(cnt).length > 1, H = H0 - (sumRow ? 30 : 0);
      if (sumRow) { const b = q(root, '.pbody'), l = mk(root, 'div', 'std-cnt'); Object.keys(cnt).sort((p, r) => cnt[r][0] - cnt[p][0]).forEach((w, i) => { const e = mk(root, 'span'); const dt0 = mk(root, 'i'); css(dt0, { background: LVC[cnt[w][1]] }); e.appendChild(dt0); e.appendChild(mk(root, 'em', '', w, 'cn' + i)); e.appendChild(mk(root, 'b', '', String(cnt[w][0]), 'cv' + i)); l.appendChild(e); }); b.insertBefore(l, b.firstChild); }
      let c = 3, best = 1e9;
      for (let j = 1; j <= Math.min(n, 8); j++) { const r = Math.ceil(n / j), tw = W / j, th = H / r, pz = Math.abs(Math.log(tw / th / 1.6)) + (n % j ? 0.9 : 0) + (tw < 104 ? 2 : 0) + (th < 46 ? 1.6 : 0); if (pz < best) { best = pz; c = j; } }
      const th = H / Math.ceil(n / c), tw = W / c, f = Math.max(1, Math.min(1.45, th / 96, tw / 150));
      css(q(root, '.andon'), { 'grid-template-columns': 'repeat(' + c + ', minmax(0, 1fr))', 'grid-auto-rows': 'minmax(0, 1fr)' });
      rows(qa(root, '.atile'), n).forEach((t, i) => {
        const x = d.items[i], lv = lvName(x.lv), col = LVC[lv];
        t.className = 'atile ' + (lv === '정상' || lv === '경고' ? 'run' : lv === '위험' ? 'stop' : 'warn');
        lead(q(t, '.ln'), x.name);
        const dot0 = q(t, '.ln i'); q(t, '.ln').insertBefore(dot0, q(t, '.ln').firstChild);
        css(dot0, { background: col }); css(t, { 'border-left-color': col, 'justify-content': 'center', padding: th > 78 ? Math.round(8 * f) + 'px ' + Math.round(12 * f) + 'px' : '' });
        if (lv !== '정상') css(t, { background: 'color-mix(in srgb, ' + col + ' 11%, transparent)' }); else t.style.removeProperty('background');
        txt(q(t, '.stt'), x.st || lv);
        if (f > 1.04) { css(q(t, '.ln'), { 'font-size': (12.5 * f).toFixed(1) + 'px' }); css(q(t, '.stt'), { 'font-size': (14 * f).toFixed(1) + 'px' }); }
        const ov = q(t, '.ov'); if (ov) { if (x.v && th > 72) { txt(ov, x.v); if (f > 1.04) css(ov, { 'font-size': (12 * f).toFixed(1) + 'px' }); } else ov.remove(); }
      });
    },
    heat(root, d) {
      head(root, d);
      const hr = qa(root, '.hrow'), days = d.days;
      const top = hr[0];
      txt(q(top, '.rl'), d.corner || '구분');
      rows(qa(top, '.hh'), days.length).forEach((h, i) => txt(h, days[i]));
      rows(hr.slice(1), d.items.length).forEach((r, i) => {
        txt(q(r, '.rl'), d.items[i].name);
        css(r, { 'grid-template-columns': '96px repeat(' + days.length + ', 1fr)' });
        rows(qa(r, '.hcell'), days.length).forEach((c, j) => { const bad = d.items[i].bad.includes(j); c.innerHTML = bad ? '<span class="al"><i></i></span>' : '<span class="ok"></span>'; });
      });
      css(top, { 'grid-template-columns': '96px repeat(' + days.length + ', 1fr)' });
    },
    events(root, d, it) {
      head(root, d);
      /* 아직 풀리지 않은 것 — 같은 대상의 '정상' 이 뒤에 나오지 않은 알람 */
      const seen = new Set(); let open = 0; d.rows.forEach((x) => { const o = x.obj || ''; if (o && seen.has(o)) return; if (o) seen.add(o); if (lvName(x.lv) !== '정상') open++; });
      if (d.rows.some((x) => x.obj)) hintOf(root, '확인 필요', open + '건');
      const k0 = it.nw && it.w ? it.w / it.nw : 1, stride = Math.max(26, Math.min(56, (it.h / k0 - 58) / Math.max(1, d.rows.length))), gap = stride < 40 ? 4 : 8;
      css(q(root, '.loglist'), { gap: gap + 'px', overflow: 'hidden' });
      rows(qa(root, '.logrow'), d.rows.length).forEach((r, i) => {
        css(r, { height: (stride - gap).toFixed(1) + 'px', padding: '0 11px', 'box-sizing': 'border-box', flex: '0 0 auto' });
        const x = d.rows[i], lv = lvName(x.lv), c = LVC[lv];
        const b = q(r, '.badge'); b.className = 'badge' + (lv === '위험' ? ' b-crit' : lv === '정상' ? '' : ' b-warn'); txt(b, lv);
        css(b, { color: 'color-mix(in srgb, ' + c + ' 74%, var(--text-strong))', background: 'color-mix(in srgb, ' + c + ' 22%, transparent)', flex: '0 0 auto' });
        txt(qa(r, ':scope > span')[1], x.msg); txt(q(r, '.t'), String(x.time).split(' ').pop().slice(0, 5));
      });
    },
    table(root, d, it) {
      head(root, d);
      const k0 = it.nw && it.w ? it.w / it.nw : 1, rowH = Math.max(24, Math.min(50, (it.h / k0 - 84) / Math.max(1, d.rows.length)));
      const body = q(root, '.pbody'); body.classList.remove('is-clipped');
      body.style.setProperty('overflow', 'hidden', 'important');
      const n = d.cols.length, si = d.cols.findIndex((c) => /상태|진행|결과|등급|구분/.test(c));
      const isNum = d.cols.map((c, j) => !/사번|번호|^편$|순번|^호$/.test(c) && d.rows.length > 0 && d.rows.every((r) => /^[+-]?[\d,]+(\.\d+)?\s?%?$/.test(String(r[j] || ''))));
      rows(qa(root, 'thead th'), n).forEach((h, j) => { txt(h, d.cols[j]); css(h, { 'text-align': isNum[j] && j ? 'right' : 'left' }); });
      const trs = rows(qa(root, 'tbody tr'), d.rows.length);
      trs.forEach((tr, i) => {
        tr.className = 'rowline';
        css(tr, { height: rowH.toFixed(1) + 'px' });
        const tg = q(tr, '.tag'); if (tg) tg.remove();
        rows(qa(tr, 'td'), n).forEach((td, j) => {
          td.className = isNum[j] ? 'num' : '';
          const v = d.rows[i][j] == null ? '' : String(d.rows[i][j]);
          css(td, { 'text-align': isNum[j] && j ? 'right' : 'left', 'padding-top': '0', 'padding-bottom': '0' });
          if (j === si) { const c = LVC[lvName(v)]; td.textContent = ''; const s = document.createElement('span'); s.className = 'tag'; s.textContent = v; css(s, { color: 'color-mix(in srgb, ' + c + ' 78%, var(--text-strong))', background: 'color-mix(in srgb, ' + c + ' 18%, transparent)' }); td.appendChild(s); } else txt(td, v);
        });
      });
    },
    /* 순위 — 템플릿의 TOP5 막대 목록. 둘째 목록(Memory Top 5)은 뺀다 */
    rank(root, d, it) {
      head(root, d);
      const pitch = (dims(it).H - 84) / Math.max(1, d.rows.length);
      const lab = qa(root, '.sec-lab'), pl = qa(root, '.plist');
      txt(lab[0], d.sub || ''); if (!d.sub) lab[0].remove();
      if (lab[1]) lab[1].remove(); if (pl[1]) pl[1].remove();
      const V = d.rows.map((r) => +String(r[2]).replace(/[^\d.-]/g, '') || 0), mx = Math.max(...V, 1e-9), long = Math.max(...d.rows.map((r) => String(r[2]).length));
      css(pl[0], { flex: '1 1 0', 'justify-content': 'space-around', 'min-height': '0' });
      rows(qa(pl[0], '.prow'), d.rows.length).forEach((r, i) => {
        css(r, { 'grid-template-columns': 'minmax(0, 1.1fr) minmax(84px, 1.4fr) ' + Math.max(34, long * 8.5) + 'px' });
        txt(q(r, '.nm'), d.rows[i][0] + '. ' + d.rows[i][1]); css(q(r, '.fill'), { width: ((V[i] / mx) * 100).toFixed(1) + '%' }); if (pitch > 50) css(q(r, '.fill').parentElement, { height: Math.min(16, pitch * 0.2).toFixed(0) + 'px' }); txt(q(r, '.pv'), d.rows[i][2]);
      });
    },
    gantt(root, d, it) {
      head(root, d);
      /* 이름이 잘리지 않게 이름 칸을 넓히고, 줄 사이가 넓으면 막대도 굵게 */
      const z = dims(it), nmW = Math.round(Math.max(84, Math.min(z.W * 0.3, 200, Math.max(...d.rows.map((x) => String(x.name).replace(/[A-Za-z0-9\-.\s]/g, '').length * 12.5 + String(x.name).replace(/[^A-Za-z0-9\-.\s]/g, '').length * 7.2)) + 6))), pitch = (z.H - 90) / d.rows.length;
      css(q(root, '.gthead'), { 'margin-left': nmW + 8 + 'px' });
      qa(root, '.gtrow').forEach((r) => css(q(r, '.nm'), { width: nmW + 'px' }));
      if (pitch > 42) qa(root, '.gttrack').forEach((t) => css(t, { height: Math.min(26, pitch * 0.4).toFixed(0) + 'px' }));
      const t0 = d.from, span = d.to - d.from;
      rows(qa(root, '.gthead span'), 5).forEach((s, i) => { const v = t0 + (span * i) / 4; txt(s, String(Math.floor(v) % 24).padStart(2, '0') + ':' + String(Math.round((v % 1) * 60) % 60).padStart(2, '0')); });
      rows(qa(root, '.gtrow'), d.rows.length).forEach((r, i) => {
        const x = d.rows[i];
        txt(q(r, '.nm'), x.name);
        const b = q(r, '.gtbar'); b.className = 'gtbar ' + ({ 완료: 'done', 지연: 'late', 예정: 'wait', 대기: 'wait' }[x.st] || '');
        css(b, { left: (((x.s - t0) / span) * 100).toFixed(1) + '%', width: ((x.len / span) * 100).toFixed(1) + '%' });
        if (d.now > t0 && d.now < d.to) { const e = mk(root, 'i', 'std-now'); css(e, { left: (((d.now - t0) / span) * 100).toFixed(1) + '%' }); css(b.parentElement, { position: 'relative' }); b.parentElement.appendChild(e); }
      });
    },
    /* CCTV 영상 — 표준 패널 틀 안에 화면을 나눠 보여 준다 */
    cctv(root, d, it) {
      head(root, d);
      const z = dims(it), n = d.cams.length, c = n === 1 ? 1 : n === 2 ? (z.W > z.H ? 2 : 1) : n <= 4 ? 2 : 3, b = q(root, '.pbody'), box = mk(root, 'div', 'std-cams');
      b.textContent = '';
      b.style.setProperty('overflow', 'hidden', 'important');
      css(box, { 'grid-template-columns': 'repeat(' + c + ', minmax(0, 1fr))' });
      const day = WEMB2.smp.OPEN(), p = (x) => String(x).padStart(2, '0');
      d.cams.forEach((nm, i) => {
        const f = mk(root, 'div', 'std-cam' + (d.photo ? '' : ' off'));
        if (d.photo) css(f, { 'background-image': 'url(src/drawing/viewer.png)', 'background-size': n > 1 ? ['190%', '240%', '210%', '260%'][i % 4] + ' auto' : 'cover', 'background-position': n > 1 ? ['0% 60%', '100% 40%', '50% 90%', '70% 10%'][i % 4] : 'center' });
        else f.innerHTML = '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 16l27-7 3 11-27 7z"></path><path d="M36 14l6 1-2 7-3-2"></path><path d="M16 26v8a4 4 0 0 1-4 4H6"></path><path d="M6 33v10"></path></svg>';
        const t = mk(root, 'div', 'bar'); t.appendChild(mk(root, 'b', '', nm, 'cm' + i)); t.appendChild(mk(root, 'i', '', d.photo && z.W / c >= 250 ? day.getFullYear() + '-' + p(day.getMonth() + 1) + '-' + p(day.getDate()) + ' ' + p(day.getHours()) + ':' + p(day.getMinutes()) + ':' + p(day.getSeconds()) : '', 'ct' + i));
        if (d.photo) t.appendChild(mk(root, 'em', '', 'LIVE', 'cl' + i));
        f.appendChild(t);
        if (!d.photo) f.appendChild(mk(root, 'span', '', '영상 연결 전', 'cs' + i));
        box.appendChild(f);
      });
      b.appendChild(box);
    },
    weather(root, d, it) {
      head(root, d);
      const z = dims(it), b = q(root, '.pbody'), side = z.W > z.H * 1.15 && z.W > 360, H = z.H - 62, top = mk(root, 'div', 'std-wx');
      b.textContent = '';
      top.innerHTML = '<svg viewBox="0 0 64 64" fill="none" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><g stroke="#f5b301"><circle cx="24" cy="24" r="9"></circle><path d="M24 7v4M7 24h4M12 12l3 3M36 12l-3 3"></path></g><path stroke="currentColor" d="M22 50h24a10 10 0 0 0 1-20 14 14 0 0 0-27 3 9 9 0 0 0 2 17z" fill="var(--bg-surface, #1a1d2b)"></path></svg>';
      const tx = mk(root, 'div', 'tx'); tx.appendChild(mk(root, 'b', '', d.temp, 'wt')); tx.appendChild(mk(root, 'span', '', d.sky, 'ws')); top.appendChild(tx);
      const room = side ? H : H - 108, two = !side && z.W > 440 && room < 8 * 37, list = d.items.slice(0, Math.max(2, Math.floor(room / 37) * (two ? 2 : 1)));
      if (side) { const w = mk(root, 'div', 'std-side'); b.appendChild(w); w.appendChild(top); const l = stats(root, list, 'list'); w.appendChild(l); } else { b.appendChild(top); const l = stats(root, list, 'list'); if (two) l.classList.add('two'); else if (room > list.length * 44) { /* 세로로 긴 칸 — 그림 · 글자를 키우고 줄을 넓힌다 */ const g = Math.min(1.7, room / (list.length * 44)); css(top, { flex: '1 1 0' }); css(q(top, 'svg'), { width: 64 * g + 'px', height: 64 * g + 'px' }); css(q(top, '.tx b'), { 'font-size': (38 * g).toFixed(0) + 'px' }); qa(l, '.r').forEach((r) => css(r, { 'padding-top': Math.min(13, 6 * g) + 'px', 'padding-bottom': Math.min(13, 6 * g) + 'px' })); } }
    },
    flow(root, d) {
      head(root, d);
      const st = qa(root, '.pstage'), wip = qa(root, '.pwip'), box = q(root, '.pflow');
      wip.forEach((w) => w.remove());
      st.slice(1).forEach((x) => x.remove());
      const list = rows([st[0]], d.items.length);
      list.forEach((s, i) => { txt(q(s, '.nm'), (i + 1) + '. ' + d.items[i].name); txt(q(s, '.v'), d.items[i].st); s.className = 'pstage' + (d.items[i].warn ? ' warn' : ''); });
      if (box) css(box, { 'justify-content': 'space-around' });
    },
    /* 디지털 트윈 아래 이벤트 표 — 등급마다 개수, 줄마다 대상 · 시각 · 등급 · 내용 */
    dtev(root, d) {
      txt(q(root, '.dt-loghead h3'), d.title);
      const order = ['위험', '경계', '주의', '경고', '정상'], cnt = order.map((l) => d.rows.filter((r) => lvName(r.lv) === l).length);
      rows(qa(root, '.dt-cnt'), 5).forEach((b, i) => { lead(b, ''); const t = [...b.childNodes].find((x) => x.nodeType === 3); if (t) t.data = String(cnt[i]); css(q(b, 'i'), { background: LVC[order[i]] }); });
      const tb = q(root, '.dt-table'); tb.removeAttribute('id');
      const hd = q(tb, '.dt-th');
      qa(hd, 'span').forEach((s, i) => txt(s, ['등급', '대상', '시각', '상태', '내용', ''][i] || ''));
      const trs = qa(tb, '.dt-tr:not(.dt-th)');
      const base = trs.find((t) => !t.classList.contains('on')) || trs[0];
      trs.forEach((t) => { if (t !== base) t.remove(); });
      const day = (WEMB2.clock && WEMB2.clock.OPEN) || new Date(), p = (n) => String(n).padStart(2, '0'), ds = new Date(day);
      const date = ds.getFullYear() + '-' + p(ds.getMonth() + 1) + '-' + p(ds.getDate());
      rows([base], d.rows.length).forEach((t, i) => {
        const x = d.rows[i], lv = lvName(x.lv), s = [...t.children], m = /^(.*?(?:#\s?\d+|\d+\s?(?:층|호기|호선|번|구역|구간|라인)|구역|구간|[A-Z]{2,}-\d+|[가-힣]\s\d+))(?=\s)/.exec(x.msg);
        t.classList.toggle('on', i === 0);
        const dt0 = q(s[0], '.dt-dot'); css(dt0, { background: LVC[lv] });
        const ob = x.obj && x.msg.startsWith(x.obj) ? x.obj : m ? m[1] : '-';
        txt(s[1], ob);
        txt(s[2], /\d{4}-/.test(x.time) ? x.time : date + ' ' + x.time);
        const tag = q(s[3], '.dt-tag'); tag.className = 'dt-tag' + (lv === '위험' ? ' crit' : ''); txt(tag, lv);
        txt(s[4], ob !== '-' && x.msg.startsWith(ob) ? x.msg.slice(ob.length).trim() : x.msg);
        if (s[5]) s[5].textContent = '';
      });
    },
  };
  function bars(root, list, it) {
    const long = Math.max(...list.map((x) => String(x[0]).length)), vl = Math.max(...list.map((x) => num(x[1], x[3]).length));
    rows(qa(root, '.hbrow'), list.length).forEach((r, i) => {
      css(r, { 'grid-template-columns': Math.max(58, Math.min(150, long * 12.5)) + 'px 1fr ' + Math.max(40, vl * 8) + 'px' });
      txt(q(r, '.nm'), list[i][0]); txt(q(r, '.vv'), num(list[i][1], list[i][3])); css(q(r, '.hbtrack i'), { width: (list[i][2] * 100).toFixed(1) + '%' });
    });
    css(q(root, '.pchart'), { 'justify-content': 'space-around' });
    if (it) { const pitch = (dims(it).H - 70) / list.length; if (pitch > 52) qa(root, '.hbtrack').forEach((t) => css(t, { height: Math.min(22, pitch * 0.26).toFixed(0) + 'px' })); }
  }
  /* 그린 블록에 데이터 입히기(render.sync) */
  function fill(inner, it) {
    const f = it.fill;
    if (!f) return;
    const root = inner.querySelector('[data-std-blk]') || inner.querySelector('[data-node-id]');
    /* 디자인 묶음(app/js/kits.js) — 블록 바깥 뿌리에 kit-<이름> 을 달면 그 템플릿의 틀 · 색 · 글꼴이 입혀진다 */
    if (f.kit && inner.firstElementChild) inner.firstElementChild.classList.add('kit-' + f.kit);
    if (!root || !FN[f.k]) return;
    root.classList.add('std-fill');
    if (f.card) root.classList.add('std-card');
    if (f.glass) root.classList.add('is-glass');
    if (f.k === 'kpi') root.classList.add(f.div ? 'std-div' : 'std-first');
    try { FN[f.k](root, f.d || {}, it); } catch (e) { console.warn('[v2] 표준 블록 채우기', f.k, e); }
  }

  /* ── 짜기 ── */
  /* 말이 없을 때 — 표준 화면 한 장을 그 업종 내용으로 꽉 채운다(KPI 5 + 패널) */
  const FULL = {
    energy: [['kpi', '발전량'], ['kpi', '전력 피크'], ['kpi', '설비 효율'], ['kpi', '탄소 배출량'], ['kpi', '역률'], ['chart', '발전량 추이'], ['chart', '발전기별 출력 막대그래프'], ['status', '설비 상태'], ['gauge', '설비 가동률'], ['gauge', '부하율'], ['gauge', 'ESS 충전율'], ['chart', '용도별 전력 비중'], ['events', '알람'], ['table', '장애 이력'], ['table', '정비 일정'], ['table', '발전기별 출력 순위']],
    factory: [['kpi', '생산량'], ['kpi', '불량률'], ['kpi', '목표 달성률'], ['kpi', '전력 사용량'], ['kpi', '재고'], ['chart', '생산량 추이'], ['chart', '라인별 생산량 막대그래프'], ['status', '라인 상태'], ['gauge', '설비 가동률'], ['gauge', '설비 효율'], ['gauge', '달성률'], ['chart', '불량 유형별 비중'], ['events', '알람'], ['table', '작업 일정'], ['table', '설비별 가동률 순위'], ['table', '장애 이력']],
    it: [['kpi', '거래량'], ['kpi', '응답 시간'], ['kpi', '오류율'], ['kpi', 'TPS'], ['kpi', '접속자 수'], ['chart', '거래량 추이'], ['chart', '채널별 거래량 막대그래프'], ['status', '서버 상태'], ['gauge', 'CPU'], ['gauge', '메모리'], ['gauge', '디스크'], ['chart', '채널별 거래 비중'], ['events', '장애 알람'], ['table', '거래 내역'], ['table', '서버별 CPU 순위'], ['table', '점검 일정']],
    building: [['kpi', '전력 사용량'], ['kpi', '재실 인원'], ['kpi', '실내 온도'], ['kpi', '습도'], ['kpi', '탄소 배출량'], ['chart', '전력 사용량 추이'], ['chart', '층별 전력 사용량 막대그래프'], ['status', '공조 상태'], ['gauge', '재실률'], ['gauge', '냉방 부하율'], ['gauge', '주차 점유율'], ['chart', '용도별 에너지 비중'], ['events', '알람'], ['table', '출입 이력'], ['table', '층별 전력 사용량 순위'], ['table', '점검 일정']],
    logistics: [['kpi', '입고'], ['kpi', '출고'], ['kpi', '재고'], ['kpi', '지연 건수'], ['kpi', '작업자 수'], ['chart', '출고 추이'], ['chart', '센터별 출고 막대그래프'], ['status', '도크 상태'], ['gauge', '적재율'], ['gauge', '도크 사용률'], ['gauge', '출하 달성률'], ['chart', '상품군별 비중'], ['events', '알람'], ['table', '출하 목록'], ['table', '차량별 지연 시간 순위'], ['table', '입고 일정']],
    security: [['kpi', '출입 건수'], ['kpi', '이상 감지 건수'], ['kpi', '방문객 수'], ['kpi', '재실 인원'], ['kpi', '차량 수'], ['chart', '출입 건수 추이'], ['chart', '구역별 감지 건수 막대그래프'], ['status', 'CCTV 상태'], ['gauge', '카메라 가동률'], ['gauge', '저장 용량 사용률'], ['gauge', '출입 승인율'], ['chart', '원인별 이상 비중'], ['events', '보안 이벤트'], ['table', '출입 이력'], ['table', '점검 일정']],
    public: [['kpi', '미세먼지 농도'], ['kpi', '민원 건수'], ['kpi', '에너지 사용량'], ['kpi', '강수량'], ['kpi', '풍속'], ['chart', '에너지 사용량 추이'], ['chart', '구역별 민원 건수 막대그래프'], ['status', '구역 상태'], ['gauge', '처리율'], ['gauge', '저수율'], ['gauge', '가동률'], ['chart', '유형별 민원 비중'], ['events', '알람'], ['table', '민원 목록'], ['table', '점검 일정']],
    '': [['kpi', '가동률'], ['kpi', '전력 사용량'], ['kpi', '생산량'], ['kpi', '온도'], ['kpi', '습도'], ['chart', '전력 사용량 추이'], ['chart', '구역별 사용량 막대그래프'], ['status', '설비 상태'], ['gauge', '가동률'], ['gauge', '부하율'], ['gauge', '사용률'], ['chart', '용도별 사용 비중'], ['events', '알람'], ['table', '장애 이력'], ['table', '점검 일정']],
  };
  const full = (dom, dt) => { const l = FULL[dom] || FULL['']; return dt ? l.filter((x) => x[0] === 'kpi').slice(0, 4).concat(l.filter((x) => /상태$/.test(x[1])), l.filter((x) => x[0] === 'gauge'), l.filter((x) => x[0] === 'chart').slice(0, 2), l.filter((x) => x[0] === 'events'), l.filter((x) => /순위$/.test(x[1])).slice(0, 1)) : l; };
  function settle(a, mode) {
    const all = (a.needs || []).concat(a.defHold || []), def = all.filter((x) => x.def);
    if (!def.length) return;
    const F0 = (FULL[a.dom || ''] || FULL['']).map((x) => x[1]), at = (x) => { const i = F0.indexOf(x.label); return i < 0 ? 99 : i; };
    def.sort((p, q) => at(p) - at(q));
    const own = (a.needs || []).filter((x) => !x.def);
    let keep = def;
    if (mode === 'dt') { const l = full(a.dom || '', true).map((x) => x[1]); keep = def.filter((x) => l.includes(x.label) || x.pos || x.big); }
    if (mode === 'other') { const n = {}, cap = { kpi: 4, chart: 2, status: 1, gauge: 2, events: 1, table: 1 }; keep = def.filter((x) => { n[x.kind] = (n[x.kind] || 0) + 1; return n[x.kind] <= (cap[x.kind] || 1); }); }
    a.needs = keep.concat(own);
    a.defHold = def.filter((x) => !keep.includes(x));
    a.wants = AI().wantsOf(a.needs);
  }
  /* 사진이 공장 내부뿐이라 다른 곳(터널 · 농장 · 병원 …)의 영상 칸은 '연결 전' 으로 비워 둔다 */
  const PHOTO_NO = /터널|도로|고속|교량|농장|스마트팜|온실|양식|축사|박물관|미술관|전시|병원|응급|호텔|학교|대학|캠퍼스|아파트|주차|공항|항만|선박|역사|지하철|버스|매장|(?<!스)마트|쇼핑|카페|식당|사무|오피스|빌딩|은행|도서관|공원|하천|댐|정수|콜센터|데이터|해안|산불|어린이|경기장|공연|콘서트|무대|행사|펌프장|처리장|창고|물류|발전|변전|클린룸|반도체/;
  const PHOTO_OK = /공장|제조|생산|작업장|가공|조립/;
  const MAX2D = 12, MAXDT = 7, MAXK = 6;
  const FLOW = /(공정|작업|처리|생산)?\s?(흐름도|공정도|공정\s?흐름|흐름\s?현황)/;
  const STAGES = { water: ['취수', '응집', '침전', '여과', '소독', '송수'], power: ['연료 공급', '연소', '증기 발생', '터빈', '발전', '송전'], logistics: ['입고', '검수', '보관', '피킹', '포장', '출고'], '': ['자재 투입', '가공', '조립', '검사', '포장'] };
  /* 항목 → 칸. KPI 는 하나씩 카드, 게이지는 6개까지 한 패널 */
  function unitsOf(a, dt) {
    const out = [], ns = a.needs || [];
    ns.filter((n) => n.kind === 'kpi').forEach((n) => {
      if (n.topic) { out.push({ kind: 'kpi', needs: [n] }); return; }
      const D = AI().compData('kpi', [n], a, { w: 600, h: 200 });   /* '핵심 지표' 처럼 이름 없이 — 업종 기본 지표 */
      D.items.forEach((x, i) => out.push({ kind: 'kpi', needs: [n], item: x, part: i }));
    });
    const gs = ns.filter((n) => n.kind === 'gauge');
    [...new Set(gs.map((n) => n.pos || ''))].forEach((p) => { const l = gs.filter((n) => (n.pos || '') === p); for (let i = 0; i < l.length; i += 6) out.push({ kind: 'gauge', needs: l.slice(i, i + 6) }); });
    ns.filter((n) => !/^(kpi|gauge)$/.test(n.kind)).forEach((n) => out.push({ kind: n.kind !== 'asset' ? n.kind : FLOW.test(n.label) && !/배관|계통|망/.test(n.label) ? 'flow' : /cctv|카메라|영상/i.test(n.label) && !/드론|홍보|교육|회의/.test(n.label) ? 'cctv' : /날씨|기상/.test(n.label) && !/지도|위성|레이더/.test(n.label) ? 'weather' : n.kind, needs: [n] }));
    const ps = out.filter((u) => u.kind !== 'kpi'), max = dt ? MAXDT : MAX2D, over = ps.slice(max);
    return { units: out.filter((u) => !over.includes(u)), over };
  }
  const said = (a, u) => a.needs.findIndex((x) => u.needs.includes(x));
  const posOf = (u) => (u.needs.find((x) => x.pos) || {}).pos || '';
  const bigOf = (u) => u.needs.some((x) => x.big);
  const LOAD = { kpi: 0.36, gauge: 0.72, asset: 1.1 };
  const load = (u) => (LOAD[u.kind] || 1) * (bigOf(u) && u.kind !== 'kpi' ? 1.9 : 1);
  /* 칸 모양이 자연스러운가 — 용도마다 알맞은 [가로:세로 최소, 최대, 높이 최소, 최대, 너비 최소, 최대](px) */
  function shapeOf(u) {
    const n = u.needs[0], lb = n.label;
    if (u.kind === 'chart') {
      if (/도넛|원형|파이|비중|구성비|점유/.test(lb)) return [0.95, 2.1, 230, 520, 340, 980];
      if (/(원인|사유|유형)$|가로\s?막대/.test(lb)) return [0.95, 2.3, 230, 520, 380, 1050];
      if (/막대|별\s?비교/.test(lb) || (/[가-힣A-Za-z]별/.test(lb) && !/(월|연도|년도|연|분기|주|일|일자|요일|시간|시간대|분)별|추이|변화|흐름/.test(lb))) return [1.0, 2.4, 230, 540, 380, 1150];
      return [1.25, 4.2, 220, 700, 420, 1900];
    }
    if (u.kind === 'gauge') return u.needs.length === 1 ? [0.55, 2.6, 210, 660, 300, 820] : [u.needs.length * 0.5, u.needs.length * 1.5, 190, 430, u.needs.length * 120, 1500];
    if (u.kind === 'status') return [0.95, 2.8, 230, (n.many || 0) > 12 ? 820 : 620, 400, 1350];
    if (u.kind === 'events') return [0.62, 2.1, 270, 930, 380, 980];
    if (u.kind === 'table') return /순위/.test(lb) ? [0.75, 2.2, 260, 680, 380, 1000] : /일정|계획|스케줄/.test(lb) ? [0.9, 4.2, 240, 600, 420, 1900] : [0.62, 2.4, 270, 930, 400, 1250];
    if (u.kind === 'flow') return [0.7, 1.9, 260, 720, 340, 900];
    if (u.kind === 'cctv') return [1.15, 2.1, 240, 800, 380, 1400];
    if (u.kind === 'weather') return [0.7, 2.4, 200, 420, 300, 820];
    return [0.9, 2.4, 260, 800, 400, 1400];
  }
  const off = (v, lo, hi) => (v < lo ? Math.log(lo / v) : v > hi ? Math.log(v / hi) : 0);
  const odd = (u, w, h) => { const s = shapeOf(u); return off(w / h, s[0], s[1]) + off(h, s[2], s[3]) * 1.3 + off(w, s[4], s[5]) * 1.4; };
  const WT = { cctv: 1.15, weather: 0.72, gauge: 0.74, chart: 1, status: 1.08, events: 1.12, table: 1.12, flow: 1 };
  const CARD = 172;   /* 열 맨 위 숫자 카드 높이 */
  /* 자리를 말하지 않은 패널 2 ~ 6개 — 여러 배치를 만들어 보고 칸 모양이 가장 자연스러운 것을 고른다.
     열 1 ~ 4개(너비 비율 여럿) + 아래 줄(차트 하나를 넓게, 또는 패널 2 ~ 3개를 나란히) */
  function arrange(list, cards, H, W) {
    const m = list.length, gap = 8, half = [1, 1];
    let best = null;
    const ratios = { 1: [[1]], 2: [[1, 1], [1.35, 1], [1, 1.35], [1.8, 1], [1, 1.8], [2.4, 1], [1, 2.4]], 3: [[1, 1, 1], [1.3, 1, 1], [1, 1, 1.3], [1, 1.4, 1]], 4: [[1, 1, 1, 1]] };
    for (let mask = 0; mask < 1 << m; mask++) {
      const F = list.filter((u, i) => mask & (1 << i)), C = list.filter((u, i) => !(mask & (1 << i)));
      if (!C.length || F.length > 3 || (F.length === 1 && !/^(chart|table)$/.test(F[0].kind)) || (F.length && C.length === 1 && cards.length > 1)) continue;
      for (const fh of F.length ? [300, 360, 420, 470] : [0]) {
        const ch = H - (fh ? fh + gap : 0);
        let fs = 0;
        F.forEach((u) => { fs += odd(u, (W - gap * (F.length - 1)) / F.length, fh); });
        if (best && fs >= best.s) continue;
        for (let n = 1; n <= Math.min(4, C.length); n++) {
          const total = Math.pow(n, C.length);
          for (let code = 0; code < total; code++) {
            const g = Array.from({ length: n }, () => []);
            for (let i = 0, x = code; i < C.length; i++) { g[x % n].push(C[i]); x = Math.floor(x / n); }
            if (g.some((l) => !l.length || l.length > 3)) continue;
            /* 숫자 카드는 왼쪽 열부터 하나씩 */
            const kc = g.map((l, i) => cards.filter((c, j) => j % n === i).length);
            const same = g.every((l) => l.length === g[0].length) && g[0].length > 1, rowW = same ? g[0].map((_, r) => g.reduce((p, l) => p + (WT[l[r].kind] || 1), 0) / n) : null;
            for (const ra of ratios[n]) {
              const sum = ra.reduce((p, q2) => p + q2, 0);
              let s = fs + (fh ? 0.04 : 0) + (ra.some((v) => v !== ra[0]) ? 0.03 : 0);
              g.forEach((l, i) => {
                const w = ((W - gap * (n - 1)) * ra[i]) / sum, hh = ch - kc[i] * (CARD + gap) - gap * (l.length - 1), ws = l.map((u, r) => (same ? rowW[r] : WT[u.kind] || 1)), wt = ws.reduce((p, q2) => p + q2, 0);
                l.forEach((u, r) => { s += odd(u, w, (hh * ws[r]) / wt); });
                if (kc[i]) s += off(w, 300, 1000) * 0.6;
              });
              /* 말한 순서대로 — 왼쪽 위에서 오른쪽 아래로 */
              const order = [].concat(...g, F).map((u) => list.indexOf(u));
              for (let i = 0; i < order.length; i++) for (let j = i + 1; j < order.length; j++) if (order[i] > order[j]) s += 0.035;
              if (!best || s < best.s - 1e-9) best = { s, g, F, fh, ra, rowW, n };
            }
          }
        }
      }
    }
    return best;
  }
  /* 칸 나누기 — 표준 2D: 위 KPI 줄 + 열(패널 수에 맞춰 1 ~ 4열), 표준 DT: 위 가운데 KPI 줄 + 양옆 열 + 맨 아래 이벤트 표 */
  function plan(a, U, dt) {
    const by = {}, patch = { gap: 8, pad: dt ? 18 : 22 };
    const ks = U.filter((u) => u.kind === 'kpi'), free = ks.filter((u) => /^$|T/.test(posOf(u))), rest0 = U.filter((u) => !free.includes(u));
    let strip = rest0.length ? free.slice(0, dt ? 5 : MAXK) : [], rest = U.filter((u) => !strip.includes(u));
    /* 2D 에서 큰 숫자가 한두 개뿐이면 긴 줄이 텅 비니 열 맨 위 카드로 */
    const few = !dt && strip.length && strip.length < 3 && !strip.some(posOf);
    if (few) { rest = U.filter((u) => !strip.includes(u)); }
    const cards = few ? strip : [];
    if (few) strip = [];
    if (strip.length) by.strip = strip;
    rest.sort((p, r) => said(a, p) - said(a, r));
    if (dt) {
      let foot = rest.filter((u) => posOf(u) === 'B' && u.kind !== 'kpi').slice(0, 2);
      if (!foot.length) foot = rest.filter((u) => u.kind === 'events' && !posOf(u)).slice(0, 1);
      rest = rest.filter((u) => !foot.includes(u));
      if (foot.length) by.footer = foot;
      by.c0 = []; by.c2 = [];
      const ld = (c) => by[c].reduce((s, u) => s + load(u), 0);
      rest.filter((u) => posOf(u)).forEach((u) => by[posOf(u) === 'R' ? 'c2' : posOf(u) === 'L' ? 'c0' : ld('c0') <= ld('c2') ? 'c0' : 'c2'].push(u));
      rest.filter((u) => !posOf(u)).forEach((u) => by[ld('c0') <= ld('c2') ? 'c0' : 'c2'].push(u));
      ['c0', 'c2'].forEach((c) => { by[c].sort((p, r) => (posOf(p) === 'T' ? 0 : 1) - (posOf(r) === 'T' ? 0 : 1) || said(a, p) - said(a, r)); if (!by[c].length) delete by[c]; });
      const fc = foot.length === 1 && foot[0].kind === 'events' ? (foot[0].needs[0].count || 5) : 0;
      Object.assign(patch, { header: 56, top: 95, wideFoot: 1, stripMid: 1, cols: [1, 2.4, 1], strip: strip.length ? (strip.some(bigOf) ? 178 : 138) : 0, footer: foot.length ? (fc ? 84 + 30 * Math.max(5, Math.min(10, fc)) : 270) : 0 });
      return { key: foot.length ? 'dtb' : by.c2 ? 'dt3' : by.c0 ? 'dtl' : 'dt3', by, patch };
    }
    Object.assign(patch, { header: 52, top: 14 });
    let foot = rest.filter((u) => posOf(u) === 'B').slice(0, 4);
    if (foot.length === rest.length) foot = [];
    rest = rest.filter((u) => !foot.includes(u));
    if (foot.length) { by.footer = foot; patch.footer = 290; }
    const top = rest.filter((u) => posOf(u) === 'T'), solos = rest.filter((u) => u.solo && !/^[LRC]$/.test(posOf(u)));
    rest = rest.filter((u) => !solos.includes(u));
    const L = rest.filter((u) => posOf(u) === 'L'), R = rest.filter((u) => posOf(u) === 'R'), C = rest.filter((u) => posOf(u) === 'C');
    let cols;
    if (L.length || R.length || C.length) {
      const mid = rest.filter((u) => !L.includes(u) && !R.includes(u)), sets = [];
      const own = (l) => l.filter((u) => u.solo).forEach((u) => { if (l.length > 1) { l.splice(l.indexOf(u), 1); sets.push([[u], 1]); } });
      if (L.length) { own(L); sets.push([L, L.some(bigOf) && !mid.length ? 2 : 1]); }
      const nm = mid.length > 3 ? Math.max(1, C.length && !L.length && !R.length ? 3 : Math.min(Math.ceil(mid.length / 3), 4 - (L.length ? 1 : 0) - (R.length ? 1 : 0))) : 1;
      if (nm > 1) {
        /* 나머지가 넷 이상 — 가운데를 여러 열로 나눈다(한 열에 몰려 납작해지지 않게). 왼쪽 · 오른쪽 열도 덜 찼으면 그 아래에 */
        const g = Array.from({ length: nm }, () => []), home = C.length && !L.length ? Math.min(1, nm - 1) : 0, ld = (l) => l.reduce((s, u) => s + load(u), 0);
        C.forEach((u) => g[home].push(u));
        mid.filter((u) => !C.includes(u)).forEach((u) => { const c = g.concat([L, R].filter((l) => l.length && l.length < 3 && !l.some((z) => bigOf(z) || z.solo))); c.sort((p, r) => ld(p) - ld(r) || c.indexOf(p) - c.indexOf(r)); c[0].push(u); });
        g.filter((l) => l.length).forEach((l) => sets.push([l, l.some(bigOf) ? 1.6 : 1]));
      } else if (mid.length) sets.push([mid, mid.some(bigOf) || (L.length && R.length) ? (mid.length > 3 ? 1.6 : 2) : 1]);
      if (R.length) { sets.push([R, R.some(bigOf) && !mid.length ? 2 : 1]); own(R); }
      sets.forEach((s, i) => { by['c' + i] = s[0]; });
      cols = sets.map((s) => s[1]);
      if (cols.length === 1) cols = [1];
    } else {
      const m = rest.length, kOnly = rest.length && rest.every((u) => u.kind === 'kpi');
      let n = kOnly ? Math.min(m, m <= 4 ? Math.max(1, m > 3 ? 2 : m) : 3) : m <= 1 ? 1 : m <= 2 ? 2 : m === 3 ? 3 : m === 4 ? (a.where === 'ops' ? 4 : 2) : m <= 6 ? 3 : 4;
      const bg = rest.find((u) => bigOf(u) && u.kind !== 'kpi');
      cols = Array.from({ length: n }, () => 1);
      const ids = cols.map((v, i) => 'c' + i);
      ids.forEach((c) => { by[c] = []; });
      let list = rest;
      const free2 = m >= 2 && m <= 6 && !bg && !kOnly && !foot.length && !top.length && !solos.length && rest.every((u) => u.kind !== 'asset') && !(a.where === 'ops' && m === 4);
      const AR = free2 ? arrange(rest, cards, 1080 - 52 - 14 - 22 - (strip.length ? 124 * 1.22 + 8 : 0), 1920 - 44) : null;
      if (AR) {
        Object.keys(by).forEach((c) => { if (/^c/.test(c)) delete by[c]; });
        cols = AR.ra.slice();
        AR.g.forEach((l, i) => { by['c' + i] = l; l.forEach((u, r) => { u.fw = AR.rowW ? AR.rowW[r] : WT[u.kind] || 1; }); });
        if (AR.F.length) { by.footer = AR.F; patch.footer = AR.fh; }
        ids.length = 0;
        list = [];
      } else if (bg && m >= 2) {
        /* '크게' 라고 한 칸 — 가운데(2열이면 왼쪽) 넓은 열을 혼자 쓴다 */
        /* 큰 칸 옆의 둘 — 좌우로 나눌지, 오른쪽에 위아래로 쌓을지 칸 모양이 나은 쪽으로 */
        const os = rest.filter((u) => u !== bg), wide = (1876 - 16) / 4, side2 = (1876 - 8) / 3, stackIt = os.length === 2 && os.reduce((p, u) => p + odd(u, side2, 492), 0) < os.reduce((p, u) => p + odd(u, wide, 992), 0);
        n = stackIt || rest.some((u) => u.kind === 'asset' && u !== bg) ? 2 : Math.min(3, m); cols = n === 2 ? [2, 1] : [1, 2, 1];
        ids.length = 0; Object.keys(by).forEach((c) => { if (/^c/.test(c)) delete by[c]; });
        cols.forEach((v, i) => { ids.push('c' + i); by['c' + i] = []; });
        const home = n === 2 ? 'c0' : 'c1';
        by[home].push(bg);
        list = rest.filter((u) => u !== bg);
        ids.splice(ids.indexOf(home), 1);
      }
      const ld = (c) => by[c].reduce((s, u) => s + load(u), 0);
      list.forEach((u) => by[ids.slice().sort((p, r) => ld(p) - ld(r) || ids.indexOf(p) - ids.indexOf(r))[0]].push(u));
    }
    solos.forEach((u) => { const k = Object.keys(by).filter((c) => /^c\d/.test(c)).length; by['c' + k] = [u]; cols[k] = 1; });
    /* '위' 라고 한 패널은 열 맨 위로 */
    Object.keys(by).forEach((c) => { if (/^c\d/.test(c)) by[c].sort((p, r) => (top.includes(p) ? 0 : 1) - (top.includes(r) ? 0 : 1) || (p.kind === 'kpi' ? 0 : 1) - (r.kind === 'kpi' ? 0 : 1) || 0); });
    Object.keys(by).forEach((c) => { if (/^c\d/.test(c) && !by[c].length) delete by[c]; });
    /* 열이 하나뿐이면 큰 숫자 카드만의 열을 옆에 세운다(패널이 왼쪽이라고 했으면 오른쪽에) */
    const lone = Object.keys(by).filter((c) => /^c\d/.test(c) && by[c].length);
    if (cards.length && lone.length === 1 && !(rest.length && rest.every((u) => u.fw)) && (cards.length > 1 || by[lone[0]].some((u) => u.kind === 'asset') || posOf(by[lone[0]][0]))) {
      const p = by[lone[0]], right = p.every((u) => posOf(u) === 'L');
      delete by[lone[0]];
      by[right ? 'c0' : 'c1'] = p; by[right ? 'c1' : 'c0'] = cards.slice();
      const kb = cards.some(bigOf) && !by[right ? 'c0' : 'c1'].some((u) => bigOf(u) || u.kind === 'asset') ? 1.3 : 0;
      cols = kb ? (right ? [1, kb] : [kb, 1]) : right ? [2.6, 1] : [1, 2.6];
      cards.length = 0;
    }
    const auto = rest.length && rest.every((u) => u.fw);
    if (auto && cards.length) { const cs0 = Object.keys(by).filter((c) => /^c\d/.test(c)).sort(); cards.forEach((u, i) => { by[cs0[i % cs0.length]].splice(by[cs0[i % cs0.length]].filter((z) => z.kind === 'kpi').length, 0, u); }); cards.length = 0; }
    cards.forEach((u, i) => { const cs = Object.keys(by).filter((c) => /^c\d/.test(c) && by[c].length && !by[c].some((z) => z.solo)).sort((x, y) => (by[x].filter((z) => z.kind === 'kpi').length - by[y].filter((z) => z.kind === 'kpi').length) || x.localeCompare(y)); (by[cs[0]] = by[cs[0]] || []).unshift(u); });
    const live = Object.keys(by).filter((c) => /^c\d/.test(c)).sort();
    if (live.length < cols.length) { const nb = {}; cols = live.map((c, i) => { nb['c' + i] = by[c]; return cols[+c.slice(1)]; }); live.forEach((c) => delete by[c]); Object.assign(by, nb); }
    /* 두 열인데 한쪽이 게이지 하나뿐이면 그 열을 좁힌다(고리만 덩그러니 남지 않게) */
    if (cols.length === 2 && cols[0] === cols[1]) ['c0', 'c1'].forEach((c, i) => { const o = by[i ? 'c0' : 'c1'] || []; if ((by[c] || []).length === 1 && by[c][0].kind === 'gauge' && o.some((u) => u.kind !== 'gauge' && u.kind !== 'kpi')) cols[i] = 0.55; });
    patch.cols = cols;
    if (strip.length) patch.strip = strip.some(bigOf) ? 168 : 124;
    return { key: foot.length ? 'h3f' : cols.length >= 4 ? 'h4' : cols.length === 3 ? 'h3' : 'h2', by, patch };
  }
  /* 칸 하나에 어느 표준 블록을 쓰나 → { k, d } (k 채우는 법 = REF 열쇠) */
  function pickFill(u, a, box, ctx) {
    const n = u.needs[0], lb = n.label, all = a.needs, A = AI();
    if (u.kind === 'kpi' && n.wx) return { k: 'kpi', d: { label: AI().titleOf(n, all), value: '5', unit: '℃ · 구름 조금', delta: '', prevName: '', prev: '' } };
    if (u.kind === 'kpi') {
      const x = u.item || A.compData('kpi', [n], a, { w: 400, h: 160 }).items[0], sb = x.sub || [];
      return { k: 'kpi', d: { label: x.label, value: x.value, unit: x.unit, delta: x.delta, good: x.good, prevName: sb[0] || '어제', prev: sb[1] || '', trend: x.trend || null, hs: x.hs, tl: x.tl, dec: x.dec } };
    }
    if (u.kind === 'gauge') {
      const named = u.needs.filter((x) => x.topic);
      const items = named.length ? [].concat(...Array.from({ length: Math.ceil(named.length / 4) }, (_, i) => A.compData('gauge', named.slice(i * 4, i * 4 + 4), a, box).items)) : A.compData('gauge', [n], a, box).items;
      const plain = u.needs.find((x) => !x.topic);
      const tail = (/(가동률|사용률|점유율|부하율|효율|달성률|충전율|적재율)$/.exec(items[0].label) || [])[1];
      return { k: 'gauge', d: { title: plain ? A.titleOf(plain, all) : items.length === 1 ? items[0].label : tail && items.every((x) => x.label.endsWith(tail)) ? tail : items.map((x) => x.label).join(' · '), items } };
    }
    if (u.kind === 'flow') {
      const s = STAGES[a.site] || STAGES[a.dom] || (a.dom === 'energy' ? STAGES.power : STAGES['']);
      return { k: 'flow', d: { title: lb, items: s.map((x, i) => ({ name: x, st: i === 2 ? '지연' : i === s.length - 1 ? '대기' : '진행 중', warn: i === 2 })) } };
    }
    if (u.kind === 'cctv') {
      const S = WEMB2.smp, sp = S.spots(a), N = Math.max(1, Math.min(9, n.many || 1));
      return { k: 'cctv', d: { title: A.titleOf(n, all), photo: !PHOTO_NO.test(S.ctxOf(a)) && (PHOTO_OK.test(S.ctxOf(a)) || a.dom === 'factory' || (!a.dom && !S.siteText(a).trim())) ? 1 : 0, cams: Array.from({ length: N }, (_, i) => 'CCTV-' + String(i + 1).padStart(2, '0') + ' ' + sp[i % sp.length]) } };
    }
    if (u.kind === 'weather') return { k: 'weather', d: { title: A.titleOf(n, all), temp: '5℃', sky: '구름 조금', items: [['체감 온도', '2℃'], ['습도', '58%'], ['바람', '서남 3.6 m/s'], ['강수량', '0 mm'], ['기압', '1,021 hPa'], ['시정', '10 km'], ['초미세먼지', '18 ㎍/㎥'], ['일몰', '17:14']] } };
    if (u.kind === 'chart') {
      const D = A.compData('chart', [n], a, Object.assign({ fine: 1 }, box)), c = D.chart, d = { title: D.title, chart: { labels: c.labels, series: c.series.map((s) => ({ name: s.name, values: s.values })) }, unit: D.unit || '', dec: D.dec || 0, sum: D.sum ? 1 : 0, total: D.total };
      const time = /^\d\d:00$|^\d+월$|^\d+\/\d+$|^[월화수목금토일]$|^\d+주$|년$|분기$/.test(String(c.labels[0]));
      let k = c.type;
      if (k === 'bar' || k === 'hbar') k = !time && /목표|계획\s?대비|달성/.test(lb) ? 'goal' : !time && (c.type === 'hbar' || /원인|유형|사유|종류/.test(lb)) ? 'hbar' : time && c.series.length > 1 ? 'pair' : 'bar';
      if (k === 'area') { const solar = /일사|태양광/.test(lb); k = !solar && (ctx.trend || 0) % 2 === 0 ? 'line' : 'area'; ctx.trend = (ctx.trend || 0) + 1; }
      if (!FN[k]) k = 'line';
      return { k, d };
    }
    if (u.kind === 'status') {
      if (/주간|일별|요일|7일|일주일/.test(lb)) {
        const D = A.compData('status', [Object.assign({}, n, { label: lb.replace(/주간|일별|요일별|요일|7일|일주일/g, '').trim() || '설비 상태' })], a, { w: 460, h: 300 });
        const t0 = new Date((WEMB2.clock && WEMB2.clock.OPEN) || Date.now()), days = Array.from({ length: 6 }, (_, i) => { const x = new Date(t0.getTime() - (5 - i) * 864e5); return String(x.getMonth() + 1).padStart(2, '0') + '/' + String(x.getDate()).padStart(2, '0'); });
        return { k: 'heat', d: { title: A.titleOf(n, all), corner: '구분', days, items: D.items.slice(0, 6).map((x, i) => ({ name: x.name, bad: i === 1 ? [5] : i === 3 ? [2] : [] })) } };
      }
      return { k: 'status', d: A.compData('status', [n], a, { w: box.w, h: Math.min(box.h, 520) }) };
    }
    if (u.kind === 'events') {
      if (ctx.foot) return { k: 'dtev', d: A.compData('events', [n], a, { w: box.w, h: 57 + Math.floor((box.h - 81) / 30) * (n.count ? 40 : 52) }) };
      return { k: 'events', d: A.compData('events', [n], a, { w: box.w, h: 57 + Math.max(0, box.h - 56) * (n.count ? 40 : 52) / (n.count ? 41 : 48.6) }) };
    }
    if (u.kind === 'table') {
      const D = A.compData('table', [n], a, { w: box.w, h: 101 + Math.max(0, box.h - 92) * (n.count ? 40 : 46) / 35.6 });
      if (D.cols[0] === '순위') return { k: 'rank', d: { title: D.title, sub: D.cols[2], rows: D.rows.slice(0, Math.max(3, Math.min(n.count || 10, Math.floor((box.h - 80) / 26)))) } };
      if (D.cols[0] === '시작' && D.cols[2] === '진행') {
        const N = Math.max(3, Math.min(8, D.rows.length)), hm = (s) => { const [h, mi] = s.split(':').map(Number); return h + mi / 60; };
        const t = WEMB2.smp.OPEN(), clk = t.getHours() + t.getMinutes() / 60, r = WEMB2.smp.rng('len' + D.title);
        let last = -1;
        const rs = D.rows.slice(0, N).map((x) => { let s = hm(x[0]); if (s < last) s += 24; last = s; return { name: x[1], s, st: x[2], len: 0.5 + Math.round(r() * 3) * 0.5 }; });
        const now = clk < rs[0].s ? clk + 24 : clk;
        rs.forEach((x) => { if (x.st === '완료') x.len = Math.max(0.35, Math.min(x.len, now - x.s - 0.1)); else if (/진행/.test(x.st)) x.len = Math.max(x.len, now - x.s + 0.4); });
        const from = Math.floor(rs[0].s), span = Math.ceil((Math.max(...rs.map((x) => x.s + x.len)) - from) / 2) * 2;
        return { k: 'gantt', d: { title: D.title, rows: rs, from, to: from + span, now } };
      }
      return { k: 'table', d: D };
    }
    return null;
  }
  /* 엑셀 표 붙여넣기 — 표준 블록도 부품처럼 값만 갈아 끼운다(모양은 그대로) */
  const PASTE = { table: '표', events: '알람 목록', dtev: '이벤트 표', status: '설비 목록', gauge: '게이지 값', kpi: '숫자', rank: '순위', line: '차트', area: '차트', bar: '차트', pair: '차트', donut: '차트', hbar: '차트', goal: '차트' };
  const PK = { dtev: 'events', rank: 'table', line: 'chart', area: 'chart', bar: 'chart', pair: 'chart', donut: 'chart', hbar: 'chart', goal: 'chart' };
  function pasteRows(it, text) {
    const k = it.fill && it.fill.k, C = WEMB2.comps, d = (it.fill && it.fill.d) || {};
    if (!PASTE[k]) return false;
    let nd = null;
    if (k === 'kpi') {
      const r = C.fromRows('kpi', text, { items: [d] }), x = r && r.items && r.items[0];
      if (x) nd = Object.assign({}, d, { label: x.label || d.label, value: x.value, unit: x.unit != null && x.unit !== '' ? x.unit : d.unit, delta: x.delta || '', good: null, prev: '', trend: null });
    } else if (k === 'rank') {
      const r = C.fromRows('table', text, { cols: [], rows: [] });
      if (r) {
        const R = r.rows.map((x) => x.filter((c) => String(c).trim() !== '')).filter((x) => x.length > 1).map((x) => (x.length > 2 && /^\d{1,2}$/.test(x[0]) ? x.slice(1) : x)).map((x) => [x[0], x[x.length - 1]]).sort((p, q) => (parseFloat(String(q[1]).replace(/,/g, '')) || 0) - (parseFloat(String(p[1]).replace(/,/g, '')) || 0));
        const named = r.cols.length && !/^열 \d/.test(r.cols[r.cols.length - 1]) ? r.cols[r.cols.length - 1] : d.sub;
        if (R.length) nd = Object.assign({}, d, { sub: named, rows: R.map((x, i) => [String(i + 1), x[0], x[1]]) });
      }
    } else if (PK[k] === 'chart') {
      const r = C.fromRows('chart', text, { chart: { labels: [], series: [] } });
      if (r && r.chart && r.chart.labels.length) {
        const vs = [].concat(...r.chart.series.map((s) => s.values)), dec = Math.max(0, ...vs.map((v) => (String(v).split('.')[1] || '').length));
        nd = Object.assign({}, d, { chart: { labels: r.chart.labels, series: r.chart.series.map((s) => ({ name: s.name, values: s.values })) }, dec: Math.min(2, dec), sum: 0, total: null });
      }
    } else nd = C.fromRows(PK[k] || k, text, d);
    if (!nd) return false;
    it.fill = Object.assign({}, it.fill, { d: nd });
    return PASTE[k];
  }
  const geo = (E, it) => E.geoOf(it);
  /* 표준 블록 항목 만들기 — 자리(칸)는 comp 자리표를 물려받는다 */
  function put(E, old, ref, f) {
    const s = ST().get(ref);
    const it = { id: WEMB2.store.uid('it'), t: 'stock', ref, x: old.x, y: old.y, w: old.w, h: old.h, nw: s.w, nh: s.h, flex: 1, edits: {}, fill: f, slot: old.slot, so: old.so };
    if (old.fh) it.fh = old.fh;
    if (old.mh) it.mh = old.mh;
    const rk = WEMB2.panels && WEMB2.panels.repKindOf ? WEMB2.panels.repKindOf(old) : old.kind;
    if (rk) it.rk = rk;
    E.items.splice(E.items.indexOf(old), 1, it);
    return it;
  }
  /* 글자가 칸 밖으로 잘리지 않았나 */
  function fits(el) {
    const R = el.getBoundingClientRect();
    return ![...el.querySelectorAll('.lab, .val, .ph h3, .mini, .atile .ln, .atile .stt, .hbrow .vv, .prow .pv, .dleg .row, .badge, .gtrow .nm')].some((n) => {
      const r = n.getBoundingClientRect();
      if (!r.width) return false;
      return r.bottom > R.bottom + 3 || r.right > R.right + 3 || r.top < R.top - 3 || (/H3/.test(n.tagName) && n.scrollWidth > n.clientWidth + 2) || (n.classList.contains('val') && n.scrollWidth > n.clientWidth + 2);
    });
  }
  const short = (s) => String(s).replace(/\s?(상태|현황|추이|목록|이력|알람|알림)$/, '').trim().slice(0, 7) || String(s).slice(0, 7);

  async function build(E, a, opts, H) {
    const mark = opts.mark !== undefined ? opts.mark : E.histMark ? E.histMark() : null;
    const drop = opts.drop || [];
    const dt = a.screen === 'dt';
    const prevBrief = E.P.brief;
    /* 디자인 — 고객 말에 가장 맞는 템플릿 하나(kits.choose). 헤더 · 배경 · 패널 틀 · 색 · 3D 장면을 모두 그 템플릿 것으로 맞춘다 */
    const KS = WEMB2.kits, kc = KS ? KS.choose(a) : { k: 'standard', why: [] }, kit = kc.k, KD = (KS && KS.K[kit]) || { std: 1, theme: 'dark' }, mine = !KD.std;
    a.lib = kit;
    a.libs = Object.assign({}, a.libs, { [a.screen]: kit });
    if (a.defaulted) { a.defHold = []; a.needs = full(a.dom || '', dt).map(([k, lb]) => Object.assign(AI().mkNeed(k, lb), { def: 1 })); if (dt) a.defHold = full(a.dom || '', false).filter((x) => !a.needs.some((y) => y.label === x[1])).map(([k, lb]) => Object.assign(AI().mkNeed(k, lb), { def: 1 })); a.wants = AI().wantsOf(a.needs); } else settle(a, dt ? 'dt' : 'std2');
    const UO = unitsOf(a, dt), report = [], ok = [];
    for (const u of UO.units) {
      if (u.kind !== 'asset') { ok.push(u); continue; }
      const dx = drop.find((x) => x.label === u.needs[0].label);
      if (dx) { report.push(dx); continue; }
      const fa = await H.fitsOf('standard', u, { w: 460, h: 300 }, {});
      if (!fa.length) { report.push({ label: u.needs[0].label, ok: false, why: H.nearWhy(u.needs[0].topic) }); continue; }
      if ((opts.solo || []).includes(u.needs[0].label)) u.solo = 1;
      ok.push(u);
    }
    if (!ok.length) return { none: true, report, lib: 'standard', libName: ST().LIB_NAMES.standard, ans: a, basic: [], other: [], n: 0, keep: 0 };
    UO.over.forEach((u) => u.needs.forEach((x) => report.push({ label: x.label, ok: false, why: '한 화면에 다 들어가지 않아요. 새 화면에서 말해 주세요' })));
    const P = plan(a, ok, dt);
    E.page.items = [];
    delete E.page.layout;
    E.page.noStart = 1;
    E.page.brief = a; E.P.brief = a;
    /* 밝기 — 말한 것 > 2D ↔ 3D 로 바꿀 때는 지금 밝기 그대로(a.swap) > 그 템플릿의 원래 밝기 */
    const theme = a.theme || (a.swap && a.th0) || KD.theme || 'dark';
    delete a.swap;
    a.th0 = theme;
    if (theme !== E.P.theme) { E.P.theme = theme; E.P.pages.forEach((pg) => pg.items.forEach((i) => { delete i.theme; })); }
    const g = { skin: null };
    if (a.co || a.sys) { const b = Object.assign({}, (E.P.globals || {}).brand); if (a.co) b.name = a.co; if (a.sys) b.system = a.sys; g.brand = b; }
    if (a.color !== undefined) g.primary = a.color || null; else if (prevBrief && prevBrief.autoColor) g.primary = null;
    delete a.autoColor;
    E.setGlobals(g, true);
    const name = a.sys || a.place || (a.defaulted ? (M().DOM_NAME[a.dom] || '통합') + ' 관제' : a.needs[0].label);
    if (/^(새 화면|화면 \d+)$/.test(E.page.name) || opts.rename) E.page.name = name;
    const kinds = {};
    Object.keys(P.by).forEach((c) => { kinds[c] = P.by[c].map((u) => (/^(asset|flow|cctv|weather)$/.test(u.kind) ? 'panel' : u.kind)); });
    E.applyFrame(P.key, { kinds, patch: P.patch, quiet: true });
    /* 그 템플릿 헤더 높이만큼 헤더 칸을 */
    const hH = mine && KD.hdr ? Math.round((KD.hdr.h * E.BW) / KD.hdr.w) : 0;
    if (hH) { E.page.layout.header = hH; E.draw(); }
    /* 자리표(comp) → 칸 */
    const at = [];
    Object.keys(P.by).forEach((sid) => E.items.filter((i) => i.slot === sid).sort((x, y) => x.so - y.so).forEach((i, j) => {
      const u = P.by[sid][j];
      if (!u) return;
      if (sid === 'strip') i.fh = bigOf(u) && !P.by.strip.every(bigOf) ? 1.5 : 1;
      else if (sid === 'footer') i.fh = 1;
      else i.fh = u.kind === 'kpi' ? Math.max(bigOf(u) ? 0.62 : P.patch.cols && P.patch.cols.length === 1 ? 0.22 : P.by[sid].length === 2 && P.by[sid].some((z) => z.kind === 'gauge' && !bigOf(z)) && Object.keys(P.by).some((c) => c !== sid && /^c\d/.test(c) && P.by[c].some((z) => z.kind === 'kpi')) ? 0.26 : 0.36, (() => { const pw = P.by[sid].filter((z) => z.kind !== 'kpi').reduce((s, z) => s + (bigOf(z) ? 2 : z.kind === 'gauge' ? 0.72 : 1), 0); return pw && !dt ? ((bigOf(u) ? 160 : 136) * pw) / (940 - 140 * P.by[sid].filter((z) => z.kind === 'kpi').length) : 0; })()) : bigOf(u) ? 2 : u.kind === 'gauge' ? 0.72 : 1;
      at.push([i.id, u, sid]);
    }));
    /* 열 맨 위 숫자 카드는 알맞은 높이로(늘어나지 않게), 디지털 트윈 옆 패널은 내용만큼만(남는 자리는 3D 장면이 보인다) */
    if (!dt) LY().slots(E.page.layout, E.BW, E.BH).filter((x) => LY().isCol(x.id)).forEach((sl) => {
      const l = at.filter((e) => e[2] === sl.id), ks = l.filter((e) => e[1].kind === 'kpi'), ps = l.filter((e) => e[1].kind !== 'kpi');
      ps.forEach((e) => { if (e[1].fw) E.byId(e[0]).fh = e[1].fw; });
      if (!ks.length || !ps.length) return;
      const gap = +E.page.layout.gap || 0, room = sl.h - gap * (l.length - 1), want = ks.map((e) => (bigOf(e[1]) ? (ps.length > 1 ? 216 : 260) : CARD)), tot = want.reduce((p, v) => p + v, 0), pw = ps.reduce((p, e) => p + (+E.byId(e[0]).fh || 1), 0);
      if (tot < room * 0.6) ks.forEach((e, i) => { E.byId(e[0]).fh = (want[i] * pw) / (room - tot); });
    });
    else {
      const MH = { gauge: (u) => (u.needs.length > 2 ? 300 : 330), chart: () => 320, status: (u) => 96 + 84 * Math.ceil(((u.needs[0].many || 8)) / 2), events: () => 470, table: () => 470, flow: () => 420, cctv: (u) => ((u.needs[0].many || 1) > 2 ? 420 : 280), weather: () => 340 };
      at.forEach(([id, u, sid]) => { if (/^c\d/.test(sid) && u.kind !== 'kpi' && MH[u.kind] && !bigOf(u)) E.byId(id).mh = Math.min(560, MH[u.kind](u)); else if (/^cd/.test(sid) && u.kind === 'chart' && bigOf(u)) E.byId(id).mh = 560; });
      at.forEach(([id, u, sid]) => { if (/^c\d/.test(sid) && u.kind === 'kpi' && !bigOf(u)) E.byId(id).mh = 150; });
    }
    /* 3D 장면 · 아래 이벤트 표 · 보기 단추 — 디지털 트윈 표준 화면에서 잘라 온다 */
    const refs = [REF.hdr, REF.dthdr].concat(Object.values(REF).filter((r) => /^std_/.test(r)));
    await ST().ready(refs.map((r) => ST().get(r)).filter(Boolean));
    let sceneHide = [];
    if (dt) { await ST().ready(ST().get('scr:stddt')); sceneHide = await E.stdParts('scr:stddt'); }
    E.draw();
    const unitOf = new Map(), ctx = {};
    const used = [];
    let foreign = false, n = 0;
    /* 영상 · 지도처럼 표준 템플릿에 없는 것 — 다른 템플릿 블록을 빌려 온다 */
    for (const [id, u] of at) {
      if (u.kind !== 'asset') continue;
      const it = E.byId(id), box = geo(E, it), tries = (await H.fitsOf('standard', u, box, { not: used })).slice(0, 6);
      let done = null, cur = it;
      for (const c of tries) {
        await ST().ready(c.i);
        done = H.swapIn(E, cur, c.i.id);
        if (done && !H.naturalAsset(E, done, box)) { E.rep = done; E.replaceWith('comp:panel', { quiet: true, batch: true }); done = null; }
        if (done) break;
        cur = E.byId(E.rep) || cur;
      }
      /* 다른 칸 위에 얹어서 안 맞으면 제 열을 주고 다시 짠다 — 그래도 안 되면 뺀다 */
      if (!done && !u.solo && !dt) { E.endReplace(); return build(E, a, Object.assign({}, opts, { mark, solo: (opts.solo || []).concat(u.needs[0].label) }), H); }
      if (!done && /날씨|기상/.test(u.needs[0].label)) { const lb0 = u.needs[0].label; a.needs.forEach((x) => { if (x.label === lb0) { x.kind = 'kpi'; x.wx = 1; } }); E.endReplace(); return build(E, a, Object.assign({}, opts, { mark }), H); }
      if (!done) { E.endReplace(); return build(E, a, Object.assign({}, opts, { mark, drop: drop.concat({ label: u.needs[0].label, ok: false, why: '가진 블록이 이 칸에 맞지 않아 넣지 못했어요' }) }), H); }
      const x = E.byId(done), sx = ST().get(x.ref);
      if (sx.lib !== kit) { u.otherLib = ST().LIB_NAMES[sx.lib] || sx.lib; delete x.theme; foreign = true; }
      used.push(x.ref);
      unitOf.set(done, u);
      n++;
      if (!H.visText(H.itemEl(E, done)).includes(u.needs[0].label)) H.retitle(E, done, AI().titleOf(u.needs[0], a.needs), true);
    }
    /* 영상 · 지도만 든 열 — 먼저 패널이 둘 이상인 다른 열에서 하나를 데려와 밑에 놓는다 */
    if (!dt) LY().slots(E.page.layout, E.BW, E.BH).filter((x) => LY().isCol(x.id)).forEach((sl) => {
      const inCol = E.items.filter((i) => i.slot === sl.id && !i.hide), v = inCol.length === 1 && inCol[0].t === 'stock' && geo(E, inCol[0]);
      if (!v || v.h / sl.h >= 0.74) return;
      const can = at.map(([id, u]) => [E.byId(id), u]).filter(([i, u]) => i && i.t === 'comp' && u.kind !== 'kpi' && u.kind !== 'asset' && !posOf(u) && /^c\d/.test(i.slot) && i.slot !== sl.id);
      let cand = can.filter(([i]) => E.items.filter((z) => z.slot === i.slot && !z.hide).length > 1), solo = false;
      /* 다른 열도 모두 패널 하나씩이면 하나를 밑으로 데려오고 그 열은 없앤다 */
      if (!cand.length && (E.page.layout.cols || []).length >= 3 && !at.some(([, u]) => posOf(u))) { cand = can; solo = true; }
      if (!cand.length) return;
      const [mv] = cand.sort((p, r) => load(p[1]) - load(r[1]) || said(a, r[1]) - said(a, p[1]))[0];
      const from = mv.slot, L0 = E.page.layout;
      mv.slot = sl.id; mv.so = 99;
      /* 떠난 열에 큰 숫자 카드만 남으면 카드를 옆 열 맨 위로 옮기고 그 열은 없앤다(영상 열 폭은 그대로) */
      const left = E.items.filter((z) => z.slot === from && !z.hide), other = (L0.cols || []).map((v2, i) => 'c' + i).filter((c) => c !== from && c !== sl.id && E.items.some((z) => z.slot === c && !z.hide && z.t === 'comp' && z.kind !== 'kpi'));
      const onlyK = left.length && left.every((z) => { const e = at.find(([id]) => id === z.id); return e && e[1].kind === 'kpi'; });
      if ((onlyK && other.length) || (solo && !left.length)) {
        left.forEach((z) => { z.slot = other[0]; });
        const kk = E.items.filter((z) => z.slot === other[0]).map((z) => [z, (at.find(([id]) => id === z.id) || [])[1]]).filter((x) => x[1] && x[1].kind === 'kpi').sort((x, y) => said(a, x[1]) - said(a, y[1]));
        kk.forEach(([z], i) => { z.so = -20 + i; });
        const all = LY().slots(L0, E.BW, E.BH).filter((x) => LY().isCol(x.id)), gone = +from.slice(1), keepW = sl.w, free = all.reduce((p, x) => p + x.w, 0) + (+L0.gap || 0) - keepW, rest = all.filter((x) => x.id !== from && x.id !== sl.id).reduce((p, x) => p + x.w, 0);
        L0.cols = all.filter((x) => x.id !== from).map((x) => +((x.id === sl.id ? keepW : (x.w * free) / rest) / 100).toFixed(3));
        if (solo && L0.cols.length === 2) L0.cols = [1, 1];
        L0.c0 = L0.cols.slice();
        E.items.forEach((z) => { const m = /^c(\d+)$/.exec(z.slot || ''); if (m && +m[1] > gone) z.slot = 'c' + (+m[1] - 1); });
        at.forEach((e) => { const z = E.byId(e[0]); if (z) e[2] = z.slot; });
      }
      E.draw();
    });
    /* 영상 · 지도만 든 열 — 열을 넓혀 높이까지 채운다(화면의 절반 · 두 열이면 66% 까지) */
    if (!dt) LY().slots(E.page.layout, E.BW, E.BH).filter((x) => LY().isCol(x.id) && !x.hollow).forEach((sl) => {
      const inCol = E.items.filter((i) => i.slot === sl.id && !i.hide), only = inCol.length === 1 && inCol[0].t === 'stock' ? inCol[0] : null;
      if (!only) return;
      const L0 = E.page.layout, sx = ST().get(only.ref), v = geo(E, only), all = LY().slots(L0, E.BW, E.BH).filter((x) => LY().isCol(x.id)), tot = all.reduce((p, x) => p + x.w, 0);
      if (v.h / sl.h >= 0.82 || all.length < 2) return;
      const kOnly = E.items.filter((i) => /^c\d/.test(i.slot || '') && i.slot !== sl.id && !i.hide).every((i) => { const e = at.find(([id]) => id === i.id); return e && e[1].kind === 'kpi'; });
      const w = Math.min((sl.h * sx.w) / sx.h, tot * (all.length === 2 ? (kOnly ? 0.78 : 0.66) : 0.5), sx.w * 2.6);
      if (w > sl.w * 1.05) { const rest = tot - sl.w; L0.cols = all.map((x) => +((x.id === sl.id ? w : (x.w * (tot - w)) / rest) / 100).toFixed(3)); L0.c0 = L0.cols.slice(); E.draw(); }
    });
    /* 글자 배율 — 패널이 커지면 글자도 같이(모든 패널이 같은 배율) */
    const boxes = at.filter(([id, u, sid]) => u.kind !== 'kpi' && u.kind !== 'asset' && sid !== 'strip').map(([id]) => geo(E, E.byId(id)));
    const sc = boxes.map((b) => Math.min(Math.sqrt((b.w * b.h) / (463 * 285)), b.w / 330));
    const kG = Math.max(0.86, Math.min(dt ? 1.1 : a.where === 'ops' ? 1.12 : a.where === 'room' ? 1.42 : a.where === 'exec' ? 1.34 : 1.24, sc.length ? Math.min(...sc) : 1.24));
    if (P.patch.strip && !dt) { const L = E.page.layout; L.strip = Math.round(P.patch.strip * Math.max(1, Math.min(kG, 1.35)) * (P.by.strip.some(bigOf) ? 1.14 : 1)); E.draw(); }
    const cardK = {}, capK = (u, g) => (bigOf(u) && g.h > 700 && g.w > 800 ? 4.6 : P.by.strip || boxes.length ? 2.4 : 3.6);
    at.forEach(([id, u, sid]) => { if (u.kind !== 'kpi' || sid === 'strip' || !E.byId(id)) return; const g = geo(E, E.byId(id)); if (g.h >= 360) return; (cardK[bigOf(u)] = cardK[bigOf(u)] || []).push(Math.min(g.h / 146, g.w / 190, capK(u, g))); });
    for (const [id, u, sid] of at) {
      const old = E.byId(id);
      if (!old || u.kind === 'asset') continue;
      const b = geo(E, old);
      ctx.foot = dt && sid === 'footer' && P.by.footer.length === 1;
      let k = kG;
      if (u.kind === 'kpi') {
        const big = bigOf(u) ? 1.45 : 1;
        k = Math.max(0.8, Math.min(sid === 'strip' ? b.h / (dt ? 136 : bigOf(u) ? 116 : 122) : Math.min(b.h / 146, b.w / 190, capK(u, b)), b.w / (dt ? 176 : 190), sid === 'strip' ? (dt ? 1 : 1.35) * big : 9));
        /* 열 안 숫자 카드끼리는 같은 글자 크기(가장 작은 카드에 맞춤) */
        if (sid !== 'strip' && cardK[bigOf(u)]) k = Math.max(0.8, Math.min(...cardK[bigOf(u)]));
        /* 크게 본 숫자 — 글자만 키우고 남는 자리에 하루 흐름(app FN.kpi 의 tall) */
        if (sid !== 'strip' && b.h >= 360) k = Math.max(0.9, Math.min(b.w / 300, b.h / 280, bigOf(u) ? 1.7 : 1.5));
        if (sid === 'strip' && !bigOf(u) && P.by.strip.some(bigOf)) k = Math.max(0.72, Math.min(k, Math.min(b.h / (dt ? 136 : 116), (dt ? 1 : 1.35) * 1.45) / 1.3));
      } else if (ctx.foot && u.kind === 'events') k = 1;
      const f = pickFill(u, a, { w: b.w / k, h: b.h / k }, ctx);
      if (!f) continue;
      if (u.kind === 'kpi') { if (sid !== 'strip' || dt || KD.kpiCard) f.card = 1; else if (old.so > 0) f.div = 1; }
      if (mine) f.kit = kit;
      if (dt && f.k !== 'dtev') f.glass = 1;
      const it = put(E, old, REF[f.k], f);
      it.nw = Math.round(b.w / k); it.nh = Math.round(b.h / k);
      unitOf.set(it.id, u);
      u.tk = f.k;
      n++;
    }
    E.endReplace();
    /* 헤더 — 표준 헤더에 화면 이름 · 메뉴 */
    const menus = H.menusOf(a), sysName = a.sys || a.place || (a.defaulted ? name : '');
    const hd = E.items.find((i) => i.slot === 'header');
    if (hd && hH) { await ST().ready(ST().get(KD.hdr.ref)); const it = put(E, hd, KD.hdr.ref, { k: 'khdr', d: { kit, co: a.co || '', system: sysName || (a.defaulted ? name : (kc.why || []).some((w) => /^[가-힣]{2,4}$/.test(w)) ? kc.why.find((w) => /^[가-힣]{2,4}$/.test(w)) + ' 통합 관제' : (M().DOM_NAME[a.dom] ? M().DOM_NAME[a.dom].split(' · ')[0] + ' ' : '') + '통합 관제'), menus } }); it.rk = 'header'; it.nw = KD.hdr.w; it.nh = KD.hdr.h; if (KD.hdr.nat) it.theme = KD.theme; n++; }
    else if (hd) { const it = put(E, hd, dt ? REF.dthdr : REF.hdr, { k: dt ? 'dthdr' : 'hdr', d: { system: sysName, menus } }); it.rk = 'header'; if (dt) { it.nw = 1920; it.nh = 56; } else { it.nw = 1876; it.nh = 36; } n++; }
    if (dt) {
      /* 장면 — 말한 곳의 모형이 있으면 그것, 없으면 표준 화면의 모형 */
      const fit = a.site ? Object.keys(M().SCENES).filter((l) => (M().SCENE_SITE[l] || []).includes(a.site)) : [];
      const lib = kit !== 'standard' && M().SCENES[kit] ? kit : !a.site || fit.includes('standard') || !fit.length ? 'standard' : fit[0];
      const ref = M().SCENES[lib], s0 = E.items.find((i) => i.slot === 'scene');
      await ST().ready(ST().get(ref));
      const hide = lib === 'standard' ? sceneHide : await E.sceneHide(ref);
      if (s0) { const d = H.swapIn(E, s0, ref); if (d) { const x = E.byId(d); x.fit = 'cover'; if (hide.length) x.edits = Object.assign({}, x.edits, { hide }); n++; if (lib !== kit) foreign = true; if (lib !== 'standard') delete x.theme; } }
      E.endReplace();
      /* 왼쪽 위 보기 단추 · 오른쪽 위 거르기 단추 — 표준 DT 화면 자리 그대로, 이름은 고객이 말한 항목 */
      const free = (ref2, x, y, w, h, f) => { const s = ST().get(ref2); if (!s) return; E.items.push({ id: WEMB2.store.uid('it'), t: 'stock', ref: ref2, x, y, w, h, nw: w, nh: h, flex: 1, edits: {}, fill: f, rk: 'nav' }); };
      const top = (hH || 56) + 14, kf = (f) => (mine ? Object.assign({ kit }, f) : f);
      free(REF.view, 18, top, 230, 73, kf({ k: 'view' }));
      const seen = [], icon = [['events', 0], ['status', 1], ['asset', 2], ['chart', 3], ['gauge', 4], ['table', 5]];
      const items = ['전체보기'].concat(a.needs.filter((x) => /^(status|events|asset|table)$/.test(x.kind)).sort((x, y) => a.needs.indexOf(x) - a.needs.indexOf(y)).filter((x) => { const s = short(x.label); if (seen.includes(s)) return false; seen.push(s); return true; }).map((x) => short(x.label)).slice(0, 5));
      if (items.length >= 3) { const tw = 42 + (items.length - 1) * 62 + 20; free(REF.tools, 1920 - 18 - tw, top, tw, 67, kf({ k: 'tools', d: { items } })); }
    }
    E.select([]);
    if (foreign && !a.color && WEMB2.tint.seedOf(kit)) { a.autoColor = 1; E.setGlobals({ primary: WEMB2.tint.seedOf(kit) }, true); }
    /* 바탕 — 그 템플릿의 배경 그림(2D). 맨 아래 잠근 칸 */
    if (mine && !dt) E.items.unshift({ id: WEMB2.store.uid('it'), t: 'rect', kit, name: '배경', x: 0, y: 0, w: E.BW, h: E.BH, lock: true, rk: 'bg', style: {} });
    E.draw();
    await H.frame();
    await H.frame();
    if (dt) {
      const s1 = E.items.find((i) => i.slot === 'scene' && i.t === 'stock'), el = s1 && !/^scr:std/.test(s1.ref) && H.itemEl(E, s1.id), R = el && el.getBoundingClientRect(), more = [];
      if (el && R.width) el.querySelectorAll('[data-node-id]').forEach((e) => {
        const r = e.getBoundingClientRect(), bg = /rgba?\(([^)]+)\)/.exec(getComputedStyle(e).backgroundColor), al = bg ? (bg[1].split(',').length > 3 ? +bg[1].split(',')[3] : 1) : 0;
        if (al < 0.4 || r.width < R.width * 0.1 || r.width > R.width * 0.4 || r.height < R.height * 0.25 || more.some((x) => x.contains(e))) return;
        if (H.visText(e) || [...e.querySelectorAll('img, svg, canvas')].some((g) => { const c = getComputedStyle(g), b = g.getBoundingClientRect(); return c.display !== 'none' && c.visibility !== 'hidden' && b.width > 40 && b.height > 40; })) return;
        more.push(e);
      });
      if (more.length) { s1.edits = Object.assign({}, s1.edits, { hide: [...new Set((s1.edits.hide || []).concat(more.map((e) => e.getAttribute('data-node-id'))))] }); E.draw(); await H.frame(); }
    }
    /* 검증 — 항목마다 화면에 보이는 글자와 대조 */
    const look = (id, u, x) => {
      const el = H.itemEl(E, id), it = E.byId(id);
      if (!el || !it || it.hide) return false;
      const t = H.visText(el);
      if (u.kind === 'asset') return t.length > 0 || !!el.querySelector('img, svg, canvas, video');
      const want = u.item ? u.item.label : u.kind === 'flow' ? x.label : x.topic;
      return (want ? AI().topicHit(t, want) : t.length > 0) && fits(el);
    };
    const rowsOut = [];
    const done = new Set();
    unitOf.forEach((u, id) => u.needs.forEach((x) => {
      if (done.has(x)) return;
      done.add(x);
      const it = E.byId(id), okT = look(id, u, x), g0 = it && geo(E, it);
      const cx = g0 && (g0.x + g0.w / 2) / E.BW, cy = g0 && (g0.y + g0.h / 2) / E.BH;
      const posOk = !x.pos || (!!g0 && { L: cx < 0.45, R: cx > 0.55, C: cx > 0.3 && cx < 0.7, T: g0.y < E.BH * 0.4, B: cy > 0.6 }[x.pos]);
      const area = (p) => { const z = E.byId(p), v = z && geo(E, z); return v ? v.w * v.h : 0; };
      const vs = (b) => [...unitOf].filter(([, w]) => w.kind === 'kpi' && bigOf(w) === b).map(([p]) => { const e = H.itemEl(E, p), v = e && e.querySelector('.val'), z = E.byId(p); return v && z ? parseFloat(getComputedStyle(v).fontSize) * (z.w / z.nw) : 0; });
      const bigOk = !x.big || (u.kind === 'kpi' ? (() => { const g1 = vs(true), l = vs(false); return l.length ? Math.min(...g1) >= Math.max(...l) * 1.2 : Math.min(...g1) >= (dt ? 34 : 44); })() : [...unitOf].every(([p, w]) => p === id || bigOf(w) || area(p) <= area(id) * 1.02));
      const elx = H.itemEl(E, id), asset = u.kind === 'asset';
      const want = u.item ? u.item.label : u.kind === 'flow' ? x.label : x.topic;
      rowsOut.push({ label: x.label, guess: x.guess || 0, many: x.many || 0, kind: u.kind, pos: x.pos || '', ok: okT && posOk && bigOk, id, tpl: true, std: !asset,
        title: asset ? ST().get(it.ref).name + (u.otherLib ? ' (' + u.otherLib + ' 템플릿에서 가져옴)' : '') : TNAME[u.tk] || u.tk,
        shape: SHAPE[u.tk] || '',
        why: okT ? (posOk ? (bigOk ? '' : '화면에는 넣었지만 다른 칸보다 크게 두지 못했어요') : '화면에는 넣었지만 말씀하신 자리에 두지 못했어요') : elx && want && !AI().topicHit(H.visText(elx), want) ? '화면 글자에 이 이름이 보이지 않아요' : '칸이 좁아 글자가 다 보이지 않아요' });
    }));
    rowsOut.sort((x, y) => a.needs.findIndex((z) => z.label === x.label) - a.needs.findIndex((z) => z.label === y.label));
    report.unshift(...rowsOut);
    if (dt) {
      const s1 = E.items.find((i) => i.slot === 'scene'), s = s1 && s1.t === 'stock' && ST().get(s1.ref), sn = s && M().SCENE_NAME[s.lib], fitS = !!s && (!a.site || (M().SCENE_SITE[s.lib] || []).includes(a.site));
      report.unshift({ label: (a.site ? M().SITE_NAME[a.site] + ' ' : '') + '3D 장면', ok: fitS, tpl: !!s, title: sn || (s ? s.name.replace(/^.*[—-]\s+/, '') : ''), scene: 1,
        why: fitS ? '' : s ? M().SITE_NAME[a.site] + ' 모형이 없어요. 우선 「' + (sn || s.name) + '」을 넣었으니, 장면을 누르고 ⇄ 로 바꾸거나 사진을 올려 주세요' : '이 업종에 맞는 3D 장면이 없어 자리만 비워 두었어요' });
    }
    const h1 = E.items.find((i) => i.slot === 'header'), ht = h1 ? H.visText(H.itemEl(E, h1.id)) : '';
    if (a.co) report.push({ label: '회사 이름 ' + a.co, ok: ht.includes(a.co), title: '헤더', why: ht.includes(a.co) ? '' : '헤더에 보이지 않아요' });
    if (a.sys) report.push({ label: '시스템 이름 ' + a.sys, ok: ht.includes(a.sys), title: '헤더', why: ht.includes(a.sys) ? '' : '헤더에 보이지 않아요' });
    E.commit();
    if (E.squash) E.squash(mark);
    return { kit, kitWhy: kc.why, key: P.key, lib: kit, libName: KS ? KS.nameOf(kit) : ST().LIB_NAMES.standard, n, keep: 0, other: [], basic: ['std'], skin: false, ans: a, report, std: 1 };
  }
  return { REF, TNAME, FN, fill, plan, unitsOf, pickFill, build, settle, full, fits, PASTE, pasteRows };
})();
