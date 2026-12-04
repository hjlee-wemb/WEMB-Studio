/* ── 디자인 묶음(kit) — AI 어시스턴트가 짠 화면 전체를 '템플릿 한 장'처럼 맞춘다 ──
   고객 말(업종 · 항목 · 2D/3D)에 가장 맞는 템플릿을 하나 고르고(choose), 그 템플릿의 것을 그대로 가져와 화면 전체에 쓴다.
     헤더   그 템플릿의 실제 헤더 블록(메뉴 · 시스템 이름만 고객 말로, hdrFill)
     배경   그 템플릿의 실제 배경 그림(src/<템플릿>/…)
     패널   그 템플릿에서 잰 패널 틀 · 제목 · 글자색 · 강조색 · 글꼴(v) — 표준 블록(고객 말로 채운 차트 · 표 · 숫자)에 입힌다
     3D    그 템플릿의 3D 장면(meaning.SCENES)
   값은 템플릿 화면을 그려서 잰 것(computed style). 템플릿의 원래 테마가 아닌 쪽(다크 ↔ 라이트)은 derive 로 만든다.
   kit 열쇠는 템플릿 묶음(lib) 이름과 같다 — 글로벌 색(tint)도 그 템플릿 기준으로 돌린다 */
WEMB2.kits = (function () {
  /* 제목 꾸밈 — dot 점 · none 없음 · icon 상자 아이콘 · bar 세로 막대 · sq 마름모 · glow 빛나는 점 · plate 제목 판 · tab 제목 띠 · line 밑줄 · pill 알약 · ring 고리 */
  const K = {
    hana: { theme: 'dark', deco: 'icon', thbar: 1,
      hdr: { ref: 'hdr:hno2:1:7177', w: 1920, h: 80, onLight: '#ffffff', menus: ['종합현황', '클라우드', '미들웨어', '인프라', '이벤트', '네트워크', '상면관리', '운영관리'] },
      v: { bg: '#05180f url(src/hana/background-2.png) center/cover no-repeat', pbg: 'linear-gradient(rgba(32,44,40,.8), rgba(8,33,25,.8))', sf: '#0f2620', bd: '1px solid #4d634e', rd: '15px', bf: 'blur(2px)', t: '#ffffff', w: '#a9b6b2', line: '#3b4c46', acc: '#23f2f9', acc2: '#5bdcc6', ac: 'rgba(59,76,70,.45)', ts: 16, tw: 600, tc: '#f2f9ef' },
      words: /클라우드|서버|인프라|미들웨어|네트워크|트래픽|cpu|메모리|디스크|was\b|\bdb\b|전산|it\s?운영|가상\s?머신|스토리지|회선/, dom: ['it'] },
    oneview: { theme: 'dark', deco: 'line', thbar: 1,
      hdr: { ref: 'ov_ovm_5_90', w: 1920, h: 69, sys: ['One-View'], menus: ['종합상황판', '어플리케이션', '인프라(파트별) 현황', '통합운영관리'] },
      v: { bg: '#0b1033 url(src/oneview/background.png) center/cover no-repeat', pbg: 'linear-gradient(180deg, rgba(22,40,118,.58), rgba(10,18,62,.6))', sf: '#101a52', bd: '1px solid rgba(120,170,255,.24)', rd: '4px', t: '#ffffff', w: '#a1b6ca', line: 'rgba(120,170,255,.2)', acc: '#4fd3ff', acc2: '#8a7dff', ac: 'rgba(14,29,92,.75)', ts: 16, tw: 500, tc: '#d3edff', num: 'Tomorrow' },
      words: /거래|은행|금융|증권|카드사|결제|채널|tps|응답\s?시간|쇼핑몰|주문|콜센터|상담|보험|대출|송금|이체/, dom: ['it'] },
    shinhan: { theme: 'dark', deco: 'none', kpiCard: 1, thbar: 1,
      hdr: { ref: 'sh_shm_80_19', w: 1920, h: 76, full: 1, menus: ['Main화면', '이상징후탐지', '주요일정', '정보보호점검', '내부통제검토'] },
      v: { bg: '#0e1831 url(src/shinhan/background.png) center/cover no-repeat', pbg: '#1a2541', sf: '#1a2541', bd: '0 solid transparent', rd: '15px', sh: '0 0 8.5px #081024', t: '#ffffff', w: '#8693b3', line: '#2b3a62', acc: '#68d4ff', acc2: '#697eff', ac: '#0f1a36', ts: 18, tw: 600, tc: '#c9def7' },
      words: /보안|정보보호|해킹|공격|침입|탐지|위협|악성|랜섬|차단|취약|개인정보|유출|디도스|ddos/, dom: ['security', 'it'] },
    posco: { theme: 'dark', deco: 'sq', thbar: 1,
      hdr: { ref: 'pk_pkm_1_3025', w: 1920, h: 56, menus: ['SOP', '운영현황', '에디터', '관리자'], set: { 홍길동: '운영자' } },
      v: { bg: '#04101f url(src/posco/background-2.png) center/cover no-repeat', pbg: 'rgba(10,18,34,.86)', sf: '#0b1426', bd: '1px solid rgba(92,157,255,.28)', rd: '8px', t: '#ffffff', w: '#c1c1c1', line: 'rgba(92,157,255,.18)', acc: '#5c9dff', acc2: '#2f6bff', ac: 'rgba(0,75,255,.16)', ts: 15, tw: 600, tc: '#ffffff' },
      words: /cctv|카메라|영상|출입|감시|순찰|방범|sop|침입자|주차\s?단속/, dom: ['security'] },
    datacenter: { theme: 'dark', deco: 'glow', thbar: 1,
      hdr: { ref: 'dc_dmm_I2857_2154_873_2655', w: 1920, h: 57, menus: ['통합모니터링', '전력', '공조', '건물통합계통도', '작업자안전관리', '운영관리'], drop: ['통합전력계통도', '평면전력계통도'] },
      v: { bg: 'radial-gradient(120% 90% at 50% 8%, #0d4b5e 0%, #071d2e 55%, #050b14 100%)', pbg: 'rgba(0,0,0,.62)', sf: '#0a1416', bd: '1px solid rgba(255,255,255,.08)', rd: '0px', bf: 'blur(6px)', t: '#ffffff', w: 'rgba(255,255,255,.58)', line: 'rgba(255,255,255,.14)', acc: '#00e4ff', acc2: '#2575d5', ac: 'rgba(255,255,255,.08)', ts: 17, tw: 700, tc: '#ffffff', font: "NanumGothic, 'Nanum Gothic', 'Pretendard Variable', Pretendard, sans-serif" },
      words: /데이터\s?센터|idc|서버실|전산실|랙|ups|항온\s?항습|pdu|상면|냉각기/, dom: ['it', 'building'] },
    bems: { theme: 'dark', deco: 'glow', thbar: 1,
      hdr: { ref: 'be_bem_7_470', w: 1991, h: 132, scrim: 1, nat: 1, ttlAt: 'Operator', menus: ['MAIN', 'OVERVIEW', 'FLOOR'], hide: ['B3', 'B2', 'B1', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12', '13', '14', '15', '16', '17'] },
      v: { bg: '#000 url(src/bems/background.png) center/cover no-repeat', pbg: 'linear-gradient(135deg, rgba(146,161,190,.12), rgba(16,22,39,.9) 38%)', sf: '#10162a', bd: '2px solid rgba(140,186,255,.24)', rd: '10px', t: '#ffffff', w: '#a1b6ca', line: 'rgba(146,161,190,.22)', acc: '#7dffff', acc2: '#7797fa', ac: 'rgba(6,9,16,.55)', ts: 17, tw: 500, tc: '#d3defc', num: 'Tomorrow' },
      words: /빌딩|건물|층별|공조|엘리베이터|에스컬레이터|호텔|객실|bems|냉난방|주차장|박물관|전시실|캠퍼스|대학교/, dom: ['building'] },
    office: { theme: 'light', deco: 'none', kpiCard: 1,
      hdr: { ref: 'of_ofha_2080_23319', w: 1920, h: 63, sys: ['SMART OFFICE'], menus: ['현황', '분석', '관리정보'] },
      v: { bg: '#f1f2f7', pbg: '#ffffff', sf: '#ffffff', bd: '1px solid #e6e8f0', rd: '12px', sh: '0 2px 10px rgba(30,34,70,.05)', t: '#292936', w: '#54556c', line: '#ebedf3', acc: '#657aff', acc2: '#289e67', ac: '#f1f3fa', ts: 17, tw: 620, tc: '#292936', num: 'KRAFTON_Font' },
      words: /사무실|오피스|회의실|재실|좌석|공간\s?(활용|점유)|출근|업무\s?공간/, dom: ['building'] },
    plant: { theme: 'dark', deco: 'bar',
      hdr: { ref: 'pf_pfo_16_4', w: 1920, h: 131, full: 1, menus: ['전기실현황', '배전반현황', '전력현황'], status: ['전력설비 통합관제 시스템이 정상 동작'] },
      v: { bg: '#06122a url(src/plant/base.png) center/cover no-repeat', pbg: 'linear-gradient(180deg, rgba(24,32,51,.84), rgba(10,20,40,.84))', sf: '#121b30', bd: '1px solid rgba(52,91,134,.75)', rd: '6px', t: '#f8f8f8', w: '#9fb3c8', line: 'rgba(52,91,134,.5)', acc: '#22ffd9', acc2: '#29e2ff', ac: 'rgba(52,91,134,.3)', ts: 16, tw: 600, tc: '#ffffff' },
      words: /전력\s?설비|배전|수배전|전기실|변압기|차단기|발전량|발전소|발전기|태양광|풍력|ess|배터리|인버터|신재생|수력|원자력|연료\s?전지/, dom: ['energy', 'factory'] },
    lselectric: { theme: 'dark', deco: 'plate', thbar: 1,
      hdr: { ref: 'hdr:lsm:3:37', w: 1800, h: 29, fill: 1 },
      v: { bg: '#0a0d16 url(src/lselectric/background.png) center/cover no-repeat', pbg: 'rgba(16,18,27,.9)', sf: '#10121b', bd: '1px solid #616b88', rd: '0px', t: '#f8f8f8', w: '#b3b4c1', line: '#2e3447', acc: '#4b98ff', acc2: '#98c4ff', ac: '#192030', ts: 15, tw: 600, tc: '#98c4ff', num: 'Tomorrow' },
      words: /변전|statcom|전압|전류|계통|dcim|송전|역률|무효\s?전력|고조파|개폐기/, dom: ['energy'] },
    statcom: { theme: 'dark', deco: 'bar',
      v: { bg: 'linear-gradient(to top, #090f23, #0e1438)', pbg: 'rgba(11,22,41,.9)', sf: '#0b1629', bd: '1px solid rgba(31,61,85,.9)', rd: '9px', bf: 'blur(2px)', t: '#ffffff', w: '#8596ac', line: 'rgba(31,61,85,.8)', acc: '#00b9f0', acc2: '#00c8dc', ac: 'rgba(31,61,85,.5)', ts: 15, tw: 500, tc: '#c6dcf5' },
      words: /hmi|밸브실|냉각실|유효\s?전력|운전\s?모드/, dom: ['energy'] },
    plantdp: { theme: 'light', deco: 'ring', kpiCard: 1,
      hdr: { ref: 'pd_pdm_3302_5299', w: 1920, h: 60, status: ['디지털트윈 방재시스템 정상 작동중입니다.'] },
      v: { bg: 'linear-gradient(180deg, #e6f1fb, #f4fafe)', pbg: 'rgba(255,255,255,.74)', sf: '#ffffff', bd: '1px solid rgba(255,255,255,.95)', rd: '14px', bf: 'blur(25px)', sh: '0 4px 18px rgba(42,116,244,.08)', t: '#2d2e38', w: '#5b6877', line: '#e2e9f2', acc: '#2a74f4', acc2: '#3bdffd', ac: '#eef4fb', ts: 17, tw: 620, tc: '#303a46' },
      words: /방재|화재|지진|기상|재난|대피|소방|침수|태풍|경보\s?방송/, dom: ['energy', 'security', 'public'] },
    ccpp: { theme: 'light', deco: 'ring', kpiCard: 1,
      v: { bg: 'linear-gradient(180deg, #e3ebf8, #eef3fb)', pbg: '#ffffff', sf: '#ffffff', bd: '1px solid #e1e7f0', rd: '12px', sh: '0 2px 12px rgba(30,60,120,.06)', t: '#1d2433', w: '#6a7385', line: '#e8edf4', acc: '#2f6bff', acc2: '#00a3ff', ac: '#f0f4fa', ts: 16, tw: 600, tc: '#1d2433' },
      words: /복합\s?화력|가스\s?터빈|스팀\s?터빈|보일러|화력|열병합|증기/, dom: ['energy'] },
    fems: { theme: 'light', deco: 'pill', kpiCard: 1,
      hdr: { ref: 'fm_fmm_2141_740', w: 1920, h: 51, status: ['시스템이 정상 작동중입니다.'] },
      v: { bg: 'radial-gradient(70% 60% at 60% 40%, #f1edfd 0%, #e7ebf6 50%, #dde4f1 100%)', pbg: 'rgba(255,255,255,.84)', sf: '#ffffff', bd: '0 solid transparent', rd: '20px', sh: '0 10px 20px rgba(0,0,0,.08)', t: '#2f3442', w: '#7c82a6', line: '#e3e6ef', acc: '#0095ff', acc2: '#00ccff', ac: '#eef2f8', ts: 15, tw: 600, tc: '#464d5c' },
      words: /에너지\s?관리|공장\s?에너지|fems|탄소|전력\s?사용량|전기\s?요금|피크\s?전력|에너지\s?사용/, dom: ['factory', 'energy'] },
    gasmon: { theme: 'dark', deco: 'line', thbar: 1,
      hdr: { ref: 'gm_gmm_3070_622', w: 1919, h: 50, sys: ['스마트 플랜트 가스 모니터링'], menus: ['메인', '가스', 'AI CCTV', '관리자페이지'] },
      v: { bg: '#020812 url(src/gasmon/screen-main.jpg) center/cover no-repeat', pbg: 'linear-gradient(180deg, rgba(14,28,52,.88), rgba(6,12,26,.88))', sf: '#0b1528', bd: '1px solid rgba(94,135,187,.38)', rd: '10px', t: '#ffffff', w: '#c1c1c1', line: 'rgba(94,135,187,.25)', acc: '#4fb4ff', acc2: '#5e87bb', ac: 'rgba(94,135,187,.16)', ts: 16, tw: 540, tc: '#ddedff' },
      words: /가스|누출|농도|유해|산소|작업자\s?안전|밀폐|플랜트|화학|정유|석유|co\s?농도|황화수소/, dom: ['factory', 'security'] },
    skhynix: { theme: 'dark', deco: 'tab',
      hdr: { ref: 'hdr:skh:64:3855', w: 1920, h: 60, sys: ['FMS', 'Dashboard'] },
      v: { bg: 'radial-gradient(90% 70% at 30% 20%, #1b1e26 0%, #0b0d12 60%, #05070d 100%)', pbg: 'linear-gradient(180deg, rgba(40,42,50,.88), rgba(22,24,30,.88))', sf: '#1c1e25', bd: '1px solid rgba(255,255,255,.09)', rd: '12px', t: '#ffffff', w: '#a8acb6', line: 'rgba(255,255,255,.1)', acc: '#e8f04a', acc2: '#5aa9ff', ac: 'rgba(255,255,255,.07)', ts: 16, tw: 600, tc: '#ffffff', num: 'Tomorrow' },
      words: /반도체|클린룸|팹|fab|파티클|차압|웨이퍼|장비\s?상태|설비\s?가동|공정\s?장비|용접|로봇|cnc/, dom: ['factory'] },
    icheon: { theme: 'light', deco: 'none', kpiCard: 1,
      hdr: { ref: 'hdr:skh:64:3855', w: 1920, h: 60, sys: ['FMS', 'Dashboard'] },
      v: { bg: '#e9edf3 url(src/skhynix-hub/base.png) center/cover no-repeat', pbg: 'rgba(255,255,255,.9)', sf: '#ffffff', bd: '0 solid transparent', rd: '24px 6px', sh: '0 0 8px rgba(215,220,235,.75)', t: '#000000', w: '#666666', line: '#e6e9f0', acc: '#3a3679', acc2: '#9773ec', ac: '#f2f4f7', ts: 17, tw: 600, tc: '#000000', num: 'Tomorrow' },
      words: /시설\s?관리|fms|유틸리티/, dom: ['factory'] },
    hanjin: { theme: 'dark', deco: 'bar', thbar: 1,
      hdr: { ref: 'hdr:hjc:65:443', w: 1840, h: 50, fill: 1, sys: ['DMS', 'Dashboard'], menus: ['대시보드', '통합관제'] },
      v: { bg: '#05050a url(src/hanjin/base.png) center/cover no-repeat', pbg: 'rgba(27,31,38,.9)', sf: '#1b1f26', bd: '1px solid rgba(111,137,255,.25)', rd: '0px', t: '#f8f8f8', w: '#cccccc', line: 'rgba(255,255,255,.1)', acc: '#6f89ff', acc2: '#46cbff', ac: 'rgba(111,137,255,.12)', ts: 16, tw: 700, tc: '#b3d3ea', num: 'Tomorrow' },
      words: /물류|입고|출고|재고|도크|창고|택배|화물|차량|배송|하역|선박|항만|운송|컨테이너|트럭|배차/, dom: ['logistics'] },
    indpark: { theme: 'dark', deco: 'none', thbar: 1,
      hdr: { ref: 'ip_ipm_2208_2115', w: 1870, h: 51 },
      v: { bg: '#00060f url(src/indpark/screen-main.png) center/cover no-repeat', pbg: 'linear-gradient(180deg, rgba(118,211,255,0) 9%, rgba(118,211,255,.2) 97%), rgba(8,16,32,.62)', sf: '#0b1730', bd: '1px solid rgba(118,211,255,.22)', rd: '19px', bf: 'blur(5px)', t: '#ffffff', w: 'rgba(255,255,255,.58)', line: 'rgba(118,211,255,.18)', acc: '#00e5ff', acc2: '#0088ff', ac: 'rgba(36,46,80,.6)', ts: 17, tw: 540, tc: '#ffffff' },
      words: /산단|산업\s?단지|단지|도시|공공|지자체|정수장|수질|하수|도로|터널|교통|지하철|역사|버스|공항|철도|항공/, dom: ['public'] },
    drawing: { theme: 'light', deco: 'none', kpiCard: 1,
      hdr: { ref: 'dw_dwm_1_198', w: 1920, h: 75, sys: ['스마트 도면관리시스템'], menus: ['MY', '도면', 'CCTV', '커뮤니티'], set: { '김도윤 님': '운영자 님', 설비기술부: '', '사업소 선택': '현장 선택' } },
      v: { bg: '#dfe6ef url(src/drawing/background.png) center/cover no-repeat', pbg: 'rgba(255,255,255,.64)', sf: '#f4f7fb', bd: '1px solid rgba(255,255,255,.85)', rd: '28px', bf: 'blur(10px)', t: '#171d25', w: '#5d636b', line: 'rgba(23,29,37,.1)', acc: '#3967fd', acc2: '#7a9bff', ac: 'rgba(255,255,255,.6)', ts: 18, tw: 520, tc: '#171d25' },
      words: /도면|설계|문서\s?관리|헬프\s?데스크|help\s?desk|공지/, dom: ['energy', 'factory'] },
    standard: { theme: 'dark', std: 1,
      words: /생산|불량|라인|수율|oee|작업\s?지시|품질|매출|영업\s?이익|대표|임원|경영|병원|응급실|매장|학교|스마트\s?팜|농장|양식장|온실/, dom: [] },
  };
  /* 업종만 알 때 — 그 업종의 기본 디자인 */
  const DOM_DEF = { it: 'hana', security: 'shinhan', building: 'bems', energy: 'plant', factory: 'skhynix', logistics: 'hanjin', public: 'indpark' };

  /* 원래 테마가 아닌 쪽 — 다크 템플릿의 라이트 판 · 라이트 템플릿의 다크 판(모양 · 강조색은 그대로, 면 · 글자만) */
  function derive(k, th) {
    const v = K[k].v, a = v.acc, b = v.acc2;
    return th === 'light'
      ? Object.assign({}, v, { bg: 'linear-gradient(180deg, #f3f5f9, #e7ebf2)', pbg: 'rgba(255,255,255,.94)', sf: '#ffffff', bd: '1px solid color-mix(in srgb, ' + a + ' 20%, #d9dee8)', bf: '', sh: '0 2px 10px rgba(20,30,60,.06)', t: '#1b2233', w: '#5b6478', line: '#e1e5ee', acc: 'color-mix(in srgb, ' + a + ' 70%, #0b1530)', acc2: 'color-mix(in srgb, ' + b + ' 70%, #0b1530)', ac: '#eef1f6', tc: '#1b2233' })
      : Object.assign({}, v, { bg: 'radial-gradient(90% 70% at 50% 20%, #182033, #0b0f19)', pbg: 'rgba(22,28,44,.9)', sf: '#161c2c', bd: '1px solid rgba(255,255,255,.08)', bf: '', sh: 'none', t: '#eef2f8', w: '#9aa3b8', line: 'rgba(255,255,255,.09)', acc: 'color-mix(in srgb, ' + a + ' 78%, #fff)', acc2: 'color-mix(in srgb, ' + b + ' 78%, #fff)', ac: 'rgba(255,255,255,.06)', tc: '#eef2f8' });
  }
  const CUBE = "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linejoin='round'%3E%3Cpath d='M12 2.5 21 7v10l-9 4.5L3 17V7z'/%3E%3Cpath d='M3 7l9 4.5L21 7M12 11.5V21.5'/%3E%3C/svg%3E\")";
  function cssOf(k) {
    const D = K[k];
    if (D.std) return '';
    return ['dark', 'light'].map((th) => {
      const v = th === D.theme ? D.v : derive(k, th), S = '.hj-asset.kit-' + k + '[data-theme="' + th + '"]', P = S + ' .std-scope';
      const font = v.font || "'Pretendard Variable', Pretendard, 'Malgun Gothic', sans-serif", num = v.num ? "'" + v.num + "', " + font : font;
      const r = [];
      r.push(P + '{--panel-bg:' + v.pbg + ';--bg-surface:' + v.sf + ';--line:' + v.line + ';--text-strong:' + v.t + ';--text-weak:' + v.w + ';--point-main:' + v.acc + ';--fg-point:' + v.acc + ';--point-sub:' + v.acc2 + ';--fg-sub:' + v.acc2 + ';--bg-accent:' + v.ac + ';--radius-panel:' + v.rd + ';--panel-shadow:' + (v.sh || 'none') + ';--dash-font:' + font + ';--num-font:' + num + ';color:' + v.t + ';font-family:' + font + '}');
      /* 패널 틀 — 표준 카드 · 3D 위 유리 패널도 같은 틀 */
      r.push(P + ' .panel, ' + S + ' .std-fill.std-card, ' + S + ' .std-fill.is-glass{background:' + v.pbg + ' !important;border:' + v.bd + ' !important;border-radius:' + v.rd + ' !important;box-shadow:' + (v.sh || 'none') + ' !important;' + (v.bf ? '-webkit-backdrop-filter:' + v.bf + ' !important;backdrop-filter:' + v.bf + ' !important;' : '-webkit-backdrop-filter:none !important;backdrop-filter:none !important;') + '}');
      r.push(S + ' .std-fill.is-glass:not(.std-card){' + (v.bf ? '' : '-webkit-backdrop-filter:blur(10px) !important;backdrop-filter:blur(10px) !important;') + '}');
      /* 제목 */
      r.push(P + ' .ph h3{font-size:' + v.ts + 'px;font-weight:' + v.tw + ';color:' + v.tc + ';letter-spacing:-.01em}');
      const B = P + ' .ph h3::before';
      const deco = {
        dot: '',
        none: B + '{display:none}',
        icon: B + '{width:16px;height:16px;border-radius:0;background:' + v.acc + ';-webkit-mask:' + CUBE + ' center/contain no-repeat;mask:' + CUBE + ' center/contain no-repeat}',
        bar: B + '{width:3px;height:15px;border-radius:2px;background:' + v.acc + '}',
        sq: B + '{width:7px;height:7px;border-radius:1px;transform:rotate(45deg);background:' + v.acc + '}',
        glow: B + '{width:7px;height:7px;background:' + v.acc + ';box-shadow:0 0 8px 2px color-mix(in srgb, ' + v.acc + ' 70%, transparent)}',
        ring: B + '{width:8px;height:8px;background:' + v.acc + ';box-shadow:0 0 0 3px color-mix(in srgb, ' + v.acc + ' 22%, transparent)}',
        plate: B + '{display:none}' + P + ' .ph h3{padding:3px 14px;border:1px solid color-mix(in srgb, ' + v.acc + ' 55%, transparent);background:linear-gradient(90deg, color-mix(in srgb, ' + v.acc + ' 24%, transparent), color-mix(in srgb, ' + v.acc + ' 6%, transparent));border-radius:2px}',
        tab: B + '{width:3px;height:15px;border-radius:2px;background:' + v.acc + '}' + P + ' .ph{background:linear-gradient(90deg, color-mix(in srgb, ' + v.t + ' 11%, transparent), transparent 78%)}',
        line: B + '{width:6px;height:6px;background:' + v.acc + ';box-shadow:0 0 6px 1px ' + v.acc + '}' + P + ' .ph{margin:0 12px 6px;padding-left:4px;padding-right:4px;border-bottom:1px solid transparent;border-image:linear-gradient(90deg, ' + v.acc + ', transparent 85%) 1}',
        pill: B + '{display:none}' + P + ' .ph h3{padding:4px 14px;border-radius:999px;background:linear-gradient(90deg, ' + v.acc + ', ' + v.acc2 + ');color:#fff}',
      };
      r.push(deco[D.deco || 'dot'] || '');
      /* 숫자 · 표 */
      r.push(S + ' .std-fill.kpi .val, ' + P + ' .hbrow .vv, ' + P + ' .mini .d b, ' + P + ' .std-stats b, ' + P + ' .std-list b{font-family:' + num + '}');
      r.push(S + ' .std-fill.kpi .lab{color:' + v.w + '}' + S + ' .std-fill.kpi .val{color:' + v.t + '}');
      r.push(P + ' tbody td{border-bottom:1px solid ' + v.line + '}');
      if (D.thbar) r.push(P + ' thead th{background:color-mix(in srgb, ' + v.acc + ' 13%, transparent);color:' + v.t + '}' + P + ' thead th:first-child{border-radius:6px 0 0 6px}' + P + ' thead th:last-child{border-radius:0 6px 6px 0}');
      return r.join('\n');
    }).join('\n') + '\n' + ['dark', 'light'].map((th) => '.kit-bg.kit-' + k + '[data-theme="' + th + '"]{background:' + (th === D.theme ? D.v : derive(k, th)).bg + '}').join('\n');
  }
  /* 시트 — 묶음마다 하나(<style data-kit>). 글로벌 색을 고르면 tint 가 그 템플릿 기준으로 다시 칠한다 */
  function install() {
    Object.keys(K).forEach((k) => {
      const c = cssOf(k);
      if (!c || document.getElementById('kit-' + k + '-style')) return;
      const st = document.createElement('style');
      st.id = 'kit-' + k + '-style';
      st.dataset.kit = k;
      st.textContent = c;
      document.head.appendChild(st);
    });
  }
  install();

  const ok = (k) => !!K[k] && (K[k].std || !K[k].hdr || !!WEMB2.stock.get(K[k].hdr.ref));
  const nameOf = (k) => (WEMB2.stock.LIB_NAMES[k] || k);
  /* 고르기 — 고객이 한 말(a.said · 항목 이름 · 장소)에서 디자인마다 맞는 낱말을 센다. 업종이 맞으면 덤.
     3D 는 3D 장면이 있는 디자인만(말한 곳의 모형이 있으면 그것). 맞는 낱말이 없으면 업종 기본, 업종도 없으면 WEMB 표준.
     a.not = '다른 디자인으로' 하며 이미 본 것. → { k, why: [맞은 낱말] } */
  function choose(a) {
    const M = WEMB2.meaning, dt = a.screen === 'dt';
    const text = [a.said || '', a.place || '', a.sys || '', (a.needs || []).map((x) => x.label).join(' ')].join(' ').toLowerCase();
    const not = new Set(a.not || []);
    /* '표준 템플릿으로' 라고 했으면 3D 라도 표준(모형은 말한 곳의 것을 빌려 온다) */
    if (a.lib === 'standard' && !not.has('standard')) return { k: 'standard', why: [] };
    let pool = Object.keys(K).filter((k) => ok(k) && !not.has(k));
    if (dt) {
      const sc = pool.filter((k) => M.SCENES[k] && WEMB2.stock.get(M.SCENES[k]));
      const site = a.site ? sc.filter((k) => (M.SCENE_SITE[k] || []).includes(a.site)) : [];
      pool = site.length ? site : sc;
    }
    if (!pool.length) { a.not = []; return choose(a); }
    if (a.lib && pool.includes(a.lib)) return { k: a.lib, why: [] };
    const hits = (k) => { const re = new RegExp(K[k].words.source, 'g'); return [...new Set(text.match(re) || [])]; };
    const score = (k) => hits(k).length * 3 + (a.dom && K[k].dom[0] === a.dom ? 1.2 : a.dom && K[k].dom.includes(a.dom) ? 0.6 : 0) + ((a.theme || a.th0) && K[k].theme === (a.theme || a.th0) ? 0.8 : 0) + (dt && a.site && (M.SCENE_SITE[k] || []).includes(a.site) ? 2 : 0);
    const ranked = pool.map((k) => [k, score(k)]).sort((p, q) => q[1] - p[1] || pool.indexOf(p[0]) - pool.indexOf(q[0]));
    let k = ranked[0][0];
    if (!hits(k).length && !(dt && a.site)) {
      const d = DOM_DEF[a.dom];
      const same = a.dom ? pool.find((x) => K[x].dom.includes(a.dom)) : null;
      k = d && pool.includes(d) ? d : same || (pool.includes('standard') ? 'standard' : k);
    }
    return { k, why: hits(k).slice(0, 3) };
  }

  /* 실제 헤더에 고객 말 — 원래 글자로 자리를 찾는다(메뉴 · 시스템 이름 · 상태 글 · 바꿀 글 · 숨길 글) */
  function hdrFill(root, d) {
    const D = K[d.kit] && K[d.kit].hdr;
    if (!D) return;
    const nodes = [];
    const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let n = tw.nextNode(); n; n = tw.nextNode()) if (n.data.trim()) nodes.push(n);
    const find = (s) => nodes.find((n) => n.data.trim() === s || n.data.trim().startsWith(s));
    const box = (n) => n.parentElement;
    const hideEl = (el) => { if (el) el.style.setProperty('display', 'none', 'important'); };
    /* 화면 위 띠 전체 — 원래 화면에서 안쪽(ox · oy)에 놓인 헤더를 화면 왼쪽 위부터 그린다 */
    if (D.full) { const a = root.closest('.hj-asset') || root.querySelector('.hj-asset') || root, o = a.querySelector(':scope > .hj-ofs'); a.style.setProperty('width', '100%', 'important'); a.style.setProperty('height', '100%', 'important'); if (o) { o.style.setProperty('left', '0px', 'important'); o.style.setProperty('top', '0px', 'important'); } }
    /* 바탕이 비치는 헤더 — 밝은 3D 장면 위에서도 글자가 읽히게 위쪽을 어둡게 깐다 */
    if (D.scrim) { const a = root.closest('.hj-asset') || root.querySelector('.hj-asset') || root; a.style.setProperty('background', 'linear-gradient(180deg, rgba(3,6,14,.92), rgba(3,6,14,.72) 62%, rgba(3,6,14,0))', 'important'); }
    /* 화면보다 좁은 헤더 막대(1800 ~ 1870) — 화면 폭에 맞게 늘린다(오른쪽이 비지 않게) */
    if (D.fill) { const a = root.closest('.hj-asset') || root.querySelector('.hj-asset') || root, bar = a.firstElementChild; if (bar && !bar.classList.contains('hj-ofs')) { bar.style.setProperty('width', '100%', 'important'); bar.style.setProperty('max-width', 'none', 'important'); } }
    /* 이름 — 나중에 '회사 이름은 …' · '시스템 이름은 …' 으로 바꾼 것(브랜드)이 먼저 */
    const B = (WEMB2.brand && WEMB2.brand.cur) || {}, title = B.system || d.system || '', co = B.name || d.co || '';
    let ttlNode = null;
    /* 시스템 이름 — 원래 이름 폭에 묶이지 않게(그라데이션 글자는 폭 밖이 안 보인다) */
    let sysNode = null;
    (D.sys || []).forEach((s, i) => { const n = find(s); if (n) { n.data = i === 0 ? title : ''; if (i === 0) { sysNode = n; const e = box(n); e.style.setProperty('width', 'max-content', 'important'); e.style.setProperty('max-width', 'none', 'important'); e.style.setProperty('white-space', 'nowrap', 'important'); } } });
    if (D.sys && !title) D.sys.forEach((s) => { const n = find(s); if (n) hideEl(box(n)); });
    (D.status || []).forEach((s) => { const n = find(s); if (n) n.data = (title ? title + ' ' : '시스템 ') + '정상 작동 중입니다.'; });
    /* 메뉴 — 원래 메뉴 칸에 고객 메뉴. 남는 칸은 숨긴다(메뉴 줄 안에서 그 칸만) */
    const ms = (D.menus || []).map(find).filter(Boolean), want = d.menus || [];
    if (ms.length) {
      const row = ms.reduce((p, n) => { let x = p; while (x && !x.contains(n)) x = x.parentElement; return x; }, box(ms[0]));
      const cell = (n) => { let x = box(n); while (x && x.parentElement && x.parentElement !== row) x = x.parentElement; return x; };
      ms.forEach((n, i) => { if (i < want.length) n.data = want[i]; else hideEl(ms.length > 1 && row ? cell(n) : box(n)); });
      /* 밝은 화면 — 선택된 메뉴(진한 알약 위 글자)가 어두워져 안 보이는 템플릿은 흰 글자로 */
      const th = (root.closest('[data-theme]') || root.querySelector('[data-theme]') || {}).dataset;
      if (D.onLight && th && th.theme === 'light') box(ms[0]).style.setProperty('color', D.onLight, 'important');
      /* 남는 칸 사이의 구분선(/ · |)도 — 마지막으로 남긴 메뉴 칸 뒤부터 원래 마지막 메뉴 칸까지 */
      if (row && ms.length > 1 && want.length && want.length < ms.length) {
        const kids = [...row.children], a = kids.indexOf(cell(ms[want.length - 1])), b = kids.indexOf(cell(ms[ms.length - 1]));
        if (a >= 0 && b > a) kids.slice(a + 1, b + 1).forEach(hideEl);
      }
    }
    Object.keys(D.set || {}).forEach((s) => { const n = find(s); if (n) { if (D.set[s]) n.data = D.set[s]; else hideEl(box(n)); } });
    /* 펼침 메뉴 판(헤더 아래로 내려오는 하위 메뉴) — 글자들을 함께 감싼 판째 숨긴다 */
    const dn = (D.drop || []).map((s) => nodes.find((x) => x.data.trim() === s)).filter(Boolean);
    if (dn.length) { let x = box(dn[0]); while (x && x !== root && !dn.every((n) => x.contains(n))) x = x.parentElement; while (x && x.parentElement && x.parentElement !== root && x.parentElement.getBoundingClientRect().width < 400) x = x.parentElement; if (x && x !== root && !x.contains(root) && !ms.some((n) => x.contains(n))) hideEl(x); }
    /* 고객이 말한 시스템 이름 · 회사 이름이 헤더 어디에도 없으면 — 로고 글자 바로 뒤에 넣는다(이름 칸이 없는 헤더) */
    const has = (s) => (root.textContent || '').includes(s);
    const mark = nodes.find((n) => /^(wemb studio|wemb)$/i.test(n.data.trim()) || (co && n.data.trim() === co));
    const wide = (el) => { if (!el) return; el.style.setProperty('width', 'max-content', 'important'); el.style.setProperty('max-width', 'none', 'important'); el.style.setProperty('white-space', 'nowrap', 'important'); el.style.setProperty('overflow', 'visible', 'important'); };
    if (title && !has(title)) {
      const at = D.ttlAt && find(D.ttlAt);
      if (at) { at.data = title; ttlNode = at; }
      else if (mark) { const sp = document.createElement('span'); sp.className = 'kit-sys'; sp.textContent = title; sp.style.cssText = 'margin-left:.6em;font-weight:500;white-space:nowrap'; mark.parentNode.insertBefore(sp, mark.nextSibling); wide(mark.parentElement); }
    }
    if (co && !has(co)) {
      if (mark && /^(wemb studio|wemb)$/i.test(mark.data.trim())) { mark.data = mark.data.replace(mark.data.trim(), co); wide(mark.parentElement); }
      else { const t0 = sysNode || ttlNode || root.querySelector('.kit-sys') || (D.ttlAt && find(D.ttlAt)); if (t0) { if (t0.nodeType === 3) t0.data = co + ' ' + t0.data; else t0.textContent = co + ' ' + t0.textContent; } }
    }
    (D.hide || []).forEach((s) => { const n = nodes.find((x) => x.data.trim() === s); if (n) { const el = box(n); el.style.setProperty('visibility', 'hidden', 'important'); } });
  }
  return { K, choose, cssOf, hdrFill, nameOf, ok, install, derive, DOM_DEF };
})();
