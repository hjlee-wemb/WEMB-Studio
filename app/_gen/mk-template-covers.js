// 사용법: node app/_gen/mk-template-covers.js
// 템플릿 묶음별 첫 화면을 한 장으로 묶어 시작 화면에서 곧바로 보여 준다.
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { setTimeout: wait } = require('node:timers/promises');
const { connect } = require('./mk-panel-designs');

const root = path.join(__dirname, '..', '..');
const url = process.env.V2_URL || pathToFileURL(path.join(root, 'index.html')).href;
const chrome = process.env.CHROME || [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome', '/usr/bin/chromium',
].find((file) => fs.existsSync(file));
const cols = 5, tileW = 384, tileH = 216;

async function generate(browser) {
  const { targetInfos } = await browser.send('Target.getTargets');
  const targetId = targetInfos.find((target) => target.type === 'page').targetId;
  const { sessionId } = await browser.send('Target.attachToTarget', { targetId, flatten: true });
  const send = (method, params) => browser.send(method, params, sessionId);
  async function evaluate(expression) {
    const reply = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (reply.exceptionDetails) throw new Error(reply.exceptionDetails.exception?.description || reply.exceptionDetails.text);
    return reply.result.value;
  }
  const navigation = await send('Page.navigate', { url });
  if (navigation.errorText) throw new Error(navigation.errorText);
  for (let n = 0; n < 100 && !(await evaluate('Boolean(document.querySelector("[data-start=tpl]"))').catch(() => false)); n++) await wait(80);
  const screens = await evaluate(`WEMB2.stock.libs().filter((l) => l.key !== 'standard').map((l) => WEMB2.stock.search('', { cat: 'screen', lib: l.key })[0]).filter(Boolean)`);
  if (!screens.length) throw new Error('템플릿 화면이 비어 있어요.');
  const rows = Math.ceil(screens.length / cols), width = cols * tileW, height = rows * tileH;
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });

  const render = async (screens, cols, tileW, tileH) => {
    const { stock, tint } = WEMB2;
    tint.apply({});
    const grid = document.createElement('div');
    grid.style.cssText = `position:fixed;inset:0;z-index:100000;display:grid;grid-template-columns:repeat(${cols},${tileW}px);grid-auto-rows:${tileH}px;align-content:start;background:#0b0d14;`;
    document.body.append(grid);
    await stock.ready(screens);
    for (const screen of screens) {
      const tile = document.createElement('div');
      tile.className = 'gs-pcover';
      tile.dataset.theme = screen.defTheme;
      const html = stock.render(screen, screen.defTheme);
      if (!html) throw new Error('미리보기를 그릴 수 없어요: ' + screen.id);
      tile.innerHTML = `<div class="gs-cfit" style="width:${screen.w}px;height:${screen.h}px;transform:translate(-50%,-50%) scale(${tileW / screen.w})">${html}</div>`;
      grid.append(tile);
      tint.paintImages(tile);
    }
    grid.querySelectorAll('img').forEach((image) => { image.loading = 'eager'; });
    await Promise.race([Promise.allSettled([...grid.querySelectorAll('img')].map((image) => image.decode())), new Promise((resolve) => setTimeout(resolve, 6500))]);
    await document.fonts.ready;
  };
  await evaluate(`(${render})(${JSON.stringify(screens)}, ${cols}, ${tileW}, ${tileH})`);
  await wait(900);
  const { data } = await send('Page.captureScreenshot', { format: 'webp', quality: 82 });
  const output = path.join(root, 'app', 'extra');
  fs.writeFileSync(path.join(output, 'template-covers.webp'), Buffer.from(data, 'base64'));
  const manifest = { cols, rows, screens: screens.map((screen) => screen.id) };
  fs.writeFileSync(path.join(output, 'template-covers.js'), '/* 자동 생성 — node app/_gen/mk-template-covers.js */\nwindow.__WEMB_TEMPLATE_COVERS = ' + JSON.stringify(manifest) + ';\n');
  console.log('템플릿 미리보기', screens.length + '개');
}

async function main() {
  if (!chrome) throw new Error('Chrome 실행 파일을 설치하거나 CHROME에 경로를 지정하세요.');
  const temp = fs.realpathSync(os.tmpdir());
  const profile = fs.mkdtempSync(path.join(temp, 'wemb-template-covers-'));
  if (path.dirname(fs.realpathSync(profile)) !== temp) throw new Error('임시 브라우저 폴더가 임시 경로 밖에 있어요.');
  const browser = connect(spawn(chrome, [
    '--headless=new', '--no-sandbox', '--disable-gpu', '--disable-background-networking', '--remote-debugging-pipe',
    '--allow-file-access-from-files', '--no-first-run', '--user-data-dir=' + profile, 'about:blank',
  ], { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'], windowsHide: true }), profile);
  try { await generate(browser); }
  finally { await browser.close(); }
}

main().catch((error) => { console.error(error.message); process.exitCode = 1; });
