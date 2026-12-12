/* ─────────────────────────────────────────────────────────────
   1분 휴식 · 1MIN — 3차 업그레이드 (pause-v3.js)
   ① 화면 위 연기 말풍선 + 😮‍💨 스으읍 원터치 리액션
   ② 담배 디테일 — 필터 꾹(1.5초) → 도넛 연기 링 · 다 피움 결과 카드
   ③ 소소한 도파민 — 닉네임 등급 주사위 · 방 안 밸런스 게임
   기존 모듈(index 인라인 · pause-asmr · pause-social)을 건드리지 않고
   공개된 훅(__pausePuffProto · __pauseSocial · __1MIN_RING)만 사용한다.
   ───────────────────────────────────────────────────────────── */
(function () {
  'use strict';

  function $(id) { return document.getElementById(id); }
  var toastT = null;
  function toast(msg, ms) {
    var t = $('toast');
    if (!t) return;
    t.textContent = msg;
    t.className = 'toast show';
    clearTimeout(toastT);
    toastT = setTimeout(function () { t.className = 'toast'; }, ms || 2200);
  }
  function vib(p) { try { if (navigator.vibrate) navigator.vibrate(p); } catch (e) {} }
  function roomName() {
    return document.body.getAttribute('data-room') === 'asmr' ? 'asmr' : 'smoke';
  }
  function puffState() {
    try { return (window.__pausePuffProto && window.__pausePuffProto.state()) || {}; } catch (e) { return {}; }
  }
  function social() { return window.__pauseSocial || null; }
  function myNick() {
    try { var s = social(); if (s && s.nick) return s.nick(); } catch (e) {}
    try { return localStorage.getItem('pause.nick') || '나'; } catch (e) { return '나'; }
  }
  function store(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function load(k, d) { try { var v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  /* ═══════════════════════════════════════════════════════════
     ① 화면 위 연기 말풍선
     ═══════════════════════════════════════════════════════════ */
  var LAYER = null, LIVE = [], SMK_MAX = 5, lastAmb = 0;

  function ensureLayer() {
    if (LAYER && LAYER.parentNode) return LAYER;
    var app = $('app');
    if (!app) return null;
    LAYER = document.createElement('div');
    LAYER.className = 'smk-layer';
    LAYER.setAttribute('aria-hidden', 'true');
    app.appendChild(LAYER);
    return LAYER;
  }

  function appRect() { return ($('app') || document.body).getBoundingClientRect(); }

  /* 전면 시트·모달이 열려 있으면 연기 말풍선은 띄우지 않는다
     (왁뿌볼 고르기·새 갑·포드 팩·기름·방명록·건의함·공유·순위·사운드 믹서·내 결과 카드) */
  var MODAL_SEL = '.waxpick:not([hidden]),.sheet.open,.pack.open,.cart.open,.oil.open,' +
    '.share-modal.on,.stay-modal.on,.stay-modal:not([hidden]),.fin-card.on,.melon-modal.on,.mix-sheet.open,' +
    '.drawer.open';
  function modalOpen() {
    try { return !!document.querySelector(MODAL_SEL); } catch (e) { return false; }
  }
  function syncModal() {
    document.body.classList.toggle('v3-modal', modalOpen());
    setTimeout(syncModal, 420);
  }

  /* 담배 끝(또는 오브제) 위치 — 화면(앱) 좌표 */
  function anchor() {
    var a = appRect();
    if (roomName() === 'asmr') {
      var st = $('asmrStage') || $('asmrRoom');
      if (st) {
        var r = st.getBoundingClientRect();
        if (r.width > 1) return { x: r.left - a.left + r.width * 0.5, y: r.top - a.top + r.height * 0.44 };
      }
    } else {
      var mode = puffState().mode || 'cig';
      var el = $(mode === 'cig' ? 'cigEmber' : mode === 'vita' ? 'vitaTip' : 'vapeTip');
      if (el) {
        var q = el.getBoundingClientRect();
        if (q.width > 1 && q.height > 1) return { x: q.left - a.left + q.width / 2, y: q.top - a.top + q.height / 2 };
      }
    }
    return { x: a.width / 2, y: a.height * 0.44 };
  }

  var RARE_PREFIX = [
    { re: /^\[전설\]/, cls: 'r-legend' },
    { re: /^\[에픽\]/, cls: 'r-epic' },
    { re: /^\[레어\]/, cls: 'r-rare' }
  ];
  function rarityClass(nick) {
    var n = String(nick || '');
    for (var i = 0; i < RARE_PREFIX.length; i++) if (RARE_PREFIX[i].re.test(n)) return RARE_PREFIX[i].cls;
    return '';
  }

  function smokeSay(o) {
    o = o || {};
    var text = String(o.text == null ? '' : o.text).replace(/\s+/g, ' ').trim();
    if (!text) return;
    if (text.length > 60) text = text.slice(0, 60) + '…';
    if (modalOpen()) return;
    var lay = ensureLayer();
    if (!lay) return;

    var a = appRect();
    var base = o.at && typeof o.at.x === 'number' ? o.at : anchor();
    var x = Math.min(a.width - 84, Math.max(84, base.x + (Math.random() - .5) * 34));
    var y = Math.max(96, base.y - 24);

    for (var i = 0; i < LIVE.length; i++) {
      var l = LIVE[i];
      if (Math.abs(l.x - x) < 108 && Math.abs(l.y - y) < 52) y = l.y - 62;
    }
    y = Math.max(84, y);

    var el = document.createElement('div');
    el.className = 'smk' + (o.mine ? ' me' : '') + (o.amb ? ' amb' : '');
    var dx = (Math.random() < .5 ? -1 : 1) * (10 + Math.random() * 24);
    var dy = 74 + Math.random() * 46;
    var dur = 4.3 + Math.random() * .7;
    el.style.left = x.toFixed(1) + 'px';
    el.style.top = y.toFixed(1) + 'px';
    el.style.setProperty('--dx', dx.toFixed(0) + 'px');
    el.style.setProperty('--dy', dy.toFixed(0) + 'px');
    el.style.setProperty('--dur', dur.toFixed(2) + 's');
    var box = document.createElement('div');
    box.className = 'smk-in';
    var nk = document.createElement('span');
    nk.className = 'smk-nick ' + rarityClass(o.nick);
    nk.textContent = String(o.nick || (o.amb ? '🌿 쉼터' : '익명')).slice(0, 14);
    var tx = document.createElement('span');
    tx.className = 'smk-txt';
    tx.textContent = text;
    box.appendChild(nk);
    box.appendChild(tx);
    el.appendChild(box);
    lay.appendChild(el);

    /* 실제 폭을 재서 화면 밖으로 잘리지 않게 중심 x 를 다시 맞춘다 */
    var half = Math.min(el.offsetWidth, a.width - 16) / 2;
    var cx = Math.max(half + 6, Math.min(a.width - half - 6, x));
    if (Math.abs(cx - x) > .5) {
      x = cx;
      el.style.left = x.toFixed(1) + 'px';
    }

    var rec = { el: el, x: x, y: y };
    LIVE.push(rec);
    if (LIVE.length > SMK_MAX) {
      var old = LIVE.shift();
      if (old.el && old.el.parentNode) old.el.parentNode.removeChild(old.el);
    }
    el.addEventListener('animationend', function () {
      var k = LIVE.indexOf(rec);
      if (k >= 0) LIVE.splice(k, 1);
      if (el.parentNode) el.parentNode.removeChild(el);
    });
    setTimeout(function () {
      var k = LIVE.indexOf(rec);
      if (k >= 0) LIVE.splice(k, 1);
      if (el.parentNode) el.parentNode.removeChild(el);
    }, (dur + 1.6) * 1000);
  }

  /* 최근 실시간 채팅 → 연기 말풍선 (기존 플로팅 채팅을 대체) */
  window.__PAUSE_FLOAT_CHAT = function (p) {
    if (!p || !p.text) return;
    var mine = String(p.nick || '') === myNick();
    smokeSay({ nick: p.nick, text: p.text, mine: mine });
  };

  var AMB = [
    '오늘도 고생 많았어', '잠깐 숨 좀 돌리자', '이 바람 꽤 괜찮다',
    '아무 생각 없이 한 모금', '내일은 조금 가벼울 거야', '깊게 들이쉬고, 천천히',
    '괜찮아, 다 잘 될 거야', '너만의 속도로 가도 돼', '지금 여기 있는 것만으로 충분해',
    '한숨은 짧게, 여운은 길게', '1분만 쉬었다 가', '여기선 아무도 안 봐'
  ];
  function ambientAt(at) {
    var now = Date.now();
    if (now - lastAmb < 2600) return;
    lastAmb = now;
    smokeSay({ nick: '🌿 쉼터', text: AMB[Math.floor(Math.random() * AMB.length)], amb: true, at: at });
  }

  /* ═══════════════════════════════════════════════════════════
     ①-2 한 줄 입력바 + 원터치 리액션
     ═══════════════════════════════════════════════════════════ */
  var qbar = null, qbarTimer = null, lastSay = 0;
  var QUICK = [
    { t: '스으읍', l: '😮‍💨 스으읍', smoke: true },
    { t: '후우~', l: '후우~', smoke: true },
    { t: '퇴근마렵다', l: '퇴근마렵다', smoke: true },
    { t: '한 모금만 더', l: '한 모금만 더' }
  ];

  function say(text, opts) {
    opts = opts || {};
    var now = Date.now();
    if (now - lastSay < 650) return;
    lastSay = now;
    var ok = false;
    try {
      if (typeof window.__pauseChatSend === 'function') {
        ok = window.__pauseChatSend(text, { noCooldown: true, allowRepeat: true });
      }
    } catch (e) { ok = false; }
    if (!ok) smokeSay({ nick: myNick(), text: text, mine: true });
    vib(6);
  }

  function buildQbar() {
    var app = $('app');
    if (!app || qbar) return;
    qbar = document.createElement('section');
    qbar.className = 'qbar';
    qbar.id = 'v3Qbar';
    qbar.hidden = true;
    qbar.setAttribute('aria-label', '한 줄 남기기 · 원터치 리액션');

    var top = document.createElement('div');
    top.className = 'qbar-top';
    var b = document.createElement('b');
    b.textContent = '💨 한 줄 남기기 · 눌러도 바로 떠요';
    var x = document.createElement('button');
    x.type = 'button';
    x.className = 'qbar-x';
    x.setAttribute('aria-label', '입력바 닫기');
    x.textContent = '✕';
    x.addEventListener('click', hideQbar);
    top.appendChild(b);
    top.appendChild(x);

    var form = document.createElement('form');
    form.className = 'qbar-form';
    form.setAttribute('autocomplete', 'off');
    var inp = document.createElement('input');
    inp.id = 'v3QInput';
    inp.maxLength = 60;
    inp.setAttribute('aria-label', '한 줄 내용');
    inp.placeholder = '한 줄 남기기 (익명)';
    var send = document.createElement('button');
    send.type = 'submit';
    send.className = 'qbar-send';
    send.textContent = '보내기';
    form.appendChild(inp);
    form.appendChild(send);
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var v = String(inp.value || '').replace(/\s+/g, ' ').trim();
      if (!v) return;
      say(v);
      inp.value = '';
      hideQbar();
    });

    var chips = document.createElement('div');
    chips.className = 'qbar-chips';
    QUICK.forEach(function (q) {
      var c = document.createElement('button');
      c.type = 'button';
      c.className = 'qchip' + (q.smoke ? ' smoke' : '');
      c.textContent = q.l;
      c.addEventListener('click', function () { say(q.t); hideQbar(); });
      chips.appendChild(c);
    });
    var d = document.createElement('button');
    d.type = 'button';
    d.className = 'qchip dice';
    d.textContent = '🎲 닉네임';
    d.addEventListener('click', function () { rollDice(); });
    chips.appendChild(d);
    var bal = document.createElement('button');
    bal.type = 'button';
    bal.className = 'qchip bal';
    bal.textContent = '⚖️ 밸런스';
    bal.addEventListener('click', function () { hideQbar(); openBal(true); });
    chips.appendChild(bal);

    qbar.appendChild(top);
    qbar.appendChild(form);
    qbar.appendChild(chips);
    app.appendChild(qbar);
  }

  function showQbar(focus) {
    buildQbar();
    if (!qbar) return;
    qbar.hidden = false;
    document.body.classList.add('qbar-on');
    clearTimeout(qbarTimer);
    qbarTimer = setTimeout(hideQbar, 9000);
    if (focus && window.innerWidth > 520) {
      setTimeout(function () { var i = $('v3QInput'); if (i) { try { i.focus(); } catch (e) {} } }, 140);
    }
  }
  function hideQbar() {
    if (!qbar) return;
    qbar.hidden = true;
    document.body.classList.remove('qbar-on');
    clearTimeout(qbarTimer);
  }

  /* 채팅 시트 안 원터치 리액션 줄 */
  function buildChatQuick() {
    var panel = $('chatPanel'), form = $('chatForm');
    if (!panel || !form || $('v3ChatQuick')) return;
    var row = document.createElement('div');
    row.className = 'cp-quick';
    row.id = 'v3ChatQuick';
    QUICK.forEach(function (q) {
      var c = document.createElement('button');
      c.type = 'button';
      c.className = 'qchip' + (q.smoke ? ' smoke' : '');
      c.textContent = q.l;
      c.addEventListener('click', function () { say(q.t); });
      row.appendChild(c);
    });
    var d = document.createElement('button');
    d.type = 'button';
    d.className = 'qchip dice';
    d.textContent = '🎲';
    d.setAttribute('aria-label', '닉네임 주사위');
    d.addEventListener('click', function () { rollDice(); });
    row.appendChild(d);
    form.parentNode.insertBefore(row, form.nextSibling);
  }

  /* ASMR방 — 캔버스(놀이)는 그대로 두고 옆에 리액션 버튼 + 한 줄 입력바 바로 열기 */
  function buildAsmrFab() {
    var app = $('app');
    if (!app || $('v3Fab')) return;
    var wrap = document.createElement('div');
    wrap.className = 'smk-fabs';
    wrap.id = 'v3Fabs';

    var chat = document.createElement('button');
    chat.type = 'button';
    chat.className = 'smk-fab chat';
    chat.id = 'v3AsmrChat';
    chat.title = '💬 한 줄 입력바 열기';
    chat.setAttribute('aria-label', '한 줄 입력바 열기');
    chat.textContent = '💬';
    chat.addEventListener('click', function (e) {
      e.stopPropagation();
      if (qbar && !qbar.hidden) hideQbar();
      else showQbar(false);
    });

    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'smk-fab';
    b.id = 'v3Fab';
    b.title = '😮‍💨 스으읍 — 한 번 누르면 연기 말풍선';    b.setAttribute('aria-label', '스으읍 리액션');
    b.textContent = '😮‍💨 스으읍';
    var pressT = 0;
    b.addEventListener('pointerdown', function () { pressT = Date.now(); });
    b.addEventListener('click', function (e) {
      e.stopPropagation();
      if (Date.now() - pressT > 560) { showQbar(false); return; }
      say('스으읍');
    });
    wrap.appendChild(chat);
    wrap.appendChild(b);
    app.appendChild(wrap);
  }

  /* 빈 배경 탭 */
  var tapT = { on: false, x: 0, y: 0, t: 0, target: null };
  var NO_TAP = 'button,a,input,textarea,select,label,.qbar,.bal-dock,.smk-fab,.lighter-wrap,.pickup,' +
    '.fuel-choice,.stick-box,.chat-panel,.sheet,.pack,.cart,.oil,.stay-modal,.share-modal,.melon-modal,' +
    '.waxpick,.fin-card,.drawer,.selbar,.top,.bottom,#asmrCanvas,.asmr-items,.asmr-modes,.smk';
  function isNoTap(el) {
    try { return !!(el && el.closest && el.closest(NO_TAP)); } catch (e) { return false; }
  }
  function bindTap() {
    document.addEventListener('pointerdown', function (e) {
      tapT.on = true; tapT.x = e.clientX; tapT.y = e.clientY; tapT.t = Date.now(); tapT.target = e.target;
    }, true);
    document.addEventListener('pointerup', function (e) {
      if (!tapT.on) return;
      tapT.on = false;
      if (Date.now() - tapT.t > 640) return;
      if (Math.abs(e.clientX - tapT.x) > 14 || Math.abs(e.clientY - tapT.y) > 14) return;
      var t = tapT.target;
      if (!t || isNoTap(t)) return;
      var a = appRect();
      var at = { x: Math.min(a.width - 50, Math.max(50, e.clientX - a.left)), y: Math.max(120, e.clientY - a.top - 8) };
      var stage = $('stage'), asmr = $('asmrRoom');
      var inStage = stage && stage.contains(t) && stage.offsetParent !== null && !stage.hidden;
      var inAsmr = asmr && asmr.contains(t) && !asmr.hidden;
      if (!inStage && !inAsmr) return;
      ambientAt(at);
      showQbar(false);
    }, true);
  }

  /* ═══════════════════════════════════════════════════════════
     ② 도넛 연기 링 — 필터 꾹 누르기
     ═══════════════════════════════════════════════════════════ */
  var HOLD_MS = 1500;
  /* 도넛 게이지는 '지금 피우고 있는 상태'에서만 의미가 있다.
     누르는 도중에 담배가 다 타거나, 방이 바뀌거나, 전면 시트가 열리면 게이지를 즉시 접고 발사하지 않는다. */
  function donutState() {
    if (roomName() !== 'smoke') return { ok: false, why: 'room' };
    if (modalOpen()) return { ok: false, why: 'modal' };
    var s = puffState();
    if (s.mode !== 'cig') return { ok: false, why: 'mode' };
    if (s.dropped) return { ok: false, why: 'dropped' };
    if (!s.lit) return { ok: false, why: 'unlit' };
    if (!(s.remain > 0)) return { ok: false, why: 'empty' };
    return { ok: true, why: '' };
  }
  function bindDonut() {
    var filter = $('cigFilter');
    if (!filter) return;
    var gauge = document.createElement('div');
    gauge.className = 'lp-gauge';
    var tip = document.createElement('div');
    tip.className = 'lp-tip';
    tip.textContent = '도넛 연기';
    filter.appendChild(gauge);
    filter.appendChild(tip);

    var st = { on: false, t0: 0, x: 0, y: 0, moved: 0, full: false, raf: 0 };

    function stop() {
      st.on = false;
      if (st.raf) cancelAnimationFrame(st.raf);
      st.raf = 0;
      gauge.classList.remove('on', 'full');
      tip.classList.remove('on', 'full');
    }
    function tick() {
      if (!st.on) return;
      if (!donutState().ok) { stop(); return; }      // 상태가 깨지면 게이지를 즉시 접는다
      var p = Math.min(1, (Date.now() - st.t0) / HOLD_MS);
      gauge.style.setProperty('--p', p.toFixed(3));
      if (p >= 1 && !st.full) {
        st.full = true;
        gauge.classList.add('full');
        tip.classList.add('full');
        tip.textContent = '떼면 도넛 링! ⭕';
        vib([8, 20, 8]);
      }
      st.raf = requestAnimationFrame(tick);
    }

    filter.addEventListener('pointerdown', function (e) {
      if (roomName() !== 'smoke') return;
      var s = puffState();
      if (s.mode !== 'cig' || !s.lit || s.dropped || !(s.remain > 0) || modalOpen()) return;
      st.on = true; st.t0 = Date.now(); st.x = e.clientX; st.y = e.clientY;
      st.moved = 0; st.full = false;
      gauge.classList.add('on');
      gauge.style.setProperty('--p', '0');
      tip.classList.add('on');
      tip.textContent = '꾹 누르는 중…';
      tick();
    }, true);

    window.addEventListener('pointermove', function (e) {
      if (!st.on) return;
      st.moved = Math.max(st.moved, Math.abs(e.clientX - st.x) + Math.abs(e.clientY - st.y));
    }, true);

    window.addEventListener('pointerup', function () {
      if (!st.on) return;
      var held = Date.now() - st.t0;
      var ok = st.full && st.moved < 30 && held >= HOLD_MS && donutState().ok;
      stop();
      if (ok) fireDonut();
    }, true);

    window.addEventListener('pointercancel', function () { if (st.on) stop(); }, true);
  }

  function fireDonut() {
    var emit = window.__1MIN_RING;
    if (typeof emit === 'function') {
      emit({ sm: 1.18, grow: 152, rise: .8, slow: 1.2 });
      setTimeout(function () { emit({ sm: .74, grow: 78, rise: 1.5, slow: .92 }); }, 190);
    }
    toast('⭕ 도넛 연기 링! 퐁—', 1800);
    vib([10, 26, 10]);
    window.__V3_DONUTS = (window.__V3_DONUTS || 0) + 1;
  }

  /* ═══════════════════════════════════════════════════════════
     ②-2 다 피움 결과 카드
     ═══════════════════════════════════════════════════════════ */
  var finEl = null, finTimer = null, litAt = 0, wasLit = false;

  function finLabel(mode) {
    if (mode === 'vape') return { e: '💨', t: '액상 완료', s: '사용 시간' };
    if (mode === 'vita') return { e: '🌿', t: '카트리지 완료', s: '사용 시간' };
    return { e: '🚬', t: '한 대 완료', s: '피운 시간' };
  }
  function mmss(ms) {
    var s = Math.max(0, Math.round(ms / 1000));
    return pad2(Math.floor(s / 60)) + ':' + pad2(s % 60);
  }

  function buildFin() {
    if (finEl) return finEl;
    var el = document.createElement('div');
    el.className = 'fin-card';
    el.id = 'v3FinCard';
    el.hidden = true;
    el.innerHTML =
      '<div class="fin-box" role="dialog" aria-modal="true" aria-labelledby="v3FinTitle">' +
      '<div class="fin-emoji" id="v3FinEmoji">🚬</div>' +
      '<p class="fin-title" id="v3FinTitle">한 대 완료</p>' +
      '<p class="fin-sub"><span id="v3FinSub">피운 시간</span><b id="v3FinTime">00:00</b></p>' +
      '<div class="fin-extra" id="v3FinExtra"></div>' +
      '<div class="fin-acts">' +
      '<button type="button" class="fin-again" id="v3FinAgain">다시 피우기</button>' +
      '<button type="button" id="v3FinClose">닫기</button>' +
      '</div></div>';
    document.body.appendChild(el);
    el.addEventListener('click', function (e) {
      if (e.target === el) closeFin(true);
    });
    el.querySelector('#v3FinAgain').addEventListener('click', function () {
      closeFin(false);
      setTimeout(function () {
        var p = window.__pausePuffProto;
        var mode = (puffState().mode) || 'cig';
        if (mode === 'cig') {
          var pk = $('pack');
          if (pk && pk.classList.contains('open')) return;
          if (p && p.openPack) p.openPack();
        } else {
          var ct = $('cart');
          if (ct && ct.classList.contains('open')) return;
          if (p && p.openCart) p.openCart();
        }
      }, 80);
    });
    el.querySelector('#v3FinClose').addEventListener('click', function () { closeFin(true); });
    finEl = el;
    return el;
  }

  function showFin() {
    var el = buildFin();
    var s = puffState();
    var lab = finLabel(s.mode);
    var dur = litAt ? Date.now() - litAt : 0;
    litAt = 0;
    el.querySelector('#v3FinEmoji').textContent = lab.e;
    el.querySelector('#v3FinTitle').textContent = lab.t;
    el.querySelector('#v3FinSub').textContent = lab.s;
    el.querySelector('#v3FinTime').textContent = mmss(dur);
    var extra = el.querySelector('#v3FinExtra');
    extra.textContent = '';
    /* #stat 은 Kt() 끝에서 갱신되므로 잠깐 뒤에 읽는다 */
    setTimeout(function () {
      if (!extra.isConnected) return;
      var stat = $('stat');
      if (stat && /오늘/.test(stat.textContent || '')) {
        var sp = document.createElement('span');
        sp.textContent = stat.textContent.trim();
        extra.appendChild(sp);
      }
      if (window.__V3_DONUTS) {
        var d = document.createElement('span');
        d.textContent = '⭕ 도넛 ' + window.__V3_DONUTS + '번';
        extra.appendChild(d);
      }
    }, 220);
    el.hidden = false;
    requestAnimationFrame(function () { el.classList.add('on'); });
    clearTimeout(finTimer);
    finTimer = setTimeout(function () { closeFin(false); }, 16000);
    vib([12, 40, 18]);
  }

  function closeFin(closeSheet) {
    if (!finEl) return;
    finEl.classList.remove('on');
    clearTimeout(finTimer);
    setTimeout(function () { if (!finEl.classList.contains('on')) finEl.hidden = true; }, 220);
    if (closeSheet) {
      var p = window.__pausePuffProto;
      try {
        var pk = $('pack'), ct = $('cart');
        if (pk && pk.classList.contains('open') && p && p.closePack) p.closePack();
        if (ct && ct.classList.contains('open') && p && p.closeCart) p.closeCart();
      } catch (e) {}
    }
  }

  function watchLit() {
    var s = puffState();
    if (s.lit && !wasLit) { litAt = Date.now(); wasLit = true; }
    else if (!s.lit && wasLit) { wasLit = false; }
    setTimeout(watchLit, 240);
  }
  document.addEventListener('pause:finish', function () { showFin(); });

  /* ═══════════════════════════════════════════════════════════
     ③ 닉네임 등급 주사위
     ═══════════════════════════════════════════════════════════ */
  var DICE_KEY = 'pause.dice.v1', DICE_MAX = 4, DICE_WIN = 10 * 60 * 1000;
  var PRE = { legend: '[전설] ', epic: '[에픽] ', rare: '[레어] ', common: '' };
  var POOL = {
    legend: ['황금지포', '전설의손', '은하수왕', '별의불꽃', '새벽의왕', '황금재떨이', '왕관불씨', '전설의한대'],
    epic: ['옥상달빛고양이', '연기마법사', '뽁뽁이장인', '새벽감성러', '불멍술사', '슬라임요정', '골드링장인', '계단창가'],
    rare: ['민트캡슐', '빗소리수집', '아이스아메', '야근탈출러', '은하수별', '갈대숲바람', '벚꽃엔딩', '옥상바람'],
    common: ['쉼표', '한모금', '밤바다', '벚꽃잎', '은하수', '라이터', '연기', '새벽', '갈대', '불멍', '고요', '별밤']
  };
  var RATE = { legend: 0.02, epic: 0.08, rare: 0.25 };

  function diceState() {
    var v = null;
    try { v = JSON.parse(load(DICE_KEY, '')); } catch (e) { v = null; }
    if (!v || !v.w || Date.now() - v.w > DICE_WIN) v = { w: Date.now(), n: 0 };
    return v;
  }
  function diceLeft() {
    var s = diceState();
    return { left: Math.max(0, DICE_MAX - s.n), ms: Math.max(0, DICE_WIN - (Date.now() - s.w)) };
  }
  function rollPick() {
    var r = Math.random();
    var rare = r < RATE.legend ? 'legend' : r < RATE.legend + RATE.epic ? 'epic' : r < RATE.legend + RATE.epic + RATE.rare ? 'rare' : 'common';
    var arr = POOL[rare];
    return { rare: rare, nick: (PRE[rare] + arr[Math.floor(Math.random() * arr.length)]).slice(0, 12) };
  }
  function syncDiceBtn() {
    var l = diceLeft();
    [$('v3DiceChat'), $('v3DiceGb')].forEach(function (b) {
      if (!b) return;
      b.classList.toggle('cool', l.left <= 0);
      b.title = l.left > 0 ? '🎲 닉네임 주사위 (' + l.left + '번 남음)' : '🎲 오늘은 여기까지 · ' + Math.ceil(l.ms / 60000) + '분 뒤 충전';
    });
  }
  function applyNick(nick) {
    var s = social();
    if (s && s.confirmNick) { try { s.confirmNick(nick); } catch (e) {} }
    else {
      store('pause.nick', nick);
      var i = $('chatNick'); if (i) i.value = nick;
    }
    var gb = $('gbNick'); if (gb) gb.value = nick;
    var gate = $('cpGateNick'); if (gate && gate.offsetParent !== null) gate.value = nick;
  }
  function rollDice() {
    var l = diceLeft();
    if (l.left <= 0) {
      toast('🎲 10분에 ' + DICE_MAX + '번까지 · ' + Math.max(1, Math.ceil(l.ms / 60000)) + '분 뒤에 다시!', 2600);
      return null;
    }
    var st = diceState();
    st.n += 1;
    store(DICE_KEY, JSON.stringify(st));
    var pick = rollPick();
    applyNick(pick.nick);
    syncDiceBtn();
    var rare = pick.rare;
    setTimeout(function () {
      if (rare === 'legend') {
        toast('✨ [전설] ' + pick.nick.replace('[전설] ', '') + ' 등장!', 3000);
        smokeSay({ nick: pick.nick, text: '전설 등급 뽑았다 ✨', mine: true });
        vib([14, 50, 20]);
      } else if (rare === 'epic') {
        toast('🟣 [에픽] ' + pick.nick.replace('[에픽] ', ''), 2400);
        vib([10, 26, 10]);
      } else if (rare === 'rare') {
        toast('🔵 [레어] ' + pick.nick.replace('[레어] ', ''), 2200);
      } else {
        toast('🎲 ' + pick.nick + ' 로 바꿨어요', 2000);
      }
    }, 110);
    return pick;
  }

  function buildDiceButtons() {
    var cp = $('cpMe');
    if (cp && !$('v3DiceChat')) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'cp-dice';
      b.id = 'v3DiceChat';
      b.setAttribute('aria-label', '닉네임 주사위');
      b.textContent = '🎲';
      b.addEventListener('click', function (e) { e.stopPropagation(); rollDice(); });
      cp.parentNode.insertBefore(b, cp.nextSibling);
    }
    var gbForm = $('gbForm'), gbNick = $('gbNick');
    if (gbForm && gbNick && !$('v3DiceGb')) {
      var d = document.createElement('button');
      d.type = 'button';
      d.className = 'gb-dice';
      d.id = 'v3DiceGb';
      d.setAttribute('aria-label', '닉네임 주사위');
      d.textContent = '🎲';
      d.addEventListener('click', function (e) { e.stopPropagation(); rollDice(); });
      gbForm.insertBefore(d, gbNick);
    }
    /* 기존 🎲 랜덤 변경 버튼도 등급 주사위로 */
    var gateDice = $('cpGateDice');
    if (gateDice && !gateDice.__v3) {
      gateDice.__v3 = 1;
      gateDice.addEventListener('click', function () {
        var pick = rollDice();
        if (pick) { var g = $('cpGateNick'); if (g) g.value = pick.nick; }
      });
    }
    syncDiceBtn();
    setInterval(syncDiceBtn, 30000);
  }

  /* 채팅·방명록 닉네임 등급 색 (DOM만 관찰) */
  function paintRarity() {
    [$('chatLog'), $('gbNotes')].forEach(function (root) {
      if (!root) return;
      var sel = root.id === 'chatLog' ? '.cp-msg:not(.sys) .who' : '.gb-nick';
      Array.prototype.forEach.call(root.querySelectorAll(sel), function (el) {
        var cls = rarityClass(el.textContent);
        el.classList.remove('r-rare', 'r-epic', 'r-legend');
        if (cls) {
          el.classList.add(cls);
          var note = el.closest ? el.closest('.gb-note') : null;
          if (note) note.classList.add(cls);
        }
      });
    });
  }
  function watchRarity() {
    paintRarity();
    if (!window.MutationObserver) return;
    var obs = new MutationObserver(function () { paintRarity(); });
    var log = $('chatLog'); if (log) obs.observe(log, { childList: true, subtree: true, characterData: true });
    var gb = $('gbNotes'); if (gb) obs.observe(gb, { childList: true, subtree: true, characterData: true });
    var me = $('cpMe');
    if (me) new MutationObserver(function () { syncDiceBtn(); }).observe(me, { childList: true, characterData: true, subtree: true });
  }

  /* ═══════════════════════════════════════════════════════════
     ③-2 방 안 밸런스 게임 (실시간 투표)
     ═══════════════════════════════════════════════════════════ */
  var BAL_Q = [
    { k: 'mon', a: '월요병 😩', b: '야근 🌙' },
    { k: 'coffee', a: '아아 ☕', b: '뜨아 🔥' },
    { k: 'obj', a: '연초 감성 🚬', b: '뽁뽁이 🫧' },
    { k: 'mood', a: '새벽 감성 🌌', b: '노을 감성 🌅' },
    { k: 'who', a: '혼자 쉼', b: '같이 수다' },
    { k: 'len', a: '1분 휴식', b: '10분 휴식' },
    { k: 'place', a: '계단 창가', b: '옥상 야경' },
    { k: 'sound', a: '빗소리 🌧️', b: '불멍 🔥' },
    { k: 'view', a: '창밖 보기', b: '눈 감고 숨쉬기' },
    { k: 'after', a: '집콕 🏠', b: '한 잔 🍺' }
  ];
  var BAL_LOCAL = 'pause.balance.lite.v1';
  var bal = { q: null, qid: '', A: 0, B: 0, mine: '', ok: true, at: 0, busy: false };
  var balLastVote = 0;
  var balEls = {};

  function todayKey() {
    var d = new Date();
    return String(d.getFullYear()) + pad2(d.getMonth() + 1) + pad2(d.getDate());
  }
  function pickQuestion() {
    var d = new Date();
    var dayNo = Math.floor((d.getTime() - new Date(d.getFullYear(), 0, 0).getTime()) / 86400000);
    var idx = (dayNo * 3 + Math.floor(d.getHours() / 3) * 2 + (roomName() === 'asmr' ? 5 : 0)) % BAL_Q.length;
    var q = BAL_Q[idx];
    return { q: q, qid: q.k + '-' + todayKey() };
  }
  function voteId() {
    var v = '';
    try { v = localStorage.getItem('pause.visitor') || ''; } catch (e) {}
    if (v && v.length >= 8) return v;
    var m = load('pause.voteid', '');
    if (!m) { m = 'vv-' + Math.random().toString(36).slice(2, 12); store('pause.voteid', m); }
    return m;
  }
  function localTally(qid) {
    var all = {};
    try { all = JSON.parse(load(BAL_LOCAL, '{}')) || {}; } catch (e) { all = {}; }
    return all[qid] || { A: 0, B: 0, mine: '' };
  }
  function saveLocal(qid, v) {
    var all = {};
    try { all = JSON.parse(load(BAL_LOCAL, '{}')) || {}; } catch (e) { all = {}; }
    all[qid] = v;
    var keys = Object.keys(all);
    if (keys.length > 20) delete all[keys[0]];
    store(BAL_LOCAL, JSON.stringify(all));
  }

  function balRender() {
    if (!balEls.card) return;
    var q = bal.q;
    if (!q) return;
    balEls.q.innerHTML = '';
    balEls.q.appendChild(document.createTextNode(q.a));
    var vs = document.createElement('span');
    vs.textContent = 'vs';
    balEls.q.appendChild(vs);
    balEls.q.appendChild(document.createTextNode(q.b));

    var a = bal.A, b = bal.B, tot = a + b;
    var pa = tot > 0 ? Math.round(a / tot * 100) : 50;
    var pb = 100 - pa;
    if (!tot) { pa = 50; pb = 50; }
    balEls.a.querySelector('.lb').textContent = q.a;
    balEls.b.querySelector('.lb').textContent = q.b;
    balEls.a.querySelector('.pc').textContent = tot ? pa + '%' : '—';
    balEls.b.querySelector('.pc').textContent = tot ? pb + '%' : '—';
    balEls.a.style.setProperty('--w', (tot ? pa : 0) + '%');
    balEls.b.style.setProperty('--w', (tot ? pb : 0) + '%');
    balEls.a.classList.toggle('mine', bal.mine === 'A');
    balEls.b.classList.toggle('mine', bal.mine === 'B');
    balEls.count.textContent = tot ? '투표 ' + tot + '명' : '첫 표를 던져봐';
    balEls.note.textContent = bal.ok ? '익명 · 1인 1표' : '혼자 집계 중';

    var chip = balEls.chip;
    if (chip) {
      chip.classList.toggle('on', !!bal.mine);
      chip.innerHTML = '';
      chip.appendChild(document.createTextNode(tot ? '⚖️ 밸런스 ' : '⚖️ 밸런스'));
      var pc = document.createElement('span');
      pc.className = 'pc';
      pc.textContent = tot ? pa + '%' : '';
      chip.appendChild(pc);
    }
  }

  function balRefresh(force) {
    if (!bal.qid) return;
    if (bal.busy) return;                       // 투표 중엔 집계로 덮어쓰지 않는다
    if (!force && Date.now() - bal.at < 12000) return;
    bal.at = Date.now();
    var started = Date.now();
    var url = '/api/vote?q=' + encodeURIComponent(bal.qid) + '&v=' + encodeURIComponent(voteId());
    fetch(url, { headers: { 'accept': 'application/json' } }).then(function (r) {
      if (!r.ok) throw new Error('http ' + r.status);
      return r.json();
    }).then(function (j) {
      if (started < balLastVote) return;       // 투표 전에 보낸 요청은 버린다 (내 표가 되돌아가는 것 방지)
      bal.A = Number(j.A) || 0;
      bal.B = Number(j.B) || 0;
      bal.mine = j.mine === 'A' || j.mine === 'B' ? j.mine : '';
      bal.ok = true;
      if (bal.mine) saveLocal(bal.qid, { A: bal.A, B: bal.B, mine: bal.mine });
      balRender();
    }).catch(function () {
      if (started < balLastVote) return;
      bal.ok = false;
      var lt = localTally(bal.qid);
      if (!bal.mine) { bal.A = lt.A; bal.B = lt.B; bal.mine = lt.mine || ''; }
      balRender();
    });
  }

  function balVote(c) {
    if (!bal.qid || bal.busy) return;
    bal.busy = true;
    balLastVote = Date.now();
    var prev = bal.mine;
    bal.mine = c;
    if (prev === 'A') bal.A = Math.max(0, bal.A - 1);
    if (prev === 'B') bal.B = Math.max(0, bal.B - 1);
    if (c === 'A') bal.A += 1; else bal.B += 1;
    balRender();
    saveLocal(bal.qid, { A: bal.A, B: bal.B, mine: c });
    vib(8);
    fetch('/api/vote', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ q: bal.qid, c: c, v: voteId() })
    }).then(function (r) { return r.json(); }).then(function (j) {
      bal.busy = false;
      if (j && j.error) { bal.ok = false; balLastVote = Date.now(); balRender(); toast('표가 잠시 막혔어요 · 내 화면에만 남겨둘게요', 2200); return; }
      var nA = Number(j.A), nB = Number(j.B);
      if (isFinite(nA)) bal.A = nA;
      if (isFinite(nB)) bal.B = nB;
      bal.mine = c;
      bal.ok = true;
      bal.at = Date.now();
      balLastVote = Date.now();
      saveLocal(bal.qid, { A: bal.A, B: bal.B, mine: c });
      balRender();
      var pct = (bal.A + bal.B) ? Math.round((c === 'A' ? bal.A : bal.B) / (bal.A + bal.B) * 100) : 0;
      if (!(balEls.card && balEls.card.classList.contains('on'))) {
        toast('⚖️ 투표 완료 · ' + (c === 'A' ? bal.q.a : bal.q.b) + ' ' + pct + '%', 1800);
      }
    }).catch(function () {
      bal.busy = false;
      bal.ok = false;
      balRender();
      toast('⚖️ 지금은 내 화면에만 기록돼요', 2000);
    });
  }

  function buildBal() {
    var app = $('app');
    if (!app || balEls.dock) return;
    var dock = document.createElement('div');
    dock.className = 'bal-dock';
    dock.id = 'v3BalDock';

    var chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'bal-chip';
    chip.id = 'v3BalChip';
    chip.textContent = '⚖️ 밸런스';
    chip.addEventListener('click', function (e) { e.stopPropagation(); openBal(!(balEls.card && balEls.card.classList.contains('on'))); });

    var card = document.createElement('div');
    card.className = 'bal-card';
    card.id = 'v3BalCard';
    card.hidden = true;
    card.innerHTML =
      '<div class="bal-head"><b>오늘의 담타 밸런스</b><em>ANON</em>' +
      '<button type="button" class="bal-x" id="v3BalX" aria-label="닫기">✕</button></div>' +
      '<p class="bal-q" id="v3BalQ">—</p>' +
      '<div class="bal-opts">' +
      '<button type="button" class="bal-opt" data-c="A"><span class="lb">A</span><span class="pc">—</span></button>' +
      '<button type="button" class="bal-opt" data-c="B"><span class="lb">B</span><span class="pc">—</span></button>' +
      '</div>' +
      '<div class="bal-meta"><span id="v3BalCount">첫 표를 던져봐</span><span id="v3BalNote">익명 · 1인 1표</span></div>';

    dock.appendChild(chip);
    dock.appendChild(card);
    app.appendChild(dock);

    balEls = {
      dock: dock, chip: chip, card: card,
      q: card.querySelector('#v3BalQ'),
      a: card.querySelector('[data-c="A"]'),
      b: card.querySelector('[data-c="B"]'),
      count: card.querySelector('#v3BalCount'),
      note: card.querySelector('#v3BalNote')
    };
    balEls.a.addEventListener('click', function (e) { e.stopPropagation(); balVote('A'); });
    balEls.b.addEventListener('click', function (e) { e.stopPropagation(); balVote('B'); });
    card.querySelector('#v3BalX').addEventListener('click', function (e) { e.stopPropagation(); openBal(false); });

    var pick = pickQuestion();
    bal.q = pick.q;
    bal.qid = pick.qid;
    var lt = localTally(bal.qid);
    bal.A = lt.A || 0; bal.B = lt.B || 0; bal.mine = lt.mine || '';
    balRender();
    balRefresh(true);

    document.addEventListener('click', function (e) {
      if (!balEls.card || !balEls.card.classList.contains('on')) return;
      if (!dock.contains(e.target)) openBal(false);
    });
    document.addEventListener('keydown', function (e) {
      if ((e.key === 'Escape' || e.key === 'Esc') && balEls.card.classList.contains('on')) openBal(false);
    });
    setInterval(function () {
      if (balEls.card && balEls.card.classList.contains('on')) balRefresh(true);
    }, 20000);
  }

  function openBal(open) {
    if (!balEls.card) return;
    var card = balEls.card;
    if (open) {
      var pick = pickQuestion();
      if (pick.qid !== bal.qid) {
        bal.q = pick.q; bal.qid = pick.qid;
        var lt = localTally(bal.qid);
        bal.A = lt.A || 0; bal.B = lt.B || 0; bal.mine = lt.mine || '';
        bal.ok = true;
      }
      card.hidden = false;
      requestAnimationFrame(function () { card.classList.add('on'); });
      balEls.chip.classList.add('on');
      balRender();
      balRefresh(true);
    } else {
      card.classList.remove('on');
      balEls.chip.classList.remove('on');
      setTimeout(function () { if (!card.classList.contains('on')) card.hidden = true; }, 200);
    }
  }

  /* ═══════════════════════════════════════════════════════════
     공개 훅 (검증·디버그용)
     ═══════════════════════════════════════════════════════════ */
  window.__pauseV3 = {
    smoke: function (nick, text) { smokeSay({ nick: nick || '테스트', text: text || '연기 말풍선' }); return LIVE.length; },
    bubbles: function () { return LIVE.length; },
    say: say,
    qbarOpen: function () { return !!(qbar && !qbar.hidden); },
    showQbar: showQbar,
    hideQbar: hideQbar,
    donut: fireDonut,
    donuts: function () { return window.__V3_DONUTS || 0; },
    fin: function () { showFin(); },
    finOpen: function () { return !!(finEl && finEl.classList.contains('on')); },
    finTime: function () { return finEl ? finEl.querySelector('#v3FinTime').textContent : ''; },
    roll: rollDice,
    diceLeft: diceLeft,
    rarity: function (n) { return rarityClass(n); },
    balance: function () { return { qid: bal.qid, A: bal.A, B: bal.B, mine: bal.mine, ok: bal.ok }; },
    balOpen: function () { return !!(balEls.card && balEls.card.classList.contains('on')); },
    openBal: openBal,
    vote: balVote,
    refresh: function () { balRefresh(true); }
  };

  /* ── 부팅 ── */
  function boot() {
    ensureLayer();
    buildQbar();
    buildChatQuick();
    buildAsmrFab();
    buildDiceButtons();
    buildBal();
    bindTap();
    bindDonut();
    watchLit();
    watchRarity();
    syncModal();
    /* 방 전환 시 밸런스 질문·말풍선 갱신 */
    var lastRoom = roomName();
    setInterval(function () {
      var r = roomName();
      if (r !== lastRoom) {
        lastRoom = r;
        hideQbar();
        var pick = pickQuestion();
        if (pick.qid !== bal.qid) { bal.q = pick.q; bal.qid = pick.qid; bal.mine = ''; bal.A = 0; bal.B = 0; balRender(); balRefresh(true); }
      }
    }, 1200);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
