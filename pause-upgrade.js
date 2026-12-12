/* ─────────────────────────────────────────────────────────────
   1분 휴식 · 1MIN — upgrade layer
   · 💬 연기처럼 떠오르는 플로팅 채팅 (말풍선 박스 없이)
   · ⭕ 위/아래 스와이프로 도넛 크기·속도 조절
   · 🍈 메로나 확인 팝업
   ───────────────────────────────────────────────────────────── */
(function () {
  'use strict';
  function $(id) { return document.getElementById(id); }

  /* ═══════════ 1. 플로팅 연기 채팅 ═══════════ */
  var layer = null, active = [], MAXF = 7;
  var LANES = [
    { x: .50, dy: -6 },
    { x: .28, dy: 44 },
    { x: .72, dy: 44 },
    { x: .40, dy: 96 },
    { x: .60, dy: 96 },
    { x: .24, dy: 150 },
    { x: .76, dy: 150 }
  ];

  function buildLayer() {
    var app = $('app');
    if (!app || layer) return;
    layer = document.createElement('div');
    layer.className = 'fchat-layer';
    layer.setAttribute('aria-hidden', 'true');
    app.appendChild(layer);
  }

  function rndJ(n) { return (Math.random() - .5) * 2 * n; }
  function lanePick() {
    var used = {}, i;
    for (i = 0; i < active.length; i++) {
      var age = Date.now() - active[i].t;
      used[active[i].lane] = (used[active[i].lane] || 0) + (age < 2600 ? 2 : 1);
    }
    var best = 0, bestN = 99;
    for (i = 0; i < LANES.length; i++) {
      var n = used[i] || 0;
      if (n < bestN) { bestN = n; best = i; }
    }
    return best;
  }

  function spawnFloat(p) {
    if (!layer) buildLayer();
    if (!layer) return;
    var app = $('app');
    var stage = $('stage');
    var r = app.getBoundingClientRect();
    var sr = stage ? stage.getBoundingClientRect() : r;
    var lane = lanePick();
    var L = LANES[lane];

    var el = document.createElement('div');
    el.className = 'fchat';
    var nick = document.createElement('span');
    nick.className = 'fc-nick';
    nick.textContent = String(p.nick || '익명').slice(0, 14);
    var txt = document.createElement('span');
    txt.className = 'fc-txt';
    txt.textContent = String(p.text || '').slice(0, 60);
    el.appendChild(nick);
    el.appendChild(txt);

    var baseX = (sr.left - r.left) + sr.width * L.x + rndJ(6);
    var baseY = (sr.top - r.top) + sr.height * .50 + L.dy;
    var driftX = (Math.random() < .5 ? -1 : 1) * (10 + Math.random() * 26);
    var rise = 96 + Math.random() * 62;

    el.style.left = baseX + 'px';
    el.style.top = baseY + 'px';
    el.style.setProperty('--dx', driftX.toFixed(1) + 'px');
    el.style.setProperty('--rise', rise.toFixed(0) + 'px');
    el.style.animationDuration = (7.6 + Math.random() * 2.4).toFixed(2) + 's';
    layer.appendChild(el);

    var rec = { el: el, lane: lane, t: Date.now() };
    active.push(rec);
    if (active.length > MAXF) {
      var old = active.shift();
      retire(old.el);
    }
    setTimeout(function () { removeRec(rec); }, 10500);
  }

  function retire(el) {
    if (!el) return;
    el.classList.add('out');
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 700);
  }
  function removeRec(rec) {
    var i = active.indexOf(rec);
    if (i >= 0) active.splice(i, 1);
    if (rec.el && rec.el.parentNode && !rec.el.classList.contains('out')) {
      rec.el.parentNode.removeChild(rec.el);
    }
  }

  window.__PAUSE_FLOAT_CHAT = function (p) {
    if (!p || !p.text) return;
    if (document.body.getAttribute('data-room') === 'asmr') return;
    spawnFloat(p);
  };

  /* ═══════════ 2. 위/아래 스와이프 도넛 ═══════════ */
  var sw = { on: false, y: 0, x: 0, moved: 0, id: null };
  function isAsmr() {
    var b = $('asmrRoom');
    return !!(b && !b.hidden);
  }

  /* 도넛은 '지금 피우고 있는 상태'에서만 나간다 —
     불이 안 붙었거나, 다 탔거나, 떨어뜨렸거나, 전면 시트가 열려 있으면 발사하지 않는다. */
  var BLOCK_SEL = '.sheet.open,.pack.open,.cart.open,.oil.open,.share-modal.on,' +
    '.stay-modal.open,.fin-card.on,.melon-modal.on,.mix-sheet.open,.waxpick:not([hidden])';
  function puffState() {
    try { return (window.__pausePuffProto && window.__pausePuffProto.state()) || null; } catch (e) { return null; }
  }
  function overlayOpen() {
    try { return !!document.querySelector(BLOCK_SEL); } catch (e) { return false; }
  }
  function donutGate() {
    var s = puffState();
    if (isAsmr()) return { ok: false, msg: '' };                       // ASMR방에서는 담배 연기 자체가 없다
    if (!s || !s.mode) return { ok: false, msg: '' };                 // 상태를 모르면 아무것도 내보내지 않는다
    if (s.mode === 'cig') {
      if (s.dropped) return { ok: false, msg: '떨어진 담배를 먼저 주워줘 🫳' };
      if (!s.lit) return { ok: false, msg: '먼저 담배에 불을 붙여봐 🔥' };
      if (!(s.remain > 0)) return { ok: false, msg: '다 탔어! 📦 새 개비부터' };
    } else if (!(s.remain > 0)) {
      return { ok: false, msg: s.mode === 'vape' ? '액상 다 썼어 · 새 포드부터 🧊' : '한 대 끝 · 새 카트리지부터 🌿' };
    }
    if (overlayOpen()) return { ok: false, msg: '' };
    return { ok: true, msg: '' };
  }
  function ring(opts, msg) {
    if (typeof window.__1MIN_RING !== 'function') return;
    window.__1MIN_RING(opts);
    var c = $('toast');
    if (c) {
      c.textContent = msg;
      c.className = 'toast show';
      clearTimeout(window.__ringToastT);
      window.__ringToastT = setTimeout(function () { c.className = 'toast'; }, 1400);
    }
  }
  function emitByDrag(dy) {
    if (Math.abs(dy) < 26) return;
    var gate = donutGate();
    if (!gate.ok) {
      if (gate.msg) {
        var t = $('toast');
        if (t) {
          t.textContent = gate.msg;
          t.className = 'toast show';
          clearTimeout(window.__ringToastT);
          window.__ringToastT = setTimeout(function () { t.className = 'toast'; }, 1700);
        }
      }
      return;
    }
    if (dy > 0) {
      // 위 → 아래 : 작고 빠른 도넛
      ring({ sm: .60, grow: 56, rise: 1.95, slow: .78, fast: 1 }, '휙— 작고 빠른 도넛! ⭕');
    } else {
      // 아래 → 위 : 크고 천천한 도넛
      ring({ sm: 1.42, grow: 168, rise: .58, slow: 1.55, fast: 0 }, '푸우— 크고 느린 도넛! ⭕');
    }
  }
  function bindSwipe() {
    var stage = $('stage');
    if (!stage) return;
    stage.addEventListener('pointerdown', function (e) {
      if (isAsmr()) return;
      sw.on = true; sw.id = e.pointerId; sw.y = e.clientY; sw.x = e.clientX; sw.moved = 0;
    }, { passive: true });
    stage.addEventListener('pointermove', function (e) {
      if (!sw.on || e.pointerId !== sw.id) return;
      sw.moved = Math.max(sw.moved, Math.abs(e.clientY - sw.y));
    }, { passive: true });
    function end(e) {
      if (!sw.on || (e && e.pointerId !== sw.id)) return;
      sw.on = false;
      if (isAsmr()) return;
      var dy = (e && e.clientY != null ? e.clientY : sw.y) - sw.y;
      if (sw.moved >= 26) emitByDrag(dy);
    }
    stage.addEventListener('pointerup', end, { passive: true });
    stage.addEventListener('pointercancel', end, { passive: true });

    // 도넛 연기 버튼에서도 같은 스와이프
    var rb = $('ringBtn');
    if (rb) {
      var bs = { on: false, y: 0, id: null };
      rb.addEventListener('pointerdown', function (e) {
        bs.on = true; bs.y = e.clientY; bs.id = e.pointerId;
      }, { passive: true });
      rb.addEventListener('pointerup', function (e) {
        if (!bs.on) return;
        bs.on = false;
        var dy = e.clientY - bs.y;
        if (Math.abs(dy) >= 24) emitByDrag(dy);
      }, { passive: true });
    }

    // 안내 문구
    var acts = document.querySelector('.extra-acts');
    if (acts && !document.getElementById('ringHint')) {
      var h = document.createElement('div');
      h.id = 'ringHint';
      h.className = 'ring-hint';
      h.textContent = '⭕ 위→아래: 작고 빠른 도넛 · 아래→위: 크고 느린 도넛';
      acts.parentNode.insertBefore(h, acts.nextSibling);
    }
  }

  /* ═══════════ 3. 메로나 확인 팝업 ═══════════ */
  var MELON_URL = 'https://qr.kakaopay.com/Ej8t8VvIp';
  function openMelona(fn) {
    var dlg = document.createElement('div');
    dlg.className = 'melon-modal';
    dlg.innerHTML =
      '<div class="mm-card" role="dialog" aria-modal="true" aria-labelledby="mmTitle">' +
      '<div class="mm-emoji">🍈</div>' +
      '<p class="mm-q" id="mmTitle">만들면서 고생한 후임에게<br>메로나 하나 건네시겠습니까?</p>' +
      '<div class="mm-acts">' +
      '<button type="button" class="mm-no">아니요</button>' +
      '<button type="button" class="mm-yes">네</button>' +
      '</div></div>';
    document.getElementById('app').appendChild(dlg);
    requestAnimationFrame(function () { dlg.classList.add('on'); });

    function close() {
      dlg.classList.remove('on');
      setTimeout(function () { if (dlg.parentNode) dlg.parentNode.removeChild(dlg); }, 240);
    }
    dlg.querySelector('.mm-no').addEventListener('click', function () {
      close();
      var t = $('toast');
      if (t) {
        t.textContent = '다음에 하나 부탁드립니다! 😊';
        t.className = 'toast show';
        clearTimeout(window.__melonToastT);
        window.__melonToastT = setTimeout(function () { t.className = 'toast'; }, 2000);
      }
    });
    dlg.querySelector('.mm-yes').addEventListener('click', function () {
      close();
      if (fn) fn();
      window.open(MELON_URL, '_blank', 'noopener');
    });
    dlg.addEventListener('click', function (e) { if (e.target === dlg) close(); });
  }

  function bindMelona() {
    var a = $('melonBtn');
    if (!a) return;
    a.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopImmediatePropagation();
      openMelona(function () {
        var hook = window.__PAUSE_MELONA_RECORD;
        if (typeof hook === 'function') hook();
      });
    }, true);
  }

  function boot() {
    buildLayer();
    bindSwipe();
    bindMelona();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
