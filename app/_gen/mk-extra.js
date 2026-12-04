// V2 블록에 없던 템플릿(LS Electric STATCOM DCIM · SK하이닉스 이천 FMS)의 등록 목록 → app/extra/extra-assets.js
// node app/_gen/mk-extra.js
//
// 두 템플릿은 V1 에서 다른 템플릿과 등록 형식이 달라(에셋 목록 없음 · 인라인 SVG · 그림 파일) V2 스톡이 읽지 못했다.
// 화면 빌더 · CSS 는 이미 src/ 에 복사돼 있으니 여기서는 '어느 빌더 · 어느 시트 · 어떤 뿌리' 만 적는다.
//   screens: 접두어 → { build, css, light, base, title, root?(뿌리 클래스 접두어), rootCls?(뿌리 클래스 통째), deps?(같이 실을 화면 시트), popTheme?, autoIds?(노드 id 없는 SVG 화면 — <g id> 에 노드 id 를 붙인다) }
//   items:   { id, cat, name, w, h, html | src } — 화면에서 잘라 오지 않는 에셋(인라인 SVG · 그림 파일)
// 화면 안 기업 이름이 아니라 묶음 · 화면 제목이므로 업무 이름만 쓴다(고객사 이름 없이).
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..', '..');
global.window = {};
require(path.join(ROOT, 'src', 'skhynix-assets.js'));
require(path.join(ROOT, 'src', 'icheon-assets.js'));

/* ── LS Electric — STATCOM 화면(lsm) · 데이터센터(lsd) + STATCOM 위에 팝업을 얹은 8장(V1 js/templates/lselectric.js 와 같은 짝) ── */
const LS_BASE = 'src/lselectric/';
const lsPop = (px, build, title) => ({ build, css: px.toUpperCase() + '_CSS', light: px.toUpperCase() + '_LIGHT_CSS', base: LS_BASE, root: 'lsm', deps: ['lsm'], popTheme: true, title: 'STATCOM DCIM — ' + title });
const LSELECTRIC = {
  base: LS_BASE,
  screens: {
    lsm: { build: 'build_lsm', css: 'LSM_CSS', light: 'LSM_LIGHT_CSS', base: LS_BASE, title: 'STATCOM DCIM — STATCOM' },
    lsd: { build: 'build_lsd', css: 'LSD_CSS', light: 'LSD_LIGHT_CSS', base: LS_BASE, title: 'STATCOM DCIM — Data Center' },
    lsa: lsPop('lsa', 'build_lsm_acb', 'ACB 진단(1단)'),
    lsy: lsPop('lsy', 'build_lsm_system', '계통 진단'),
    lse: lsPop('lse', 'build_lsm_energy', '에너지 진단'),
    lst: lsPop('lst', 'build_lsm_transformer', '상태정보(변압기)'),
    lsp: lsPop('lsp', 'build_lsm_acroom', 'AC전원실 전압/전류'),
    lsb: lsPop('lsb', 'build_lsm_charger', '충전기/배터리 운영상태'),
    lsc: lsPop('lsc', 'build_lsm_cooling', '냉각설비 상태 정보'),
    lsr: lsPop('lsr', 'build_lsm_alarm', '알림'),
  },
};

/* ── SK하이닉스 이천 — 1층 시설 디지털 트윈(인라인 SVG 화면 skx + 팝업 skxp) ── */
const vb = (html) => { const m = /viewBox="\s*[-\d.]+\s+[-\d.]+\s+([\d.]+)\s+([\d.]+)"/.exec(html); return m ? [Math.ceil(+m[1]), Math.ceil(+m[2])] : [120, 120]; };
const SKX = window.__SKX_ASSETS;
const CAT = { symbols: 'symbol', icons: 'icon', charts: 'chart', panels: 'panel', events: 'event' };
const skxItems = [];
Object.keys(CAT).forEach((k) => (SKX[k] || []).forEach((a) => {
  const [w, h] = vb(a.html);
  skxItems.push({ id: 'skx_' + a.id, cat: CAT[k], name: a.name, w, h, html: a.html });
}));
const SKHYNIX = {
  base: 'src/',
  screens: {
    skx: { build: 'buildSkhynixScreen', css: 'SKHYNIX_CSS', base: 'src/', rootCls: 'skx-screen', autoIds: true, title: '반도체 FMS 디지털 트윈 — 1층 시설 현황' },
    skxp: { build: 'buildSkhynixPopup', css: 'SKHYNIX_POPUP_CSS', base: 'src/', title: '반도체 FMS 디지털 트윈 — UPS 상세(팝업)' },
  },
  items: skxItems,
};

/* ── SK하이닉스 이천 — FMS 허브(skh) · 항온항습기 상세(skv). 라이트가 원본이고 다크 시트를 같이 깐다 ── */
const svgSize = (rel) => {
  const f = path.join(ROOT, rel.split('?')[0]);
  if (!fs.existsSync(f)) return null;
  const s = fs.readFileSync(f, 'utf8').slice(0, 2000);
  const w = /<svg[^>]*\swidth="([\d.]+)/.exec(s), h = /<svg[^>]*\sheight="([\d.]+)/.exec(s);
  if (w && h) return [Math.ceil(+w[1]), Math.ceil(+h[1])];
  return vb(s);
};
const ICH = window.__ICHEON_ASSETS;
const ichItems = [];
Object.keys(CAT).forEach((k) => (ICH[k] || []).forEach((a) => {
  const sz = a.src && svgSize(a.src);
  if (!sz) return;
  /* SVG 파일은 <img> 로 그리면 안을 고를 수 없다 → 아이콘이 아니면 인라인 SVG 로 싣는다(stock 이 도형마다 노드 id 를 붙임). PNG 는 그림 한 장 그대로 */
  if (CAT[k] !== 'icon' && /\.svg$/i.test(a.src.split('?')[0])) {
    const svg = fs.readFileSync(path.join(ROOT, a.src.split('?')[0]), 'utf8').replace(/<\?xml[^>]*>|<!--[\s\S]*?-->|<!DOCTYPE[^>]*>/g, '').trim();
    ichItems.push({ id: 'ich_' + a.id, cat: CAT[k], name: a.name, w: sz[0], h: sz[1], html: svg });
    return;
  }
  ichItems.push({ id: 'ich_' + a.id, cat: CAT[k], name: a.name, w: sz[0], h: sz[1], src: a.src });
}));
const ICHEON = {
  base: 'src/',
  screens: {
    /* brandLogo — 헤더 'logo' 칸의 기업 로고 그림을 WEMB Studio 로고(app/brand, Figma JtsICEVZgtSgLzLZ4kw8OR 91:2496)로 바꿔 그린다(stock.screenHtml) */
    skh: { build: 'buildSkhynixHub', css: 'SKHYNIX_HUB_CSS', light: 'SKHYNIX_HUB_DARK_CSS', base: 'src/skhynix-hub/', title: '반도체 FMS 허브 — 메인', brandLogo: true },
    skv: { build: 'buildSkhynixHvac', css: 'SKHYNIX_HVAC_CSS', light: 'SKHYNIX_HVAC_DARK_CSS', base: 'src/skhynix-hvac/', title: '반도체 FMS 허브 — 항온항습기 상세', brandLogo: true },
  },
  items: ichItems,
};

const out = path.join(ROOT, 'app', 'extra');
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'extra-assets.js'),
  '/* 자동 생성 — app/_gen/mk-extra.js. LS Electric STATCOM DCIM · SK하이닉스 이천 FMS 를 V2 블록으로. 손으로 고치지 말고 다시 뽑을 것. */\n' +
  'window.__LSELECTRIC_ASSETS = ' + JSON.stringify(LSELECTRIC) + ';\n' +
  'window.__SKHYNIX_V2_ASSETS = ' + JSON.stringify(SKHYNIX) + ';\n' +
  'window.__ICHEON_V2_ASSETS = ' + JSON.stringify(ICHEON) + ';\n');
console.log('LS 화면', Object.keys(LSELECTRIC.screens).length, '· SKX 화면', Object.keys(SKHYNIX.screens).length, '에셋', skxItems.length, '· 허브 화면', Object.keys(ICHEON.screens).length, '에셋', ichItems.length);
