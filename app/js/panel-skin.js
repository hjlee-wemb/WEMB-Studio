/* ── 패널 디자인 — 화면의 패널 외곽만 같은 디자인으로 맞춘다 ── */
window.WEMB2 = window.WEMB2 || {};
WEMB2.panelSkin = (function () {
  const ST = () => WEMB2.stock;
  const panelKinds = new Set(['kpi', 'chart', 'table', 'events', 'status', 'gauge', 'panel']);
  const excludedKinds = new Set(['header', 'nav', 'scene']);
  const edges = ['top', 'right', 'bottom', 'left'];
  const applying = new WeakMap();
  const previewStyles = new WeakMap();
  const assetOf = (it) => it?.t === 'stock' ? ST().get(it.ref) : null;
  const pagePalette = (page) => page.items.map(assetOf).find((asset) => asset?.cat === 'screen')?.lib || page.brief?.lib;
  const isWholePanel = (asset) => !!asset && WEMB2.panels.REC.panel(asset) && !excludedKinds.has(WEMB2.panels.stockKind(asset));
  const isCandidate = (asset) => asset?.cat === 'panel' && !asset.part && isWholePanel(asset);
  function isPanel(it) {
    if (!it || /^(header|side|scene)$/.test(it.slot || '') || /^(header|nav)$/.test(it.pk || '') || it.fit === 'cover') return false;
    if (it.t === 'comp') return panelKinds.has(it.kind);
    const asset = assetOf(it);
    if (!isWholePanel(asset)) return false;
    return asset.cat === 'panel' || !!asset.chain || !!it.o || /패널|위젯|panel|widget/i.test(asset.name);
  }
  const targets = (E) => E.items.filter((it) => !it.lock && !(E.geoOf(it) || it).hide && isPanel(it));
  const candidates = () => ST().ITEMS.filter(isCandidate);

  function root(inner, it, nid) {
    if (!inner || !it) return null;
    if (nid) return inner.querySelector(WEMB2.render.sel(nid));
    if (it.t === 'comp') return inner.querySelector('.v2c');
    const asset = assetOf(it);
    if (!asset) return null;
    if (asset.nid) return inner.querySelector(WEMB2.render.sel(asset.nid));
    return inner.firstElementChild?.firstElementChild || null;
  }
  const headerOf = (shell) => [...shell.children].find((el) => el.matches('.ph, .panel-header, .v2c-h') || /^(panel header|header|header bar|header row|head|title bar)$/i.test(el.dataset.name || ''));
  const titleOf = (header) => header?.querySelector('h1, h2, h3, h4, [data-name="Title Text" i], [data-name="Title" i], :scope > b');
  const namedSurface = (el) => el.matches('.panel-bg, .panel-body') ||
    /^(?:(?:panel|card)[- _]?)?(background|bg|body)$|^dropdown panel$/i.test((el.dataset.name || '').trim());
  function entries(E) {
    const board = E.els?.board;
    const box = (it) => board?.querySelector('.v2-item[data-id="' + CSS.escape(it.id) + '"] .v2-inner');
    const out = targets(E).map((it) => ({ it, nid: null, el: root(box(it), it) }));
    for (const it of E.items) {
      const screen = assetOf(it);
      if (screen?.cat !== 'screen' || (E.geoOf(it) || it).hide) continue;
      const inner = box(it);
      if (!inner) continue;
      const hidden = new Set((E.geoOf(it) || it).edits?.hide || []);
      const ids = new Set(ST().ITEMS.filter((asset) => asset.px === screen.px && asset.nid && !asset.part && !hidden.has(asset.nid) && isWholePanel(asset) && (asset.cat === 'panel' || !!asset.chain)).map((asset) => asset.nid));
      const nested = [...ids].map((nid) => ({ it, nid, el: root(inner, it, nid) })).filter(({ el }) => {
          if (!el || getComputedStyle(el).visibility !== 'visible') return false;
          const r = el.getBoundingClientRect();
          return r.width > 0 && r.height > 0;
        });
      out.push(...nested.filter((entry) => !nested.some((p) => p.el !== entry.el && p.el.contains(entry.el))));
    }
    return out;
  }
  function selected(E, it, node) {
    if (!it) return null;
    const entry = entries(E).find((entry) => {
      if (entry.it !== it) return false;
      if (!node) return !entry.nid;
      const { el } = entry;
      return !!el && (el.contains(node) || (!entry.nid && node.contains(el)));
    });
    if (!entry) return null;
    const { el } = entry;
    const header = headerOf(el);
    const surface = !node || node.contains(el) || node === paintedSurface(el) || node === header;
    const chrome = surface || !!header?.contains(node);
    return { ...entry, chrome, surface };
  }
  const visibleColor = (c) => !!c && c !== 'transparent' && c !== 'rgba(0, 0, 0, 0)' && c !== 'none';
  const hasUrl = (image) => /\burl\(/i.test(image);
  function imageOf(css) {
    const base = new URL('./', document.baseURI).href;
    return css.backgroundImage.replace(/url\("([^"]+)"\)/g, (match, url) => url.startsWith(base) ? 'url("' + url.slice(base.length) + '")' : match);
  }
  const isBackdropImage = (el) => el.matches('img[src]') && !!el.parentElement.closest('[data-name="Background" i], [data-name="Panel BG" i], .panel-bg');
  function paintedSurface(shell) {
    if (!shell) return null;
    const own = shell.getBoundingClientRect();
    const box = own.width && own.height ? own : shell.closest('.hj-asset')?.getBoundingClientRect();
    if (!box?.width || !box.height) return null;
    const children = [...shell.children];
    const descendants = children.flatMap((el) => [el, ...[...el.children].flatMap((child) => [child, ...child.children])]);
    const isPainted = (el) => {
      const r = el.getBoundingClientRect();
      const explicit = namedSurface(el), svg = el instanceof SVGElement;
      if (r.width < box.width * 0.9 || r.width > box.width * 1.15 || Math.abs(r.x - box.x) > box.width * 0.12) return false;
      if (r.height < box.height * (explicit ? 0.55 : svg ? 0.84 : 0.9) || r.height > box.height * 1.15 || Math.abs(r.y - box.y) > box.height * (explicit ? 0.45 : 0.16)) return false;
      const cs = getComputedStyle(el);
      if (svg) return el.matches('rect, path') && visibleColor(cs.fill);
      if (isBackdropImage(el) || hasUrl(cs.backgroundImage)) return true;
      return (explicit || (el.parentElement === shell && (cs.position === 'absolute' || !el.hasAttribute('data-node-id')))) &&
        (visibleColor(cs.backgroundColor) || cs.backgroundImage !== 'none');
    };
    return descendants.filter(namedSurface).find(isPainted) || descendants.find(isPainted) || null;
  }
  function appearance(css) {
    const image = imageOf(css);
    const style = {
      bg: css.backgroundColor,
      image,
      radius: css.borderRadius,
      shadow: css.boxShadow,
      glass: css.backdropFilter,
      edges: edges.map((side) => [
        css.getPropertyValue('border-' + side + '-style') === 'none' ? '0px' : css.getPropertyValue('border-' + side + '-width'),
        css.getPropertyValue('border-' + side + '-color'),
      ]),
    };
    if (hasUrl(image)) style.imageLayout = [css.backgroundSize, css.backgroundPosition, css.backgroundRepeat];
    return style;
  }
  function measure(asset, theme, paletteLib) {
    const html = ST().render(asset, theme);
    if (!html) return null;
    const host = document.createElement('div');
    host.className = 'v2-page';
    host.dataset.theme = theme;
    host.style.cssText = 'position:fixed;left:-20000px;top:0;visibility:hidden;pointer-events:none;overflow:visible;width:' + asset.w + 'px;height:' + asset.h + 'px';
    host.innerHTML = '<div class="v2-item"><div class="v2-inner">' + html + '</div></div>';
    document.body.appendChild(host);
    try {
      const outer = host.firstElementChild, inner = outer.firstElementChild;
      const item = { t: 'stock', ref: asset.id, paletteLib };
      const tint = WEMB2.tint;
      tint?.paintBlock(outer, inner, tint.blockPalette(item));
      const shell = root(inner, item);
      if (!shell) return null;
      const style = appearance(getComputedStyle(shell));
      const surface = paintedSurface(shell);
      if (surface) {
        const css = getComputedStyle(surface);
        const surfaceColor = surface instanceof SVGElement ? css.fill : css.backgroundColor;
        if (!visibleColor(style.bg) && !/url\(/i.test(surfaceColor)) style.bg = surfaceColor;
        const layer = appearance(css);
        if (style.image === 'none') {
          style.image = layer.image;
          if (layer.imageLayout) style.imageLayout = layer.imageLayout;
          if (isBackdropImage(surface)) {
            style.image = 'url(' + JSON.stringify(surface.getAttribute('src')) + ')';
            style.imageLayout = ['100% 100%', 'center', 'no-repeat'];
          }
        }
        if (namedSurface(surface) || hasUrl(layer.image)) {
          if (!style.radius.split(/[\s/]+/).some((corner) => parseFloat(corner) > 0)) style.radius = layer.radius;
          if (style.shadow === 'none') style.shadow = layer.shadow;
          if (style.glass === 'none') style.glass = layer.glass;
          style.edges = style.edges.map((edge, i) => parseFloat(edge[0]) ? edge : layer.edges[i]);
        }
      }
      const header = headerOf(shell), title = titleOf(header);
      if (header) style.header = appearance(getComputedStyle(header));
      if (title) style.title = getComputedStyle(title).color;
      return { ref: asset.id, ...style };
    } finally { host.remove(); }
  }
  function decorate(el, skin) {
    const border = (skin.edges || []).map(([width, color], i) => {
      if (!(parseFloat(width) > 0) || !visibleColor(color)) return '';
      const x = i % 2 ? (i === 1 ? '-' : '') + width : '0';
      const y = i % 2 ? '0' : (i === 2 ? '-' : '') + width;
      return 'inset ' + x + ' ' + y + ' 0 0 ' + color;
    }).filter(Boolean);
    if (skin.shadow && skin.shadow !== 'none') border.push(skin.shadow);
    el.style.setProperty('background-color', skin.bg);
    el.style.setProperty('background-image', skin.image);
    ['size', 'position', 'repeat'].forEach((prop, i) => el.style.setProperty('background-' + prop, skin.imageLayout?.[i] || ''));
    el.style.setProperty('border-radius', skin.radius);
    /* 실제 테두리 두께는 유지해 내부 배치가 달라지지 않게 한다. */
    el.style.setProperty('border-color', 'transparent');
    el.style.setProperty('box-shadow', border.join(', ') || 'none');
    el.style.setProperty('backdrop-filter', skin.glass || 'none');
  }
  function paintShell(shell, skin, comp) {
    if (!shell || !skin) return;
    const surface = Array.isArray(skin.layer) ? skin.layer.reduce((el, index) => el?.children[index], shell) : shell.children[skin.layer];
    /* 외곽 상자 크기가 0인 자산은 배경 레이어에 직접 표시한다. */
    const target = skin.onLayer && surface && !isBackdropImage(surface) ? surface : shell;
    decorate(target, skin);
    if (surface && target !== surface) {
      if (surface instanceof SVGElement) surface.style.setProperty('fill', 'transparent');
      else if (isBackdropImage(surface)) surface.style.setProperty('opacity', '0');
      else {
        surface.style.setProperty('background-color', 'transparent');
        surface.style.setProperty('background-image', 'none');
        if (namedSurface(surface)) {
          surface.style.setProperty('border-color', 'transparent');
          surface.style.setProperty('box-shadow', 'none');
          surface.style.setProperty('backdrop-filter', 'none');
        }
      }
    }
    if (comp) shell.style.setProperty('--bg', skin.bg);
    const header = headerOf(shell), title = titleOf(header);
    if (header && skin.header) decorate(header, skin.header);
    if (title && skin.title) title.style.setProperty('color', skin.title);
  }
  function paint(inner, it) {
    if (it.panelStyle) paintShell(root(inner, it), it.panelStyle, it.t === 'comp');
    Object.entries(it.panelStyles || {}).forEach(([nid, skin]) => paintShell(root(inner, it, nid), skin, false));
  }
  function designContext(E) {
    const target = E.byId(E.repScope?.id);
    const theme = target?.theme || E.P.theme;
    const palette = target?.paletteLib || pagePalette(E.page);
    const { primary, secondary, success, warning, error, neutral, vivid } = WEMB2.tint.current();
    return { theme, palette, key: JSON.stringify([theme, palette, primary, secondary, success, warning, error, neutral, vivid]) };
  }
  function designs(E, lib) {
    const { theme, palette, key } = designContext(E);
    const all = candidates(), byId = new Map(all.map((asset) => [asset.id, asset]));
    const catalog = window.__WEMB_PANEL_DESIGNS?.[theme] || [];
    const covered = new Set(catalog.flatMap((group) => group.ids));
    const groups = catalog.concat(all.filter((asset) => !covered.has(asset.id)).map((asset) => ({ name: '패널 외형', ids: [asset.id] })));
    return groups.flatMap(({ name, ids }) => {
      const sources = ids.map((id) => byId.get(id)).filter(Boolean);
      if (!sources.length) return [];
      const representative = sources.find((asset) => asset.lib === lib) || sources.find((asset) => asset.lib === palette) || sources[0];
      const cached = previewStyles.get(representative);
      const currentName = cached?.key === key && cached.style ? WEMB2.panelDesignLabels.name(cached.style, theme) : name;
      const libs = [...new Set(sources.map((asset) => asset.lib))];
      const origin = ST().LIB_NAMES[representative.lib] || representative.lib;
      return [{ ...representative, name: currentName, designName: name, sample: '', sources, libs, origin: libs.length > 1 ? origin + ' 외 ' + (libs.length - 1) + '개' : origin }];
    });
  }
  function preview(asset, E) {
    const { theme, palette, key } = designContext(E);
    let cached = previewStyles.get(asset);
    if (cached?.key !== key) {
      cached = { key, style: measure(asset, theme, palette) };
      previewStyles.set(asset, cached);
    }
    const sample = document.createElement('div');
    sample.className = 'gs-panel-sample';
    sample.setAttribute('aria-hidden', 'true');
    const style = cached.style;
    if (!style) return sample;
    sample.dataset.designName = WEMB2.panelDesignLabels.name(style, theme);
    decorate(sample, style);
    if (style.header || style.title) {
      const header = document.createElement('div');
      header.className = 'gs-panel-sample-head';
      if (style.header) decorate(header, style.header);
      if (style.title) header.style.color = style.title;
      sample.appendChild(header);
    }
    return sample;
  }
  async function apply(E, ref, valid = () => true) {
    const source = ST().get(ref);
    if (!E.P || !isCandidate(source)) return 0;
    const project = E.P, page = E.page, request = {};
    applying.set(E, request);
    await ST().ready(source);
    if (E.P !== project || E.page !== page || applying.get(E) !== request || !valid()) return 0;
    const base = pagePalette(page);
    const byAppearance = new Map();
    const changes = [];
    entries(E).forEach(({ it, nid, el }) => {
      const theme = it.theme || project.theme, paletteLib = it.paletteLib || base;
      const key = theme + ':' + (paletteLib || '');
      if (!byAppearance.has(key)) byAppearance.set(key, measure(source, theme, paletteLib));
      const sample = byAppearance.get(key);
      if (!sample) return;
      const prev = nid ? it.panelStyles?.[nid] : it.panelStyle;
      const surf = paintedSurface(el);
      let layer = prev?.layer;
      if (surf) {
        layer = [];
        for (let node = surf; node !== el; node = node.parentElement) layer.unshift([...node.parentElement.children].indexOf(node));
      }
      const onLayer = layer != null && el && (!el.getBoundingClientRect().width || !el.getBoundingClientRect().height);
      const skin = layer == null ? sample : { ...sample, layer, ...(onLayer ? { onLayer: true } : {}) };
      if (JSON.stringify(prev) === JSON.stringify(skin)) return;
      changes.push({ it, nid, skin });
    });
    changes.forEach(({ it, nid, skin }) => {
      if (nid) (it.panelStyles ||= {})[nid] = skin;
      else it.panelStyle = skin;
    });
    if (changes.length) { E.draw(); E.commit(); }
    return changes.length;
  }
  return { isPanel, targets, entries, candidates, designs, designContext, root, selected, apply, paint, preview, measureDesign: measure };
})();
