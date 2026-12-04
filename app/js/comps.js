/* ── 기본 부품 세트(it.t === 'comp') — 백지에서 고객과 같이 짜는 V2 자체 부품, 한 디자인 언어 ──
   템플릿에서 잘라 온 블록은 템플릿마다 모서리 · 테두리 · 글꼴이 달라 섞으면 어수선하다. 이 부품들은 모두 같은 토큰을 쓴다:
   패널(면 · 테두리 · 모서리 8 · 제목줄) · 글꼴 Pretendard · 여백 16 · Primary/Secondary(글로벌 스타일) · 상태 5단계(정상 초록 · 경고 파랑 · 주의 노랑 · 경계 주황 · 위험 빨강).
   it = { t:'comp', kind, data:{…} } — 값은 오른쪽 Styles › 부품 칸에서 고친다(panels.compFields).
   노드 id(data-node-id = '<항목 id>:…')를 달아 요소 고르기 · 시나리오 이상 대상 · 미리보기 실시간 층(숫자 · 상태 · 이벤트 · 시계)이 그대로 붙는다. */
WEMB2.comps = (function () {
  const LV = { normal: ['정상', '#22c55e'], warning: ['경고', '#3b82f6'], minor: ['주의', '#facc15'], major: ['경계', '#f97316'], critical: ['위험', '#ef4444'] };
  const LV_BY_WORD = Object.fromEntries(Object.entries(LV).map(([k, v]) => [v[0], k]));
  const esc = (s) => String(s == null ? '' : s).replace(/[<>&"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]));
  const LV_MORE = [[/^(실패|거부|고장|끊김|품절|취소|만료)/, 'critical'], [/^(부족|지연|정지|정체|통제|초과)/, 'major'], [/^(점검|대기|접수|예정|서행|확인 중|꺼짐|열림)/, 'minor'], [/^(진행 중|처리 중|예약됨)/, 'warning']];
  const lvOf = (w) => LV[w] ? w : LV_BY_WORD[String(w || '').trim()] || (LV_MORE.find((x) => x[0].test(String(w || '').trim())) || [])[1] || 'normal';
  const now = () => { const d = (WEMB2.clock && WEMB2.clock.OPEN) || new Date(); const p = (n) => String(n).padStart(2, '0'); return { d: d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()), t: p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds()) }; };
  const KINDS = [
    ['header', '헤더', 'screen'], ['nav', '왼쪽 메뉴', 'navigation-item'], ['kpi', 'KPI', 'metric'], ['chart', '차트 패널', 'chart'], ['table', '표', 'data-row'],
    ['events', '이벤트 목록', 'event'], ['status', '설비 상태', 'status-item'], ['gauge', '게이지', 'resource-gauge'], ['panel', '빈 패널', 'panel'], ['scene', '3D 장면 자리', 'topology-node'],
  ];
  const NAME = Object.fromEntries(KINDS.map(([k, n]) => [k, n]));
  /* 새 부품의 보기 값 — 업종 가리지 않는 관제 화면 말투 */
  function sample(kind) {
    const t = now().t;
    switch (kind) {
      case 'header': return { system: '통합 관제 시스템', menus: ['종합현황', '설비현황', '이벤트', '이력관리'], active: 0 };
      case 'nav': return { title: '메뉴', items: ['종합현황', '설비 상태', '에너지', '이벤트', '리포트', '설정'], active: 0 };
      case 'kpi': return { title: '핵심 지표', items: [{ label: '가동률', value: '97.3', unit: '%', delta: '+1.2' }, { label: '생산량', value: '12,480', unit: 'ea', delta: '+340' }, { label: '전력 사용', value: '1,284', unit: 'kWh', delta: '-2.1%' }] };
      case 'chart': return { title: '시간대별 사용량', chart: WEMB2.charts.sample('area', '') };
      case 'table': return { title: '설비 목록', cols: ['설비', '상태', '값', '갱신'], rows: [['압축기 #1', '정상', '82.4', t], ['냉각탑 #2', '경고', '91.0', t], ['보일러 #3', '정상', '64.8', t], ['변압기 #4', '주의', '76.2', t], ['펌프 #5', '정상', '58.3', t]] };
      case 'events': return { title: '이벤트', rows: [{ lv: '위험', msg: '변압기 #4 온도 임계값 초과', time: now().d + ' ' + t }, { lv: '경계', msg: '냉각탑 #2 유량 감소', time: now().d + ' ' + t }, { lv: '주의', msg: '압축기 #1 진동 증가', time: now().d + ' ' + t }, { lv: '경고', msg: '보일러 #3 점검 예정', time: now().d + ' ' + t }, { lv: '정상', msg: '펌프 #5 정상 복귀', time: now().d + ' ' + t }] };
      case 'status': return { title: '설비 상태', items: [['압축기 #1', '정상'], ['냉각탑 #2', '경고'], ['보일러 #3', '정상'], ['변압기 #4', '주의'], ['펌프 #5', '정상'], ['발전기 #6', '정상'], ['공조기 #7', '경계'], ['배전반 #8', '정상']].map(([name, lv]) => ({ name, lv })) };
      case 'gauge': return { title: '자원 사용률', items: [{ label: 'CPU', value: 62 }, { label: '메모리', value: 74 }, { label: '디스크', value: 48 }] };
      case 'scene': return { hint: '3D 장면 자리 — 두 번 누르거나 ⇄ 교체로 트윈 장면 · 조감도 · 도면을 고르세요' };
      default: return { title: '패널', text: '내용을 적거나 블록을 올려 놓으세요.' };
    }
  }
  /* 부품 HTML — w × h 안에 꽉 차게. 색 토큰은 뿌리 style 변수로 */
  function html(it, theme) {
    const d = it.data || {};
    const id = (s) => ' data-node-id="' + esc(it.id) + ':' + s + '"';
    const pal = palette();
    const sk = skinOf(theme, it.kind, it.skin === 'glass');
    const root = (cls, inner, nm) => `<div class="v2c v2c--${it.kind} ${theme === 'light' ? 'lt' : 'dk'}${it.skin === 'glass' ? ' gl' : ''}${sk.cls}" style="--c-p:${pal[0]};--c-s:${pal[1]}${sk.st}"${id('root')} data-name="${esc(nm || NAME[it.kind] || '부품')}">${inner}</div>`;
    const head = (title, extra) => (title || extra ? `<div class="v2c-h"${id('h')} data-name="Title"><b${id('ht')} data-name="Title Text">${esc(title)}</b>${extra || ''}</div>` : '');
    switch (it.kind) {
      case 'header': {
        const b = (WEMB2.brand && WEMB2.brand.cur) || {};
        const logo = b.symbol || b.logo;
        const n = now();
        return root('', `<div class="v2c-brand"${id('brand')} data-name="Brand">${logo ? `<img class="v2c-logo" src="${esc(logo)}" alt="">` : '<i class="v2c-mark"></i>'}<b${id('co')} data-name="Company">${esc(b.name || 'WEMB Studio')}</b><span class="v2c-sys"${id('sys')} data-name="System">${esc(b.system || d.system || '')}</span></div>
          <nav class="v2c-menu"${id('menu')} data-name="Menu">${(d.menus || []).map((m, i) => `<button class="${i === +d.active ? 'on' : ''}"${id('m' + i)} data-name="Menu Item">${esc(m)}</button>`).join('')}</nav>
          <div class="v2c-tools"${id('tools')} data-name="Tools"><span class="v2c-date"${id('date')} data-name="Date">${n.d}</span><b class="v2c-time"${id('time')} data-name="Time">${n.t}</b><i class="v2c-user"></i></div>`, '헤더');
      }
      case 'nav':
        return root('', head(d.title) + `<ul class="v2c-navl"${id('list')}>${(d.items || []).map((m, i) => `<li class="${i === +d.active ? 'on' : ''}"${id('n' + i)} data-name="Nav Item"><i></i>${esc(m)}</li>`).join('')}</ul>`);
      case 'kpi': {
        const items = (d.items || []).slice(0, 4);
        const kn = Math.max(1, items.length), tall = !!(it.h && it.w && (it.h > it.w * 0.62 || it.h > 300)), col = tall && kn > 1 && it.h / kn > 90 && it.w < 760;
        const nBig = items.filter((k) => k.big).length, tpl = !col && nBig && nBig < kn ? ';grid-template-columns:' + items.map((k) => (k.big ? '1.7fr' : '1fr')).join(' ') : '';
        return root('', head(d.title) + `<div class="v2c-kpis${tall ? ' tall' : ''}${col ? ' col' : ''}" style="--n:${col ? 1 : kn > 2 && it.w && it.w / kn < 150 ? 2 : kn};--m:${col ? kn : 1}${tpl}">${items.map((k, i) => {
          const neg = /^-/.test(String(k.delta || '').trim());
          return `<div class="v2c-kpi${k.big ? ' big' : ''}"${id('k' + i)} data-name="KPI/${esc(k.label)}"><span${id('k' + i + 'l')} data-name="Label">${esc(k.label)}</span><b><em${id('k' + i + 'v')} data-name="Value">${esc(k.value)}</em>${k.unit ? `<small>${esc(k.unit)}</small>` : ''}</b>${k.delta ? `<i class="${neg ? 'dn' : 'up'}">${neg ? '▼' : '▲'} ${esc(String(k.delta).replace(/^[+-]/, ''))}</i>` : ''}</div>`;
        }).join('')}</div>`);
      }
      case 'chart': {
        const th = d.title ? 44 : 12;
        const ks = scaleOf(it), cw = Math.max(60, Math.round(it.w / ks - 24)), ch = Math.max(40, Math.round(it.h / ks - th - 12));
        return root('', head(d.title) + `<div class="v2c-body"${id('chart')} data-name="Chart">${WEMB2.charts.svg(Object.assign({}, d.chart || {}, { title: '' }), cw, ch, theme)}</div>`);
      }
      case 'table': {
        const cols = d.cols || [];
        const si = cols.findIndex((c) => /상태|등급|status|level/i.test(c));
        return root('', head(d.title) + `<div class="v2c-tbl"${id('tbl')} data-name="Table"><div class="v2c-tr th"${id('th')} data-name="Header Row">${cols.map((c, j) => `<span${id('c' + j)} data-name="Th/${esc(c)}">${esc(c)}</span>`).join('')}</div>${(d.rows || []).map((r, i) => `<div class="v2c-tr"${id('r' + i)} data-name="Row">${cols.map((c, j) => j === si ? `<span${id('r' + i + 'c' + j)}><em class="v2c-lv" style="--lv:${LV[lvOf(r[j])][1]}">${esc(r[j] || '')}</em></span>` : `<span${id('r' + i + 'c' + j)}>${esc(r[j] == null ? '' : r[j])}</span>`).join('')}</div>`).join('')}</div>`);
      }
      case 'events':
        return root('', head(d.title, `<em class="v2c-cnt">${(d.rows || []).length}</em>`) + `<div class="v2c-evs"${id('evs')} data-name="Event List">${(d.rows || []).map((r, i) => { const l = lvOf(r.lv); return `<div class="v2c-ev" style="--lv:${LV[l][1]}"${id('e' + i)} data-name="Event Row"><em class="v2c-lv">${esc(LV[l][0])}</em><span${id('e' + i + 'm')} data-name="Message">${esc(r.msg)}</span><time${id('e' + i + 't')} data-name="Time">${esc(r.time)}</time></div>`; }).join('')}</div>`);
      case 'status':
        const sn = Math.max(1, (d.items || []).length), sk = scaleOf(it), sw = Math.max(60, it.w / sk - 16), sh = Math.max(40, it.h / sk - (d.title ? 56 : 12));
        let sc = 1, sb = 1e9;
        for (let c = 1; c <= Math.min(sn, 8); c++) { const rw = Math.ceil(sn / c), tw = sw / c, th = sh / rw, q = Math.abs(Math.log(tw / th / 1.9)) + (sn % c ? 0.35 : 0) + (tw < 130 ? 1.5 : 0) + (th < 52 ? 1.5 : 0); if (q < sb) { sb = q; sc = c; } }
        return root('', head(d.title) + `<div class="v2c-sts" style="--sc:${sc}"${id('sts')} data-name="Status Grid">${(d.items || []).map((s, i) => { const l = lvOf(s.lv); return `<div class="v2c-st" style="--lv:${LV[l][1]}"${id('s' + i)} data-name="Equipment/${esc(s.name)}"><i></i><span${id('s' + i + 'n')} data-name="Name">${esc(s.name)}</span><em>${esc(s.st || LV[l][0])}</em></div>`; }).join('')}</div>`);
      case 'gauge': {
        const items = (d.items || []).slice(0, 4);
        const gn = Math.max(1, items.length), gcol = gn > 1 && it.h > it.w * 1.25;
        return root('', head(d.title) + `<div class="v2c-gauges${gcol ? ' col' : ''}" style="--n:${gcol ? 1 : gn};--m:${gcol ? gn : 1}">${items.map((g, i) => {
          const v = Math.max(0, Math.min(100, +g.value || 0)), C = 2 * Math.PI * 40;
          return `<div class="v2c-g"${id('g' + i)} data-name="Gauge/${esc(g.label)}"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="40" class="tr"/><circle cx="50" cy="50" r="40" class="vl" stroke-dasharray="${(C * v / 100).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 50 50)"/></svg><b>${v}%</b><span${id('g' + i + 'l')} data-name="Label">${esc(g.label)}</span></div>`;
        }).join('')}</div>`);
      }
      case 'scene':
        return root('', `<div class="v2c-scene"${id('scene')} data-name="Scene"><i class="v2c-grid"></i>${iso()}<p class="v2c-hint">${esc(d.hint || '')}</p></div>`, '3D 장면');
      default:
        return root('', head(d.title) + `<div class="v2c-text"${id('text')} data-name="Text">${esc(d.text || '')}</div>`);
    }
  }
  /* 장면 자리 그림 — 등각 투영 건물 몇 채(Primary 색 면 3단) */
  function iso() {
    const C = 0.866, S = 0.5;
    const pt = (x, y, z) => [(x - y) * C, (x + y) * S - z];
    const poly = (ps, cls) => '<polygon class="' + cls + '" points="' + ps.map((p) => p.map((v) => v.toFixed(1)).join(',')).join(' ') + '"/>';
    const box = (x, y, w, d, h) => poly([pt(x, y, h), pt(x + w, y, h), pt(x + w, y + d, h), pt(x, y + d, h)], 't') + poly([pt(x, y + d, 0), pt(x + w, y + d, 0), pt(x + w, y + d, h), pt(x, y + d, h)], 'l') + poly([pt(x + w, y, 0), pt(x + w, y + d, 0), pt(x + w, y + d, h), pt(x + w, y, h)], 'r');
    const B = [[0, 0, 120, 90, 150], [150, -10, 90, 70, 90], [-40, 130, 160, 70, 60], [160, 100, 70, 110, 120], [270, 40, 60, 60, 40]];
    return '<svg class="v2c-iso" viewBox="-200 -230 560 420" preserveAspectRatio="xMidYMid meet">' + poly([pt(-80, -60, 0), pt(380, -60, 0), pt(380, 260, 0), pt(-80, 260, 0)], 'g') + B.map((b) => box(...b)).join('') + '</svg>';
  }
  /* 한 디자인 모양(AI 어시스턴트 · brief.measureSkin) — 그 템플릿의 면 · 테두리 · 글자 · 모서리 · 글꼴을 부품 토큰에 덮는다. 같은 테마에서 잰 것만 */
  function skinOf(theme, kind, glass) {
    let k = null;
    try { k = (WEMB2.editor.P.globals || {}).skin; } catch (e) { /* 무시 */ }
    if (!k || !k.bg || (k.theme || 'dark') !== (theme === 'light' ? 'light' : 'dark')) return { st: '', cls: k && (k.fill || k.bg) ? ' fl' : '' };
    const tx = k.tx || (theme === 'light' ? '#161b26' : '#e8ecf4');
    const mix = (p, a, b) => 'color-mix(in srgb, ' + a + ' ' + p + '%, ' + b + ')';
    const t = Object.assign({}, k.title);
    /* 잰 제목이 너무 작거나 판과 안 떨어지면 읽히게 고친다 */
    const rgbOf = (c) => { const m = /^#([0-9a-f]{6})$/i.exec(c || ''); if (m) { const n = parseInt(m[1], 16); return [n >> 16, (n >> 8) & 255, n & 255, 1]; } const q = /rgba?\(([^)]+)\)/.exec(c || ''); if (!q) return null; const w = q[1].split(/[\s,/]+/).filter(Boolean).map(Number); return [w[0], w[1], w[2], w.length > 3 ? w[3] : 1]; };
    const under = theme === 'light' ? [243, 245, 249] : [11, 13, 20];
    const lumOf = (c) => { const v = [0, 1, 2].map((i) => { const x = (c[i] * c[3] + under[i] * (1 - c[3])) / 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
    const tcol = rgbOf(t.c), bcol = rgbOf(k.bg);
    const over = (c) => [0, 1, 2].map((i) => Math.round(c[i] * c[3] + under[i] * (1 - c[3]))).concat(1);
    const cr = (x, y) => { const p = lumOf(x), q = lumOf(y); return (Math.max(p, q) + 0.05) / (Math.min(p, q) + 0.05); };
    const hex = (c) => '#' + c.slice(0, 3).map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
    /* 판과 화면 바닥이 거의 같은 색이면 판을 살짝 띄우고 테두리를 준다 */
    let pbg = k.bg, pline = k.line, nol = !k.line, pc = bcol ? over(bcol) : under.concat(1);
    if (bcol && kind !== 'header' && cr(pc, under.concat(1)) < 1.09) {
      const to = theme === 'light' ? 255 : 236;
      for (let i = 0; i < 8 && cr(pc, under.concat(1)) < 1.12; i++) pc = pc.map((v, j) => (j < 3 ? v + (to - v) * 0.02 : 1));
      if (theme === 'light') pc = [255, 255, 255, 1];
      pbg = hex(pc); pline = pline || mix(theme === 'light' ? 14 : 12, theme === 'light' ? '#161b26' : '#e8ecf4', pbg); nol = false;
    }
    const lift = (c, want) => { let x = over(c); const to = theme === 'light' ? 12 : 255; for (let i = 0; i < 24 && cr(x, pc) < want; i++) x = x.map((v, j) => (j < 3 ? v + (to - v) * 0.08 : 1)); return hex(x); };
    const tx1 = rgbOf(tx), tx2c = rgbOf(k.tx2);
    const txv = tx1 && cr(over(tx1), pc) < 9 ? lift(tx1, 9) : tx;
    const tx2v = tx2c ? (cr(over(tx2c), pc) < 5 ? lift(tx2c, 5) : k.tx2) : mix(68, txv, pbg);
    if (tcol && cr(over(tcol), pc) < 6) t.c = lift(tcol, 7);
    t.fs = Math.max(16, Math.min(20, +t.fs || 15));
    t.fw = Math.max(600, +t.fw || 700);
    const v = {
      '--bg': pbg, '--bg2': mix(7, txv, pbg), '--line': pline || mix(14, txv, pbg), '--tx': txv, '--tx2': tx2v, '--tx3': mix(72, tx2v, pbg), '--r': (+k.r || 0) + 'px',
      '--tc': t.c || txv, '--tfs': (+t.fs || 15) + 'px', '--tfw': +t.fw || 700,
    };
    let st = Object.keys(v).map((n) => ';' + n + ':' + v[n]).join('');
    if (k.font && !/krafton/i.test(k.font)) st += ';font-family:' + k.font;
    const panel = !/^(header|scene|nav)$/.test(kind);
    const cls = ' sk fl' + (nol ? ' nol' : '') + (panel && t.out && !glass ? ' tout' : '');
    return { st: esc(st), cls };
  }
  function palette() {
    let p = '#6780e4', s = '#9971db';
    try { const b = WEMB2.tint.baseColors(WEMB2.editor.P); const g = (WEMB2.editor.P && WEMB2.editor.P.globals) || {}; p = g.primary || b.primary || p; s = g.secondary || b.secondary || s; } catch (e) {}
    return [p, s];
  }
  /* 처음 놓을 때 크기(틀 칸에 들어가면 칸이 정한다) */
  const SIZE = { header: [1920, 72], nav: [220, 900], kpi: [620, 170], chart: [620, 340], table: [620, 340], events: [620, 320], status: [620, 260], gauge: [620, 230], panel: [620, 300], scene: [1920, 1080] };
  /* 내용 배율 — 원래 크기(nw × nh, 놓을 때 SIZE · 칸에서는 열 배율로) 대비 지금 상자. 가로 기준이고, 세로가 원래의 절반 아래로 눌리지 않을 만큼까지 */
  const scaleOf = (it) => WEMB2.fit.compK(it);   /* 규칙은 app/js/fit.js */

  /* ── 화면 위에서 고친 글자 → 부품 값. key = 노드 id 의 '<항목 id>:' 뒤. 고쳤으면 true ── */
  function setText(it, key, txt) {
    const d = it.data = JSON.parse(JSON.stringify(it.data || {}));
    let m;
    const t = String(txt).trim();
    if (key === 'ht') d.title = t;
    else if (key === 'sys') d.system = t;
    else if (key === 'text') d.text = t;
    else if ((m = /^c(\d+)$/.exec(key)) && d.cols) d.cols[+m[1]] = t;
    else if ((m = /^r(\d+)c(\d+)$/.exec(key)) && d.rows && d.rows[+m[1]]) d.rows[+m[1]][+m[2]] = t;
    else if ((m = /^k(\d+)([lv])$/.exec(key)) && d.items && d.items[+m[1]]) d.items[+m[1]][m[2] === 'l' ? 'label' : 'value'] = t;
    else if ((m = /^g(\d+)l$/.exec(key)) && d.items && d.items[+m[1]]) d.items[+m[1]].label = t;
    else if ((m = /^e(\d+)([mt])$/.exec(key)) && d.rows && d.rows[+m[1]]) d.rows[+m[1]][m[2] === 'm' ? 'msg' : 'time'] = t;
    else if ((m = /^s(\d+)n$/.exec(key)) && d.items && d.items[+m[1]]) d.items[+m[1]].name = t;
    else if ((m = /^m(\d+)$/.exec(key)) && d.menus) d.menus[+m[1]] = t;
    else if ((m = /^n(\d+)$/.exec(key)) && d.items) d.items[+m[1]] = t;
    else return false;
    return true;
  }

  /* ── 엑셀 · 표 붙여넣기 — 복사한 표(탭 · 쉼표 구분)를 부품 값으로. 머리줄은 숫자 없는 첫 줄이면 알아서 뺀다 ── */
  const PASTE = { table: '열 이름과 줄', events: '이벤트 목록', status: '설비 목록', kpi: '지표', gauge: '게이지 값', chart: '차트 라벨 · 계열', nav: '메뉴' };
  function rowsOf(text) {
    const lines = String(text || '').replace(/\r/g, '').split('\n').map((l) => l.replace(/\s+$/, '')).filter((l) => l.trim());
    const tab = lines.some((l) => l.includes('\t'));
    return lines.map((l) => (tab ? l.split('\t') : l.split(',')).map((c) => c.trim().replace(/^"(.*)"$/, '$1')));
  }
  const isNum = (v) => /^[-+]?[\d,]*\.?\d+\s*%?$/.test(String(v == null ? '' : v).trim());
  const num = (v) => +String(v == null ? '' : v).replace(/[,%\s]/g, '') || 0;
  const LV_RE = /^(정상|경고|주의|경계|위험|normal|warning|minor|major|critical|info|ok)$/i;
  const LV_EN = { normal: '정상', ok: '정상', info: '정상', warning: '경고', minor: '주의', major: '경계', critical: '위험' };
  const lvWord = (v) => { const w = String(v || '').trim(); return LV_BY_WORD[w] ? w : LV_EN[w.toLowerCase()] || ''; };
  const TIME_RE = /\d{1,2}:\d{2}/;
  const HEAD_RE = /^(등급|레벨|level|상태|status|내용|메시지|message|시각|시간|일시|time|이름|설비|장비|name|라벨|항목|label|값|value|단위|unit|증감|delta)$/i;
  const headLike = (r) => !!r && r.some((c) => HEAD_RE.test(String(c).trim())) && !r.some(isNum);
  /* 두 줄짜리 가로 표(첫 줄 라벨 · 둘째 줄 값)를 세로로 */
  const across = (rows) => (rows.length === 2 && rows[0].length >= 2 && rows[1].every((c) => isNum(c) || !String(c).trim()) && !rows[0].some(isNum) ? rows[0].map((l, j) => [l, rows[1][j]]) : null);
  function fromRows(kind, text, data) {
    let rows = rowsOf(text);
    if (!rows.length) return null;
    const d = JSON.parse(JSON.stringify(data || {}));
    if (kind === 'table') {
      const hasHead = rows.length > 1 && !rows[0].some(isNum) && !rows[0].some((c) => lvWord(c));
      if (hasHead) { d.cols = rows[0].filter((c, j) => c || j < rows[0].length - 1); rows = rows.slice(1); }
      const n = Math.max((d.cols || []).length, ...rows.map((r) => r.length));
      while ((d.cols = d.cols || []).length < n) d.cols.push('열 ' + (d.cols.length + 1));
      d.rows = rows.map((r) => d.cols.map((c, j) => (r[j] == null ? '' : r[j])));
      return d;
    }
    if (kind === 'chart' || kind === 'chartblock') {
      const c = Object.assign({}, kind === 'chart' ? d.chart : d);
      const wideTab = rows[0].length > rows.length + 1 && rows.slice(1).every((r) => r.slice(1).every((x) => isNum(x) || !String(x).trim()));
      if (wideTab) {   /* 라벨이 가로로(첫 줄), 줄마다 계열 */
        c.labels = rows[0].slice(1);
        c.series = rows.slice(1, 4).map((r) => ({ name: r[0], values: r.slice(1).map(num) }));
      } else {
        const head = !isNum(rows[0][1]) && rows.length > 1;
        const names = head ? rows[0].slice(1) : [''];
        const body = head ? rows.slice(1) : rows;
        c.labels = body.map((r) => r[0]);
        const k = Math.max(1, Math.min(3, Math.max(...body.map((r) => r.length)) - 1));
        c.series = Array.from({ length: k }, (_, j) => ({ name: names[j] || (k > 1 ? '계열 ' + (j + 1) : (c.series && c.series[0] && c.series[0].name) || '값'), values: body.map((r) => num(r[j + 1])) }));
      }
      if (kind === 'chart') { d.chart = c; return d; }
      return c;
    }
    if (headLike(rows[0])) rows = rows.slice(1);
    if (kind === 'events') {
      d.rows = rows.map((r) => {
        const lv = r.map(lvWord).find(Boolean) || '정상';
        const time = r.find((c) => TIME_RE.test(c)) || '';
        const rest = r.filter((c) => !lvWord(c) && c !== time && String(c).trim());
        return { lv, msg: rest.sort((p, q) => q.length - p.length)[0] || '', time };
      });
      return d;
    }
    if (kind === 'status') {
      d.items = rows.map((r) => ({ name: r.find((c) => !lvWord(c) && String(c).trim()) || '', lv: r.map(lvWord).find(Boolean) || '정상' }));
      return d;
    }
    if (kind === 'kpi' || kind === 'gauge') {
      const list = across(rows) || rows;
      d.items = list.slice(0, 4).map((r) => (kind === 'kpi' ? { label: r[0] || '', value: r[1] || '', unit: r[2] || '', delta: r[3] || '' } : { label: r[0] || '', value: Math.max(0, Math.min(100, num(r[1]))) }));
      return d;
    }
    if (kind === 'nav') { d.items = rows.map((r) => r[0]).filter(Boolean); return d; }
    return null;
  }
  return { palette, KINDS, NAME, LV, sample, html, SIZE, lvOf, scaleOf, setText, PASTE, rowsOf, fromRows };
})();
