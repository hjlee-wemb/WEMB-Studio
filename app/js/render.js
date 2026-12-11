/* ── 그리기 — 페이지의 항목을 판(W×H) 위 DOM 으로 ──

   편집 캔버스 · 페이지 썸네일 · 발표 화면 · 코드 보기가 모두 이 함수로 그린다(그래서 늘 같다).
   항목 요소는 id 로 기억해 두고, 내용이 그대로면 자리 · 크기 · 효과만 고친다 —
   템플릿 화면 한 장이 DOM 수천 개라 매번 새로 그리면 끌기가 끊긴다.

   항목에 덧입히는 것
     it.fx              항목 전체 효과 { opacity, radius, shadow, blur, rotate, bg, border, borderColor }
     it.edits.text      안쪽 요소 글자 { 노드id: 글자 }
     it.edits.hide      안쪽 요소 숨김 [노드id]
     it.edits.style     안쪽 요소 스타일 덮어쓰기 { 노드id: { css속성: 값 } } — 스타일 패널이 쓴다 */
window.WEMB2 = window.WEMB2 || {};
WEMB2.render = (function () {
  const S = () => WEMB2.stock;
  const esc = (s) => WEMB2.stock.esc(s);
  const assets = (it) => [it.t === 'stock' ? S().get(it.ref) : null, ...WEMB2.molecules.content.assets(it)].filter(Boolean);
  const sel = (nid) => '[data-node-id="' + (window.CSS && CSS.escape ? CSS.escape(nid) : nid) + '"]';
  const SHADOW = {
    sm: '0 2px 8px rgba(0,0,0,.25)', md: '0 8px 24px rgba(0,0,0,.35)', lg: '0 18px 50px rgba(0,0,0,.45)',
    glow: '0 0 24px rgba(80,150,255,.55)',
  };

  /* 내용 열쇠 — 바뀌면 안쪽을 새로 그린다. 요소 스타일 · 옮김(edits.style · edits.move)은 따로(styleKey) — 그건 그린 DOM 에 덧입히기만 한다 */
  const styleKey = (it) => { const e = it.edits || {}; return JSON.stringify(e.style || {}) + JSON.stringify(e.move || {}); };
  function contentKey(it, theme) {
    const e = it.edits || {};
    if (it.t === 'stock') return [it.ref, theme, JSON.stringify(e.text || {}), JSON.stringify(e.hide || []), JSON.stringify(e.dup || []), JSON.stringify(e.icon || {}), WEMB2.brand ? WEMB2.brand.key : '', it.fill ? JSON.stringify(it.fill) + (!/^(hdr|dthdr|tools|dtev)$/.test(it.fill.k) ? Math.round(it.w) + 'x' + Math.round(it.h) + '/' + it.nw : '') : ''].join('|');
    if (it.t === 'chart') return ['c', JSON.stringify(it.chart || {}), theme, Math.round(it.w), Math.round(it.h), WEMB2.tint.accents(WEMB2.editor?.P, it.paletteLib).join()].join('|');
    if (it.t === 'comp') { const g = WEMB2.editor?.P?.globals || {}; return ['k', it.kind, JSON.stringify(it.data || {}), theme, Math.round(it.w), Math.round(it.h), WEMB2.brand ? WEMB2.brand.key : '', JSON.stringify(e.text || {}), JSON.stringify(e.hide || []), JSON.stringify(e.icon || {}), it.skin || '', JSON.stringify(g.skin || ''), WEMB2.comps.palette(it).join()].join('|'); }
    if (it.t === 'text') return ['t', it.text, JSON.stringify(it.style || {})].join('|');
    if (it.t === 'rect') return ['r', JSON.stringify(it.style || {}), it.kit || '', it.kit ? theme : ''].join('|');
    if (it.t === 'image') return ['i', (it.src || '').length, (it.src || '').slice(-40)].join('|');
    return it.t;
  }
  /* 수정 기록을 그린 사본에 입힌다 */
  function applyEdits(root, it) {
    const E = it.edits || {};
    Object.keys(E.text || {}).forEach((nid) => { const el = root.querySelector(sel(nid)); if (el) el.textContent = E.text[nid]; });
    (E.hide || []).forEach((nid) => { const el = root.querySelector(sel(nid)); if (el) el.style.setProperty('visibility', 'hidden', 'important'); });
    Object.entries(E.icon || {}).forEach(([nid, value]) => {
      const el = iconIn(root.querySelector(sel(nid)));
      const src = typeof value === 'string' ? value : S().iconSrc(S().get(value?.ref));
      if (el && src) putIcon(el, src);
    });
    applyStyles(root, it);
  }
  /* 아이콘 자리 — 그림(img) · svg 자신이거나, 글자 없이 그림 · svg 를 딱 하나 품은 칸이면 그 하나 */
  function iconIn(el) {
    if (!el) return null;
    const tag = el.tagName.toLowerCase();
    if (tag === 'img' || tag === 'svg') return el;
    if ((el.textContent || '').trim()) return null;
    const l = [...el.querySelectorAll('img, svg')].filter((x) => !x.parentElement.closest('svg'));
    if (l.length === 1) return l[0];
    /* 여러 조각으로 그린 아이콘(렌즈 · 몸통 · 그림자 …)은 이름이 아이콘인 칸 통째 — 'Icons' 처럼 여러 아이콘을 늘어놓은 묶음은 아니다 */
    return l.length > 1 && /icon(?!s)|ico\b/i.test(el.getAttribute('data-name') || '') ? el : null;
  }
  /* 고른 아이콘 그림으로 — img 는 src 만, svg 는 크기는 두고 속을 비운 뒤 배경 그림으로 */
  function putIcon(el, src) {
    if (el.tagName === 'IMG') { el.removeAttribute('srcset'); el.src = src; el.style.setProperty('object-fit', 'contain', 'important'); el.dataset.v2icon = '1'; return; }
    /* 겹 그림 아이콘 칸 — 조각은 자리만 남기고 숨긴다(칸 크기가 조각에서 나오는 경우가 있어 비우지 않는다) */
    if (el.tagName.toLowerCase() !== 'svg') {
      [...el.children].forEach((c) => c.style.setProperty('visibility', 'hidden', 'important'));
      el.style.setProperty('background', 'url("' + src + '") center / contain no-repeat', 'important');
      el.dataset.v2icon = '1';
      return;
    }
    el.innerHTML = '';
    el.style.setProperty('background', 'url("' + src + '") center / contain no-repeat', 'important');
    el.dataset.v2icon = '1';
  }
  /* 요소 스타일 덮어쓰기 · 옮김 — 지난번에 입힌 속성은 걷고 다시 입힌다(입력 칸을 움직이는 동안 매번 불려도 가볍다) */
  function applyStyles(root, it) {
    const E = it.edits || {};
    (root.__v2st || []).forEach(([el, props]) => props.forEach((p) => el.style.removeProperty(p)));
    const done = [];
    Object.keys(E.style || {}).forEach((nid) => {
      const el = root.querySelector(sel(nid));
      if (!el) return;
      const st = E.style[nid], props = [];
      Object.keys(st).forEach((p) => { if (st[p] !== '' && st[p] != null) { el.style.setProperty(p, String(st[p]), 'important'); props.push(p); } });
      /* 그림 크기를 바꿔도 찌그러지지 않게 — object-fit 을 따로 정하지 않았으면 contain */
      if ((el.tagName === 'IMG' || el.tagName === 'VIDEO') && (st.width || st.height) && !st['object-fit']) { el.style.setProperty('object-fit', 'contain', 'important'); props.push('object-fit'); }
      done.push([el, props]);
    });
    /* 옮김 — 시트의 원래 translate(가운데 맞춤 -50% 등)에 더한다 */
    Object.keys(E.move || {}).forEach((nid) => {
      const el = root.querySelector(sel(nid));
      const m = E.move[nid];
      if (!el || !m || (!m.x && !m.y)) return;
      el.style.setProperty('translate', combine(baseTranslate(el), m.x || 0, m.y || 0), 'important');
      done.push([el, ['translate']]);
    });
    root.__v2st = done;
  }
  function baseTranslate(el) {
    const keep = el.style.getPropertyValue('translate'), pr = el.style.getPropertyPriority('translate');
    el.style.removeProperty('translate');
    const v = getComputedStyle(el).translate;
    if (keep) el.style.setProperty('translate', keep, pr);
    return v;
  }
  function combine(base, x, y) {
    if (!base || base === 'none') return x + 'px ' + y + 'px';
    const p = base.split(/\s+/);
    return 'calc(' + p[0] + ' + ' + x + 'px) calc(' + (p[1] || '0px') + ' + ' + y + 'px)';
  }
  function textStyle(st) {
    st = st || {};
    return 'font-size:' + (st.size || 32) + 'px;font-weight:' + (st.weight || 600) + ';color:' + (st.color || '#ffffff') +
      ';text-align:' + (st.align || 'left') + ';line-height:' + (st.lh || 1.3) + ';letter-spacing:' + (st.ls || 0) + 'px;' +
      (st.font ? 'font-family:' + st.font + ';' : '') + (st.bg ? 'background:' + st.bg + ';' : '');
  }
  function rectStyle(st) {
    st = st || {};
    return 'background:' + (st.fill || 'rgba(124,108,240,.18)') + ';border-radius:' + (st.radius || 0) + 'px;' +
      (st.stroke ? 'border:' + st.stroke + 'px solid ' + (st.strokeColor || '#7c6cf0') + ';' : '');
  }
  function fxStyle(it) {
    const f = it.fx || {};
    let s = '';
    if (f.opacity != null && f.opacity !== '' && +f.opacity !== 100) s += 'opacity:' + (+f.opacity / 100) + ';';
    if (+f.radius) s += 'border-radius:' + f.radius + 'px;overflow:hidden;';
    if (f.shadow && SHADOW[f.shadow]) s += 'box-shadow:' + SHADOW[f.shadow] + ';';
    if (+f.blur) s += 'filter:blur(' + f.blur + 'px);';
    if (+f.rotate) s += 'transform:rotate(' + f.rotate + 'deg);';
    if (f.bg) s += 'background:' + f.bg + ';';
    if (+f.border) s += 'outline:' + f.border + 'px solid ' + (f.borderColor || '#7c6cf0') + ';outline-offset:-' + f.border + 'px;';
    return s;
  }
  function innerHtml(it, theme) {
    if (it.t === 'stock') {
      const s = S().get(it.ref);
      if (!s) return '<div class="v2-missing">없는 블록<br><small>' + esc(it.ref) + '</small></div>';
      if (!S().isReady(s)) return null;
      return S().render(s, theme) || '<div class="v2-missing">그릴 수 없는 블록</div>';
    }
    /* 기본 부품(app/js/comps.js) — 백지에서 고객과 짜는 V2 자체 부품 */
    if (it.t === 'comp') return WEMB2.comps ? WEMB2.comps.html(it, theme) : '';
    if (it.t === 'text') return '<div class="v2-text" style="' + textStyle(it.style) + '">' + esc(it.text || '') + '</div>';
    /* 디자인 묶음의 배경(app/js/kits.js) — 그 템플릿의 배경 그림 */
    if (it.t === 'rect' && it.kit) return '<div class="v2-rect kit-bg kit-' + esc(it.kit) + '" data-kit="' + esc(it.kit) + '" data-theme="' + theme + '"></div>';
    if (it.t === 'rect') return '<div class="v2-rect" style="' + rectStyle(it.style) + '"></div>';
    if (it.t === 'image') return '<img class="v2-img" src="' + esc(it.src || '') + '" alt="" draggable="false">';
    if (it.t === 'chart') return WEMB2.charts ? WEMB2.charts.svg(it.chart || {}, Math.round(it.w), Math.round(it.h), theme, WEMB2.tint.accents(WEMB2.editor?.P, it.paletteLib)) : '';
    return '';
  }
  /* 요소 복제(줄 · 항목 추가) — edits.dup = [{ nid, n }]. 사본의 노드 id 는 '원래 id~k' 라 글자 · 숨김 · 스타일 고침이 사본마다 따로 붙는다 */
  function applyDup(root, it) {
    ((it.edits || {}).dup || []).forEach((d) => {
      const el = root.querySelector(sel(d.nid));
      if (!el) return;
      let after = el;
      for (let k = 1; k <= (d.n || 0); k++) {
        const c = el.cloneNode(true);
        [c, ...c.querySelectorAll('[data-node-id]')].forEach((e) => e.setAttribute('data-node-id', e.getAttribute('data-node-id') + '~' + k));
        c.removeAttribute('id');
        c.querySelectorAll('[id]').forEach((e) => e.removeAttribute('id'));
        after.after(c);
        after = c;
      }
    });
  }
  /* 크기 · 배율 규칙은 app/js/fit.js 한 곳 */
  const F = () => WEMB2.fit;
  const natural = (it) => F().natural(it);
  const reflowable = (it) => F().reflowable(it);

  /* 늘여 그리는 SVG 바로잡기 — 템플릿 차트는 viewBox 를 상자에 늘여 그린다(preserveAspectRatio="none"). 선 · 면은 늘어나도 되지만
     글자 · 점(원) · 그림이 같이 늘면 찌그러져 보인다 → 그 요소만 제자리(기준점)에서 반대로 줄여 가로 · 세로 배율을 같게 한다.
     원래 transform 은 data-v2tf 에 두고 그 위에 덧씌운다(여러 번 해도 쌓이지 않음) */
  const svgQ = new Set();
  let svgRaf = 0;
  function flushSvg() { svgRaf = 0; svgQ.forEach((n) => { if (n.isConnected) { F().stretch(n); fixSvg(n); fixImg(n); } }); svgQ.clear(); }
  /* 비트맵 그림(png · jpg …) 비율 지키기 — 템플릿은 Figma 그림 채우기(FILL = cover)를 width · height 만으로 옮겨
     상자 비율이 다르면 사진 · 지도 · 다이얼이 늘어났다. object-fit 을 따로 정하지 않았고 비율이 3% 넘게 다르면 cover.
     SVG 그림(제 비율 규칙이 파일 안에 있음)과 얇은 선(8px 미만 — 늘어나는 게 의도)은 그대로 */
  function fixImg(root) {
    root.querySelectorAll('img').forEach((im) => {
      if (/\.svg(\?|#|$)/i.test(im.getAttribute('src') || '') || /^data:image\/svg/i.test(im.src)) return;
      if (!im.complete || !im.naturalWidth) { if (!im.__v2l) { im.__v2l = 1; im.addEventListener('load', () => fixImg(im.parentNode || root), { once: true }); } return; }
      const w = im.offsetWidth, h = im.offsetHeight;
      if (w < 8 || h < 8 || im.style.objectFit) return;
      if (getComputedStyle(im).objectFit !== 'fill') return;
      const a = (w / h) / (im.naturalWidth / im.naturalHeight);
      if (Math.abs(a - 1) > 0.03) im.style.objectFit = 'cover';
    });
  }
  function fixSvg(root) {
    root.querySelectorAll('svg[preserveAspectRatio]').forEach((svg) => {
      if (!/none/i.test(svg.getAttribute('preserveAspectRatio'))) return;
      const vb = svg.viewBox && svg.viewBox.baseVal;
      if (!vb || !vb.width || !vb.height) return;
      const r = svg.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) return;
      const sx = r.width / vb.width, sy = r.height / vb.height, m = Math.min(sx, sy), fx = m / sx, fy = m / sy;
      svg.querySelectorAll('text, circle, ellipse, image, use, foreignObject').forEach((nd) => {
        if (nd.closest('defs, clipPath, mask, pattern, marker, symbol') || (nd.parentNode && nd.parentNode.closest && nd.parentNode.closest('text'))) return;
        if (!nd.hasAttribute('data-v2tf')) nd.setAttribute('data-v2tf', nd.getAttribute('transform') || '');
        const base = nd.getAttribute('data-v2tf');
        if (base) nd.setAttribute('transform', base); else nd.removeAttribute('transform');
        if (Math.abs(fx - 1) < 0.01 && Math.abs(fy - 1) < 0.01) return;
        let ax, ay;
        const num = (a) => parseFloat(String(nd.getAttribute(a) || '0').trim().split(/[\s,]+/)[0]) || 0;
        const tag = nd.tagName.toLowerCase();
        if (tag === 'circle' || tag === 'ellipse') { ax = num('cx'); ay = num('cy'); }
        else if (tag === 'text' && nd.hasAttribute('x')) { ax = num('x'); ay = num('y'); }
        else { try { const b = nd.getBBox(); ax = b.x + b.width / 2; ay = b.y + b.height / 2; } catch (e) { return; } }
        /* 원래 transform 이 있으면 기준점을 부모 좌표로 옮긴다 */
        if (base) { const mt = nd.transform.baseVal.consolidate(); if (mt) { const M = mt.matrix; const px = M.a * ax + M.c * ay + M.e, py = M.b * ax + M.d * ay + M.f; ax = px; ay = py; } }
        nd.setAttribute('transform', 'translate(' + ax + ' ' + ay + ') scale(' + fx + ' ' + fy + ') translate(' + -ax + ' ' + -ay + ')' + (base ? ' ' + base : ''));
      });
    });
  }

  /* host(판) 안의 항목을 page.items 와 맞춘다 */
  function sync(host, page, theme, opts) {
    const o = opts || {};
    const map = host.__v2map || (host.__v2map = new Map());
    const seen = new Set();
    let painted = false;
    page.items.forEach((it, z) => {
      seen.add(it.id);
      let el = map.get(it.id);
      if (!el) {
        el = document.createElement('div');
        el.className = 'v2-item';
        el.dataset.id = it.id;
        el.innerHTML = '<div class="v2-inner"></div>';
        map.set(it.id, el);
      }
      if (el.parentNode !== host) host.appendChild(el);
      el.dataset.t = it.t;
      el.classList.toggle('is-lock', !!it.lock);
      el.classList.toggle('is-hide', !!it.hide);
      el.style.cssText = 'left:' + it.x + 'px;top:' + it.y + 'px;width:' + it.w + 'px;height:' + it.h + 'px;z-index:' + (z + 1) + ';' + fxStyle(it);
      const inner = el.firstElementChild;
      const n = natural(it);
      /* 블록 배율은 언제나 가로 · 세로 같은 한 배율(fit.plan) — 내용이 찌그러지는 일은 없다 */
      const P = F().plan(it);
      inner.style.cssText = F().css(P);
      inner.__stretch = P.stretch ? Object.assign({ ref: it.ref }, P.stretch) : null;
      if (P.mode === 'cover') el.style.overflow = 'hidden';
      const rootW = P.root ? P.root[0] : 0, rootH = P.root ? P.root[1] : 0;
      const th = it.theme || theme;   /* 항목 테마(기본이 라이트인 템플릿) — 없으면 프로젝트 테마 */
      const palette = WEMB2.tint?.blockPalette(it);
      const g = WEMB2.tint.current();
      const tintKey = it.molecules ? [g.primary, g.secondary, g.success, g.warning, g.error, g.neutral, g.vivid] : null;
      const key = contentKey(it, th) + (palette ? '|' + palette.id + '|' + palette.key : '') +
        JSON.stringify([it.panelStyle, it.panelStyles, it.molecules, tintKey]);
      if (el.__key !== key) {
        const sources = assets(it);
        const html = sources.every(S().isReady) ? innerHtml(it, th) : null;
        if (html == null) {
          inner.innerHTML = '<div class="v2-loading">불러오는 중…</div>';
          el.__key = null;
          S().ready(sources).then(() => {
            if (!host.isConnected && !o.offscreen) return;
            if (map.get(it.id) === el && el.__key == null) { sync(host, page, theme, opts); if (o.onLoaded) o.onLoaded(it); }
          });
        } else {
          inner.innerHTML = html;
          inner.__v2st = null;
          /* 템플릿 시계는 이 페이지를 연 시각으로(app/js/clock.js) — 사람이 고친 글자는 아래 applyEdits 가 다시 덮는다 */
          if (it.t === 'stock' && WEMB2.clock) WEMB2.clock.stamp(inner);
          /* 고객 브랜드(로고 · 회사 · 시스템 이름, app/js/brand.js) · 요소 복제 */
          if (it.t === 'stock' && WEMB2.brand) WEMB2.brand.apply(inner);
          /* 표준 블록에 고객 말 채우기(app/js/stdtpl.js) — 사람이 고친 글자 · 복제 · 숨김은 이 뒤에 */
          if (it.fill && WEMB2.std) WEMB2.std.fill(inner, it);
          WEMB2.tint?.paintBlock(el, inner, palette);
          if (it.t === 'stock') applyDup(inner, it);
          WEMB2.panelSkin.paint(inner, it);
          if (it.t === 'stock' || it.t === 'comp') applyEdits(inner, it);
          /* 교체 내용의 편집은 그린 뒤 입히고, 다음 스타일 갱신 때 원래 요소와 함께 걷는다. */
          for (const layer of WEMB2.molecules.content.paint(inner, it, th)) {
            applyEdits(layer, it);
            (inner.__v2st ||= []).push(...layer.__v2st);
          }
          el.__key = key;
          el.__skey = styleKey(it);
          painted = true;
        }
      } else if ((it.t === 'stock' || it.t === 'comp') && el.__skey !== styleKey(it)) {
        applyStyles(inner, it);
        el.__skey = styleKey(it);
      }
      /* 다시 흐르는 블록 — 뿌리 상자를 그 크기로 바꿔 패널이 그 크기에 맞게 다시 흐른다(늘여 찌그러뜨리지 않음) */
      if (rootW && inner.firstElementChild && !inner.firstElementChild.classList.contains('v2-screen')) {
        const r0 = inner.firstElementChild.style;
        if (r0.width !== rootW + 'px') r0.width = rootW + 'px';
        if (r0.height !== rootH + 'px') r0.height = rootH + 'px';
      }
      /* 늘여 그리는 SVG(preserveAspectRatio="none" — 템플릿의 선 · 영역 차트) 안 글자 · 점은 찌그러지지 않게(fixSvg) */
      if (it.t === 'stock' && el.__key) {
        const fk = el.__key + '|' + it.w + 'x' + it.h + '|' + n.w + 'x' + n.h + '|' + (inner.__lk || '');
        if (el.__fk !== fk) { el.__fk = fk; svgQ.add(inner); }
      }
      /* 반응형 배치(와이드 늘이기) — 내용 · 스타일 · 크기가 그대로면 다시 재지 않는다 */
      if (el.__key && WEMB2.responsive) {
        const lk = it._lay ? JSON.stringify(it._lay) + '|' + el.__key + '|' + el.__skey + '|' + it.nw + 'x' + it.nh : '';
        if (inner.__lk !== lk) { WEMB2.responsive.layout(inner, it, it._lay); inner.__lk = lk; }
      }
    });
    map.forEach((el, id) => { if (!seen.has(id)) { el.remove(); map.delete(id); } });
    if (svgQ.size && !svgRaf) svgRaf = requestAnimationFrame(flushSvg);
    if (painted && WEMB2.tint) WEMB2.tint.paintImages(host);
  }
  function pageBox(page, theme, cls, size) {
    const box = document.createElement('div');
    box.className = 'v2-page ' + (cls || '');
    box.dataset.theme = theme;
    if (size) { box.style.width = size.w + 'px'; box.style.height = size.h + 'px'; }
    if (page.bg) box.style.background = page.bg;
    sync(box, page, theme, { offscreen: true });
    return box;
  }
  return { reflowable, fixSvg, sync, pageBox, assets, iconIn, applyEdits, applyStyles, baseTranslate, combine, natural, sel, SHADOW };
})();
