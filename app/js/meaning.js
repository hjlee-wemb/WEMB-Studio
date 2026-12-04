/* ── 블록의 '뜻' — 처음 쓰는 사람이 고객의 말로 블록을 찾고 고르게 ──
   - 업종(DOMAINS): 템플릿 묶음(lib)마다 어느 업종 화면인지(LIB_DOM)
   - 용도(kind): 핵심 지표 · 차트 · 표 · 이벤트 · 설비 상태 · 게이지 · 헤더 · 왼쪽 메뉴 · 3D 장면(panels.stockKind 규칙 그대로)
   - 비슷한 말(SYN): '알람'으로 찾아도 이벤트 · 경보 블록이 나오게
   - 추천 세트(featured): 통째로 놓기 좋은 블록만 용도 · 템플릿마다 몇 개씩 — 처음 쓰는 사람이 1,900개를 넘기지 않게
   - 고르기(pick): 칸 상자에 넣을 블록 하나를 고른다(비율 · 글자 크기 · 같은 디자인) — 질문지 · 디자인 맞추기 · 작은 글자 대안이 같이 쓴다 */
WEMB2.meaning = (function () {
  const ST = () => WEMB2.stock;
  const PN = () => WEMB2.panels;
  const DOMAINS = [
    ['energy', '발전 · 에너지'], ['factory', '제조 · 공장'], ['it', '금융 · IT 운영'], ['building', '빌딩 · 오피스'],
    ['logistics', '물류 · 운송'], ['security', '보안 · CCTV'], ['public', '산업단지 · 공공'],
  ];
  const DOM_NAME = Object.fromEntries(DOMAINS);
  const ALL = DOMAINS.map((d) => d[0]);
  const LIB_DOM = {
    standard: ALL,
    plant: ['energy', 'factory'], statcom: ['energy'], lselectric: ['energy', 'it'], newbiz: ['energy'], plantdp: ['energy', 'security'],
    ccpp: ['energy'], drawing: ['energy', 'factory'], gasmon: ['factory', 'security'], fems: ['factory', 'energy'],
    skhynix: ['factory'], icheon: ['factory'], indpark: ['public', 'factory', 'security'],
    hana: ['it'], oneview: ['it'], shinhan: ['it', 'security'], datacenter: ['it', 'building'],
    bems: ['building', 'energy'], office: ['building'], hanjin: ['logistics'], posco: ['security', 'factory'],
  };
  const domsOf = (lib) => LIB_DOM[lib] || [];
  /* 비슷한 말 — 한 낱말이 여기 있는 말 중 하나라도 이름 · 뜻에 들어 있으면 맞는 것으로 */
  const SYN = [
    ['알람', '경보', '이벤트', 'alarm', 'event', '장애', '이상'],
    ['kpi', '지표', '핵심 지표', '요약', '합계', 'summary', '현황판'],
    ['추이', '차트', '그래프', 'trend', 'chart', '꺾은선', '막대', '시간대'],
    ['가동률', '가동', '사용률', '게이지', 'gauge', '부하', '도넛'],
    ['설비', '장비', '설비 상태', 'equipment', '자산'],
    ['상태', '현황', 'status', '운전'],
    ['목록', '표', '리스트', 'list', 'table', '이력'],
    ['전력', '전기', '에너지', 'kw', 'kwh', '전력량', '발전'],
    ['온도', '온습도', '항온', '습도', '냉각'],
    ['cctv', '카메라', '영상', '감시'],
    ['지도', '맵', '위치', '3d', '조감', '평면', '배치도', '트윈'],
    ['서버', 'cpu', '메모리', 'host', '호스트', '시스템'],
    ['네트워크', '트래픽', '회선', 'network'],
    ['가스', '누출', '농도'],
    ['헤더', '상단', '제목 줄', 'header'],
    ['메뉴', '사이드', 'nav', '내비'],
  ];
  const SYN_OF = new Map();
  SYN.forEach((g) => g.forEach((w) => SYN_OF.set(w, g)));
  /* 낱말 하나 → 찾을 말들(그 말 + 같은 무리, 무리 낱말이 그 말을 품으면 그 무리도: '알람들' → 알람 무리) */
  function alts(w) {
    w = String(w || '').toLowerCase();
    if (SYN_OF.has(w)) return SYN_OF.get(w);
    const g = SYN.find((x) => x.some((s) => s.length >= 2 && w.includes(s)));
    return g ? [w].concat(g) : [w];
  }
  const KINDS = ['kpi', 'chart', 'table', 'events', 'status', 'gauge'];
  const KIND_NAME = { header: '헤더', nav: '왼쪽 메뉴', kpi: '핵심 지표', chart: '차트', table: '표', events: '이벤트 · 알람', status: '설비 상태', gauge: '게이지', panel: '패널', scene: '3D 장면' };
  /* 블록 용도 — panels 규칙(REC)으로 한 번 재서 둔다 */
  function kindOf(i) {
    if (!i) return 'panel';
    if (i._kind) return i._kind;
    const k = PN() && PN().stockKind ? PN().stockKind(i) : 'panel';
    try { Object.defineProperty(i, '_kind', { value: k, enumerable: false, configurable: true }); } catch (e) { /* 무시 */ }
    return k;
  }
  /* 찾기에 더하는 뜻 글자 — 용도 이름 + 업종 이름 */
  function tagText(i) {
    if (!i || i.cat === 'icon') return '';
    const k = kindOf(i);
    return ' ' + (KIND_NAME[k] || '') + ' ' + domsOf(i.lib).map((d) => DOM_NAME[d]).join(' ');
  }
  /* 통째로 놓기 좋은 블록 — 열 칸에 들어갈 패널 · 차트 · 이벤트(조각 · 팝업 · 너무 길쭉한 것 빼고) */
  const POPUP = /팝업|popup|상세 창|모달|툴팁|tooltip|hover|입력|편집|설정|로그인/i;
  function whole(i) {
    if (!i || i.part || !(i.cat === 'panel' || i.cat === 'chart' || i.cat === 'event')) return false;
    const P = PN();
    if (P && P.isColBlock && !P.isColBlock(i)) return false;
    if (POPUP.test(i.name)) return false;
    const ar = i.w / Math.max(1, i.h);
    return i.w >= 240 && i.w <= 1300 && i.h >= 120 && i.h <= 760 && ar >= 0.55 && ar <= 4.5;
  }
  /* 추천 세트 — 용도마다, 템플릿마다 보통 패널 꼴(가로 1.6 : 1 · 폭 460 안팎)에 가까운 것 2개씩, 용도마다 최대 16개 */
  let FEAT = null;
  function buildFeatured() {
    FEAT = {};
    const typical = (i) => Math.abs(Math.log(i.w / i.h / 1.6)) + 0.6 * Math.abs(Math.log(i.w / 460));
    KINDS.forEach((k) => {
      const per = {};
      ST().ITEMS.filter((i) => whole(i) && kindOf(i) === k).sort((a, b) => typical(a) - typical(b)).forEach((i) => {
        per[i.lib] = per[i.lib] || [];
        if (per[i.lib].length < 2) per[i.lib].push(i);
      });
      /* 템플릿을 고루 — 첫째끼리 먼저, 그다음 둘째 */
      const libs = Object.keys(per).sort((a, b) => typical(per[a][0]) - typical(per[b][0]));
      const out = [];
      for (let r = 0; r < 2; r++) libs.forEach((l) => { if (per[l][r]) out.push(per[l][r]); });
      FEAT[k] = out.slice(0, 16);
    });
    return FEAT;
  }
  function featured(kind, dom) {
    const F = FEAT || buildFeatured();
    const list = kind ? F[kind] || [] : [].concat(...KINDS.map((k) => F[k]));
    return dom ? list.filter((i) => domsOf(i.lib).includes(dom)) : list;
  }
  const isFeatured = (i) => { const F = FEAT || buildFeatured(); return (F[kindOf(i)] || []).includes(i); };
  /* 넣었을 때 글자 배율 어림 — 고정 짜임은 원래 크기가 상자에 들어가는 배율, 다시 흐르는 표준 블록은 폭 배율(1 넘지 않음) */
  const kFor = (i, box) => (i.chain ? Math.min(1, box.w / Math.max(1, i.w)) : Math.min(1.4, box.w / Math.max(1, i.w), box.h / Math.max(1, i.h)));
  /* 칸 상자에 넣을 블록 고르기 — kind 용도, box {w,h}, o.lib 같은 디자인 우선(o.strict 면 그 템플릿만), o.dom 업종, o.minK 글자 하한, o.not 뺄 id
     점수(작을수록 좋음) = 비율 차이 + 칸보다 아주 작음 + 글자가 0.7 아래로 줄어듦 + 다른 디자인 + 분자 · 추천 밖 */
  function rank(kind, box, o) {
    o = o || {};
    const P = PN();
    const rec = P && P.REC && P.REC[kind];
    if (!rec) return [];
    const ar = box.w / Math.max(1, box.h);
    const not = new Set(o.not || []);
    return ST().ITEMS.filter((i) => i.cat !== 'icon' && !not.has(i.id) && (kind === 'scene' || i.cat !== 'screen') && rec(i) && !POPUP.test(i.name)
      && (!o.strict || !o.lib || i.lib === o.lib) && (!o.dom || domsOf(i.lib).includes(o.dom)))
      .map((i) => {
        const k = kFor(i, box);
        const s = Math.abs(Math.log(i.w / Math.max(1, i.h) / ar)) + 0.5 * Math.max(0, Math.log(box.w / Math.max(1, i.w) / 1.5)) + 2 * Math.max(0, Math.log(0.7 / k))
          + (o.lib && i.lib !== o.lib ? 1.5 : 0) + (i.cat === 'molecule' ? 0.8 : 0) + (kind === 'scene' && i.cat === 'screen' ? 9 : 0) + (kind !== 'header' && kind !== 'nav' && kind !== 'scene' && !whole(i) ? 0.4 : 0);
        return { i, k, s };
      })
      .filter((x) => x.k >= (o.minK || 0))
      .sort((a, b) => a.s - b.s);
  }
  const pick = (kind, box, o) => { const r = rank(kind, box, o)[0]; return r ? r.i : null; };
  /* 업종 · 용도에 가장 잘 맞는 템플릿 묶음 — 고른 용도를 많이 갖출수록(헤더 · 장면은 덤) */
  /* 업종 · 용도에 맞는 디자인(lib) 순서 — 원하는 용도를 통째 블록으로 많이 가진 디자인이 앞. 맨 앞 = bestLib, AI 의 '다른 디자인' 은 다음 것 */
  /* 3D 장면 칸을 채울 만한 큰 장면(작은 3D 패널을 판 전체로 키우면 글자가 커지고 깨진다) */
  const bigScene = (i) => PN().REC.scene && PN().REC.scene(i) && i.w >= 1200 && i.h >= 600;
  /* AI 어시스턴트가 쓰는 3D 장면 — 화면에서 패널 · 메뉴를 숨기면 3D 만 남는 것(눈으로 확인한 것만). 지도 · 도면 · 계통도는 3D 가 아니라서 뺐다 */
  const SCENES = { standard: 'scr:stddt', statcom: 'scr:tcv', plantdp: 'scr:pdm', ccpp: 'scr:ccm', fems: 'scr:fmm', datacenter: 'scr:dmm', bems: 'be_bef_7_1026' };   /* hanjin 은 건물에 실제 회사 간판이 있어 뺐다 */
  /* 장면이 어느 곳의 모형인지 — 고객이 말한 곳과 다르면 '맞음' 으로 치지 않는다 */
  const SCENE_SITE = { standard: ['power', 'factory'], statcom: ['substation'], plantdp: ['power'], ccpp: ['power'], fems: ['factory'], datacenter: ['datacenter'], bems: ['building'] };
  const SCENE_NAME = { standard: '발전 · 공장 단지 모형', statcom: '변전 밸브실 모형', plantdp: '발전소 단지 모형', ccpp: '복합화력 설비 모형', fems: '공장 단지 모형', datacenter: '데이터센터 층별 모형', bems: '건물 층 모형' };
  const SITE_NAME = { datacenter: '데이터센터', substation: '변전소', power: '발전소', building: '빌딩', factory: '공장', port: '항만', warehouse: '물류 창고', road: '도로 · 철도', water: '정수장' };
  function libRank(dom, kinds, o) {
    o = o || {};
    const P = PN();
    const libs = ST().libs().map((l) => l.key).filter((l) => (!dom || domsOf(l).includes(dom)) && (!o.dt || SCENES[l]));
    const score = (lib) => {
      const items = ST().ITEMS.filter((i) => i.lib === lib);
      const has = (k) => items.some((i) => P.REC[k] && P.REC[k](i) && (k === 'header' || k === 'scene' || whole(i)));
      return kinds.filter(has).length * 3 + (has('header') ? 1 : 0) + (o.dt && lib === 'standard' ? -2 : 0) + Math.min(1, items.length / 200);
    };
    return libs.map((l) => [l, score(l)]).sort((a, b) => b[1] - a[1]).map((x) => x[0]);
  }
  const bestLib = (dom, kinds, o) => libRank(dom, kinds, o)[0] || 'standard';
  return { DOMAINS, DOM_NAME, LIB_DOM, domsOf, alts, KINDS, KIND_NAME, kindOf, tagText, whole, featured, isFeatured, kFor, rank, pick, bestLib, libRank, bigScene, SCENES, SCENE_SITE, SCENE_NAME, SITE_NAME };
})();
