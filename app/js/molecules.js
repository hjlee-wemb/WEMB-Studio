/* 패널 안에서 바꿀 수 있는 차트와 분자. 패널과 원래 요소의 배치는 그대로 둔다. */
window.WEMB2 = window.WEMB2 || {};
WEMB2.molecules = WEMB2.molecules || {};
WEMB2.molecules.content = (function () {
  const S = () => WEMB2.stock;
  const CHART_ID = 'molecule-chart:';
  const NODE = '[data-node-id]';
  const HOSTS = /^(div|section|article|aside|header|footer|main|td|th|li|a|button|label)$/;   /* 메뉴 항목은 <a> · <li> 인 화면이 있다 */
  const STANDARD_CHART = '.chart, .pchart, .donut-wrap';
  const CHART_NAME = /(?:^|[\s/_.-])(?:chart|graph|donut|doughnut|gauge)(?:$|[\s/_.-])|차트|그래프|게이지|도넛/;
  const CHART_FAMILIES = [
    ['donut', /donut|doughnut|\bpie\b|도넛|원형/],
    ['gauge', /gauge|meter|게이지/],
    ['bar', /\bbar\b|\bcolumn\b|막대/],
    ['area', /\barea\b|영역/],
    ['line', /\bline\b|trend|sparkline|꺾은선|추이/],
  ];
  const MOLECULE_NAMES = {
    'section-heading': /^(?:(?:section )?heading|title(?: bar| group)?)$/,
    'data-row': /^(?:(?:data|table|event|alarm) row|row)$/,
    'status-item': /^(?:status item|status row)$/,
    'label-value': /^(?:label value|label and value|field)$/,
    metric: /^(?:metric|measurement)$/,
    'navigation-item': /^(?:nav item|menu item)$/,
    'legend-item': /^legend item$/,
    'search-field': /^search(?: field)?$/,
  };
  /* 레이어 이름으로 분자 종류 알아보기 — 카탈로그에는 화면마다 대표 하나만 실려 있어서, 같은 화면의 다른 카드 · 행 · 메뉴는
     못 알아봤다(표준 2D 는 차트만, 전력설비 화면은 글자 74개 중 6개). 이름의 카테고리('/' 앞, '(Selected)' 같은 상태 접미사 뗌)와
     WEMB 표준 화면의 클래스 이름(Kpi · Rowline · Logrow …)으로 본다. 카탈로그에 후보가 있는 종류만 — 후보 없는 종류로 알아보면 왼쪽이 빈다. */
  const CATEGORY_ROLES = [
    ['metric', /^(?:metric|kpi|kpi card|mini|stat|measurement)$/],
    ['status-count', /^(?:count|status count|counter)$/],
    ['data-row', /^(?:row|rowline|logrow|log row|hrow|prow|event row|data row|alarm row)$/],
    ['label-value', /^(?:field|pair|label value|key value)$/],
    ['navigation-item', /^(?:nav item|menu item|tab|tabs|option|tree item|sub item|floor item)$/],
    ['section-heading', /^(?:title|title bar|title group|heading|widget title|ph)$/],
    ['legend-item', /^(?:legend item|threshold item)$/],
    ['status-item', /^(?:item|status|status item|meta item|sop item|chip|badge|tag)$/],
    ['action', /^(?:button|btn|action button)$/],
    ['timestamp', /^(?:timestamp|clock)$/],
    ['search-field', /^(?:search|search bar|search field)$/],
    ['brand-label', /^brand$/],
    ['topology-node', /^(?:node|node group|device row|callout)$/],
    ['resource-gauge', /^(?:gauge|meter)$/],
    ['dock-status', /^(?:dock|dock slot)$/],
    ['toggle', /^(?:toggle|switch|auto toggle)$/],
    ['process-node', /^process node$/],
    ['progress-stage', /^(?:stage|step|progress stage)$/],
  ];
  /* 묶음 — 여기에 닿으면 그 바깥은 분자가 아니다(화면 · 패널 · 목록 · 표 · 범례 · 막대) */
  const BOUNDARY = /^(?:screen|popup|panel|widget|section|card|table|tbody|thead|list|plist|loglist|kpis|legend|items|toolbar|header|header bar|nav bar|menu|side bar|sidebar|side menu|column|columns|widget row|kpi row|chart row|body|ui|tree|drops|symbols|navbtns|loghead|counts)$/;
  /* WEMB 표준 DT 화면은 클래스 이름(dt-ti · dt-tr …)이 레이어 이름이 되어 'Dt Ti' 같은 줄임말이다 — 트리 줄 · 표 행 · 단추 … */
  const DT_ROLES = {
    ti: 'navigation-item', di: 'navigation-item', drop: 'navigation-item', navbtn: 'navigation-item', tabs: 'navigation-item',
    tr: 'data-row', sym: 'action', abtn: 'action', chip: 'action', cnt: 'status-count', tag: 'status-item',
    search: 'search-field', cardhead: 'section-heading', clock: 'timestamp', brand: 'brand-label',
  };
  /* 이름으로 못 알아본 것 — 같은 모양 형제가 되풀이되는 작은 묶음(아이콘 + 글자, 라벨 + 값처럼 두 요소 이상)은 분자로 본다.
     종류는 자기 · 바깥 이름과 클래스의 낱말로 정한다. 표 칸 하나 · 글자 하나는 원자라 뺀다 */
  const CONTEXT_ROLES = [
    ['legend-item', /legend|범례/],
    ['navigation-item', /tree|nav|menu|tab|lnb|gnb|side|drop|option|floor|트리|메뉴/],
    ['data-row', /row|log|event|alarm|list|table|목록|이벤트|알람/],
    ['status-count', /count|cnt|건수/],
    ['metric', /kpi|metric|stat|summary|지표/],
    ['action', /btn|button|action|버튼/],
  ];
  const NAV_WORDS = /(?:^|[\s_-])(?:nav|menu|tabs?|gnb|lnb)(?:$|[\s_-])|메뉴/;
  /* 표 행 안의 칸 · 값은 행이 한 분자다 */
  const ROW_TAKES = new Set(['metric', 'label-value', 'status-item', 'status-count']);
  /* 같은 종류 후보가 모자랄 때 뒤에 붙이는 비슷한 종류 */
  const NEAR = {
    metric: ['status-count', 'label-value'], 'status-count': ['metric'], 'data-row': ['status-item', 'label-value'],
    'label-value': ['status-item', 'metric'], 'status-item': ['label-value', 'status-count'], 'legend-item': ['status-item'],
    'navigation-item': ['action', 'toggle'], toggle: ['navigation-item', 'action'], action: ['navigation-item', 'toggle'],
    'topology-node': ['topology-label', 'topology-symbol'], 'topology-label': ['topology-node'], 'topology-symbol': ['topology-node'],
    'resource-gauge': ['metric'], 'dock-status': ['status-item'], 'process-node': ['topology-node'], 'progress-stage': ['process-node'],
  };
  /* 헤더 — 판 폭을 가로지르는 맨 위 막대. 화면 통째 안에서는 헤더 하나가 바꿀 단위(후보 = 라이브러리의 헤더 블록) */
  const HEADER_NAME = /^(?:header|header bar|hdr|gnb|top bar|topbar|app bar|appbar|global header|헤더)$/;
  const HEADER_ITEM = (i) => i.cat === 'panel' && i.w >= 1500 && i.h >= 24 && i.h <= 140 && i.w / Math.max(1, i.h) >= 12 &&
    /헤더|header|gnb|메뉴 바/i.test(i.name) && !/kpi|타임라인|필터|표(?!준)|목록|이벤트|카드/i.test(i.name);
  function isHeader(el, named) {
    if (!HEADER_NAME.test(categoryOf(named))) return false;
    const inner = el.closest('.v2-inner');
    if (!inner || el.offsetWidth < inner.offsetWidth * 0.6 || el.offsetHeight < 24 || el.offsetHeight > 160) return false;
    /* 맨 위에 있어야 — 패널 · 이벤트 표 안의 'Header'(머리줄)는 헤더가 아니다 */
    const ib = inner.getBoundingClientRect(), z = ib.height / (inner.offsetHeight || 1) || 1;
    return (el.getBoundingClientRect().top - ib.top) / z <= inner.offsetHeight * 0.08;
  }
  const categoryOf = (named) => named.split('/')[0].replace(/\s*\(.*$/, '').trim().replace(/^dt /, '');
  function roleByCategory(el, named) {
    if (!named || el.closest('thead')) return null;
    const cat = categoryOf(named);
    if (/^dt /.test(named) && DT_ROLES[cat]) return DT_ROLES[cat];
    const hit = CATEGORY_ROLES.find(([, re]) => re.test(cat));
    if (!hit) return null;
    if (hit[0] === 'status-item' && cat === 'item') {
      for (let a = el.parentElement, k = 0; a && k < 3; a = a.parentElement) {
        const n = nameOf(a);
        if (!n) continue;
        if (/legend/.test(n)) return 'legend-item';
        k++;
      }
    }
    return hit[0];
  }
  const sigOf = (el) => el.localName + '|' + (categoryOf(nameOf(el)) || (el.getAttribute('class') || '').split(/\s+/)[0] || '').replace(/[\s_-]*\d+$/, '');
  function repeatedRole(el) {
    const inner = el.closest('.v2-inner'), parent = el.parentElement;
    if (!inner || !parent || /^(td|th)$/.test(el.localName) || el.closest('thead')) return null;
    if (el.offsetHeight > 120 || el.offsetWidth > 640) return null;   /* 패널 · 카드처럼 큰 묶음은 아니다 */
    const parts = el.querySelectorAll(NODE).length;
    if (parts > 16) return null;
    /* 글자 하나짜리 — 보통은 원자지만, 메뉴(nav · menu · tab) 안에서 되풀이되는 링크 · 단추는 메뉴 항목(헤더 메뉴 'Overview' 같은 <a>) */
    const single = parts < 2 && el.children.length < 2;
    const words1 = (a) => ' ' + nameOf(a) + ' ' + (a.getAttribute('class') || '').toLowerCase() + ' ' + a.localName;
    if (single && !/^(a|li|button)$/.test(el.localName) && !NAV_WORDS.test(words1(parent))) return null;
    const sig = sigOf(el);
    if (![...parent.children].some((c) => c !== el && sigOf(c) === sig)) return null;
    let words = '';
    for (let a = el, k = 0; a && a !== inner && k < 4; a = a.parentElement, k++) words += words1(a);
    const hit = CONTEXT_ROLES.find(([, re]) => re.test(words));
    if (single) return hit && hit[0] === 'navigation-item' ? hit[0] : null;
    return hit ? hit[0] : 'status-item';
  }
  const kindOfChart = (type) => type === 'hbar' ? 'bar' : type;
  const nameOf = (el) => (el.getAttribute('data-name') || '').toLowerCase().replace(/[-_]/g, ' ').trim();
  const sourceOf = (it) => it.t === 'stock' ? S().get(it.ref) : null;
  const authoredChart = (it) => (it.t === 'comp' && it.kind === 'chart' && it.data?.chart) || it.fill?.d?.chart;
  const findNode = (host, nid) => host.querySelector(WEMB2.render.sel(nid));
  let catalog;

  function sourceNodes(px, nid) {
    if (!catalog) {
      catalog = new Map();
      S().ITEMS.filter((it) => it.cat === 'chart' || it.cat === 'molecule').forEach((it) => {
        const key = it.px + '|' + it.nid;
        if (!catalog.has(key)) catalog.set(key, []);
        catalog.get(key).push(it);
      });
    }
    return catalog.get(px + '|' + nid.replace(/~\d+$/, '')) || [];
  }

  function visible(el) {
    const box = el.getBoundingClientRect();
    return box.width > 0 && box.height > 0 && getComputedStyle(el).visibility === 'visible';
  }

  function chartFamily(el, name, type) {
    if (type) return kindOfChart(type);
    const family = CHART_FAMILIES.find(([, pattern]) => pattern.test(name));
    if (family) return family[0];
    if (el.querySelector('.donut-svg, [data-live-donut]')) return 'donut';
    const graphic = el.querySelector('svg');
    if (graphic?.querySelector('[data-live-bar], rect:not([fill="none"])')) return 'bar';
    if (graphic?.querySelector('[data-live-line], polyline, path')) return 'line';
    return 'chart';
  }

  function describe(it, el, stock) {
    const nid = el.getAttribute('data-node-id');
    if (!nid || !HOSTS.test(el.localName) || !visible(el) || el.closest('.v2-molecule-original, .v2-molecule-layer')) return null;
    const existing = it.molecules?.[nid];
    if (existing) return { it, nid, role: existing.role, family: existing.family, el };
    const sources = stock?.px ? sourceNodes(stock.px, nid) : [];
    const named = nameOf(el);
    const chart = sources.find((s) => s.cat === 'chart');
    const native = it.t === 'comp' && it.kind === 'chart' && nid === it.id + ':chart';
    const standard = stock?.lib === 'standard' && el.matches(STANDARD_CHART);
    const shaped = CHART_NAME.test(named) && !/title|legend|axis|tick|toolbar|container|panel|header|제목|범례|축/.test(named) && (el.offsetWidth >= 80 && el.offsetHeight >= 50);
    if (chart || native || standard || shaped) {
      const family = chartFamily(el, [named, chart?.name, el.getAttribute('class')].join(' ').toLowerCase().replace(/[-_]/g, ' '), native && it.data?.chart?.type);
      return { it, nid, role: 'chart', family, el };
    }
    if (isHeader(el, named)) return { it, nid, role: 'header', family: 'header', el };
    const exact = sources.find((s) => s.cat === 'molecule');
    const role = exact?.role || Object.keys(MOLECULE_NAMES).find((key) => MOLECULE_NAMES[key].test(named)) || roleByCategory(el, named) || repeatedRole(el);
    return role ? { it, nid, role, family: role, el } : null;
  }

  function itemHost(E, it) {
    return E.els.board.querySelector('.v2-item[data-id="' + CSS.escape(it.id) + '"] > .v2-inner');
  }

  /* 누른 자리의 분자 — 누른 요소에서 위로 올라가며 찾는다. 차트면 바로 그것.
     분자는 같은 종류면 바깥으로 넓히고(값 → 지표 카드), 표 행은 안의 칸 · 값을 품는다.
     다른 종류 · 묶음(패널 · 목록 · 표 · 범례) · 블록 대부분을 덮는 것에 닿으면 멈춘다 — 글자를 눌러도 그 글자를 감싼 분자 하나 */
  function locate(E, it, node) {
    if (!it || !['stock', 'comp'].includes(it.t)) return null;
    const inner = itemHost(E, it);
    if (!inner) return null;
    let el = typeof node === 'string' ? findNode(inner, node) : node?.nodeType === Node.TEXT_NODE ? node.parentElement : node;
    const stock = sourceOf(it);
    const layer = el?.closest('.v2-molecule-layer');
    if (layer && inner.contains(layer)) return describe(it, layer.parentElement, stock);
    const limit = inner.offsetWidth * inner.offsetHeight * 0.6;
    let best = null;
    while (el && el !== inner && inner.contains(el)) {
      const named = nameOf(el);
      /* 묶음에 닿으면 멈춘다 — 헤더 막대는 묶음이지만 안쪽 분자(메뉴 · 시계)가 아닌 곳을 눌렀으면 헤더 통째 */
      if (BOUNDARY.test(categoryOf(named))) { if (!best && isHeader(el, named)) return describe(it, el, stock); break; }
      const target = describe(it, el, stock);
      if (target?.role === 'chart') return target;
      if (target) {
        if (el.offsetWidth * el.offsetHeight > limit) break;
        if (!best || target.role === best.role || (target.role === 'data-row' && ROW_TAKES.has(best.role))) best = target;
        else break;
      }
      el = el.parentElement;
    }
    return best;
  }

  function targets(E, scope) {
    const { role, family } = scope;
    /* '이것만' — 고른 분자 하나(블록 교체처럼 같은 자리 · 같은 크기로) */
    if (scope.one && scope.id && scope.nid) {
      const it = E.items.find((x) => x.id === scope.id);
      const inner = it && itemHost(E, it);
      const el = inner && findNode(inner, scope.nid);
      const target = el && describe(it, el, sourceOf(it));
      return target ? [target] : [];
    }
    const found = [];
    E.items.forEach((it) => {
      if (it.hide || !['stock', 'comp'].includes(it.t)) return;
      const inner = itemHost(E, it);
      if (!inner) return;
      const stock = sourceOf(it);
      inner.querySelectorAll(NODE).forEach((el) => {
        const target = describe(it, el, stock);
        if (target?.role !== role || (family && target.family !== family)) return;
        if (found.some((old) => old.it === it && (old.nid === target.nid || old.el.contains(el)))) return;
        found.push(target);
      });
    });
    return found;
  }

  function candidates(role, opts) {
    if (role === 'chart') {
      return WEMB2.charts.TYPES.map(([type, name]) => ({ id: CHART_ID + type, name, cat: 'chart', role: 'chart', chartType: type, w: 640, h: 360 }))
        .concat(S().ITEMS.filter((it) => it.cat === 'chart'));
    }
    /* 같은 종류 먼저, 그 안에서는 고른 자리와 비율이 가까운 것 · 같은 템플릿 것부터. 뒤에 비슷한 종류 */
    const ar = opts && opts.w && opts.h ? opts.w / opts.h : 0, lib = opts && opts.lib;
    const score = (it) => (ar ? Math.abs(Math.log(it.w / Math.max(1, it.h) / ar)) : 0) - (lib && it.lib === lib ? 0.4 : 0);
    if (role === 'header') return S().ITEMS.filter(HEADER_ITEM).sort((x, y) => score(x) - score(y));
    const of = (r) => S().ITEMS.filter((it) => it.cat === 'molecule' && it.role === r).sort((x, y) => score(x) - score(y));
    return of(role).concat(...(NEAR[role] || []).map(of));
  }

  function paletteItem(it, stock) {
    return { t: 'stock', ref: stock.id, paletteLib: it.paletteLib || sourceOf(it)?.lib };
  }

  function assets(it) {
    const refs = new Set(Object.values(it.molecules || {}).map((value) => value.ref));
    return [...refs].map(S().get).filter(Boolean);
  }

  function paletteItems(it) {
    return assets(it).map((stock) => paletteItem(it, stock));
  }
  function chartData(it, nid) {
    const value = it.molecules?.[nid];
    if (!value?.chart) return null;
    const authored = !value.edited && authoredChart(it);
    return authored ? { ...authored, type: value.chart.type, title: value.chart.title } : value.chart;
  }
  function setChart(it, nid, patch) {
    const chart = chartData(it, nid);
    if (!chart) return;
    it.molecules[nid] = { ...it.molecules[nid], edited: true, chart: { ...chart, ...patch } };
  }

  async function apply(E, kind, sid, isCurrent = () => true) {
    const candidate = candidates(kind.role).find((it) => it.id === sid);
    if (!candidate || !E.P) return 0;
    const project = E.P, page = E.page;
    if (!candidate.chartType) {
      await S().ready(candidate);
      if (E.P !== project || E.page !== page || !isCurrent() || !S().render(candidate, project.theme)) return 0;
    }
    if (!isCurrent()) return 0;
    let count = 0;
    targets(E, kind).forEach(({ it, nid, role, family, el }) => {
      const old = it.molecules?.[nid];
      if (old?.ref === sid && (!candidate.chartType || old.chart?.type === candidate.chartType)) return;
      const value = { ref: sid, role, family, w: el.clientWidth || el.offsetWidth, h: el.clientHeight || el.offsetHeight, position: old?.position || getComputedStyle(el).position };
      if (candidate.chartType) {
        const chart = chartData(it, nid) || authoredChart(it) || WEMB2.charts.sample(candidate.chartType, '');
        value.chart = { ...chart, type: candidate.chartType, title: '' };
        if (old?.edited) value.edited = true;
      }
      it.molecules = { ...it.molecules, [nid]: value };
      count++;
    });
    if (count) { E.draw(); E.commit(); }
    return count;
  }

  /* 가져온 글자의 id 에 교체 자리와 후보를 담아 기존 글자 및 다른 후보와 편집 기록을 구분한다. */
  function markDonorText(layer, hostId, ref) {
    const prefix = 'molecule-text:' + encodeURIComponent(hostId) + ':' + encodeURIComponent(ref) + ':';
    const nodes = [...layer.querySelectorAll(NODE)];
    const textNodes = nodes.filter((node) => node instanceof HTMLElement && node.textContent.trim() &&
      !node.querySelector(NODE + ', svg, img, canvas, video, input, textarea, select'));
    const counts = new Map();
    textNodes.forEach((node) => {
      const sourceId = node.getAttribute('data-node-id');
      const count = counts.get(sourceId) || 0;
      counts.set(sourceId, count + 1);
      node.setAttribute('data-node-id', prefix + encodeURIComponent(sourceId) + (count ? ':' + count : ''));
      node.setAttribute('data-molecule-text', '');
      node.style.pointerEvents = 'auto';
    });
    nodes.forEach((node) => { if (!node.hasAttribute('data-molecule-text')) node.removeAttribute('data-node-id'); });
    return textNodes.length > 0;
  }

  function appendContent(host, it, theme, value) {
    const layer = document.createElement('div');
    layer.className = 'v2-molecule-layer';
    layer.style.cssText = 'position:absolute;inset:0;display:grid;place-items:center;overflow:hidden;pointer-events:none;container-type:size;';
    const w = host.clientWidth || value.w || 1, h = host.clientHeight || value.h || 1;
    let editable = false;
    if (value.chart) {
      const accents = WEMB2.tint.accents(WEMB2.editor?.P, it.paletteLib || sourceOf(it)?.lib);
      const chart = chartData(it, host.getAttribute('data-node-id'));
      layer.innerHTML = WEMB2.charts.svg(chart, w, h, theme, accents);
      layer.firstElementChild.style.cssText = 'display:block;width:100%;height:100%;';
    } else {
      const stock = S().get(value.ref);
      if (!stock) return;
      layer.innerHTML = S().render(stock, theme);
      const source = layer.firstElementChild;
      if (!source) return;
      const palette = WEMB2.tint.blockPalette(paletteItem(it, stock));
      WEMB2.tint.paintBlock(layer, layer, palette);
      if (value.role === 'chart') layer.querySelectorAll(NODE).forEach((node) => node.removeAttribute('data-node-id'));
      else editable = markDonorText(layer, host.getAttribute('data-node-id'), value.ref);
      /* 자리 맞춤 — assets.css 가 .mol-asset 뿌리를 position:relative !important 로 흐름 안에 두므로 absolute + translate(-50%) 는 먹지 않고
         가운데에서 반만큼 왼쪽 위로 밀려 칸 밖으로 잘렸다(패널 제목 교체). 흐름(flex) 안에서 원래 내용이 놓였던 쪽에 붙이고,
         크기는 칸(안쪽 여백 뺀 곳)에 들어가되 원래 글자 크기를 넘지 않게 — 작은 제목 분자가 칸을 채우려 두세 배로 커지지 않는다 */
      fitLayer(host, layer, source, stock, w, h);
    }
    if ((getComputedStyle(host).position || value.position || 'static') === 'static') host.style.position = 'relative';
    [...host.childNodes].forEach((node) => {
      if (node.nodeType === Node.ELEMENT_NODE && node.classList.contains('v2-molecule-layer')) { node.remove(); return; }
      if (node.nodeType === Node.TEXT_NODE && node.textContent.trim()) {
        const text = document.createElement('span');
        node.replaceWith(text);
        text.appendChild(node);
        node = text;
      }
      if (node.nodeType !== Node.ELEMENT_NODE) return;
      node.classList.add('v2-molecule-original');
      node.style.setProperty('visibility', 'hidden', 'important');
    });
    host.appendChild(layer);
    if (layer.__fit) layer.__fit();
    if (editable) return layer;
  }

  /* 글자가 든 요소 중 가장 큰 글자 크기(px) — 원래 내용과 후보의 글자 크기를 맞추는 기준 */
  function largestFont(nodes) {
    let max = 0;
    nodes.forEach((root) => {
      [root, ...root.querySelectorAll('*')].forEach((el) => {
        if (![...el.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && n.textContent.trim())) return;
        const size = parseFloat(getComputedStyle(el).fontSize);
        if (size > max) max = size;
      });
    });
    return max;
  }

  /* 원래 내용이 칸 안에서 어느 쪽에 붙어 있었는지 — 왼쪽 · 가운데 · 오른쪽 */
  function sideOf(host, originals) {
    const hb = host.getBoundingClientRect();
    const boxes = originals.map((el) => el.getBoundingClientRect()).filter((b) => b.width > 0 && b.height > 0);
    if (!hb.width || !boxes.length) return 'center';
    let left = Math.min(...boxes.map((b) => b.left)) - hb.left;
    let right = hb.right - Math.max(...boxes.map((b) => b.right));
    /* 내용이 칸을 거의 채우면(왼쪽 제목 + 오른쪽 도구, 표 행) 첫 요소가 놓인 쪽 */
    if (left + right < hb.width * 0.2) { left = boxes[0].left - hb.left; right = hb.right - boxes[0].right; }
    const free = Math.max(1, left + right);
    if (Math.abs(left - right) <= free * 0.2) return 'center';
    return left < right ? 'left' : 'right';
  }

  function fitLayer(host, layer, source, stock, w0, h0) {
    layer.style.display = 'flex';
    layer.style.alignItems = 'center';
    layer.style.boxSizing = 'border-box';
    ['position', 'inset', 'margin', 'translate'].forEach((p) => source.style.removeProperty(p));
    source.style.setProperty('position', 'relative', 'important');
    source.style.setProperty('flex', '0 0 auto', 'important');
    source.style.setProperty('margin', '0', 'important');
    /* 붙이고 나서(크기 · 글자 크기를 잴 수 있을 때) 정한다 */
    layer.__fit = () => {
      delete layer.__fit;
      const cs = getComputedStyle(host);
      /* 좌우는 원래 안쪽 여백을 지키고(제목이 원래처럼 왼쪽 여백에서 시작), 위아래는 칸 높이 전체 — 제목 바처럼 제 여백을 가진 후보가 너무 작아지지 않게 */
      layer.style.padding = '0 ' + cs.paddingRight + ' 0 ' + cs.paddingLeft;
      const originals = [...host.children].filter((el) => el !== layer && el.classList.contains('v2-molecule-original'));
      const side = sideOf(host, originals);
      layer.style.justifyContent = side === 'left' ? 'flex-start' : side === 'right' ? 'flex-end' : 'center';
      source.style.transformOrigin = (side === 'left' ? 'left' : side === 'right' ? 'right' : 'center') + ' center';
      const was = largestFont(originals), now = largestFont([source]);
      const font = was && now ? Math.min(2, Math.max(0.5, was / now)) : 0;
      const pad = (k) => parseFloat(cs[k]) || 0;
      const innerW = Math.max(1, (layer.clientWidth || w0) - pad('paddingLeft') - pad('paddingRight'));
      const innerH = Math.max(1, layer.clientHeight || h0);
      /* 뿌리 상자보다 넓게 삐져나온 글자(브랜드 등)까지 넣어 잰다 */
      const natW = Math.max(stock.w, source.scrollWidth || 0), natH = Math.max(stock.h, source.scrollHeight || 0);
      const fit = Math.min(innerW / natW, innerH / natH);
      source.style.transform = 'scale(' + (font ? Math.min(fit, font) : fit) + ')';
      /* 칸 크기가 바뀌어도(반응형) 칸 안에 들어가게 — 컨테이너 단위로 다시 */
      const live = 'scale(min(calc(100cqw / ' + natW + 'px), calc(100cqh / ' + natH + 'px)' + (font ? ', ' + font : '') + '))';
      if (CSS.supports('transform', live)) source.style.transform = live;
    };
  }

  function paint(inner, it, theme) {
    const editable = [];
    Object.entries(it.molecules || {}).forEach(([nid, value]) => {
      const host = findNode(inner, nid);
      if (!host || !HOSTS.test(host.localName)) return;
      const layer = appendContent(host, it, theme, value);
      if (layer) editable.push(layer);
    });
    return editable;
  }

  return { locate, targets, candidates, apply, paint, assets, paletteItems, chartData, setChart };
})();
