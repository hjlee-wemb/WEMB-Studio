/* 패널 후보 이름과 중복 판정은 측정한 외곽 스타일만 사용한다. */
window.WEMB2 = window.WEMB2 || {};
WEMB2.panelDesignLabels = (function () {
  const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
  const round = (v, step) => Math.round(v / step) * step;
  const empty = (value) => !value || value === 'none';
  const colors = /(?:rgba?\(|color\(srgb\s)[^()]+\)|#[\da-f]{3,8}\b|\btransparent\b/gi;
  const channel = (v, limit) => clamp(parseFloat(v) * (v.endsWith('%') ? limit / 100 : 1), 0, limit);
  function rgb(value) {
    const s = String(value || '').trim().toLowerCase();
    if (s === 'transparent') return [0, 0, 0, 0];
    const hex = /^#([\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/.exec(s)?.[1];
    if (hex) {
      const full = hex.length < 5 ? [...hex].map((c) => c + c).join('') : hex;
      const v = full.match(/../g).map((c) => parseInt(c, 16));
      return v.slice(0, 3).concat((v[3] ?? 255) / 255);
    }
    const fn = /^(rgba?\(|color\(srgb\s+)([^()]+)\)$/.exec(s);
    if (!fn) return null;
    const parts = fn[2].trim().split(/[\s,/]+/);
    if (parts.length < 3 || parts.some((p) => !Number.isFinite(parseFloat(p)))) return null;
    const limit = fn[1].startsWith('color') ? 1 : 255;
    return parts.slice(0, 3).map((p) => channel(p, limit) * 255 / limit).concat(channel(parts[3] ?? '1', 1));
  }
  function css(value) {
    return String(value || '').trim().toLowerCase().replace(/\s+/g, ' ').replace(/\s*([(),/])\s*/g, '$1')
      .replace(/-?(?:\d+(?:\.\d*)?|\.\d+)px\b/g, (v) => round(parseFloat(v), 0.25) + 'px');
  }
  function paint(value) {
    const c = rgb(value);
    if (!c) { const v = css(value); return empty(v) ? '' : v; }
    if (c[3] <= 0.001) return '';
    return 'rgba(' + c.slice(0, 3).map(Math.round).concat(round(c[3], 0.001).toFixed(3)).join(',') + ')';
  }
  const paintIn = (value) => String(value || '').replace(colors, (c) => paint(c) || 'transparent');
  function border(edge) {
    const width = round(parseFloat(edge?.[0]) || 0, 0.25), tone = paint(edge?.[1]);
    return width > 0 && tone ? [width, tone] : null;
  }
  function corners(value) {
    const full = (part) => {
      const v = part?.split(' ').filter(Boolean) || [];
      const [a = '0px', b = a, c = a, d = b] = v;
      return [a, b, c, d].map((p) => parseFloat(p) === 0 ? '0px' : p).join(' ');
    };
    const [x, y] = css(value).split('/'), first = full(x), second = y ? full(y) : first;
    return first === second ? first : first + '/' + second;
  }
  function shadow(value) {
    if (empty(value)) return '';
    const layers = paintIn(value).split(/,(?![^()]*\))/).map(css);
    return layers.filter((s) => !/\btransparent\b/.test(s) && (s.match(/-?(?:\d+(?:\.\d*)?|\.\d+)px\b/g) || []).some((v) => parseFloat(v) !== 0)).join(',');
  }
  function glass(value) {
    const v = css(value);
    return empty(v) || v === 'blur(0px)' ? '' : v;
  }
  function features(style) {
    if (!style) return null;
    const bg = paint(style.bg);
    const image = empty(style.image) ? '' : /\burl\(/i.test(style.image) ? style.image : css(paintIn(style.image));
    const rim = [0, 1, 2, 3].map((i) => border(style.edges?.[i]));
    const cast = shadow(style.shadow), filter = glass(style.glass);
    if (!bg && !image && !rim.some(Boolean) && !cast && !filter) return null;
    return [bg, image, corners(style.radius), rim, cast, filter, style.imageLayout || null];
  }
  function signature(style) {
    return JSON.stringify([features(style), features(style?.header), paint(style?.title)]);
  }
  function colorName([r, g, b, a], theme) {
    const backdrop = theme === 'light' ? [243, 245, 249] : [11, 13, 20];
    const [R, G, B] = [r, g, b].map((v, i) => (v * a + backdrop[i] * (1 - a)) / 255);
    const hi = Math.max(R, G, B), lo = Math.min(R, G, B), d = hi - lo, l = (hi + lo) / 2;
    if (d < 0.027 || d / (1 - Math.abs(2 * l - 1)) < 0.13) {
      if (l >= 0.96) return '흰색';
      if (l <= 0.075) return '검정';
      return l > 0.72 ? '밝은 회색' : l < 0.28 ? '짙은 회색' : '회색';
    }
    const h = (60 * (hi === R ? (G - B) / d : hi === G ? (B - R) / d + 2 : (R - G) / d + 4) + 360) % 360;
    const tone = h < 15 || h >= 350 ? '빨강' : h < 43 ? '주황' : h < 65 ? '노랑' : h < 90 ? '연두' : h < 160 ? '초록' : h < 194 ? '청록' : h < 214 ? '하늘색' : h < 251 ? (l < 0.32 ? '남색' : '파랑') : h < 294 ? '보라' : h < 325 ? '자주' : '분홍';
    return (l < 0.2 ? '짙은 ' : l > 0.73 ? '연한 ' : '') + tone;
  }
  function name(style, theme) {
    style ||= {};
    const image = /\burl\(/i.test(style.image || '');
    const gradient = !image && /gradient\(/i.test(style.image || '');
    const stops = gradient ? (style.image.match(colors) || []).map(rgb).filter((c) => c && c[3] > 0.001) : [];
    const bg = rgb(style.bg);
    const face = stops.length ? stops.reduce((sum, c) => c.map((v, i) => sum[i] + v / stops.length), [0, 0, 0, 0]) : bg;
    const hue = face && face[3] > 0.001 ? colorName(face, theme) : image ? '' : '투명';
    const radius = corners(style.radius).split(/[\s/]+/).map((v) => parseFloat(v) || 0);
    const max = Math.max(...radius), min = Math.min(...radius);
    const shape = max < 2 ? '직각' : min < 2 ? '부분 둥근' : max < 7 ? '살짝 둥근' : max >= 15 ? '크게 둥근' : '둥근';
    const faceType = image ? '이미지 배경' : gradient ? (/radial-gradient/i.test(style.image) ? '방사형 그라데이션' : '그라데이션') : glass(style.glass) ? '유리' : face && face[3] > 0.001 && face[3] < 0.88 ? '반투명' : '';
    const rim = (style.edges || []).map(border).find(Boolean);
    const edgeColor = rim && rgb(rim[1]);
    const edgeHue = edgeColor && colorName(edgeColor, theme);
    const headColor = rgb(style.header?.bg);
    const headHue = headColor && headColor[3] > 0.001 ? colorName(headColor, theme) : '';
    const head = /gradient\(/i.test(style.header?.image || '') ? '그라데이션 헤더' : headHue && headHue !== hue ? headHue + ' 헤더' : '';
    const detail = rim && edgeHue && (rim[0] >= 2 || (hue !== edgeHue && !/회색|검정|흰색/.test(edgeHue))) ? (rim[0] >= 2 ? '굵은 ' : '') + edgeHue + ' 테두리' : head || (shadow(style.shadow) ? '그림자' : '');
    const label = [hue, faceType, shape, '패널'].filter(Boolean).join(' ');
    return detail ? label + ' · ' + detail : label;
  }
  return { signature, name };
})();
