/* ── 반응형 — 기본 · 와이드 ──

   템플릿은 Figma 를 그대로 옮긴 1920×1080 절대 배치라, 캔버스 크기만 바꿔서는 반응형이 되지 않는다.
   그래서 와이드에서는 '배치 규칙'으로 다시 놓는다. 기본(데스크톱) 배치는 그대로 원본이다.

   와이드(2560×1080) — Figma 의 제약(constraints)처럼
     · 화면 폭을 거의 다 쓰는 블록(템플릿 화면)은 늘인다. 안쪽도 같은 규칙으로: 폭 전체를 쓰는 판(헤더 · 바탕)은 늘이고,
       나머지는 자리에 따라 왼쪽 · 가운데 · 오른쪽에 붙인다(왼쪽 열은 왼쪽 끝, 오른쪽 열은 오른쪽 끝, 가운데는 가운데).
       Flex · Grid 판은 늘이기만 하면 스스로 다시 배치되므로 안으로 들어가지 않는다.
     · WEMB 표준 화면(fluid — V1 의 flex · grid 짜임)은 보정 없이 칸만 넓힌다. 패널 · 차트 · 표가 폭에 맞춰 다시 흐른다.
     · 작은 블록은 놓인 자리(왼쪽 · 가운데 · 오른쪽 3분의 1)에 따라 같이 붙는다.
   (모바일 쌓기 모드는 2026-11-27 사용자 지시로 뺐다.)

   와이드에서 따로 저장되는 것 — it.dev.wide = { geo:{x,y,w}, style:{노드:{css}}, hide:[노드], move:{노드:{x,y}} }
   (GrapesJS 의 기기별 스타일과 같은 생각). 글자(edits.text)는 공통이다.
   이 파일은 상태를 바꾸지 않는다 — derive 가 그릴 사본을 만들고, layout 이 그린 DOM 에 배치 스타일을 덧입힌다. */
window.WEMB2 = window.WEMB2 || {};
WEMB2.responsive = (function () {
  const DEV = {
    desktop: { label: '기본', w: null, h: null },
    wide: { label: '와이드', w: 2560, h: 1080 },
  };

  function mergeEdits(it, dev) {
    const b = it.edits || {};
    if (dev === 'desktop') return b;
    const d = (it.dev && it.dev[dev]) || {};
    const style = Object.assign({}, b.style);
    Object.keys(d.style || {}).forEach((n) => { style[n] = Object.assign({}, style[n], d.style[n]); });
    return { text: b.text, hide: [...new Set([].concat(b.hide || [], d.hide || []))], style, move: d.move || {} };
  }
  const devGeo = (it, dev) => it.dev && it.dev[dev] && it.dev[dev].geo;
  const wideStretch = (it) => it.wideStretch ?? it.fit !== 'cover';

  /* 그릴 사본 — { items(원래 z 순서), W, H, map(id → 사본) } */
  function derive(P, page, dev) {
    const base = P.size;
    /* 화면 틀(app/js/layout.js) — 칸에 든 항목의 자리 · 크기는 틀이 정한다 */
    if (!DEV[dev] || dev === 'desktop') { if (page.layout && WEMB2.layout) WEMB2.layout.apply(page.items, page.layout, base.w, base.h); return { items: page.items, W: base.w, H: base.h, map: null }; }
    const W = DEV[dev].w;
    const map = new Map();
    const mk = (it, extra) => { const d = Object.assign({}, it, { edits: mergeEdits(it, dev), _src: it, _lay: null }, extra); map.set(it.id, d); return d; };
    if (dev === 'wide') {
      const ex = W - base.w;
      page.items.forEach((it) => {
        const o = devGeo(it, dev);
        let d;
        if (it.w >= base.w * 0.9 && wideStretch(it)) {
          const w = (!it.slot || !page.layout ? o?.w : null) ?? it.w + ex;
          const s = it.nw ? it.w / it.nw : 1;
          const extra = (w - it.w) / s;
          const st = it.fit !== 'cover' && it.t === 'stock' && WEMB2.stock.get(it.ref);
          /* fluid(WEMB 표준 = V1 flex · grid 화면)은 칸만 넓히면 스스로 다시 놓인다 — 제약식 보정은 Figma 절대 배치 템플릿에만 */
          d = mk(it, { w, nw: it.nw && it.fit !== 'cover' ? it.nw + extra : it.nw, _lay: st && !st.fluid && extra > 0 ? { mode: 'stretch', extra: Math.round(extra) } : null });
          if (it.slotSizing?.wideNatural) {
            const size = it.slotSizing, k = w / it.w;
            d.slotSizing = { ...size, ratio: size.ratio * k, natural: [size.natural[0] * k, size.natural[1]] };
          }
        } else {
          const c = it.x + it.w / 2;
          const dx = c < base.w / 3 ? 0 : c > (base.w * 2) / 3 ? ex : ex / 2;
          d = mk(it, { x: Math.round(it.x + dx) });
        }
        if (o) Object.assign(d, { x: o.x ?? d.x, y: o.y ?? d.y, w: o.w ?? d.w, h: o.h ?? d.h });
      });
      /* 화면 틀 — 와이드에선 넓어진 판으로 칸을 다시 나눠 칸 안 부품이 따라 흐른다 */
      if (page.layout && WEMB2.layout) WEMB2.layout.apply([...map.values()], page.layout, W, DEV.wide.h);
      return { items: page.items.map((i) => map.get(i.id)), W, H: DEV.wide.h, map };
    }
    return { items: page.items, W: base.w, H: base.h, map: null };
  }

  /* ── 그린 DOM 에 배치 스타일 ── */
  const dataKids = (el) => { const out = []; for (const c of el.children) { if (c.hasAttribute('data-node-id')) out.push(c); else out.push(...dataKids(c)); } return out; };
  function clear(inner) {
    (inner.__lay || []).forEach(([el, p]) => el.style.removeProperty(p));
    inner.__lay = [];
    inner.querySelectorAll('[data-v2-par]').forEach((sv) => { const v = sv.getAttribute('data-v2-par'); if (v) sv.setAttribute('preserveAspectRatio', v); else sv.removeAttribute('preserveAspectRatio'); sv.removeAttribute('data-v2-par'); });
  }
  /* 사용자가 스타일 패널로 직접 넣은 값은 덮지 않는다 */
  function put(inner, el, p, v) {
    if (el.style.getPropertyValue(p)) return;
    el.style.setProperty(p, v, 'important');
    inner.__lay.push([el, p]);
  }
  /* 묶음 노드 중 자기 상자가 없는 것(display: contents — Figma 그룹이 이렇게 나온다)은 크기가 0 이다. 그 안의 요소를 부모 자식처럼 다룬다 */
  const flat = (el) => {
    const out = [];
    dataKids(el).forEach((k) => { if (getComputedStyle(k).display === 'contents') out.push(...flat(k)); else out.push(k); });
    return out;
  };
  function layout(inner, it, lay) {
    clear(inner);
    if (!lay) return;
    const root = inner.firstElementChild;
    const frame = root && flat(root)[0];
    if (!frame) return;
    let rr = root.getBoundingClientRect();
    const ratio = rr.width / (root.offsetWidth || 1);
    if (!ratio || !isFinite(ratio)) return;
    const rect = (el) => { const r = el.getBoundingClientRect(); return { x: (r.left - rr.left) / ratio, y: (r.top - rr.top) / ratio, w: r.width / ratio, h: r.height / ratio }; };
    /* 옮기기 · 확대 — 원래 transform(가운데 맞춤 -50% 등) 앞에 옮김, 뒤에 확대를 붙여야 원래 자리 계산이 맞는다 */
    const shift = (el, dx, dy, k) => {
      const t = getComputedStyle(el).transform;
      if (k && k !== 1) put(inner, el, 'transform-origin', '0 0');
      put(inner, el, 'transform', 'translate(' + dx + 'px, ' + dy + 'px)' + (t && t !== 'none' ? ' ' + t : '') + (k && k !== 1 ? ' scale(' + k + ')' : ''));
    };
    if (lay.mode === 'stretch') {
      const ex = lay.extra;
      /* 1) 원래 폭에서 모든 자리를 재 둔다 — 템플릿 요소는 left:50% · width:100% 처럼 비율로 놓인 것이 많아,
            넓힌 뒤에 재면 이미 저절로 움직인 뒤다(그 위에 또 옮기면 두 번 밀린다) */
      const keepW = inner.style.width;
      inner.style.width = (parseFloat(keepW) || root.offsetWidth) - ex + 'px';
      rr = root.getBoundingClientRect();
      const old = new Map();
      const snap = (node, depth) => { old.set(node, rect(node)); if (depth < 8) flat(node).forEach((k) => snap(k, depth + 1)); };
      snap(frame, 0);
      inner.style.width = keepW;
      rr = root.getBoundingClientRect();
      /* 2) 넓힌 뒤 — 저절로 움직인 만큼은 두고, 모자라거나 넘친 만큼만 고친다 */
      const fix = (node, depth) => {
        const o = old.get(node);
        if (!o) return;
        if (rect(node).w < o.w + ex - 1) { put(inner, node, 'width', o.w + ex + 'px'); put(inner, node, 'max-width', 'none'); }
        if (depth >= 8 || /flex|grid/.test(getComputedStyle(node).display)) return;
        const pn = rect(node);
        flat(node).forEach((k) => {
          const ko = old.get(k);
          if (!ko || ko.w <= 1 || ko.h <= 0) return;
          const rel = ko.x - o.x;
          let want = 0;
          if (ko.w >= o.w * 0.9) {
            const tag = k.tagName.toLowerCase();
            if (tag === 'img' || tag === 'svg' || !flat(k).length) {
              if (rect(k).w < ko.w + ex - 1) { put(inner, k, 'width', ko.w + ex + 'px'); put(inner, k, 'max-width', 'none'); }
              if (tag === 'img') put(inner, k, 'object-fit', 'cover');
              if (tag === 'svg' && !k.hasAttribute('data-v2-par')) { k.setAttribute('data-v2-par', k.getAttribute('preserveAspectRatio') || ''); k.setAttribute('preserveAspectRatio', 'none'); }
            } else fix(k, depth + 1);
          } else {
            const c = rel + ko.w / 2;
            want = c < o.w / 3 ? 0 : c > (o.w * 2) / 3 ? ex : ex / 2;
          }
          const moved = rect(k).x - pn.x - rel;
          const corr = want - moved;
          if (Math.abs(corr) > 0.5) shift(k, Math.round(corr * 10) / 10, 0);
        });
      };
      fix(frame, 0);
      return;
    }
  }
  return { DEV, derive, layout, mergeEdits, wideStretch };
})();
