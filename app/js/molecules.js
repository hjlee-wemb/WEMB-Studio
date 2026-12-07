/* 패널 안에서 바꿀 수 있는 차트와 분자. 패널과 원래 요소의 배치는 그대로 둔다. */
window.WEMB2 = window.WEMB2 || {};
WEMB2.molecules = WEMB2.molecules || {};
WEMB2.molecules.content = (function () {
  const S = () => WEMB2.stock;
  const CHART_ID = 'molecule-chart:';
  const NODE = '[data-node-id]';
  const HOSTS = /^(div|section|article|aside|header|footer|main|td|th)$/;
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
    const exact = sources.find((s) => s.cat === 'molecule');
    const role = exact?.role || Object.keys(MOLECULE_NAMES).find((key) => MOLECULE_NAMES[key].test(named));
    return role ? { it, nid, role, family: role, el } : null;
  }

  function itemHost(E, it) {
    return E.els.board.querySelector('.v2-item[data-id="' + CSS.escape(it.id) + '"] > .v2-inner');
  }

  function locate(E, it, node) {
    if (!it || !['stock', 'comp'].includes(it.t)) return null;
    const inner = itemHost(E, it);
    if (!inner) return null;
    let el = typeof node === 'string' ? findNode(inner, node) : node?.nodeType === Node.TEXT_NODE ? node.parentElement : node;
    const stock = sourceOf(it);
    let first = null;
    while (el && el !== inner && inner.contains(el)) {
      const target = describe(it, el, stock);
      if (target?.role === 'chart') return target;
      if (!first && target) first = target;
      el = el.parentElement;
    }
    return first;
  }

  function targets(E, { role, family }) {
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

  function candidates(role) {
    if (role === 'chart') {
      return WEMB2.charts.TYPES.map(([type, name]) => ({ id: CHART_ID + type, name, cat: 'chart', role: 'chart', chartType: type, w: 640, h: 360 }))
        .concat(S().ITEMS.filter((it) => it.cat === 'chart'));
    }
    return S().ITEMS.filter((it) => it.cat === 'molecule' && it.role === role);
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

  function appendContent(host, it, theme, value) {
    const layer = document.createElement('div');
    layer.className = 'v2-molecule-layer';
    layer.style.cssText = 'position:absolute;inset:0;display:grid;place-items:center;overflow:hidden;pointer-events:none;container-type:size;';
    const w = host.clientWidth || value.w || 1, h = host.clientHeight || value.h || 1;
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
      layer.querySelectorAll(NODE).forEach((node) => node.removeAttribute('data-node-id'));
      source.style.position = 'absolute';
      source.style.left = '50%';
      source.style.top = '50%';
      source.style.transform = 'translate(-50%, -50%) scale(' + Math.min(w / stock.w, h / stock.h) + ')';
      const scale = 'min(calc(100cqw / ' + stock.w + 'px), calc(100cqh / ' + stock.h + 'px))';
      const transform = 'translate(-50%, -50%) scale(' + scale + ')';
      if (CSS.supports('transform', transform)) source.style.transform = transform;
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
  }

  function paint(inner, it, theme) {
    Object.entries(it.molecules || {}).forEach(([nid, value]) => {
      const host = findNode(inner, nid);
      if (host && HOSTS.test(host.localName)) appendContent(host, it, theme, value);
    });
  }

  return { locate, targets, candidates, apply, paint, assets, paletteItems, chartData, setChart };
})();
