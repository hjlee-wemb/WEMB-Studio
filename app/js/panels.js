/* ── 패널 — 왼쪽(블록 · 페이지 & 레이어 · 글로벌 스타일 · 에셋 · 피드백) · 오른쪽(Styles · Properties) ──
   편집기(E)의 알림을 듣고 다시 그린다. 입력 중인 칸이 있으면 그 패널은 다시 그리지 않는다(글자가 날아가지 않게). */
window.WEMB2 = window.WEMB2 || {};
WEMB2.panels = (function () {
  const $ = (s, r) => (r || document).querySelector(s);
  const esc = (s) => WEMB2.stock.esc(s);
  const ST = () => WEMB2.stock;
  let E = null, root = null, left = null, right = null;
  let leftPanel = 'blocks', rightTab = 'styles';
  /* 교체(블록 교체 · 분자 · 패널 디자인) 때문에 왼쪽을 저절로 블록 메뉴로 바꿨을 때, 그 전에 보던 메뉴 — 끝나면 되돌린다. 사람이 메뉴를 고르면 잊는다 */
  let repBack = null;
  let textEdit = null;
  const open = { Chart: true, Component: true, Layout: true, Size: true, Space: true, Position: true, Typography: true, Background: false, Borders: false, Effects: false };   /* Chart = 차트 블록의 종류 · 라벨 · 값(맨 위) */
  const gOpen = { Blocks: true, Colors: true, Brand: true, Theme: true, Typography: true, Presets: true };
  const tog = new Map();          /* 레이어 트리 — 펼침 상태(renderTree 참고) */
  let pagesOpen = true;
  const stock = { view: '', lib: '', q: '', shown: 60, dom: null };   /* dom: 추천 블록 업종(null = 프로젝트 요구의 업종) */   /* view: '' = 타일, 'cat:panel' · 'role:metric' = 그 형태의 에셋 목록 */
  let io = null;

  function mount(editor, r) {
    E = editor; root = r;
    textEdit = null;
    resetReplace();
    left = $('#gsLeftBody', root); right = $('#gsRight', root);
    $('#gsRail', root).addEventListener('click', (e) => {
      const b = e.target.closest('[data-panel]'); if (!b) return;
      repBack = null;
      if (leftPanel === b.dataset.panel && !$('#gsLeft', root).hidden) return setLeft(null);
      setLeft(b.dataset.panel);
    });
    $('#gsLeftClose', root).onclick = () => { repBack = null; setLeft(null); };
    $('#gsDocs', root).onclick = () => (WEMB2.guide ? WEMB2.guide.start(E) : docs());
    io = new IntersectionObserver((ents) => ents.forEach((en) => { if (en.isIntersecting) drawCard(en.target); }), { root: left, rootMargin: '300px' });
    E.on(onChange);
    const ab = $('#gsAiBoard', root);
    ['pointerdown', 'dblclick', 'pointermove'].forEach((t) => ab.addEventListener(t, (e) => e.stopPropagation()));   /* 예시를 눌러도 판의 선택 · 끌기가 움직이지 않게 */
    ab.addEventListener('click', tipClick);
    ab.addEventListener('keydown', (e) => { if (e.key === 'Escape' && tipOn) { e.preventDefault(); e.stopPropagation(); tip(false); } });
    setLeft(E.narrowEditor() ? null : E.P.pages.some((g) => g.items.length) ? 'layers' : 'blocks');
    renderRight();
  }
  const busy = (box) => box && box.contains(document.activeElement) && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName);
  function onChange(why) {
    if (!E.P) return;
    if (E.rep) {
      const target = E.inner || (E.sel.length === 1 ? E.sel[0] : null);
      if (target && target !== E.rep && E.byId(target)) {
        E.rep = target; E.repDirty = true;
        resetReplace(); E.markInner(); E.drawSel();
      } else if (!E.byId(E.rep)) E.endReplace();
    }
    if (E.repDirty) {
      E.repDirty = false;
      const on = E.rep || E.repScope, shut = $('#gsLeft', root).hidden;
      if (on && (leftPanel !== 'blocks' || shut)) { if (!repBack) repBack = { panel: shut ? null : leftPanel }; setLeft('blocks'); }
      else if (!on && repBack) { const back = repBack.panel; repBack = null; if (leftPanel === 'blocks') setLeft(back); }
      else if (leftPanel === 'blocks' && !shut) fillBlocks(true);
    }
    const n = E.P.pages.reduce((k, g) => k + g.pins.filter((p) => !p.done).length, 0);
    $('#gsFbBadge', root).textContent = n || '';
    if (why === 'saved') return;
    if (why !== 'geom' && !busy(left) && leftPanel !== 'blocks' && leftPanel !== 'ai' && (leftPanel !== 'scenario' || why === 'select')) renderLeft(why);
    /* 블록 › 기본 › 내 그림은 그림을 올리면 다시 그린다 */
    if (leftPanel === 'blocks' && why === 'commit' && E.P && (E.P.assets || []).length !== lastAssetN) { lastAssetN = (E.P.assets || []).length; if (!$('#gsLeft', root).hidden) fillBlocks(true); }
    if (leftPanel === 'blocks' && E.P && /commit|page|open|draw|thumb/.test(why) && !busy(left)) { const sig = JSON.stringify((E.page && E.page.layout) || null) + E.pi; if (sig !== lastFrameSig) { lastFrameSig = sig; if (!$('#gsLeft', root).hidden && !stock.view && !stock.q.trim()) fillBlocks(true); } }
    if (why !== 'geom' && leftPanel === 'blocks' && !$('#gsLeft', root).hidden && E.repScope?.kind === 'panel' &&
        panelDesignKey !== WEMB2.panelSkin.designContext(E).key) fillBlocks(true);
    if (why === 'thumb' && leftPanel === 'layers') thumbs();
    if (!busy(right) || why === 'select' || (textEdit && !textEdit.matches(target()))) renderRight();
    else if (why === 'geom') syncGeom();
  }

  /* ── 왼쪽 ── */
  const TITLES = { ai: 'AI 어시스턴트', blocks: '블록', layers: '페이지 & 레이어', styles: '글로벌 스타일', scenario: '시나리오', feedback: '피드백' };
  let lastAssetN = -1, lastFrameSig = '', panelDesignKey = '';
  function setLeft(p) {
    if (p) E.closeNarrowInspector();
    const box = $('#gsLeft', root);
    box.hidden = !p;
    root.querySelectorAll('#gsRail [data-panel]').forEach((b) => b.classList.toggle('on', b.dataset.panel === p));
    if (p) { leftPanel = p; $('#gsLeftTitle', root).textContent = TITLES[p]; renderLeft('open'); }
    if (E.emptyTips) E.emptyTips();
    requestAnimationFrame(E.fit);
  }
  function renderLeft(why) {
    if ($('#gsLeft', root).hidden) return;
    if (leftPanel === 'ai') return renderAI(why);
    if (leftPanel === 'blocks') return renderBlocks();
    if (leftPanel === 'layers') return renderLayers(why);
    if (leftPanel === 'styles') return renderGlobals();
    if (leftPanel === 'scenario') return renderScenario();
    if (leftPanel === 'feedback') return renderFeedback();
  }

  /* 블록 — GrapesJS 블록 판처럼 갈래(Section)마다 형태 타일 2열. 타일을 누르면 그 형태의 에셋(분자 · 패널 …) 목록이 열린다.
     기본 타일(텍스트 · 사각형 · 그림)은 누르면 바로 놓인다. 검색은 모든 블록 · 분자에서 찾는다 */
  const BK_SVG = (d) => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">' + d + '</svg>';
  const BK_ICON = {
    text: '<path d="M5 5h14M12 5v14"/>',
    rect: '<rect x="3" y="5" width="18" height="14" rx="2"/>',
    image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9.5" r="1.5"/><path d="m21 16-5-5-9 9"/>',
    screen: '<rect x="2.5" y="4" width="19" height="13" rx="1.5"/><path d="M8 21h8M12 17v4"/>',
    panel: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 8.5h18M7 13h6M7 16.5h9"/>',
    chart: '<path d="M3 21h18M6 17v-5M11 17V7M16 17v-3M20 17V10"/>',
    event: '<path d="M6 9a6 6 0 0 1 12 0c0 6 2.5 7.5 2.5 7.5h-17S6 15 6 9"/><path d="M10 20a2 2 0 0 0 4 0"/>',
    symbol: '<path d="m12 2 4 4-4 4-4-4zM6 8l4 4-4 4-4-4zM18 8l4 4-4 4-4-4zM12 14l4 4-4 4-4-4z"/>',
    icon: '<path d="M6 3h12l4 6-10 12L2 9zM2 9h20M9 3l3 18 3-18"/>',
    metric: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m7 15 3-3 3 2 4-5"/>',
    'label-value': '<path d="M4 8h5M4 16h5M13 8h7M13 16h7"/>',
    'data-row': '<rect x="3" y="5" width="18" height="14" rx="1.5"/><path d="M3 10h18M3 14.5h18M9 5v14"/>',
    'status-item': '<circle cx="6" cy="12" r="2.5"/><path d="M11 12h10"/>',
    'status-count': '<rect x="2.5" y="7" width="19" height="10" rx="5"/><circle cx="8" cy="12" r="2"/><path d="M13 12h4"/>',
    'resource-gauge': '<path d="M4 17a8 8 0 1 1 16 0"/><path d="m12 17 4-5"/>',
    'legend-item': '<rect x="3" y="6" width="4" height="4" rx="1"/><rect x="3" y="14" width="4" height="4" rx="1"/><path d="M10 8h11M10 16h11"/>',
    timestamp: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    'progress-stage': '<circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/><path d="M7 12h3M14 12h3"/>',
    'section-heading': '<path d="M6 4v16M18 4v16M6 12h12"/>',
    'navigation-item': '<path d="M4 6h16M4 12h16M4 18h10"/>',
    action: '<rect x="3" y="8" width="18" height="8" rx="2"/><path d="M8 12h8"/>',
    'search-field': '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="8" cy="11.5" r="2.5"/><path d="m10 13.5 2 2"/>',
    toggle: '<rect x="2" y="7" width="20" height="10" rx="5"/><circle cx="17" cy="12" r="3"/>',
    'brand-label': '<path d="M4 4h9l7 7-9 9-7-7z"/><circle cx="8.5" cy="8.5" r="1.5"/>',
    'topology-node': '<rect x="9" y="2" width="6" height="5" rx="1"/><rect x="2" y="17" width="6" height="5" rx="1"/><rect x="16" y="17" width="6" height="5" rx="1"/><path d="M12 7v5M5 17v-5h14v5"/>',
    'topology-symbol': '<circle cx="12" cy="12" r="8"/><path d="M8 12h8M12 8v8"/>',
    'topology-label': '<rect x="3" y="8" width="18" height="8" rx="1"/><path d="M7 12h6"/>',
    'process-node': '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2"/>',
    'dock-status': '<path d="M3 20V9l9-5 9 5v11"/><path d="M8 20v-6h8v6"/>',
    more: '<circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/>',
  };
  const BK_GROUPS = [
    { key: 'frame', name: '화면 틀', frame: true },
    { key: 'feat', name: '추천 블록 — 처음이면 여기서', feat: true },
    { key: 'comp', name: '기본 부품', comp: true },
    { key: 'basic', name: '기본', basic: true },
    { key: 'tpl', name: '전체 라이브러리 — 화면 · 패널 · 차트', cats: ['screen', 'panel', 'chart', 'event', 'symbol', 'icon'] },
    { key: 'data', name: '분자 — 데이터 표시', roles: ['metric', 'label-value', 'data-row', 'status-item', 'status-count', 'resource-gauge', 'legend-item', 'timestamp', 'progress-stage'] },
    { key: 'nav', name: '분자 — 제목 · 메뉴 · 조작', roles: ['section-heading', 'navigation-item', 'action', 'search-field', 'toggle', 'brand-label'] },
    { key: 'topo', name: '분자 — 구성도 · 설비', roles: ['topology-node', 'topology-symbol', 'topology-label', 'process-node', 'dock-status'] },
  ];
  const BASIC = [
    { id: 'basic:text', name: '텍스트', ic: 'text', art: '<b style="font-size:26px">T</b>' },
    { id: 'basic:rect', name: '사각형 · 판', ic: 'rect', art: '<i style="display:block;width:54px;height:36px;border:2px solid currentColor;border-radius:6px"></i>' },
    { id: 'basic:chart', name: '차트', ic: 'chart', art: '' },
    { id: 'basic:image', name: '그림 올리기', ic: 'image', art: '<svg viewBox="0 0 24 24" width="34" height="34" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L5 21"/></svg>' },
  ];
  const bkClosed = {};
  const FEAT_IC = { kpi: 'metric', chart: 'chart', table: 'data-row', events: 'event', status: 'status-item', gauge: 'resource-gauge' };
  const domNow = () => (stock.dom != null ? stock.dom : (E.P && E.P.brief && E.P.brief.dom) || '');
  /* 추천 블록 — 업종 고르기 + 용도 타일(누르면 그 용도의 추천 목록) */
  function featTiles() {
    const M = WEMB2.meaning, dom = domNow();
    return `<div class="gs-featdom"><select class="gs-select sm" id="gsDom" title="업종 — 그 업종 템플릿에서 뽑은 블록만"><option value="">모든 업종</option>${M.DOMAINS.map(([k, n]) => `<option value="${k}"${dom === k ? ' selected' : ''}>${n}</option>`).join('')}</select></div>` +
      M.KINDS.map((k) => { const n = M.featured(k, dom).length; return n ? tileHtml(`data-view="feat:${k}"`, FEAT_IC[k], M.KIND_NAME[k], n) : ''; }).join('');
  }
  /* 찾기 결과 순서 — 추천 블록 → 통째 패널 · 차트 · 이벤트 → 화면 → 작은 블록 → 부품 · 아이콘 */
  function rankFound(list) {
    const M = WEMB2.meaning;
    const r = (i) => (M.isFeatured(i) ? 0 : M.whole(i) ? 1 : i.cat === 'panel' || i.cat === 'chart' || i.cat === 'event' ? 2 : i.cat === 'screen' ? 3 : i.cat === 'molecule' ? 4 : i.cat === 'symbol' ? 5 : 6);
    return list.map((i, n) => [i, r(i), n]).sort((a, b) => a[1] - b[1] || a[2] - b[2]).map((x) => x[0]);
  }
  /* 보기 → { title, ic, filter } */
  function bkView(v) {
    const [t, k] = v.split(':');
    if (t === 'cat') return { title: (ST().CATS.find((c) => c[0] === k) || [k, k])[1], ic: k, opt: { cat: k } };
    if (t === 'role') return { title: ST().ROLE_NAMES[k] || k, ic: k, opt: { cat: 'molecule', role: k }, mol: true };
    if (t === 'feat') return { title: '추천 — ' + (WEMB2.meaning.KIND_NAME[k] || k), ic: FEAT_IC[k] || 'panel', feat: k };
    return null;
  }
  function renderBlocks() {
    left.innerHTML = `<div class="gs-bk">
      <div class="gs-search"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/></svg><input type="search" id="gsQ" aria-label="블록 검색" value="${esc(stock.q)}"></div>
      <div class="gs-bkbody" id="gsBkBody"></div></div>`;
    let t = 0;
    $('#gsQ', left).addEventListener('input', (e) => { clearTimeout(t); t = setTimeout(() => { if (E.repScope?.kind === 'icon') rep.q = e.target.value; else { stock.q = e.target.value; stock.shown = 60; } fillBlocks(); }, 160); });
    const body = $('#gsBkBody', left);
    body.addEventListener('keydown', (e) => {
      if (e.isComposing || e.altKey || e.ctrlKey || e.metaKey || (e.key !== 'Enter' && e.key !== ' ')) return;
      if (!e.target.matches('.gs-card[role="button"]')) return;
      e.preventDefault();
      if (!e.repeat) e.target.click();
    });
    body.addEventListener('dragstart', (e) => {
      const card = e.target.closest('[draggable="true"]');
      if (!card) return;
      const { aid, sid } = card.dataset;
      if (aid || sid) E.startBlockDrag(e, aid ? 'asset:' + aid : sid);
    });
    body.addEventListener('change', (e) => {
      const lf = e.target.dataset && e.target.dataset.lf;
      if (lf === 'cols') { const a = e.target.value.split(/[:,\s]+/).map(Number).filter((x) => x > 0).slice(0, 6); if (a.length) E.setFrame({ cols: a }); return; }
      if (lf) { E.setFrame({ [lf]: Math.max(0, Math.min(lf === 'side' ? 600 : 400, +e.target.value || 0)) }); return; }
    });
    body.addEventListener('change', (e) => { if (e.target.id === 'gsRepLib') { rep.lib = e.target.value; rep.shown = 60; fillBlocks(); return; } });
    body.addEventListener('change', (e) => { if (e.target.id === 'gsLib') { stock.lib = e.target.value; stock.shown = 60; fillBlocks(); } });
    body.addEventListener('change', (e) => { if (e.target.id === 'gsDom') { stock.dom = e.target.value; fillBlocks(); } });
    body.addEventListener('click', (e) => {
      if (e.target.closest('[data-repx]')) { E.endReplace(); return; }
      if (E.repScope?.kind === 'icon') {
        const ip = e.target.closest('[data-iconsrc]');
        if (ip) { E.pickIcon(ip.dataset.iconid, ip.dataset.iconsrc); return; }
        if (e.target.closest('[data-iconreset]')) { E.resetIcon(); return; }
      }
      if (e.target.closest('[data-askbrief]')) { E.askBrief(); return; }
      const cr = e.target.closest('[data-colreset]');
      if (cr) { E.colReset(cr.dataset.colreset); return; }
      const rt = e.target.closest('[data-rtab]');
      if (rt) { resetReplace(rt.dataset.rtab); fillBlocks(false, e.detail === 0 ? '[data-rtab="' + CSS.escape(rt.dataset.rtab) + '"]' : ''); return; }
      if (e.target.closest('[data-repmore]')) { more(e, rep); return; }
      const ro = e.target.closest('[data-repone]');
      if (ro && E.repScope) { E.repScope.one = ro.dataset.repone === '1'; E.markInner(); E.drawSel(); fillBlocks(true); return; }
      if (E.repScope) { const rc = e.target.closest('[data-sid]'); if (rc) { E.applyReplaceScope(rc.dataset.sid); return; } }
      if (E.rep) { const rc = e.target.closest('[data-sid]'); if (rc && !rc.dataset.sid.startsWith('frame:')) { E.replaceWith(rc.dataset.sid); return; } }
      const g = e.target.closest('[data-bkg]');
      if (g) { bkClosed[g.dataset.bkg] = !bkClosed[g.dataset.bkg]; fillBlocks(false, e.detail === 0 ? '[data-bkg="' + CSS.escape(g.dataset.bkg) + '"]' : ''); return; }
      if (e.target.closest('[data-back]')) {
        const section = stock.view;
        stock.view = ''; stock.lib = ''; stock.shown = 60;
        fillBlocks(false, e.detail === 0 ? '[data-view="' + CSS.escape(section) + '"]' : '');
        return;
      }
      const tile = e.target.closest('[data-view]');
      if (tile) { stock.view = tile.dataset.view; stock.lib = ''; stock.shown = 60; fillBlocks(false, e.detail === 0 ? '[data-back]' : ''); return; }
      if (e.target.closest('[data-more]')) { more(e, stock); return; }
      const del = e.target.closest('[data-adel]');
      if (del) { E.P.assets = (E.P.assets || []).filter((a) => a.id !== del.dataset.adel); E.commit({ noThumb: true }); fillBlocks(true); return; }
      const ac = e.target.closest('[data-aid]');
      if (ac) { const a = (E.P.assets || []).find((x) => x.id === ac.dataset.aid); if (a) E.addImageSrc(a.src, a.w, a.h); return; }
      const c = e.target.closest('[data-sid]'); if (!c) return;
      const v = c.dataset.sid;
      if (v.indexOf('comp:') === 0) E.addComp(v.slice(5));
      else if (v.indexOf('frame:') === 0) E.applyFrame(v.slice(6));
      else if (v.indexOf('basic:') === 0) E.addBasic(v.slice(6)); else E.addStock(v);
    });
    function more(e, list) {
      const count = body.querySelectorAll('#gsGrid .gs-card').length;
      list.shown += 60;
      fillBlocks(true);
      if (e.detail === 0) body.querySelectorAll('#gsGrid .gs-card')[count]?.focus();
    }
    fillBlocks();
  }

  /* ── 화면 틀 · 기본 부품 타일 ── */
  /* 틀 미리 그림 — 헤더 · 왼쪽 메뉴 · 열 · 하단을 작은 상자로 */
  function frameTiles() {
    const cur = E.page && E.page.layout;
    const LY = WEMB2.layout;
    return LY.GROUPS.map(([g, gn]) => `<div class="gs-fsub">${gn}</div>` + LY.PRESETS.filter((p) => p.group === g).map((p) => `<button class="gs-tile gs-ftile${cur && cur.key === p.key ? ' on' : ''}" draggable="true" data-sid="frame:${p.key}" title="${esc(p.name)} — 누르면 이 화면에 틀이 깔려요(빈 화면이면 기본 블록까지)">${LY.art(p.layout, 64, 36)}<span>${esc(p.short || p.name)}</span></button>`).join('')).join('');
  }
  /* ── 블록 교체 모드 — 캔버스에서 고른 블록(E.rep)을 쌓아 둔 자산으로 바꾼다. 같은 자리 · 같은 칸에 들어가고, 비율이 가까운 것부터 보인다 ── */
  const rep = { tab: 'rec', lib: '', shown: 60, q: '' };   /* q — 아이콘 목록 찾기(블록 찾기 stock.q 와 따로: 블록을 찾던 말이 아이콘 목록을 비우지 않게) */
  function resetReplace(tab = 'rec') {
    rep.tab = tab;
    rep.lib = '';
    rep.shown = 60;
    rep.q = '';
  }
  const NOT_SCENE = /팝업|목록|검색|편집|메타|열기|나의|조회|섹션|사이트맵|미니맵/;
  const SCENE_RE = /3d|장면|조감|평면|지도|도면|건물|외관|무대|맵|map|scene|배치도|계통도|현장/i;
  /* 자리마다 '그 자리에 통째로 들어갈 블록'만 고른다. 이름 낱말만 보면 표의 헤더(머리줄) · 표 행 · 툴바까지 걸리므로
     종류(cat · role) + 크기 · 비율 + 이름(넣을 말 · 뺄 말)을 같이 본다. 이름은 i.name 만(예시 글자 sample 은 안 봄). */
  const nm = (i) => i.name;
  const arOf = (i) => i.w / Math.max(1, i.h);
  /* 조각 — 한 줄 · 머리줄 · 도구 줄 · 입력 칸 · 단추 묶음은 어느 자리에도 통째 블록이 아니다 */
  const PIECE = /머리글|머리줄|머리 줄|표 행|표 줄|목록 줄|이벤트 행|이벤트 줄|(^| )행( |$|\()|(^| )줄( |$|\()| 줄$|툴바|도구 줄|필터 줄|접힌 막대|브레드크럼|탭 막대|입력 필드|키 · 값 칸|버튼|단추|아이콘 묶음|스파크라인/;
  const HEADERISH = /헤더|header|gnb|메뉴 바/i;
  const TABLE_W = /(?<![목지])표(?!출|시|준)|목록|리스트|list|table|raw data/i;
  /* 열 칸에 들어갈 통째 패널 */
  const colBlock = (i) => (i.cat === 'panel' || i.cat === 'event' || i.cat === 'chart') && !PIECE.test(nm(i)) && !HEADERISH.test(nm(i)) && !/로그인/.test(nm(i)) && arOf(i) < 8 && i.h >= 100 && i.w >= 160;
  const REC = {
    /* 헤더 = 판 폭을 가로지르는 맨 위 막대(로고 · 메뉴 · 시계) */
    header: (i) => i.cat === 'panel' && i.w >= 1500 && i.h >= 24 && i.h <= 140 && arOf(i) >= 12 && HEADERISH.test(nm(i)) && !/kpi|타임라인|필터|표(?!준)|목록|이벤트|카드/i.test(nm(i)),
    /* 왼쪽 메뉴 = 세로로 긴 메뉴 · 사이드바 · 트리 판 */
    nav: (i) => (i.cat === 'panel' || i.cat === 'symbol') && i.h >= 360 && i.h / i.w >= 1.4 && /메뉴|nav|lnb|사이드|트리|sidebar|side bar|레일/i.test(nm(i)) && !/헤더|상단|팝업/.test(nm(i)),
    kpi: (i) => (i.cat === 'molecule' && ['metric', 'status-count'].includes(i.role) && i.w >= 90 && i.h >= 40 && !/axis|chip|bar|popup|hover/i.test(nm(i))) ||
      (i.cat === 'panel' && colBlock(i) && i.h <= 420 && /kpi|지표|요약|합계|총 |summary|카운팅|총 전력량/i.test(nm(i)) && !/(?<![목지])표(?!출|시|준)|목록|이벤트|차트|추이|그래프|지도|도면|3d|게이지|sop/i.test(nm(i))),
    chart: (i) => colBlock(i) && i.h >= 100 && i.w >= 180 && (i.cat === 'chart' || (i.cat === 'panel' && /차트|추이|그래프|chart|trend/i.test(nm(i)))) && !/게이지|미터|나침반|흐름도|제목 줄|범례/.test(nm(i)) && !TABLE_W.test(nm(i)),
    table: (i) => i.cat === 'panel' && colBlock(i) && i.h >= 120 && TABLE_W.test(nm(i)) && !/이벤트|알람|경보|차트|팝업|편집|설정|트리|검색 결과/i.test(nm(i)),
    events: (i) => (i.cat === 'event' || i.cat === 'panel') && colBlock(i) && i.h >= 120 && /이벤트|알람|경보|event|alarm/i.test(nm(i)) && !/검색|팝업|상세|왼쪽 판|기상|설비 현황/.test(nm(i)),
    status: (i) => i.cat === 'panel' && colBlock(i) && i.h >= 120 && /상태|status|설비 현황|가동|운전 현황/i.test(nm(i)) && !/(?<![목지])표(?!출|시|준)|목록|이벤트|차트|팝업|파레토/.test(nm(i)),
    gauge: (i) => (i.cat === 'molecule' && i.role === 'resource-gauge' && i.h >= 60) || (colBlock(i) && (i.cat === 'chart' || i.cat === 'panel') && i.h >= 100 && /게이지|사용률|gauge|usage|부하|도넛|가동률|(?<!트랜스)미터/i.test(nm(i)) && !(/차트/.test(nm(i)) && !/게이지|도넛/.test(nm(i))) && !TABLE_W.test(nm(i)) && !/이벤트/.test(nm(i))),
    /* 빈 패널 자리 · '패널 전체' 탭 — 열 칸에 들어갈 통째 패널 아무거나(장면 · 도면 무대는 장면 자리로) */
    panel: (i) => colBlock(i) && !(i.cat === 'panel' && SCENE_RE.test(nm(i)) && i.w >= 900),
    scene: (i) => ((i.cat === 'panel' || i.cat === 'symbol') && i.w >= 300 && i.h >= 200 && SCENE_RE.test(i.name) && !NOT_SCENE.test(i.name) && !PIECE.test(i.name)) || (i.cat === 'screen' && /트윈|twin|3d|조감|평면|현장/i.test(i.name + ' ' + (ST().LIB_NAMES[i.lib] || '')) && !/로그인|팝업|메뉴|sop|히스토리/i.test(i.name)),
  };
  /* 템플릿 블록이 무슨 꼴인지 — 추천 목록을 고를 때 */
  function stockKind(s) {
    if (!s) return 'panel';
    if (s.cat === 'chart') return 'chart';
    if (s.cat === 'event') return 'events';
    const byRole = { metric: 'kpi', 'status-count': 'kpi', 'label-value': 'panel', 'data-row': 'table', 'status-item': 'status', 'dock-status': 'status', 'resource-gauge': 'gauge', 'navigation-item': 'nav', 'brand-label': 'header' };
    if (s.cat === 'molecule') return byRole[s.role] || 'panel';
    if (s.cat === 'screen' || REC.scene(s)) return 'scene';
    return ['events', 'chart', 'table', 'gauge', 'status', 'kpi', 'header', 'nav'].find((k) => REC[k](s)) || 'panel';
  }
  /* 교체 기준 종류 — 처음 고른 자리의 종류를 끝까지 지킨다(it.rk).
     헤더 자리에 필드 분자를 넣었다고 다음 추천이 필드로 바뀌면 안 된다. 칸이 정해진 자리(헤더 · 왼쪽 메뉴 · 장면)는 칸이 기준. */
  const SLOT_KIND = { header: 'header', side: 'nav', scene: 'scene' };
  const KIND_NAME = { header: '헤더', nav: '왼쪽 메뉴', kpi: '핵심 지표', chart: '차트', table: '표', events: '이벤트', status: '설비 상태', gauge: '게이지', panel: '패널', scene: '3D 장면' };
  function repKind(t) {
    if (t.rk && REC[t.rk]) return t.rk;
    if (SLOT_KIND[t.slot]) return SLOT_KIND[t.slot];
    if (E.sceneLike(t)) return 'scene';
    if (t.t === 'comp') return REC[t.kind] ? t.kind : 'panel';
    if (t.t === 'stock') return stockKind(ST().get(t.ref));
    return t.t === 'chart' ? 'chart' : 'panel';
  }
  /* 자리 묶음마다 탭 · 기본 부품을 그 자리에 맞는 것만. 헤더 자리에서 차트 · 표가 보이지 않게 */
  const COL_KINDS = ['kpi', 'chart', 'table', 'events', 'status', 'gauge', 'panel'];
  const groupOf = (kind) => (kind === 'header' || kind === 'nav' || kind === 'scene' ? kind : 'col');
  const GROUP_TABS = {
    header: [['k:header', '헤더']],
    nav: [['k:nav', '왼쪽 메뉴']],
    scene: [['k:scene', '3D 장면 · 도면'], ['screen', '화면 통째']],
    col: [['k:kpi', '핵심 지표'], ['k:chart', '차트'], ['k:table', '표'], ['k:events', '이벤트'], ['k:status', '설비 상태'], ['k:gauge', '게이지'], ['k:panel', '패널 전체']],
  };
  const GROUP_COMPS = { header: ['header'], nav: ['nav'], scene: ['scene'], col: COL_KINDS };
  const tabsOf = (kind) => GROUP_TABS[groupOf(kind)].concat([['comp', '기본 부품']]);
  const cardHtml = (it, on, kk) => {
    const origin = it.origin || (it.lib && ST().LIB_NAMES[it.lib]);
    return `<div class="gs-card c-${it.cat || 'basic'}${on ? ' on' : ''}" role="button" tabindex="0" data-sid="${esc(it.id)}" title="${esc(it.name)}${it.sample ? ' — ' + esc(it.sample) : ''}${origin ? ' · ' + esc(origin) : ''}${kk ? ' · 이 칸에 넣으면 글자 ' + Math.round(kk * 100) + '%' : ''}">
      <div class="gs-cthumb" inert>${kk ? `<span class="gs-cwarn">글자 ${Math.round(kk * 100)}%</span>` : ''}</div><div class="gs-cname">${esc(it.name)}</div>${origin ? `<div class="gs-clib">${esc(origin)}</div>` : ''}</div>`;
  };
  /* 아이콘 목록 — 아이콘을 누르면 왼쪽에 아이콘만(V1 원자 변경의 아이콘 분류처럼). 이 템플릿 아이콘 먼저, 고르면 그 자리 하나만 바뀐다 */
  function fillIcons(body, keep) {
    const d = E.iconList();
    if (!d) { E.endReplace(); return; }
    const ok = E.iconMatch(rep.q), q = rep.q.trim();
    const mine = d.mine.filter(ok), rest = d.rest.filter(ok), n = mine.length + rest.length;
    const prev = $('#gsGrid', body);
    const top = keep && prev ? prev.scrollTop : 0;
    const tile = (i) => `<button class="gs-ipt${i.src && i.src === d.cur ? ' on' : ''}" data-iconid="${esc(i.id)}" data-iconsrc="${esc(i.src)}" title="${esc(i.name)}" aria-label="${esc(i.name)}" aria-pressed="${!!i.src && i.src === d.cur}"><img src="${esc(i.thumb)}" alt="" loading="lazy" draggable="false"></button>`;
    const grid = (l) => (l.length ? `<div class="gs-ipg">${l.map(tile).join('')}</div>` : '');
    body.innerHTML = `<div class="gs-rephead" data-replace-scope="icon"><b>아이콘 <em>${n}개</em></b><button class="gs-btn sm" data-repx title="교체 끝내기 (Esc)">끝내기</button></div>
      <p class="gs-bknote">고르면 이 아이콘 하나만 같은 자리 · 같은 크기로 바뀌어요.${mine.length && !q ? ' 이 템플릿 아이콘부터 보여요.' : ''}</p>
      ${d.edited ? '<button class="gs-btn sm gs-ipreset" data-iconreset>↺ 원래 아이콘으로</button>' : ''}
      <div class="gs-ipl gs-ipleft${d.light ? ' light' : ''}" id="gsGrid">${q ? grid(mine.concat(rest)) : (mine.length ? '<h4>이 템플릿 아이콘</h4>' + grid(mine) + (rest.length ? '<h4>다른 템플릿 아이콘</h4>' : '') : '') + grid(rest)}${n ? '' : '<p class="gs-empty">찾는 아이콘이 없어요. 다른 낱말로 찾아보세요.</p>'}</div>`;
    const g = $('#gsGrid', body);
    if (keep) g.scrollTop = top;
    else if (!mine.length) { const on = g.querySelector('.gs-ipt.on'); if (on) on.scrollIntoView({ block: 'center' }); }
  }
  function fillScope(body, keep) {
    const scope = E.repScope, panel = scope.kind === 'panel';
    if (scope.kind === 'icon') return fillIcons(body, keep);
    if (panel) panelDesignKey = WEMB2.panelSkin.designContext(E).key;
    const all = panel ? WEMB2.panelSkin.designs(E, rep.lib) : WEMB2.molecules.content.candidates(scope.role, scope);
    const q = stock.q.trim(), found = q ? new Set(ST().search(q, {}).map((it) => it.id)) : null;
    const terms = q.toLowerCase().split(/\s+/);
    const matched = !found ? all : panel ? all.filter((it) => {
      const names = [it.name, it.designName].join(' ').toLowerCase();
      return terms.every((term) => names.includes(term)) || it.sources.some((source) => found.has(source.id));
    }) : all.filter((it) => found.has(it.id) || (it.chartType && it.name.includes(q)));
    const inLib = (it, key) => panel ? it.libs.includes(key) : it.lib === key;
    const libs = ST().libs().filter((l) => (panel ? all : matched).some((it) => inLib(it, l.key)));
    const list = rep.lib ? matched.filter((it) => inLib(it, rep.lib)) : matched;
    const prev = $('#gsGrid', body)?.scrollTop || 0;
    const shown = list.slice(0, rep.shown), targets = E.scopeTargets(), count = targets.length;
    const refs = targets.map(({ it, nid }) => panel ? (nid ? it.panelStyles?.[nid] : it.panelStyle)?.ref : it.molecules?.[nid]?.ref);
    const applied = refs[0] && refs.every((ref) => ref === refs[0]) ? refs[0] : null;
    const name = panel ? '패널 디자인' : scope.role === 'header' ? '헤더' : (ST().ROLE_NAMES[scope.role] || KIND_NAME[scope.role] || '콘텐츠') + ' 분자';
    const same = panel ? 0 : WEMB2.molecules.content.targets(E, Object.assign({}, scope, { one: false })).length;
    const seg = panel ? '' : `<div class="gs-repseg" role="group" aria-label="바꿀 범위"><button data-repone="1" class="${scope.one ? 'on' : ''}" aria-pressed="${!!scope.one}">이것만</button><button data-repone="0" class="${scope.one ? '' : 'on'}" aria-pressed="${!scope.one}">같은 종류 모두 <small>${same}</small></button></div>`;
    const near = (it, i) => !panel && it.cat === 'molecule' && it.role !== scope.role && (i === 0 || shown[i - 1].role === scope.role) ? '<p class="gs-bksub">비슷한 종류</p>' : '';
    body.innerHTML = `<div class="gs-rephead" data-replace-scope="${scope.kind}"><b>${esc(name)} <em>${list.length + '종'}</em></b><button class="gs-btn sm" data-repx title="교체 끝내기 (Esc)">끝내기</button></div>
      ${seg}<p class="gs-bknote">${panel ? `후보를 고르면 이 화면의 패널 ${count}개에 같은 디자인을 적용해요.` : scope.one ? (scope.role === 'header' ? '고르면 이 헤더가' : '고르면 이 분자 하나가') + ' 같은 자리 · 같은 크기로 바뀌어요. 같은 자리에 맞는 비율 · 같은 템플릿 것부터 보여요.' : `고르면 이 화면의 같은 종류 ${count}개에 함께 적용해요.`}</p>
      ${libs.length ? `<select class="gs-select" id="gsRepLib" aria-label="템플릿으로 거르기"><option value="">모든 템플릿</option>${libs.map((l) => `<option value="${l.key}"${rep.lib === l.key ? ' selected' : ''}>${esc(l.name)}</option>`).join('')}</select>` : ''}
      <div class="gs-grid" id="gsGrid">${shown.map((it, i) => near(it, i) + cardHtml(it, panel ? it.sources.some((source) => source.id === applied) : applied === it.id, 0)).join('')}
      ${list.length > shown.length ? `<button class="gs-more" data-repmore>더 보기 (${list.length - shown.length}개 남음)</button>` : ''}
      ${!list.length ? '<p class="gs-empty">조건에 맞는 후보가 없어요.</p>' : ''}</div>`;
    const grid = $('#gsGrid', body);
    grid.scrollTop = keep ? prev : 0;
    grid.querySelectorAll('[data-sid]').forEach((card, i) => {
      const c = shown[i];
      if (panel) card.dataset.panelDesign = c.sources[0].id;
      card.setAttribute('aria-pressed', String(card.classList.contains('on')));
      if (!c.chartType) { io.observe(card); return; }
      const chart = { type: c.chartType, labels: ['1', '2', '3', '4'], series: [{ values: [24, 48, 37, 66] }], legend: false };
      card.querySelector('.gs-cthumb').innerHTML = '<div class="gs-cart">' + WEMB2.charts.svg(chart, 98, 62, E.P.theme) + '</div>';
    });
  }
  function fillReplace(keep) {
    const body = $('#gsBkBody', left);
    if (!body) return;
    const t = E.byId(E.rep);
    if (!t) { E.endReplace(); return; }
    const g = t.rb ? { w: t.rb[0], h: t.rb[1] } : E.geoOf(t), ar = g.w / Math.max(1, g.h);
    const kind = repKind(t);
    const tabs = tabsOf(kind), grp = groupOf(kind);
    if (!tabs.some(([k]) => k === rep.tab)) resetReplace('k:' + kind);   /* 처음은 이 자리 종류 탭 */
    const q = stock.q.trim();
    const prev = $('#gsGrid', left);
    const sc = prev ? prev.scrollTop : 0;
    let grid = '', total = 0, libs = [];
    if (rep.tab === 'comp') {
      grid = WEMB2.comps.KINDS.filter(([k]) => GROUP_COMPS[grp].includes(k)).map(([k, n, ic]) => `<div class="gs-card c-comp${t.t === 'comp' && t.kind === k ? ' on' : ''}" role="button" tabindex="0" data-sid="comp:${k}" title="${esc(n)} — V2 기본 부품"><div class="gs-cthumb" inert><div class="gs-cart">${BK_SVG(BK_ICON[ic] || BK_ICON.more)}</div></div><div class="gs-cname">${esc(n)}</div><div class="gs-clib">기본 부품</div></div>`).join('');
    } else {
      const f = rep.tab === 'screen' ? (i) => i.cat === 'screen' && !/로그인/.test(i.name) : REC[rep.tab.slice(2)] || REC.panel;
      let list = (q ? ST().search(q, {}) : ST().ITEMS).filter((i) => i.cat !== 'icon' && f(i));
      libs = ST().libs().map((l) => ({ key: l.key, name: l.name, n: list.filter((i) => i.lib === l.key).length })).filter((l) => l.n);
      if (rep.lib) list = list.filter((i) => i.lib === rep.lib);
      /* 칸 모양(가로세로 비율)에 가까운 것부터 — 바꿔 끼웠을 때 덜 비고 덜 줄어든다 */
      /* + 칸보다 훨씬 작은 것(크게 늘어나 글자가 커지는 것)은 뒤로 */
      /* + 넣었을 때 글자가 많이 작아지는 것(칸보다 훨씬 큰 것 — 고정 짜임은 원래 크기가 지금 상자에 들어가는 배율)은 더 뒤로 */
      const box = E.geoOf(t);
      const kOf = (i) => (i.chain ? Math.min(1, box.w / Math.max(1, i.w)) : Math.min(box.w / Math.max(1, i.w), box.h / Math.max(1, i.h)));
      const d = (i) => Math.abs(Math.log(i.w / Math.max(1, i.h) / ar)) + 0.5 * Math.max(0, Math.log(g.w / Math.max(1, i.w) / 1.5)) + 2 * Math.max(0, Math.log(0.7 / kOf(i)));
      /* 장면 자리 — 화면 통째는 자기 패널까지 딸려 와 겹치므로 순수 3D · 도면 무대를 먼저 */
      const sw = rep.tab === 'k:scene' ? (i) => (i.cat === 'screen' ? 9 : 0) : () => 0;
      list = list.map((i) => [i, d(i) + sw(i)]).sort((a, b) => a[1] - b[1]).map((x) => x[0]);
      total = list.length;
      grid = list.slice(0, rep.shown).map((i) => { const kk = i.cat === 'screen' || grp === 'scene' ? 0 : kOf(i); return cardHtml(i, t.ref === i.id, kk && kk < WEMB2.fit.WARN_K ? kk : 0); }).join('') +
        (total > rep.shown ? `<button class="gs-more" data-repmore>더 보기 (${total - rep.shown}개 남음)</button>` : '') +
        (!total ? `<p class="gs-empty">${q ? '검색어에 맞는 ' : ''}이 자리에 맞는 블록이 없어요.${tabs.length > 2 ? ' 다른 탭을 보거나' : ''} 기본 부품을 써 보세요.</p>` : '');
    }
    const now = t.rk || (t.t === 'stock' && SLOT_KIND[t.slot]) ? ` <small>지금: ${esc(E.itemName(t))}</small>` : '';
    body.innerHTML = `<div class="gs-rephead"><b>⇄ 교체 — <em>${esc(KIND_NAME[kind] || '패널')} 자리</em>${now}</b><button class="gs-btn sm" data-repx title="교체 끝내기 (Esc)">끝내기</button></div>
      <p class="gs-bknote">고르면 같은 자리 · 같은 칸에 바로 바뀌어요. 마음에 들 때까지 계속 눌러 보고, 캔버스에서 다른 블록을 누르면 그 블록을 바꿔요.</p>
      <div class="gs-reptabs">${tabs.map(([k, n]) => `<button data-rtab="${k}" class="${rep.tab === k ? 'on' : ''}">${n}</button>`).join('')}</div>
      ${libs.length > 1 ? `<select class="gs-select" id="gsRepLib"><option value="">모든 템플릿 (${libs.reduce((a, l) => a + l.n, 0)})</option>${libs.map((l) => `<option value="${l.key}"${l.key === rep.lib ? ' selected' : ''}>${esc(l.name)} (${l.n})</option>`).join('')}</select>` : ''}
      <div class="gs-grid" id="gsGrid">${grid}</div>`;
    const gr = $('#gsGrid', left);
    gr.scrollTop = keep ? sc : 0;
    gr.querySelectorAll('.gs-card').forEach((c) => { if (!c.dataset.sid.startsWith('comp:')) io.observe(c); });
  }
  /* 지금 화면 틀의 숫자 — 헤더 높이 · 왼쪽 메뉴 폭 · 하단 높이 · 여백 · 간격 · 열 비율 */
  function frameSet() {
    const L = E.page && E.page.layout;
    if (!L) return briefRow() + '<p class="gs-bknote">틀을 고르면 판이 칸으로 나뉘어요 — 아래 <b>추천 블록</b> · <b>기본 부품</b>을 칸에 끌어 놓으면 칸에 맞춰 쌓이고, 칸 경계를 끌면 열 너비가 바뀌어요.</p>';
    const f = (k, n, v, ph) => `<label class="gs-f"><span class="gs-fl">${n}</span><span class="gs-num"><i>⁝</i><input type="number" data-lf="${k}" value="${v}" placeholder="${ph || 0}"><em>px</em></span></label>`;
    return briefRow() + `<div class="gs-frameset"><h6>지금 틀 — ${esc(L.name || '')}<button class="gs-fnone" data-sid="frame:none" title="틀 없애기 — 블록은 지금 자리에 그대로 남아요">틀 없애기</button></h6><div class="gs-props">${f('header', '헤더 높이', +L.header || 0)}${f('side', '왼쪽 메뉴 폭', +L.side || 0)}${f('footer', '하단 높이', +L.footer || 0)}${f('gap', '간격', +L.gap || 0)}${f('pad', '바깥 여백', +L.pad || 0)}<label class="gs-f"><span class="gs-fl">열 비율</span><input type="text" data-lf="cols" value="${esc((L.cols || [1]).join(' : '))}" placeholder="1 : 2 : 1"></label></div>${colScale(L)}</div>`;
  }
  /* 고객 요구 — 질문지 답 한 줄(이 화면 page.brief) + 다시 고르기. 답이 없으면 '고객 요구로 짜기' 단추만 */
  function briefRow() {
    const b = E.page && E.page.brief;
    if (!b) return '<button class="gs-btn wide gs-briefbtn" data-askbrief title="고객 말을 그대로 적으면 가진 블록을 한 디자인으로 조합해 이 화면을 짜요">' + E.I.spark + ' AI 어시스턴트로 짜기</button>';
    const M = WEMB2.meaning, BR = WEMB2.brief;
    const w = (b.wants || []).map((k) => (BR.WANTS.find((x) => x[0] === k) || [k, k])[1]).join(' · ');
    const wh = (BR.WHERE.find((x) => x[0] === b.where) || ['', ''])[1];
    return `<div class="gs-briefrow"><span><b>AI 요구</b> ${esc(M.DOM_NAME[b.dom] || '업종 미정')} · ${b.screen === 'dt' ? '디지털 트윈' : '2D 대시보드'} · ${esc(w)}${wh ? ' · ' + esc(wh) : ''}</span><button class="gs-btn sm" data-askbrief title="AI 어시스턴트에 이어서 말하면 이 화면을 고쳐요(Ctrl+Z 로 되돌리기)">AI 에게 말하기</button></div>`;
  }
  /* 열 안 내용 크기 — 틀을 앉힐 때(L.c0) 대비 지금 열 몫. 열을 넓히거나 줄였으면 되돌리기 · 지금을 100% 로 */
  function colScale(L) {
    const cf = WEMB2.fit.colF(L), hol = L.hollow || [];
    const idx = (L.cols || [1]).map((v, i) => i).filter((i) => !hol.includes(i));
    const pct = idx.map((i) => Math.round(cf('c' + i) * 100));
    const moved = pct.some((p) => p !== 100);
    return `<div class="gs-colk"><span class="gs-fl">열 안 글자 크기</span><div class="gs-colkv">${idx.map((i, j) => `<b class="${pct[j] !== 100 ? 'on' : ''}">${i + 1}열 ${pct[j]}%</b>`).join('')}</div>` +
      (moved ? `<div class="gs-colkb"><button class="gs-btn sm" data-colreset="width" title="열 너비를 처음 틀 그대로 — 글자도 100% 로 돌아가요">열 너비 처음대로</button><button class="gs-btn sm" data-colreset="base" title="열 너비는 그대로 두고 글자만 100% 로 — 지금 크기를 기본으로 삼아요">지금 크기를 기본으로</button></div>` : '') + '</div>';
  }
  const tileHtml = (attr, ic, name, n) => `<button class="gs-tile" ${attr} title="${esc(name)}${n != null ? ' — ' + n + '개' : ''}">${BK_SVG(BK_ICON[ic] || BK_ICON.more)}<span>${esc(name)}</span>${n != null ? `<i>${n}</i>` : ''}</button>`;
  function tilesHtml() {
    const S = ST();
    const roleN = {};
    S.ITEMS.forEach((i) => { if (i.cat === 'molecule') roleN[i.role] = (roleN[i.role] || 0) + 1; });
    const known = new Set([].concat(...BK_GROUPS.map((g) => g.roles || [])));
    const extra = Object.keys(roleN).filter((r) => !known.has(r));
    return BK_GROUPS.map((g) => {
      let tiles = '';
      if (g.frame) tiles = frameTiles();
      else if (g.feat) tiles = featTiles();
      else if (g.comp) tiles = WEMB2.comps.KINDS.map(([k, n, ic]) => tileHtml(`draggable="true" data-sid="comp:${k}"`, ic, n)).join('');
      else if (g.basic) tiles = BASIC.map((b) => tileHtml(`draggable="true" data-sid="${b.id}"`, b.ic, b.name)).join('');
      else if (g.cats) tiles = g.cats.filter((c) => S.count(c)).map((c) => tileHtml(`data-view="cat:${c}"`, c, (S.CATS.find((x) => x[0] === c) || [c, c])[1], S.count(c))).join('');
      else tiles = g.roles.concat(g.key === 'data' ? extra : []).filter((r) => roleN[r]).map((r) => tileHtml(`data-view="role:${r}"`, r, S.ROLE_NAMES[r] || r, roleN[r])).join('');
      if (!tiles) return '';
      const as = g.basic && E.P ? E.P.assets || [] : [];
      const mine = as.length && !bkClosed[g.key] ? `<div class="gs-myimg"><h6>내 그림 <small>${as.length}</small> — 누르거나 끌어 놓기</h6><div class="gs-agrid">${as.map((a) => `<div class="gs-acard" draggable="true" data-aid="${a.id}" title="${esc(a.name || '')}"><img src="${esc(a.src)}" alt="" draggable="false"><button data-adel="${a.id}" title="지우기">✕</button></div>`).join('')}</div></div>` : '';
      return `<section class="gs-bkg${bkClosed[g.key] ? ' closed' : ''}"><button class="gs-bkgh" data-bkg="${g.key}" aria-expanded="${!bkClosed[g.key]}">${g.name}<span class="gs-car${bkClosed[g.key] ? '' : ' on'}" aria-hidden="true">⌃</span></button>
        <div class="gs-tiles${g.frame ? ' fr' : ''}${g.feat ? ' feat' : ''}"${bkClosed[g.key] ? ' hidden' : ''}>${tiles}</div>${mine}${g.frame && !bkClosed[g.key] ? frameSet() : ''}</section>`;
    }).join('');
  }
  function fillBlocks(keep, focus) {
    const body = $('#gsBkBody', left);
    if (!body) return;
    const active = document.activeElement;
    if (!focus && body.contains(active)) {
      if (active.matches('.gs-card[data-sid]')) focus = '.gs-card[data-sid="' + CSS.escape(active.dataset.sid) + '"]';
      if (active.matches('select[id]')) focus = '#' + CSS.escape(active.id);
    }
    const restoreFocus = () => { if (focus) $(focus, body)?.focus({ preventScroll: !!keep }); };
    const search = $('#gsQ', left), panel = E.repScope?.kind === 'panel', icon = E.repScope?.kind === 'icon';
    search.setAttribute('aria-label', icon ? '아이콘 검색' : panel ? '패널 디자인 검색' : '블록 검색');
    search.placeholder = icon ? '아이콘 찾기 — 예: 알람, 전력, 사용자' : panel ? '패널 디자인 검색 (남색, 둥근, 유리)' : '찾기 — 예: 알람, 가동률, 전력 추이, 설비 목록';
    /* 아이콘 목록과 블록 목록은 찾는 말이 따로 — 바뀔 때만 칸 글자를 맞춘다(치는 중에는 건드리지 않음) */
    const want = icon ? rep.q : stock.q;
    if (search.value !== want && document.activeElement !== search) search.value = want;
    if (E.repScope) { fillScope(body, keep); restoreFocus(); return; }
    if (E.rep) { fillReplace(keep); restoreFocus(); return; }
    const q = stock.q.trim();
    const V = !q && stock.view ? bkView(stock.view) : null;
    if (!q && !V) { body.innerHTML = '<div class="gs-tilewrap">' + tilesHtml() + '</div>'; restoreFocus(); return; }
    const prev = $('#gsGrid', left);
    const sc = prev ? prev.scrollTop : 0;
    const all = q ? rankFound(ST().search(q, {})) : V.feat ? WEMB2.meaning.featured(V.feat, domNow()) : ST().search('', V.opt);
    const basic = q ? BASIC.filter((b) => b.name.includes(q)) : [];
    const libs = V ? ST().libs().map((l) => ({ key: l.key, name: l.name, n: all.filter((i) => i.lib === l.key).length })).filter((l) => l.n) : [];
    let list = stock.lib && V ? all.filter((i) => i.lib === stock.lib) : all;
    const total = list.length;
    list = list.slice(0, stock.shown);
    const card = (it) => `<div class="gs-card c-${it.cat || 'basic'}" role="button" tabindex="0" draggable="true" data-sid="${esc(it.id)}" title="${esc(it.name)}${it.sample ? ' — ' + esc(it.sample) : ''}${it.lib ? ' · ' + esc(ST().LIB_NAMES[it.lib]) : ''}">
      <div class="gs-cthumb" inert>${it.art ? '<div class="gs-cart">' + it.art + '</div>' : ''}</div><div class="gs-cname">${esc(it.name)}</div>${it.lib ? `<div class="gs-clib">${esc(ST().LIB_NAMES[it.lib])}</div>` : ''}</div>`;
    body.innerHTML = (V
      ? `<div class="gs-bkhead"><button class="gs-ib sm" data-back title="블록 목록으로">‹</button>${BK_SVG(BK_ICON[V.ic] || BK_ICON.more)}<b>${esc(V.title)}</b><i>${all.length}</i></div>
        ${V.feat ? '<p class="gs-bknote">통째로 놓기 좋은 블록만 템플릿마다 골라 두었어요' + (domNow() ? ' — ' + WEMB2.meaning.DOM_NAME[domNow()] + ' 업종' : '') + '. 칸에 끌어 놓거나 누르세요. 더 많은 블록은 아래 전체 라이브러리에.</p>' : ''}
        ${V.mol ? '<p class="gs-bknote">템플릿에서 뽑은 작은 블록이에요 — 끌어 놓거나 누르면 캔버스에 놓이고, 안쪽 글자 · 요소를 바로 고칠 수 있어요.</p>' : ''}
        ${libs.length > 1 ? `<select class="gs-select" id="gsLib" aria-label="템플릿으로 거르기"><option value="">모든 템플릿 (${all.length})</option>${libs.map((l) => `<option value="${l.key}"${l.key === stock.lib ? ' selected' : ''}>${esc(l.name)} (${l.n})</option>`).join('')}</select>` : ''}`
      : `<div class="gs-bkhead"><b>검색 결과</b><i>${total + basic.length}</i></div>`) +
      `<div class="gs-grid" id="gsGrid">${basic.map(card).join('') + list.map(card).join('') +
      (total > list.length ? `<button class="gs-more" data-more>더 보기 (${total - list.length}개 남음)</button>` : '') +
      (!total && !basic.length ? '<p class="gs-empty">맞는 블록이 없어요. 다른 낱말로 찾아보세요.</p>' : '')}</div>`;
    const grid = $('#gsGrid', left);
    grid.scrollTop = keep ? sc : 0;
    grid.querySelectorAll('.gs-card').forEach((c) => { if (!c.dataset.sid.startsWith('basic:')) io.observe(c); });
    restoreFocus();
  }
  function drawCard(c) {
    if (c.__drawn) return;
    const it = ST().get(c.dataset.sid);
    if (!it) return;
    c.__drawn = true;
    const th = c.querySelector('.gs-cthumb');
    const paint = () => {
      if (!c.isConnected) return;
      if (c.hasAttribute('data-panel-design')) {
        if (E.repScope?.kind !== 'panel') return;
        const sample = WEMB2.panelSkin.preview(it, E);
        th.replaceChildren(sample);
        const label = sample.dataset.designName;
        if (label) {
          c.querySelector('.gs-cname').textContent = label;
          const origin = c.querySelector('.gs-clib')?.textContent;
          c.title = origin ? label + ' · ' + origin : label;
        }
        return;
      }
      const pt = E.P ? E.P.theme : 'dark';
      const theme = it.defTheme === 'light' ? 'light' : pt;   /* 놓으면 올라올 테마로(기본이 라이트인 템플릿은 라이트) */
      const html = ST().render(it, theme);
      if (!html) { th.innerHTML = '<span class="gs-loading">…</span>'; return; }
      const k = Math.min(it.cat === 'icon' ? 1.2 : 2, (th.clientWidth - 10) / it.w, (th.clientHeight - 10) / it.h);
      th.innerHTML = '<div class="gs-cfit" style="width:' + it.w + 'px;height:' + it.h + 'px;transform:translate(-50%,-50%) scale(' + k + ')">' + html + '</div>';
      WEMB2.clock.stamp(th);   /* 블록 타일 속 시계도 연 시각으로 */
      WEMB2.brand.apply(th);   /* 고객 브랜드도 */
      th.dataset.theme = theme;
      WEMB2.tint.paintImages(th);
    };
    if (ST().isReady(it)) paint();
    else { th.innerHTML = '<span class="gs-loading">불러오는 중…</span>'; ST().ready(it).then(paint); }
  }

  /* 페이지 & 레이어 */
  function renderLayers(why) {
    if (why === 'geom') return;
    const P = E.P;
    const pages = P.pages.map((g, i) => `<li data-pg="${i}" class="${i === E.pi ? 'on' : ''}" draggable="true"><span class="gs-pthumb" data-th="${i}"></span><span class="gs-pn">${esc(g.name)}</span>${g.pins.filter((p) => !p.done).length ? `<em>${g.pins.filter((p) => !p.done).length}</em>` : ''}<button data-pa="dup" title="복제">⧉</button><button data-pa="del" title="삭제">${E.I.trash}</button></li>`).join('');
    left.innerHTML = `<div class="gs-pl">
      <div class="gs-sec"><button class="gs-sech" id="gsPagesT">${E.I.layers.replace('<svg', '<svg class="ic"')}<b>Pages</b><span class="gs-sp"></span><span class="gs-add" id="gsAddPage" title="빈 화면 추가">＋</span><span class="gs-car${pagesOpen ? ' on' : ''}">⌃</span></button>
        <ul class="gs-pages"${pagesOpen ? '' : ' hidden'}>${pages}</ul></div>
      <div class="gs-sec grow"><div class="gs-sech static">${E.I.layers.replace('<svg', '<svg class="ic"')}<b>레이어</b><span class="gs-sp"></span><small>${esc(E.page.name)}</small></div>
        <ul class="gs-tree" id="gsTree"></ul></div></div>`;
    $('#gsPagesT', left).onclick = (e) => {
      if (e.target.closest('#gsAddPage')) return E.addPage();
      pagesOpen = !pagesOpen; renderLayers();
    };
    left.querySelectorAll('.gs-pages [data-pg]').forEach((li) => {
      const i = +li.dataset.pg;
      li.addEventListener('click', (e) => {
        const a = e.target.closest('[data-pa]');
        if (!a) return E.gotoPage(i);
        if (a.dataset.pa === 'dup') E.dupPage(i); else E.delPage(i);
      });
      li.addEventListener('dblclick', () => { const n = prompt('화면 이름', P.pages[i].name); if (n && n.trim()) { P.pages[i].name = n.trim(); E.commit({ noThumb: true }); } });
      li.addEventListener('dragstart', (e) => e.dataTransfer.setData('text/gspage', String(i)));
      li.addEventListener('dragover', (e) => { if ([...e.dataTransfer.types].includes('text/gspage')) e.preventDefault(); });
      li.addEventListener('drop', (e) => { const f = +e.dataTransfer.getData('text/gspage'); if (!isNaN(f) && f !== i) { e.preventDefault(); E.movePage(f, i); } });
    });
    thumbs();
    renderTree();
  }
  function thumbs() {
    left.querySelectorAll('[data-th]').forEach((th) => {
      const g = E.P.pages[+th.dataset.th];
      if (!g) return;
      const box = WEMB2.render.pageBox(g, E.P.theme, 'gs-mini', E.P.size);
      th.innerHTML = ''; th.appendChild(box);
      box.style.transform = 'scale(' + th.clientWidth / E.W + ')';
    });
  }
  /* 레이어 트리 — 항목(위가 앞) → 템플릿 안쪽 노드(data-node-id). 안쪽은 펼칠 때만 읽는다 */
  function kids(el) {
    const out = [];
    for (const c of el.children) {
      if (c.classList.contains('v2-molecule-original')) continue;
      if (c.hasAttribute('data-node-id')) out.push(c); else out.push(...kids(c));
    }
    return out;
  }
  /* 레이어 트리 — Body(화면) → 블록 → 템플릿 안쪽 요소(data-node-id). GrapesJS 처럼 처음부터 두 단계까지 펼쳐 둔다.
     펼침 상태: tog(열쇠 → true/false). 열쇠 = 블록 id 또는 '블록id|노드id'. 기본값 — 블록 · 첫 두 단계는 펼침, 그 아래는 접힘 */
  function isOpen(key, depth) { return tog.has(key) ? tog.get(key) : depth <= 2; }
  function renderTree() {
    const tree = $('#gsTree', left);
    if (!tree) return;
    /* 고른 요소까지 펼친다 */
    if (E.inner && E.nid) {
      tog.set(E.inner, true);
      const host = E.innerHost();
      let el = E.innerEl();
      while (el && host && host.contains(el)) {
        el = el.parentElement && el.parentElement.closest('[data-node-id]');
        if (el && host.contains(el)) tog.set(E.inner + '|' + el.getAttribute('data-node-id'), true);
      }
    }
    const rows = [];
    const bodyOn = !E.sel.length;
    rows.push(`<li class="gs-tr${bodyOn ? ' on' : ''}" data-body style="--d:0"><span class="gs-tw open"></span><span class="gs-ti">${TI.box}</span><span class="gs-tn">Body <small>${esc(E.page.name)}</small></span></li>`);
    /* 그룹(겹침) — 겹침 순서상 맨 위 블록 자리에 가장 바깥 그룹 줄을 놓고, 그 안에 안 그룹 · 블록을 한 단계씩 들여 모은다.
       같은 단계의 자식 순서는 각자 가장 위에 있는 블록 기준(위가 앞) */
    const seenG = new Set();
    const selG = E.selGroup();
    const inSel = new Set(selG ? E.members(selG).map((m) => m.id) : []);
    const zOf = new Map(E.items.map((i, n) => [i.id, n]));
    /* 풀어 깐 템플릿의 바탕 — 잠긴 scr: 화면 + 블록으로 잘라 간 조각을 숨긴 것(edits.hide) */
    const isTplBg = (it) => it.t === 'stock' && it.lock && /^scr:/.test(it.ref || '') && !!(it.edits && it.edits.hide && it.edits.hide.length);
    const itemRow = (it, d0) => {
      const on = E.sel.includes(it.id) && !(E.inner === it.id && E.nid) && !inSel.has(it.id);
      const ex = it.t === 'stock' && isOpen(it.id, d0);
      const ic = it.t === 'text' ? TI.text : it.t === 'image' ? TI.image : it.t === 'rect' ? TI.box : TI.block;
      const tbg = isTplBg(it);
      const lockTip = tbg && it.lock ? '바탕 — 블록을 고르거나 끌 때 잡히지 않게 잠가 뒀어요(누르면 풀림)' : it.lock ? '잠금 풀기' : '잠그기';
      rows.push(`<li class="gs-tr${on ? ' on' : ''}${it.hide ? ' off' : ''}${inSel.has(it.id) ? ' in-on' : ''}" data-it="${it.id}" style="--d:${d0}" draggable="true">
        <span class="gs-tw${it.t === 'stock' ? (ex ? ' open' : '') : ' none'}" data-tog></span><span class="gs-ti">${ic}</span><span class="gs-tn">${tbg ? '바탕 · ' : ''}${esc(E.itemName(it))}${tbg ? ' <small>남은 부분만</small>' : ''}</span>
        <button data-lock title="${lockTip}">${it.lock ? '🔒' : ''}</button><button data-eye title="${it.hide ? '보이기' : '숨기기'}">${it.hide ? '◌' : '◉'}</button></li>`);
      if (ex) nodeRows(it, d0 + 1);
    };
    const groupRow = (g, d) => {
      seenG.add(g);
      const ms = E.members(g);
      const gex = isOpen('g:' + g, 1);
      const allHide = ms.every((m) => m.hide), allLock = ms.every((m) => m.lock);
      const subIn = selG && selG !== g && E.chainOf(g).includes(selG);
      rows.push(`<li class="gs-tr grp${selG === g ? ' on' : ''}${subIn ? ' in-on' : ''}${allHide ? ' off' : ''}" data-grp="${esc(g)}" style="--d:${d}">
        <span class="gs-tw${gex ? ' open' : ''}" data-tog></span><span class="gs-ti">${TI.group}</span><span class="gs-tn">${esc(E.groupName(g))} <small>${ms.length}</small></span>
        <button data-lock title="${allLock ? '잠금 풀기' : '잠그기'}">${allLock ? '🔒' : ''}</button><button data-eye title="${allHide ? '보이기' : '숨기기'}">${allHide ? '◌' : '◉'}</button></li>`);
      if (!gex) return;
      /* 자식 — 이 그룹에 바로 든 블록 + 바로 아래 그룹 */
      const kidsOf = [];
      ms.forEach((m) => {
        const ch = E.chainOf(m.g), k = ch.indexOf(g);
        const key = k > 0 ? ch[k - 1] : null;   /* 바로 아래 그룹, 없으면 블록 자신 */
        const z = zOf.get(m.id);
        const ex = kidsOf.find((x) => (key ? x.g === key : x.it === m));
        if (ex) ex.z = Math.max(ex.z, z); else kidsOf.push(key ? { g: key, z } : { it: m, z });
      });
      kidsOf.sort((a, b) => b.z - a.z).forEach((c) => (c.g ? groupRow(c.g, d + 1) : itemRow(c.it, d + 1)));
    };
    E.items.slice().reverse().forEach((it) => {
      if (!it.g) return itemRow(it, 1);
      const top = E.topOf(it);
      if (!seenG.has(top)) groupRow(top, 1);
    });
    function nodeRows(it, dStart) {
      const host = E.els.board.querySelector('.v2-item[data-id="' + it.id + '"] .v2-inner');
      if (!host || !host.firstElementChild) { rows.push('<li class="gs-tr" style="--d:' + dStart + '"><span class="gs-tn"><small>불러오는 중…</small></span></li>'); return; }
      const hidden = new Set((E.geoOf(it).edits || {}).hide || []);
      /* 템플릿 바탕은 블록으로 잘라 간(숨긴) 조각을 트리에서 뺀다 — 위에 블록으로 따로 있으니 두 벌처럼 보이지 않게 */
      const dropHidden = isTplBg(it);
      /* 안의 조각이 모두 잘라 가 비어 버린 껍데기(제 글자도 없음)도 뺀다 */
      const gone = (n) => {
        const ks = kids(n);
        if (!ks.length || [...n.childNodes].some((t) => t.nodeType === 3 && t.textContent.trim())) return false;
        return ks.every((c) => hidden.has(c.getAttribute('data-node-id')) || gone(c));
      };
      const changed = new Set(Object.keys((it.edits && it.edits.style) || {}).concat(Object.keys((it.edits && it.edits.move) || {}), Object.keys((it.edits && it.edits.text) || {}), Object.keys(it.molecules || {}), Object.keys(it.panelStyles || {})));
      const walk = (el, d) => {
        kids(el).forEach((n) => {
          if (rows.length > 2500) return;
          const nid = n.getAttribute('data-node-id');
          if (dropHidden && (hidden.has(nid) || gone(n))) return;
          const sub = kids(n).filter((c) => !(dropHidden && (hidden.has(c.getAttribute('data-node-id')) || gone(c))));
          const key = it.id + '|' + nid;
          const nex = sub.length && isOpen(key, d);
          const isOn = E.inner === it.id && E.nid === nid;
          const ty = nodeType(n);
          rows.push(`<li class="gs-tr${isOn ? ' on' : ''}${hidden.has(nid) ? ' off' : ''}" data-it="${it.id}" data-nid="${esc(nid)}" style="--d:${d}">
            <span class="gs-tw${sub.length ? (nex ? ' open' : '') : ' none'}" data-tog></span><span class="gs-ti">${TI[ty] || TI.box}</span><span class="gs-tn">${esc(E.nodeName(n))}${ty === 'text' ? ' <small>' + esc(n.textContent.trim().slice(0, 18)) + '</small>' : ''}</span>${changed.has(nid) ? '<i class="gs-dot"></i>' : ''}
            <button data-eye title="${hidden.has(nid) ? '보이기' : '숨기기'}">${hidden.has(nid) ? '◌' : '◉'}</button></li>`);
          if (nex) walk(n, d + 1);
        });
      };
      walk(host.firstElementChild, dStart);
    }
    tree.innerHTML = rows.join('') + (E.items.length ? '' : '<li class="gs-empty">이 화면엔 아직 아무것도 없어요. 블록(＋)에서 끌어 놓으세요.</li>');
    const onRow = tree.querySelector('.gs-tr.on:not([data-body])');
    if (onRow) onRow.scrollIntoView({ block: 'nearest' });
    tree.onclick = (e) => {
      const li = e.target.closest('.gs-tr'); if (!li) return;
      if (li.hasAttribute('data-body')) { E.select([]); return; }
      if (li.dataset.grp) {
        const g = li.dataset.grp, ms = E.members(g), key = 'g:' + g;
        if (e.target.closest('[data-tog]')) { tog.set(key, !isOpen(key, 1)); return renderTree(); }
        if (e.target.closest('[data-eye]')) { const v = !ms.every((m) => m.hide); ms.forEach((m) => { m.hide = v; }); E.draw(); E.commit(); return; }
        if (e.target.closest('[data-lock]')) { const v = !ms.every((m) => m.lock); ms.forEach((m) => { m.lock = v; }); E.draw(); E.commit(); return; }
        const ids = ms.map((m) => m.id);
        if (e.shiftKey) { E.sel = [...new Set(E.sel.concat(ids))]; E.drawSel(); E.notify('select'); } else E.select(ids);
        return;
      }
      const it = E.byId(li.dataset.it); if (!it) return;
      const nid = li.dataset.nid;
      const key = nid ? it.id + '|' + nid : it.id;
      if (e.target.closest('[data-tog]')) { const d = +getComputedStyle(li).getPropertyValue('--d'); tog.set(key, !isOpen(key, d)); return renderTree(); }
      if (e.target.closest('[data-eye]')) { if (nid) E.hideNode(it, nid, !(E.bucketRead(it).hide || []).includes(nid)); else { it.hide = !it.hide; E.draw(); E.commit(); } return; }
      if (e.target.closest('[data-lock]')) { it.lock = !it.lock; E.draw(); E.commit(); return; }
      if (nid) { const n = E.els.board.querySelector('.v2-item[data-id="' + it.id + '"] ' + WEMB2.render.sel(nid)); E.selectNodeOrItem(it, n); }
      else if (e.shiftKey) { E.sel = [...new Set(E.sel.concat(it.id))]; E.drawSel(); E.notify('select'); }
      else E.selectNodeOrItem(it, null);
    };
    /* 레이어 위에 올리면 캔버스에 그 요소를 비춘다 */
    tree.onmouseover = (e) => {
      const li = e.target.closest('.gs-tr[data-it]');
      const hv = E.els.hover;
      if (!li) { hv.hidden = true; return; }
      const sel = '.v2-item[data-id="' + li.dataset.it + '"]' + (li.dataset.nid ? ' ' + WEMB2.render.sel(li.dataset.nid) : '');
      const el = E.els.board.querySelector(sel);
      if (!el) return;
      const sr = E.els.stage.getBoundingClientRect(), r = el.getBoundingClientRect(), k = sr.width / E.W;
      Object.assign(hv.style, { left: (r.left - sr.left) / k + 'px', top: (r.top - sr.top) / k + 'px', width: r.width / k + 'px', height: r.height / k + 'px' });
      hv.firstElementChild.textContent = li.querySelector('.gs-tn').firstChild.textContent;
      hv.hidden = false;
    };
    tree.onmouseleave = () => { E.els.hover.hidden = true; };
    /* 그룹 줄 두 번 누르기 = 이름 바꾸기 */
    tree.ondblclick = (e) => {
      const li = e.target.closest('.gs-tr[data-grp]');
      if (!li || e.target.closest('button')) return;
      const g = li.dataset.grp, n = prompt('그룹 이름', E.groupName(g));
      if (n && n.trim()) { E.page.groups = Object.assign({}, E.page.groups, { [g]: { name: n.trim() } }); E.draw(); E.commit({ noThumb: true }); }
    };
    tree.ondragstart = (e) => { const li = e.target.closest('.gs-tr[data-it]:not([data-nid])'); if (li) e.dataTransfer.setData('text/gslayer', li.dataset.it); };
    tree.ondragover = (e) => { if ([...e.dataTransfer.types].includes('text/gslayer')) e.preventDefault(); };
    tree.ondrop = (e) => {
      const li = e.target.closest('.gs-tr[data-it]:not([data-nid])');
      const from = e.dataTransfer.getData('text/gslayer');
      if (!li || !from || from === li.dataset.it) return;
      e.preventDefault();
      const a = E.items.slice(), src = a.findIndex((x) => x.id === from);
      const [m] = a.splice(src, 1);
      a.splice(a.findIndex((x) => x.id === li.dataset.it) + 1, 0, m);
      E.page.items = a; E.draw(); E.commit();
    };
  }

  /* 글로벌 스타일 — 두 번째 그림의 Colors · Body · Heading 자리. 색은 V1 엔진으로 모든 템플릿에 입힌다 */
  const FONTS = [['', '템플릿 원본'], ["'Pretendard Variable', Pretendard, sans-serif", 'Pretendard'], ["'Malgun Gothic', sans-serif", '맑은 고딕'], ["'Gothic A1', 'Malgun Gothic', sans-serif", 'Gothic A1'], ["'Noto Sans KR', 'Malgun Gothic', sans-serif", 'Noto Sans KR'], ["Arial, sans-serif", 'Arial'], ["'Segoe UI', sans-serif", 'Segoe UI']];
  /* 프리셋 = Primary + Secondary 짝. Secondary 는 경보 · 정상 색(빨강 · 주황 · 노랑 · 초록)과 헷갈리지 않는 색상에서 고른다 */
  const PRESETS = [['WEMB 블루', '#2861ff', '#8b5cf6'], ['딥 퍼플', '#7c5cff', '#d946ef'], ['그린', '#16a34a', '#0ea5e9'], ['틸', '#0d9488', '#6366f1'], ['오렌지', '#f97316', '#8b5cf6'], ['레드', '#e11d48', '#7c3aed'], ['스카이', '#0ea5e9', '#6366f1'], ['그레이', '#64748b', '#0ea5e9']];
  let brandFile = null;
  function renderGlobals() {
    const g = WEMB2.tint.norm(E.P.globals);
    const base = WEMB2.tint.baseColors(E.P);
    const color = (key, label) => {
      const v = g[key] || base[key];
      const set = !!g[key];
      return `<div class="gs-gr"><span class="gs-gl${set ? ' set' : ''}">${label}${set ? ` <button class="gs-x" data-reset="${key}" title="원본 색으로">✕</button>` : ''}</span>
        <label class="gs-color"><input type="color" data-gc="${key}" value="${v}"><input type="text" data-gt="${key}" value="${v}" maxlength="7" spellcheck="false"></label></div>`;
    };
    const sec = (name, body) => `<div class="gs-gsec"><button class="gs-gh" data-gsec="${name}">${SEC_KO[name] || name}<span class="gs-car${gOpen[name] ? ' on' : ''}">⌃</span></button><div class="gs-gb"${gOpen[name] ? '' : ' hidden'}>${body}</div></div>`;
    left.innerHTML = `<div class="gs-glob">
      <p class="gs-note">여기서 바꾼 색은 이 프로젝트의 <b>모든 화면 · 블록</b>에 입혀져요. 경보 · 정상 색은 비워 두면 원본 그대로 지켜요.</p>
      ${sec('Blocks', mixHtml())}
      ${sec('Colors', color('primary', '주 색 <small>Primary</small>') + color('secondary', '보조 색 <small>Secondary</small>') + color('success', '정상 색 <small>Success</small>') + color('warning', '주의 색 <small>Warning</small>') + color('error', '위험 색 <small>Error</small>'))}
      ${sec('Presets', `<div class="gs-presets">${PRESETS.map(([n, c, s]) => `<button data-preset="${c}" data-sub="${s}" title="${n} — Primary ${c} · Secondary ${s}"><i style="background:linear-gradient(135deg, ${c} 50%, ${s} 50%)"></i>${n}</button>`).join('')}</div>
        <label class="gs-btn wide" title="로고 그림에서 주조색을 뽑아요">로고에서 색 뽑기<input type="file" accept="image/*" id="gsLogoPick" hidden></label>`)}
      ${sec('Brand', `<p class="gs-note">고객 로고 · 회사 이름 · 시스템 이름을 넣으면 <b>모든 템플릿 헤더</b>의 로고 그림과 'WEMB Studio' 글자가 바뀌어요. 헤더의 작은 정사각 칩 자리에는 <b>심볼</b>이 들어가요(없으면 로고).</p>
        <div class="gs-brandlogo">${(g.brand && g.brand.logo) ? `<img src="${esc(g.brand.logo)}" alt="">` : '<span>로고 없음</span>'}</div>
        <div class="gs-brandbtns"><label class="gs-btn">로고 올리기 (가로형)<input type="file" accept="image/*" id="gsBrandLogo" hidden></label><label class="gs-btn" title="헤더의 정사각 칩 · 마크 자리에 들어가요">심볼 올리기 (정사각)<input type="file" accept="image/*" id="gsBrandSym" hidden></label>${(g.brand && g.brand.symbol) ? `<span class="gs-brandsym"><img src="${esc(g.brand.symbol)}" alt=""><button class="gs-x" id="gsBrandSymX" title="심볼 빼기">✕</button></span>` : ''}${(g.brand && g.brand.logo) ? '<button class="gs-btn" id="gsBrandColor" title="이 로고에서 Primary · Secondary 를 뽑아요">로고 색으로</button><button class="gs-btn" id="gsBrandLogoX">로고 빼기</button>' : ''}</div>
        <label class="gs-f wide"><span class="gs-fl">회사 이름</span><input type="text" id="gsBrandName" value="${esc((g.brand && g.brand.name) || '')}" placeholder="예: 가온 에너지 — 'WEMB Studio' 자리에"></label>
        <label class="gs-f wide"><span class="gs-fl">시스템 이름</span><input type="text" id="gsBrandSys" value="${esc((g.brand && g.brand.system) || '')}" placeholder="예: 통합 관제 시스템 — 헤더 제목 자리에"></label>`)}
      ${sec('Theme', `<div class="gs-gr"><span class="gs-gl">다크 · 라이트</span><div class="gs-seg mini" id="gsGMode"><button data-m="dark" class="${E.P.theme === 'dark' ? 'on' : ''}">다크</button><button data-m="light" class="${E.P.theme === 'light' ? 'on' : ''}">라이트</button></div></div>
        <div class="gs-gr"><span class="gs-gl${g.canvasBg ? ' set' : ''}">캔버스 바탕${g.canvasBg ? ' <button class="gs-x" data-reset="canvasBg">✕</button>' : ''}</span><label class="gs-color"><input type="color" data-gc="canvasBg" value="${g.canvasBg || (E.P.theme === 'light' ? '#f3f5f9' : '#0b0d14')}"><input type="text" data-gt="canvasBg" value="${g.canvasBg || (E.P.theme === 'light' ? '#f3f5f9' : '#0b0d14')}" maxlength="7"></label></div>
        <div class="gs-gr"><span class="gs-gl${+g.neutral !== 100 ? ' set' : ''}">면 색 섞기</span><label class="gs-range"><input type="range" min="0" max="200" step="10" data-gr="neutral" value="${g.neutral}"><b>${g.neutral}%</b></label></div>
        <div class="gs-gr"><span class="gs-gl${+g.vivid !== 100 ? ' set' : ''}">선명도</span><label class="gs-range"><input type="range" min="70" max="130" step="5" data-gr="vivid" value="${g.vivid}"><b>${g.vivid}%</b></label></div>`)}
      ${sec('Typography', `<div class="gs-gr"><span class="gs-gl${g.font ? ' set' : ''}">글꼴</span><select class="gs-select sm" id="gsGFont">${FONTS.map(([v, n]) => `<option value="${esc(v)}"${g.font === v ? ' selected' : ''}>${n}</option>`).join('')}</select></div>`)}
      <button class="gs-btn wide" id="gsGReset">글로벌 스타일 모두 원래대로</button></div>`;
    left.querySelectorAll('[data-gsec]').forEach((b) => b.onclick = () => { gOpen[b.dataset.gsec] = !gOpen[b.dataset.gsec]; renderGlobals(); });
    const un = $('#gsUnify', left); if (un) un.onclick = () => { WEMB2.brief.unify(E, $('#gsUniLib', left).value); renderGlobals(); };
    left.querySelectorAll('[data-gc]').forEach((inp) => {
      inp.addEventListener('input', () => { left.querySelector('[data-gt="' + inp.dataset.gc + '"]').value = inp.value; setG(inp.dataset.gc, inp.value, true); });
      inp.addEventListener('change', () => setG(inp.dataset.gc, inp.value, false));
    });
    left.querySelectorAll('[data-gt]').forEach((inp) => inp.addEventListener('change', () => {
      let v = inp.value.trim(); if (v[0] !== '#') v = '#' + v;
      if (!/^#[0-9a-f]{6}$/i.test(v)) { WEMB2.toast('#RRGGBB 형식으로 적어 주세요', 'warn'); return; }
      setG(inp.dataset.gt, v.toLowerCase(), false);
    }));
    left.querySelectorAll('[data-reset]').forEach((b) => b.onclick = () => setG(b.dataset.reset, null, false));
    left.querySelectorAll('[data-gr]').forEach((inp) => {
      inp.addEventListener('input', () => { inp.nextElementSibling.textContent = inp.value + '%'; setG(inp.dataset.gr, +inp.value, true); });
      inp.addEventListener('change', () => setG(inp.dataset.gr, +inp.value, false));
    });
    left.querySelectorAll('[data-preset]').forEach((b) => b.onclick = () => { clearTimeout(liveT); E.setGlobals({ primary: b.dataset.preset, secondary: b.dataset.sub }, false); renderGlobals(); });
    $('#gsGMode', left).onclick = (e) => { const b = e.target.closest('[data-m]'); if (b) E.setTheme(b.dataset.m); };
    $('#gsGFont', left).onchange = (e) => setG('font', e.target.value, false);
    $('#gsGReset', left).onclick = () => { E.P.globals = {}; E.applyGlobals(); E.draw(); E.commit(); renderGlobals(); };
    $('#gsLogoPick', left).onchange = (e) => { const f = e.target.files[0]; if (f) logoColors(f); };
    /* Brand — 로고 · 이름 */
    const setBrand = (patch) => { const cur = Object.assign({}, (E.P.globals || {}).brand, patch); Object.keys(cur).forEach((k) => { if (!cur[k]) delete cur[k]; }); E.setGlobals({ brand: Object.keys(cur).length ? cur : null }); E.draw(); renderGlobals(); };
    $('#gsBrandLogo', left).onchange = (e) => { const f = e.target.files[0]; if (!f) return; brandFile = f; E.readImage(f).then((r) => { setBrand({ logo: r.src }); WEMB2.toast('로고를 모든 템플릿 헤더에 넣었어요'); }); };
    const bx = $('#gsBrandLogoX', left); if (bx) bx.onclick = () => setBrand({ logo: '' });
    $('#gsBrandSym', left).onchange = (e) => { const f = e.target.files[0]; if (!f) return; E.readImage(f).then((r) => { setBrand({ symbol: r.src }); WEMB2.toast('심볼을 헤더의 칩 · 마크 자리에 넣었어요'); }); };
    const sx = $('#gsBrandSymX', left); if (sx) sx.onclick = () => setBrand({ symbol: '' });
    const bc = $('#gsBrandColor', left); if (bc) bc.onclick = () => { if (brandFile) logoColors(brandFile); else fetch(E.P.globals.brand.logo).then((r) => r.blob()).then((b) => logoColors(new File([b], 'logo', { type: b.type }))); };
    $('#gsBrandName', left).onchange = (e) => setBrand({ name: e.target.value.trim() });
    $('#gsBrandSys', left).onchange = (e) => setBrand({ system: e.target.value.trim() });
  }
  /* 이 화면에 섞인 디자인 — 템플릿 묶음마다 블록 수. 둘 이상이면 한 디자인으로 맞추기(brief.unify) */
  function mixHtml() {
    const mx = WEMB2.brief.mix(E);
    if (!mx.length) return '<p class="gs-note">이 화면에는 템플릿 블록이 없어요 — 기본 부품은 모두 같은 디자인이에요.</p>';
    if (mx.length === 1) return `<p class="gs-note">이 화면은 한 디자인이에요 — <b>${esc(mx[0].name)}</b> 블록 ${mx[0].n}개.</p>`;
    return `<p class="gs-note">이 화면에 디자인 <b>${mx.length}종</b>이 섞여 있어요 — ${mx.map((m) => esc(m.name) + ' ' + m.n).join(' · ')}. 섞이면 제목줄 · 모서리 · 글자 크기가 달라 짜깁기처럼 보여요.</p>
      <div class="gs-gr"><span class="gs-gl">맞출 디자인</span><select class="gs-select sm" id="gsUniLib">${mx.map((m) => `<option value="${m.lib}">${esc(m.name)} (${m.n})</option>`).join('')}</select></div>
      <button class="gs-btn wide primary" id="gsUnify" title="다른 디자인 블록을 같은 용도 · 같은 자리의 이 디자인 블록으로 바꿔요(Ctrl+Z 로 되돌리기)">이 디자인으로 맞추기</button>`;
  }
  let liveT = 0;
  function setG(key, val, live) {
    const patch = { [key]: val };
    if (key === 'canvasBg') { E.P.globals = Object.assign({}, E.P.globals, patch); E.draw(); if (!live) { E.commit(); renderGlobals(); } return; }
    if (live) { clearTimeout(liveT); liveT = setTimeout(() => E.setGlobals(patch, true), 90); return; }
    clearTimeout(liveT);
    E.setGlobals(patch, false);
    renderGlobals();
  }
  /* 로고 그림에서 주조색 · 강조 2 — 채도 높은 색을 색상각 구간별로 모아 가장 두꺼운 두 구간 */
  function logoColors(file) {
    E.readImage(file).then((r) => {
      const img = new Image();
      img.onload = () => {
        const cv = document.createElement('canvas'), k = Math.min(1, 160 / Math.max(img.width, img.height));
        cv.width = Math.max(1, Math.round(img.width * k)); cv.height = Math.max(1, Math.round(img.height * k));
        const cx = cv.getContext('2d'); cx.drawImage(img, 0, 0, cv.width, cv.height);
        const d = cx.getImageData(0, 0, cv.width, cv.height).data;
        const bins = {};
        for (let i = 0; i < d.length; i += 4) {
          if (d[i + 3] < 128) continue;
          const c = rgbToHsl({ r: d[i], g: d[i + 1], b: d[i + 2] });
          if (c.s < 35 || c.l < 15 || c.l > 88) continue;
          const b = Math.floor(c.h / 20);
          (bins[b] = bins[b] || { n: 0, r: 0, g: 0, b: 0 }).n++;
          bins[b].r += d[i]; bins[b].g += d[i + 1]; bins[b].b += d[i + 2];
        }
        const top = Object.values(bins).sort((a, b) => b.n - a.n);
        const hx = (o) => '#' + [o.r, o.g, o.b].map((v) => Math.round(v / o.n).toString(16).padStart(2, '0')).join('');
        if (!top.length) return WEMB2.toast('로고에서 뚜렷한 색을 찾지 못했어요', 'warn');
        const patch = { primary: hx(top[0]) };
        if (top[1] && top[1].n > top[0].n * 0.15) patch.secondary = hx(top[1]);
        E.setGlobals(patch, false);
        renderGlobals();
        WEMB2.toast('로고 색을 입혔어요 — Primary ' + patch.primary + (patch.secondary ? ' · Secondary ' + patch.secondary : ''));
      };
      img.src = r.src;
    });
  }

  /* 에셋 — 올린 그림 + 템플릿 아이콘 */
  /* AI 어시스턴트 — 고객 말을 그대로 적으면 가진 블록을 한 디자인으로 조합해 화면을 짠다(app/js/ai.js say).
     대화는 프로젝트에(P.ai.msgs — 되돌리기와 따로 남는다), 알아들은 요구는 화면에(page.brief — 되돌리면 같이 돌아간다) */
  let aiBusy = false;
  let aiFo = 0, aiHint = 0, aiSi = -1, aiSug = [];   /* 이어 말하기 예시 차례 · 입력 칸 예시 타이머 · 뜬 항목 가운데 고른 줄 · 뜬 항목들 */
  /* 예시는 대화에 넣지 않는다(12-04 사용자 지시) — 처음에는 빈 판의 Tip 버튼을 눌러야 팝업으로, 치면 입력 칸 위에 그 분야의 항목들, 짠 뒤에는 입력 칸 위에 이어서 할 말 셋 */
  const aiOpen = () => !!(E && E.P && E.page && root && leftPanel === 'ai' && !$('#gsLeft', root).hidden);
  const aiEmpty = () => aiOpen() && !E.page.items.length && !E.page.layout && !E.pinMode;
  function fillQ(t) {
    const q = $('#gsAiQ', left);
    if (!q || aiBusy) return;
    q.value = t;
    q.dispatchEvent(new CustomEvent('input', { detail: 'fill' }));
    q.focus(); q.setSelectionRange(t.length, t.length);
  }
  /* 빈 판에는 Tip 버튼 하나만 — 누르면 예시가 팝업으로 뜬다(업종마다 한 문장, '다른 예시' 로 넘긴다). 예시를 누르면 입력 칸에 들어가고 팝업은 닫힌다.
     ✕ · 바깥 누르기 · Esc 로 닫는다 */
  let tipOn = false, tipPg = 0;
  function drawAiBoard() {
    const box = root && $('#gsAiBoard', root);
    if (!box) return;
    if (aiOpen()) drawFol();
    const on = aiEmpty() && !aiBusy;
    box.hidden = !on;
    if (!on) { tipOn = false; box.dataset.k = ''; return; }
    const key = tipOn ? 'tip' + tipPg : 'btn';
    if (box.dataset.k !== key) {
      box.dataset.k = key;
      box.classList.toggle('open', tipOn);
      box.innerHTML = !tipOn ? '<button class="gs-tipbtn" data-tip-on aria-haspopup="dialog">' + E.I.bulb + 'Tip</button>'
        : '<div class="gs-tippop" role="dialog" aria-label="이렇게 말해 보세요"><header><i>' + E.I.bulb + '</i><h3>이렇게 말해 보세요</h3><button class="gs-tipx" data-tip-off aria-label="닫기">' + E.I.close + '</button></header><div class="gs-tiplist">'
          + WEMB2.aiEx.page(tipPg).map((x) => '<button class="gs-tipq" data-aiq="' + esc(x.t) + '"><em>' + esc(x.g) + '</em><span>' + esc(x.t) + '</span></button>').join('')
          + '</div><footer><button class="gs-btn sm" data-tip-next>다른 예시</button></footer></div>';
    }
  }
  function tip(v) { if (tipOn === v) return; tipOn = v; drawAiBoard(); if (v) { const b = root.querySelector('#gsAiBoard .gs-tipq'); if (b) b.focus({ preventScroll: true }); } else { const q = $('#gsAiQ', left); if (q) q.focus(); } }
  function tipClick(e) {
    const q = e.target.closest('[data-aiq]');
    if (q) { const t = q.dataset.aiq; tip(false); return fillQ(t); }
    if (e.target.closest('[data-tip-next]')) { tipPg = (tipPg + 1) % WEMB2.aiEx.PAGES; drawAiBoard(); const b = root.querySelector('#gsAiBoard [data-tip-next]'); if (b) b.focus(); return; }
    if (e.target.closest('[data-tip-on]')) return tip(true);
    if (tipOn && (e.target.closest('[data-tip-off]') || !e.target.closest('.gs-tippop'))) tip(false);
  }
  /* 이어서 할 말 셋 — 입력 칸 바로 위. 화면이 바뀌면(되돌리기 · 페이지) 같이 바뀐다 */
  function drawFol() {
    const b = $('#gsAiFol', left);
    if (!b) return;
    const brief = E.page && E.page.brief, all = brief && E.page.items.length && !aiBusy ? WEMB2.aiEx.follow(brief, 12, aiFo) : [];
    const l = all.slice(0, 3), rest = all.slice(3), sig = all.join('|') + left.clientWidth;
    b.hidden = !l.length;
    if (b.dataset.sig === sig) return;
    b.dataset.sig = sig;
    const put = () => { b.innerHTML = l.map((t) => '<button class="gs-aiq" data-aiq="' + esc(t) + '">' + esc(t) + '</button>').join(''); };
    put();
    while (b.offsetHeight > 70 && rest.length) { const k = l.indexOf([...l].sort((p, q) => q.length - p.length)[0]), t = rest.shift(); if (t.length < l[k].length) { l[k] = t; put(); } }
  }
  function renderAI(why) {
    const log = (E.P.ai || {}).msgs || [];
    /* 답 — 한 줄씩. ✓ · ✗ 줄은 앞 기호에 색 */
    const fmt = (t) => String(t).split('\n').map((l) => (/^[✓✗] /.test(l) ? `<span class="gs-ail ${l[0] === '✓' ? 'ok' : 'no'}"><i>${l[0]}</i><span>${esc(l.slice(2))}</span></span>` : `<span class="gs-ail">${esc(l) || '&nbsp;'}</span>`)).join('');
    const X = WEMB2.aiEx, brief = E.page && E.page.brief;
    left.innerHTML = `<div class="gs-ai">
      <div class="gs-ailog" id="gsAiLog">${log.length ? '' : `<div class="gs-aiwel"><i>${E.I.spark}</i><b>고객이 하는 말을 그대로 적어 주세요</b></div>`}
      ${log.map((m) => `<div class="gs-aim ${m.r === 'u' ? 'u' : 'a'}${m.err ? ' err' : ''}">${m.r === 'u' ? '' : '<i class="gs-aiav">AI</i>'}<p>${fmt(m.t)}</p></div>`).join('')}
      ${aiBusy ? '<div class="gs-aim a busy"><i class="gs-aiav">AI</i><p><span class="gs-aidots"><i></i><i></i><i></i></span>화면을 만드는 중…</p></div>' : ''}</div>
      <div class="gs-aiin"><div class="gs-aifol" id="gsAiFol" hidden></div>
        <div class="gs-aiqb"><div class="gs-aisug" id="gsAiSug" role="listbox" aria-label="넣을 수 있는 항목" hidden></div><textarea id="gsAiQ" rows="3" placeholder="고객이 한 말을 그대로 적어 주세요" aria-controls="gsAiSug" aria-autocomplete="list"${aiBusy ? ' disabled' : ''}></textarea></div>
        <div class="gs-airow"><small id="gsAiKey"></small><span class="gs-sp"></span><button class="gs-btn primary sm" id="gsAiGo"${aiBusy ? ' disabled' : ''}>보내기</button></div></div>
    </div>`;
    const lg = $('#gsAiLog', left);
    drawFol();
    lg.scrollTop = log.length ? lg.scrollHeight : 0;
    const q = $('#gsAiQ', left);
    const grow = () => { q.style.height = 'auto'; q.style.height = Math.min(180, Math.max(68, q.scrollHeight + 2)) + 'px'; };
    /* 예시를 누르면 입력 칸에 들어가기만 한다(보내는 것은 사람이) */
    $('#gsAiFol', left).onclick = (e) => { const b = e.target.closest('[data-aiq]'); if (b) fillQ(b.dataset.aiq); };
    /* 치면 바로 위에 그 분야의 항목들(태양광 → 태양광 발전량 · 태양광 설비 …, aiWords). ↓↑ 로 고르고 Enter · Tab 으로 넣으면 쉼표가 붙고 남은 항목이 이어 뜬다. 고르지 않으면 Enter 는 친 글 그대로 보내기 */
    const sug = $('#gsAiSug', left);
    const shut = () => { sug.hidden = true; aiSi = -1; };
    const pickAt = (i) => { aiSi = i; [...sug.children].forEach((b, j) => { b.classList.toggle('on', j === i); b.setAttribute('aria-selected', j === i ? 'true' : 'false'); }); };
    const find = () => {
      const v = q.value, b = E.page.items.length ? E.page.brief : null, ns = (b && b.needs) || [];
      const end = q.selectionStart === v.length && q.selectionEnd === v.length;   /* 글 끝에서 칠 때만 */
      let l = aiBusy || !end ? [] : WEMB2.aiWords.suggest(v, ns.map((x) => x.label), 6, !!b);
      /* 화면에 이미 있는 항목의 이름을 치면 그 항목으로 할 수 있는 말(빼기 · 크게 · 옮기기)이 먼저 */
      const me = !aiBusy && end && ns.find((x) => x.label.replace(/\s/g, '') === v.replace(/\s/g, ''));
      if (me) l = X.words(b).map((x) => x.t).filter((t) => t.startsWith(me.label) && /(줘|요)$/.test(t)).slice(0, 3).map((t) => ({ from: 0, to: v.length, t, end: 1 })).concat(l).slice(0, 6);
      aiSi = -1;
      aiSug = l;
      sug.hidden = !l.length;
      const ws = v.slice(l.length ? l[0].from : 0).trim().split(/\s+/).filter(Boolean).sort((p, r) => r.length - p.length);
      const bold = (t) => { const w = ws.find((x) => t.includes(x)); const k = w ? t.indexOf(w) : -1; return k < 0 ? esc(t) : esc(t.slice(0, k)) + '<b>' + esc(w) + '</b>' + esc(t.slice(k + w.length)); };
      sug.innerHTML = l.map((o, i) => '<button class="gs-aiq" role="option" aria-selected="false" tabindex="-1" data-si="' + i + '">' + bold(o.t) + '</button>').join('');
    };
    /* 고른 항목 넣기 — 친 낱말을 항목으로 바꾸고 쉼표를 붙여 다음 항목이 바로 뜨게 */
    const take = (i) => {
      const o = aiSug[i];
      if (!o) return;
      const t = q.value.slice(0, o.from) + o.t + (o.end ? '' : ', ');
      q.value = t;
      q.focus(); q.setSelectionRange(t.length, t.length);
      q.dispatchEvent(new CustomEvent('input', { detail: o.end ? 'fill' : '' }));
    };
    sug.onpointerdown = (e) => e.preventDefault();   /* 누르는 동안 입력 칸의 커서를 지킨다 */
    sug.onclick = (e) => { const b = e.target.closest('[data-si]'); if (b) take(+b.dataset.si); };
    const keys = () => { $('#gsAiKey', left).textContent = q.value ? 'Enter 보내기 · Shift+Enter 줄 바꿈' : '→ 누르면 예시가 입력돼요'; };
    q.oninput = (e) => { grow(); if (e.detail === 'fill') shut(); else find(); keys(); };
    keys();
    q.onblur = shut;
    /* 입력 칸 안 예시 — 비어 있는 동안 5초마다 바뀐다 */
    const hints = brief && log.length ? X.followAll(brief) : X.ALL.map((x) => x.t);
    let hi = log.length;
    const hint = () => { q.dataset.hint = hints[hi++ % hints.length]; q.placeholder = '예: ' + q.dataset.hint; };
    if (hints.length) hint();
    clearInterval(aiHint);
    aiHint = setInterval(() => { if (!q.isConnected) { clearInterval(aiHint); return; } if (!q.value && hints.length) hint(); }, 5000);
    const go = () => { const v = q.value.replace(/[\s,·]+$/, ''); if (v.trim()) aiSend(v); };   /* 항목을 넣고 남은 끝 쉼표는 뗀다 */
    $('#gsAiGo', left).onclick = go;
    q.onkeydown = (e) => {
      if (e.isComposing) return;
      /* 비어 있을 때 → 를 누르면 흐린 예시가 그대로 들어온다 */
      if (e.key === 'ArrowRight' && !q.value && q.dataset.hint && !e.shiftKey && !e.ctrlKey && !e.altKey && !e.metaKey) { e.preventDefault(); return fillQ(q.dataset.hint); }
      const n = sug.hidden ? 0 : sug.children.length;
      if (n && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) { e.preventDefault(); return pickAt(e.key === 'ArrowDown' ? (aiSi + 1) % n : (aiSi <= 0 ? n : aiSi) - 1); }
      if (n && e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); return shut(); }
      if (n && ((e.key === 'Enter' && !e.shiftKey && aiSi >= 0) || (e.key === 'Tab' && !e.shiftKey))) { e.preventDefault(); return take(Math.max(0, aiSi)); }
      if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); go(); }
    };
    if (E.emptyTips) E.emptyTips();
    if (why === 'open' && !aiBusy) q.focus();
  }
  async function aiSend(text) {
    text = String(text || '').trim();
    if (!text || aiBusy || !E.P) return;
    const P = E.P;
    P.ai = P.ai || { msgs: [] };
    const msgs = P.ai.msgs;
    msgs.push({ r: 'u', t: text, at: Date.now() });
    aiBusy = true;
    if (leftPanel === 'ai') renderAI();
    let out;
    try { out = await WEMB2.ai.say(E, text); } catch (err) { console.error('[v2] AI', err); out = { ok: false, err: 1, say: '화면을 짜다가 문제가 생겼어요. 한 번 더 말해 주세요.' }; }
    msgs.push({ r: 'a', t: out.say, at: Date.now(), err: out.err ? 1 : undefined });
    if (msgs.length > 80) msgs.splice(0, msgs.length - 80);
    aiBusy = false;
    aiFo++;
    if (E.P === P) E.flushSave(); else WEMB2.store.save(P);
    if (E.P === P && leftPanel === 'ai' && !$('#gsLeft', root).hidden) { renderAI(); const q = $('#gsAiQ', left); if (q) q.focus(); }
    return out;
  }

  /* 시나리오 — 미리보기(F5)의 실시간 데이터를 손으로 연출한다(app/js/live.js setScenario · fireEvent). 프로젝트에 저장(P.scenario) */
  /* 등급 — 정상(초록) · 경고(파랑) · 주의(노랑) · 경계(주황) · 위험(빨강) */
  const SC_MODES = [
    ['normal', '정상', '#22c55e', 'Normal — 평소처럼 지표가 잔잔하게 흘러요'],
    ['warning', '경고', '#3b82f6', 'Warning — 관찰이 필요한 지표가 생겨요'],
    ['minor', '주의', '#facc15', 'Minor — 일부 설비가 주의 단계로'],
    ['major', '경계', '#f97316', 'Major — 이상 발생 · 조치 막대 · 위치로 이동'],
    ['critical', '위험', '#ef4444', 'Critical — 화면 전체 위험 신호 · 경보 창'],
  ];
  const EVERY = [[0, '끔'], [3, '3초마다'], [5, '5초마다'], [8, '8초마다'], [15, '15초마다'], [30, '30초마다']];
  function renderScenario() {
    const sc = WEMB2.live.normScenario(E.P.scenario);
    const pct = (v) => Math.round(v * 100) + '%';
    left.innerHTML = `<div class="gs-scp">
      <p class="gs-note">미리보기(F5)에서 데이터가 어떻게 흐를지 정해요. 미리보기 중에도 아래 막대나 숫자 키 <b>1~5</b>로 상황을 바꾸고 <b>N</b> 으로 이상을 낼 수 있어요. <b>위험</b>일 때만 화면 전체에 위험 신호 · 경보 창이 뜨고, 경고 · 주의 · 경계는 아래 조치 막대로 알려요. <b>위치 확인</b>을 누르면 그 자리로 확대돼요.</p>
      <h5>상황</h5>
      <div class="gs-scmodes five">${SC_MODES.map(([k, n, c, d]) => `<button class="gs-scmode${sc.mode === k ? ' on' : ''}" data-scm="${k}"><i style="background:${c};box-shadow:0 0 8px ${c}"></i><b>${n}</b><span>${d}</span></button>`).join('')}</div>
      <button class="gs-btn wide primary" id="gsScPlay">${E.I.eye} 이 상황으로 미리보기 (F5)</button>
      <h5>이상 대상 — 이 화면</h5>
      ${(E.page.scTargets || []).length ? `<ol class="gs-sctg">${E.page.scTargets.map((t, i) => `<li><b>${i + 1}</b><span>${esc(t.name)}</span><button data-sctx="${i}" title="빼기">✕</button></li>`).join('')}</ol>` : ''}
      <p class="gs-note">캔버스에서 설비 · 카드를 고른 뒤 <b>⋮ › 시나리오 이상 대상으로 지정</b>하면, 미리보기에서 이상이 날 때 <b>그 요소부터 순서대로</b> 터져요. 지정이 없으면 화면에서 골라요.</p>
      <h5>흐름</h5>
      <label class="gs-scrow"><span>변동 폭</span><input type="range" min="25" max="300" step="25" data-scr="vol" value="${Math.round(sc.vol * 100)}"><b>${pct(sc.vol)}</b></label>
      <label class="gs-scrow"><span>흐름 속도</span><input type="range" min="50" max="300" step="25" data-scr="speed" value="${Math.round(sc.speed * 100)}"><b>${pct(sc.speed)}</b></label>
      <h5>이벤트</h5>
      <label class="gs-scrow"><span>새 이벤트</span><select id="gsScEvery">${EVERY.map(([v, n]) => `<option value="${v}"${+sc.every === v ? ' selected' : ''}>${n}</option>`).join('')}</select></label>
      <p class="gs-note">상황 등급의 이벤트가 섞여 들어와요(이벤트 목록이 있는 화면). 이상은 오른쪽 위 <b>이상</b> 알림에 쌓이고, 누르면 그 위치로 가요.</p>
      <h5>시계</h5>
      <div class="gs-scrow"><span>시각</span><div class="gs-scclock"><button data-scc="now" class="${sc.clock === 'now' ? 'on' : ''}">지금 시각</button><button data-scc="fixed" class="${sc.clock === 'fixed' ? 'on' : ''}">시각 지정</button></div></div>
      ${sc.clock === 'fixed' ? `<label class="gs-scrow"><span>시작 시각</span><input type="time" id="gsScAt" value="${sc.at}"></label><p class="gs-note">미리보기를 켜면 이 시각부터 흘러가요(예: 야간 근무 시연).</p>` : ''}
    </div>`;
    const save = (patch, redraw) => { E.P.scenario = WEMB2.live.normScenario(Object.assign({}, sc, patch)); Object.assign(sc, E.P.scenario); E.commit({ noThumb: true }); if (redraw) renderScenario(); };
    left.querySelectorAll('[data-scm]').forEach((b) => (b.onclick = () => save({ mode: b.dataset.scm }, true)));
    left.querySelectorAll('[data-scc]').forEach((b) => (b.onclick = () => save({ clock: b.dataset.scc }, true)));
    left.querySelectorAll('[data-scr]').forEach((r) => {
      r.oninput = () => { r.nextElementSibling.textContent = r.value + '%'; };
      r.onchange = () => save({ [r.dataset.scr]: r.value / 100 });
    });
    $('#gsScEvery', left).onchange = (e) => save({ every: +e.target.value });
    const at = $('#gsScAt', left); if (at) at.onchange = (e) => save({ at: e.target.value });
    $('#gsScPlay', left).onclick = () => WEMB2.present.start(E.P, E.pi);
    left.querySelectorAll('[data-sctx]').forEach((b) => (b.onclick = () => { const l = (E.page.scTargets || []).slice(); l.splice(+b.dataset.sctx, 1); E.page.scTargets = l; E.markTargets(); E.commit({ noThumb: true }); renderScenario(); }));
  }

  /* 피드백 */
  function renderFeedback() {
    const rows = [];
    E.P.pages.forEach((g, gi) => g.pins.forEach((p, i) => rows.push({ g, gi, p, i })));
    const openN = rows.filter((r) => !r.p.done).length;
    left.innerHTML = `<div class="gs-fbp">
      <button class="gs-btn wide ${E.pinMode ? 'primary' : ''}" id="gsPinToggle">${E.I.chat}${E.pinMode ? '핀 꽂는 중 — 끄기 (Esc)' : '핀 꽂기 (C)'}</button>
      <p class="gs-note">${openN} 남음 · ${rows.length - openN} 반영</p>
      <ul class="gs-fb">${rows.map((r) => `<li class="${r.p.done ? 'done' : ''}" data-go="${r.gi}|${r.p.id}"><b>${r.gi + 1}-${r.i + 1}</b><div><span>${esc(r.g.name)}</span><p>${esc(r.p.text || '(메모 없음)')}</p></div><input type="checkbox" title="반영 완료"${r.p.done ? ' checked' : ''}></li>`).join('') || '<li class="gs-empty">고객 의견을 캔버스 그 자리에 번호 핀으로 남겨요.</li>'}</ul>
      ${rows.length ? '<button class="gs-btn wide" id="gsFbMd">피드백 정리 내려받기 (.md)</button>' : ''}</div>`;
    $('#gsPinToggle', left).onclick = () => { E.setPinMode(!E.pinMode); renderFeedback(); };
    left.querySelectorAll('[data-go]').forEach((li) => {
      const [gi, id] = li.dataset.go.split('|');
      li.addEventListener('click', (e) => {
        const pin = E.P.pages[+gi].pins.find((p) => p.id === id);
        if (e.target.matches('input')) { pin.done = e.target.checked; E.draw(); E.commit({ noThumb: true }); return; }
        E.openPin(+gi, id);
      });
    });
    const md = $('#gsFbMd', left); if (md) md.onclick = () => WEMB2.code.feedbackMd(E.P);
  }

  /* ── 오른쪽 — Styles · Properties ── */
  function target() {
    if (E.inner) {
      const it = E.byId(E.inner), el = E.innerEl();
      return el ? { kind: 'node', it, el, nid: E.nid } : { kind: 'item', it, list: [it] };
    }
    const list = E.selItems();
    if (!list.length) return { kind: 'none' };
    if (list.length > 1) return { kind: 'multi', list };
    return { kind: 'item', it: list[0], list };
  }
  function renderRight() {
    if (!root) return;
    let t = target();
    if (textEdit) {
      if (textEdit.matches(t)) return;
      textEdit.finish(true);
      t = target();
    }
    right.innerHTML = `<div class="gs-rtabs"><button data-rt="styles" class="${rightTab === 'styles' ? 'on' : ''}"><svg viewBox="0 0 24 24"><path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/></svg>스타일</button><button data-rt="props" class="${rightTab === 'props' ? 'on' : ''}"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-1.8-.3 1.6 1.6 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.6 1.6 0 0 0-1-1.5 1.6 1.6 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.6 1.6 0 0 0 .3-1.8 1.6 1.6 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.6 1.6 0 0 0 1.5-1 1.6 1.6 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 1.8.3H9a1.6 1.6 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.6 1.6 0 0 0 1 1.5 1.6 1.6 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0-.3 1.8V9a1.6 1.6 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.6 1.6 0 0 0-1.5 1z"/></svg>속성</button></div>
      <div class="gs-rbody" id="gsRBody"></div>`;
    right.querySelectorAll('[data-rt]').forEach((b) => b.onclick = () => { rightTab = b.dataset.rt; renderRight(); });
    const body = $('#gsRBody', right);
    if (rightTab === 'props') renderProps(body, t);
    else renderStyles(body, t);
    bindTextField(body, t);
  }
  function selectedText(t) {
    if (t.kind === 'item' && t.it.t === 'text') return t.it.text ?? '';
    if (t.kind === 'node' && (E.isTextNode(t.el) || Object.hasOwn(t.it.edits?.text || {}, t.nid))) return t.el.textContent;
    return null;
  }
  function bindTextField(body, t) {
    const field = $('#gsNText', body);
    if (!field) return;
    const button = $('#gsEditText', body), group = field.closest('.gs-text-editor');
    let saved = selectedText(t);
    field.value = saved;
    button.onclick = () => {
      if (!field.disabled) { textEdit?.finish(true); return; }
      const project = E.P, page = E.page, tab = rightTab;
      const session = {
        matches: (current) => tab === rightTab && page === E.page && t.it === current.it && t.nid === current.nid,
        finish: (save) => {
          if (textEdit !== session) return;
          textEdit = null;
          const value = field.value;
          field.disabled = true;
          button.textContent = '텍스트 고치기';
          button.classList.remove('primary');
          if (!save) field.value = saved;
          else if (value !== saved && E.P === project && project.pages.includes(page) && page.items.includes(t.it)) {
            E.setText(t.it, t.nid, value);
            saved = value;
          }
        },
      };
      textEdit = session;
      field.disabled = false;
      button.textContent = '완료';
      button.classList.add('primary');
      field.focus();
    };
    group.addEventListener('focusout', (e) => { if (!field.disabled && !group.contains(e.relatedTarget)) textEdit?.finish(true); });
    group.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape' || e.isComposing || e.keyCode === 229 || field.disabled) return;
      e.preventDefault();
      e.stopPropagation();
      textEdit?.finish(false);
      button.focus();
    });
  }
  /* ── Selection 머리 — GrapesJS 처럼: 클래스 칩 · 요소 이름 칩 · 상위/블록/코드 단추 ── */
  const SVG = (p, vb) => '<svg viewBox="' + (vb || '0 0 24 24') + '" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + p + '</svg>';
  const TI = {
    row: SVG('<rect x="2.5" y="7" width="5" height="10" rx="1"/><rect x="9.5" y="7" width="5" height="10" rx="1"/><rect x="16.5" y="7" width="5" height="10" rx="1"/>'),
    column: SVG('<rect x="7" y="2.5" width="10" height="5" rx="1"/><rect x="7" y="9.5" width="10" height="5" rx="1"/><rect x="7" y="16.5" width="10" height="5" rx="1"/>'),
    grid: SVG('<rect x="3" y="3" width="8" height="8" rx="1"/><rect x="13" y="3" width="8" height="8" rx="1"/><rect x="3" y="13" width="8" height="8" rx="1"/><rect x="13" y="13" width="8" height="8" rx="1"/>'),
    text: SVG('<path d="M5 6h14M12 6v13"/>'),
    image: SVG('<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="m21 16-5-5-9 9"/>'),
    shape: SVG('<path d="M12 3 21 19H3z"/>'),
    box: SVG('<rect x="4" y="4" width="16" height="16" rx="1.5"/>'),
    group: SVG('<path d="M3 7V3h4M17 3h4v4M21 17v4h-4M7 21H3v-4"/><rect x="7" y="7" width="6" height="6" rx="1"/><rect x="11" y="11" width="6" height="6" rx="1"/>'),
    block: SVG('<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18"/>'),
    target: SVG('<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>'),
    frame: SVG('<path d="M7 3v18M17 3v18M3 7h18M3 17h18"/>'),
    code: SVG('<path d="M8 4c-2 0-3 1-3 3v2c0 1.5-1 2.5-2.5 3C4 12.5 5 13.5 5 15v2c0 2 1 3 3 3M16 4c2 0 3 1 3 3v2c0 1.5 1 2.5 2.5 3-1.5.5-2.5 1.5-2.5 3v2c0 2-1 3-3 3"/>'),
    tag: SVG('<path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z"/><circle cx="7.5" cy="7.5" r="1.3"/>'),
    paint: SVG('<path d="M18 4H6a2 2 0 0 0-2 2v3h16V6a2 2 0 0 0-2-2zM4 9l8 5 8-5M12 14v6"/>'),
  };
  function nodeType(el) {
    if (!el) return 'box';
    const tag = el.tagName.toLowerCase();
    if (tag === 'img') return 'image';
    if (tag === 'svg' || el.querySelector(':scope > svg:only-child')) return 'shape';
    if (E.isTextNode(el)) return 'text';
    const cs = getComputedStyle(el);
    if (/flex/.test(cs.display)) return /column/.test(cs.flexDirection) ? 'column' : 'row';
    if (/grid/.test(cs.display)) return 'grid';
    return 'box';
  }
  const TYPE_NAME = { row: 'Row', column: 'Column', grid: 'Grid', text: 'Text', image: 'Image', shape: 'Shape', box: 'Box', block: 'Block' };
  function selectionHead(t) {
    let classes = [], name = '', type = 'block';
    if (t.kind === 'node') {
      type = nodeType(t.el);
      classes = [...t.el.classList].filter((c) => !/^n\d+_\d+$/.test(c)).slice(0, 3);
      name = E.nodeName(t.el);
    } else if (t.kind === 'item') { name = E.itemName(t.it); classes = [t.it.t === 'stock' ? 'block' : t.it.t]; }
    else if (t.kind === 'multi') { const g = E.selGroup(); name = g ? E.groupName(g) + ' · ' + t.list.length + '개' : t.list.length + '개 선택'; }
    else { name = E.page.name; type = 'frame'; classes = ['page']; }
    return `<div class="gs-selh">
      <div class="gs-selrow"><b>Selection</b><span class="gs-ic">${TI.paint}</span><span class="gs-devchip" data-dev="${E.dev}" title="${E.dev === 'desktop' ? '기본 화면 스타일' : '이 기기에서만 적용되는 스타일'}">${(WEMB2.responsive.DEV[E.dev] || {}).label}${E.dev === 'desktop' ? '' : ' 전용'}</span><span class="gs-sp"></span><select class="gs-state" disabled title="상태별 스타일은 다음 단계"><option>- State -</option></select></div>
      <div class="gs-selbox"><span class="gs-ic">${TI.tag}</span><span class="gs-plus">+</span>${classes.map((c) => `<span class="gs-chip">${esc(c)}<i>⋮</i></span>`).join('')}</div>
      <div class="gs-selbox"><span class="gs-typ">${TI[type] || TI.box}</span><span class="gs-chip blue" title="${esc(name)}">${esc(TYPE_NAME[type] && t.kind === 'node' ? TYPE_NAME[type] + ' · ' + name : name)}</span></div>
      <div class="gs-selbtns"><button data-sa="parent" title="상위 요소 고르기 (Esc)">${TI.target}</button><button data-sa="block" title="블록 통째로 고르기 (Alt+누르기)">${TI.frame}</button><button data-sa="code" title="이 요소 코드 보기">${TI.code}</button></div>
      ${t.kind === 'node' ? '<div class="gs-selact"><button data-sa="hide">숨기기</button><button data-sa="reset">원래대로</button></div>' : ''}
      ${selectedText(t) !== null ? `<div class="gs-f gs-text-editor"><div class="gs-row"><label class="gs-fl" for="gsNText">텍스트</label><span class="gs-sp"></span><button type="button" class="gs-btn sm" id="gsEditText" aria-controls="gsNText">텍스트 고치기</button></div><textarea id="gsNText" rows="3" disabled></textarea></div>` : ''}</div>`;
  }
  function bindSelAct(body) {
    body.querySelectorAll('[data-sa]').forEach((b) => b.onclick = () => {
      const a = b.dataset.sa;
      const it = E.byId(E.inner);
      if (a === 'parent') E.selectParent();
      if (a === 'block') E.selectPanel();
      if (a === 'code') showNodeCode();
      if (a === 'hide' && it) { E.hideNode(it, E.nid, true); E.nid = null; E.exitInner(); }
      if (a === 'reset' && it) resetNode(it, E.nid);
    });
  }
  function resetNode(it, nid) {
    E.resetNode(it, nid);
  }
  function showNodeCode() {
    const el = E.innerEl() || (E.selItems()[0] && E.els.board.querySelector('.v2-item[data-id="' + E.selItems()[0].id + '"] .v2-inner'));
    if (!el) return;
    const d = document.createElement('div');
    d.className = 'gs-modal';
    d.innerHTML = `<div class="gs-dlg code"><div class="gs-row"><h3>요소 코드</h3><span class="gs-sp"></span><button class="gs-btn" data-copy>복사</button><button class="gs-btn primary" data-close>닫기</button></div><textarea class="gs-code" readonly spellcheck="false"></textarea></div>`;
    document.body.appendChild(d);
    const html = el.outerHTML;
    d.querySelector('textarea').value = html.length > 300000 ? html.slice(0, 300000) + '\n…' : html;
    d.querySelector('[data-copy]').onclick = () => navigator.clipboard.writeText(html).then(() => WEMB2.toast('복사했어요'));
    const close = () => d.remove();
    d.querySelector('[data-close]').onclick = close;
    d.addEventListener('click', (e) => { if (e.target === d) close(); });
  }

  /* ── 스타일 관리자 ── */
  function renderStyles(body, t) {
    if (t.kind === 'none') {
      body.innerHTML = selectionHead(t) + `<div class="gs-empty pad">캔버스나 왼쪽 <b>레이어</b>에서 요소를 고르면, 여기서 그 요소 하나의 레이아웃 · 크기 · 여백 · 위치 · 글자 · 배경 · 테두리 · 효과를 바꿔요.<br><br>템플릿 화면도 통째가 아니라 <b>요소 하나하나</b>가 골라져요. 블록 통째로는 Alt+누르기.<br><br>색 · 테마는 왼쪽 <b>글로벌 스타일</b>에서.</div>`;
      bindSelAct(body);
      return;
    }
    if (t.kind === 'multi') {
      body.innerHTML = selectionHead(t) + secHtml('Layout', `<div class="gs-align">${[['l', '왼쪽'], ['c', '가운데'], ['r', '오른쪽'], ['t', '위'], ['m', '중간'], ['b', '아래'], ['dh', '가로 간격'], ['dv', '세로 간격']].map(([k, n]) => `<button data-al="${k}">${n}</button>`).join('')}</div>`, false);
      body.querySelectorAll('[data-al]').forEach((b) => b.onclick = () => E.align(b.dataset.al));
      bindSec(body); bindSelAct(body);
      return;
    }
    const F = fields(t).filter((f) => !f.hidden);
    const groups = {};
    F.forEach((f) => { (groups[f.sec] = groups[f.sec] || []).push(f); });
    body.innerHTML = selectionHead(t) + Object.keys(open).filter((s) => groups[s]).map((s) => {
      const fs = groups[s];
      let inner = `<div class="gs-props">${fs.map(fieldHtml).join('')}</div>`;
      if (s === 'Position' && t.kind === 'item') inner = `<div class="gs-align">${[['l', '왼쪽'], ['c', '가운데'], ['r', '오른쪽'], ['t', '위'], ['m', '중간'], ['b', '아래']].map(([k, n]) => `<button data-al="${k}" title="판에 맞춰 ${n}">${n}</button>`).join('')}</div>` + inner;
      return secHtml(s, inner, fs.some((f) => f.changed));
    }).join('');
    bindSec(body); bindSelAct(body);
    body.querySelectorAll('[data-al]').forEach((b) => b.onclick = () => E.align(b.dataset.al));
    const byKey = (k) => F.find((x) => x.key === k);
    body.querySelectorAll('[data-f]').forEach((inp) => {
      const f = byKey(inp.dataset.f);
      if (!f) return;
      const unitSel = body.querySelector('[data-fu="' + f.key + '"]');
      const read = () => {
        if (f.type === 'num') return inp.value === '' ? '' : +inp.value;
        if (f.type === 'unit') {
          const v = inp.value.trim();
          if (v === '') return '';
          /* 숫자만 치면 옆 단위를 붙인다 — 단위가 auto 로 보이던 칸(min-width 등)은 px */
          if (/^-?[\d.]+$/.test(v)) return v + (unitSel && unitSel.value !== 'auto' ? unitSel.value : 'px');
          return v; /* auto · 50% · calc(…) 그대로 */
        }
        return inp.value;
      };
      if (f.type === 'color') inp.addEventListener('input', () => { const tx = inp.parentElement.querySelector('[data-ft]'); if (tx) tx.value = inp.value; f.set(inp.value, true); });
      if (f.type === 'range') inp.addEventListener('input', () => { inp.nextElementSibling.textContent = inp.value + (f.unit || ''); f.set(+inp.value, true); });
      inp.addEventListener('change', () => { f.set(f.type === 'range' ? +inp.value : read(), false); renderRight(); });
      if (unitSel) unitSel.addEventListener('change', () => { if (unitSel.value === 'auto') { f.set('auto', false); renderRight(); } else if (inp.value.trim() !== '' && /^-?[\d.]+/.test(inp.value)) { f.set(parseFloat(inp.value) + unitSel.value, false); renderRight(); } });
      /* 숫자 칸 — 위/아래 화살표로 1씩(Shift 10씩) 바꾸고 바로 입힌다 */
      if (f.type === 'unit') inp.addEventListener('keydown', (e) => {
        if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
        const m = /^(-?[\d.]+)/.exec(inp.value.trim() || '0');
        if (!m) return;
        e.preventDefault();
        const d = (e.key === 'ArrowUp' ? 1 : -1) * (e.shiftKey ? 10 : 1);
        inp.value = String(Math.round((+m[1] + d) * 10) / 10);
        f.set(inp.value + (unitSel && unitSel.value !== 'auto' ? unitSel.value : 'px'), true);
      });
      if (f.type === 'unit') inp.addEventListener('blur', () => { if (inp.dataset.dirty) { E.commit(); renderRight(); } });
      if (f.type === 'unit') inp.addEventListener('keydown', (e) => { if (e.key === 'ArrowUp' || e.key === 'ArrowDown') inp.dataset.dirty = '1'; if (e.key === 'Enter') inp.blur(); });
    });
    body.querySelectorAll('[data-ft]').forEach((inp) => inp.addEventListener('change', () => { byKey(inp.dataset.ft).set(inp.value.trim(), false); renderRight(); }));
    body.querySelectorAll('[data-fi]').forEach((b) => b.addEventListener('click', () => {
      const f = byKey(b.dataset.fi);
      f.set(f.value === b.dataset.v && f.changed ? '' : b.dataset.v, false); renderRight();
    }));
    body.querySelectorAll('[data-fr]').forEach((b) => b.onclick = (e) => { e.preventDefault(); byKey(b.dataset.fr).set('', false); renderRight(); });
  }
  const SEC_KO = { Chart: '차트', Component: '내용', Layout: '배치', Size: '크기', Space: '여백', Position: '위치', Typography: '글자', Background: '배경', Borders: '테두리', Effects: '효과', Colors: '색', Presets: '색 묶음', Brand: '고객 브랜드', Theme: '테마', Blocks: '블록 디자인' };
  const secHtml = (s, inner, changed) => `<div class="gs-ssec"><button class="gs-ssh" data-sec="${s}">${SEC_KO[s] || s}${changed ? '<i class="gs-dot"></i>' : ''}<span class="gs-car${open[s] ? ' on' : ''}">⌃</span></button><div class="gs-ssb"${open[s] ? '' : ' hidden'}>${inner}</div></div>`;
  function bindSec(body) { body.querySelectorAll('[data-sec]').forEach((b) => b.onclick = () => { open[b.dataset.sec] = !open[b.dataset.sec]; renderRight(); }); }
  const UNITS = ['px', '%', 'em', 'rem', 'vw', 'vh', 'auto'];
  function fieldHtml(f) {
    const dot = f.changed ? '<i class="gs-dot"></i>' : '';
    const reset = f.changed && f.resettable !== false ? `<button class="gs-x" data-fr="${f.key}" title="원래대로">✕</button>` : '';
    const lab = f.label ? `<span class="gs-fl">${f.info ? '<i class="gs-info" title="' + esc(f.info) + '">i</i>' : ''}${f.label}${dot}${reset}</span>` : '';
    const w = f.wide ? ' wide' : '';
    if (f.type === 'sub') return `<div class="gs-sub wide">${f.label}</div>`;
    if (f.type === 'select') return `<label class="gs-f${w}${f.inline ? ' inline' : ''}">${lab}<select data-f="${f.key}">${f.opts.map(([v, n]) => `<option value="${esc(v)}"${String(f.value) === String(v) ? ' selected' : ''}>${n}</option>`).join('')}</select></label>`;
    if (f.type === 'icons') return `<div class="gs-f wide">${lab}<div class="gs-icons">${f.opts.map(([v, ic, tt]) => `<button data-fi="${f.key}" data-v="${esc(v)}" title="${esc(tt || v)}" class="${String(f.value) === String(v) ? 'on' : ''}">${ic}</button>`).join('')}</div></div>`;
    if (f.type === 'color') return `<label class="gs-f${w}">${lab}<span class="gs-color sm"><input type="color" data-f="${f.key}" value="${toHex(f.value || f.ph)}"><input type="text" data-ft="${f.key}" value="${esc(f.value || '')}" placeholder="${esc(f.ph || '')}"></span></label>`;
    if (f.type === 'range') return `<label class="gs-f${w}">${lab}<span class="gs-range"><input type="range" data-f="${f.key}" min="${f.min}" max="${f.max}" step="${f.step || 1}" value="${f.value}"><b>${f.value}${f.unit || ''}</b></span></label>`;
    if (f.type === 'area') return `<label class="gs-f wide">${lab}<textarea data-f="${f.key}" rows="${f.rows || 5}" spellcheck="false" placeholder="${esc(f.ph || '')}">${esc(f.value)}</textarea>${f.note ? `<small class="gs-fnote">${f.note}</small>` : ''}</label>`;
    if (f.type === 'text') return `<label class="gs-f${w}">${lab}<input type="text" data-f="${f.key}" value="${esc(f.value)}" placeholder="${esc(f.ph || '')}"></label>`;
    if (f.type === 'unit') {
      const m = /^(-?[\d.]+)([a-z%]*)$/i.exec(String(f.value || ''));
      const num = m ? String(Math.round(+m[1] * 10) / 10) : (f.value || '');
      const unit = m ? m[2] || 'px' : 'auto'; /* auto · none · normal 같은 낱말 값 — 숫자를 치면 px 로 들어간다 */
      return `<label class="gs-f${w}">${lab}<span class="gs-num${f.changed ? ' set' : ''}"><i>⁝</i><input type="text" inputmode="decimal" data-f="${f.key}" value="${esc(num)}" placeholder="${esc(f.ph || 'auto')}"><select class="gs-unit" data-fu="${f.key}">${UNITS.map((u) => `<option${u === unit ? ' selected' : ''}>${u}</option>`).join('')}</select></span></label>`;
    }
    return `<label class="gs-f${w}">${lab}<span class="gs-num"><i>⁝</i><input type="number" data-f="${f.key}" value="${f.value === '' || f.value == null ? '' : Math.round(f.value * 100) / 100}" placeholder="${esc(f.ph || 'auto')}"${f.step ? ' step="' + f.step + '"' : ''}${f.disabled ? ' disabled' : ''}><em>${f.unit || ''}</em></span></label>`;
  }
  function toHex(v) {
    if (/^#[0-9a-f]{6}$/i.test(v || '')) return v;
    if (/^#[0-9a-f]{3}$/i.test(v || '')) return '#' + v.slice(1).split('').map((c) => c + c).join('');
    const m = /rgba?\((\d+)\D+(\d+)\D+(\d+)/.exec(v || '');
    return m ? '#' + [m[1], m[2], m[3]].map((x) => (+x).toString(16).padStart(2, '0')).join('') : '#000000';
  }
  const I2 = (p) => SVG(p);
  const DIR = [['row', I2('<path d="M4 12h15M14 7l5 5-5 5"/>'), '가로 →'], ['row-reverse', I2('<path d="M20 12H5M10 7l-5 5 5 5"/>'), '가로 ←'], ['column', I2('<path d="M12 4v15M7 14l5 5 5-5"/>'), '세로 ↓'], ['column-reverse', I2('<path d="M12 20V5M7 10l5-5 5 5"/>'), '세로 ↑']];
  const JUST = [['flex-start', I2('<path d="M3 4v16"/><rect x="6" y="8" width="4" height="8" rx="1"/><rect x="12" y="8" width="4" height="8" rx="1"/>'), '시작'], ['center', I2('<path d="M12 4v16" opacity=".5"/><rect x="5" y="8" width="4" height="8" rx="1"/><rect x="15" y="8" width="4" height="8" rx="1"/>'), '가운데'], ['flex-end', I2('<path d="M21 4v16"/><rect x="8" y="8" width="4" height="8" rx="1"/><rect x="14" y="8" width="4" height="8" rx="1"/>'), '끝'], ['space-between', I2('<path d="M3 4v16M21 4v16"/><rect x="5" y="8" width="4" height="8" rx="1"/><rect x="15" y="8" width="4" height="8" rx="1"/>'), '양끝 맞춤'], ['space-around', I2('<rect x="5" y="8" width="4" height="8" rx="1"/><rect x="15" y="8" width="4" height="8" rx="1"/><path d="M2 12h1M11 12h2M21 12h1"/>'), '둘레 간격'], ['space-evenly', I2('<rect x="6" y="8" width="4" height="8" rx="1"/><rect x="14" y="8" width="4" height="8" rx="1"/><path d="M2 12h2M11 12h2M20 12h2"/>'), '같은 간격']];
  const ALIGN = [['stretch', I2('<path d="M4 3h16M4 21h16"/><rect x="7" y="5" width="4" height="14" rx="1"/><rect x="13" y="5" width="4" height="14" rx="1"/>'), '늘이기'], ['flex-start', I2('<path d="M4 3h16"/><rect x="7" y="5" width="4" height="12" rx="1"/><rect x="13" y="5" width="4" height="7" rx="1"/>'), '위'], ['center', I2('<path d="M4 12h16" opacity=".5"/><rect x="7" y="6" width="4" height="12" rx="1"/><rect x="13" y="9" width="4" height="6" rx="1"/>'), '가운데'], ['flex-end', I2('<path d="M4 21h16"/><rect x="7" y="7" width="4" height="12" rx="1"/><rect x="13" y="12" width="4" height="7" rx="1"/>'), '아래']];
  const TALIGN = [['left', I2('<path d="M4 6h16M4 10h10M4 14h16M4 18h10"/>'), '왼쪽'], ['center', I2('<path d="M4 6h16M7 10h10M4 14h16M7 18h10"/>'), '가운데'], ['right', I2('<path d="M4 6h16M10 10h10M4 14h16M10 18h10"/>'), '오른쪽'], ['justify', I2('<path d="M4 6h16M4 10h16M4 14h16M4 18h16"/>'), '양쪽']];
  const NFONTS = [['', '기본(템플릿)'], ["'Pretendard Variable', Pretendard, sans-serif", 'Pretendard'], ["'Malgun Gothic', sans-serif", '맑은 고딕'], ["'Gothic A1', sans-serif", 'Gothic A1'], ["'Noto Sans KR', sans-serif", 'Noto Sans KR'], ['Arial, sans-serif', 'Arial'], ["Consolas, monospace", 'Consolas']];
  const SHADOWS = [['', '없음'], ['0 2px 8px rgba(0,0,0,.25)', '약하게'], ['0 8px 24px rgba(0,0,0,.35)', '보통'], ['0 18px 50px rgba(0,0,0,.45)', '강하게'], ['0 0 24px rgba(80,150,255,.55)', '빛 번짐']];

  /* 기본 부품 값 — 줄마다 한 항목(쉼표 · | 로 칸 나눔). 고치면 부품을 다시 그린다 */
  function compFields(it, add) {
    const d = it.data || {};
    const set = (patch) => { it.data = Object.assign({}, it.data, patch); E.draw(); E.commit(); };
    const lines = (v) => String(v || '').split(/\n/).map((x) => x.trim()).filter(Boolean);
    const cells = (l, sep) => l.split(sep).map((x) => x.trim());
    const o = { wide: true, resettable: false };
    const LVW = '정상 · 경고 · 주의 · 경계 · 위험';
    add('Component', 'kname', '부품', 'sub', '', null, { label: '부품 — ' + esc(WEMB2.comps.NAME[it.kind] || '') });
    if (WEMB2.comps.PASTE[it.kind]) add('Component', 'kpaste', '', 'sub', '', null, { label: '<span class="gs-pastenote">글자 · 숫자는 캔버스에서 <b>두 번 눌러</b> 바로 고쳐요. 엑셀에서 표를 복사해 이 부품을 고른 채 <b>Ctrl+V</b> 하면 ' + WEMB2.comps.PASTE[it.kind] + '이 한 번에 바뀌어요.</span>' });
    if (it.kind !== 'header') add('Component', 'ktitle', '제목', 'text', d.title || '', (v) => set({ title: v }), Object.assign({ ph: '비우면 제목줄 없음' }, o));
    if (it.kind === 'header') {
      const b = (E.P.globals && E.P.globals.brand) || {};
      add('Component', 'ksys', '시스템 이름', 'text', d.system || '', (v) => set({ system: v }), Object.assign({ ph: '통합 관제 시스템', info: b.system ? '글로벌 스타일 › 고객 브랜드의 시스템 이름(' + b.system + ')이 먼저 쓰여요' : '' }, o));
      add('Component', 'kmenus', '메뉴 (쉼표)', 'text', (d.menus || []).join(', '), (v) => set({ menus: cells(v, ',').filter(Boolean) }), o);
      add('Component', 'kact', '켜진 메뉴', 'select', String(d.active || 0), (v) => set({ active: +v }), Object.assign({ opts: (d.menus || []).map((m, i) => [String(i), esc(m)]) }, o));
    }
    if (it.kind === 'nav') {
      add('Component', 'kitems', '메뉴 (한 줄에 하나)', 'area', (d.items || []).join('\n'), (v) => set({ items: lines(v) }), Object.assign({ rows: 6 }, o));
      add('Component', 'kact', '켜진 메뉴', 'select', String(d.active || 0), (v) => set({ active: +v }), Object.assign({ opts: (d.items || []).map((m, i) => [String(i), esc(m)]) }, o));
    }
    if (it.kind === 'kpi') add('Component', 'kkpi', '지표 — 라벨, 값, 단위, 증감 (최대 4줄)', 'area', (d.items || []).map((k) => [k.label, k.value, k.unit || '', k.delta || ''].join(', ')).join('\n'),
      (v) => set({ items: lines(v).slice(0, 4).map((l) => { const c = cells(l, ','); return { label: c[0] || '', value: c[1] || '', unit: c[2] || '', delta: c[3] || '' }; }) }), Object.assign({ rows: 4, note: '증감이 - 로 시작하면 빨강 ▼, 아니면 초록 ▲' }, o));
    if (it.kind === 'chart') {
      const CH = WEMB2.charts, c = d.chart || {};
      const setC = (patch) => set({ chart: Object.assign({}, d.chart, patch) });
      add('Component', 'kctype', '차트 종류', 'select', c.type || 'area', (v) => setC({ type: v }), Object.assign({ opts: CH.TYPES }, o));
      add('Component', 'kclab', '라벨 (쉼표)', 'text', (c.labels || []).join(', '), (v) => setC({ labels: CH.parseList(v) }), o);
      add('Component', 'kcser', '계열 — 이름 | 값, 값, … (한 줄에 하나, 최대 3)', 'area', (c.series || []).map((s) => (s.name || '') + ' | ' + (s.values || []).join(', ')).join('\n'),
        (v) => setC({ series: lines(v).slice(0, 3).map((l) => { const p = l.split('|'); return p.length > 1 ? { name: p[0].trim(), values: CH.parseNums(p[1]) } : { name: '', values: CH.parseNums(p[0]) }; }) }), Object.assign({ rows: 3 }, o));
      add('Component', 'kcleg', '범례', 'select', c.legend === false ? 'off' : 'on', (v) => setC({ legend: v === 'on' }), Object.assign({ opts: [['on', '보이기'], ['off', '숨기기']] }, o));
    }
    if (it.kind === 'table') {
      add('Component', 'kcols', '열 이름 (쉼표)', 'text', (d.cols || []).join(', '), (v) => set({ cols: cells(v, ',').filter(Boolean) }), Object.assign({ info: "'상태' · '등급' 열은 " + LVW + ' 배지로 보여요' }, o));
      add('Component', 'krows', '줄 — 칸은 쉼표 (한 줄에 한 행)', 'area', (d.rows || []).map((r) => r.join(', ')).join('\n'), (v) => set({ rows: lines(v).map((l) => cells(l, ',')) }), Object.assign({ rows: 7 }, o));
    }
    if (it.kind === 'events') add('Component', 'kevs', '이벤트 — 등급 | 내용 | 시각', 'area', (d.rows || []).map((r) => [r.lv, r.msg, r.time].join(' | ')).join('\n'),
      (v) => set({ rows: lines(v).map((l) => { const c = cells(l, '|'); return { lv: c[0] || '정상', msg: c[1] || '', time: c[2] || '' }; }) }), Object.assign({ rows: 6, note: '등급: ' + LVW }, o));
    if (it.kind === 'status') add('Component', 'ksts', '설비 — 이름, 등급', 'area', (d.items || []).map((s) => s.name + ', ' + s.lv).join('\n'),
      (v) => set({ items: lines(v).map((l) => { const c = cells(l, ','); return { name: c[0] || '', lv: c[1] || '정상' }; }) }), Object.assign({ rows: 7, note: '등급: ' + LVW }, o));
    if (it.kind === 'gauge') add('Component', 'kgs', '게이지 — 라벨, 값(0~100) (최대 4줄)', 'area', (d.items || []).map((g) => g.label + ', ' + g.value).join('\n'),
      (v) => set({ items: lines(v).slice(0, 4).map((l) => { const c = cells(l, ','); return { label: c[0] || '', value: Math.max(0, Math.min(100, +c[1] || 0)) }; }) }), Object.assign({ rows: 4 }, o));
    if (it.kind === 'panel') add('Component', 'ktext', '내용', 'area', d.text || '', (v) => set({ text: v }), Object.assign({ rows: 4 }, o));
    /* 칸에 든 부품 — 칸 안 높이(헤더 · 하단은 너비) 비율 */
    if (it.slot && E.page.layout) {
      const horiz = it.slot === 'header' || it.slot === 'footer' || it.slot === 'strip';
      add('Component', 'kfh', horiz ? '칸 안 너비 비율' : '칸 안 높이 비율', 'num', +it.fh || 1, (v) => { if (!(+v > 0)) return; it.fh = +v; delete it.mh; E.draw(); E.commit(); }, { step: 0.1, resettable: false, info: '같은 칸 부품들끼리 나눠 갖는 비율 — 손잡이로 끌어도 바뀌어요' });
    }
  }
  function chartFields(c, setC, add) {
    const CH = WEMB2.charts, field = { wide: true, resettable: false };
    add('Chart', 'ctype', 'Type', 'select', c.type || 'bar', (v) => setC({ type: v }), { ...field, opts: CH.TYPES });
    add('Chart', 'ctitle', 'Title', 'text', c.title || '', (v) => setC({ title: v }), field);
    add('Chart', 'clabels', 'Labels (쉼표)', 'text', (c.labels || []).join(', '), (v) => setC({ labels: CH.parseList(v) }), field);
    const ss = c.series || [];
    const seriesAt = (i, patch) => setC({ series: ss.map((s, j) => j === i ? { ...s, ...patch } : s) });
    ss.forEach((s, i) => {
      add('Chart', 'csn' + i, '계열 ' + (i + 1) + ' 이름', 'text', s.name || '', (v) => seriesAt(i, { name: v }), field);
      add('Chart', 'csv' + i, '계열 ' + (i + 1) + ' 값 (쉼표)', 'text', (s.values || []).join(', '), (v) => seriesAt(i, { values: CH.parseNums(v) }), field);
    });
    add('Chart', 'cscount', '계열 수', 'select', String(Math.max(1, ss.length)), (v) => {
      const n = +v, a = ss.slice();
      while (a.length < n) a.push({ name: '계열 ' + (a.length + 1), values: (c.labels || []).map(() => Math.round(30 + Math.random() * 60)) });
      setC({ series: a.slice(0, n) });
    }, { opts: [['1', '1개'], ['2', '2개'], ['3', '3개']], resettable: false });
    add('Chart', 'clegend', 'Legend', 'select', c.legend === false ? 'off' : 'on', (v) => setC({ legend: v === 'on' }), { opts: [['on', '보이기'], ['off', '숨기기']], resettable: false });
  }
  /* 편집 대상별 필드 */
  function fields(t) {
    const F = [];
    const add = (sec, key, label, type, value, set, extra) => F.push(Object.assign({ sec, key, label, type, value, set }, extra || {}));
    if (t.kind === 'node') {
      const it = t.it, el = t.el, nid = t.nid;
      const molecules = WEMB2.molecules.content, chart = molecules.chartData(it, nid);
      if (chart) chartFields(chart, (patch) => { molecules.setChart(it, nid, patch); E.draw(); E.commit(); }, add);
      const ov = (E.bucketRead(it).style || {})[nid] || {};   /* 지금 기기에서 바꾼 값 — 기본 · 와이드 따로 */
      const cs = getComputedStyle(el);
      const comp = (p) => cs.getPropertyValue(p).trim();
      const cur = (p) => (ov[p] != null && ov[p] !== '' ? String(ov[p]) : comp(p));
      /* css(속성, 종류, 이름, 칸, 덧붙임) — 덮어쓴 값이 있으면 그 값, 없으면 지금 값(계산된 값)을 그대로 숫자로 보여 준다.
         예전엔 지금 값을 흐린 안내 글자(placeholder)로만 보여 '숫자가 안 뜬다'로 보였다. 바꾼 칸은 주황 점 · 밝은 글자로 구분한다 */
      const css = (p, type, label, sec, extra) => {
        const has = ov[p] != null && ov[p] !== '';
        const x = extra || {};
        let v = has ? ov[p] : (type === 'unit' ? comp(p) : '');
        const ph = x.ph != null ? x.ph : (type === 'unit' ? shortPx(comp(p)) : comp(p));
        if (type === 'select' || type === 'icons') v = cur(p);
        if (type === 'num') v = has ? parseFloat(ov[p]) : '';
        if (type === 'range') v = has ? ov[p] : (x.def != null ? x.def(comp(p)) : comp(p));
        add(sec, p, label, type, v, (val, live) => {
          let out = val;
          if (x.map) out = x.map(val);
          /* Flex 안의 자식은 flex(늘이기)가 크기를 정해 width · height 를 넣어도 무시된다(한진 표 머리 'flex: 1 0 0') —
             넣은 크기가 실제로 먹게 그 축의 늘이기를 같이 끈다. 크기를 지우면 우리가 넣은 flex 도 같이 걷는다 */
          if (p === 'width' || p === 'height') E.fixFlexSize(it, nid, el, p, out);
          E.setNodeStyle(it, nid, p, out, live);
          if (p === 'border-width' && out && !ov['border-style']) E.setNodeStyle(it, nid, 'border-style', 'solid', true);
        }, Object.assign({ changed: has, ph }, x));
      };
      const display = cur('display');
      const flex = /flex/.test(display), grid = /grid/.test(display);
      /* Layout */
      css('display', 'select', 'Display', 'Layout', { info: '요소를 어떻게 배치할지', opts: [['block', 'Block'], ['flex', 'Flex'], ['grid', 'Grid'], ['inline-block', 'Inline Block'], ['inline', 'Inline'], ['inline-flex', 'Inline Flex'], ['none', 'None']], wide: true, inline: true });
      css('flex-direction', 'icons', 'Direction', 'Layout', { opts: DIR, hidden: !flex });
      css('justify-content', 'icons', 'Justify', 'Layout', { opts: JUST, hidden: !flex && !grid });
      css('align-items', 'icons', 'Align', 'Layout', { opts: ALIGN, hidden: !flex && !grid });
      css('gap', 'unit', 'Gap', 'Layout', { hidden: !flex && !grid });
      css('flex-wrap', 'select', 'Flex Wrap', 'Layout', { opts: [['nowrap', 'No wrap'], ['wrap', 'Wrap'], ['wrap-reverse', 'Wrap reverse']], hidden: !flex });
      css('overflow', 'select', 'Overflow', 'Layout', { opts: [['visible', 'Visible'], ['hidden', 'Hidden'], ['auto', 'Auto'], ['scroll', 'Scroll'], ['clip', 'Clip']] });
      /* Size */
      css('width', 'unit', 'Width', 'Size'); css('height', 'unit', 'Height', 'Size');
      css('min-width', 'unit', 'Min Width', 'Size'); css('min-height', 'unit', 'Min Height', 'Size');
      css('max-width', 'unit', 'Max Width', 'Size'); css('max-height', 'unit', 'Max Height', 'Size');
      /* Space */
      add('Space', 'm-sub', 'Margin', 'sub');
      ['top', 'right', 'bottom', 'left'].forEach((s) => css('margin-' + s, 'unit', s[0].toUpperCase() + s.slice(1), 'Space'));
      add('Space', 'p-sub', 'Padding', 'sub');
      ['top', 'right', 'bottom', 'left'].forEach((s) => css('padding-' + s, 'unit', s[0].toUpperCase() + s.slice(1), 'Space'));
      /* Position — 끌어서 옮긴 양(Move X · Y)과 CSS 자리 */
      const mv = Object.assign({ x: 0, y: 0 }, (E.bucketRead(it).move || {})[nid]);
      const setMv = (k) => (v) => { const m = Object.assign({}, mv, { [k]: +v || 0 }); E.setNodeMove(it, nid, m); };
      add('Position', 'mvx', 'Move X', 'num', mv.x || '', setMv('x'), { unit: 'px', ph: '0', changed: !!mv.x });
      add('Position', 'mvy', 'Move Y', 'num', mv.y || '', setMv('y'), { unit: 'px', ph: '0', changed: !!mv.y });
      css('position', 'select', 'Position', 'Position', { opts: [['static', 'Static'], ['relative', 'Relative'], ['absolute', 'Absolute'], ['fixed', 'Fixed'], ['sticky', 'Sticky']], wide: true });
      ['top', 'right', 'bottom', 'left'].forEach((s) => css(s, 'unit', s[0].toUpperCase() + s.slice(1), 'Position'));
      css('z-index', 'text', 'Z-index', 'Position', {});
      css('rotate', 'text', 'Rotate', 'Position', { ph: comp('rotate') === 'none' ? '0deg' : comp('rotate') });
      /* Typography */
      css('font-family', 'select', 'Font', 'Typography', { opts: NFONTS.some(([v]) => v === cur('font-family')) ? NFONTS : NFONTS.concat([[cur('font-family'), '(템플릿) ' + cur('font-family').split(',')[0].replace(/['"]/g, '')]]), wide: true });
      css('font-size', 'unit', 'Font Size', 'Typography');
      css('font-weight', 'select', 'Weight', 'Typography', { opts: [['100', 'Thin'], ['200', 'ExtraLight'], ['300', 'Light'], ['400', 'Regular'], ['500', 'Medium'], ['600', 'SemiBold'], ['700', 'Bold'], ['800', 'ExtraBold'], ['900', 'Black']] });
      css('letter-spacing', 'unit', 'Letter Spacing', 'Typography');
      css('line-height', 'unit', 'Line Height', 'Typography');
      css('color', 'color', 'Color', 'Typography', { wide: true });
      css('text-align', 'icons', 'Text Align', 'Typography', { opts: TALIGN });
      css('text-decoration-line', 'select', 'Decoration', 'Typography', { opts: [['none', 'None'], ['underline', 'Underline'], ['line-through', 'Line-through'], ['overline', 'Overline']] });
      css('text-transform', 'select', 'Transform', 'Typography', { opts: [['none', 'None'], ['uppercase', 'UPPER'], ['lowercase', 'lower'], ['capitalize', 'Capitalize']] });
      /* Background */
      css('background-color', 'color', 'Background Color', 'Background', { wide: true });
      css('background-image', 'select', 'Background Image', 'Background', { wide: true, opts: [[cur('background-image'), cur('background-image') === 'none' ? '없음' : '원래 그림 · 그라데이션'], ['none', '없애기']].filter((o, i, a) => a.findIndex((x) => x[0] === o[0]) === i) });
      /* Borders */
      css('border-radius', 'unit', 'Radius', 'Borders');
      css('border-width', 'unit', 'Width', 'Borders');
      css('border-style', 'select', 'Style', 'Borders', { opts: [['none', 'None'], ['solid', 'Solid'], ['dashed', 'Dashed'], ['dotted', 'Dotted'], ['double', 'Double']] });
      css('border-color', 'color', 'Border Color', 'Borders', { wide: true });
      /* Effects */
      css('opacity', 'range', 'Opacity', 'Effects', { min: 0, max: 1, step: 0.05, wide: true, def: (v) => v || 1 });
      css('box-shadow', 'select', 'Box Shadow', 'Effects', { wide: true, opts: SHADOWS.some(([v]) => v === cur('box-shadow')) ? SHADOWS : [[cur('box-shadow'), cur('box-shadow') === 'none' ? '없음' : '(원래 그림자)']].concat(SHADOWS.slice(1)).concat([['none', '없애기']]) });
      css('filter', 'text', 'Filter', 'Effects', { wide: true, ph: comp('filter') === 'none' ? 'blur(2px) brightness(1.2)' : comp('filter') });
      css('mix-blend-mode', 'select', 'Blend', 'Effects', { opts: [['normal', 'Normal'], ['multiply', 'Multiply'], ['screen', 'Screen'], ['overlay', 'Overlay'], ['lighten', 'Lighten'], ['darken', 'Darken']] });
      css('cursor', 'select', 'Cursor', 'Effects', { opts: [['auto', 'Auto'], ['pointer', 'Pointer'], ['default', 'Default'], ['move', 'Move'], ['text', 'Text']], hidden: true });
      if (it.t === 'comp' && !chart) compFields(it, add);
      return F;
    }
    const it = t.it, fx = it.fx || {};
    const shown = E.geoOf(it);
    const geo = (k, label) => add(k === 'x' || k === 'y' ? 'Position' : 'Size', k, label, 'num', shown[k], (v, live) => {
      if (v === '' || !isFinite(v)) return;
      const g = E.geoTarget(it);
      g[k] = Math.round(k === 'w' || k === 'h' ? Math.max(8, v) : v);
      E.draw(); if (!live) E.commit();
    }, { unit: 'px', resettable: false, disabled: it.lock && E.dev === 'desktop' });
    geo('w', 'Width'); geo('h', 'Height'); geo('x', 'X'); geo('y', 'Y');
    const setFx = (k) => (v, live) => { it.fx = Object.assign({}, it.fx, { [k]: v }); if (v === '' || v == null) delete it.fx[k]; E.draw(); if (!live) E.commit(); };
    add('Position', 'rotate', 'Rotate', 'num', fx.rotate || '', setFx('rotate'), { unit: '°', changed: !!+fx.rotate, ph: '0' });
    if (it.t === 'text') {
      const s = it.style || {};
      const setS = (k) => (v, live) => { it.style = Object.assign({}, it.style, { [k]: v }); E.draw(); if (!live) E.commit(); };
      add('Typography', 'font', 'Font', 'select', s.font || '', setS('font'), { opts: NFONTS, wide: true, resettable: false });
      add('Typography', 'size', 'Font Size', 'num', s.size || 32, setS('size'), { unit: 'px', resettable: false });
      add('Typography', 'weight', 'Weight', 'select', s.weight || 600, setS('weight'), { opts: [[400, 'Regular'], [500, 'Medium'], [600, 'SemiBold'], [700, 'Bold'], [800, 'ExtraBold']], resettable: false });
      add('Typography', 'ls', 'Letter Spacing', 'num', s.ls || 0, setS('ls'), { unit: 'px', step: 0.1, resettable: false });
      add('Typography', 'lh', 'Line Height', 'num', s.lh || 1.3, setS('lh'), { unit: '', step: 0.1, resettable: false });
      add('Typography', 'color', 'Color', 'color', s.color || '#ffffff', setS('color'), { wide: true, resettable: false });
      add('Typography', 'align', 'Text Align', 'icons', s.align || 'left', setS('align'), { opts: TALIGN.slice(0, 3), resettable: false });
    }
    if (it.t === 'comp') compFields(it, add);
    if (it.t === 'chart') chartFields(it.chart || {}, (patch) => { it.chart = { ...it.chart, ...patch }; E.draw(); E.commit(); }, add);
    if (it.t === 'rect') {
      const s = it.style || {};
      const setS = (k) => (v, live) => { it.style = Object.assign({}, it.style, { [k]: v }); E.draw(); if (!live) E.commit(); };
      add('Background', 'fill', 'Fill', 'color', s.fill || '', setS('fill'), { wide: true, resettable: false });
      add('Borders', 'radius', 'Radius', 'num', s.radius || 0, setS('radius'), { unit: 'px', resettable: false });
      add('Borders', 'stroke', 'Width', 'num', s.stroke || 0, setS('stroke'), { unit: 'px', resettable: false });
      add('Borders', 'strokeColor', 'Border Color', 'color', s.strokeColor || '#2c3040', setS('strokeColor'), { wide: true, resettable: false });
    } else {
      add('Background', 'bg', 'Background', 'color', fx.bg || '', setFx('bg'), { wide: true, changed: !!fx.bg, ph: '없음' });
      add('Borders', 'radius', 'Radius', 'num', fx.radius || '', setFx('radius'), { unit: 'px', changed: !!+fx.radius, ph: '0' });
      add('Borders', 'border', 'Width', 'num', fx.border || '', setFx('border'), { unit: 'px', changed: !!+fx.border, ph: '0' });
      add('Borders', 'borderColor', 'Border Color', 'color', fx.borderColor || '#7c6cf0', setFx('borderColor'), { wide: true, changed: !!fx.borderColor });
    }
    add('Effects', 'opacity', 'Opacity', 'range', fx.opacity == null || fx.opacity === '' ? 100 : fx.opacity, setFx('opacity'), { min: 0, max: 100, unit: '%', wide: true, changed: fx.opacity != null && +fx.opacity !== 100 });
    add('Effects', 'shadow', 'Shadow', 'select', fx.shadow || '', setFx('shadow'), { opts: [['', '없음'], ['sm', '약하게'], ['md', '보통'], ['lg', '강하게'], ['glow', '빛 번짐']], changed: !!fx.shadow });
    add('Effects', 'blur', 'Blur', 'num', fx.blur || '', setFx('blur'), { unit: 'px', changed: !!+fx.blur, ph: '0' });
    return F;
  }
  const shortPx = (v) => { const m = /^(-?[\d.]+)px$/.exec(v || ''); return m ? String(Math.round(+m[1] * 10) / 10) : (v || 'auto'); };
  /* 끄는 동안엔 X · Y · W · H 칸만 고친다 */
  function syncGeom() {
    const t = target();
    if (t.kind !== 'item') return;
    const g = E.geoOf(t.it);
    ['x', 'y', 'w', 'h'].forEach((k) => { const inp = right.querySelector('[data-f="' + k + '"]'); if (inp && inp !== document.activeElement) inp.value = Math.round(g[k]); });
  }

  /* Properties — 이름 · 잠금 · 출처 · 안쪽 글자 */
  function renderProps(body, t) {
    if (t.kind === 'none' || t.kind === 'multi') {
      const g = E.page;
      body.innerHTML = selectionHead(t) + `<div class="gs-props pad">
        <label class="gs-f wide"><span class="gs-fl">화면 이름</span><input type="text" id="gsPgName" value="${esc(g.name)}" maxlength="60"></label>
        <label class="gs-f wide"><span class="gs-fl">이 화면 바탕색${g.bg ? ' <button class="gs-x" id="gsPgBgR">✕</button>' : ''}</span><span class="gs-color sm"><input type="color" id="gsPgBg" value="${toHex(g.bg || E.P.globals.canvasBg || (E.P.theme === 'light' ? '#f3f5f9' : '#0b0d14'))}"><input type="text" value="${esc(g.bg || '글로벌 값')}" disabled></span></label>
        <div class="gs-f wide"><span class="gs-fl">캔버스 크기</span><b>${E.W} × ${E.H}</b></div>
        <div class="gs-f wide"><span class="gs-fl">블록</span><b>${g.items.length}개 · 피드백 ${g.pins.length}개</b></div></div>`;
      bindSelAct(body);
      $('#gsPgName', body).onchange = (e) => { g.name = e.target.value.trim() || '화면'; E.commit({ noThumb: true }); };
      $('#gsPgBg', body).onchange = (e) => { g.bg = e.target.value; E.draw(); E.commit(); renderRight(); };
      const r = $('#gsPgBgR', body); if (r) r.onclick = (e) => { e.preventDefault(); g.bg = null; E.draw(); E.commit(); renderRight(); };
      return;
    }
    if (t.kind === 'node') {
      const it = t.it, el = t.el;
      const ed = it.edits || {};
      body.innerHTML = selectionHead(t) + `<div class="gs-props pad">
        <div class="gs-f wide"><span class="gs-fl">요소 이름</span><b>${esc(E.nodeName(el))}</b></div>
        <div class="gs-f wide"><span class="gs-fl">노드 id</span><code>${esc(t.nid)}</code></div>
        <div class="gs-f wide"><span class="gs-fl">이 블록에서 고친 것</span><b>글자 ${Object.keys(ed.text || {}).length} · 숨김 ${(ed.hide || []).length} · 스타일 ${Object.keys(ed.style || {}).length}</b></div>
        <button class="gs-btn wide" id="gsNReset">이 요소 원래대로</button></div>`;
      bindSelAct(body);
      $('#gsNReset', body).onclick = () => E.resetNode(it, t.nid);
      return;
    }
    const it = t.it, s = it.t === 'stock' ? ST().get(it.ref) : null;
    const ed = it.edits || {};
    const n = Object.keys(ed.text || {}).length + (ed.hide || []).length + Object.keys(ed.style || {}).length + Object.keys(it.molecules || {}).length + Object.keys(it.panelStyles || {}).length + (it.panelStyle ? 1 : 0);
    body.innerHTML = selectionHead(t) + `<div class="gs-props pad">
      <label class="gs-f wide"><span class="gs-fl">이름</span><input type="text" id="gsIName" value="${esc(it.name || '')}" placeholder="${esc(s ? s.name : E.itemName(it))}"></label>
      ${s ? `<div class="gs-f wide"><span class="gs-fl">출처</span><b>${esc(ST().LIB_NAMES[s.lib] || '')} · ${esc(Object.fromEntries(ST().CATS)[s.cat] || '')}</b></div>` : ''}
      <div class="gs-row"><label class="gs-chk"><input type="checkbox" id="gsILock"${it.lock ? ' checked' : ''}> 잠금</label><label class="gs-chk"><input type="checkbox" id="gsIHide"${it.hide ? ' checked' : ''}> 숨김</label></div>
      ${s ? `<button class="gs-btn wide primary" id="gsIInner">안쪽 요소 고치기 <small>두 번 누르기</small></button>` : ''}
      ${n ? `<p class="gs-note">안쪽에서 고친 것 ${n}곳 <button class="gs-link" id="gsIReset">모두 원래대로</button></p>` : ''}
      ${it.nw && (it.w !== it.nw || it.h !== it.nh) ? '<button class="gs-btn wide" id="gsINat">원래 크기로</button>' : ''}
      <div class="gs-row"><button class="gs-btn" id="gsIFront">맨 앞으로</button><button class="gs-btn" id="gsIBack">맨 뒤로</button></div>
      <div class="gs-row"><button class="gs-btn" id="gsIDup">복제</button><button class="gs-btn danger" id="gsIDel">삭제</button></div></div>`;
    $('#gsIName', body).onchange = (e) => { it.name = e.target.value.trim() || undefined; E.commit({ noThumb: true }); E.drawSel(); };
    $('#gsILock', body).onchange = (e) => { it.lock = e.target.checked; E.draw(); E.commit(); };
    $('#gsIHide', body).onchange = (e) => { it.hide = e.target.checked; E.draw(); E.commit(); };
    const inn = $('#gsIInner', body); if (inn) inn.onclick = () => E.enterInner(it.id, null);
    const rs = $('#gsIReset', body); if (rs) rs.onclick = () => { it.edits = {}; delete it.molecules; delete it.panelStyles; delete it.panelStyle; E.draw(); E.commit(); };
    const nt = $('#gsINat', body); if (nt) nt.onclick = () => { it.w = it.nw; it.h = it.nh; E.draw(); E.commit(); };
    $('#gsIFront', body).onclick = () => E.zorder('top');
    $('#gsIBack', body).onclick = () => E.zorder('bottom');
    $('#gsIDup', body).onclick = () => E.duplicate();
    $('#gsIDel', body).onclick = () => E.removeSel();
  }

  function docs() {
    const d = document.createElement('div');
    d.className = 'gs-modal';
    d.innerHTML = `<div class="gs-dlg"><h3>사용법</h3><ul class="gs-docs">
      <li><b>블록(＋)</b> — 템플릿 화면 · 패널 · 차트 · 이벤트 · 부품 · 아이콘을 끌어 놓거나 누르기. <b>화면</b> 블록은 템플릿 한 장이 통째로 깔려요(잠금).</li>
      <li><b>고치기</b> — 누르면 선택, 끌어서 옮기기(맞춤선에 붙음, Alt 로 끔), 손잡이로 크기, 화살표로 1px(Shift 10px).</li>
      <li><b>안쪽 편집</b> — 템플릿을 두 번 누르면 안의 요소를 고르고, 오른쪽 <b>스타일</b> 에서 크기 · 여백 · 글자 · 배경 · 테두리 · 효과를 바꿔요. 글자는 두 번 눌러 그 자리에서, Delete 로 숨기기.</li>
      <li><b>글로벌 스타일</b> — Primary · Secondary · Success · Warning · Error 색과 다크/라이트 · 글꼴을 모든 화면에 한 번에. 로고에서 색 뽑기도 돼요.</li>
      <li><b>페이지 & 레이어</b> — 화면 목록과 레이어 트리(템플릿 안쪽 요소까지). 눈 아이콘으로 숨기기.</li>
      <li><b>피드백</b> — C 를 누르고 캔버스를 누르면 번호 핀 + 메모. 미리보기(F5) 중 E 를 누르면 그 화면으로 돌아와 바로 고쳐요.</li>
      <li><b>단축키</b> — Ctrl+Z/Y · Ctrl+C/V/X/D · Ctrl+A · Ctrl+]/[ · Ctrl+0 맞춤 · Ctrl+S · Esc</li></ul>
      <div class="gs-row"><span class="gs-sp"></span><button class="gs-btn primary" data-close>닫기</button></div></div>`;
    document.body.appendChild(d);
    const close = () => d.remove();
    d.querySelector('[data-close]').onclick = close;
    d.addEventListener('click', (e) => { if (e.target === d) close(); });
  }

  return { mount, docs, drawAiBoard, aiEmpty, aiSend: (t) => aiSend(t), setLeft: (p) => setLeft(p), resetReplace, repKindOf: (t) => repKind(t), stockKind, REC, isColBlock: colBlock, refresh: () => renderLeft('change') };
})();
