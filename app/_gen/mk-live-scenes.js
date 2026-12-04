/* node app/_gen/mk-live-scenes.js "<V1 WEMB Studio 폴더>"
   V1 의 js/templates/*.js 에서 '장면 이름 → 화면 빌더' 표를 뽑아 app/live/live-scenes.js 로 쓴다.
   V1 라이브 스크립트(src/*-live.js)는 화면을 옮길 때 window.__goto<템플릿>Scene(장면) 을 부른다 — V2 미리보기가 이 표로
   장면 → 빌더 → 화면 접두어를 찾아, 프로젝트 안에서 그 화면이 깔린 페이지로 넘긴다. */
const fs = require('fs');
const path = require('path');
const V1 = process.argv[2];
if (!V1) { console.error('V1 폴더를 넘겨 주세요'); process.exit(1); }
const dir = path.join(V1, 'js', 'templates');
const out = {};
for (const f of fs.readdirSync(dir)) {
  const s = fs.readFileSync(path.join(dir, f), 'utf8');
  const re = /(?:^|[\s,{])'?([a-z][\w-]*)'?\s*:\s*\{[^{}]*?build:\s*'(build[_A-Za-z0-9]+)'/g;
  let m; const mp = {};
  while ((m = re.exec(s))) mp[m[1]] = m[2];
  if (Object.keys(mp).length) out[f.replace(/\.js$/, '')] = mp;
}
/* tpl-modules 표에 적힌 장면도 더한다(V1 표에 없는 것) */
const tm = fs.readFileSync(path.join(__dirname, '..', '..', 'js', 'core', 'tpl-modules.js'), 'utf8');
const T = eval('(' + tm.match(/const T = (\{[\s\S]*?\n  \});/)[1] + ')');
Object.keys(T).forEach((tpl) => T[tpl].forEach((x) => { if (x.scene && x.build) { out[tpl] = out[tpl] || {}; if (!out[tpl][x.scene]) out[tpl][x.scene] = x.build[0]; } }));
const dst = path.join(__dirname, '..', 'live');
fs.mkdirSync(dst, { recursive: true });
fs.writeFileSync(path.join(dst, 'live-scenes.js'), '/* 생성물 — app/_gen/mk-live-scenes.js. 템플릿 → { 장면 이름: 화면 빌더 } */\nwindow.__LIVE_SCENES = ' + JSON.stringify(out) + ';\n');
console.log('템플릿', Object.keys(out).length, '장면', Object.values(out).reduce((n, m) => n + Object.keys(m).length, 0));
