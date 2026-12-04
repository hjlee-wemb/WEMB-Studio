/* ── 고객 요구 → 화면 — AI 어시스턴트(app/js/ai.js)가 고객 말을 풀어 만든 요구(ans)로 화면을 짠다 ──
   plan(ans)     요구 → 화면 틀(key) + 칸마다 넣을 용도(kinds)
   ans.needs = 고객이 말한 항목 [{kind, label, topic}](ai.js) — 있으면 칸마다 그 항목 이름이 실제로 들어 있는 블록만 쓰고, 짠 뒤 항목마다 대조해 report 로 돌려준다
   build(E, ans, {unified}) 지금 화면을 그 틀로 깔고, 칸마다 한 디자인(한 템플릿 묶음)의 블록으로 바꿔 넣는다(meaning.rank · editor.replaceWith).
                 unified 면 다른 디자인을 섞지 않고, 없는 용도는 그 디자인 모양(measureSkin)을 입힌 기본 부품으로 둔다
   mix(E)        이 화면에 섞인 디자인(템플릿 묶음) — 글로벌 스타일 › 블록 디자인
   unify(E, lib) 다른 디자인 블록을 같은 용도 · 같은 자리의 lib 블록으로 바꿔 한 디자인으로 맞춘다
   ans = { dom, screen: '2d'|'dt', wants:[kind…], where: 'room'|'ops'|'exec', needs, co, sys, lib, color, theme } — 프로젝트 P.brief · 화면 page.brief 에 남는다 */
WEMB2.brief = (function () {
  const esc = (s) => WEMB2.stock.esc(s);
  const M = () => WEMB2.meaning;
  const LY = () => WEMB2.layout;
  const WANTS = [
    ['kpi', '핵심 지표', '가동률 · 생산량 · 전력처럼 큰 숫자 몇 개'],
    ['chart', '추이 차트', '시간에 따라 오르내리는 값'],
    ['status', '설비 상태', '설비마다 정상 · 주의 · 위험'],
    ['events', '알람 · 이벤트', '지금 일어난 이상 목록'],
    ['table', '목록 · 표', '설비 · 장비 · 이력을 줄로'],
    ['gauge', '사용률 게이지', 'CPU · 부하 · 용량을 % 로'],
  ];
  const WHERE = [
    ['room', '상황실 큰 화면', '멀리서 보는 큰 글자 · 핵심만'],
    ['ops', '운영자 모니터', '가까이서 보는 촘촘한 정보'],
    ['exec', '임원 보고', '요약 숫자 · 추이 위주'],
  ];
  const PRI = ['kpi', 'status', 'gauge', 'chart', 'events', 'table'];
  const DEF = { dom: '', screen: '2d', wants: ['kpi', 'chart', 'events'], where: 'room', co: '', sys: '' };
  const norm = (a) => {
    const x = Object.assign({}, DEF, a);
    if (x.needs && x.needs.length) { x.wants = PRI.filter((k) => x.needs.some((n) => n.kind === k)); return x; }
    x.wants = PRI.filter((k) => (x.wants || []).includes(k));
    if (!x.wants.length) x.wants = DEF.wants.slice();
    return x;
  };

  /* ── 항목 → 칸 하나하나(unit) ── 큰 숫자 · 게이지는 4개까지 한 칸에 모으고, 차트 · 상태 · 알람 · 표는 말한 것마다 한 칸.
     needs 없이 부르면(예전 요구) 용도마다 한 칸. 한 화면 9칸까지 — 넘치면 over 로 돌려 '못 넣음' 으로 답한다 */
  const MAX_UNITS = 9;
  function unitsOf(a) {
    const ns = a.needs && a.needs.length ? a.needs : a.wants.map((k) => ({ kind: k, label: '', topic: '' }));
    const out = [];
    PRI.concat('asset').forEach((kind) => {
      const list = ns.filter((n) => n.kind === kind);
      if (!list.length) return;
      if (kind === 'kpi' || kind === 'gauge') {
        [...new Set(list.map((n) => n.pos || ''))].forEach((ps) => {
          const part = list.filter((n) => (n.pos || '') === ps), named = part.filter((n) => n.topic), plain = part.filter((n) => !n.topic);
          const g = [];
          for (let i = 0; i < named.length; i += 4) g.push(named.slice(i, i + 4));
          if (!g.length) g.push([]);
          g[0] = g[0].concat(plain);
          g.forEach((needs) => out.push({ kind, needs }));
        });
      } else list.forEach((n) => out.push({ kind, needs: [n] }));
    });
    return { units: out.slice(0, MAX_UNITS), over: out.slice(MAX_UNITS) };
  }

  /* ── 요구 → 짜임 ── 큰 숫자(kpi)는 3개부터 맨 위 한 줄(strip), 나머지는 열에. 열 수 · 폭은 칸 수에 맞춘다 — 고객이 말하지 않은 것은 넣지 않고 빈 열도 만들지 않는다
     → { key 틀, patch 틀 숫자(cols · strip), kinds 칸마다 부품, units 칸마다 unit, fh 높이 비율 } */
  const WIDE = /^(chart|table|asset)$/;
  const FH = { kpi: 0.42, gauge: 0.75, status: 0.95 };
  const posOf = (u) => (u.needs.find((x) => x.pos) || {}).pos || '';
  function plan(ans, list) {
    const a = norm(ans);
    const U = list || unitsOf(a).units;
    const n = U.length;
    const cnt = (u) => Math.max(1, u.needs.filter((x) => x.topic).length || (u.kind === 'kpi' ? 3 : 1));
    const by = {};
    let key, patch = {};
    const rank = (u) => { const i = PRI.indexOf(u.kind); return i < 0 ? 9 : i; };
    /* 고객이 말한 순서 */
    const said = (u) => { const i = (a.needs || []).findIndex((x) => u.needs.some((y) => y.kind === x.kind && y.label === x.label)); return i < 0 ? 99 : i; };
    const small = (u) => u.kind === 'asset' && !u.solo && u.aw && u.aw < 734;   /* 작은 영상 · 날씨 — 넓은 열에 늘리지 않는다 */
    const bigOf = (u) => u.kind !== 'kpi' && u.needs.some((x) => x.big);
    const wideOf = (u) => (WIDE.test(u.kind) && !small(u) && !(u.solo && u.aw < 734)) || bigOf(u);
    const load = (u) => (bigOf(u) ? 2 : small(u) ? 0.45 : FH[u.kind] || 1);
    const loadOf = (id) => (by[id] || []).reduce((q, u) => q + load(u), 0);
    const at = (p) => U.filter((u) => posOf(u) === p);
    if (a.screen === 'dt') {
      /* 3D — 양옆 열(말한 자리 먼저, 나머지는 왼쪽부터 번갈아), 표가 있거나 많으면 하단까지 */
      const low = at('B');
      key = low.length || U.some((u) => u.kind === 'table') || n >= 6 ? 'dtb' : n <= 1 && posOf(U[0] || { needs: [] }) !== 'R' ? 'dtl' : 'dt3';
      let rest = U.slice();
      const cols = key === 'dtl' ? ['c0'] : ['c0', 'c2'];
      cols.forEach((c) => { by[c] = []; });
      if (key === 'dtb') { const f = low.length ? low.slice(0, 3) : [['table', 'chart', 'events'].map((k) => rest.find((u) => u.kind === k && !posOf(u))).find(Boolean) || rest[rest.length - 1]]; by.footer = f; rest = rest.filter((u) => !f.includes(u)); }
      rest.filter((u) => posOf(u)).forEach((u) => by[posOf(u) === 'R' && by.c2 ? 'c2' : 'c0'].push(u));
      rest.filter((u) => !posOf(u)).forEach((u) => { const c = cols.slice().sort((p, q) => loadOf(p) - loadOf(q) || cols.indexOf(p) - cols.indexOf(q))[0]; by[c].push(u); });
    } else {
      /* 위 띠 — 자리를 말하지 않았거나 '위' 라고 한 큰 숫자 · 게이지 */
      const free = U.filter((u) => /^(kpi|gauge)$/.test(u.kind) && /^$|T/.test(posOf(u)));
      const kp = free.filter((u) => u.kind === 'kpi'), gs = free.filter((u) => u.kind === 'gauge'), kl = kp.reduce((q, u) => q + cnt(u), 0), gl = gs.reduce((q, u) => q + cnt(u), 0);
      const others = n - free.length, top = at('T').length > 0;
      const strip = kp.length > 0 && (kl >= 3 || (kl + gl >= 2 && others >= 2) || (kp.some((u) => posOf(u) === 'T') && n > kp.length) || (kl >= 2 && gl >= 1));
      const gStrip = gs.length > 0 && others >= 1 && (kl + gl >= 3 || (strip && kl + gl >= 2) || gs.some((u) => posOf(u) === 'T'));
      const row = (strip ? kp : []).concat(gStrip ? gs : []);
      let rest = U.filter((u) => !row.includes(u));
      if (row.length) { by.strip = row; patch.strip = row.some((u) => u.kind === 'gauge' && u.needs.some((x) => x.big)) ? 350 : row.some((u) => u.needs.some((x) => x.big)) ? 240 : gStrip ? 206 : 176; }
      let foot = at('B').slice(0, 4);
      if (!foot.length && rest.length >= 4 && a.where !== 'ops') foot = [rest.find((u) => u.kind === 'table' && !posOf(u))].filter(Boolean);
      if (foot.length === rest.length) foot = [];
      rest = rest.filter((u) => !foot.includes(u));
      if (foot.length) by.footer = foot;
      const L = rest.filter((u) => posOf(u) === 'L'), R = rest.filter((u) => posOf(u) === 'R');
      if (L.length || R.length || rest.some((u) => posOf(u) === 'C')) {
        /* 자리를 말했다 — 왼쪽 열 · 가운데(나머지) · 오른쪽 열 */
        const mid = rest.filter((u) => !L.includes(u) && !R.includes(u));
        const sets = [];
        const bigIn = (l) => l.some(bigOf);
        if (L.length) sets.push([L, bigIn(L) ? 2 : 1]);
        if (mid.length) sets.push([mid, (L.length && R.length) || mid.some(wideOf) ? 2 : 1]);
        if (R.length) sets.push([R, bigIn(R) ? 2 : 1]);
        if (sets.length === 1 && n > 1 && !mid.length) sets[0][1] = 1;
        patch.cols = sets.map((x) => x[1]);
        sets.forEach((x, i) => { by['c' + i] = x[0]; });
        key = foot.length ? 'h3f' : sets.length >= 3 ? 'h3' : 'h2';
      } else {
        const tiny = rest.filter(small), big = rest.filter((u) => !small(u)), core = big.length ? big : rest;   /* 작은 영상 · 날씨 칸은 열을 따로 만들지 않고 다른 칸에 얹는다 */
        const m = core.length, wides = rest.filter(wideOf), hasW = wides.length > 0 && wides.length < m;
        let cols = m <= 1 ? (tiny.length && big.length ? [1] : [1]) : m === 2 ? (hasW ? [2, 1] : [1, 1]) : m >= 5 && a.where === 'ops' ? [1, 1, 1, 1] : wides.length ? [1, 2, 1] : [1, 1, 1];
        if (m === 2 && hasW && !wideOf(core.slice().sort((p, q) => rank(p) - rank(q))[0])) cols = [1, 2];
        if (m === 1 && tiny.length && big.length) cols = wideOf(big[0]) ? [2, 1] : [1, 1];
        key = foot.length ? 'h3f' : cols.length === 4 ? 'h4' : cols.length === 3 ? 'h3' : 'h2';
        const ids = cols.map((v, i) => 'c' + i);
        ids.forEach((c) => { by[c] = []; });
        const maxV = Math.max(...cols), wideIds = maxV > 1 ? ids.filter((c, i) => cols[i] === maxV) : [], thin = wideIds.length ? ids.filter((c) => !wideIds.includes(c)) : ids;
        const least = (l2) => l2.slice().sort((p, q) => loadOf(p) - loadOf(q) || ids.indexOf(p) - ids.indexOf(q))[0];
        wides.forEach((u, i) => { const c = wideIds.length && (i < 2 || m - i < thin.length) ? wideIds[0] : least(ids); by[c].push(u); });
        rest.filter((u) => !wideOf(u)).sort((p, q) => rank(p) - rank(q)).forEach((u) => by[least(wideIds.length && by[wideIds[0]].length ? thin : ids)].push(u));
        patch.cols = cols;
      }
      /* 큰 숫자만 든 열 · 빈 열은 없앤다(숫자는 옆 열 위로) */
      let ids = Object.keys(by).filter((c) => /^c\d+$/.test(c)).sort();
      const cols0 = patch.cols.slice();
      const pos1 = rest.some((u) => /^[LRC]$/.test(posOf(u)));
      ids.forEach((c) => {
        if (pos1 || !by[c].length || ids.filter((x) => by[x].length).length < 2) return;
        if (by[c].every((u) => u.kind === 'kpi') && by[c].reduce((q, u) => q + cnt(u), 0) <= 2) {
          const to = ids.filter((x) => x !== c && by[x].length).sort((p, q) => cols0[+p.slice(1)] - cols0[+q.slice(1)] || loadOf(p) - loadOf(q))[0];
          by[to] = by[c].concat(by[to]); by[c] = [];
        }
      });
      const live = ids.filter((c) => by[c].length);
      if (live.length < ids.length && live.length) {
        const nb = {}; live.forEach((c, j) => { nb['c' + j] = by[c]; });
        patch.cols = live.map((c) => cols0[+c.slice(1)]);
        ids.forEach((c) => { delete by[c]; });
        Object.assign(by, nb);
        if (live.length === 1) patch.cols = [1];
      }
      ids = Object.keys(by).filter((c) => /^c\d+$/.test(c));
      if (!foot.length) key = ids.length >= 4 ? 'h4' : ids.length === 3 ? 'h3' : 'h2';
    }
    /* 한 칸 안 차례: '위' 라고 한 것 먼저, 큰 숫자, 그다음은 말한 순서 */
    Object.keys(by).forEach((c) => by[c].sort((p, q) => (posOf(p) === 'T' ? 0 : 1) - (posOf(q) === 'T' ? 0 : 1) || (p.kind === 'kpi' ? 0 : 1) - (q.kind === 'kpi' ? 0 : 1) || said(p) - said(q)));
    const kinds = {};
    Object.keys(by).forEach((c) => { kinds[c] = by[c].map((u) => (u.kind === 'asset' ? 'panel' : u.kind)); });
    return { key, kinds, units: by, patch };
  }

  const viewOf = (E, it) => ((E.view && E.view.items) || []).find((v) => v.id === it.id) || it;
  /* 항목 하나를 cand 블록으로 — 넣은 뒤 글자가 너무 작으면(0.5 아래) 되돌린다. 바뀐 항목 id 또는 null */
  function swapIn(E, it, sid) {
    E.rep = it.id;
    E.replaceWith(sid, { quiet: true, batch: true });
    const nu = E.byId(E.rep);
    if (!nu || nu.ref !== sid) return null;
    if (WEMB2.fit.textK(viewOf(E, nu)) < 0.5) {
      E.rep = nu.id;
      E.replaceWith(it.t === 'comp' ? 'comp:' + it.kind : it.ref, { quiet: true, batch: true });
      return null;
    }
    return nu.id;
  }

  /* ── 짜기 ── */
  const ST = () => WEMB2.stock;
  const AI = () => WEMB2.ai;
  const itemEl = (E, id) => E.els && E.els.board && E.els.board.querySelector('.v2-item[data-id="' + id + '"]');
  const frame = () => new Promise((r) => { let done = 0; const f = () => { if (!done) { done = 1; r(); } }; requestAnimationFrame(() => requestAnimationFrame(f)); setTimeout(f, 200); });
  /* 화면에 실제로 보이는 글자만 — 숨은 것 · 블록 상자 밖으로 잘린 것은 뺀다(검증은 이 글자로) */
  function visText(el) {
    if (!el) return '';
    const R = el.getBoundingClientRect();
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    const out = [];
    for (let nd = w.nextNode(); nd; nd = w.nextNode()) {
      const t = nd.textContent.trim();
      const p = nd.parentElement;
      if (!t || !p || /^(style|script|title|desc)$/i.test(p.tagName)) continue;
      const r = p.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) continue;
      const cx = (r.left + r.right) / 2, cy = (r.top + r.bottom) / 2;
      if (cx < R.left - 1 || cx > R.right + 1 || cy < R.top - 1 || cy > R.bottom + 1) continue;
      const cs = getComputedStyle(p);
      if (cs.visibility === 'hidden' || +cs.opacity === 0) continue;
      out.push(t);
    }
    return out.join(' ');
  }
  /* 부품 글자가 칸 밖으로 잘리지 않았나 */
  function fullyIn(el) {
    const R = el.getBoundingClientRect();
    return ![...el.querySelectorAll('.v2c-kpi b em, .v2c-kpi span, .v2c-g b, .v2c-g span, .v2c-h b')].some((n) => { const r = n.getBoundingClientRect(); return r.width > 0 && (r.bottom > R.bottom + 2 || r.top < R.top - 2 || r.right > R.right + 2); });
  }
  /* 그려 보지 않고 글자 · 모양을 본다(원래 마크업) — 후보를 추릴 때 */
  const DOC = new Map();
  function docOf(i) {
    if (DOC.has(i.id)) return DOC.get(i.id);
    const html = ST().render(i, i.defTheme);
    if (!html) return null;
    const t = document.createElement('template');
    t.innerHTML = html;
    DOC.set(i.id, t.content);
    return t.content;
  }
  const topicsOf = (u) => u.needs.map((n) => n.topic).filter(Boolean);
  /* 이 항목에 쓸 수 있는 템플릿 블록 — 그 디자인 안에서, 항목 이름이 글자로 들어 있고 모양도 그 용도인 것만. 칸에 잘 맞는 순서 */
  async function fitsOf(lib, u, box, o) {
    const M0 = M();
    let list;
    if (u.kind === 'asset') {
      const tp = u.needs[0].topic, hit = (c) => AI().assetHit(c.i.name, tp);
      const oo = Object.assign({ minK: 0.3 }, o, { dom: undefined });
      list = M0.rank('panel', box, oo).concat(M0.rank('scene', box, oo)).filter((c, j, l) => l.findIndex((x) => x.i.id === c.i.id) === j && c.i.cat !== 'screen' && c.i.cat !== 'molecule' && c.i.w >= 220 && c.i.h >= 150 && c.i.w / c.i.h < 3.2 && c.i.h / c.i.w < 2 && hit(c) && (!o.own || c.i.lib === lib))
        .sort((x, y) => (x.i.lib === lib ? 0 : 1) - (y.i.lib === lib ? 0 : 1) || hit(y) - hit(x) || x.s - y.s).slice(0, 8);
      await ST().ready(list.map((c) => c.i));
      return list.filter((c) => docOf(c.i));
    }
    list = M0.rank(u.kind, box, Object.assign({ lib, strict: true, minK: 0.55 }, o)).slice(0, 60);
    await ST().ready(list.map((c) => c.i));
    const tp = topicsOf(u);
    return list.filter((c) => { const d = docOf(c.i); return d && AI().check(d, u.kind, tp); });
  }
  const nearWhy = (tp) => {
    const l = [...new Set(ST().ITEMS.filter((i) => /^(panel|symbol|chart|event)$/.test(i.cat) && i.w >= 220 && i.h >= 150 && i.w / i.h < 3.2 && AI().assetNear(i.name, tp)).map((i) => i.name))].slice(0, 3);
    return l.length ? '똑같은 블록이 없어요. 비슷한 것은 ' + l.map((x) => '「' + x + '」').join(' ') + ' — 넣으려면 그 이름으로 말해 주세요' : '가진 블록에 그런 것이 없어 넣지 못했어요';
  };
  /* 디자인 고르기 — 업종에 맞는 디자인 3개 가운데, 말한 항목을 실제로 담고 있는 블록이 가장 많은 것. 항목마다 이름까지 맞으면 더 친다 */
  async function pickLib(a, U, dt) {
    let libs = M().libRank(a.dom, a.wants, { dt });
    /* 3D — 고객이 말한 곳(데이터센터 · 발전소 …)의 모형이 있는 디자인만 */
    if (dt && a.site) {
      const fit = Object.keys(M().SCENES).filter((l) => (M().SCENE_SITE[l] || []).includes(a.site));
      if (fit.length) libs = fit.sort((p, q) => (libs.includes(p) ? 0 : 1) - (libs.includes(q) ? 0 : 1) || libs.indexOf(p) - libs.indexOf(q));
      else libs = ['standard'];
    }
    /* '다른 디자인으로' — 이미 본 디자인은 뺀다(다 봤으면 처음부터) */
    const not = a.not || [];
    let left = libs.filter((l) => !not.includes(l));
    if (!left.length) { left = libs.filter((l) => l !== not[not.length - 1]); a.not = []; }
    libs = (left.length ? left : libs).slice(0, 6);
    if (libs.length < 2) return libs[0] || 'standard';
    const box = { w: 460, h: 300 };
    let best = libs[0], bs = -9;
    for (let j = 0; j < libs.length; j++) {
      let q = -0.2 * j;
      for (const u of U) { const f = await fitsOf(libs[j], u, box, { own: 1 }); if (f.length) q += topicsOf(u).length ? 1.6 : 1; }
      if (q > bs) { bs = q; best = libs[j]; }
    }
    return best;
  }
  /* 블록이 칸을 얼마나 채우나(고정 짜임 블록은 칸이 크면 판만 늘고 안이 빈다) */
  function fillOf(E, id) {
    const it = E.byId(id);
    if (!it) return 0;
    const p = WEMB2.fit.plan(viewOf(E, it));
    if (p.mode === 'fixed') return (p.stretch.rw * p.stretch.rh) / Math.max(1, p.stretch.W * p.stretch.H);
    if (p.mode === 'letter') { const v = viewOf(E, it); return (p.iw * p.k * p.ih * p.k) / Math.max(1, v.w * v.h); }
    return 1;
  }
  async function stackMore(E, u, box, tries, not, used) {
    const first = E.byId(u.ids[0]), hOf = (i) => (i.h * box.w) / i.w;
    let h = hOf(ST().get(first.ref)), at = first;
    for (const c of tries) {
      if (u.ids.length >= 4 || not.includes(c.i.id) || c.i.id === first.ref || c.i.chain) continue;
      const add = hOf(c.i) + 16, k = box.w / c.i.w;
      if (h + add > box.h * 1.02 || k > 1.7 || k < 0.55) continue;
      const it = { id: WEMB2.store.uid('it'), t: 'stock', ref: c.i.id, x: 0, y: 0, w: c.i.w, h: c.i.h, nw: c.i.w, nh: c.i.h, edits: {}, slot: first.slot, so: at.so + 0.1, rk: u.kind };
      if (at.theme) it.theme = at.theme;
      E.items.splice(E.items.indexOf(at) + 1, 0, it);
      WEMB2.layout.renumber(E.items);
      used.push(c.i.id); u.ids.push(it.id); h += add; at = it;
    }
    E.draw();
  }
  /* 교체로 들어온 블록을 원래 비율로(칸 폭에 맞춘 높이) — 남는 높이는 같은 열의 다른 칸이 갖는다.
     칸을 너무 조금(45% 아래) · 너무 크게(1.7배 넘게 확대) 채우면 false. 다시 흐르는 표준 블록 · 하단 칸은 상자 그대로 */
  function natural(E, id, box, lo) {
    const it = E.byId(id), s = it && ST().get(it.ref);
    if (!s) return false;
    if (s.chain || /^(footer|strip|header)$/.test(it.slot || '')) return fillOf(E, id) >= 0.55;
    const k = box.w / s.w, h = s.h * k;
    if (k > 1.7 || k < 0.55 || h > box.h * 1.25 || h < box.h * (lo || 0.45)) return false;
    delete it.flex; delete it.rw; delete it.rh;
    it.nw = s.w; it.nh = s.h;
    E.draw();
    return true;
  }
  /* 영상 · 지도 · 날씨 블록 — 원래 비율로, 같은 열에 다른 칸이 있으면 열 높이의 62% 까지. 혼자면 열의 절반은 채워야 한다 */
  function naturalAsset(E, id, box) {
    const it = E.byId(id), s = it && ST().get(it.ref);
    if (!s) return false;
    const sl = LY().slots(E.page.layout, E.BW, E.BH).find((x) => x.id === it.slot);
    const mates = E.items.filter((i) => i.slot === it.slot && i.id !== id && !i.hide).length;
    const H = sl ? sl.h : box.h;
    let k = box.w / s.w, h = s.h * k;
    /* 제 열을 혼자 쓰는데 열이 넓어 키가 넘치거나 너무 커진다(2.2배) — 열을 좁힌다 */
    if (!mates && sl && LY().isCol(sl.id) && (h > H * 1.02 || k > 2.2)) {
      const L0 = E.page.layout, all = LY().slots(L0, E.BW, E.BH).filter((x) => LY().isCol(x.id)), tot = all.reduce((q, x) => q + x.w, 0), w = Math.min((H * s.w) / s.h, s.w * 2.2);
      if (all.length > 1 && w >= tot * 0.24 && w < sl.w) { const rest = tot - sl.w; L0.cols = all.map((x) => +((x.id === sl.id ? w : (x.w * (tot - w)) / rest) / 100).toFixed(3)); L0.c0 = L0.cols.slice(); k = w / s.w; h = s.h * k; }
    }
    if (k > 2.2 || k < 0.4 || h > H * (mates ? 0.66 : 1.02) || (!mates && h < H * 0.36)) return false;
    delete it.flex; delete it.rw; delete it.rh;
    it.nw = s.w; it.nh = s.h;
    E.draw();
    return true;
  }
  /* 템플릿 블록의 제목을 고객 말로 — 블록 맨 위 글자(제목) 하나만 바꾼다. 바꿨으면 true */
  function retitle(E, id, label, any) {
    const it = E.byId(id), host = itemEl(E, id);
    if (!it || !host || !label) return false;
    const R = host.getBoundingClientRect();
    let best = null;
    host.querySelectorAll('[data-node-id]').forEach((nd) => {
      if (![...nd.childNodes].some((t) => t.nodeType === 3 && t.textContent.trim()) || nd.children.length) return;
      if (nd.closest('button, a, [role="tab"]')) return;
      const t = nd.textContent.trim(), r = nd.getBoundingClientRect();
      if (r.width < 2 || !/[가-힣A-Za-z]{2,}/.test(t) || t.length > 30) return;
      if (any ? /^[\d\s:.\-/]+$/.test(t) : r.top - R.top > Math.max(R.height * 0.2, 0)) return;
      const fs = parseFloat(getComputedStyle(nd).fontSize) || 0;
      if (fs < 12) return;
      if (!best || r.top < best.r.top - 6 || (Math.abs(r.top - best.r.top) <= 6 && r.left < best.r.left)) best = { nd, r, t };
    });
    if (!best) return false;
    const fs0 = parseFloat(getComputedStyle(best.nd).fontSize) || 0;
    const row = [...host.querySelectorAll('[data-node-id]')].filter((nd) => nd !== best.nd && !nd.children.length && nd.textContent.trim() && Math.abs(nd.getBoundingClientRect().top + nd.getBoundingClientRect().height / 2 - (best.r.top + best.r.height / 2)) < 6 && (parseFloat(getComputedStyle(nd).fontSize) || 0) >= fs0 * 0.95);
    if (!any && row.length >= 3) return false;
    if (best.t === label) return true;
    it.edits = Object.assign({}, it.edits);
    it.edits.text = Object.assign({}, it.edits.text, { [best.nd.getAttribute('data-node-id')]: label });
    return true;
  }

  /* opts.unified(AI 어시스턴트) — 한 디자인(lib)의 블록만 쓴다. 말한 항목에 맞는 블록이 그 디자인에 없으면 다른 디자인을 섞지 않고
     기본 부품에 고객 말 그대로 이름을 넣고, 그 디자인의 면 · 테두리 · 글자 · 모서리를 재서(measureSkin) 입혀 모양을 맞춘다. 라이트가 원본인 디자인이면 테마도 라이트로.
     ans.color(주조색) · ans.theme 이 있으면 그것으로 — 템플릿 블록 · 기본 부품 · 아이콘이 같은 색 계열로 칠해진다(tint)
     다 짠 뒤 항목마다 화면에 보이는 글자와 대조(검증)해 report 로 돌려준다 — 템플릿 블록이 틀리면 그 자리에서 이름 맞는 부품으로 바꾼다
     opts.quiet 면 알림 없이 결과만 돌려준다 */
  async function build(E, ans, opts) {
    opts = opts || {};
    const mark = opts.mark !== undefined ? opts.mark : E.histMark ? E.histMark() : null;
    const prevBrief = E.P.brief;
    const drop = opts.drop || [];
    const a = norm(ans);
    const dt = a.screen === 'dt';
    const uni = !!opts.unified;
    const byNeed = uni && !!(a.needs && a.needs.length);
    /* AI 어시스턴트는 표준 블록에 고객 말을 채우고, 화면 전체를 고객 말에 가장 맞는 템플릿 한 장의 디자인으로 맞춘다(app/js/stdtpl.js · kits.js) */
    if (byNeed && WEMB2.std) return WEMB2.std.build(E, a, Object.assign({}, opts, { mark }), { fitsOf, naturalAsset, swapIn, visText, itemEl, frame, retitle, nearWhy, menusOf });
    if (byNeed && WEMB2.std) WEMB2.std.settle(a, dt ? 'dt' : 'other');
    const UO = unitsOf(a);
    let U = UO.units;
    const report = [];
    const lib = (a.lib && ST().ITEMS.some((i) => i.lib === a.lib)) ? a.lib : byNeed ? await pickLib(a, U, dt) : M().bestLib(a.dom, a.wants, { dt });
    a.lib = lib;
    if (byNeed) a.libs = Object.assign({}, a.libs, { [a.screen]: lib });
    const ln = ST().LIB_NAMES[lib] || lib;
    /* 부품으로 만들 수 없는 것(영상 · 지도 · 날씨 …)은 이 디자인에 블록이 있을 때만 */
    if (byNeed) {
      const ok = [];
      for (const u of U) {
        const dx = u.kind === 'asset' && drop.find((x) => x.label === u.needs[0].label);
        if (dx) { report.push(dx); continue; }
        const fa = u.kind === 'asset' ? await fitsOf(lib, u, { w: 460, h: 300 }, {}) : null;
        if (fa) u.aw = fa.length ? Math.max(...fa.slice(0, 3).map((c) => c.i.w)) : 0;
        if (u.kind === 'asset' && (opts.solo || []).includes(u.needs[0].label)) u.solo = 1;
        if (fa && !fa.length) { report.push({ label: u.needs[0].label, ok: false, why: nearWhy(u.needs[0].topic) }); continue; }
        ok.push(u);
      }
      U = ok;
      if (!U.length) return { none: true, report, lib, libName: ln, ans: a, basic: [], other: [], n: 0, keep: 0 };
    }
    UO.over.forEach((u) => u.needs.forEach((x) => report.push({ label: x.label, ok: false, why: '한 화면에는 ' + MAX_UNITS + '칸까지만 넣을 수 있어요. 새 화면에서 말해 주세요' })));
    const p = plan(a, U);
    E.page.items = [];
    delete E.page.layout;
    E.page.noStart = 1;
    E.page.brief = a;
    E.P.brief = a;
    /* 테마 — 말한 것 > (한 디자인일 때) 그 디자인의 원래 테마 */
    const first = ST().ITEMS.find((i) => i.lib === lib);
    const theme = a.theme || (uni && first ? first.defTheme : '');
    if (theme && theme !== E.P.theme) { E.P.theme = theme; E.P.pages.forEach((pg) => pg.items.forEach((i) => { delete i.theme; })); }
    const g = {};
    if (a.co || a.sys) {
      const b = Object.assign({}, (E.P.globals || {}).brand);
      if (a.co) b.name = a.co;
      if (a.sys) b.system = a.sys;
      g.brand = b;
    }
    if (uni) { if (a.color !== undefined) g.primary = a.color || null; else if (prevBrief && prevBrief.autoColor) g.primary = null; g.skin = null; }
    if (Object.keys(g).length) E.setGlobals(g, true);
    if (/^(새 화면|화면 \d+)$/.test(E.page.name) || (E.page.brief && opts.rename)) E.page.name = a.sys || a.place || (byNeed ? a.needs[0].label : (M().DOM_NAME[a.dom] || '통합') + ' 관제');
    /* 칸 → 부품. 부품 id 마다 어느 칸(unit)인지 적어 둔다. 비는 열은 없앤다 */
    E.applyFrame(p.key, { kinds: p.kinds, patch: p.patch, quiet: true });
    const unitOf = new Map();
    Object.keys(p.units).forEach((sid) => { E.items.filter((i) => i.slot === sid).sort((x, y) => x.so - y.so).forEach((i, j) => { const u = p.units[sid][j]; if (!u) return; unitOf.set(i.id, u); if (sid === 'strip' || sid === 'footer') i.fh = sid === 'strip' ? Math.max(1, u.needs.filter((x) => x.topic).length || 3) : 1; else if (u.kind !== 'kpi' && u.needs.some((x) => x.big)) i.fh = 2; else if (u.kind === 'kpi' && u.needs.some((x) => x.big)) i.fh = 0.5; else if (FH[u.kind]) i.fh = u.kind === 'kpi' && u.needs.length <= 2 && u.needs[0] && u.needs[0].topic ? (u.needs.length === 1 ? 0.26 : 0.3) : FH[u.kind]; }); });
    E.draw();
    const setData = (id) => { const it = E.byId(id), u = unitOf.get(id); if (byNeed && it && it.t === 'comp' && u && u.kind !== 'asset') it.data = AI().compData(u.kind, u.needs, a, E.geoOf(it)); };
    const used = [];
    let foreign = false;   /* 다른 디자인에서 가져온 에셋이 있다 — 주조색을 이 디자인 것으로 못박아 색을 맞춘다 */
    const other = new Set();   /* 이 디자인에 없어 다른 디자인에서 가져온 용도 */
    const basic = new Set();   /* (한 디자인) 모양을 맞춘 기본 부품으로 둔 용도(kind) */
    let n = 0, keep = 0;
    /* 헤더 · 장면 · 열 부품 순서로. 왼쪽 메뉴 부품은 그대로(템플릿 메뉴는 화면마다 달라 섞이면 어색) */
    const order = (it) => (it.kind === 'header' ? 0 : it.kind === 'scene' ? 1 : 2);
    const comps = E.items.filter((i) => i.t === 'comp' && i.kind !== 'nav' && (i.kind !== 'panel' || unitOf.has(i.id))).sort((x, y) => order(x) - order(y)).map((i) => i.id);
    const brandWords = [a.co, a.sys].filter(Boolean);
    for (const id of comps) {
      const it = E.byId(id);
      if (!it) continue;
      const u = unitOf.get(id);
      const box = E.geoOf(it);
      const kn = M().KIND_NAME[it.kind] || it.kind;
      /* 같은 디자인(lib)에서 먼저 — 없을 때만 같은 업종의 다른 디자인(한 디자인이면 다른 디자인은 안 씀) */
      const o = { lib, dom: a.dom || undefined, not: used, minK: it.kind === 'scene' ? 0 : 0.55 };
      const big = (c) => it.kind !== 'scene' || !uni || M().bigScene(c.i);   /* 한 디자인: 장면 칸에는 큰 장면만 */
      /* 헤더는 고객사 · 시스템 이름이 들어가는 것만(브랜드 칸이 없는 템플릿 헤더는 넘김) — 그려 봐야 알므로 블록을 실은 뒤 잰다 */
      const brandCheck = it.kind === 'header' && brandWords.length;
      const headOk = (el) => { const t = visText(el); return brandWords.every((w) => t.includes(w)); };
      if (byNeed && it.kind === 'header') { keep++; continue; }   /* AI 화면의 헤더는 기본 부품 — 템플릿 헤더에는 다른 회사 로고 그림 · 메뉴가 들어 있다 */
      /* 3D 장면 — 그 디자인의 깨끗한 장면(패널 · 메뉴를 숨긴 바탕) */
      if (uni && it.kind === 'scene') {
        const ref = M().SCENES[lib], sc = ref && ST().get(ref);
        if (sc) {
          const hide = await E.sceneHide(ref);
          await ST().ready(sc);
          const d = swapIn(E, it, ref);
          if (d) { const x = E.byId(d); x.fit = 'cover'; if (hide.length) x.edits = Object.assign({}, x.edits, { hide }); n++; continue; }
        }
        keep++;
        continue;
      }
      let tries;
      let pool = [];
      if (byNeed && u) { pool = await fitsOf(lib, u, box, { not: used, minK: /^(status|gauge)$/.test(u.kind) ? 0.55 : undefined }); tries = pool.slice(0, 6); }
      else if (brandCheck) tries = M().rank('header', box, Object.assign({ strict: true }, o)).concat(uni ? [] : M().rank('header', box, o)).slice(0, 8);
      else {
        const mine = M().rank(it.kind, box, Object.assign({ strict: true }, o)).filter(big).slice(0, 3);
        tries = mine.length || uni ? mine : M().rank(it.kind, box, o).slice(0, 3);
        if (!mine.length && tries.length) other.add(kn);
      }
      let done = null, cur = it;
      const back = () => { E.rep = done; E.replaceWith('comp:' + (u && u.kind === 'asset' ? 'panel' : it.kind), { quiet: true, batch: true }); done = null; };
      for (const c of tries) {
        if (brandCheck || (byNeed && u)) await ST().ready(c.i);
        done = swapIn(E, cur, c.i.id);
        if (done && brandCheck && !headOk(itemEl(E, done))) back();
        if (done && byNeed && u) {
          /* 그려진 블록을 다시 본다 — 칸을 너무 조금 채우거나, 보이는 글자에 항목 이름이 없으면 되돌린다 */
          const pile = /^c\d+$/.test(it.slot || '') && /^(status|gauge)$/.test(u.kind) && !topicsOf(u).length;   /* 여러 블록을 쌓아 채울 수 있는 칸 */
          const fits = u.kind === 'asset' ? naturalAsset(E, done, box) : natural(E, done, box, pile ? 0.18 : 0);
          const el = itemEl(E, done);
          if (!fits || (u.kind !== 'asset' && !AI().check(el, u.kind, topicsOf(u), visText(el)))) back();
          else if (pile) {
            u.ids = [done];
            await stackMore(E, u, box, pool, used.concat(c.i.id), used);
            const sum = u.ids.reduce((q, x) => { const i = E.byId(x); return q + (i.h * box.w) / i.w + 16; }, -16);
            if (sum < box.h * (dt ? 0.45 : 0.82)) { u.ids.slice(1).forEach((x) => { used.splice(used.indexOf(E.byId(x).ref), 1); E.page.items = E.page.items.filter((i) => i.id !== x); }); u.ids = null; back(); }
          }
        }
        if (done) break;
        cur = E.byId(E.rep) || cur;   /* 되돌리면 새 부품이 그 자리에 — 다음 후보는 그 부품에 */
      }
      /* 다른 칸 위에 얹어서 안 맞으면 제 열을 주고 다시 짠다 — 그래도 안 되면 뺀다 */
      if (u && u.kind === 'asset' && !done && !u.solo) return build(E, ans, Object.assign({}, opts, { mark, solo: (opts.solo || []).concat(u.needs[0].label) }));
      if (u && u.kind === 'asset' && !done) return build(E, ans, Object.assign({}, opts, { mark, drop: drop.concat({ label: u.needs[0].label, ok: false, why: '가진 블록이 이 칸에 맞지 않아 넣지 못했어요' }) }));
      if (u) { unitOf.delete(id); unitOf.set(done || cur.id, u); }
      if (done && u && u.kind === 'asset') { const x = E.byId(done), sx = ST().get(x.ref); if (sx.lib !== lib) { u.otherLib = ST().LIB_NAMES[sx.lib] || sx.lib; delete x.theme; foreign = true; } }
      if (done) {
        used.push(E.byId(done).ref);
        n++;
        if (brandCheck && ST().get(E.byId(done).ref).lib !== lib) other.delete('헤더');
        if (byNeed && u) {
          u.ids = u.ids || [done];
          if (u.kind === 'asset' ? !visText(itemEl(E, done)).includes(u.needs[0].label) : u.kind !== 'kpi' && u.kind !== 'gauge') retitle(E, done, AI().titleOf(u.needs[0], a.needs), u.kind === 'asset');
        }
      } else { keep++; if (uni && it.kind !== 'header') basic.add(it.kind); }
    }
    if (byNeed) {
      const SL = LY().slots(E.page.layout, E.BW, E.BH).filter((x) => LY().isCol(x.id) && !x.hollow);
      for (const sl of SL) {
        const inCol = E.items.filter((i) => i.slot === sl.id && !i.hide);
        if (!inCol.length || inCol.some((i) => i.t !== 'stock' || ST().get(i.ref).chain)) continue;
        const bottom = Math.max(...inCol.map((i) => { const v = E.geoOf(i); return v.y + v.h; }));
        if ((bottom - sl.y) / sl.h >= 0.82 || dt) continue;
        const ids = [...unitOf].filter(([id]) => inCol.some((i) => i.id === id));
        const last = ids[ids.length - 1];
        if (!last) continue;
        const [id, u] = last;
        if (u.kind === 'asset') {
          /* 영상 · 지도 하나만 든 열 — 열을 넓혀 높이까지 채운다(화면의 절반 · 두 열이면 66% 까지) */
          const L0 = E.page.layout, cs = (L0.cols || []).slice(), ci = +sl.id.slice(1), sx = ST().get(E.byId(id).ref);
          if (inCol.length === 1 && cs.length > 1 && cs[ci]) {
            const all = LY().slots(L0, E.BW, E.BH).filter((x) => LY().isCol(x.id)), tot = all.reduce((q, x) => q + x.w, 0);
            const txt = [...itemEl(E, id).querySelectorAll('[data-node-id]')].filter((x) => !x.children.length && x.textContent.trim()).length;
            const w = Math.min(sl.h * sx.w / sx.h, tot * (cs.length === 2 ? 0.66 : 0.5), txt > 8 ? sx.w * 1.75 : 9e9);
            if (w > sl.w * 1.05) { const rest = tot - sl.w; L0.cols = all.map((x) => +((x.id === sl.id ? w : x.w * (tot - w) / rest) / 100).toFixed(3)); L0.c0 = L0.cols.slice(); E.draw(); }
          }
          continue;
        }
        (u.ids || []).slice(1).forEach((x) => { E.page.items = E.page.items.filter((i) => i.id !== x); });
        u.ids = null;
        E.rep = id;
        E.replaceWith('comp:' + (u.kind === 'asset' ? 'panel' : u.kind), { quiet: true, batch: true });
        unitOf.delete(id); unitOf.set(E.rep, u);
        n--; keep++; basic.add(u.kind);
      }
    }
    E.endReplace();
    E.select([]);
    if (foreign && !a.color && WEMB2.tint.seedOf(lib)) { a.autoColor = 1; E.setGlobals({ primary: WEMB2.tint.seedOf(lib) }, true); }
    E.draw();
    /* 기본 헤더 — 이름이 없으면 화면 이름, 메뉴는 말한 항목에서 */
    const bh = byNeed && E.items.find((i) => i.slot === 'header' && i.t === 'comp');
    if (bh) bh.data = Object.assign({}, bh.data, { system: a.sys || a.place || '', menus: menusOf(a), active: 0 });
    unitOf.forEach((u, id) => setData(id));
    /* 한 디자인 — 그 디자인의 면 · 테두리 · 글자를 재서 기본 부품에 입힌다 */
    let skin = null;
    if (uni && keep) {
      await ST().ready(E.items.filter((i) => i.t === 'stock').map((i) => ST().get(i.ref)).filter(Boolean));
      const probes = await probeBlocks(lib);
      await frame();
      skin = measureSkin(E, lib, probes);
      if (skin || byNeed) E.setGlobals({ skin: skin || { fill: 1, lib } }, true);
    }
    E.draw();   /* 기본 부품을 그 디자인 색(baseColors) · 모양(skin)으로 다시 */
    /* 검증 — 항목마다 화면에 보이는 글자와 대조. 템플릿 블록이 틀리면 그 자리에서 이름 맞는 부품으로 바꾸고 다시 본다 */
    if (byNeed) {
      await frame();
      const look = (id, u, x) => { const el = itemEl(E, id); if (!el) return false; const t = visText(el); return u.kind === 'asset' ? (E.byId(id) || {}).t === 'stock' && (t.length > 0 || !!el.querySelector('img, svg, canvas, video')) : (E.byId(id) || {}).t === 'comp' ? (x.topic ? AI().topicHit(t, x.topic) : t.length > 0) && fullyIn(el)
        : AI().check(el, u.kind, [x.topic].filter(Boolean), t) && (/^(kpi|gauge)$/.test(u.kind) || AI().topicHit(t, AI().titleOf(x, a.needs))); };
      for (const [id, u] of [...unitOf]) {
        const it = E.byId(id);
        if (!it || it.t !== 'stock' || u.kind === 'asset' || u.needs.every((x) => look(id, u, x))) continue;
        E.rep = id;
        E.replaceWith('comp:' + u.kind, { quiet: true, batch: true });
        const nid = E.rep;
        E.endReplace(); E.select([]);
        unitOf.delete(id); unitOf.set(nid, u);
        n--; keep++; basic.add(u.kind);
        setData(nid);
        E.draw();
      }
      await frame();
      const rows = [];
      unitOf.forEach((u, id) => u.needs.forEach((x) => {
        const it = E.byId(id), tpl = !!it && it.t === 'stock', s = tpl && ST().get(it.ref);
        const ok = !!it && !it.hide && look(id, u, x);
        const g0 = it && E.geoOf(it), cx = g0 && (g0.x + g0.w / 2) / E.BW, cy = g0 && (g0.y + g0.h / 2) / E.BH;
        const posOk = !x.pos || (!!g0 && ({ L: cx < 0.45, R: cx > 0.55, C: cx > 0.3 && cx < 0.7, T: g0.y < E.BH * 0.4, B: cy > 0.6 })[x.pos]);
        const area = (q) => { const z = E.byId(q), v = z && E.geoOf(z); return v ? v.w * v.h : 0; };
        const kvOf = (b) => [...document.querySelectorAll('#gsBoard .v2c-kpi' + (b ? '.big' : ':not(.big)') + ' b em')].map((e) => parseFloat(getComputedStyle(e).fontSize) || 0);
        const bigOk = !x.big || (u.kind === 'kpi' ? (() => { const g = kvOf(1), l = kvOf(0); return g.length && (l.length ? Math.min(...g) >= Math.max(...l) * 1.2 : Math.min(...g) >= 56); })() : [...unitOf.keys()].every((q) => q === id || area(q) <= area(id)));
        const more = (u.ids || []).map((q) => E.byId(q)).filter(Boolean);
        const tt = tpl ? (more.length > 1 ? more.map((q) => ST().get(q.ref).name).join(' · ') : Object.values((it.edits && it.edits.text) || {})[0] || s.name) : it && it.data && it.data.title;
        rows.push({ label: x.label, guess: x.guess || 0, many: x.many || 0, kind: u.kind, pos: x.pos || '', ok: ok && posOk && bigOk, id, tpl, title: (tt || ({ kpi: '큰 숫자 칸', gauge: '게이지 칸' })[u.kind] || KIND(u.kind)) + (u.otherLib ? ' (' + u.otherLib + ' 디자인에서 가져옴)' : ''), why: ok ? (posOk ? (bigOk ? '' : '화면에는 넣었지만 다른 칸보다 크게 두지 못했어요') : '화면에는 넣었지만 말씀하신 자리에 두지 못했어요') : (itemEl(E, id) && x.topic && !AI().topicHit(visText(itemEl(E, id)), x.topic) ? '화면 글자에 이 이름이 보이지 않아요' : '칸이 좁아 글자가 다 보이지 않아요') });
      }));
      rows.sort((x, y) => a.needs.findIndex((q) => q.label === x.label) - a.needs.findIndex((q) => q.label === y.label));
      report.unshift(...rows);
      if (dt) {
        const sc = E.items.find((i) => i.slot === 'scene');
        const s = sc && sc.t === 'stock' && ST().get(sc.ref);
        const sn = s && M().SCENE_NAME[s.lib], fitS = !!s && (!a.site || (M().SCENE_SITE[s.lib] || []).includes(a.site));
        report.unshift({ label: (a.site ? M().SITE_NAME[a.site] + ' ' : '') + '3D 장면', ok: fitS, tpl: !!s, title: sn || (s ? s.name.replace(/^.*[—-]\s+/, '') : ''),
          why: fitS ? '' : s ? M().SITE_NAME[a.site] + ' 모형이 없어요. 우선 「' + (sn || s.name) + '」을 넣었으니, 장면을 누르고 ⇄ 로 바꾸거나 사진을 올려 주세요' : '이 업종에 맞는 3D 장면이 없어 자리만 비워 두었어요' });
      }
      const hd = E.items.find((i) => i.slot === 'header'), ht = hd ? visText(itemEl(E, hd.id)) : '';
      if (a.co) report.push({ label: '회사 이름 ' + a.co, ok: ht.includes(a.co), title: '헤더', why: ht.includes(a.co) ? '' : '헤더에 보이지 않아요' });
      if (a.sys) report.push({ label: '시스템 이름 ' + a.sys, ok: ht.includes(a.sys), title: '헤더', why: ht.includes(a.sys) ? '' : '헤더에 보이지 않아요' });
    }
    E.commit();
    if (E.squash) E.squash(mark);
    const res = { key: p.key, lib, libName: ln, n, keep, other: [...other], basic: [...basic], skin: !!skin, ans: a, report };
    if (opts.quiet) return res;
    WEMB2.toast('요구대로 화면을 짰어요 — ' + ln + ' 디자인 블록 ' + n + '개' + (keep ? ' · 기본 부품 ' + keep + '개' : '') +
      (other.size ? '. ' + [...other].join(' · ') + '는 이 디자인에 없어 다른 디자인에서 가져왔어요' : '. 블록을 누르고 ⇄ 로 바꿔 보세요'), other.size ? 'warn' : '');
    return res;
  }
  const KIND = (k) => M().KIND_NAME[k] || k;
  const menusOf = (a) => ['종합현황'].concat([['status', '설비 현황'], ['chart', '추이 분석'], ['events', '알람'], ['table', '이력']].filter((m) => a.needs.some((n) => n.kind === m[0])).map((m) => m[1]));
  /* 모양을 잴 견본 — 그 디자인의 보통 패널 몇 개(화면에 안 실려도 잰다) */
  async function probeBlocks(lib) {
    const box = { w: 460, h: 300 }, seen = new Set(), out = [];
    ['chart', 'status', 'table', 'events', 'panel'].forEach((k) => M().rank(k, box, { lib, strict: true, minK: 0.5 }).filter((c) => M().whole(c.i)).slice(0, 2).forEach((c) => { if (!seen.has(c.i.id)) { seen.add(c.i.id); out.push(c.i); } }));
    const list = out.slice(0, 6);
    await ST().ready(list);
    return list;
  }

  /* 그 디자인의 '모양' 재기 — 화면에 실린 그 디자인 패널 블록마다
     · 면: 블록 넓이의 45% 넘게 덮는 가장 바깥 면(배경색 · 모서리 · 테두리). 지금 테마와 밝기가 어긋난 면(어두운 테마에 흰 카드)은 버린다
     · 제목: 블록 위쪽 18% 안 첫 글자(색 · 크기 · 굵기 · 글꼴), 면 위에 따로 있으면 title.out(제목이 판 밖)
     · 값 글자(16px 이상) · 이름표 글자(14px 이하)의 무채색
     여러 블록에서 가장 많이 나온 값을 쓴다 → comps.skinOf 가 기본 부품 토큰 · 모양(tout)으로 */
  function measureSkin(E, lib, probes) {
    const board = E.els && E.els.board;
    if (!board) return null;
    const dark = E.P.theme !== 'light';
    const rgb = (c) => { const m = /rgba?\(([^)]+)\)/.exec(c || ''); if (!m) return null; const v = m[1].split(/[\s,/]+/).filter(Boolean).map(Number); return { r: v[0], g: v[1], b: v[2], a: v.length > 3 ? v[3] : 1 }; };
    const css = (o) => (o.a < 0.99 ? `rgba(${o.r},${o.g},${o.b},${+o.a.toFixed(2)})` : '#' + [o.r, o.g, o.b].map((x) => Math.round(x).toString(16).padStart(2, '0')).join(''));
    const lum = (o) => (0.2126 * o.r + 0.7152 * o.g + 0.0722 * o.b) / 255;
    const sat = (o) => { const mx = Math.max(o.r, o.g, o.b), mn = Math.min(o.r, o.g, o.b); return mx ? (mx - mn) / mx : 0; };
    const its = E.items.filter((i) => {
      if (i.t !== 'stock' || i.hide) return false;
      const s = WEMB2.stock.get(i.ref);
      return s && s.lib === lib && !/^(header|scene|nav)$/.test(M().kindOf(s));
    });
    const els = its.map((it) => board.querySelector('.v2-item[data-id="' + it.id + '"] .v2-inner')).filter(Boolean);
    /* 견본 — 판 밖에 잠깐 그려 재고 지운다 */
    const hosts = (probes || []).map((i) => {
      const h = document.createElement('div');
      h.className = 'v2-probe';
      h.style.cssText = 'position:absolute;left:-20000px;top:0;width:' + i.w + 'px;height:' + i.h + 'px;visibility:hidden;pointer-events:none';
      h.innerHTML = '<div class="v2-inner" style="width:' + i.w + 'px;height:' + i.h + 'px">' + WEMB2.stock.render(i, E.P.theme) + '</div>';
      board.appendChild(h);
      els.push(h.firstElementChild);
      return h;
    });
    const tally = {};
    const vote = (k, v, w) => { if (v == null || v === '') return; tally[k] = tally[k] || {}; tally[k][v] = (tally[k][v] || 0) + (w || 1); };
    els.forEach((el) => {
      const R = el.getBoundingClientRect(), A = R.width * R.height;
      if (A < 400) return;
      let box = null, title = null;
      const nodes = el.querySelectorAll('*');
      for (let k = 0; k < nodes.length && k < 2500; k++) {
        const nd = nodes[k];
        const r = nd.getBoundingClientRect();
        const cs = getComputedStyle(nd);
        /* 면 — 블록 넓이의 45% 넘게 덮는 가장 바깥 면(배경 · 그라데이션 · SVG 채움) */
        if (!box && r.width * r.height >= A * 0.45) {
          let c = rgb(cs.backgroundColor);
          if ((!c || c.a < 0.2) && /gradient/.test(cs.backgroundImage)) c = rgb(cs.backgroundImage);
          if ((!c || c.a < 0.2) && nd instanceof SVGElement && /^(rect|path)$/i.test(nd.tagName)) { c = rgb(cs.fill); if (c) c.a *= +cs.fillOpacity || 1; }
          if (c && c.a >= 0.2 && (dark ? lum(c) < 0.45 : lum(c) > 0.6)) {
            box = { r, bg: css(c), rad: Math.max(0, Math.min(20, parseFloat(cs.borderTopLeftRadius) || 0)) };
            const bw = parseFloat(cs.borderTopWidth) || 0, bc = bw > 0 && cs.borderTopStyle !== 'none' ? rgb(cs.borderTopColor) : null;
            if (bc && bc.a > 0.1) { box.line = css(bc); box.bw = Math.min(2, bw); }
          }
        }
        /* 글자 — 첫 글자 = 제목(블록 위쪽 18% 안), 나머지는 값(굵고 큼) · 이름표(작음) */
        const own = [...nd.childNodes].some((t) => t.nodeType === 3 && t.textContent.trim().length > 0);
        if (!own) continue;
        const c = rgb(cs.color);
        if (!c || c.a < 0.3) continue;
        const fs = parseFloat(cs.fontSize) || 14, fw = parseInt(cs.fontWeight, 10) || 400;
        if (!title && r.top - R.top < R.height * 0.18) { title = { r, c: css(c), fs, fw, font: cs.fontFamily }; continue; }
        if (dark ? lum(c) < 0.35 : lum(c) > 0.65) continue;
        if (fs >= 16 && sat(c) < 0.35) vote('tx', css(c), fs);
        else if (fs <= 14 && sat(c) < 0.35) vote('tx2', css(c));
      }
      if (box) {
        vote('bg', box.bg, 2);
        vote('rad', box.rad);
        if (box.line) vote('line', box.line + '|' + box.bw);
      }
      if (title) {
        vote('tc', title.c); vote('tfs', Math.round(title.fs)); vote('tfw', title.fw); vote('font', title.font);
        if (box) vote('tout', title.r.bottom <= box.r.top + 3 ? 1 : 0);
      }
    });
    hosts.forEach((h) => h.remove());
    const top = (k, d) => { const t = tally[k]; if (!t) return d; return Object.keys(t).sort((p, q) => t[q] - t[p])[0]; };
    const bg = top('bg', '');
    if (!bg) return null;
    const ln = top('line', '');
    return {
      lib, theme: E.P.theme, bg, r: +top('rad', 8),
      line: ln ? ln.split('|')[0] : '', bw: ln ? +ln.split('|')[1] : 0,
      tx: top('tx', ''), tx2: top('tx2', ''),
      title: { c: top('tc', ''), fs: +top('tfs', 15), fw: +top('tfw', 700), out: top('tout', '0') === '1' },
      font: top('font', ''),
    };
  }

  /* ── 섞인 디자인 · 한 디자인으로 맞추기 ── */
  function mix(E) {
    const by = {};
    E.items.forEach((i) => {
      if (i.t !== 'stock' || i.hide) return;
      const s = WEMB2.stock.get(i.ref);
      if (!s || !s.lib) return;
      by[s.lib] = (by[s.lib] || 0) + 1;
    });
    return Object.keys(by).map((lib) => ({ lib, name: WEMB2.stock.LIB_NAMES[lib] || lib, n: by[lib] })).sort((p, q) => q.n - p.n);
  }
  function unify(E, lib) {
    const ids = E.items.filter((i) => {
      if (i.t !== 'stock' || i.hide || (i.lock && !E.sceneLike(i))) return false;
      const s = WEMB2.stock.get(i.ref);
      return s && s.lib !== lib;
    }).map((i) => i.id);
    const used = E.items.filter((i) => i.t === 'stock').map((i) => i.ref);
    let n = 0, left = 0;
    ids.forEach((id) => {
      const it = E.byId(id);
      if (!it) return;
      const kind = WEMB2.panels.repKindOf(it);
      const box = E.geoOf(it);
      const c = M().rank(kind, box, { lib, strict: true, not: used, minK: kind === 'scene' ? 0 : 0.5 })[0];
      if (c && swapIn(E, it, c.i.id)) { used.push(c.i.id); n++; } else left++;
    });
    E.endReplace();
    E.select([]);
    E.commit();
    WEMB2.toast(n ? (WEMB2.stock.LIB_NAMES[lib] || lib) + ' 디자인으로 블록 ' + n + '개를 맞췄어요' + (left ? ' · ' + left + '개는 맞는 블록이 없어 그대로예요' : '') + ' (Ctrl+Z 로 되돌리기)' : '맞출 블록을 찾지 못했어요 — 이 디자인에는 같은 용도의 블록이 없어요');
    return { n, left };
  }
  return { plan, unitsOf, build, visText, mix, unify, measureSkin, WANTS, WHERE, PRI, norm };
})();
