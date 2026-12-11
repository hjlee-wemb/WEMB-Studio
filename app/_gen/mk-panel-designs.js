// 사용법: node app/_gen/mk-panel-designs.js
// CHROME으로 실행 파일을, V2_URL로 실행 중인 Studio의 주소를 지정할 수 있다.
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { StringDecoder } = require('node:string_decoder');
const { pathToFileURL } = require('node:url');

const root = path.join(__dirname, '..', '..');
const output = path.join(root, 'app', 'extra', 'panel-designs.js');
const url = process.env.V2_URL || pathToFileURL(path.join(root, 'index.html')).href;
const chrome = process.env.CHROME || [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].find((candidate) => fs.existsSync(candidate));
const themes = ['dark', 'light'];
const batchSize = 12;

function connect(process, profile) {
  const pending = new Map();
  const decoder = new StringDecoder('utf8');
  let nextId = 0;
  let buffer = '';
  let stopped;
  const fail = (error) => {
    stopped = error;
    pending.forEach(({ reject, timer }) => { clearTimeout(timer); reject(error); });
    pending.clear();
  };
  process.on('error', fail);
  process.on('exit', (code) => fail(new Error('브라우저가 종료됐어요 (' + code + ')')));
  process.stdio[3].on('error', fail);
  process.stdio[4].on('data', (chunk) => {
    buffer += decoder.write(chunk);
    for (let end = buffer.indexOf('\0'); end >= 0; end = buffer.indexOf('\0')) {
      const message = JSON.parse(buffer.slice(0, end));
      buffer = buffer.slice(end + 1);
      const request = pending.get(message.id);
      if (!request) continue;
      pending.delete(message.id);
      clearTimeout(request.timer);
      if (message.error) request.reject(new Error(message.error.message));
      else request.resolve(message.result);
    }
  });
  function send(method, params = {}, sessionId) {
    if (stopped) return Promise.reject(stopped);
    const id = ++nextId;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        pending.delete(id);
        reject(new Error('브라우저 요청 시간이 초과됐어요: ' + method));
      }, 45000);
      pending.set(id, { resolve, reject, timer });
      process.stdio[3].write(JSON.stringify({ id, method, params, sessionId }) + '\0');
    });
  }
  async function close() {
    await send('Browser.close').catch(() => {});
    if (process.exitCode == null && process.signalCode == null) {
      // 브라우저가 기록을 닫을 시간을 주고, 응답하지 않을 때만 종료한다.
      await new Promise((resolve) => {
        const timer = setTimeout(() => { process.kill(); resolve(); }, 3000);
        process.once('exit', () => { clearTimeout(timer); resolve(); });
      });
    }
    fs.rmSync(profile, { recursive: true, force: true, maxRetries: 4, retryDelay: 100 });
  }
  return { send, close };
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
async function generate(browser) {
  const { targetInfos } = await browser.send('Target.getTargets');
  const { sessionId } = await browser.send('Target.attachToTarget', { targetId: targetInfos.find((target) => target.type === 'page').targetId, flatten: true });
  const send = (method, params) => browser.send(method, params, sessionId);
  async function evaluate(expression) {
    const result = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
    return result.result.value;
  }
  async function open() {
    const result = await send('Page.navigate', { url });
    if (result.errorText) throw new Error(result.errorText);
    for (let tries = 0; tries < 100; tries++) {
      const ready = await evaluate(`Boolean(window.WEMB2?.panelSkin?.measureDesign && window.WEMB2?.panelDesignLabels?.signature && window.WEMB2?.panelDesignLabels?.name && window.WEMB2?.tint)`).catch(() => false);
      if (ready) { await evaluate('WEMB2.tint.apply({})'); return; }
      await sleep(100);
    }
    throw new Error('Studio가 패널 디자인 측정 API를 열지 못했어요. ' + url);
  }
  await send('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false });
  await open();
  const assets = await evaluate('WEMB2.panelSkin.candidates().map(({id, px, name}) => ({id, px, name}))');
  if (!assets.length) throw new Error('패널 디자인 원본이 비어 있어요.');
  const screens = new Map();
  assets.forEach((asset) => {
    const key = asset.px || 'own:' + asset.id;
    if (!screens.has(key)) screens.set(key, []);
    screens.get(key).push(asset);
  });
  const groups = Object.fromEntries(themes.map((theme) => [theme, new Map()]));
  const missing = [];
  const batches = [...screens.values()];
  let measured = 0;
  for (let i = 0; i < batches.length; i++) {
    if (i && i % batchSize === 0) await open();
    const ids = batches[i].map((asset) => asset.id);
    const rows = await evaluate(`(async () => {
      const { stock, panelSkin, panelDesignLabels } = WEMB2;
      const assets = ${JSON.stringify(ids)}.map(stock.get);
      const themes = ${JSON.stringify(themes)};
      const rows = [];
      await stock.ready(assets);
      for (const asset of assets) {
        for (const theme of themes) {
          try {
            const appearance = await panelSkin.measureDesign(asset, theme);
            const signature = appearance && panelDesignLabels.signature(appearance, theme);
            const name = signature && panelDesignLabels.name(appearance, theme);
            rows.push({ id: asset.id, theme, signature, name, fallback: asset.name });
          } catch (error) {
            rows.push({ id: asset.id, theme, fallback: asset.name, error: String(error) });
          }
        }
      }
      return rows;
    })()`);
    rows.forEach(({ id, theme, signature, name, fallback, error }) => {
      if (!signature) missing.push({ id, theme, error });
      const key = signature ? 'design:' + signature : 'unmeasured:' + id;
      const list = groups[theme];
      if (!list.has(key)) list.set(key, { name: name || fallback || id, ids: [] });
      list.get(key).ids.push(id);
    });
    measured += ids.length;
    if ((i + 1) % batchSize === 0 || i + 1 === batches.length) console.log('측정', measured + '/' + assets.length);
  }
  const catalog = Object.fromEntries(themes.map((theme) => [theme, [...groups[theme].values()]]));
  const source = '/* 자동 생성 — node app/_gen/mk-panel-designs.js */\nwindow.__WEMB_PANEL_DESIGNS = ' + JSON.stringify(catalog, null, 2) + ';\n';
  fs.writeFileSync(output, source, 'utf8');
  themes.forEach((theme) => console.log(theme, catalog[theme].length + '개 디자인', assets.length + '개 원본'));
  if (missing.length) console.warn('측정할 수 없어 따로 표시하는 패널:\n' + missing.map(({ id, theme, error }) => theme + ' ' + id + (error ? ' (' + error + ')' : '')).join('\n'));
}

async function main() {
  if (!chrome) throw new Error('Chrome 실행 파일을 설치하거나 CHROME에 경로를 지정하세요.');
  const tmp = fs.realpathSync(os.tmpdir());
  const profile = fs.mkdtempSync(path.join(tmp, 'wemb-panel-designs-'));
  if (path.dirname(fs.realpathSync(profile)) !== tmp) throw new Error('임시 브라우저 폴더가 임시 경로 밖에 있어요.');
  const browser = connect(spawn(chrome, [
    '--headless=new', '--no-sandbox', '--disable-gpu', '--disable-background-networking', '--remote-debugging-pipe',
    '--allow-file-access-from-files', '--no-first-run', '--user-data-dir=' + profile, 'about:blank',
  ], { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'], windowsHide: true }), profile);
  try { await generate(browser); }
  finally { await browser.close(); }
}

if (require.main === module) main().catch((error) => { console.error(error.message); process.exitCode = 1; });
module.exports = { connect };
