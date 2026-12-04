/* ── 맞춤(fit) — 블록 크기 · 배율 규칙 한 곳 ──

   "자리(상자)에 무엇을 넣어도 찌그러지지 않고 꼭 맞게, 디자인 · 내용만 바뀐다"를 지키는 규칙은 모두 여기 있다.
   틀 배치(layout) · 그리기(render) · 교체(editor) · 기본 부품(comps)은 이 함수들만 부른다 — 한 곳만 고치면 다 같이 바뀐다.

   블록 하나 = 원래 크기(nat) + 자리 상자(w × h) → 배율 k 하나(가로 · 세로 같음). 그리는 방식(mode)은 다섯 가지:
     cover   장면 칸 · 바탕 화면 — 비율 지켜 꽉 채우고 넘치는 곳은 자른다
     fixed   고정 짜임 템플릿 패널(Figma 에서 옮긴 고정 px, it.rw × rh = 원래 크기) — k 는 원래 크기가 상자에 들어가는 작은 쪽,
             남는 쪽은 짜임을 펼쳐 채운다(stretch — 템플릿 때 미리 구운 펼침 표시 fit-hints.js, 없으면 그 자리에서 잰다)
     flow    다시 흐르는 블록(표준 패널 chain · 잘라 온 조각 · 헤더) — 가로 배율 k = w / nw, 높이는 상자 ÷ k 로 다시 흐른다
     comp    기본 부품 — k = w / nw(세로가 원래의 절반 아래로 눌리지 않을 만큼까지), 남는 쪽은 다시 흐른다
     letter  그 밖의 템플릿 블록(자유 배치로 놓은 그대로) — 비율 지켜 상자 가운데
   항목 데이터 판(SV) — 규칙이 바뀌어 항목에 새 값이 필요하면 SV 를 올리고 migrate 에 바꾸는 법을 적는다(store.load 가 부름). */
window.WEMB2 = window.WEMB2 || {};
WEMB2.fit = (function () {
  const ST = () => WEMB2.stock;
  const SV = 2;
  const WARN_K = 0.6;   /* 이 아래 글자 배율이면 '글자가 작아요' 알림 */
  const asset = (it) => (it && it.ref && ST() ? ST().get(it.ref) : null) || {};
  const isScene = (it) => it.t === 'stock' && it.fit === 'cover';

  /* 다시 흐르게 둔 블록 — 표준 패널(chain) 이거나 상자에 맞추도록 표시한(it.flex) 것 */
  const reflowable = (it) => it.t === 'stock' && it.fit !== 'cover' && (!!it.flex || !!asset(it).chain);
  /* 고정 짜임 블록의 원래 크기 — flex 인데 자산이 표준 패널이 아닌 것(교체로 들어온 템플릿 패널). 값은 it.rw × rh(migrate 가 채움) */
  const rwOf = (it) => (it.t === 'stock' && reflowable(it) && !asset(it).chain && it.rw > 0 && it.rh > 0 ? [it.rw, it.rh] : null);
  /* rw 를 적어야 하는 블록인가 — 잘라 온 조각(cut:) · 헤더(hdr:) · 표준 패널 · 화면 통째는 아니다 */
  const wantsRW = (it) => it.t === 'stock' && !!it.flex && !asset(it).chain && !/^(cut|hdr|scr):/.test(it.ref || '') && asset(it).cat !== 'screen';
  /* 그릴 때의 원래 크기(배율 기준) */
  const natural = (it) => (it.t !== 'stock' ? { w: it.w, h: it.h } : { w: it.nw || it.w, h: it.nh || it.h });
  /* 틀 배치 때의 원래 크기 — 템플릿에서 잰 원래 상자(it.o) · 스톡 크기 · 기본 부품 크기 */
  function natOf(it) {
    if (it.o) return [it.o[2], it.o[3]];
    if (it.t === 'stock') return [it.nw || it.w || 1, it.nh || it.h || 1];
    const C = WEMB2.comps, sz = C && C.SIZE && C.SIZE[it.kind];
    return sz ? [sz[0], sz[1]] : [it.w || 400, it.h || 300];
  }
  /* 기본 부품 배율 */
  const compK = (it) => (it.t === 'comp' && it.kind !== 'scene' && it.nw > 0 && it.nh > 0 ? Math.max(0.3, Math.min(4, it.w / it.nw, (2 * it.h) / it.nh)) : 1);

  /* 상자 안 그리기 계획 — { mode, k, iw, ih, left, top, root:[w,h]|null, stretch:{rw,rh,W,H}|null } */
  function plan(it) {
    const n = natural(it), w = it.w, h = it.h;
    if (isScene(it)) { const k = Math.max(w / n.w, h / n.h); return { mode: 'cover', k, iw: n.w, ih: n.h, left: (w - n.w * k) / 2, top: (h - n.h * k) / 2 }; }
    const rr = rwOf(it);
    if (rr) {
      const k = Math.min(w / rr[0], h / rr[1], w / n.w), W = w / k, H = h / k;
      return { mode: 'fixed', k, iw: W, ih: H, left: 0, top: 0, stretch: { rw: rr[0], rh: rr[1], W, H } };
    }
    if (it.t === 'stock' && reflowable(it)) { const k = w / n.w; return { mode: 'flow', k, iw: n.w, ih: h / k, left: 0, top: 0, root: [n.w, h / k] }; }
    if (it.t === 'stock') { const k = Math.min(w / n.w, h / n.h); return { mode: 'letter', k, iw: n.w, ih: n.h, left: (w - n.w * k) / 2, top: (h - n.h * k) / 2 }; }
    if (it.t === 'comp') { const k = compK(it); if (k !== 1) return { mode: 'comp', k, iw: w / k, ih: h / k, left: 0, top: 0 }; }
    return { mode: 'fill', k: 1 };
  }
  const css = (p) => (p.mode === 'fill' ? 'width:100%;height:100%' : 'width:' + p.iw + 'px;height:' + p.ih + 'px;' + (p.left || p.top ? 'left:' + p.left + 'px;top:' + p.top + 'px;' : '') + 'transform:scale(' + p.k + ')');
  /* 글자 배율(알림용) — 화면 통째 · 장면 · 글자 상자는 해당 없음 */
  const textK = (it) => (it.t === 'stock' && (isScene(it) || asset(it).cat === 'screen') ? 1 : it.t === 'stock' || it.t === 'comp' ? plan(it).k : 1);

  /* 틀이 상자를 정한 뒤 원래 크기를 배율 k 에 맞춘다 — 다시 흐르는 블록 · 기본 부품은 nw = w / k */
  function setNat(it, k) {
    if ((it.t === 'stock' && reflowable(it)) || (it.t === 'comp' && it.kind !== 'scene')) { it.nw = Math.round(it.w / k); it.nh = Math.round(it.h / k); }
  }
  /* 교체 — 장면 칸은 cover, 화면 통째는 비율 지켜 가운데, 나머지는 상자에 맞춘다. */
  function swapSize(it, old, opt) {
    Object.assign(it, { x: old.x, y: old.y, w: old.w, h: old.h });
    if (it.t !== 'stock') return;
    const s = asset(it);
    if (opt.scene) { it.fit = 'cover'; return; }
    if (s.cat === 'screen') {
      if (opt.keepBox) return;   /* 직접 교체는 바깥 상자를 남기고 내부에서 맞춘다 */
      const k = Math.min(old.w / it.nw, old.h / it.nh);
      it.w = Math.round(it.nw * k); it.h = Math.round(it.nh * k);
      it.x = Math.round(old.x + (old.w - it.w) / 2); it.y = Math.round(old.y + (old.h - it.h) / 2);
      return;
    }
    it.flex = 1; it.rw = it.nw; it.rh = it.nh;
    /* 글자 배율 — 원래 블록이 다시 흐르는 블록이면 그 배율(이웃과 같게), 아니면 원래 크기가 상자에 들어가는 배율(1 이하) */
    const k0 = (old.flex || old.t === 'comp') && old.nw ? old.w / old.nw : Math.min(1, old.w / it.rw, old.h / it.rh);
    it.nw = Math.round(old.w / k0); it.nh = Math.round(old.h / k0);
  }
  /* 열 배율 — 틀을 앉힐 때의 열 비율(L.c0) 대비 지금 열 몫. 열을 넓히면 1 보다 크고 줄이면 작다 */
  function colF(L) {
    const cr = (L.cols && L.cols.length ? L.cols : [1]).map((v) => Math.max(0.05, +v || 1));
    const c0 = L.c0 && L.c0.length === cr.length ? L.c0.map((v) => Math.max(0.05, +v || 1)) : cr;
    const sr = cr.reduce((a, b) => a + b, 0), s0 = c0.reduce((a, b) => a + b, 0);
    return (sid) => { const i = /^c[0-9]+$/.test(sid) ? +sid.slice(1) : NaN; return isFinite(i) && cr[i] ? (cr[i] / sr) / (c0[i] / s0) : 1; };
  }

  /* 항목 데이터 판 올리기 — 프로젝트를 읽을 때 한 번(store.load). 바꿨으면 true
     2: 고정 짜임 블록 rw/rh(예전 판에서 교체한 블록) · 기본 부품 nw/nh · 틀 열 배율 기준 c0 */
  function migrate(p) {
    if (!p || (p.sv || 0) >= SV) return false;
    (p.pages || []).forEach((pg) => {
      const L = pg.layout;
      if (L && L.cols && !(L.c0 && L.c0.length === L.cols.length)) L.c0 = L.cols.slice();
      (pg.items || []).forEach((it) => {
        if (wantsRW(it) && !(it.rw > 0 && it.rh > 0)) { const s = asset(it); if (s.w > 0 && s.h > 0) { it.rw = +s.w; it.rh = +s.h; } }
        if (it.t === 'comp' && it.kind !== 'scene' && !(it.nw > 0)) { it.nw = it.w; it.nh = it.h; }
      });
    });
    p.sv = SV;
    return true;
  }

  /* ── 짜임 펼치기(fixed) ──
     원래 크기에서 노드마다 "부모가 넓어진(높아진) 만큼 중 몇을 받나(wx · wy)", "absolute 로 오른쪽(아래)에 붙어 따라 옮겨지나(mx · my)"를 정한다.
     - 부모 폭(높이) 85% 이상을 덮는 자식(바탕 · 본문 · 툴바 · 표 줄)은 1
     - 가로 flex 줄(양끝 · 가운데 정렬 아님 · flex-grow 없음)은 자식 폭 비율로 나눠 갖는다 → 표 칸이 같이 넓어진다
     - 세로 flex 는 뚜렷이 큰 자식(부모 높이 40% 이상 · 다음 것의 1.5배 이상)만 1, 고만고만한 줄(목록 행)은 0
     - 스크롤 목록(overflow auto · scroll) 안은 세로 0
     이 표시는 템플릿 자산마다 미리 구워 둔다(tools/fit-hints.js → app/js/fit-hints.js, 사람이 고칠 것은 WEMB2_FIT_OVR).
     구운 것이 없거나 자산 짜임이 바뀌었으면(노드 수 다름) 그 자리에서 같은 규칙으로 잰다 */
  const LEAF = /^(svg|img|canvas|video|iframe)$/;
  /* 노드 열쇠 — data-node-id(같은 id 가 여럿이면 #순번), 없으면 부모 열쇠 > 자식 번호. 복제(~k) 노드는 원래 노드 표시를 쓴다 */
  function keys(root) {
    const K = new Map(), seen = {};
    const walk = (e, pk) => {
      [...e.children].forEach((c, i) => {
        const nid = c.getAttribute('data-node-id');
        let k;
        if (nid) { const b = nid.replace(/~[0-9]+$/, ''); const n = nid === b ? (seen[b] = (seen[b] || 0) + 1) - 1 : 0; k = b + (n ? '#' + n : ''); }
        else k = pk + '>' + i;
        K.set(c, k);
        if (!LEAF.test(c.tagName.toLowerCase())) walk(c, k);
      });
    };
    walk(root, '');
    return K;
  }
  /* 자연 크기 자리 재기 — 뿌리가 원래 크기(rw)로 그려져 있을 때 */
  function measure(root, rw) {
    const Rr = root.getBoundingClientRect(), u = Rr.width / rw;
    if (!u) return null;
    const geo = new Map();
    const walk = (e) => {
      for (const c of e.children) {
        const tag = c.tagName.toLowerCase(), cs = getComputedStyle(c), r = c.getBoundingClientRect();
        if (cs.display === 'none' || (!r.width && !r.height)) continue;
        geo.set(c, { x: (r.left - Rr.left) / u, y: (r.top - Rr.top) / u, w: r.width / u, h: r.height / u, pos: cs.position, disp: cs.display, dir: cs.flexDirection, wrap: cs.flexWrap, jc: cs.justifyContent, grow: parseFloat(cs.flexGrow) || 0, left: parseFloat(cs.left), top: parseFloat(cs.top), ov: cs.overflowY, leaf: LEAF.test(tag) });
        if (!LEAF.test(tag)) walk(c);
      }
    };
    walk(root);
    const rc = getComputedStyle(root);
    return { map: geo, root: { x: 0, y: 0, w: rw, h: Rr.height / u, disp: rc.display, dir: rc.flexDirection, wrap: rc.flexWrap, jc: rc.justifyContent, ov: rc.overflowY }, n: geo.size };
  }
  /* 펼침 표시 정하기 — Map(노드 → [wx, wy, mx, my]) */
  function weigh(root, geo) {
    const G = geo.map, Wt = new Map();
    const visit = (p, pg) => {
      const kids = [...p.children].filter((c) => G.has(c));
      if (!kids.length) return;
      const flow = kids.filter((c) => !/absolute|fixed/.test(G.get(c).pos));
      const row = /flex/.test(pg.disp) && !/column/.test(pg.dir) && !/wrap/.test(pg.wrap);
      const col = /flex/.test(pg.disp) && /column/.test(pg.dir);
      const spread = /space-|center|end|right/.test(pg.jc);
      const scroll = /auto|scroll/.test(pg.ov || '');
      const wx = new Map(), wy = new Map();
      kids.forEach((c) => { const g = G.get(c); wx.set(c, g.w >= pg.w * 0.85 ? 1 : 0); wy.set(c, g.h >= pg.h * 0.85 ? 1 : 0); });
      if (row && !spread && flow.length && !flow.some((c) => G.get(c).grow > 0)) {
        const tot = flow.reduce((t, c) => t + G.get(c).w, 0) || 1;
        flow.forEach((c) => wx.set(c, G.get(c).w / tot));
      }
      if (col && !spread && flow.length && !flow.some((c) => G.get(c).grow > 0)) {
        const hs = flow.map((c) => G.get(c).h).sort((a, b) => b - a);
        const big = flow.find((c) => G.get(c).h === hs[0]);
        const lone = hs[0] >= pg.h * 0.4 && (hs.length < 2 || hs[0] >= hs[1] * 1.5);
        flow.forEach((c) => wy.set(c, lone && c === big ? 1 : 0));
      }
      kids.forEach((c) => {
        const g = G.get(c), x = wx.get(c), y = scroll ? 0 : wy.get(c);
        const abs = /absolute|fixed/.test(g.pos);
        const mx = abs && x < 0.001 && g.x + g.w / 2 - pg.x > pg.w / 2 && isFinite(g.left) ? 1 : 0;
        const my = abs && y < 0.001 && !scroll && g.y + g.h / 2 - pg.y > pg.h / 2 && isFinite(g.top) ? 1 : 0;
        Wt.set(c, [x, y, mx, my]);
        if (!g.leaf) visit(c, g);
      });
    };
    visit(root, geo.root);
    return Wt;
  }
  /* 구운 표시 — 'n' 노드 수(짜임이 바뀌었는지 보는 서명), 'w' 열쇠 → [wx, wy, mx, my](0 아닌 것만) */
  const r3 = (v) => Math.round(v * 1000) / 1000;
  function bake(root, rw) {
    const geo = measure(root, rw);
    if (!geo) return null;
    const Wt = weigh(root, geo), K = keys(root), w = {};
    Wt.forEach((v, el) => { if (v.some((x) => x > 0.0005)) w[K.get(el)] = v.map(r3); });
    return { n: geo.n, w };
  }
  /* 쓸 표시 — 구운 것(노드 수가 같을 때만 — 자산 짜임이 바뀌었으면 그 자리에서 잰다) 위에 사람이 고친 것(fit-overrides.js) */
  function weightsFor(ref, geo, root) {
    const H = (window.WEMB2_FIT_HINTS || {})[ref], O = (window.WEMB2_FIT_OVR || {})[ref];
    const baked = !!(H && H.n === geo.n);
    let Wt;
    if (baked || O) {
      const K = keys(root);
      if (baked) { Wt = new Map(); geo.map.forEach((g, el) => Wt.set(el, H.w[K.get(el)] || [0, 0, 0, 0])); }
      else Wt = weigh(root, geo);
      if (O) geo.map.forEach((g, el) => { const v = O[K.get(el)]; if (v) Wt.set(el, v); });
    } else Wt = weigh(root, geo);
    return { Wt, baked };
  }
  /* inner.__stretch = { rw, rh, W, H, ref } 대로 펼친다. 넣은 style 은 적어 두었다가(root.__applied) 크기가 바뀌면 걷고 다시 */
  function stretch(inner) {
    const root = inner.firstElementChild, st = inner.__stretch;
    if (!root) return;
    if (root.__applied) { root.__applied.forEach(([e, ps]) => ps.forEach((p) => e.style.removeProperty(p))); root.__applied = null; }
    if (!st) return;
    const { rw, rh, W, H } = st;
    if (!root.__geo) {
      const geo = measure(root, rw);
      if (!geo) return;
      root.__geo = geo;
      const r = weightsFor(st.ref, geo, root);
      root.__wt = r.Wt; root.__baked = r.baked;
    }
    const G = root.__geo.map, Wt = root.__wt, done = [];
    const set = (e, p, v) => { e.style.setProperty(p, v, 'important'); let rec = done.find((d) => d[0] === e); if (!rec) done.push(rec = [e, []]); if (!rec[1].includes(p)) rec[1].push(p); };
    set(root, 'width', W + 'px'); set(root, 'height', H + 'px');
    const visit = (p, gx, gy) => {
      [...p.children].forEach((c) => {
        const g = G.get(c);
        if (!g) return;
        const [wx, wy, mx, my] = Wt.get(c) || [0, 0, 0, 0];
        const dx = gx * wx, dy = gy * wy;
        if (mx && gx > 0.5) set(c, 'left', g.left + gx + 'px');
        if (my && gy > 0.5) set(c, 'top', g.top + gy + 'px');
        if (dx > 0.5) { set(c, 'width', g.w + dx + 'px'); set(c, 'max-width', 'none'); set(c, 'flex-basis', 'auto'); }
        if (dy > 0.5) { set(c, 'height', g.h + dy + 'px'); set(c, 'max-height', 'none'); }
        if (!g.leaf && (dx > 0.5 || dy > 0.5)) visit(c, dx, dy);
      });
    };
    visit(root, Math.max(0, W - rw), Math.max(0, H - rh));
    root.__applied = done;
  }

  return { SV, WARN_K, reflowable, rwOf, wantsRW, natural, natOf, compK, plan, css, textK, setNat, swapSize, colF, migrate, keys, measure, weigh, bake, stretch };
})();
