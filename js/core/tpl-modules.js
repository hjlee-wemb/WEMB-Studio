/* ── 템플릿 화면 모듈 — 지금 여는 화면이 쓰는 것만 싣는다 ──

   템플릿 화면(src/<템플릿>-*.js)은 Figma 화면을 통째로 담은 생성물이라 크다(다섯 템플릿 합쳐 약 17MB).
   예전엔 studio.html 이 이것을 전부 <script> 로 실어, LS Electric 화면 하나를 여는데도 HANA · POSCO · 한진 ·
   SK하이닉스 화면까지 받아 파싱했다 — 여는 데 1.6~2.1초(1.5초 규칙 위반, 2026-10-02 측정).

   · 부팅 — 이 스크립트는 studio.html 본문의 원래 그 자리에서 돈다. 열 화면(js/app/session.js 가 전역 키를
     그 화면 것으로 맞춰 둔 뒤다)의 템플릿 모듈만 document.write 로 싣는다. 파서를 막는 보통 <script> 와
     똑같이 순서대로 실행되므로, 뒤에 오는 js/main.js 가 화면을 그릴 때 빌더가 이미 있다.
   · 그 밖 — 다른 화면이 필요해지면(같은 프로젝트 안 장면 바꾸기 · 에셋 라이브러리 썸네일 · 원자 변경)
     WEMB.tplModules.need([빌더 이름 …]) 로 그때 싣는다(Promise). 화면을 얹는 함수(applyXxxDT)는
     WEMB.tplModules.wait(…) 로 '없으면 싣고 나서 다시 그리기'를 건다.
   · 에셋 등록 목록(*-assets.js)과 recent-time.js 는 작고 라이브러리 목록이 처음부터 써서 studio.html 에 그대로 둔다.

   모듈의 ?v= 는 여기서 올린다(studio.html 이 아니다). */
(function () {
  /* [파일, 정의하는 빌더 · 장면] — 순서가 곧 싣는 순서다(화면 모듈 → 라이브). 장면 이름은 js/templates/*.js 의 표와 같다.
     part: 'base' 는 그 템플릿의 어느 화면을 열든 함께 싣는 라이브 층. */
  const T = {
    /* SK하이닉스 이천 FMS — 메인 화면에서 팝업(UPS 전력 상세)을 그 자리에서 띄우므로 통째로 */
    skhynix: [
      { src: 'src/skhynix-screen.js?v=7', build: ['buildSkhynixScreen'] },
      { src: 'src/skhynix-popup.js?v=7', build: ['buildSkhynixPopup'] },
    ],
    /* Icheon main — 메인(FMS Hub) · 항온항습기 상세를 그 자리에서 오가므로 통째로 */
    'skhynix-hub': [
      { src: 'src/skhynix-hub.js?v=3', build: ['buildSkhynixHub'] },
      { src: 'src/skhynix-hub-live.js?v=16', part: 'base' },
      { src: 'src/skhynix-hvac.js?v=3', build: ['buildSkhynixHvac'] },
      { src: 'src/skhynix-hvac-live.js?v=3', part: 'base' },
    ],
    /* 한진 SMART 통합관제 — Figma A11hAZefK5FSuEE9MagOgj */
    hanjin: [
      { src: 'src/hanjin-control.js?v=3', build: ['build_hjc'], scene: 'main' },
      { src: 'src/hanjin-gate.js?v=2', build: ['build_hjg'], scene: 'gate' },
      { src: 'src/hanjin-unload.js?v=3', build: ['build_hju'], scene: 'unload' },
      { src: 'src/hanjin-live.js?v=6', part: 'base' },
    ],
    /* HANA Bank H.I.T — Figma H3S2M7DUCvuJgi75oBqg6W 화면 14장(합쳐 9MB — 장면마다 따로 싣는다) */
    hana: [
      { src: 'src/hana-overview-02.js?v=4', build: ['build_hno2'], scene: 'overview-02' },
      { src: 'src/hana-cloud-01.js?v=4', build: ['build_hnc1'], scene: 'cloud-01' },
      { src: 'src/hana-cloud-02.js?v=2', build: ['build_hnc2'], scene: 'cloud-02' },
      { src: 'src/hana-middleware.js?v=2', build: ['build_hnm'], scene: 'middleware' },
      { src: 'src/hana-infra-main.js?v=2', build: ['build_hni1'], scene: 'infra-main' },
      { src: 'src/hana-infra-detail.js?v=2', build: ['build_hni2'], scene: 'infra-detail' },
      { src: 'src/hana-event.js?v=2', build: ['build_hne'], scene: 'event' },
      { src: 'src/hana-network-01.js?v=2', build: ['build_hnn1'], scene: 'network-01' },
      { src: 'src/hana-network-02.js?v=2', build: ['build_hnn2'], scene: 'network-02' },
      { src: 'src/hana-network-03.js?v=2', build: ['build_hnn3'], scene: 'network-03' },
      { src: 'src/hana-facility.js?v=2', build: ['build_hnf'], scene: 'facility' },
      { src: 'src/hana-security-01.js?v=2', build: ['build_hns1'], scene: 'security-01' },
      { src: 'src/hana-security-02.js?v=2', build: ['build_hns2'], scene: 'security-02' },
      { src: 'src/hana-login.js?v=2', build: ['build_hnl'], scene: 'login' },
      { src: 'src/hana-live.js?v=5', part: 'base' },
    ],
    /* POSCO KDB CCTV 관제 — Figma dj0SONcO5BySCm7yDdZrNc. SOP 장면은 STEP 1 위에 STEP 2 · 3 · 4 를 겹친다 */
    posco: [
      { src: 'src/posco-main.js?v=6', build: ['build_pkm'], scene: 'main' },
      { src: 'src/posco-ack.js?v=4', build: ['build_pka'], scene: 'ack' },
      { src: 'src/posco-overview.js?v=4', build: ['build_pko'], scene: 'overview' },
      { src: 'src/posco-route.js?v=5', build: ['build_pkr'], scene: 'route' },
      { src: 'src/posco-floors.js?v=4', build: ['build_pkf'], scene: 'floors' },
      { src: 'src/posco-detail.js?v=4', build: ['build_pkd'], scene: 'detail' },
      { src: 'src/posco-sop1.js?v=4', build: ['build_pks1'], scene: 'sop' },
      { src: 'src/posco-sop2.js?v=4', build: ['build_pks2'], scene: 'sop' },
      { src: 'src/posco-sop3.js?v=4', build: ['build_pks3'], scene: 'sop' },
      { src: 'src/posco-sop4.js?v=3', build: ['build_pks4'], scene: 'sop' },
      { src: 'src/posco-live.js?v=52', part: 'base' },
    ],
    /* LS Electric STATCOM — Figma KkmCQi05F7eSb3tHO7ZW0Q. 헤더 '팝업' 단추가 다른 장면의 팝업을
       그 자리에서 겹쳐 띄우므로(src/lselectric-live.js installPopupLinks) 통째로 */
    lselectric: [
      { src: 'src/lselectric-statcom.js?v=5', build: ['build_lsm'] },
      { src: 'src/lselectric-datacenter.js?v=5', build: ['build_lsd'] },
      { src: 'src/lselectric-acb.js?v=3', build: ['build_lsa', 'build_lsm_acb'] },
      { src: 'src/lselectric-system.js?v=2', build: ['build_lsy', 'build_lsm_system'] },
      { src: 'src/lselectric-energy.js?v=2', build: ['build_lse', 'build_lsm_energy'] },
      { src: 'src/lselectric-transformer.js?v=2', build: ['build_lst', 'build_lsm_transformer'] },
      { src: 'src/lselectric-acroom.js?v=2', build: ['build_lsp', 'build_lsm_acroom'] },
      { src: 'src/lselectric-charger.js?v=2', build: ['build_lsb', 'build_lsm_charger'] },
      { src: 'src/lselectric-cooling.js?v=2', build: ['build_lsc', 'build_lsm_cooling'] },
      { src: 'src/lselectric-alarm.js?v=2', build: ['build_lsr', 'build_lsm_alarm'] },
      { src: 'src/lselectric-live.js?v=9', part: 'base' },
    ],
    /* 신한카드 정보보호 대시보드 — Figma zXb8i3nonD9Hpu5kdZQs6t. 헤더 메뉴로 장면끼리 오가고,
       이상징후 탐지 표에서 등록 창(sha)을 그 자리에 겹쳐 띄우므로 통째로 */
    shinhan: [
      { src: 'src/shinhan-overview.js?v=3', build: ['build_shm'] },
      { src: 'src/shinhan-register.js?v=4', build: ['build_sha', 'build_shm_register'] },
      { src: 'src/shinhan-entry.js?v=3', build: ['build_shi'] },
      { src: 'src/shinhan-anomaly.js?v=3', build: ['build_shd'] },
      { src: 'src/shinhan-live.js?v=8', part: 'base' },
    ],
    /* 우리은행 통합 대시보드 — Figma qln8qMsqzCt918dZOQOWOS. 헤더 메뉴로 장면끼리 오간다 */
    /* 무선망 통합관리 대시보드 — Figma WdpL1qGqIo76WQavOsDvp6. 화면 8장, 장면마다 따로 싣는다 */
    /* 스마트 도면관리 — Figma hfgGjtOuOsX3wdxk33ldyv. 화면 19장, 장면마다 따로 싣는다 */
    /* 스마트 오피스 — Figma WUxDt6yorbRlc8V1py86HM. 화면 54장, 장면마다 따로 싣는다 */
    office: [
      { src: 'src/office-home.js?v=2', build: ['build_ofha'], scene: 'home' },
      { src: 'src/office-home-alert.js?v=2', build: ['build_ofhb'], scene: 'home-alert' },
      { src: 'src/office-home-setting.js?v=2', build: ['build_ofhc'], scene: 'home-setting' },
      { src: 'src/office-home-account.js?v=2', build: ['build_ofhd'], scene: 'home-account' },
      { src: 'src/office-home-privacy.js?v=2', build: ['build_ofhe'], scene: 'home-privacy' },
      { src: 'src/office-live-work.js?v=2', build: ['build_ofla'], scene: 'live-work' },
      { src: 'src/office-live-work-zoom.js?v=2', build: ['build_oflb'], scene: 'live-work-zoom' },
      { src: 'src/office-live-after.js?v=2', build: ['build_oflc'], scene: 'live-after' },
      { src: 'src/office-live-used.js?v=2', build: ['build_ofld'], scene: 'live-used' },
      { src: 'src/office-live-used-zoom.js?v=2', build: ['build_ofle'], scene: 'live-used-zoom' },
      { src: 'src/office-live-used-popup.js?v=2', build: ['build_oflf'], scene: 'live-used-popup' },
      { src: 'src/office-live-free.js?v=2', build: ['build_oflg'], scene: 'live-free' },
      { src: 'src/office-live-free-popup.js?v=2', build: ['build_oflh'], scene: 'live-free-popup' },
      { src: 'src/office-live-ghost.js?v=2', build: ['build_ofli'], scene: 'live-ghost' },
      { src: 'src/office-live-ghost-busy.js?v=2', build: ['build_oflj'], scene: 'live-ghost-busy' },
      { src: 'src/office-live-ghost-free.js?v=2', build: ['build_oflk'], scene: 'live-ghost-free' },
      { src: 'src/office-occ-map.js?v=2', build: ['build_ofoa'], scene: 'occ-map' },
      { src: 'src/office-occ-popup.js?v=2', build: ['build_ofob'], scene: 'occ-popup' },
      { src: 'src/office-occ-area.js?v=2', build: ['build_ofoc'], scene: 'occ-area' },
      { src: 'src/office-occ-group.js?v=2', build: ['build_ofod'], scene: 'occ-group' },
      { src: 'src/office-occ-matrix.js?v=2', build: ['build_ofoe'], scene: 'occ-matrix' },
      { src: 'src/office-occ-matrix-hover.js?v=2', build: ['build_ofof'], scene: 'occ-matrix-hover' },
      { src: 'src/office-occ-raw.js?v=2', build: ['build_ofog'], scene: 'occ-raw' },
      { src: 'src/office-bridge.js?v=2', build: ['build_ofba'], scene: 'bridge' },
      { src: 'src/office-bridge-node.js?v=2', build: ['build_ofbb'], scene: 'bridge-node' },
      { src: 'src/office-bridge-link.js?v=2', build: ['build_ofbc'], scene: 'bridge-link' },
      { src: 'src/office-bridge-chart.js?v=2', build: ['build_ofbd'], scene: 'bridge-chart' },
      { src: 'src/office-bridge-raw.js?v=2', build: ['build_ofbe'], scene: 'bridge-raw' },
      { src: 'src/office-pattern-main.js?v=2', build: ['build_ofpa'], scene: 'pattern-main' },
      { src: 'src/office-pattern-meeting.js?v=2', build: ['build_ofpb'], scene: 'pattern-meeting' },
      { src: 'src/office-pattern-desk.js?v=2', build: ['build_ofpc'], scene: 'pattern-desk' },
      { src: 'src/office-pattern-collab.js?v=2', build: ['build_ofpd'], scene: 'pattern-collab' },
      { src: 'src/office-pattern-raw.js?v=2', build: ['build_ofpe'], scene: 'pattern-raw' },
      { src: 'src/office-room-main.js?v=2', build: ['build_ofra'], scene: 'room-main' },
      { src: 'src/office-room-chart.js?v=2', build: ['build_ofrb'], scene: 'room-chart' },
      { src: 'src/office-room-usage.js?v=2', build: ['build_ofrc'], scene: 'room-usage' },
      { src: 'src/office-room-raw.js?v=2', build: ['build_ofrd'], scene: 'room-raw' },
      { src: 'src/office-count-main.js?v=2', build: ['build_ofca'], scene: 'count-main' },
      { src: 'src/office-count-single.js?v=2', build: ['build_ofcb'], scene: 'count-single' },
      { src: 'src/office-count-multi.js?v=2', build: ['build_ofcc'], scene: 'count-multi' },
      { src: 'src/office-count-gate.js?v=2', build: ['build_ofcd'], scene: 'count-gate' },
      { src: 'src/office-count-floor.js?v=2', build: ['build_ofce'], scene: 'count-floor' },
      { src: 'src/office-count-building.js?v=2', build: ['build_ofcf'], scene: 'count-building' },
      { src: 'src/office-count-toilet.js?v=2', build: ['build_ofcg'], scene: 'count-toilet' },
      { src: 'src/office-count-brush.js?v=2', build: ['build_ofch'], scene: 'count-brush' },
      { src: 'src/office-count-raw.js?v=2', build: ['build_ofci'], scene: 'count-raw' },
      { src: 'src/office-admin-home.js?v=2', build: ['build_ofma'], scene: 'admin-home' },
      { src: 'src/office-admin-home-popup.js?v=2', build: ['build_ofmb'], scene: 'admin-home-popup' },
      { src: 'src/office-admin-time.js?v=2', build: ['build_ofmc'], scene: 'admin-time' },
      { src: 'src/office-admin-space.js?v=2', build: ['build_ofmd'], scene: 'admin-space' },
      { src: 'src/office-admin-space-popup.js?v=2', build: ['build_ofme'], scene: 'admin-space-popup' },
      { src: 'src/office-admin-sensor.js?v=2', build: ['build_ofmf'], scene: 'admin-sensor' },
      { src: 'src/office-admin-sensor-popup.js?v=2', build: ['build_ofmg'], scene: 'admin-sensor-popup' },
      { src: 'src/office-admin-account.js?v=2', build: ['build_ofmh'], scene: 'admin-account' },
      { src: 'src/office-live.js?v=3', part: 'base' },
    ],
    /* 스마트 산단 디지털 트윈 — Figma xzZQdVDkaDM1hve8Vc88GC. 단독 화면 9장 — 열린 장면 모듈만 싣는다 */
    indpark: [
      { src: 'src/indpark-main.js?v=5', build: ['build_ipm'], scene: 'main' },
      { src: 'src/indpark-menu.js?v=5', build: ['build_ipn'], scene: 'menu' },
      { src: 'src/indpark-site.js?v=5', build: ['build_ips'], scene: 'site' },
      { src: 'src/indpark-forklift.js?v=5', build: ['build_ipf'], scene: 'forklift' },
      { src: 'src/indpark-vibration.js?v=6', build: ['build_ipv'], scene: 'vibration' },
      { src: 'src/indpark-heat.js?v=6', build: ['build_iph'], scene: 'heat' },
      { src: 'src/indpark-event.js?v=5', build: ['build_ipe'], scene: 'event' },
      { src: 'src/indpark-history.js?v=5', build: ['build_ipy'], scene: 'history' },
      { src: 'src/indpark-sensor.js?v=5', build: ['build_ipt'], scene: 'sensor' },
      { src: 'src/indpark-live.js?v=6', part: 'base' },
    ],
    /* 통합 운영 원뷰 — Figma B4mYvI2xtGTL1K5crHMLqe. 단독 화면 11장 — 열린 장면 모듈만 싣는다 */
    oneview: [
      { src: 'src/oneview-main.js?v=9', build: ['build_ovm'], scene: 'main' },
      { src: 'src/oneview-overview2.js?v=9', build: ['build_ovn'], scene: 'overview2' },
      { src: 'src/oneview-transactions.js?v=9', build: ['build_ovt'], scene: 'transactions' },
      { src: 'src/oneview-was.js?v=9', build: ['build_ovw'], scene: 'was' },
      { src: 'src/oneview-waspopup.js?v=9', build: ['build_ovp'], scene: 'waspopup' },
      { src: 'src/oneview-tp.js?v=9', build: ['build_ovq'], scene: 'tp' },
      { src: 'src/oneview-system.js?v=9', build: ['build_ovs'], scene: 'system' },
      { src: 'src/oneview-system2.js?v=9', build: ['build_ovr'], scene: 'system2' },
      { src: 'src/oneview-detail.js?v=9', build: ['build_ovd'], scene: 'detail' },
      { src: 'src/oneview-network.js?v=9', build: ['build_ovk'], scene: 'network' },
      { src: 'src/oneview-event.js?v=9', build: ['build_ove'], scene: 'event' },
      { src: 'src/oneview-live.js?v=13', part: 'base' },
    ],
    /* 증권 통합관제 — Figma CWWIdHGJ2LlEolp3hCe6Gk. 화면 6장 + 팝업 3장(팝업 모듈은 어느 장면에서나 같이 싣는다 — js/templates/secmon.js 의 SM_BUILDS) */
    secmon: [
      { src: 'src/secmon-main.js?v=9', build: ['build_smm'] },
      { src: 'src/secmon-channel.js?v=9', build: ['build_smc'] },
      { src: 'src/secmon-micro.js?v=9', build: ['build_sms'] },
      { src: 'src/secmon-mq.js?v=9', build: ['build_smq'] },
      { src: 'src/secmon-infra.js?v=9', build: ['build_smi'] },
      { src: 'src/secmon-event.js?v=9', build: ['build_sme'] },
      { src: 'src/secmon-eventpanel.js?v=9', build: ['build_smx', 'build_smm_eventpanel'] },
      { src: 'src/secmon-alert.js?v=9', build: ['build_sma', 'build_smm_alert'] },
      { src: 'src/secmon-sound.js?v=9', build: ['build_smg', 'build_smm_sound'] },
      { src: 'src/secmon-live.js?v=7', part: 'base' },
    ],
    /* 스마트 빌딩 에너지 관리 — Figma CKnzs0z7gCSTPybhRZme1P. 화면 2장(메인 · 층별 현황) */
    bems: [
      { src: 'src/bems-main.js?v=3', build: ['build_bem'] },
      { src: 'src/bems-floor.js?v=3', build: ['build_bef'] },
      { src: 'src/bems-live.js?v=4', part: 'base' },
    ],
    /* 데이터센터 통합 모니터링 — Figma HzfsAmSQbpqIhAYebEkOWr. 화면 4장 + 전력 계통도 위 팝업 5장. 팝업이 바탕 빌더를 부르므로 통째로 */
    datacenter: [
      { src: 'src/datacenter-main.js?v=4', build: ['build_dmm'] },
      { src: 'src/datacenter-power.js?v=4', build: ['build_dmp'] },
      { src: 'src/datacenter-worker.js?v=4', build: ['build_dmw'] },
      { src: 'src/datacenter-asset.js?v=4', build: ['build_dma'] },
      { src: 'src/datacenter-equipment.js?v=4', build: ['build_dme', 'build_dmp_equipment'] },
      { src: 'src/datacenter-card.js?v=4', build: ['build_dmc', 'build_dmp_card'] },
      { src: 'src/datacenter-compact.js?v=4', build: ['build_dmi', 'build_dmp_compact'] },
      { src: 'src/datacenter-search.js?v=4', build: ['build_dms', 'build_dmp_search'] },
      { src: 'src/datacenter-scenario.js?v=4', build: ['build_dmx', 'build_dmp_scenario'] },
      { src: 'src/datacenter-live.js?v=10', part: 'base' },
    ],
    /* 스마트 플랜트 가스 모니터링 — Figma CbbEsxxZo3vBcBprsiUhJm. 화면 2장 + 팝업 3장. 팝업은 가스 메인 위에 그 자리에서 얹으므로 통째로 */
    gasmon: [
      { src: 'src/gasmon-main.js?v=7', build: ['build_gmm'] },
      { src: 'src/gasmon-gas.js?v=7', build: ['build_gmg'] },
      { src: 'src/gasmon-worksite.js?v=7', build: ['build_gmw', 'build_gmw_scene'] },
      { src: 'src/gasmon-alarm.js?v=7', build: ['build_gma', 'build_gma_scene'] },
      { src: 'src/gasmon-confirm.js?v=7', build: ['build_gmc', 'build_gmc_scene'] },
      { src: 'src/gasmon-live.js?v=4', part: 'base' },
    ],
    drawing: [
      { src: 'src/drawing-main.js?v=8', build: ['build_dwm'], scene: 'main' },
      { src: 'src/drawing-main-menu.js?v=8', build: ['build_dwn'], scene: 'main-menu' },
      { src: 'src/drawing-main-select.js?v=8', build: ['build_dws'], scene: 'main-select' },
      { src: 'src/drawing-main-popup.js?v=8', build: ['build_dwp'], scene: 'main-popup' },
      { src: 'src/drawing-search.js?v=8', build: ['build_dwa'], scene: 'search' },
      { src: 'src/drawing-search-detail.js?v=8', build: ['build_dwb'], scene: 'search-detail' },
      { src: 'src/drawing-preview.js?v=8', build: ['build_dwv'], scene: 'preview' },
      { src: 'src/drawing-preview-popup.js?v=8', build: ['build_dwo'], scene: 'preview-popup' },
      { src: 'src/drawing-register.js?v=8', build: ['build_dwr'], scene: 'register' },
      { src: 'src/drawing-equipment.js?v=8', build: ['build_dwe'], scene: 'equipment' },
      { src: 'src/drawing-help.js?v=8', build: ['build_dwh'], scene: 'help' },
      { src: 'src/drawing-checkin.js?v=8', build: ['build_dwi'], scene: 'checkin' },
      { src: 'src/drawing-cctv.js?v=8', build: ['build_dwc'], scene: 'cctv' },
      { src: 'src/drawing-desk.js?v=8', build: ['build_dwk'], scene: 'desk' },
      { src: 'src/drawing-desk-write.js?v=8', build: ['build_dww'], scene: 'desk-write' },
      { src: 'src/drawing-desk-detail.js?v=8', build: ['build_dwd'], scene: 'desk-detail' },
      { src: 'src/drawing-total-search.js?v=8', build: ['build_dwt'], scene: 'total-search' },
      { src: 'src/drawing-total-result.js?v=8', build: ['build_dwu'], scene: 'total-result' },
      { src: 'src/drawing-login.js?v=8', build: ['build_dwl'], scene: 'login' },
      { src: 'src/drawing-live.js?v=8', part: 'base' },
    ],
    wnms: [
      { src: 'src/wnms-main.js?v=6', build: ['build_wnm'], scene: 'main' },
      { src: 'src/wnms-main-open.js?v=6', build: ['build_wno'], scene: 'main-open' },
      { src: 'src/wnms-main-expanded.js?v=6', build: ['build_wnx'], scene: 'main-expanded' },
      { src: 'src/wnms-room-top.js?v=5', build: ['build_wnt'], scene: 'room-top' },
      { src: 'src/wnms-room-view.js?v=5', build: ['build_wnv'], scene: 'room-view' },
      { src: 'src/wnms-equipment.js?v=8', build: ['build_wne'], scene: 'equipment' },
      { src: 'src/wnms-detail.js?v=8', build: ['build_wnd'], scene: 'detail' },
      { src: 'src/wnms-login.js?v=8', build: ['build_wnl'], scene: 'login' },
      { src: 'src/wnms-live.js?v=7', part: 'base' },
    ],
    /* 발전소 디지털트윈 방재 — Figma QVCXpLxrGKG7Id7s9SSszf. 화면 10장, 장면마다 따로 싣는다 */
    /* 복합화력 설비정보 디지털트윈 — Figma r7V2rTKcUto2Yd1qL4XSfZ. 화면 5장, 장면마다 따로 싣는다(탭 조각 · 라이브는 공통) */
    /* 스마트팩토리 에너지관리 디지털트윈 — Figma FwLj96v9IlQSHRPURiJouD. 종합 현황 + 그 위에 얹는 팝업 4장(바탕 빌더를 같이 쓴다) */
    fems: [
      { src: 'src/fems-main.js?v=6', build: ['build_fmm'] },
      { src: 'src/fems-diagram.js?v=6', build: ['build_fmd', 'build_fmm_diagram'] },
      { src: 'src/fems-event.js?v=6', build: ['build_fme', 'build_fmm_event'] },
      { src: 'src/fems-solar.js?v=6', build: ['build_fms', 'build_fmm_solar'] },
      { src: 'src/fems-equipment.js?v=6', build: ['build_fmq', 'build_fmm_equipment'] },
      { src: 'src/fems-frags.js?v=6', part: 'base', build: ['build_fmx'] },
      { src: 'src/fems-live.js?v=12', part: 'base' },
    ],
    ccpp: [
      { src: 'src/ccpp-main.js?v=2', build: ['build_ccm'], scene: 'main' },
      { src: 'src/ccpp-library.js?v=2', build: ['build_ccl'], scene: 'library' },
      { src: 'src/ccpp-diagram.js?v=2', build: ['build_ccd'], scene: 'diagram' },
      { src: 'src/ccpp-detail.js?v=2', build: ['build_cce'], scene: 'detail' },
      { src: 'src/ccpp-file-open.js?v=2', build: ['build_ccf'], scene: 'file-open' },
      { src: 'src/ccpp-tabs.js?v=3', part: 'base', build: ['build_ccta', 'build_cctb', 'build_cctc'] },
      { src: 'src/ccpp-oper.js?v=2', build: ['build_ccto'] },
      { src: 'src/ccpp-live.js?v=7', part: 'base' },
    ],
    plantdp: [
      { src: 'src/plantdp-main.js?v=7', build: ['build_pdm'], scene: 'main' },
      { src: 'src/plantdp-weather.js?v=7', build: ['build_pdw'], scene: 'weather' },
      { src: 'src/plantdp-seismic.js?v=7', build: ['build_pds'], scene: 'seismic' },
      { src: 'src/plantdp-event.js?v=7', build: ['build_pde'], scene: 'event' },
      { src: 'src/plantdp-sop-popup.js?v=7', build: ['build_pdp'], scene: 'sop-popup' },
      { src: 'src/plantdp-building.js?v=7', build: ['build_pdb'], scene: 'building' },
      { src: 'src/plantdp-floor.js?v=7', build: ['build_pdf'], scene: 'floor' },
      { src: 'src/plantdp-sop.js?v=7', build: ['build_pdo'], scene: 'sop' },
      { src: 'src/plantdp-sop-standby.js?v=7', build: ['build_pdy'], scene: 'sop-standby' },
      { src: 'src/plantdp-login.js?v=7', build: ['build_pdl'], scene: 'login' },
      { src: 'src/plantdp-nav.js?v=3', part: 'base' },
      { src: 'src/plantdp-live.js?v=17', part: 'base' },
    ],
    /* 신사업 관리 대시보드 — Figma cES6X45zHjsaabaXL1cdrt. 화면 11장, 장면마다 따로 싣는다 */
    newbiz: [
      { src: 'src/newbiz-wind.js?v=16', build: ['build_nbw'], scene: 'wind' },
      { src: 'src/newbiz-solar.js?v=16', build: ['build_nbs'], scene: 'solar' },
      { src: 'src/newbiz-energy.js?v=16', build: ['build_nbe'], scene: 'energy' },
      { src: 'src/newbiz-wind-input.js?v=16', build: ['build_nbk'], scene: 'wind-input' },
      { src: 'src/newbiz-solar-input.js?v=16', build: ['build_nbl'], scene: 'solar-input' },
      { src: 'src/newbiz-energy-input.js?v=16', build: ['build_nbg'], scene: 'energy-input' },
      { src: 'src/newbiz-measure.js?v=16', build: ['build_nbm'], scene: 'measure' },
      { src: 'src/newbiz-measure-wind.js?v=16', build: ['build_nbt'], scene: 'measure-wind' },
      { src: 'src/newbiz-measure-solar.js?v=16', build: ['build_nbu'], scene: 'measure-solar' },
      { src: 'src/newbiz-measure-popup.js?v=16', build: ['build_nbp'], scene: 'measure-popup' },
      { src: 'src/newbiz-overseas.js?v=16', build: ['build_nbo'], scene: 'overseas' },
      { src: 'src/newbiz-live.js?v=6', part: 'base' },
    ],
    /* STATCOM HMI 디지털 트윈 — Figma lyDJkcOlrznLKWo7mD7C2n. 화면 11장, 장면마다 따로 싣는다 */
    statcom: [
      { src: 'src/statcom-main.js?v=5', build: ['build_tcm'], scene: 'main' },
      { src: 'src/statcom-statcom.js?v=5', build: ['build_tcs'], scene: 'statcom' },
      { src: 'src/statcom-power.js?v=5', build: ['build_tcp'], scene: 'power' },
      { src: 'src/statcom-valve.js?v=5', build: ['build_tcv'], scene: 'valve' },
      { src: 'src/statcom-cooling.js?v=5', build: ['build_tcc'], scene: 'cooling' },
      { src: 'src/statcom-supply.js?v=5', build: ['build_tce'], scene: 'supply' },
      { src: 'src/statcom-safety.js?v=5', build: ['build_tcn'], scene: 'safety' },
      { src: 'src/statcom-simulation.js?v=5', build: ['build_tcu'], scene: 'simulation' },
      { src: 'src/statcom-alarm.js?v=5', build: ['build_tca'], scene: 'alarm' },
      { src: 'src/statcom-cards.js?v=5', build: ['build_tcq'], scene: 'cards' },
      { src: 'src/statcom-vr-topic.js?v=5', build: ['build_tvt'], scene: 'vr-topic' },
      { src: 'src/statcom-vr-overview.js?v=5', build: ['build_tvo'], scene: 'vr-overview' },
      { src: 'src/statcom-vr-step.js?v=5', build: ['build_tvs'], scene: 'vr-step' },
      { src: 'src/statcom-vr-menu.js?v=5', build: ['build_tvm'], scene: 'vr-menu' },
      { src: 'src/statcom-login.js?v=5', build: ['build_tcl'], scene: 'login' },
      { src: 'src/statcom-live.js?v=5', part: 'base' },
    ],
    /* 공장 전력설비 디지털 트윈 — Figma hHans6kNFlTP98CO1O431o. 화면 한 장 */
    plant: [
      { src: 'src/plant-overview.js?v=2', build: ['build_pfo'] },
      { src: 'src/plant-live.js?v=2', part: 'base' },
    ],
    woori: [
      { src: 'src/woori-transaction.js?v=2', build: ['build_wrt'] },
      { src: 'src/woori-performance.js?v=2', build: ['build_wrp'] },
      { src: 'src/woori-event.js?v=2', build: ['build_wre'] },
      { src: 'src/woori-live.js?v=2', part: 'base' },
    ],
  };
  /* 장면마다 따로 싣는 템플릿(나머지는 통째로) · 장면을 적어 두는 전역 키 · 기본 장면 */
  const PER_SCENE = {
    hana: { key: 'wemb-hana-screen', def: 'overview-02' },
    posco: { key: 'wemb-posco-screen', def: 'main' },
    hanjin: { key: 'wemb-hanjin-screen', def: 'main' },
    statcom: { key: 'wemb-statcom-screen', def: 'main' },
    newbiz: { key: 'wemb-newbiz-screen', def: 'wind' },
    ccpp: { key: 'wemb-ccpp-screen', def: 'main' },
    plantdp: { key: 'wemb-plantdp-screen', def: 'main' },
    wnms: { key: 'wemb-wnms-screen', def: 'main' },
    drawing: { key: 'wemb-drawing-screen', def: 'main' },
    office: { key: 'wemb-office-screen', def: 'home' },
  };

  const byBuild = {};
  Object.keys(T).forEach((tpl) => T[tpl].forEach((m) => { m.tpl = tpl; (m.build || []).forEach((b) => (byBuild[b] = m)); }));
  const loaded = new Set();   /* 실었거나 싣는 중인 파일 */
  const has = (name) => typeof window[name] === 'function';

  /* 빌더들을 쓰려면 실어야 할 파일 — 그 템플릿의 라이브 층을 포함해, 표의 순서대로.
     장면마다 따로 싣지 않는 템플릿은 하나만 불러도 통째로 싣는다(부팅과 같게) */
  function filesFor(names) {
    const want = new Set();
    names.forEach((n) => {
      const m = byBuild[n];
      if (!m) return;
      want.add(m);
      T[m.tpl].forEach((x) => { if (x.part === 'base' || !PER_SCENE[m.tpl]) want.add(x); });
    });
    const out = [];
    Object.keys(T).forEach((tpl) => T[tpl].forEach((m) => { if (want.has(m) && !loaded.has(m.src)) out.push(m.src); }));
    return out;
  }

  /* ── 부팅 — 열 화면의 모듈만 ── */
  function bootFiles() {
    let tpl = null;
    const scenes = [];
    try {
      const fresh = JSON.parse(sessionStorage.getItem('wemb-fresh-open') || 'null');   /* 홈에서 '이 구성으로 스튜디오 열기' */
      if (fresh && fresh.tpl) { tpl = fresh.tpl; if (fresh.scene) scenes.push(fresh.scene); }
    } catch (e) {}
    try {
      if (!tpl) tpl = localStorage.getItem('wemb-tpl-dt');
      const P = window.WEMB && WEMB.projects;
      const list = P ? P.loadProjects() : [];
      const cur = list.find((x) => x.id === localStorage.getItem(P.CUR_PROJ));
      if (cur && cur.tpl === tpl && cur.tplScene) scenes.push(cur.tplScene);
      /* js/templates/*.js 의 __xxxSceneOf 가 먼저 보는 옛 표시(open)도 — 부팅이 그 장면을 그릴 수 있다 */
      const open = list.find((x) => x && x.open && x.tpl === tpl);
      if (open && open.tplScene) scenes.push(open.tplScene);
      if (PER_SCENE[tpl]) scenes.push(localStorage.getItem(PER_SCENE[tpl].key) || PER_SCENE[tpl].def);
    } catch (e) {}
    if (!tpl || !T[tpl]) return [];
    const ps = PER_SCENE[tpl];
    /* 모르는 장면 이름이면 그 템플릿이 그리는 기본 장면 */
    const known = new Set(T[tpl].map((m) => m.scene).filter(Boolean));
    const pick = new Set(scenes.filter((s) => known.has(s)));
    if (ps && !pick.size) pick.add(ps.def);
    const names = [];
    T[tpl].forEach((m) => { if (!ps || pick.has(m.scene)) (m.build || []).forEach((b) => names.push(b)); });
    return filesFor(names);
  }
  /* V2(v2.html)는 열 화면이 정해져 있지 않다 — V1 이 남긴 '마지막 템플릿' 기록으로 수 MB 를 미리 싣지 않게 끈다 */
  const boot = window.__WEMB_NO_BOOT ? [] : bootFiles();
  boot.forEach((s) => loaded.add(s));
  if (boot.length) document.write(boot.map((s) => '<script src="' + s + '"><\/script>').join(''));

  /* ── 필요할 때 싣기 ── */
  const inflight = new Map();   /* 파일 → Promise */
  function loadFile(src) {
    if (inflight.has(src)) return inflight.get(src);
    const p = new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = src;
      s.async = false;   /* 동적으로 넣어도 넣은 순서대로 실행 */
      s.onload = () => res();
      s.onerror = () => { loaded.delete(src); inflight.delete(src); rej(new Error('모듈을 싣지 못했어요: ' + src)); };
      document.body.appendChild(s);
    });
    loaded.add(src);
    inflight.set(src, p);
    return p;
  }
  /* 빌더들이 다 있게 한다. 표에 없는 이름은 무시(실을 것이 없다) */
  function need(names) {
    names = [].concat(names || []).filter(Boolean);
    if (names.every(has)) return Promise.resolve();
    const files = filesFor(names.filter((n) => !has(n)));
    /* 이미 싣는 중인 파일(다른 부름이 먼저 시작한 것)도 기다린다 */
    names.forEach((n) => { const m = byBuild[n]; if (m && !has(n)) T[m.tpl].forEach((x) => { if (inflight.has(x.src) && !files.includes(x.src)) files.push(x.src); }); });
    return Promise.all(files.map(loadFile)).then(() => {});
  }
  /* 화면을 얹는 함수용 — 빌더가 다 있으면 false(그대로 그리면 된다).
     없으면 실은 뒤 retry 를 부르고 true(지금은 그리지 말 것). 그사이 다른 화면을 얹으라는 부름이 오면
     (wait 가 다시 불리면) 늦게 도착한 retry 는 버린다 — 마지막 부름이 이긴다. */
  let seq = 0;
  function wait(names, retry) {
    const my = ++seq;
    names = [].concat(names || []).filter(Boolean);
    if (names.every(has) || !names.some((n) => byBuild[n])) return false;
    need(names).then(() => { if (my === seq && names.every(has)) retry(); }, (e) => {
      try { console.warn(e); if (typeof toast === 'function') toast('화면 모듈을 불러오지 못했어요. 새로고침해 주세요.', { type: 'err' }); } catch (er) {}
    });
    return true;
  }
  const known = (name) => !!byBuild[name];
  /* 급하지 않은 곳(에셋 라이브러리 썸네일 · 원자 변경 썸네일)용 — 페이지 로드가 끝나 막이 걷힌 뒤에 싣는다.
     라이브러리를 펼쳐 둔 채 열면 부팅 중에 다른 템플릿 모듈 수 MB 를 받아 실행하게 되고, load 가 그만큼 늦어져
     막이 늦게 걷힌다(js/shell/routes.js 는 load 를 기다린다). */
  const afterBoot = new Promise((res) => {
    const go = () => setTimeout(res, 400);
    if (document.readyState === 'complete') go();
    else window.addEventListener('load', go, { once: true });
  });
  const later = (names) => afterBoot.then(() => need(names));

  window.WEMB = window.WEMB || {};
  /* V2 미리보기가 화면 빌더 이름으로 템플릿(→ 라이브 층 init 함수)을 찾는다 */
  const tplOf = (name) => (byBuild[name] || {}).tpl || null;
  WEMB.tplModules = { need, later, wait, has, known, tplOf, boot: boot.slice() };
})();
