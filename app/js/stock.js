/* ── 스톡(블록) — 템플릿 화면 · 부품을 '이미지 스톡'처럼 한 목록으로 ──

   원본은 V1 과 같다. 각 템플릿의 에셋 등록 목록(src/<템플릿>-assets.js → window.__XXX_ASSETS)이
   화면(screens: 접두어 → 빌더) 과 부품(panels · charts · events · symbols: 화면 + Figma 노드 id) · 아이콘(파일)을 갖고 있다.
   부품 마크업은 복사해 두지 않고 화면 빌더가 만든 DOM 에서 노드 id 로 잘라 쓴다(V1 layout-editor.js 와 같은 방법).
   화면 모듈(수 MB)은 필요할 때 싣는다 — WEMB.tplModules.need([빌더]) (js/core/tpl-modules.js).

   카탈로그 항목 { id, cat, lib, libName, name, px, nid, w, h, ox, oy, ow, oh, fit, src }
     cat: screen(화면 한 장) · panel · chart · event · symbol · icon */
window.WEMB2 = window.WEMB2 || {};
WEMB2.stock = (function () {
  const LIBS = [
    ['__STANDARD_ASSETS', 'standard'],
    ['__HANJIN_ASSETS', 'hanjin'], ['__HANA_ASSETS', 'hana'], ['__POSCO_ASSETS', 'posco'], ['__SHINHAN_ASSETS', 'shinhan'],
    ['__PLANT_ASSETS', 'plant'], ['__STATCOM_ASSETS', 'statcom'], ['__NEWBIZ_ASSETS', 'newbiz'], ['__DRAWING_ASSETS', 'drawing'],
    ['__OFFICE_ASSETS', 'office'], ['__GASMON_ASSETS', 'gasmon'], ['__INDPARK_ASSETS', 'indpark'], ['__PLANTDP_ASSETS', 'plantdp'],
    ['__CCPP_ASSETS', 'ccpp'], ['__ONEVIEW_ASSETS', 'oneview'], ['__FEMS_ASSETS', 'fems'], ['__DATACENTER_ASSETS', 'datacenter'],
    ['__BEMS_ASSETS', 'bems'],
    /* 등록 형식이 달라 따로 뽑은 것(app/_gen/mk-extra.js → app/extra/extra-assets.js) */
    ['__LSELECTRIC_ASSETS', 'lselectric'], ['__SKHYNIX_V2_ASSETS', 'skhynix'], ['__ICHEON_V2_ASSETS', 'icheon'],
  ];
  const CATS = [
    ['screen', '화면'], ['panel', '패널'], ['chart', '차트'], ['event', '이벤트'], ['symbol', '부품'], ['icon', '아이콘'],
  ];
  const SCREENS = {};      /* 접두어 → { build, css, light, extra, rootClass, title, base, lib } */
  const ITEMS = [];
  const BY_ID = new Map();
  const LIB_NAMES = {};    /* lib → 사람이 읽는 이름(화면 제목의 ' — ' 앞) */

  /* 템플릿 묶음 이름 — 업무 이름만(고객사 이름 없이). 현장에서 고객 앞에 그대로 띄워도 되게 V1 갤러리의 영문 제목 대신 쓴다 */
  const LIB_LABEL = {
    standard: 'WEMB 표준',
    hanjin: '물류 통합관제', hana: '클라우드 · 인프라 통합관제', posco: 'CCTV 통합관제', shinhan: '정보보호 현황',
    plant: '공장 전력설비', statcom: 'STATCOM HMI', newbiz: '신사업 관리', drawing: '스마트 도면관리', office: '스마트 오피스',
    gasmon: '스마트 플랜트 가스 모니터링', indpark: '스마트 산단 디지털 트윈', plantdp: '발전소 방재 디지털 트윈',
    ccpp: '복합화력 설비정보', oneview: '통합 운영 원뷰', fems: '스마트팩토리 에너지관리', datacenter: '데이터센터 통합 모니터링',
    bems: '스마트 빌딩 에너지 관리',
    lselectric: 'STATCOM DCIM', skhynix: '반도체 FMS 디지털 트윈', icheon: '반도체 FMS 허브',
  };
  const libTitle = (A, lib) => {
    if (LIB_LABEL[lib]) return LIB_LABEL[lib];
    const first = Object.values(A.screens || {})[0];
    const t = first && first.title ? String(first.title) : '';
    return t.split(/\s+[—-]\s+/)[0] || t;
  };
  function push(it) {
    if (!it || BY_ID.has(it.id)) return;
    ITEMS.push(it);
    BY_ID.set(it.id, it);
  }
  LIBS.forEach(([g, lib]) => {
    const A = window[g];
    if (!A) return;
    LIB_NAMES[lib] = libTitle(A, lib) || lib;
    Object.keys(A.screens || {}).forEach((px) => {
      const S = A.screens[px];
      SCREENS[px] = Object.assign({ lib, base: S.base || A.base }, S);
      push({ id: 'scr:' + px, cat: 'screen', lib, name: S.title || px, px, w: 1920, h: 1080, fluid: !!S.fluid });
    });
    [['panels', 'panel'], ['charts', 'chart'], ['events', 'event'], ['symbols', 'symbol']].forEach(([k, cat]) => {
      (A[k] || []).forEach((a) => {
        if (!a.px || !a.nid || !a.w || !a.h) return;
        push({ id: a.id, cat, lib, name: a.name || a.id, px: a.px, nid: a.nid, w: +a.w, h: +a.h, ox: a.ox, oy: a.oy, ow: a.ow, oh: a.oh, fit: a.fit, chain: a.chain });
      });
    });
    /* 화면에서 잘라 오지 않는 에셋 — 인라인 SVG(html) · 그림 파일(src). 크기는 생성기가 잰 값 */
    (A.items || []).forEach((a) => push({ id: a.id, cat: a.cat, lib, name: a.name, w: +a.w, h: +a.h, html: a.html, src: a.src, own: true }));
    (A.icons || []).forEach((a) => {
      if (!a.src) return;
      push({ id: a.id, cat: 'icon', lib, name: a.name || a.id, src: a.src, w: 48, h: 48 });
    });
  });

  /* 분자 라이브러리의 분자(app/molecules/mol-catalog.js, 생성 app/_gen/mk-molecules.js) — 화면 접두어 + 노드 id 라 패널처럼 잘라 그린다.
     V2 에 실리지 않은 템플릿(SK하이닉스 · LS Electric 등)의 분자는 뺀다 */
  const MOL = window.__MOLECULES || { roles: {}, items: [] };
  const ROLE_NAMES = MOL.roles || {};
  MOL.items.forEach((m) => {
    const S = SCREENS[m.px];
    if (!S) return;
    push({ id: m.id, cat: 'molecule', role: m.role, lib: S.lib, name: m.name, sample: m.sample, px: m.px, nid: m.nid, w: m.w, h: m.h });
  });

  /* 헤더 블록(app/extra/header-assets.js, 생성 app/_gen/mk-headers.js) — 헤더 패널이 따로 등록 안 된 템플릿 화면의 맨 위 헤더를 패널로 */
  (window.__V2_HEADERS || []).forEach((a) => {
    const S = SCREENS[a.px];
    if (S) push({ id: a.id, cat: 'panel', lib: S.lib, name: a.name, px: a.px, nid: a.nid, w: a.w, h: a.h, chain: a.chain });
  });

  /* 기본 테마 — V1 에서 라이트가 원본(기본 mode = light)인 템플릿: 복합화력 · 도면관리 · 스마트팩토리 에너지 · 스마트 오피스 · 발전소 방재 · 반도체 FMS 허브.
     이 템플릿의 화면 · 패널 · 분자는 프로젝트가 다크여도 라이트로 올라온다(항목 it.theme). 프로젝트 테마를 바꾸면 모두 그 테마를 따른다 */
  const LIGHT_LIBS = new Set(['drawing', 'office', 'plantdp', 'ccpp', 'fems', 'icheon']);
  ITEMS.forEach((it) => { it.defTheme = LIGHT_LIBS.has(it.lib) ? 'light' : 'dark'; });

  /* ── 화면 HTML · 부품 자르기 ── */
  const htmlCache = {};
  const builderOf = (px) => (SCREENS[px] || {}).build;
  function sheets(px) {
    const S = SCREENS[px];
    if (!S) return;
    [[px + '-style', window[S.css]], [px + '-light-style', window[S.light]], [S.extra, S.extra && window[S.extra]]].forEach((p) => {
      if (!p[0] || !p[1] || document.getElementById(p[0])) return;
      const st = document.createElement('style');
      st.id = p[0];
      st.textContent = p[1];
      document.head.appendChild(st);
    });
    /* 글로벌 스타일(색)이 정해져 있으면 새로 실린 시트도 바로 칠한다 */
    if (WEMB2.tint) WEMB2.tint.paintSheet(px);
    /* 팝업 화면(STATCOM 위에 얹은 것)은 바탕 화면의 시트도 같이 */
    (S.deps || []).forEach(sheets);
  }
  function screenHtml(px) {
    if (htmlCache[px] != null) return htmlCache[px];
    const S = SCREENS[px];
    const build = S && window[S.build];
    if (typeof build !== 'function') return '';
    sheets(px);
    try { htmlCache[px] = build(S.base || 'src/'); } catch (e) { console.warn('[v2] 화면 빌더 오류', px, e); htmlCache[px] = ''; }
    /* 통짜 SVG 화면(SK하이닉스 1층) — 노드 id 가 없어 요소를 고를 수 없다. Figma 레이어 이름이 남은 <g id> 마다 노드 id · 이름을 붙인다(빌더 출력이 같으니 id 도 늘 같다) */
    if (S.autoIds && htmlCache[px]) { let n = 0; htmlCache[px] = htmlCache[px].replace(/<g id="([^"]+)"/g, (m, id) => m + ' data-node-id="' + px + ':' + (n++).toString(36) + '" data-name="' + id.replace(/^[a-z]+-/, '') + '"'); }
    /* 기업 로고 → WEMB Studio 로고(로고 칩 + 글자) — 원본 src 는 그대로 두고 그릴 때 바꾼다 */
    if (S.brandLogo && htmlCache[px]) {
      htmlCache[px] = htmlCache[px].replace(/(<div[^>]*?class=")([^"]*)("[^>]*data-name="logo"[^>]*>)\s*<img[^>]*src="[^"]*logo\.svg"[^>]*>/g,
        (m, a, cls, b) => a + cls + ' v2-brand' + b + '<img class="v2-brand-chip" src="app/brand/wemb-logo-chip.svg" alt="" width="38.5542" height="38.5542"><p class="v2-brand-text">WEMB Studio</p>');
    }
    return htmlCache[px];
  }
  /* 화면 모듈 싣기 — 다 실리면 resolve. 표에 없는 빌더면 바로 resolve */
  function ready(items) {
    const names = [...new Set([].concat(...[].concat(items).map((it) => (it && it.px ? [it.px].concat((SCREENS[it.px] || {}).deps || []).map(builderOf) : []))).filter(Boolean))];
    const M = window.WEMB && WEMB.tplModules;
    if (!names.length || !M) return Promise.resolve();
    return M.need(names).catch((e) => console.warn('[v2] 모듈', e));
  }
  const isReady = (it) => !it.px || [it.px].concat((SCREENS[it.px] || {}).deps || []).every((p) => typeof window[builderOf(p)] === 'function');

  const subCache = {};
  function sub(px, nid) {
    const key = px + '|' + nid;
    if (subCache[key] != null) return subCache[key];
    const html = screenHtml(px);
    if (!html) return '';
    const at = html.indexOf('data-node-id="' + nid + '"');
    if (at < 0) return (subCache[key] = '');
    const start = html.lastIndexOf('<', at);
    const tag = (/^<([a-zA-Z0-9]+)/.exec(html.slice(start, start + 20)) || [])[1];
    if (!tag) return (subCache[key] = '');
    const open = new RegExp('<' + tag + '(?=[\\s>])', 'g');
    const close = new RegExp('</' + tag + '>', 'g');
    let depth = 0, i = start;
    while (i < html.length) {
      open.lastIndex = i; close.lastIndex = i;
      const o = open.exec(html), c = close.exec(html);
      if (!c) break;
      if (o && o.index < c.index) { depth++; i = o.index + 1; continue; }
      depth--; i = c.index + 1;
      if (depth === 0) return (subCache[key] = html.slice(start, c.index + c[0].length));
    }
    return (subCache[key] = '');
  }
  /* SVG 내부 참조 id 를 사본마다 바꾼다 — 같은 화면 사본이 여럿이면 url(#…) 이 첫 번째(숨은 썸네일)를 가리킨다 */
  let uid = 0;
  function uniqIds(html) {
    const refs = new Set();
    html.replace(/url\(#([^)\s"']+)\)|href="#([^"]+)"/g, (m, a, b) => { refs.add(a || b); return m; });
    if (!refs.size) return html;
    const sfx = '-v' + (++uid).toString(36);
    return html.replace(/(\bid="|url\(#|href="#)([^)"\s']+)/g, (m, pre, name) => (refs.has(name) ? pre + name + sfx : m));
  }
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* 인라인 SVG 에셋(SK하이닉스 · 이천) — 노드 id 가 없어 안을 고를 수 없다. 그려지는 도형 · 묶음마다 노드 id 를 붙인다.
     defs · mask · filter 같은 정의 안은 건너뛴다. HTML 이 늘 같으니 id 도 늘 같다(편집 내용이 이어짐) */
  const SVG_TAG = { svg: 'Svg', g: 'Group', path: 'Path', rect: 'Rect', circle: 'Circle', ellipse: 'Ellipse', line: 'Line', polyline: 'Polyline', polygon: 'Polygon', text: 'Text', image: 'Image', use: 'Use' };
  const SVG_SKIP = /^(defs|mask|clippath|filter|pattern|lineargradient|radialgradient|symbol|marker|style)$/i;
  const ownCache = {};
  function ownIds(it) {
    if (ownCache[it.id] != null) return ownCache[it.id];
    let n = 0, skip = 0;
    const out = it.html.replace(/<(\/?)([a-zA-Z][\w:-]*)([^>]*?)(\/?)>/g, (m, close, tag, attrs, self) => {
      if (SVG_SKIP.test(tag)) { if (!self) skip += close ? -1 : 1; return m; }
      if (close || skip > 0) return m;
      const nm = SVG_TAG[tag.toLowerCase()];
      if (!nm || /data-node-id=/.test(attrs)) return m;
      const idm = /\sid="([^"]+)"/.exec(attrs);
      const name = n === 0 && tag.toLowerCase() === 'svg' ? it.name : idm ? idm[1].replace(/^[a-z]+-/, '') : nm;
      return '<' + tag + attrs + ' data-node-id="' + it.id + ':' + (n++).toString(36) + '" data-name="' + esc(name) + '"' + (self ? '/' : '') + '>';
    });
    return (ownCache[it.id] = out);
  }

  /* 인라인 아이콘도 IMG · CSS 배경에서 쓸 수 있도록 독립 SVG 이미지 주소로 만든다. */
  const iconUrls = new Map();
  function iconSrc(it) {
    if (it?.cat !== 'icon') return '';
    if (it.src) return it.src;
    if (!it.html) return '';
    if (!iconUrls.has(it.id)) iconUrls.set(it.id, 'data:image/svg+xml,' + encodeURIComponent(it.html));
    return iconUrls.get(it.id);
  }

  /* 항목 하나를 원래 크기(w × h)로 그린 HTML. 모듈이 아직이면 '' */
  function render(it, theme) {
    const th = theme === 'light' ? 'light' : 'dark';
    if (it.own) {
      const icon = it.cat === 'icon';
      const size = icon ? 'width:100%;height:100%' : 'width:' + it.w + 'px;height:' + it.h + 'px';
      const body = it.html ? uniqIds(ownIds(it)) : '<img' + (icon ? ' class="v2-icon"' : '') + ' src="' + esc(it.src) + '" alt="" draggable="false" data-node-id="' + it.id + ':0" data-name="' + esc(it.name) + '">';
      return '<div class="hj-asset own-asset" data-theme="' + th + '" style="' + size + '">' + body + '</div>';
    }
    if (it.cat === 'icon') return '<img class="v2-icon" src="' + esc(it.src) + '" alt="" draggable="false">';
    if (it.cat === 'screen') {
      const html = screenHtml(it.px);
      if (!html) return '';
      const S = SCREENS[it.px] || {};
      let body = uniqIds(html);
      /* STATCOM 위에 얹은 팝업 뿌리(.lsa-root.ls-pop)도 같은 밝기여야 라이트 시트가 걸린다 */
      if (S.popTheme) body = body.replace(/class="([a-z0-9]+-root ls-pop)"/g, 'class="$1" data-theme="' + th + '"');
      return '<div class="' + (S.rootCls || (S.root || it.px) + '-root') + ' v2-screen" data-theme="' + th + '">' + body + '</div>';
    }
    let inner = sub(it.px, it.nid);
    if (!inner) return '';
    inner = uniqIds(inner);
    if (it.ox != null) inner = '<div class="hj-ofs" style="--hjox:' + it.ox + 'px;--hjoy:' + it.oy + 'px' + (it.ow ? ';--hjow:' + it.ow + 'px;--hjoh:' + it.oh + 'px' : '') + '">' + inner + '</div>';
    /* 표준(V1) 블록 — 조상 고리를 껍데기로 다시 씌워 '.stage .panel' 같은 CSS 조건을 맞춘다 */
    if (it.chain) {
      inner = it.chain.join('') + inner.replace('data-node-id="' + it.nid + '"', 'data-std-blk data-node-id="' + it.nid + '"') + it.chain.map((t) => '</' + /^<([a-z0-9]+)/.exec(t)[1] + '>').reverse().join('');
    }
    const rc = ((SCREENS[it.px] || {}).rootClass || '') + (it.ox != null ? ' hj-grp' : '') + (it.chain ? ' std-asset' : '') + (it.cat === 'molecule' ? ' mol-asset' : '');
    return '<div class="' + it.px + '-root hj-asset' + (rc ? ' ' + rc.trim() : '') + '" data-theme="' + th + '" style="width:' + it.w + 'px;height:' + it.h + 'px">' + inner + '</div>';
  }

  /* 검색 — 이름 · 템플릿 이름 · 분류 이름 모두에서. 공백으로 나눈 낱말이 다 들어 있어야 한다 */
  const catName = Object.assign(Object.fromEntries(CATS), { molecule: '작은 블록 분자' });
  function search(q, opts) {
    const o = opts || {};
    const words = String(q || '').toLowerCase().split(/\s+/).filter(Boolean);
    return ITEMS.filter((it) => {
      if (o.cat && it.cat !== o.cat) return false;
      if (o.lib && it.lib !== o.lib) return false;
      if (o.role && it.role !== o.role) return false;
      if (!words.length) return true;
      /* + 뜻(용도 · 업종 이름, app/js/meaning.js) · 비슷한 말('알람' → 이벤트 · 경보) */
      const M = WEMB2.meaning;
      const hay = (it.name + ' ' + (LIB_NAMES[it.lib] || '') + ' ' + catName[it.cat] + (it.role ? ' ' + it.role + ' ' + (ROLE_NAMES[it.role] || '') + ' ' + (it.sample || '') : '') + (M ? M.tagText(it) : '')).toLowerCase();
      return words.every((w) => (M ? M.alts(w) : [w]).some((a) => hay.includes(a)));
    });
  }

  /* 풀어 깐 템플릿에서 등록 안 된 부분(메뉴 · 도구 모음 · 이벤트 표 …)을 그 자리에서 잘라 만든 블록(editor.applyTemplate).
     프로젝트(P.parts)에 정의를 남기고 열 때 다시 등록한다. 블록 목록(ITEMS)에는 넣지 않고 id 로만 찾는다 */
  function addPart(d) {
    if (!d || !d.id || !d.px || !d.nid || BY_ID.has(d.id)) return;
    const S = SCREENS[d.px];
    if (!S) return;
    BY_ID.set(d.id, { id: d.id, cat: d.cat || 'panel', lib: S.lib, name: d.name || d.id, px: d.px, nid: d.nid, w: +d.w, h: +d.h, chain: d.chain || undefined, part: true, defTheme: LIGHT_LIBS.has(S.lib) ? 'light' : 'dark' });
  }

  return {
    CATS, ITEMS, LIB_NAMES, SCREENS, ROLE_NAMES, addPart,
    get: (id) => BY_ID.get(id),
    libs: () => Object.keys(LIB_NAMES).map((k) => ({ key: k, name: LIB_NAMES[k], count: ITEMS.filter((i) => i.lib === k).length })),
    count: (cat) => ITEMS.filter((i) => !cat || i.cat === cat).length,
    search, render, ready, isReady, esc, iconSrc,
  };
})();
