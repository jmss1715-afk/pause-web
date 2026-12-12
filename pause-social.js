/* ─────────────────────────────────────────────────────────────
   1분 휴식 · 1MIN — 실시간 쉼터
   · 동접자(Presence)  · 팀별 고정방 10개  · 친구 초대 비밀방
   · 건의함(DB)       · 메로나 값 버튼(오픈채팅 익명 송금)
   방은 Supabase Realtime Broadcast(대화) + Presence(인원)로 움직입니다.
   보낸 대화는 운영자만 읽는 기록(chat_messages, anon은 INSERT만)에 함께 남고,
   방문자 화면에는 지금 보고 있는 방의 대화만 보입니다.
   본체(index.html) 스크립트와 분리되어 있어 서로 간섭하지 않습니다.
   ───────────────────────────────────────────────────────────── */
(function () {
  'use strict';

  var CFG = window.PAUSE_CONFIG || {};
  var HAS_BACKEND = !!(CFG.supabaseUrl && CFG.supabaseAnonKey && window.supabase);

  function $(id) { return document.getElementById(id); }
  function read(k, d) { try { var v = localStorage.getItem('pause.' + k); return v == null ? d : v; } catch (e) { return d; } }
  function save(k, v) { try { localStorage.setItem('pause.' + k, v); } catch (e) {} }
  function readRaw(k, d) { try { var v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } }
  function saveRaw(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function trimNick(s) {
    s = String(s || '').replace(/[\u0000-\u001f<>]/g, '').replace(/\s+/g, ' ').trim();
    return s.slice(0, 12);
  }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function clock(ts) { var d = new Date(ts); return pad2(d.getHours()) + ':' + pad2(d.getMinutes()); }
  function has(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }

  var toastTimer = null;
  function toast(msg) {
    var t = $('toast');
    if (!t) return;
    t.textContent = msg;
    t.className = 'toast show';
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.className = 'toast'; }, 2600);
  }

  /* ── 방문자 신원 (탭마다 고유) ── */
  function uuid() {
    try { if (window.crypto && crypto.randomUUID) return crypto.randomUUID(); } catch (e) {}
    return 'p-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
  }
  var myId = uuid();

  /* ── 운영자 · 테스트 기기 구분 (방문 통계에서 제외/분리) ─────────────
     · https://1min-rest.pages.dev/?admin=1  → 이 기기를 '운영자 기기'로 등록
       (등록 뒤로는 주소에 ?admin=1 이 없어도 계속 적용 · localStorage + 쿠키 365일)
     · ?admin=0  → 등록 해제 (다시 일반 방문자로 집계)
     · ?test=1 · navigator.webdriver · 헤드리스 · 로컬 파일 실행
       → 방문 기록·실시간 접속·머문 시간·메로나 클릭을 아예 보내지 않는다
     · 닉네임이 '운영자' / 'AS중' 이면 그때도 운영자로 본다
     운영자 기기 방문은 visitor_id 를 v-op- 로 남겨 두어 운영자 통계에서
     '운영자·테스트 제외'로 따로 세고, 일반 방문 수치에는 넣지 않는다. */
  var OP_LS = 'pause.op', OP_CK = 'pause_op';
  function opGet() {
    try { if (localStorage.getItem(OP_LS) === '1') return true; } catch (e) {}
    return ckGet(OP_CK) === '1';
  }
  function opSet(on) {
    try {
      if (on) localStorage.setItem(OP_LS, '1');
      else localStorage.removeItem(OP_LS);
    } catch (e) {}
    if (on) ckSet(OP_CK, '1');
    else { try { document.cookie = OP_CK + '=; path=/; max-age=0'; } catch (e) {} }
  }
  var AUTO_TEST = (function () {
    try {
      if (navigator.webdriver === true) return true;
      if (/Headless|PhantomJS|Puppeteer|Playwright/i.test(navigator.userAgent || '')) return true;
      if (location.protocol === 'file:') return true;                       // 로컬 파일로 연 검증
      if (/^\/(workspace|Users|home)\//.test(location.pathname || '')) return true;
    } catch (e) {}
    return false;
  })();
  var qTest = false, qAdmin = '';
  try {
    var qs = new URLSearchParams(location.search || '');
    qTest = qs.get('test') === '1';
    qAdmin = qs.get('admin') || '';
  } catch (e) {
    qTest = /[?&]test=1/.test(location.search || '');
    qAdmin = (/[?&]admin=(\w+)/.exec(location.search || '') || [])[1] || '';
  }
  var TEST_MODE = AUTO_TEST || qTest;
  var OP_MODE = opGet();
  if (qAdmin === '1' && !OP_MODE) { OP_MODE = true; opSet(true); }
  if (qAdmin === '0' && OP_MODE) { OP_MODE = false; opSet(false); }
  function isOperatorNow() {
    return OP_MODE || nick === '운영자' || nick === 'AS중';
  }

  /* ── 방문자 익명 ID (브라우저에 계속 남음) + 탭 세션 ID ── */
  var visitorId = read('visitor', '');
  if (!visitorId || visitorId.length < 8 || /^v-op-/.test(visitorId)) {
    visitorId = 'v-' + uuid().replace(/[^a-z0-9-]/gi, '').slice(0, 28);
    save('visitor', visitorId);
  }
  /* 운영자 기기용 ID — 통계에서 이 접두사(v-op-)를 보고 분리한다 */
  var opVisitorId = read('visitorOp', '');
  if (!/^v-op-[a-z0-9]{8,}$/i.test(opVisitorId)) {
    opVisitorId = 'v-op-' + uuid().replace(/[^a-z0-9]/gi, '').slice(0, 22);
    save('visitorOp', opVisitorId);
  }
  function statVisitorId() { return isOperatorNow() ? opVisitorId : visitorId; }
  var sessionId = '';
  try {
    sessionId = sessionStorage.getItem('pause.sid') || '';
    if (!sessionId) { sessionId = 's-' + uuid().replace(/[^a-z0-9-]/gi, '').slice(0, 28); sessionStorage.setItem('pause.sid', sessionId); }
  } catch (e) { sessionId = 's-' + uuid(); }
  function oncePerTab(k) {
    try { if (sessionStorage.getItem('pause.' + k)) return false; sessionStorage.setItem('pause.' + k, '1'); return true; } catch (e) { return true; }
  }
  function deviceType() {
    var w = window.innerWidth || 0;
    var touch = ('ontouchstart' in window) || navigator.maxTouchPoints > 0;
    return (touch && w < 900) || /Mobi|Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ? 'mobile' : 'desktop';
  }
  function uaShort() {
    var ua = navigator.userAgent || '', m, out = [];
    m = ua.match(/Edg\/(\d+)/); if (m) out.push('Edge ' + m[1]);
    else if ((m = ua.match(/Chrome\/(\d+)/))) out.push('Chrome ' + m[1]);
    else if ((m = ua.match(/Safari\/(\d+)/))) out.push('Safari ' + m[1]);
    else if ((m = ua.match(/Firefox\/(\d+)/))) out.push('Firefox ' + m[1]);
    if (/iPhone|iPad|iPod/i.test(ua)) out.push('iOS');
    else if (/Android/i.test(ua)) out.push('Android');
    else if (/Windows/i.test(ua)) out.push('Windows');
    else if (/Mac OS X/i.test(ua)) out.push('macOS');
    else if (/Linux/i.test(ua)) out.push('Linux');
    return out.join(' / ').slice(0, 60);
  }
  function referrerLabel() {
    var r = '';
    try { r = document.referrer || ''; } catch (e) {}
    if (!r) return '직접 접속';
    try {
      var h = new URL(r).hostname.replace(/^www\./, '');
      if (!h || h === location.hostname) return '직접 접속';
      return h.slice(0, 120);
    } catch (e) { return '직접 접속'; }
  }
  function currentScene() {
    var a = document.getElementById('app');
    return (a && a.getAttribute('data-scene')) || '';
  }

  /* ── 닉네임 ──
     같은 기기·같은 브라우저로 다시 들어오면(저녁이든 다음 날이든) 그대로 유지된다.
     localStorage + 쿠키(365일) + (미니앱) 앱 저장소 세 곳에 함께 남기고,
     읽을 때는 있는 것을 그대로 쓴다. 저장된 값이 있으면 절대 새로 뽑지 않는다. */
  var NICK_LS = 'pause.nick', NICK_CONF_LS = 'pause_nick_confirmed';
  var NICK_CK = 'pause_nick', NICK_CONF_CK = 'pause_nick_confirmed';
  var MiniStore = (function () {
    try {
      if (window.pickleMiniApp && typeof window.pickleMiniApp.get === 'function' &&
          typeof window.pickleMiniApp.set === 'function') return window.pickleMiniApp;
    } catch (e) {}
    return null;
  })();
  function ckGet(n) {
    try {
      var m = document.cookie.match(new RegExp('(?:^|; )' + n + '=([^;]*)'));
      return m ? decodeURIComponent(m[1]) : '';
    } catch (e) { return ''; }
  }
  function ckSet(n, v) {
    try {
      document.cookie = n + '=' + encodeURIComponent(v) +
        '; path=/; max-age=31536000; SameSite=Lax' + (location.protocol === 'https:' ? '; Secure' : '');
    } catch (e) {}
  }
  var NickStore = {
    /* 저장된 닉네임: localStorage → 쿠키 → 앱 저장소 순 (동기) */
    get: function () {
      var v = '';
      try { v = localStorage.getItem(NICK_LS) || ''; } catch (e) {}
      if (v) return v;
      v = ckGet(NICK_CK);
      if (v) { try { localStorage.setItem(NICK_LS, v); } catch (e) {} return v; }
      return '';
    },
    confirmed: function () {
      try { if (localStorage.getItem(NICK_CONF_LS) === '1') return true; } catch (e) {}
      if (ckGet(NICK_CONF_CK) === '1') {
        try { localStorage.setItem(NICK_CONF_LS, '1'); } catch (e) {}
        return true;
      }
      return false;
    },
    /* 확정/변경 즉시 세 곳에 함께 저장 */
    set: function (v, confirmed) {
      try { localStorage.setItem(NICK_LS, v); } catch (e) {}
      ckSet(NICK_CK, v);
      if (confirmed) {
        try { localStorage.setItem(NICK_CONF_LS, '1'); } catch (e) {}
        ckSet(NICK_CONF_CK, '1');
      }
      try {
        if (MiniStore) {
          MiniStore.set(NICK_LS, String(v));
          if (confirmed) MiniStore.set(NICK_CONF_LS, '1');
        }
      } catch (e) {}
    },
    /* localStorage 가 비어 있는데 앱 저장소에만 남아 있던 경우 비동기 복원 */
    recover: function (cb) {
      if (!MiniStore) return;
      try {
        var r = MiniStore.get(NICK_LS);
        if (r && typeof r.then === 'function') r.then(cb);
        else if (typeof r === 'string') cb(r);
      } catch (e) {}
    }
  };

  var NICK_A = ['쉼표', '한모금', '밤바다', '벚꽃잎', '은하수', '라이터', '연기', '새벽', '갈대', '불멍', '고요', '별밤'];
  function randomNick() {
    return NICK_A[Math.floor(Math.random() * NICK_A.length)] + (10 + Math.floor(Math.random() * 90));
  }
  var nickConfirmed = NickStore.confirmed();
  var storedNick = trimNick(NickStore.get());
  var nick = storedNick || randomNick();       // 저장된 닉네임이 있으면 그대로
  if (!storedNick) NickStore.set(nick, nickConfirmed);   // 처음 뽑은 이름도 즉시 세 곳에 남긴다
  // 앱 저장소에만 남아 있던 이름 복원 (localStorage 가 비워진 웹뷰 대비)
  NickStore.recover(function (v) {
    v = trimNick(v);
    if (!v || v === nick) return;
    if (nickConfirmed) return;                 // 이미 확정된 이름이 있으면 덮어쓰지 않는다
    nick = v;
    if (nickInput) nickInput.value = v;
    NickStore.set(v, true);
    nickConfirmed = true;
    try { renderMe(); } catch (e) {}
  });
  var gateEditing = false;

  /* ── 요소 ── */
  var liveEl = $('sbLive'), onlineEl = $('onlineCount');
  var chatBtn = $('chatToggle'), panel = $('chatPanel'), chatX = $('chatHide');
  var logEl = $('chatLog'), emptyEl = $('chatEmpty'), formEl = $('chatForm');
  var nickInput = $('chatNick'), textInput = $('chatInput'), sendBtn = $('chatSend');
  var cpOnline = $('cpOnline'), chatOffBtn = $('chatOff');
  var cpRooms = $('cpRooms'), cpSecRow = $('cpSecRow');
  var cpTip = $('cpTip'), cpTipX = $('cpTipX');
  var cpCreate = $('cpCreate'), cpJoinBtn = $('cpJoin');
  var cpJoinForm = $('cpJoinForm'), cpJoinInput = $('cpJoinCode'), cpJoinCancel = $('cpJoinCancel');
  var cpSecretBar = $('cpSecretBar'), cpNote = $('cpNote');
  var cpCode = $('cpCode'), cpMembers = $('cpMembers'), cpCopy = $('cpCopy'), cpLeave = $('cpLeave');
  var cpMe = $('cpMe'), cpName = $('cpName'), cpGate = $('cpGate'), cpGateNick = $('cpGateNick'), cpGateDice = $('cpGateDice');
  var cpGateGo = $('cpGateGo'), cpGateTitle = $('cpGateTitle'), cpGateSub = $('cpGateSub');
  var cpGateClose = $('cpGateClose');
  var fbOpenBtn = $('fbOpen'), fbSheet = $('fbSheet'), fbCloseBtn = $('fbClose');
  var fbForm = $('fbForm'), fbCatWrap = $('fbCats'), fbNick = $('fbNick');
  var fbContent = $('fbContent'), fbCount = $('fbCount'), fbSend = $('fbSend');

  if (!panel || !chatBtn) return;

  /* 본체 스크립트가 문서 전체의 선택/우클릭/드래그를 막고 있어서
     입력창에서는 텍스트 선택·복사·붙여넣기가 되도록 먼저 끊어 줍니다. */
  ['selectstart', 'contextmenu', 'dragstart'].forEach(function (type) {
    window.addEventListener(type, function (e) {
      var el = e.target;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) {
        e.stopPropagation();
      }
    }, true);
  });

  /* ── 팀별 고정방 12개 ── */
  var ROOMS = [
    { id: 'global', e: '💬', n: '전체대화' },
    { id: 'asmr',   e: '🎧', n: 'ASMR·힐링방' },
    { id: 'chill',  e: '🫧', n: '왁뿌·슬라임방' },
    { id: 'design', e: '🎨', n: '디자인팀' },
    { id: 'pr',     e: '📣', n: '홍보팀' },
    { id: 'sales',  e: '💼', n: '영업팀' },
    { id: 'it',     e: '💻', n: 'IT·개발팀' },
    { id: 'plan',   e: '📋', n: '기획·마케팅팀' },
    { id: 'hr',     e: '🧾', n: '인사·총무팀' },
    { id: 'night',  e: '🌙', n: '야근·퇴근러방' },
    { id: 'study',  e: '📚', n: '취준·공부방' },
    { id: 'talk',   e: '🔥', n: '고민상담방' }
  ];
  var ROOM_BY_ID = {};
  ROOMS.forEach(function (r) { ROOM_BY_ID[r.id] = r; });

  var CODE_AL = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';   // 헷갈리는 0·O·1·I 제외

  /* ── 상태 ── */
  var client = null;
  var presenceCh = null, roomCh = null;
  var online = 0, chatOn = read('chat', '1') !== '0';
  var lastSent = 0, lastText = '';
  var seen = {}, seenCount = 0;   // 메시지 중복 방지
  var buffers = {};               // 방키 -> 최근 대화(메모리, 그 방에 있는 동안만)
  var roomCounts = {};            // 로비 Presence로 집계한 방별 인원
  var memberCount = 0;            // 지금 있는 방(비밀방)의 인원
  var secretJoinedAt = 0;
  var feedbackCategory = '요청';

  var curRoom = { kind: 'fixed', id: 'global' };
  var lastFixed = 'global';

  function roomKey(r) {
    r = r || curRoom;
    return r.kind === 'secret' ? 'secret:' + r.code : 'fixed:' + r.id;
  }
  function channelName(r) {
    r = r || curRoom;
    return r.kind === 'secret' ? 'pause-secret-' + r.code : 'pause-room-' + r.id;
  }
  function roomMask(r) {
    r = r || curRoom;
    return r.kind === 'secret' ? 'secret' : r.id;   // 로비에 비밀방 코드는 절대 싣지 않음
  }
  function roomLabel(r) {
    r = r || curRoom;
    if (r.kind === 'secret') return '🔒 비밀방 ' + r.code;
    var x = ROOM_BY_ID[r.id] || ROOM_BY_ID.global;
    return x.e + ' ' + x.n;
  }
  function roomIdForDb(r) {
    r = r || curRoom;
    return r.kind === 'secret' ? 'secret:' + r.code : r.id;
  }
  function isSecret() { return curRoom.kind === 'secret'; }

  function genCode() {
    var out = '', i, n = CODE_AL.length, rnd = null;
    try { rnd = new Uint32Array(6); crypto.getRandomValues(rnd); } catch (e) { rnd = null; }
    for (i = 0; i < 6; i++) out += CODE_AL[(rnd ? rnd[i] : Math.floor(Math.random() * 4294967296)) % n];
    return out;
  }
  function normCode(s) {
    return String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  }
  function validCode(s) { return /^[A-Z0-9]{4,8}$/.test(s); }
  function urlRoomCode() {
    try {
      var p = normCode(new URLSearchParams(location.search).get('room') || '');
      return validCode(p) ? p : '';
    } catch (e) { return ''; }
  }
  function inviteLink(code) {
    return location.origin + location.pathname + '?room=' + encodeURIComponent(code);
  }
  function setRoomParam(code) {
    try {
      var u = new URL(location.href);
      if (code) u.searchParams.set('room', code); else u.searchParams.delete('room');
      var q = u.searchParams.toString();
      history.replaceState(null, '', u.pathname + (q ? '?' + q : '') + u.hash);
    } catch (e) {}
  }

  /* ── 복사 (초대 링크 원클릭) ── */
  function fallbackCopy(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '-1000px';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try { ta.setSelectionRange(0, text.length); } catch (e) {}
      var ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return !!ok;
    } catch (e) { return false; }
  }
  function copyText(text) {
    return new Promise(function (resolve) {
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(function () { resolve(true); }, function () { resolve(fallbackCopy(text)); });
          return;
        }
      } catch (e) {}
      resolve(fallbackCopy(text));
    });
  }

  /* ── 방문 기록 · 실시간 세션 하트비트 (실패해도 화면엔 영향 없음) ── */
  var hbTimer = null;

  function logVisit() {
    if (TEST_MODE) return;                        // 테스트·자동화 접속은 기록하지 않는다
    if (!client || !oncePerTab('visited')) return;
    try {
      client.from('page_visits').insert([{
        visitor_id: statVisitorId(),
        referrer: referrerLabel(),
        device_type: deviceType(),
        user_agent_short: uaShort(),
        path: (location.pathname || '/').slice(0, 120)
      }]).then(function () {}).catch(function () {});
    } catch (e) {}
  }

  function beat() {
    if (!client) return;
    if (TEST_MODE || isOperatorNow()) return;      // 운영자·테스트 기기는 실시간 동접·머문 시간에서 빼둔다
    try {
      client.rpc('live_touch', {
        p_session_id: sessionId,
        p_nick: nick,
        p_device: deviceType(),
        p_scene: currentScene()
      }).then(function () {}).catch(function () {});
      staySync();
    } catch (e) {}
  }

  function startHeartbeat() {
    if (!client || hbTimer) return;
    beat();
    hbTimer = setInterval(function () {
      if (document.hidden) return;   // 백그라운드 탭은 쉼
      beat();
    }, 25000);
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) beat();
    });
    window.addEventListener('pagehide', function () {
      if (hbTimer) { clearInterval(hbTimer); hbTimer = null; }
    });
  }

  /* ── 🏆 오늘의 휴식 순위 (오늘 가장 오래 머문 기록) ───────────
     · stay_records(오늘/방문자별 최고 초) + stay_upsert_and_rank RPC
     · 익명 닉네임과 초 단위 기록만 쓰고, 돌려받는 건 순위와 TOP 5뿐 ── */
  var STAY_START = Date.now();
  var stayEl = $('stayBadge'), stayRankEl = $('stayBadgeRank');
  var stayModal = $('stayModal'), stayListEl = $('stayList');
  var stayMeRank = $('stayMeRank'), stayMeSub = $('stayMeSub'), stayTotalEl = $('stayTotal');
  var stayData = null, stayBusy = false, stayQueued = false;

  function staySeconds() { return Math.max(0, Math.floor((Date.now() - STAY_START) / 1000)); }
  function stayFmt(sec) {
    sec = Math.max(0, Math.floor(sec || 0));
    var h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
    if (h > 0) return h + '시간 ' + pad2(m) + '분';
    if (m > 0) return pad2(m) + '분 ' + pad2(s) + '초';
    return s + '초';
  }
  function stayMedal(i) { return ['🥇', '🥈', '🥉', '④', '⑤'][i] || String(i + 1); }

  function renderStay() {
    if (!stayData) return;
    var rank = Number(stayData.my_rank) || 1;
    var total = Number(stayData.total_players) || 0;
    if (stayRankEl) stayRankEl.textContent = '오늘 ' + rank + '등';
    if (stayEl) { stayEl.hidden = false; stayEl.classList.toggle('hot', rank <= 3); }
    if (stayMeRank) stayMeRank.textContent = '🏆 오늘 ' + rank + '위';
    if (stayMeSub) stayMeSub.textContent = '총 ' + total + '명 · ' + stayFmt(stayData.my_sec);
    if (stayTotalEl) stayTotalEl.textContent = total + '명';
    if (!stayListEl) return;
    var top = stayData.top5 || [];
    stayListEl.textContent = '';
    if (!top.length) {
      var emp = document.createElement('div');
      emp.className = 'stay-empty';
      emp.textContent = '아직 오늘 기록이 없어요 · 잠깐만 머물러 보세요';
      stayListEl.appendChild(emp);
      return;
    }
    top.forEach(function (t, i) {
      var row = document.createElement('div');
      row.className = 'stay-row p' + (i + 1) + (t.me ? ' me' : '');
      var r = document.createElement('span');
      r.className = 'r'; r.textContent = stayMedal(i);
      var n = document.createElement('span');
      n.className = 'n'; n.textContent = (t.nickname || '익명') + (t.me ? ' (나)' : '');
      var s = document.createElement('span');
      s.className = 's'; s.textContent = stayFmt(t.sec);
      row.appendChild(r); row.appendChild(n); row.appendChild(s);
      stayListEl.appendChild(row);
    });
  }

  function staySync() {
    if (!client) return;
    if (TEST_MODE || isOperatorNow()) return;      // 운영자 기기는 오늘의 휴식 순위에 넣지 않는다
    if (stayBusy) { stayQueued = true; return; }
    stayBusy = true;
    try {
      client.rpc('stay_upsert_and_rank', {
        p_visitor_id: visitorId,
        p_nickname: nick,
        p_sec: staySeconds()
      }).then(function (res) {
        stayBusy = false;
        var d = res && res.data;
        if (d && typeof d === 'object' && d.my_rank != null) { stayData = d; renderStay(); }
        if (stayQueued) { stayQueued = false; staySync(); }
      }).catch(function () {
        stayBusy = false;
        if (stayQueued) { stayQueued = false; staySync(); }
      });
    } catch (e) { stayBusy = false; }
  }

  function setStayOpen(open) {
    if (!stayModal) return;
    if (open) {
      stayModal.hidden = false;
      requestAnimationFrame(function () { stayModal.classList.add('open'); });
      renderStay();
      staySync();
    } else {
      stayModal.classList.remove('open');
      setTimeout(function () {
        if (!stayModal.classList.contains('open')) stayModal.hidden = true;
      }, 240);
    }
  }

  if (stayEl) stayEl.addEventListener('click', function () { setStayOpen(true); });
  if (stayModal) {
    stayModal.addEventListener('click', function (e) { if (e.target === stayModal) setStayOpen(false); });
  }
  if ($('stayClose')) $('stayClose').addEventListener('click', function () { setStayOpen(false); });
  if ($('stayOk')) $('stayOk').addEventListener('click', function () { setStayOpen(false); });
  document.addEventListener('keydown', function (e) {
    if ((e.key === 'Escape' || e.key === 'Esc') && stayModal && !stayModal.hidden) setStayOpen(false);
  });

  /* ── 연결 ── */
  function setCount(n) {
    online = n;
    if (onlineEl) onlineEl.textContent = n > 0 ? n + '명' : '···';
    if (cpOnline) cpOnline.textContent = '🟢 ' + n + '명';
  }
  function status(cls, label) {
    if (!liveEl) return;
    liveEl.classList.remove('off', 'wait');
    if (cls) liveEl.classList.add(cls);
    if (label && onlineEl) onlineEl.textContent = label;
  }

  function initBackend() {
    if (!HAS_BACKEND) {
      status('wait', '···');
      return;
    }
    try {
      client = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseAnonKey, {
        auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
        realtime: { params: { eventsPerSecond: 8 } }
      });
    } catch (e) {
      status('off', '오프');
      return;
    }
    logVisit();
    startHeartbeat();
    joinPresence();
    if (chatOn && nickConfirmed) openRoomChannel();
  }

  /* ── 글로벌 로비 Presence : 사이트 전체 동접 + 방별 인원 ── */
  function joinPresence() {
    if (!client || presenceCh) return;
    presenceCh = client.channel('pause-lobby-presence', { config: { presence: { key: myId } } });
    presenceCh.on('presence', { event: 'sync' }, function () { onLobbyPresence(); });
    presenceCh.on('presence', { event: 'join' }, function (res) {
      if (!res || !res.newPresences || isSecret()) return;
      noteJoin(res.newPresences, true, 'lobby');
    });
    presenceCh.subscribe(function (st) {
      if (st === 'SUBSCRIBED') {
        status('', '');
        trackPresence();
      } else if (st === 'CHANNEL_ERROR' || st === 'TIMED_OUT') {
        status('off', '연결 끊김 · 다시 연결 중');
      }
    });
  }

  function trackPresence() {
    if (!presenceCh) return;
    try { presenceCh.track({ id: myId, nick: nick, room: roomMask(), at: Date.now() }); } catch (e) {}
  }

  /* 입장 알림은 사람마다 한 번만 (presence join이 여러 번 와도 중복 없음) */
  var joinSeen = {};
  var joinLog = [];
  function noteJoin(list, sameRoomOnly, src) {
    if (!list) return;
    list.forEach(function (p) {
      if (!p || !p.nick) return;
      if (p.id && p.id === myId) return;
      if (!p.id && p.nick === nick) return;   // 내 presence가 id 없이 오는 경우
      if (sameRoomOnly && p.room !== curRoom.id) return;
      var k = roomKey() + '|' + (p.nick || p.id);
      var now = Date.now();
      if (joinSeen[k] && now - joinSeen[k] < 10000) return;
      joinSeen[k] = now;
      if (joinLog.length > 30) joinLog.shift();
      joinLog.push({ src: src || '', nick: p.nick, at: now });
      addSystem(p.nick + ' 님이 들어왔어요');
    });
  }

  function onLobbyPresence() {
    if (!presenceCh) return;
    var st = presenceCh.presenceState(), total = 0, counts = {}, key, arr, i, rm;
    ROOMS.forEach(function (r) { counts[r.id] = 0; });
    for (key in st) {
      if (!has(st, key)) continue;
      arr = st[key];
      for (i = 0; i < arr.length; i++) {
        total++;
        rm = arr[i] && arr[i].room;
        if (rm && has(counts, rm)) counts[rm]++;
      }
    }
    roomCounts = counts;
    setCount(total);
    paintCounts();
  }

  function paintCounts() {
    if (!cpRooms) return;
    Array.prototype.forEach.call(cpRooms.querySelectorAll('.cp-room'), function (b) {
      var c = b.querySelector('.c');
      if (!c) return;
      var n = roomCounts[b.getAttribute('data-room')] || 0;
      c.textContent = n + '명';
      c.classList.toggle('zero', n === 0);
    });
  }

  /* ── 방 Broadcast 채널 ── */
  function openRoomChannel() {
    if (!client || roomCh) return;
    var key = roomKey(), name = channelName();
    var ch = client.channel(name, { config: { broadcast: { self: false }, presence: { key: myId } } });
    roomCh = ch;
    ch.on('broadcast', { event: 'msg' }, function (res) {
      if (res && res.payload) renderMsg(res.payload, key);
    });
    ch.on('presence', { event: 'join' }, function (res) {
      if (ch !== roomCh || !isSecret() || !res || !res.newPresences) return;
      noteJoin(res.newPresences, false, 'room');
    });
    ch.on('presence', { event: 'sync' }, function () {
      if (ch === roomCh) onRoomPresence(false);
    });
    ch.on('presence', { event: 'leave' }, function () {
      if (ch === roomCh) onRoomPresence(true);
    });
    ch.subscribe(function (st) {
      if (ch !== roomCh) return;
      if (st === 'SUBSCRIBED') {
        try { ch.track({ id: myId, nick: nick, at: Date.now() }); } catch (e) {}
      }
    });
  }

  function closeRoomChannel() {
    var ch = roomCh;
    roomCh = null;
    if (ch && client) { try { client.removeChannel(ch); } catch (e) {} }
  }

  function onRoomPresence(fromLeave) {
    if (!roomCh || !isSecret()) return;
    var st = roomCh.presenceState(), n = 0, k;
    for (k in st) if (has(st, k)) n += st[k].length;
    memberCount = n;
    if (cpMembers) cpMembers.textContent = '👥 ' + (n || 1) + '명';
    if (n === 0) {
      // 내 접속까지 끊겨 아무도 없는 방이 됐다 = 방이 닫힘
      if (secretJoinedAt && Date.now() - secretJoinedAt > 7000) {
        toast('🔒 연결이 끊겨 비밀방이 닫혔어요');
        switchRoom({ kind: 'fixed', id: lastFixed });
      }
      return;
    }
    if (fromLeave && n === 1) addSystem('모두 나갔어요 · 이 방은 이제 나 혼자예요. 나가면 방이 닫힙니다');
  }

  /* ── 채팅 렌더 ── */
  function scrollBottom() { if (logEl) logEl.scrollTop = logEl.scrollHeight; }

  function updateEmpty() {
    if (!emptyEl || !logEl) return;
    var n = logEl.querySelectorAll('.cp-msg').length;
    emptyEl.style.display = n ? 'none' : '';
  }

  function addSystem(text) {
    if (!logEl) return;
    var d = document.createElement('div');
    d.className = 'cp-msg sys';
    d.textContent = text;
    logEl.appendChild(d);
    trimLog();
    updateEmpty();
    scrollBottom();
  }

  function appendMsg(p) {
    if (!logEl) return;
    var mine = p.id === myId;
    var d = document.createElement('div');
    d.className = 'cp-msg' + (mine ? ' me' : '');

    var who = document.createElement('span');
    who.className = 'who';
    who.textContent = (p.nick || '익명');

    var txt = document.createElement('span');
    txt.className = 'txt';
    txt.textContent = String(p.text).slice(0, 300);

    var tm = document.createElement('span');
    tm.className = 'tm';
    tm.textContent = p.ts ? clock(p.ts) : '';

    d.appendChild(who);
    d.appendChild(txt);
    d.appendChild(tm);
    logEl.appendChild(d);
    trimLog();
  }

  function renderMsg(p, key) {
    if (!p || !p.text) return;
    key = key || roomKey();
    var k = key + '|' + String(p.id || '') + '|' + String(p.ts || '') + '|' + String(p.text).slice(0, 24);
    if (seen[k]) return;
    if (seenCount > 800) { seen = {}; seenCount = 0; }
    seen[k] = 1;
    seenCount++;

    var buf = buffers[key] || (buffers[key] = []);
    buf.push({ id: p.id, nick: p.nick, text: String(p.text).slice(0, 300), ts: p.ts });
    if (buf.length > 80) buf.shift();

    if (key !== roomKey()) return;   // 다른 방 채널에서 온 메시지는 그 방 버퍼에만
    if (emptyEl) emptyEl.style.display = 'none';
    appendMsg(p);
    try { if (window.__PAUSE_FLOAT_CHAT) window.__PAUSE_FLOAT_CHAT(p); } catch (e) {}
    scrollBottom();
    if (p.id !== myId) { showBubble(p); pingChat(); }
  }

  function paintLog() {
    if (!logEl) return;
    Array.prototype.forEach.call(logEl.querySelectorAll('.cp-msg'), function (el) {
      el.parentNode.removeChild(el);
    });
    var buf = buffers[roomKey()] || [];
    buf.forEach(function (p) { appendMsg(p); });
    updateEmpty();
    scrollBottom();
  }

  function trimLog() {
    if (!logEl) return;
    while (logEl.querySelectorAll('.cp-msg').length > 80) {
      var first = logEl.querySelector('.cp-msg');
      if (!first) break;
      first.parentNode.removeChild(first);
    }
  }

  /* ── 채팅 필터 ── */
  var BAD = ['씨발', '시발', 'ㅅㅂ', 'ㅆㅂ', '개새끼', '새끼', '병신', '븅신', '지랄', '좆', '섹스', '야동', 'fuck', 'shit', 'bitch', 'asshole', 'sex'];
  var LINK = /(https?:\/\/|www\.|\.(com|net|kr|io|me|ly|co|gg|tv|shop|xyz)\b|카톡|카카오톡|텔레그램|오픈채팅|디스코드|discord)/i;
  function badWord(s) {
    var low = s.toLowerCase();
    for (var i = 0; i < BAD.length; i++) if (low.indexOf(BAD[i]) >= 0) return true;
    return false;
  }

  /* ── 방 UI ── */
  function renderRooms() {
    if (!cpRooms) return;
    var h = '';
    ROOMS.forEach(function (r) {
      h += '<button class="cp-room' + (r.id === 'global' ? ' on' : '') + '" type="button" role="tab" ' +
        'data-room="' + r.id + '" aria-selected="' + (r.id === 'global' ? 'true' : 'false') + '">' +
        '<span class="e">' + r.e + '</span><span class="n">' + r.n + '</span>' +
        '<span class="c zero">0명</span></button>';
    });
    cpRooms.innerHTML = h;
    paintCounts();
  }

  function applyRoomUI() {
    var secret = isSecret();
    if (cpRooms) {
      Array.prototype.forEach.call(cpRooms.querySelectorAll('.cp-room'), function (b) {
        var on = !secret && b.getAttribute('data-room') === curRoom.id;
        b.classList.toggle('on', on);
        b.setAttribute('aria-selected', on ? 'true' : 'false');
      });
    }
    if (cpSecRow) cpSecRow.hidden = secret;
    if (cpJoinForm) cpJoinForm.hidden = true;
    if (cpSecretBar) cpSecretBar.hidden = !secret;
    if (cpNote) cpNote.hidden = !secret;
    if (secret) {
      if (cpCode) cpCode.textContent = curRoom.code;
      if (cpMembers) cpMembers.textContent = '👥 ' + (memberCount || 1) + '명';
    }
    if (emptyEl) {
      emptyEl.innerHTML = secret
        ? '🔒 비밀방이에요. 초대 코드나 링크를 받은 사람만 들어올 수 있어요.<br>첫 말을 건네 보세요.'
        : '같은 화면을 보러 온 사람들과 가볍게 한마디.<br>위 방 칩으로 팀방을 골라 들어갈 수 있어요.';
    }
    chatBtn.title = secret
      ? '실시간 채팅 · 🔒 비밀방 ' + curRoom.code + ' (켜기/끄기)'
      : '실시간 채팅 · 팀별 방 켜기/끄기';
  }

  /* ── 방 이동 ── */
  function enterText(prev) {
    if (isSecret()) return '🔒 비밀방 ' + curRoom.code + '에 들어왔어요 · 코드를 아는 사람만 들어올 수 있어요';
    var r = ROOM_BY_ID[curRoom.id] || ROOM_BY_ID.global;
    if (prev && prev.kind === 'secret') return '🔒 비밀방에서 나왔어요 · ' + r.e + ' ' + r.n + ' 방이에요';
    if (curRoom.id === 'global') return '쉼터 채팅에 오신 걸 환영해요. 위 방 칩으로 팀방을 골라 들어갈 수 있어요.';
    return r.e + ' ' + r.n + ' 방에 들어왔어요';
  }

  function switchRoom(next, opts) {
    opts = opts || {};
    if (!next) return;
    var prev = curRoom;
    if (prev.kind === next.kind && (next.kind === 'secret' ? prev.code === next.code : prev.id === next.id)) {
      if (opts.openPanel) setPanel(true);
      return;
    }

    closeRoomChannel();
    memberCount = 0;
    joinSeen = {};

    if (prev.kind === 'secret') {
      // 비밀방을 떠나면 그 방 대화는 메모리에서도 지운다
      delete buffers[roomKey(prev)];
      secretJoinedAt = 0;
    }

    curRoom = next.kind === 'secret' ? { kind: 'secret', code: next.code } : { kind: 'fixed', id: next.id };
    if (!isSecret()) { lastFixed = curRoom.id; save('room', curRoom.id); }
    if (isSecret()) secretJoinedAt = Date.now();

    setRoomParam(isSecret() ? curRoom.code : null);
    applyRoomUI();
    showTip();
    trackPresence();
    paintLog();
    addSystem(enterText(prev));
    if (chatOn && nickConfirmed) openRoomChannel();
    if (opts.openPanel) setPanel(true);
  }

  /* ── 비밀방 ── */
  function createSecret() {
    var code = genCode();
    switchRoom({ kind: 'secret', code: code });
    toast('🔒 비밀방 ' + code + ' 를 만들었어요');
    addSystem('위 🔗 초대 링크 복사 를 누르면 이 방으로 바로 들어오는 링크가 복사돼요');
  }

  function joinSecret(raw) {
    var code = normCode(raw);
    if (!validCode(code)) { toast('코드는 영문·숫자 4~8자예요 (예: X7K9M2)'); return; }
    switchRoom({ kind: 'secret', code: code });
    toast('🔒 비밀방 ' + code + ' 에 들어왔어요');
  }

  function leaveSecret(quiet) {
    if (!isSecret()) return;
    var code = curRoom.code;
    var last = memberCount === 1;
    switchRoom({ kind: 'fixed', id: lastFixed });
    if (!quiet) toast('🔒 비밀방 ' + code + '에서 나왔어요' + (last ? ' · 마지막이라 방이 닫혔어요' : ''));
  }

  /* ── 닉네임 게이트 ── */
  var TIER_ICON = [
    { re: /^\[전설\]/, icon: '🟡', cls: 'r-legend' },
    { re: /^\[에픽\]/, icon: '🟣', cls: 'r-epic' },
    { re: /^\[레어\]/, icon: '🔵', cls: 'r-rare' }
  ];
  function nickTier(nick) {
    var n = String(nick || '');
    for (var i = 0; i < TIER_ICON.length; i++) {
      if (TIER_ICON[i].re.test(n)) return { icon: TIER_ICON[i].icon, cls: TIER_ICON[i].cls, name: n.replace(TIER_ICON[i].re, '').trim() };
    }
    return { icon: '🙂', cls: '', name: n };
  }
  function paintNickBadge(el, nick, compact) {
    if (!el) return;
    var t = nickTier(nick);
    el.textContent = t.icon + ' ' + (compact ? t.name : nick);
    el.classList.remove('r-rare', 'r-epic', 'r-legend');
    if (t.cls) el.classList.add(t.cls);
    el.title = '내 닉네임 바꾸기 (' + nick + ')';
  }
  function renderMe() {
    paintNickBadge(cpMe, nick, false);          // 상단 배지는 [전설] 까지 전부
    paintNickBadge(cpName, nick, true);         // 입력창 옆은 등급 아이콘 + 이름만
  }

  function showGate(edit) {
    if (!cpGate) return;
    gateEditing = edit === true;
    if (cpGateNick) cpGateNick.value = nick;
    if (cpGateTitle) cpGateTitle.textContent = gateEditing ? '✏️ 닉네임 바꾸기' : '👋 어떻게 불러드릴까요?';
    if (cpGateSub) cpGateSub.textContent = gateEditing
      ? '바꾸면 이 방 사람들에게 바로 새 이름으로 보여요'
      : '이 브라우저에만 저장됩니다 · 나중에 언제든 바꿀 수 있어요';
    if (cpGateGo) cpGateGo.textContent = gateEditing ? '저장' : '입장하기';
    if (cpGateClose) cpGateClose.hidden = !gateEditing;
    cpGate.hidden = false;
    if (formEl) formEl.hidden = true;
    setTimeout(function () { try { cpGateNick.focus(); cpGateNick.select(); } catch (e) {} }, 60);
  }

  function hideGate() {
    if (cpGate) cpGate.hidden = true;
    if (formEl) formEl.hidden = false;
  }

  function confirmNick(raw) {
    var v = trimNick(raw) || randomNick();
    var first = !nickConfirmed;
    nick = v;
    NickStore.set(v, true);          // localStorage + 쿠키(365일) + 앱 저장소에 즉시
    nickConfirmed = true;
    if (nickInput) nickInput.value = v;
    staySync();
    renderMe();
    hideGate();
    trackPresence();
    if (roomCh) { try { roomCh.track({ id: myId, nick: nick, at: Date.now() }); } catch (e) {} }
    beat();
    if (first) {
      if (chatOn) {
        openRoomChannel();
        addSystem(enterText(null));
        addSystem('닉네임은 위 ' + '🙂 ' + nick + ' 배지를 눌러 언제든 바꿀 수 있어요');
      }
      toast('환영해요, ' + nick + ' 님 👋');
    } else {
      /* 닉네임 변경은 상단 토스트로만 — 채팅 로그를 시스템 줄로 어지럽히지 않는다 */
      toast('닉네임을 "' + nick + '"로 바꿨어요');
    }
  }

  if (cpMe) cpMe.addEventListener('click', function () { showGate(true); });
  if (cpName) cpName.addEventListener('click', function () { showGate(true); });
  if (cpGateDice) cpGateDice.addEventListener('click', function () {
    var v = randomNick();
    if (cpGateNick) cpGateNick.value = v;
    try { cpGateNick.focus(); } catch (e) {}
  });
  if (cpGateGo) cpGateGo.addEventListener('click', function () { confirmNick(cpGateNick ? cpGateNick.value : ''); });
  if (cpGateClose) cpGateClose.addEventListener('click', function () { hideGate(); });
  if (cpGateNick) cpGateNick.addEventListener('keydown', function (e) {
    if (e && e.key === 'Enter') { e.preventDefault(); confirmNick(cpGateNick.value); }
  });

  /* ── 플로팅 말풍선 : 화면을 가리지 않는 채팅 알림 ── */
  var bubbleBox = null, bubbleSlots = [null, null, null, null, null, null], bubbleOrder = 0;

  function ensureBubbleBox() {
    if (bubbleBox && bubbleBox.parentNode) return bubbleBox;
    bubbleBox = document.createElement('div');
    bubbleBox.className = 'chat-bubbles';
    bubbleBox.setAttribute('aria-hidden', 'true');
    (document.getElementById('app') || document.body).appendChild(bubbleBox);
    return bubbleBox;
  }

  function clearBubbles() {
    if (bubbleBox) bubbleBox.innerHTML = '';
    bubbleSlots = [null, null, null, null, null, null];
  }

  function shortBubble(t) {
    t = String(t || '').replace(/\s+/g, ' ').trim();
    return t.length > 70 ? t.slice(0, 70) + '…' : t;
  }

  function showBubble(p) {
    if (!chatOn || !p || !p.text || !p.id || p.id === myId) return;
    if (!panel || panel.classList.contains('open')) return;
    var host = ensureBubbleBox();
    var now = Date.now(), idx = -1, i, s;
    for (i = 0; i < 6; i++) {
      s = (bubbleOrder + i) % 6;
      if (!bubbleSlots[s] || bubbleSlots[s].until < now) { idx = s; break; }
    }
    if (idx < 0) idx = bubbleOrder;
    bubbleOrder = (idx + 1) % 6;
    var prev = bubbleSlots[idx];
    if (prev && prev.el && prev.el.parentNode) prev.el.parentNode.removeChild(prev.el);

    var el = document.createElement('div');
    el.className = 'cbub s' + idx;
    var who = document.createElement('b');
    who.textContent = String(p.nick || '익명').slice(0, 12);
    var tx = document.createElement('span');
    tx.textContent = shortBubble(p.text);
    el.appendChild(who);
    el.appendChild(tx);
    host.appendChild(el);
    requestAnimationFrame(function () { el.classList.add('in'); });
    var life = 4800;
    bubbleSlots[idx] = { el: el, until: now + life + 600 };
    setTimeout(function () { el.classList.add('out'); }, life);
    setTimeout(function () {
      if (el.parentNode) el.parentNode.removeChild(el);
      if (bubbleSlots[idx] && bubbleSlots[idx].el === el) bubbleSlots[idx] = null;
    }, life + 560);
  }

  function pingChat() {
    if (!chatOn || !chatBtn) return;
    if (panel && panel.classList.contains('open')) return;
    chatBtn.classList.add('hasping');
  }

  function applyChatUI() {
    if (!chatBtn) return;
    var open = !!(panel && panel.classList.contains('open'));
    chatBtn.classList.toggle('muted', !chatOn);
    chatBtn.classList.toggle('on', open && chatOn);
    chatBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    chatBtn.innerHTML = chatOn ? '💬 <span class="lbl">채팅</span>' : '💬 <span class="lbl">채팅 꺼짐</span>';
    chatBtn.title = chatOn ? '실시간 채팅 · 이전 대화 보기' : '채팅이 꺼져 있어요 · 눌러서 켜기';
    if (!chatOn) chatBtn.classList.remove('hasping');
  }

  /* ── 패널 열고 닫기 (닫아도 연결·말풍선은 그대로) ── */
  function setPanel(open) {
    if (!panel) return;
    panel.classList.toggle('open', open);
    if (open) {
      chatBtn.classList.remove('hasping');
      if (chatOn) {
        if (nickConfirmed) openRoomChannel();
        else showGate(false);
      }
      requestAnimationFrame(scrollBottom);
    } else if (nickConfirmed && cpGate && !cpGate.hidden) {
      hideGate();
    }
    applyChatUI();
  }

  /* ── 채팅 완전 켜기 / 끄기 ── */
  function setChatEnabled(on) {
    on = !!on;
    if (chatOn === on) { applyChatUI(); return; }
    if (on) {
      chatOn = true;
      save('chat', '1');
      applyChatUI();
      if (nickConfirmed) openRoomChannel();
      toast('💬 채팅을 켰어요');
      return;
    }
    var wasSecret = isSecret() && nickConfirmed, code = curRoom.code, last = memberCount === 1;
    chatOn = false;
    save('chat', '0');
    clearBubbles();
    closeRoomChannel();
    setPanel(false);
    applyChatUI();
    if (wasSecret) {
      leaveSecret(true);
      toast('🔒 비밀방 ' + code + '에서 나왔어요' + (last ? ' · 마지막이라 방이 닫혔어요' : ''));
    } else {
      toast('🔕 채팅을 껐어요 · 위 💬 버튼으로 다시 켤 수 있어요');
    }
  }

  chatBtn.addEventListener('click', function () {
    if (!chatOn) { setChatEnabled(true); setPanel(true); return; }
    setPanel(!panel.classList.contains('open'));
  });
  if (chatX) chatX.addEventListener('click', function () { setPanel(false); });
  if (chatOffBtn) chatOffBtn.addEventListener('click', function () { setChatEnabled(false); });

  /* ── 방 선택 ── */
  function showTip() { if (cpTip) cpTip.hidden = false; }
  function hideTip() { if (cpTip) cpTip.hidden = true; }
  if (cpTipX) cpTipX.addEventListener('click', hideTip);

  if (cpRooms) cpRooms.addEventListener('click', function (e) {
    var b = e.target && e.target.closest ? e.target.closest('.cp-room') : null;
    if (!b) return;
    switchRoom({ kind: 'fixed', id: b.getAttribute('data-room') });
  });

  if (cpCreate) cpCreate.addEventListener('click', function () { createSecret(); });

  if (cpJoinBtn) cpJoinBtn.addEventListener('click', function () {
    if (!cpJoinForm) return;
    var show = cpJoinForm.hidden;
    cpJoinForm.hidden = !show;
    if (show && cpJoinInput) { cpJoinInput.value = ''; try { cpJoinInput.focus(); } catch (e) {} }
  });
  if (cpJoinCancel) cpJoinCancel.addEventListener('click', function () { if (cpJoinForm) cpJoinForm.hidden = true; });
  if (cpJoinForm) cpJoinForm.addEventListener('submit', function (e) {
    e.preventDefault();
    joinSecret(cpJoinInput ? cpJoinInput.value : '');
    cpJoinForm.hidden = true;
  });

  if (cpCopy) cpCopy.addEventListener('click', function () {
    if (!isSecret()) return;
    var link = inviteLink(curRoom.code);
    copyText(link).then(function (ok) {
      if (ok) toast('🔗 초대 링크를 복사했어요 · 붙여넣기만 하면 돼요');
      else { toast('복사가 막혔어요 · 아래 링크를 눌러 복사해 주세요'); addSystem('초대 링크: ' + link); }
    });
  });

  if (cpLeave) cpLeave.addEventListener('click', function () { leaveSecret(false); });

  /* ── 닉네임 ── */
  if (nickInput) {
    nickInput.value = nick;
    nickInput.addEventListener('change', function () {
      var v = trimNick(nickInput.value) || NickStore.get() || randomNick();
      nick = v; nickInput.value = v;
      NickStore.set(v, true);
      nickConfirmed = true;
      renderMe();
      trackPresence();
      if (roomCh) { try { roomCh.track({ id: myId, nick: nick, at: Date.now() }); } catch (e) {} }
      toast('닉네임을 "' + v + '"로 바꿨어요');
    });
    nickInput.addEventListener('blur', function () { if (!trimNick(nickInput.value)) nickInput.value = nick; });
  }

  /* ── 대화 기록 저장 (운영자만 읽음 · anon은 INSERT만) ── */
  function storeMessage(p) {
    if (!client) return;
    try {
      client.from('chat_messages').insert([{
        room_id: roomIdForDb().slice(0, 40),
        room_label: roomLabel().slice(0, 60),
        is_secret: isSecret(),
        nickname: String(p.nick || '익명').slice(0, 20),
        content: String(p.text || '').slice(0, 240)
      }]).then(function () {}).catch(function () {});
    } catch (e) {}
  }

  /* ── 메시지 보내기 (입력창 · 원터치 리액션 공용) ──
     opts.noCooldown : 2초 쿨타임 건너뛰기 (원터치 리액션)
     opts.allowRepeat: 같은 말 반복 허용 (스으읍 연타)
     opts.quiet      : 실패 안내 토스트 생략 */
  function sendChat(raw, opts) {
    opts = opts || {};
    var text = String(raw == null ? '' : raw).replace(/\s+/g, ' ').trim();
    if (!text) return false;
    if (text.length > 120) { if (!opts.quiet) toast('120자까지만 보낼 수 있어요'); return false; }
    if (!opts.noCooldown && Date.now() - lastSent < 2000) {
      if (!opts.quiet) toast('2초 쿨타임! 천천히 보내요 😊');
      return false;
    }
    if (badWord(text)) { if (!opts.quiet) toast('욕설은 삼가 주세요 🙏'); return false; }
    if (LINK.test(text)) { if (!opts.quiet) toast('링크는 올릴 수 없어요 🙅'); return false; }
    if (!opts.allowRepeat && text === lastText) { if (!opts.quiet) toast('같은 말은 한 번만! 😄'); return false; }

    lastSent = Date.now();
    lastText = text;
    var payload = { id: myId, nick: nick, text: text, ts: Date.now() };

    if (roomCh) {
      roomCh.send({ type: 'broadcast', event: 'msg', payload: payload }).then(function (res) {
        if (res && res !== 'ok' && res.error && !opts.quiet) toast('전송이 잠시 막혔어요. 다시 시도해 주세요.');
      });
    } else if (!HAS_BACKEND && !opts.quiet) {
      toast('지금은 실시간 연결 전이라 내 화면에만 보여요');
    }
    // 내 메시지는 항상 내 화면에 먼저 표시 (서버 에코가 없거나 늦어도 보이게)
    renderMsg(payload, roomKey());
    storeMessage(payload);
    return true;
  }

  /* 다른 모듈(원터치 리액션 · 연기 말풍선)에서 한 줄 보내기 */
  window.__pauseChatSend = sendChat;

  if (formEl) formEl.addEventListener('submit', function (e) {
    e.preventDefault();
    var text = String(textInput.value || '').replace(/\s+/g, ' ').trim();
    if (!text) return;
    if (!sendChat(text)) return;
    textInput.value = '';
    textInput.focus();
  });

  /* ── 건의함 ── */
  function openFeedback() {
    if (!fbSheet) return;
    fbSheet.classList.add('open');
    if (fbContent) {
      var draft = read('fb.draft', '');
      if (!fbContent.value && draft) fbContent.value = draft;
      updateCount();
    }
  }
  function closeFeedback() { if (fbSheet) fbSheet.classList.remove('open'); }
  function updateCount() {
    if (fbCount && fbContent) fbCount.textContent = fbContent.value.length + '/500';
  }

  if (fbOpenBtn) fbOpenBtn.addEventListener('click', openFeedback);
  if (fbCloseBtn) fbCloseBtn.addEventListener('click', closeFeedback);
  if (fbSheet) fbSheet.addEventListener('click', function (e) { if (e.target === fbSheet) closeFeedback(); });

  if (fbCatWrap) {
    fbCatWrap.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('.fb-chip') : null;
      if (!b) return;
      feedbackCategory = b.dataset.cat || '요청';
      Array.prototype.forEach.call(fbCatWrap.querySelectorAll('.fb-chip'), function (x) {
        x.classList.toggle('on', x === b);
      });
    });
  }

  if (fbContent) {
    fbContent.addEventListener('input', function () {
      updateCount();
      save('fb.draft', fbContent.value.slice(0, 500));
    });
  }

  if (fbForm) fbForm.addEventListener('submit', function (e) {
    e.preventDefault();
    var content = String(fbContent.value || '').replace(/\s+/g, ' ').trim();
    if (content.length < 2) { toast('내용을 조금만 더 적어 주세요'); return; }

    var last = Number(read('fb.last', '0')) || 0;
    if (Date.now() - last < 60000) { toast('방금 접수했어요. 1분 뒤에 또 보낼 수 있어요!'); return; }

    var nickValue = trimNick(fbNick.value) || nick;
    var row = {
      nickname: nickValue,
      category: feedbackCategory,
      content: content.slice(0, 500),
      status: 'new'
    };

    if (!client) {
      toast('접수 연결이 아직 준비 중이에요. 잠시 후 다시 시도해 주세요.');
      return;
    }

    fbSend.disabled = true;
    client.from('feedback_items').insert([row]).then(function (res) {
      fbSend.disabled = false;
      if (res && res.error) {
        toast('접수에 실패했어요. 잠시 후 다시 시도해 주세요.');
        return;
      }
      save('fb.last', String(Date.now()));
      save('fb.draft', '');
      fbContent.value = '';
      updateCount();
      closeFeedback();
      toast('건의 접수 완료! 소중한 의견 고마워요 🙏');
    }).catch(function () {
      fbSend.disabled = false;
      toast('접수에 실패했어요. 잠시 후 다시 시도해 주세요.');
    });
  });

  /* ── 메로나 후원 버튼 클릭 집계 (실제 송금 여부와 무관) ── */
  function recordMelona() {
    try {
      if (!client) return;
      if (TEST_MODE || isOperatorNow()) return;
      client.from('melona_clicks').insert([{
        visitor_id: visitorId,
        device_type: deviceType(),
        nickname: nick || null
      }]).then(function () {}).catch(function () {});
    } catch (e) {}
  }
  window.__PAUSE_MELONA_RECORD = recordMelona;
  var melonEl = $('melonBtn');
  if (melonEl) {
    // 확인 팝업(pause-upgrade.js)이 없을 때만 바로 기록
    melonEl.addEventListener('click', function () {
      if (window.__PAUSE_HAS_MELON_MODAL) return;
      recordMelona();
    });
  }

  /* ── 시작 ── */
  var startCode = urlRoomCode();
  var savedRoom = read('room', 'global');
  if (!ROOM_BY_ID[savedRoom]) savedRoom = 'global';
  if (startCode) {
    curRoom = { kind: 'secret', code: startCode };
    lastFixed = savedRoom;
    secretJoinedAt = Date.now();
    chatOn = true;
    save('chat', '1');
    setRoomParam(startCode);
  } else {
    curRoom = { kind: 'fixed', id: savedRoom };
    lastFixed = savedRoom;
  }

  renderRooms();
  applyRoomUI();
  applyChatUI();
  updateEmpty();
  renderMe();
  showTip();

  /* 운영자 기기 등록/해제를 방금 누른 경우에만 알려 준다 */
  if (qAdmin === '1') toast('🛠️ 이 기기를 운영자 기기로 등록했어요 · 방문 통계에 잡히지 않아요');
  else if (qAdmin === '0') toast('👀 운영자 기기 등록을 해제했어요 · 다시 방문 통계에 집계돼요');

  initBackend();
  setCount(0);
  if (nickConfirmed) addSystem(enterText(null));
  if (startCode) {
    requestAnimationFrame(function () { setPanel(true); });
  }

  // 테스트/디버그용 (읽기 전용)
  window.__pauseSocial = {
    ready: function () { return HAS_BACKEND; },
    online: function () { return online; },
    nick: function () { return nick; },
    panelOpen: function () { return panel.classList.contains('open'); },
    chatOn: function () { return chatOn; },
    debugBubble: function (nick, text) {
      showBubble({ id: 'dbg-' + Math.random(), nick: nick || '테스트', text: text || '안녕!', ts: Date.now() });
      return bubbleBox ? bubbleBox.children.length : 0;
    },
    bubbles: function () { return bubbleBox ? bubbleBox.children.length : 0; },
    chatConnected: function () { return !!roomCh; },
    room: function () { return roomKey(); },
    rooms: function () {
      return ROOMS.map(function (r) { return { id: r.id, label: r.e + ' ' + r.n, count: roomCounts[r.id] || 0 }; });
    },
    counts: function () { return roomCounts; },
    members: function () { return memberCount; },
    nickConfirmed: function () { return nickConfirmed; },
    gateOpen: function () { return !!(cpGate && !cpGate.hidden); },
    showGate: showGate,
    confirmNick: confirmNick,
    me: function () { return cpMe ? cpMe.textContent : ''; },
    joins: function () { return joinLog.slice(-10); },
    secretCode: function () { return isSecret() ? curRoom.code : ''; },
    setPanel: setPanel,
    switchRoom: function (id) { switchRoom({ kind: 'fixed', id: id }); },
    createSecret: createSecret,
    joinSecret: joinSecret,
    copyInvite: function () { if (cpCopy) cpCopy.click(); },
    roomMessages: function (k) {
      return (buffers[k || roomKey()] || []).map(function (p) { return (p.nick || '익명') + ': ' + p.text; });
    },
    stay: function () { return stayData; },
    staySync: staySync,
    stayOpen: setStayOpen,
    staySeconds: staySeconds,
    openFeedback: openFeedback,
    closeFeedback: closeFeedback,
    category: function () { return feedbackCategory; },
    messageCount: function () { return logEl ? logEl.querySelectorAll('.cp-msg').length : 0; },
    lastText: function () {
      var msgs = logEl ? logEl.querySelectorAll('.cp-msg:not(.sys)') : [];
      if (!msgs.length) return '';
      return msgs[msgs.length - 1].textContent;
    }
  };
})();
