// 분자 라이브러리(src/atomic) → V2 블록 목록(app/molecules/mol-catalog.js)
// node app/_gen/mk-molecules.js
//
// 분자 하나 = 대표 변형(firstVariant) 하나. 변형 마크업을 복사하지 않고 '템플릿 화면 접두어 + 노드 id' 만 적는다 —
// V2 는 패널 · 차트처럼 화면 빌더가 만든 DOM 에서 노드 id 로 잘라 그리므로, 글로벌 스타일 색 · 요소 편집이 그대로 된다.
// 크기는 분자 라이브러리가 잰 상자(measure.json → 템플릿 → 인스턴스)에서.
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..', '..');
const A = path.join(ROOT, 'src', 'atomic');
const lib = JSON.parse(fs.readFileSync(path.join(A, 'library.json'), 'utf8'));
const measure = JSON.parse(fs.readFileSync(path.join(A, 'measure.json'), 'utf8'));

const SKIP = new Set((fs.existsSync(path.join(__dirname, 'mol-skip.json')) ? JSON.parse(fs.readFileSync(path.join(__dirname, 'mol-skip.json'), 'utf8')).ids : []));
const items = [];
const miss = {};
const no = (k) => (miss[k] = (miss[k] || 0) + 1);
for (const m of lib.molecules) {
  if (SKIP.has(m.id)) { no('그려도 빈 것(mol-skip.json)'); continue; }
  const vid = m.firstVariant;
  const vf = path.join(A, 'variants', vid + '.json');
  if (!vid || !fs.existsSync(vf)) { no('변형 파일 없음'); continue; }
  const v = JSON.parse(fs.readFileSync(vf, 'utf8'));
  const px = /^(.+)-root$/.exec(v.rootClass || '');
  const nid = /data-node-id="([^"]+)"/.exec(v.html || '');
  const use = (v.uses || [])[0];
  const box = use && measure[use.template] && measure[use.template].boxes && measure[use.template].boxes[use.instance];
  if (!px || !nid) { no('접두어 · 노드 id 없음'); continue; }
  if (!box || !(box.w > 1) || !(box.h > 1)) { no('잰 크기 없음'); continue; }
  items.push({
    id: 'mol:' + m.id,
    role: m.role,
    name: m.name || m.origName || m.role,
    sample: (m.texts || []).slice(0, 3).join(' · '),
    px: px[1],
    nid: nid[1],
    w: Math.ceil(box.w),
    h: Math.ceil(box.h),
    n: m.instanceCount || 1,
  });
}
const out = path.join(ROOT, 'app', 'molecules');
fs.mkdirSync(out, { recursive: true });
const head = '/* 자동 생성 — app/_gen/mk-molecules.js. 분자 라이브러리(src/atomic)의 분자를 V2 블록으로. 손으로 고치지 말고 다시 뽑을 것. */\n';
fs.writeFileSync(path.join(out, 'mol-catalog.js'), head + 'window.__MOLECULES = ' + JSON.stringify({ roles: lib.roles, items }) + ';\n');
const byRole = {};
items.forEach((i) => (byRole[i.role] = (byRole[i.role] || 0) + 1));
console.log('분자', lib.molecules.length, '→ 블록', items.length, '빠짐', JSON.stringify(miss));
console.log(JSON.stringify(byRole));
