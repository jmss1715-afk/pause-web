/* ─────────────────────────────────────────────────────────────
   한모금 쉼표 · PAUSE — 실시간 쉼터
   · 동접자(Presence)  · 전체 채팅(Broadcast, ON/OFF)  · 건의함(DB)
   · 메로나 값 버튼(오픈채팅 익명 송금)
   본체(index.html) 스크립트와 분리되어 있어 서로 간섭하지 않습니다.
   ───────────────────────────────────────────────────────────── */
(function () {
  'use strict';

  window.addEventListener('error', function (e) {
    try { window.__pauseErr = String(e.message || '') + ' @' + (e.lineno || 0) + ':' + (e.colno || 0); } catch (x) {}
  });

  var CFG = window.PAUSE_CONFIG || {};
  var HAS_BACKEND = !!(CFG.supabaseUrl && CFG.supabaseAnonKey && window.supabase);

  function $(id) { return document.getElementById(id); }
  function read(k, d) { try { var v = localStorage.getItem('pause.' + k); return v == null ? d : v; } catch (e) { return d; } }
  function save(k, v) { try { localStorage.setItem('pause.' + k, v); } catch (e) {} }
  function trimNick(s) {
    s = String(s || '').replace(/[\u0000-\u001f<>]/g, '').replace(/\s+/g, ' ').trim();
    return s.slice(0, 12);
  }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function clock(ts) { var d = new Date(ts); return pad2(d.getHours()) + ':' + pad2(d.getMinutes()); }

  var toastTimer = null;
  function toast(msg) {
    var t = $('toast');
    if (!t) return;
    t.textContent = msg;
    t.className = 'toast show';
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.className = 'toast'; }, 2300);
  }

  /* ── 방문자 신원 (탭마다 고유) ── */
  function uuid() {
    try { if (window.crypto && crypto.randomUUID) return crypto.randomUUID(); } catch (e) {}
    return 'p-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
  }
  var myId = uuid();

  /* ── 방문자 익명 ID (브라우저에 계속 남음) + 탭 세션 ID ── */
  var visitorId = read('visitor', '');
  if (!visitorId || visitorId.length < 8) {
    visitorId = 'v-' + uuid().replace(/[^a-z0-9-]/gi, '').slice(0, 28);
    save('visitor', visitorId);
  }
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

  /* ── 닉네임 ── */
  var NICK_A = ['쉼표', '한모금', '밤바다', '벚꽃잎', '은하수', '라이터', '연기', '새벽', '갈대', '불멍', '고요', '별밤'];
  function randomNick() {
    return NICK_A[Math.floor(Math.random() * NICK_A.length)] + (10 + Math.floor(Math.random() * 90));
  }
  var nick = trimNick(read('nick', '')) || randomNick();
  save('nick', nick);

  /* ── 요소 ── */
  var liveEl = $('sbLive'), onlineEl = $('onlineCount');
  var chatBtn = $('chatToggle'), panel = $('chatPanel'), chatX = $('chatHide');
  var logEl = $('chatLog'), emptyEl = $('chatEmpty'), formEl = $('chatForm');
  var nickInput = $('chatNick'), textInput = $('chatInput'), sendBtn = $('chatSend');
  var cpOnline = $('cpOnline'), chatOffBtn = $('chatOff');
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

  /* ── 상태 ── */
  var client = null;
  var presenceCh = null, chatCh = null;
  var online = 0, chatOn = read('chat', '1') !== '0';
  var lastSent = 0, lastText = '';
  var seen = {};               // 메시지 중복 방지
  var feedbackCategory = '요청';

  /* ── 방문 기록 · 실시간 세션 하트비트 (실패해도 화면엔 영향 없음) ── */
  var hbTimer = null;

  function logVisit() {
    if (!client || !oncePerTab('visited')) return;
    try {
      client.from('page_visits').insert([{
        visitor_id: visitorId,
        referrer: referrerLabel(),
        device_type: deviceType(),
        user_agent_short: uaShort(),
        path: (location.pathname || '/').slice(0, 120)
      }]).then(function () {}).catch(function () {});
    } catch (e) {}
  }

  function beat() {
    if (!client) return;
    try {
      client.rpc('live_touch', {
        p_session_id: sessionId,
        p_nick: nick,
        p_device: deviceType(),
        p_scene: currentScene()
      }).then(function () {}).catch(function () {});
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

  /* ── 연결 ── */
  function setCount(n) {
    online = n;
    if (onlineEl) onlineEl.textContent = n > 0 ? n + '명 접속 중' : '접속 확인 중';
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
      status('wait', '실시간 연결 준비 중');
      return;
    }
    try {
      client = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseAnonKey, {
        auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
        realtime: { params: { eventsPerSecond: 8 } }
      });
    } catch (e) {
      status('off', '연결 오류');
      return;
    }
    logVisit();
    startHeartbeat();
    joinPresence();
    if (chatOn) openChatChannel();
  }

  function joinPresence() {
    if (!client || presenceCh) return;
    presenceCh = client.channel('pause-lobby-presence', { config: { presence: { key: myId } } });
    presenceCh.on('presence', { event: 'sync' }, function () {
      var st = presenceCh.presenceState(), n = 0, k;
      for (k in st) if (Object.prototype.hasOwnProperty.call(st, k)) n += st[k].length;
      setCount(n);
    });
    presenceCh.on('presence', { event: 'join' }, function (res) {
      if (!res || !res.newPresences) return;
      res.newPresences.forEach(function (p) {
        if (p && p.nick && p.nick !== nick && p.key !== myId) addSystem(p.nick + ' 님이 들어왔어요');
      });
    });
    presenceCh.subscribe(function (st) {
      if (st === 'SUBSCRIBED') {
        status('', '');
        presenceCh.track({ nick: nick, at: Date.now() });
      } else if (st === 'CHANNEL_ERROR' || st === 'TIMED_OUT') {
        status('off', '연결 끊김 · 다시 연결 중');
      }
    });
  }

  function openChatChannel() {
    if (!client || chatCh) return;
    chatCh = client.channel('pause-lobby-chat', { config: { broadcast: { self: true } } });
    chatCh.on('broadcast', { event: 'msg' }, function (res) {
      if (res && res.payload) renderMsg(res.payload);
    });
    chatCh.subscribe();
  }
  function closeChatChannel() {
    if (chatCh && client) { try { client.removeChannel(chatCh); } catch (e) {} }
    chatCh = null;
  }

  /* ── 채팅 렌더 ── */
  function scrollBottom() { if (logEl) logEl.scrollTop = logEl.scrollHeight; }

  function addSystem(text) {
    if (!logEl) return;
    var d = document.createElement('div');
    d.className = 'cp-msg sys';
    d.textContent = text;
    logEl.appendChild(d);
    trimLog();
    scrollBottom();
  }

  function renderMsg(p) {
    if (!p || !p.text) return;
    var key = String(p.id || '') + '|' + String(p.ts || '');
    if (seen[key]) return;
    seen[key] = 1;

    if (emptyEl && emptyEl.parentNode) emptyEl.parentNode.removeChild(emptyEl);

    var mine = p.id === myId;
    var d = document.createElement('div');
    d.className = 'cp-msg' + (mine ? ' me' : '');

    var who = document.createElement('span');
    who.className = 'who';
    who.textContent = (p.nick || '익명');
    var txt = document.createElement('span');
    txt.className = 'txt';
    txt.textContent = String(p.text);
    var tm = document.createElement('span');
    tm.className = 'tm';
    tm.textContent = p.ts ? clock(p.ts) : '';

    d.appendChild(who);
    d.appendChild(txt);
    d.appendChild(tm);
    logEl.appendChild(d);
    trimLog();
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

  /* ── 패널 열고 닫기 ── */
  function setPanel(open) {
    panel.classList.toggle('open', open);
    chatBtn.classList.toggle('on', open);
    chatBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    chatOn = open;
    save('chat', open ? '1' : '0');
    if (open) { openChatChannel(); requestAnimationFrame(scrollBottom); }
    else closeChatChannel();
  }
  chatBtn.addEventListener('click', function () { setPanel(!panel.classList.contains('open')); });
  if (chatX) chatX.addEventListener('click', function () { setPanel(false); });
  if (chatOffBtn) chatOffBtn.addEventListener('click', function () {
    setPanel(false);
    toast('채팅을 껐어요. 위 💬 버튼으로 다시 켤 수 있어요.');
  });

  /* ── 닉네임 ── */
  if (nickInput) {
    nickInput.value = nick;
    nickInput.addEventListener('change', function () {
      var v = trimNick(nickInput.value) || randomNick();
      nick = v; nickInput.value = v; save('nick', v);
      if (presenceCh) { try { presenceCh.track({ nick: nick, at: Date.now() }); } catch (e) {} }
      addSystem('닉네임이 "' + v + '"(으)로 바뀌었어요');
    });
    nickInput.addEventListener('blur', function () { if (!trimNick(nickInput.value)) nickInput.value = nick; });
  }

  /* ── 메시지 보내기 ── */
  if (formEl) formEl.addEventListener('submit', function (e) {
    e.preventDefault();
    var text = String(textInput.value || '').replace(/\s+/g, ' ').trim();
    if (!text) return;
    if (text.length > 120) { toast('120자까지만 보낼 수 있어요'); return; }
    if (Date.now() - lastSent < 2000) { toast('2초 쿨타임! 천천히 보내요 😊'); return; }
    if (badWord(text)) { toast('욕설은 삼가 주세요 🙏'); return; }
    if (LINK.test(text)) { toast('링크는 올릴 수 없어요 🙅'); return; }
    if (text === lastText) { toast('같은 말은 한 번만! 😄'); return; }

    lastSent = Date.now();
    lastText = text;
    var payload = { id: myId, nick: nick, text: text, ts: Date.now() };

    if (chatCh) {
      chatCh.send({ type: 'broadcast', event: 'msg', payload: payload }).then(function (res) {
        if (res && res !== 'ok' && res.error) toast('전송이 잠시 막혔어요. 다시 시도해 주세요.');
      });
    } else if (!HAS_BACKEND) {
      toast('지금은 실시간 연결 전이라 내 화면에만 보여요');
    }
    // 내 메시지는 항상 내 화면에 먼저 표시 (서버 에코가 없거나 늦어도 보이게)
    renderMsg(payload);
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

  /* ── 시작 ── */
  initBackend();
  setCount(0);
  if (chatOn) {
    // 이전에 켜 둔 상태면 패널을 바로 펼치지 않고, 채팅 채널만 조용히 연결
    openChatChannel();
  }
  addSystem('쉼터 채팅에 오신 걸 환영해요. 닉네임은 바꿀 수 있어요.');

  // 테스트/디버그용 (읽기 전용)
  window.__pauseSocial = {
    ready: function () { return HAS_BACKEND; },
    online: function () { return online; },
    nick: function () { return nick; },
    panelOpen: function () { return panel.classList.contains('open'); },
    chatConnected: function () { return !!chatCh; },
    setPanel: setPanel,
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
