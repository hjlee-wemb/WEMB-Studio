/* ── 글로벌 스타일 적용 — 프로젝트의 색 · 글꼴을 모든 템플릿 화면 · 부품에 입힌다 ──

   색 계산은 V1 엔진(tint-core.js, TPLTINT) 그대로다. 여기서는 '무엇을 어디에' 칠할지만 정한다.
   · 화면 시트(<접두어>-style · <접두어>-light-style · 추가 시트)의 색 값을 다시 써서 칠한다 — 같은 템플릿의 사본(캔버스 · 썸네일 · 발표)이 함께 바뀐다.
   · 그림은 템플릿 표(keep)에 든 것(사진 · 로고 · 상태 표지)은 그대로, 나머지 벡터는 색상만 돌린다(hue-rotate).
   글로벌 값 project.globals
     primary   주조색(브랜드). null 이면 템플릿 원본 색
     secondary 강조 2 — 주조색에서 멀리 떨어진 두 번째 색 계열(V1 의 '로고 강조 2')
     success · warning · error  의미 색 — 비워 두면 원본 그대로(V1 처럼 보호), 고르면 그 대역 색을 그 색상으로 옮긴다
     neutral   회색 면 물들이기(0~200 %, 100 = V1 기본)
     vivid     채도(80~120 %)
     font      글꼴(빈 값 = 템플릿 원본) */
window.WEMB2 = window.WEMB2 || {};
WEMB2.tint = (function () {
  const T = window.TINT_CORE;
  const LIB_OPT = {
    hanjin: 'HANJIN_OPT', hana: 'HANA_OPT', posco: 'POSCO_OPT', shinhan: 'SHINHAN_OPT', plant: 'PLANT_OPT', statcom: 'STATCOM_OPT',
    newbiz: 'NEWBIZ_OPT', drawing: 'DRAWING_OPT', office: 'OFFICE_OPT', gasmon: 'GASMON_OPT', indpark: 'INDPARK_OPT', plantdp: 'PLANTDP_OPT',
    ccpp: 'CCPP_OPT', oneview: 'ONEVIEW_OPT', fems: 'FEMS_OPT', datacenter: 'DATACENTER_OPT', bems: 'BEMS_OPT', lselectric: 'LSELECTRIC_OPT',
  };
  const DEF = { primary: null, secondary: null, success: null, warning: null, error: null, neutral: 100, vivid: 100, font: '' };
  /* 의미 색 대역(HSL 색상각) — V1 SEMANTIC 을 셋으로 나눴다 */
  const BANDS = { error: [[0, 25], [330, 360]], warning: [[25, 62]], success: [[95, 165]] };
  const SEM_DEFAULT = { error: '#dc3545', warning: '#ffc107', success: '#28a745' };
  /* V1 기본 화면(표준) — V1 기본 시드 #4f6ce0 의 색상각. 이 화면은 색 토큰으로 칠해져 있어(tokens) 색상각 추측 대신 토큰에 바로 넣는다
     --point-main · --fg-point · --point-fill = Primary(주 계열 · 선택 · 강조 숫자)
     --point-sub · --fg-sub                   = Secondary(두 번째 계열 · 그라데이션 시작 · 보조 태그 · 레벨 4)
     장면 사진(stddt-scene)은 색을 돌리지 않는다 */
  const EXTRA_OPT = {
    /* SK하이닉스 이천 — V1 은 색 변수로 따로 칠했다(skxBase). 여기서는 시안 주조 색상각(217)만 알려 주고 일반 규칙으로 */
    skhynix: { seed: '#2861ff', refHue: 217 }, icheon: { seed: '#2861ff', refHue: 217 },
    standard: { seed: '#6780e4', sub: '#9971db', refHue: 229, keep: /stddt-scene/, tokens: { main: ['point-main', 'fg-point', 'point-fill'], sub: ['point-sub', 'fg-sub'] } } };
  const opt = (lib) => T[LIB_OPT[lib]] || EXTRA_OPT[lib] || null;
  const seedOf = (lib) => (opt(lib) || {}).seed || '#2861ff';
  const norm = (g) => Object.assign({}, DEF, g || {});
  const isDefault = (g) => { g = norm(g); return !g.primary && !g.secondary && !g.success && !g.warning && !g.error && +g.neutral === 100 && +g.vivid === 100; };

  const okHue = (hex) => { const c = hexToRgb(hex); return T.rgb2ok(c.r, c.g, c.b); };
  const bandOf = (h) => { for (const k in BANDS) if (BANDS[k].some(([a, b]) => h >= a && h <= b)) return k; return null; };

  /* 템플릿 하나에 대한 변환 매개변수 */
  function params(lib, g) {
    g = norm(g);
    const O = opt(lib);
    const ref = O && O.refHue != null ? O.refHue : 215;
    const src = T.rgb2ok(...T.hsl2rgb(ref, 70, 50));
    const P = { lib, ref, srcOk: src.h, brand: !!g.primary, neutralK: (+g.neutral || 0) / 100, vividK: (+g.vivid || 100) / 100, sem: {} };
    if (g.primary) {
      const t = okHue(g.primary);
      const lim = T.CHROMA_LIMIT;
      P.hOk = t.h;
      P.chromaK = Math.max(lim[0], Math.min(lim[1], t.C / 0.13));
    } else { P.hOk = src.h; P.chromaK = 1; }
    if (g.secondary) P.subOk = okHue(g.secondary).h;
    ['success', 'warning', 'error'].forEach((k) => { if (g[k]) P.sem[k] = okHue(g[k]); });
    /* 시안 주조색이 의미 대역 안이면(앰버 시안 등) 그 대역은 브랜드로 본다 — V1 isSemantic 과 같은 예외 */
    P.srcBand = bandOf(ref);
    return P;
  }
  const rot = (o, P, toH, fromH) => T.ok2rgb(o.L, Math.min(0.37, o.C * P.vividK), toH + T.normRad(o.h - fromH) * 0.5);

  /* 색 하나 — V1 mapRGB 의 규칙에 의미 색 바꾸기 · 회색 물들이기 세기 · 채도를 더했다 */
  function mapRGB(r, g, b, P) {
    const c = rgbToHsl({ r, g, b });
    if (c.l <= 3 || c.l >= 97) return [r, g, b];
    const o = T.rgb2ok(r, g, b);
    if (o.C < T.NEUTRAL_C) {
      if (!P.brand || !P.neutralK) return [r, g, b];
      return T.ok2rgb(o.L, o.C + T.NEUTRAL_OK * P.neutralK * (1 - o.C / T.NEUTRAL_C), P.hOk);
    }
    const band = bandOf(c.h);
    if (band && band !== P.srcBand) {
      const t = P.sem[band];
      if (!t) return P.vividK === 1 ? [r, g, b] : T.ok2rgb(o.L, o.C * P.vividK, o.h);
      const center = okHue(SEM_DEFAULT[band]).h;
      return rot(o, P, t.h, center);
    }
    if (!P.brand && P.subOk == null) return P.vividK === 1 ? [r, g, b] : T.ok2rgb(o.L, o.C * P.vividK, o.h);
    const dev = T.normRad(o.h - P.srcOk);
    const C = o.C * P.chromaK * P.vividK, h1 = P.hOk + dev * (P.brand ? T.COMPRESS : 1);
    if (P.subOk == null) return T.ok2rgb(o.L, C, h1);
    const [from, to] = T.SUB_SPLIT, w = Math.max(0, Math.min(1, (Math.abs(dev) - from) / (to - from)));
    if (!w) return T.ok2rgb(o.L, C, h1);
    const k = w * w * (3 - 2 * w), h2 = P.subOk + (dev - Math.sign(dev) * to) * T.COMPRESS;
    const x = (1 - k) * Math.cos(h1) + k * Math.cos(h2), y = (1 - k) * Math.sin(h1) + k * Math.sin(h2);
    return T.ok2rgb(o.L, C * Math.hypot(x, y), Math.atan2(y, x));
  }
  const hex2 = (o) => '#' + o.map((v) => v.toString(16).padStart(2, '0')).join('');
  /* 토큰 하나 — 원래 토큰의 밝기(L)는 두고(다크는 밝게 · 라이트는 진하게 맞춰 둔 값), 고른 색의 색상 · 채도로 */
  function tokenColor(orig, pick, P) {
    const c = hexToRgb(orig), o = T.rgb2ok(c.r, c.g, c.b);
    return hex2(T.ok2rgb(o.L, Math.min(0.37, pick.C * P.vividK), pick.h));
  }
  /* 토큰 화면 — 토큰 정의는 자리표로 빼 두고 나머지(회색 면 · 의미 색 · 채도)만 V1 규칙으로 칠한 뒤 토큰 값을 넣는다 */
  function recolorTokens(css, P, O, g) {
    const role = {};
    O.tokens.main.forEach((n) => (role[n] = 'main'));
    O.tokens.sub.forEach((n) => (role[n] = 'sub'));
    const main0 = hexToRgb(O.seed), m0 = T.rgb2ok(main0.r, main0.g, main0.b);
    const pickMain = g.primary ? okHue(g.primary) : null;
    const pickSub = g.secondary ? okHue(g.secondary) : null;
    const vals = [];
    const re = new RegExp('(--(' + Object.keys(role).join('|') + ')\\s*:\\s*(?:oklch\\(from\\s+)?)(#[0-9a-f]{6})\\b', 'gi');
    let out = css.replace(re, (m, head, name, hex) => {
      const c = hexToRgb(hex), o = T.rgb2ok(c.r, c.g, c.b);
      let v;
      if (role[name] === 'main') v = pickMain ? tokenColor(hex, pickMain, P) : null;
      else if (pickSub) v = tokenColor(hex, pickSub, P);
      /* Secondary 를 안 골랐으면 Primary 가 움직인 만큼 같이 돌려 원래 간격(파랑 → 보라)을 지킨다.
         그 자리가 경보 · 정상 색 대역(빨강 · 주황 · 노랑 · 초록)이면 반대쪽으로, 거기도 대역이면 원래 보조색 그대로 둔다 */
      else if (pickMain) {
        const C = Math.min(0.37, o.C * P.chromaK * P.vividK), off = T.normRad(o.h - m0.h);
        const safe = (h) => { const x = hex2(T.ok2rgb(o.L, C, h)); return bandOf(rgbToHsl(hexToRgb(x)).h) ? null : x; };
        v = safe(pickMain.h + off) || safe(pickMain.h - off) || hex;
      }
      if (!v && P.vividK !== 1) v = hex2(T.ok2rgb(o.L, o.C * P.vividK, o.h));
      vals.push(v || hex);
      return head + '\u0000' + (vals.length - 1) + '\u0000';
    });
    out = recolorCss(out, P);
    return out.replace(/\u0000(\d+)\u0000/g, (m, i) => vals[+i]);
  }
  function recolorCss(css, P) {
    return css
      .replace(/#([0-9a-f]{6}|[0-9a-f]{3})\b(?![0-9a-f])/gi, (m) => {
        const h = m.length === 4 ? '#' + m[1] + m[1] + m[2] + m[2] + m[3] + m[3] : m;
        const c = hexToRgb(h);
        return hex2(mapRGB(c.r, c.g, c.b, P));
      })
      .replace(/\brgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*([^)]*)\)/gi, (m, r, g, b, rest) => {
        const o = mapRGB(+r, +g, +b, P);
        const a = (rest || '').trim();
        return (a ? 'rgba(' : 'rgb(') + o[0] + ',' + o[1] + ',' + o[2] + (a ? ',' + a.replace(/^,\s*/, '') : '') + ')';
      });
  }

  /* 새 블록의 팔레트는 템플릿의 공유 시트를 건드리지 않고 그 블록 안에서만 적용한다. */
  const scopedStyles = new Map();
  const sourceRules = new WeakMap();
  const colorAttrs = ['style', 'fill', 'stroke', 'stop-color', 'flood-color', 'lighting-color', 'color'];
  const colorSelector = colorAttrs.map((attr) => '[' + attr + ']').join(',');
  function colorText(css, P, O, g) {
    const urls = [];
    const safe = css.replace(/\burl\(\s*(?:"[^"]*"|'[^']*'|[^)]*)\)/gi, (url) => '\u0001' + (urls.push(url) - 1) + '\u0001');
    const mapped = O?.tokens ? recolorTokens(safe, P, O, g) : recolorCss(safe, P);
    return mapped.replace(/\u0001(\d+)\u0001/g, (_, i) => urls[+i]);
  }
  function sourceCss(st) {
    if (sourceRules.has(st)) return sourceRules.get(st);
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(st.__orig ?? st.textContent);
    /* 키프레임 · 글꼴 같은 이름이 전역인 규칙은 원본 시트가 맡는다. */
    const localRules = (rules) => [...rules].map((r) => {
      if (r.type === CSSRule.STYLE_RULE) return r.cssText;
      if (r.type === CSSRule.MEDIA_RULE) return '@media ' + r.conditionText + '{' + localRules(r.cssRules) + '}';
      if (r.type === CSSRule.SUPPORTS_RULE) return '@supports ' + r.conditionText + '{' + localRules(r.cssRules) + '}';
      return '';
    }).join('\n');
    const css = localRules(sheet.cssRules);
    sourceRules.set(st, css);
    return css;
  }
  function blockPalette(it) {
    const asset = it.t === 'stock' && WEMB2.stock.get(it.ref), target = opt(it.paletteLib);
    if (!asset || !target || asset.lib === it.paletteLib || asset.cat === 'screen' || asset.cat === 'icon') return null;
    const { primary, secondary, success, warning, error, neutral, vivid } = cur;
    const colors = { primary: primary || target.seed, secondary: secondary || (primary ? null : target.sub || '#4c1d95'), success, warning, error, neutral, vivid };
    const id = 'v2-palette-' + (asset.px || asset.lib) + '-' + it.paletteLib;
    return { id, asset, colors, key: JSON.stringify(colors) };
  }
  function paintBlock(el, inner, palette) {
    if (!palette) { delete el.dataset.v2Palette; return; }
    const { id, asset, colors, key } = palette;
    el.dataset.v2Palette = id;
    let scope = scopedStyles.get(id);
    if (scope?.key !== key) {
      let style = scope?.style;
      if (!style && asset.px) { style = document.createElement('style'); document.head.appendChild(style); }
      if (style) {
        const screens = WEMB2.stock.SCREENS, used = new Set();
        const css = [asset.px, ...(screens[asset.px]?.deps || [])].map((px) => {
          const s = screens[px], P = params(s.lib, colors);
          return [px + '-style', px + '-light-style', s.extra].map((name) => {
            const st = name && document.getElementById(name);
            if (!st || used.has(name)) return '';
            used.add(name);
            return colorText(sourceCss(st), P, opt(s.lib), colors);
          }).join('\n');
        }).join('\n');
        style.textContent = '@scope ([data-v2-palette="' + id + '"]) {\n' + css + '\n}';
      }
      scope = { style, key, colors, params: params(asset.lib, colors) };
      scopedStyles.set(id, scope);
    }
    inner.querySelectorAll(colorSelector).forEach((node) => {
      if (node.closest('.v2-brand')) return;
      colorAttrs.forEach((attr) => {
        const value = node.getAttribute(attr);
        if (!value) return;
        const result = colorText(value, scope.params);
        if (result !== value) node.setAttribute(attr, result);
      });
    });
  }
  function blockSheets(items) {
    return [...new Set(items.map((it) => scopedStyles.get(blockPalette(it)?.id)?.style?.textContent).filter(Boolean))];
  }

  let cur = norm(null);
  let curKey = '';
  const keyOf = (g) => JSON.stringify(norm(g));
  /* 실린 화면 시트를 모두 칠한다(새 시트가 실리면 stock.js 가 sheetAdded 로 부른다) */
  function paintSheet(px) {
    const S = WEMB2.stock.SCREENS[px];
    if (!S) return;
    const P = isDefault(cur) ? null : params(S.lib, cur);
    const O = opt(S.lib);
    const k = P ? curKey : 'base';
    [px + '-style', px + '-light-style', S.extra].forEach((id) => {
      const st = id && document.getElementById(id);
      if (!st) return;
      if (st.__orig == null) st.__orig = st.textContent;
      if (st.__k === k) return;
      st.__k = k;
      st.textContent = !P ? st.__orig : O && O.tokens ? recolorTokens(st.__orig, P, O, cur) : recolorCss(st.__orig, P);
    });
  }
  /* 그림 — 템플릿 루트(.<접두어>-root) 안의 img */
  /* 디자인 묶음 시트(app/js/kits.js) — 그 템플릿 기준으로 칠한다 */
  function paintKits() {
    const k0 = isDefault(cur) ? 'base' : curKey;
    document.querySelectorAll('style[data-kit]').forEach((st) => {
      if (st.__orig == null) st.__orig = st.textContent;
      if (st.__k === k0) return;
      st.__k = k0;
      st.textContent = k0 === 'base' ? st.__orig : recolorCss(st.__orig, params(st.dataset.kit, cur));
    });
  }
  function paintImages(root) {
    const g = cur;
    /* 배경 그림 — 색상만 돌린다 */
    (root || document).querySelectorAll('.kit-bg[data-kit]').forEach((b) => { const O = opt(b.dataset.kit) || {}; const deg = g.primary ? T.norm(rgbToHsl(hexToRgb(g.primary)).h - (O.refHue != null ? O.refHue : 215)) : 0; b.style.filter = Math.abs(deg) > 1 ? 'hue-rotate(' + deg.toFixed(1) + 'deg)' : ''; });
    (root || document).querySelectorAll('[class*="-root"]').forEach((r) => {
      const px = [...r.classList].map((c) => /^(.+)-root$/.exec(c)).filter(Boolean).map((m) => m[1]).find((p) => WEMB2.stock.SCREENS[p]);
      if (!px) return;
      const O = opt(WEMB2.stock.SCREENS[px].lib) || {};
      const scope = scopedStyles.get(r.closest('[data-v2-palette]')?.dataset.v2Palette);
      const colors = scope?.colors || g;
      let deg = 0;
      if (colors.primary) deg = T.norm(rgbToHsl(hexToRgb(colors.primary)).h - (O.refHue != null ? O.refHue : 215));
      r.querySelectorAll('img').forEach((im) => {
        const src = im.getAttribute('src') || '';
        const keep = (O.keep && O.keep.test(src)) || (O.raster && O.raster.test(src)) || (scope && (im.closest('.v2-brand') || !/\.svg(?:[?#]|$)/i.test(src)));
        im.style.filter = !keep && Math.abs(deg) > 1 ? 'hue-rotate(' + deg.toFixed(1) + 'deg)' : '';
      });
    });
  }
  /* 글꼴 · 글자 배율 — 캔버스 안 템플릿 글자 전체 */
  function paintType() {
    let st = document.getElementById('wembs-type');
    if (!st) { st = document.createElement('style'); st.id = 'wembs-type'; document.head.appendChild(st); }
    const g = cur, rules = [];
    if (g.font) rules.push('.v2-page .v2-inner, .v2-page .v2-inner *, .v2-cthumb * { font-family: ' + g.font + ' !important; }');
    st.textContent = rules.join('\n');
  }
  function apply(globals) {
    const g = norm(globals);
    const k = keyOf(g);
    if (k === curKey) { paintImages(); return; }
    cur = g; curKey = k;
    Object.keys(WEMB2.stock.SCREENS).forEach(paintSheet);
    paintKits();
    paintImages();
    paintType();
  }
  /* 프로젝트 주조색의 '원본 값' — 화면에 가장 많이 쓰인 템플릿의 시안 색 */
  function baseColors(project) {
    const n = {};
    (project.pages || []).forEach((g) => g.items.forEach((it) => {
      const s = it.t === 'stock' && WEMB2.stock.get(it.ref);
      if (!s) return;
      const lib = opt(it.paletteLib) ? it.paletteLib : s.lib;
      n[lib] = (n[lib] || 0) + (s.cat === 'screen' ? 10 : 1);
    }));
    const lib = Object.keys(n).sort((a, b) => n[b] - n[a])[0] || (project.brief && project.brief.needs && project.brief.lib) || undefined;   /* AI 로 짠 화면은 고른 디자인 */
    return { primary: lib ? seedOf(lib) : '#2861ff', secondary: (lib && (opt(lib) || {}).sub) || '#4c1d95', success: SEM_DEFAULT.success, warning: SEM_DEFAULT.warning, error: SEM_DEFAULT.error, lib };
  }
  function accents(project, lib) {
    const base = opt(lib) ? { primary: seedOf(lib), secondary: opt(lib).sub || '#4c1d95' } : project ? baseColors(project) : { primary: '#6780e4', secondary: '#9971db' };
    return [project?.globals?.primary || base.primary, project?.globals?.secondary || base.secondary];
  }
  return { apply, paintSheet: (px) => { if (curKey) paintSheet(px); }, paintImages, baseColors, accents, blockPalette, paintBlock, blockSheets, DEF, isDefault, norm, seedOf, current: () => cur };
})();
