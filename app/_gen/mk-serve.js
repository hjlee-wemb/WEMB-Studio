// serve.ps1 다시 만들기:  node app/_gen/mk-serve.js "<V1 WEMB Studio 폴더>"
// V1 serve-local.ps1 을 그대로 복사하고 포트(5520) · 이름만 바꾼다 — V1(5510)과 나란히 켜지고 저장소(브라우저 주소별)도 따로다.
const fs = require('fs');
const path = require('path');
const V1 = process.argv[2];
let s = fs.readFileSync(path.join(V1, 'serve-local.ps1'), 'utf8');
const swap = (a, b) => { if (!s.includes(a)) throw new Error('못 찾음: ' + a); s = s.split(a).join(b); };
s = s.replace(/^# WEMB Studio - local server[^\n]*\n# Started by[^\n]*\n/,
  '# WEMB Studio V2 - local server (no install needed; Windows PowerShell 5.1+)\n' +
  '# Started by "WEMB Studio V2 켜기.cmd" next to this file. Serves this folder at http://localhost:5520/ and opens the browser.\n' +
  '# Made from V1 serve-local.ps1 by app/_gen/mk-serve.js - only the port (5520) and names differ, so V1 (5510) and V2 run side by side.\n');
swap('[int]$Port = 5510', '[int]$Port = 5520');
swap('WEMB Studio  ->', 'WEMB Studio V2  ->');
swap('WEMB Studio is already running', 'WEMB Studio V2 is already running');
swap("$r.Content -match 'WEMB'", "$r.Content -match 'WEMB Studio V2'");
fs.writeFileSync(path.join(__dirname, '..', '..', 'serve.ps1'), s);
console.log('serve.ps1 ok');
