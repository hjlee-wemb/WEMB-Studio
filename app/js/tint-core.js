/* ── 색 엔진 핵심 — V1 WEMB Studio 의 템플릿 색 바꾸기(js/templates/image.js TPLTINT)를 그대로 옮긴 것 ──
   자동 생성: app/_gen/mk-tint-core.js. 손으로 고치지 말고 V1 을 고친 뒤 다시 뽑을 것.
   OKLab 에서 체감 밝기는 그대로 두고 색상만 옮긴다 · 경보/정상 색은 보호한다 · 템플릿별 기준 색상각(refHue) · 그대로 둘 그림(keep). */
function hexToRgb(h) {
  h = h.replace('#', '');
  if (h.length === 3)
    h = h
      .split('')
      .map((c) => c + c)
      .join('');
  return { r: parseInt(h.slice(0, 2), 16), g: parseInt(h.slice(2, 4), 16), b: parseInt(h.slice(4, 6), 16) };
}
function rgbToHsl({ r, g, b }) {
  r /= 255;
  g /= 255;
  b /= 255;
  const mx = Math.max(r, g, b),
    mn = Math.min(r, g, b);
  let h,
    s,
    l = (mx + mn) / 2;
  if (mx === mn) {
    h = s = 0;
  } else {
    const d = mx - mn;
    s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
    switch (mx) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0);
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      default:
        h = (r - g) / d + 4;
    }
    h /= 6;
  }
  return { h: h * 360, s: s * 100, l: l * 100 };
}
window.hexToRgb = hexToRgb;
window.rgbToHsl = rgbToHsl;
window.TINT_CORE = {
  NEUTRAL_OK: 0.022, /* 회색 면에 입히는 채도(OKLab) — 팔레트가 바뀐 느낌을 만드는 값 */
  NEUTRAL_C: 0.035,  /* 이 채도(OKLab) 미만은 '회색'으로 본다 */
  CHROMA_LIMIT: [0.9, 1.06], /* 유채색 채도 보정 범위 — 넓게 잡으면 화면이 쨍해진다 */
  SUB_SPLIT: [0.55, 0.85], /* 주조색에서 이만큼(라디안, 약 32~49도) 멀면 시안의 두 번째 색 계열 — 로고 강조 2 로 칠한다. 사이는 섞는다 */
  COMPRESS: 0.45,    /* 브랜드 계열의 색상 편차를 기준색 쪽으로 얼마나 모을지(0=완전 단일색, 1=원래 간격 유지) */
  /* 의미가 정해진 색 대역 — 경보(빨강·주황·노랑)와 정상(초록)은 테마가 바뀌어도 그대로 둔다.
     단, 시안 자체의 주조색이 그 대역이면(예: 앰버 기반 시안) 보호하지 않는다. */
  SEMANTIC: [[0, 62], [330, 360], [95, 165]],
  LUT_N: 64,
  DEFAULT_HUE: 215,  /* 표에도 없고 픽셀도 못 읽을 때 쓰는 기본값(대부분 남색 계열) */
  /* 시안별 주조 hue — 미리 재 둔 값. file:// 로 열면 캔버스에서 픽셀을 못 읽어(보안 제한)
     그때는 이 표가 없으면 아무 색도 못 바꾼다. */
  HUE: {
    'tpl-01': 205, 'tpl-02': 263, 'tpl-03': 215, 'tpl-04': 41, 'tpl-05': 202, 'tpl-06': 201,
    'tpl-07': 231, 'tpl-08': 217, 'tpl-09': 204, 'tpl-10': 234, 'tpl-11': 189, 'tpl-12': 232,
    'tpl-13': 233, 'tpl-14': 233, 'tpl-15': 39, 'tpl-16': 216, 'tpl-17': 219, 'tpl-18': 232,
    'hanjin-studio': 220, 'skhynix-1': 217, 'skhynix-2': 217,
    /* Icheon main 계열(Light-시안02) — 남보라 계열이 주조색이다 */
    'icheon-hub': 250, 'icheon-hvac': 250,
  },
  canvasOK: true,    /* 픽셀을 읽어 다시 칠할 수 있는 환경인지 */
  hueCache: {},      /* 원본 이미지 src → 주조 hue */
  origImg: {},       /* 원본 이미지 캐시(다시 칠하기 전 원본) */
  skxBase: null,     /* skhynix 색 변수 원본값 { dark:{}, light:{} } */
  skxRef: undefined, /* skhynix 시안 주조 hue */
  lut: null, lutKey: '',
  timer: null,

  norm(d) { d = ((d % 360) + 360) % 360; return d > 180 ? d - 360 : d; },
  parse(v) {
    v = String(v || '').trim();
    if (!v) return null;
    try {
      if (v[0] === '#') return rgbToHsl(hexToRgb(v));
      let m = v.match(/rgba?\(([^)]+)\)/);
      if (m) { const q = m[1].split(/[,\s/]+/).map(Number); return rgbToHsl({ r: q[0], g: q[1], b: q[2] }); }
      m = v.match(/hsla?\(([^)]+)\)/);
      if (m) { const q = m[1].split(/[,\s/]+/); return { h: parseFloat(q[0]), s: parseFloat(q[1]), l: parseFloat(q[2]) }; }
    } catch (e) {}
    return null;
  },
  /* 여러 색의 '주조 hue' — 15도 구간별로 채도·명도 가중치를 모아 가장 두꺼운 구간의 평균 */
  domHue(list) {
    const B = 24, w = new Array(B).fill(0), sx = new Array(B).fill(0), sy = new Array(B).fill(0);
    list.forEach((c) => {
      if (!c || c.s < 12 || c.l < 6 || c.l > 94) return;
      const k = c.s * (1 - Math.abs(c.l - 50) / 50);
      const b = Math.min(B - 1, Math.floor(c.h / (360 / B)));
      w[b] += k; sx[b] += Math.cos((c.h * Math.PI) / 180) * k; sy[b] += Math.sin((c.h * Math.PI) / 180) * k;
    });
    let bi = -1, bv = 0;
    for (let i = 0; i < B; i++) if (w[i] > bv) { bv = w[i]; bi = i; }
    return bi < 0 ? null : ((Math.atan2(sy[bi], sx[bi]) * 180) / Math.PI + 360) % 360;
  },
  /* 기준색 — 색 정하기가 만든 강조색 */
  target() {
    const main = document.querySelector('.main');
    const cs = main ? getComputedStyle(main) : null;
    let c = cs ? this.parse(cs.getPropertyValue('--point-main')) : null;
    if (!c) { try { c = this.parse(state.seed); } catch (e) {} }
    return c;
  },
  /* ── 색 변환 규칙 (전 화면 공통) ── */
  hsl2rgb(h, s, l) {
    h = ((h % 360) + 360) % 360; s = Math.max(0, Math.min(100, s)) / 100; l = Math.max(0, Math.min(100, l)) / 100;
    const k = (n) => (n + h / 30) % 12, a = s * Math.min(l, 1 - l);
    const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
    return [Math.round(f(0) * 255), Math.round(f(8) * 255), Math.round(f(4) * 255)];
  },
  /* ── OKLab — 체감 밝기를 보존하기 위한 색 공간 ── */
  srgb2lin(v) { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); },
  lin2srgb(v) { v = v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(Math.max(0, v), 1 / 2.4) - 0.055; return Math.max(0, Math.min(255, Math.round(v * 255))); },
  rgb2ok(r, g, b) {
    const R = this.srgb2lin(r), G = this.srgb2lin(g), B = this.srgb2lin(b);
    const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B),
      m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B),
      s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
    const L = 0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s,
      A = 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s,
      Bb = 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s;
    return { L: L, C: Math.sqrt(A * A + Bb * Bb), h: Math.atan2(Bb, A) };
  },
  /* OKLCH → 선형 RGB. 색역 판정은 감마 전에 하는 게 싸고(제곱근 없음) 결과는 같다. */
  okLin(L, C, h) {
    const A = C * Math.cos(h), B = C * Math.sin(h);
    const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3,
      m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3,
      s = (L - 0.0894841775 * A - 1.2914855480 * B) ** 3;
    return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
      -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
      -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s];
  },
  inGamut(o) { return o[0] >= -0.001 && o[0] <= 1.001 && o[1] >= -0.001 && o[1] <= 1.001 && o[2] >= -0.001 && o[2] <= 1.001; },
  /* 색역 밖이면 밝기·색상은 두고 채도만 줄여 넣는다 — 채널을 자르면 색이 뭉개진다. */
  ok2rgb(L, C, h) {
    let o = this.okLin(L, C, h);
    if (!this.inGamut(o)) {
      let lo = 0, hi = C, ok = this.okLin(L, 0, h);
      for (let i = 0; i < 10; i++) {
        const mid = (lo + hi) / 2, t = this.okLin(L, mid, h);
        if (this.inGamut(t)) { lo = mid; ok = t; } else hi = mid;
      }
      o = ok;
    }
    return [this.lin2srgb(o[0]), this.lin2srgb(o[1]), this.lin2srgb(o[2])];
  },
  normRad(d) { while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; },
  mapRGB(r, g, b, P) {
    const c = rgbToHsl({ r, g, b });
    if (c.l <= 3 || c.l >= 97) return [r, g, b];  /* 완전 검정·흰색(글자·배경)은 그대로 */
    const o = this.rgb2ok(r, g, b);              /* 체감 밝기 o.L 은 끝까지 그대로 쓴다 */
    if (o.C < this.NEUTRAL_C) {
      /* 회색 면 — 기준색으로 옅게 물들인다(채도만, 밝기는 유지) */
      return this.ok2rgb(o.L, o.C + this.NEUTRAL_OK * (1 - o.C / this.NEUTRAL_C), P.hOk);
    }
    /* 경보(빨강·주황·노랑)·정상(초록)은 의미가 있는 색이라 그대로 둔다.
       나머지(시안의 브랜드 계열)는 기준색 둘레로 모아 준다 — 원래 색상 간의 간격은
       COMPRESS 만큼만 남겨, 파랑·보라·시안이 다 같이 기준색 계열로 넘어온다.
       (예전엔 주조색에서 먼 색일수록 덜 돌려서, 보라·시안이 파란색으로 남아 있었다.) */
    if (this.isSemantic(c.h, P.src)) return [r, g, b];
    const dev = this.normRad(o.h - P.srcOk);
    const C = o.C * P.chromaK, h1 = P.hOk + dev * this.COMPRESS;
    if (P.subOk == null) return this.ok2rgb(o.L, C, h1);
    const [from, to] = this.SUB_SPLIT, w = Math.max(0, Math.min(1, (Math.abs(dev) - from) / (to - from)));
    if (!w) return this.ok2rgb(o.L, C, h1);
    /* 색상각을 돌리며 섞으면 사이에 엉뚱한 색이 끼므로(빨강→남색 사이의 자주) 좌표로 섞는다 */
    const k = w * w * (3 - 2 * w), h2 = P.subOk + (dev - Math.sign(dev) * to) * this.COMPRESS;
    const x = (1 - k) * Math.cos(h1) + k * Math.cos(h2), y = (1 - k) * Math.sin(h1) + k * Math.sin(h2);
    return this.ok2rgb(o.L, C * Math.hypot(x, y), Math.atan2(y, x));
  },
  isSemantic(h, src) {
    for (const [a, b] of this.SEMANTIC) {
      if (h >= a && h <= b) return !(src >= a - 10 && src <= b + 10);
    }
    return false;
  },
  mapHex(hex, P) { const o = this.mapRGB(...Object.values(hexToRgb(hex)), P); return '#' + o.map((v) => v.toString(16).padStart(2, '0')).join(''); },
  /* ── 한진 SMART 통합관제 시안 ──
     주조색은 브랜드 파랑(#2861FF, 색상각 222°). 색을 그대로 둘 것:
       · 상태·경보 색이 곧 의미인 아이콘(단계 아이콘·마커·배지·도크 아이콘·라디오·구분선)
       · 도넛/막대/게이지 등 차트 계열색(계열을 색으로 구분한다)
       · 3D 건물 렌더와 밤하늘 배경(사진이라 색상만 돌리면 어색하다 → 픽셀을 다시 칠한다) */
  /* ── HANA Bank H.I.T 시안 ──
     주조색은 브랜드 초록(#009178, 색상각 169°). 색을 그대로 둘 것:
       · 상태·경보 색이 곧 의미인 아이콘(상태 점·배지·트렌드 화살표·단계 아이콘)
       · 도넛/막대/꺾은선 등 차트 계열색 · 로고 · 로그인 배경 사진 */
  HANA_OPT: {
    seed: '#009178', seededKey: 'wemb-hana-seeded', refHue: 169,
    keep: /(icon-widget-[\w-]+|icon-stage-[\w-]+|icon-flow-[\w-]+|icon-trend-[\w-]+|icon-action-[\w-]+|icon-field-[\w-]+|icon-nav-[\w-]+|status-[\w-]+|marker[-\d]*|badge|logo[-\w]*|divider[-\d]*|series[-\w]*|area[-\d]*|grid-line[-\d]*|axis-line[-\d]*|meter[-\w]*|track[-\d]*|arc[-\d]*|segment[-\d]*|btn-arrow-\w+)(-lt)?\.svg(\?|$)/i,
    raster: /(background|floor-plan|grid)[-\w]*\.(png|jpg)(\?|$)/i,
  },
  /* ── POSCO KDB CCTV 관제 시안 ──
     주조색은 브랜드 파랑(#004BFF, 색상각 222°). 색을 그대로 둘 것:
       · 상태·등급 색이 곧 의미인 것(전구·등급 배지·상태 칩)
       · 3D 건물 렌더와 밤하늘 배경(사진이라 색상만 돌리면 어색하다 → 픽셀을 다시 칠한다) */
  POSCO_OPT: {
    seed: '#004BFF', seededKey: 'wemb-posco-seeded', refHue: 222,
    keep: /(bulb[-\w]*|status-(critical|major|minor|warning|normal)-bg|btn-event-status-bg[-\d]*|logo-mark|icon-system-clock)(-lt)?\.svg(\?|$)/i,
    raster: /(background[-\w]*|building-image|body|click)\.(png|jpg)(\?|$)/i,
  },
  /* ── LS Electric STATCOM 시안 ──
     주조색은 브랜드 파랑(#2861FF, 색상각 224°). 색을 그대로 둘 것:
       · 상태·등급 색이 곧 의미인 것(상태 표지 marker · 등급 점 ellipse · 토글 손잡이 knob · 로고)
       · 바탕 사진과 3D 미니맵 렌더(사진이라 색상만 돌리면 어색하다 → 픽셀을 다시 칠한다) */
  /* ── 신한카드 정보보호 대시보드 시안 ──
     주조색은 지표 파랑(#4571FF, 색상각 226°). 색을 그대로 둘 것:
       · 로고(logo-mark · 보안등급 배지의 W 로고 exclude)
       · 바탕 사진(background*.png — 사진이라 색상만 돌리면 어색하다 → 픽셀을 다시 칠한다) */
  /* ── 우리은행 통합 대시보드 시안 ──
     주조색은 메뉴 · 구성도의 하늘 파랑(#09B6FB, 색상각 197°). 색을 그대로 둘 것:
       · 로고(logo-mark) · 상태 등급 표지(marker-critical · major · minor · warning · normal) — 색이 곧 뜻
       · 바탕 사진 · 3D 장비 렌더 · 구성도 무늬(사진이라 색상만 돌리면 어색하다 → 픽셀을 다시 칠한다) */
  /* ── 공장 전력설비 시안 ──
     주조색은 패널 테두리 · 빛의 하늘 파랑(#48B0E5, 색상각 200°). 색을 그대로 둘 것:
       · 로고 · 등급 표지(marker · marker-1~3) — 색이 곧 뜻
       · 3D 렌더(hero-image · map-image) — 숲 · 건물 사진이라 색을 돌리면 어색하다. 판 · 선 · 빛만 따라간다 */
  PLANT_OPT: {
    seed: '#48B0E5', seededKey: 'wemb-plant-seeded', refHue: 200,
    keep: /(^|\/)(logo-mark|marker(-[123])?|hero-image|map-image)(-lt)?\.(svg|png)(\?|$)/i,
    raster: /$^/,
  },
  /* ── STATCOM HMI 시안 ──
     주조색은 시안 파랑(#00B9F0, 색상각 194°). 색을 그대로 둘 것:
       · 로고 · 3D 장면 · 설비 사진 · 미니맵 · 공정 사진 — 그림이라 색을 돌리면 어색하다. 판 · 선 · 글자만 따라간다 */
  /* 신사업 관리 시안 — 주조색은 하늘색(#7FD3FA, 색상각 199°). 색을 그대로 둘 것: 로고 · 터빈 · 태양광 패널 사진 · 국기 · 단계 배지.
     지도 그림과 판 · 선 · 글자는 따라간다 */
  /* 무선망 통합관리 시안 — 주조색은 남색(#0C4DA1, 색상각 214°). 색을 그대로 둘 것: 3D 조감도 · 통신실 렌더 · 바탕 그림 · 상태 표시(초록 · 빨강) · 장비 그림자.
     판 · 선 · 글자 · 메뉴 아이콘 · 차트는 따라간다 */
  /* 스마트 도면관리 시안 — 주조색은 파랑(#3967FD, 색상각 226°). 색을 그대로 둘 것: 바탕 사진 · CCTV 사진 · 유리 아이콘 그림.
     판 · 선 · 글자 · 단추 · 아이콘 · 차트는 따라간다 */
  /* 스마트 오피스 시안 — 주조색은 파랑보라(#657AFF, 색상각 232°). 색을 그대로 둘 것: 도면 그림(평면도 · 히트맵).
     판 · 선 · 글자 · 단추 · 아이콘 · 차트는 따라간다 */
  OFFICE_OPT: {
    seed: '#657AFF', seededKey: 'wemb-office-seeded', refHue: 232,
    keep: /(^|\/)(plan-image[-\w]*|30-f-012[-\w]*|heatmap[-\w]*|floor-plan[-\w]*)(\.(svg|png|jpg))?(\?|$)/i,
    raster: /$^/,
  },
  /* 스마트 플랜트 가스 모니터링 시안 — 주조색은 시안(#00BBFF, 색상각 196°). 색을 그대로 둘 것:
     바탕 사진 · 공장 평면도 · 메뉴 카드 받침/유리 구 · 메뉴 아이콘 · 상태 배지/전구 · 센서 표지(색이 곧 뜻). 판 · 선 · 글자 · 미터는 따라간다 */
  /* 스마트 산단 디지털 트윈 시안 — 주조색은 강조 파랑(#0088FF, 색상각 208°). 색을 그대로 둘 것:
     위성 지도 · 3D 렌더(사업장 · 지게차 · 온도) · 화면 바탕 사진 · 등급 구슬(Badge) · 상태 전구 · 그래프 선(색이 곧 뜻).
     판 · 선 · 글자 · 단추 · 아이콘 · 내비는 따라간다 */
  INDPARK_OPT: {
    seed: '#0088FF', seededKey: 'wemb-indpark-seeded', refHue: 208,
    keep: /(^|\/)(map\.png|screen-[-\w]*\.(png|jpg)|badge-[-\w]*|indicator[-\w]*|data(-\d+)?\.svg|glyph[-\w]*|part(-\d+)?\.svg|button-close-2(-lt)?\.svg)(\.(svg|png|jpg))?(\?|$)/i,
    raster: /$^/,
  },
  /* 통합 운영 원뷰 시안 — 주조색은 강조 파랑(#2F80FF, 색상각 216°). 색을 그대로 둘 것:
     3D 노드 그림(구슬 · 큐브 · 장비) · 화면 바탕 · 장식 그림 · 그래프 선 · 범례 점 · 상태 점(색이 곧 뜻).
     판 · 선 · 글자 · 단추 · 아이콘 · 내비는 따라간다 */
  ONEVIEW_OPT: {
    seed: '#2F80FF', seededKey: 'wemb-oneview-seeded', refHue: 216,
    keep: /(^|\/)(line-[-\w]*|key-[-\w]*|dot-[-\w]*|image(-\d+)*|shape(-\d+)*|center|background(-\d+)?|indicator[-\w]*)(-lt)?\.(svg|png|jpg)(\?|$)/i,
    raster: /$^/,
  },
  /* 데이터센터 통합 모니터링 시안 — 주조색은 시안 파랑(#2575D5, 색상각 213°). 색을 그대로 둘 것:
     3D 렌더(scene-image) · 평면 계통도(diagram-image) · 설비 사진 · 3D 모형 · 카드 장비 그림(1.png) · 층 판 · 작업자 표시 ·
     등급 점(circle: CR 빨강 · WA 하늘 · NO 초록) · 빨간 경보 표지(arrow · arrow-1 · icon-7 · track) · 체크 표시 — 색이 곧 뜻이거나 사진이다.
     판 · 선 · 글자 · 단추 · 아이콘 · 내비 · 바탕 빛 번짐은 따라간다 */
  /* 스마트 빌딩 에너지 관리 시안 — 주조색은 단추 테두리 · 막대 파랑(#568DFF, 색상각 221°). 색을 그대로 둘 것:
     3D 건물 · 층 렌더 · 화면 바탕 사진 · 건물 아이콘(사진 + 면) · 차트 선/면(범례 색이 곧 뜻).
     판 · 선 · 글자 · 단추 · 아이콘 · 내비는 따라간다 */
  /* 증권 통합관제 시안 — 주조색은 패널 테두리 파랑(#57A2FE, 색상각 213°). 색을 그대로 둘 것:
     화면 바탕 사진 · 3D 서버 · 큐브 렌더(image · facet · body) · 등급 점(circle) · 차트 선/면(data · arc · donut — 범례 색이 곧 뜻).
     판 · 선 · 글자 · 단추 · 아이콘 · 내비는 따라간다 */
  SECMON_OPT: {
    seed: '#57A2FE', seededKey: 'wemb-secmon-seeded', refHue: 213,
    keep: /(^|\/)(image(-[\w]+)*|background(-[\w]+)?|facet-[-\w]*|body(-[\w]+)*|masked-visual(-[\w]+)*|circle(-[\w]+)*|data(-[\w]+)*|arc(-[\w]+)*|donut(-[\w]+)*|bar(-[\w]+)*|shape(-[\w]+)*)(-lt)?\.(svg|png|jpg)(\?|$)/i,
    raster: /$^/,
  },
  BEMS_OPT: {
    seed: '#568DFF', seededKey: 'wemb-bems-seeded', refHue: 221,
    keep: /(^|\/)(view-[-\w]*|background(-[\w]+)?|image(-[\w]+)*|facet-[-\w]*|shadow(-[\w]+)*|reflection(-[\w]+)*|data|line-[-\w]*|slider[-\w]*|bullet(-\d+)?|icon-trend-[-\w]*)(-lt)?\.(svg|png|jpg)(\?|$)/i,
    raster: /$^/,
  },
  DATACENTER_OPT: {
    seed: '#2575D5', seededKey: 'wemb-datacenter-seeded', refHue: 213,
    keep: /(^|\/)(scene-image[-\w]*|diagram-image[-\w]*|equipment-(photo|model)|1|floor-plate[-\w]*|worker-icon[-\w]*|dot-p-[-\w]*|circle(-\d+)?|arrow(-1)?|icon-7|track|pedestal[-\w]*|checkbox[-\w]*|path-2-2|marker-current)(-lt)?\.(svg|png|jpg)(\?|$)/i,
    raster: /$^/,
  },
  GASMON_OPT: {
    seed: '#00BBFF', seededKey: 'wemb-gasmon-seeded', refHue: 196,
    keep: /(^|\/)(screen-main[-\w]*\.jpg|floor-plan[-\w]*\.png|platform[-\w]*|orb[-\w]*|body[-\w]*|cloud[-\w]*|figure[-\w]*|lens[-\w]*|highlight[-\w]*|light[-\w]*|shadow[-\w]*|status-[-\w]*|btn-event-status[-\w]*|marker-sensor[-\w]*|background-1(-lt)?\.svg|background-2-2(-lt)?\.svg)(\.(svg|png|jpg))?(\?|$)/i,
    raster: /$^/,
  },
  DRAWING_OPT: {
    seed: '#3967FD', seededKey: 'wemb-drawing-seeded', refHue: 226,
    keep: /(^|\/)(background[-\w]*\.(png|jpg)|viewer[-\w]*|icon-image[-\w]*|logo-wemb-studio[-\w]*|service-name[-\w]*|required-mark[-\w]*)(\.(svg|png|jpg))?(\?|$)/i,
    raster: /$^/,
  },
  WNMS_OPT: {
    seed: '#0C4DA1', seededKey: 'wemb-wnms-seeded', refHue: 214,
    keep: /(^|\/)(scene-image|background|marker|icon-status|shadow|highlight|pedestal)[-\w]*\.(svg|png|jpg)(\?|$)/i,
    raster: /$^/,
  },
  /* 발전소 디지털트윈 방재 — 주조색은 파랑(#2A74F4, 색상각 218°). 색을 그대로 둘 것: 3D 장면 · 건물 그림 · 로그인 사진 · 바탕 그림 · 화재 표지 · 등급 · 경보 색.
     판 · 선 · 글자 · 아이콘 · 차트는 따라간다 */
  /* 복합화력 설비정보 디지털트윈 — 주조색은 파랑(#0073FF, 색상각 213°). 색을 그대로 둘 것: 3D 설비 그림 · 계통도 그림(과 그 다크 사본) · 로고 · 상태 칩.
     판 · 선 · 글자 · 아이콘 · 차트는 따라간다 */
  /* 스마트팩토리 에너지관리 디지털트윈 — 주조색은 하늘 파랑(#009DFF, 색상각 203°). 색을 그대로 둘 것: 3D 설비 그림 · 장비 사진 · 미니맵 · 바탕 사진 · 로고(과 그 다크 사본).
     판 · 선 · 글자 · 아이콘 · 차트는 따라간다 */
  FEMS_OPT: {
    seed: '#009DFF', seededKey: 'wemb-fems-seeded', refHue: 203,
    keep: /(^|\/)(3-dscene|equipment-image|map|base|logo)[-\w]*\.(svg|png|jpg)(\?|$)/i,
    raster: /$^/,
  },
  CCPP_OPT: {
    seed: '#0073FF', seededKey: 'wemb-ccpp-seeded', refHue: 213,
    keep: /(^|\/)(3-dscene|diagram-image|glyph-dk|glyph\.svg|logo)[-\w]*\.(svg|png|jpg)(\?|$)/i,
    raster: /$^/,
  },
  PLANTDP_OPT: {
    seed: '#2A74F4', seededKey: 'wemb-plantdp-seeded', refHue: 218,
    keep: /(^|\/)(stage-|screen-|background|fire-marker|vector-2|divider-1|ellipse|disability)[-\w]*\.(svg|png|jpg)(\?|$)/i,
    raster: /$^/,
  },
  NEWBIZ_OPT: {
    seed: '#7FD3FA', seededKey: 'wemb-newbiz-seeded', refHue: 199,
    keep: /(^|\/)(logo-mark|turbine-image|solar-panel-image|flag|mask-?group|artwork|ellipse|shape|path)[-\w]*(-lt)?\.(svg|png)(\?|$)/i,
    raster: /$^/,
  },
  STATCOM_OPT: {
    seed: '#00B9F0', seededKey: 'wemb-statcom-seeded', refHue: 194,
    keep: /(^|\/)(logo-image|scene-image|map-image|equipment-image|thumbnail|hero-image|marker)(-[\d-]+)?(-lt)?\.(svg|png)(\?|$)/i,
    raster: /$^/,
  },
  WOORI_OPT: {
    seed: '#09B6FB', seededKey: 'wemb-woori-seeded', refHue: 197,
    keep: /(logo-mark[-\d]*|marker-(critical|major|minor|warning|normal)[-\d]*)(-lt)?\.svg(\?|$)/i,
    raster: /(background|visual|cube|building)[-\w]*\.(png|jpg)(\?|$)/i,
  },
  SHINHAN_OPT: {
    seed: '#4571FF', seededKey: 'wemb-shinhan-seeded', refHue: 226,
    keep: /(logo-mark[-\d]*|exclude[-\d]*)(-lt)?\.svg(\?|$)/i,
    raster: /background[-\d]*\.(png|jpg)(\?|$)/i,
  },
  LSELECTRIC_OPT: {
    seed: '#2861FF', seededKey: 'wemb-lselectric-seeded', refHue: 224,
    keep: /(marker[-\w]*|ellipse[-\d]*|knob[-\d]*|logo-mark[-\d]*|battery[-\d]*|plug|fan-[\w-]+|plot[-\d]*)(-lt)?\.svg(\?|$)|(visual[-\d]*|thermal-image|chart-image[-\d]*)\.png(\?|$)/i,
    /* ↑ 냉각팬(fan-*)은 상태색(동작 초록 · 중지 회색 · 과부하 주황 · 고장 빨강)이 곧 뜻 · 상태정보 Plot 은 4단계/3단계 기준선 색이 범례와 짝 ·
         펌프 표지(marker-running/stopped)도 운전 색을 지킨다 */
    /* ↑ ACB 진단 팝업의 장비 사진(visual*) · 열화상(thermal-image) · PD 차트(chart-image*)는 색이 곧 데이터라 칠하지 않는다 */
    raster: /(background|map-image)\.(png|jpg)(\?|$)/i,
  },
  HANJIN_OPT: {
    seed: '#2861FF', seededKey: 'wemb-hanjin-seeded', refHue: 222,
    keep: /(icon-stage-[\w-]+|icon-dock-[\w-]+|icon-map-[\w-]+|icon-system-[\w-]+|icon-action-[\w-]+|marker[-\d]*|badge|radio|divider[-\d]*|bullet|data[-\d]*|bar[-\w]*|meter[-\w]*|guide-ring|logo|track[-\d]*|average-line|axis-line|grid-line[-\d]*|part[-\d]*|ramp)(-lt)?\.svg(\?|$)/i,
    raster: /(base|building-image)\.png(\?|$)/i,
  },
};
