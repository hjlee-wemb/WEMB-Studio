// tint-core.js 다시 뽑기:  node app/_gen/mk-tint-core.js "<V1 WEMB Studio 폴더>"
// V1 js/templates/image.js 의 TPLTINT 상수 · 색 변환(NEUTRAL_OK ~ mapHex)과 템플릿별 *_OPT 표(HANA_OPT ~ HANJIN_OPT),
// js/theme/color.js 의 hexToRgb · rgbToHsl 를 그대로 잘라 붙인다. 경계는 행 번호가 아니라 내용으로 찾는다.
const fs = require('fs');
const path = require('path');
const V1 = process.argv[2];
if (!V1) { console.error('V1 폴더를 인자로 주세요'); process.exit(1); }
const read = (p) => fs.readFileSync(path.join(V1, p), 'utf8').replace(/\r\n/g, '\n').split('\n');
const img = read('js/templates/image.js');
const col = read('js/theme/color.js');
const find = (arr, re, from) => { for (let i = from || 0; i < arr.length; i++) if (re.test(arr[i])) return i; throw new Error('못 찾음: ' + re); };

const a0 = find(img, /^  NEUTRAL_OK:/);
const a1 = find(img, /^  mapHex\(/, a0);
const b0 = find(img, /^  HANA_OPT: \{/, a1) - 0;
/* HANA_OPT 앞의 설명 주석부터 — 바로 위 '/* ── 한진' 주석 묶음 시작을 찾는다 */
let b0c = b0; while (b0c > 0 && /^\s*(\/\*|\*|[^\s].*\*\/$|[^:]*[가-힣])/.test(img[b0c - 1]) && !/^  [a-zA-Z]+\(/.test(img[b0c - 1])) b0c--;
const hj = find(img, /^  HANJIN_OPT: \{/, b0);
const b1 = find(img, /^  \},$/, hj);
const c0 = find(col, /^function hexToRgb/);
const c1 = find(col, /^function rgbToHsl/);
let c2 = c1; while (!/^}$/.test(col[c2])) c2++;

const out = [
  '/* ── 색 엔진 핵심 — V1 WEMB Studio 의 템플릿 색 바꾸기(js/templates/image.js TPLTINT)를 그대로 옮긴 것 ──',
  '   자동 생성: app/_gen/mk-tint-core.js. 손으로 고치지 말고 V1 을 고친 뒤 다시 뽑을 것.',
  '   OKLab 에서 체감 밝기는 그대로 두고 색상만 옮긴다 · 경보/정상 색은 보호한다 · 템플릿별 기준 색상각(refHue) · 그대로 둘 그림(keep). */',
  col.slice(c0, c2 + 1).join('\n'),
  'window.hexToRgb = hexToRgb;',
  'window.rgbToHsl = rgbToHsl;',
  'window.TINT_CORE = {',
  img.slice(a0, a1 + 1).join('\n'),
  img.slice(b0c, b1 + 1).join('\n'),
  '};',
  '',
].join('\n');
fs.writeFileSync(path.join(__dirname, '..', 'js', 'tint-core.js'), out);
console.log('tint-core.js', out.split('\n').length, '행 ·', (out.match(/_OPT: \{/g) || []).length, '개 템플릿 표');
