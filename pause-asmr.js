/* ─────────────────────────────────────────────────────────────
   1분 휴식 · 1MIN — 🎧 ASMR방
   🫧 왁뿌볼(깨기·속 만지기)  ·  🍯 꿀/슬라임 누르기
   · 상단 휴식 타이머(⏱️ → ✨ 1분 휴식 중)
   · 방 전환 [🚬 담배방] / [🎧 ASMR방]
   사운드는 전부 자체 합성한 asmr_*.mp3 를 <audio> 풀로 재생합니다.
   ───────────────────────────────────────────────────────────── */
(function () {
  'use strict';

  function $(id) { return document.getElementById(id); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function TAU() { return Math.PI * 2; }
  function angDiff(a, b) {
    var d = (a - b + Math.PI) % (Math.PI * 2);
    if (d < 0) d += Math.PI * 2;
    return d - Math.PI;
  }
  function store(k, v) { try { localStorage.setItem('1min.' + k, String(v)); } catch (e) {} }
  function load(k, d) { try { var v = localStorage.getItem('1min.' + k); return v == null ? d : v; } catch (e) { return d; } }
  function haptic(p) { try { if (navigator.vibrate) navigator.vibrate(p); } catch (e) {} }

  /* ── 사운드 풀 ─────────────────────────────────────────────
     iOS/Safari 는 AudioContext 없이 <audio> 만으로도 즉시 재생되므로
     짧은 타격음은 3~4개짜리 풀에 번갈아 넣어 끊김을 없앤다. */
  var SFX = {
    waxPress:  ['asmr_wax_press.mp3', .40, 3],
    waxTick:   ['asmr_wax_tick.mp3', .52, 3],
    waxTick2:  ['asmr_wax_tick2.mp3', .50, 3],
    waxCrack:  ['asmr_wax_crack.mp3', .56, 3],
    waxCrack2: ['asmr_wax_crack2.mp3', .56, 3],
    waxBreak:  ['asmr_wax_break.mp3', .62, 2],
    waxBreak2: ['asmr_wax_break2.mp3', .62, 2],
    waxSquish: ['asmr_wax_squish.mp3', .50, 3],
    waxNew:    ['asmr_wax_new.mp3', .5, 2],
    fillCandy: ['asmr_fill_candy.mp3', .62, 2],
    fillHoney: ['asmr_fill_honey.mp3', .6, 2],
    fillSlime: ['asmr_fill_slime.mp3', .6, 2],
    fillStars: ['asmr_fill_stars.mp3', .55, 2],
    innerCandy: ['asmr_inner_candy.mp3', .5, 3],
    innerStars: ['asmr_inner_stars.mp3', .48, 3],
    crunchBerry: ['asmr_crunch_berry.mp3', .55, 3],
    wrapCrackle: ['asmr_wrap_crackle.mp3', .45, 3],
    wrapTear:  ['asmr_wrap_tear.mp3', .52, 2],
    slimePress: ['asmr_slime_press.mp3', .55, 3],
    slimePress2: ['asmr_slime_press2.mp3', .55, 3],
    slimeStretch: ['asmr_slime_stretch.mp3', .48, 2],
    bubble:    ['asmr_bubble_pop.mp3', .5, 3],
    bubble2:   ['asmr_bubble_pop2.mp3', .5, 3],
    sticky:    ['asmr_slime_sticky.mp3', .5, 3],
    metalClick: ['asmr_metal_click.mp3', .6, 3],
    /* 🫧 뽁뽁이 · ⌨️ 기계식 키보드 (100% 자체 합성 · 피크 -7dBFS 이하 · 클리핑 0%) */
    bubblePop1: ['asmr_bubble_1.mp3', .52, 4],
    bubblePop2: ['asmr_bubble_2.mp3', .52, 4],
    bubblePop3: ['asmr_bubble_3.mp3', .52, 4],
    bubbleSheet: ['asmr_bubble_sheet.mp3', .46, 2],
    keyBlue1: ['asmr_key_blue_1.mp3', .50, 4],
    keyBlue2: ['asmr_key_blue_2.mp3', .50, 4],
    keyRed1: ['asmr_key_red_1.mp3', .50, 4],
    keyRed2: ['asmr_key_red_2.mp3', .50, 4],
    keyBrown1: ['asmr_key_brown_1.mp3', .50, 4],
    keyBrown2: ['asmr_key_brown_2.mp3', .50, 4],
    keyUp: ['asmr_key_up.mp3', .40, 3]
  };
  /* 음원 길이(초) — 겹친 발음 수를 세어 총 음압이 커지지 않게 하는 데 쓴다 */
  var DUR = {
    waxPress: .20, waxTick: .075, waxTick2: .075, waxCrack: .17, waxCrack2: .17,
    waxBreak: .50, waxBreak2: .50, waxSquish: .26, waxNew: .45,
    fillCandy: .30, fillHoney: .30, fillSlime: .30, fillStars: .30,
    innerCandy: .30, innerStars: .30, crunchBerry: .30,
    wrapCrackle: .34, wrapTear: .38,
    slimePress: .30, slimePress2: .30, slimeStretch: .34, bubble: .18, bubble2: .18, sticky: .30,
    metalClick: .12,
    bubblePop1: .085, bubblePop2: .085, bubblePop3: .085, bubbleSheet: .46,
    keyBlue1: .085, keyBlue2: .085, keyRed1: .105, keyRed2: .105,
    keyBrown1: .095, keyBrown2: .095, keyUp: .055
  };
  /* 같은 계열이 85ms 간격으로 쏟아지면 소리가 포개져 커진다 — 계열별 발음 수를 제한 */
  var FAM = {
    waxPress: 'wax', waxTick: 'wax', waxTick2: 'wax', waxCrack: 'wax', waxCrack2: 'wax',
    waxBreak: 'wax', waxBreak2: 'wax', waxSquish: 'wax', waxNew: 'wax',
    innerCandy: 'inner', innerStars: 'inner', crunchBerry: 'inner',
    fillCandy: 'inner', fillHoney: 'inner', fillSlime: 'inner', fillStars: 'inner',
    wrapCrackle: 'wrap', wrapTear: 'wrap',
    slimePress: 'slime', slimePress2: 'slime', slimeStretch: 'slime', sticky: 'slime',
    bubble: 'slime', bubble2: 'slime',
    bubblePop1: 'pop', bubblePop2: 'pop', bubblePop3: 'pop', bubbleSheet: 'pop',
    keyBlue1: 'key', keyBlue2: 'key', keyRed1: 'key', keyRed2: 'key',
    keyBrown1: 'key', keyBrown2: 'key', keyUp: 'keyup'
  };
  var voiceEnd = {};
  var PRELOAD = {
    wax: ['asmr_wax_tick.mp3', 'asmr_wax_tick2.mp3', 'asmr_wax_crack.mp3', 'asmr_wax_crack2.mp3',
          'asmr_wax_break.mp3', 'asmr_wax_break2.mp3', 'asmr_wax_press.mp3', 'asmr_wax_squish.mp3',
          'asmr_wrap_crackle.mp3', 'asmr_wrap_tear.mp3', 'asmr_inner_candy.mp3', 'asmr_inner_stars.mp3'],
    slime: ['asmr_slime_press.mp3', 'asmr_slime_press2.mp3', 'asmr_slime_sticky.mp3', 'asmr_slime_stretch.mp3',
            'asmr_bubble_pop.mp3', 'asmr_bubble_pop2.mp3', 'asmr_crunch_berry.mp3'],
    bubble: ['asmr_bubble_1.mp3', 'asmr_bubble_2.mp3', 'asmr_bubble_3.mp3', 'asmr_bubble_sheet.mp3'],
    keys: ['asmr_key_blue_1.mp3', 'asmr_key_blue_2.mp3', 'asmr_key_red_1.mp3', 'asmr_key_red_2.mp3',
           'asmr_key_brown_1.mp3', 'asmr_key_brown_2.mp3', 'asmr_key_up.mp3']
  };
  function preloadMode(m) {
    try { if (window.PauseAudio && PauseAudio.preload) PauseAudio.preload(PRELOAD[m] || PRELOAD.wax); } catch (e) {}
  }
  var pools = {}, poolIdx = {}, poolsReady = false, unlocked = false, masterMuted = false;
  var hasWA = !!(window.PauseAudio && window.PauseAudio.play);

  /* 폴백(오디오 엔진이 없는 앱 웹뷰)에서만 쓰는 <audio> 풀 — 그때도 쓰는 키만 만든다 */
  function ensurePool(key) {
    if (pools[key]) return pools[key];
    var d = SFX[key];
    if (!d) return [];
    var arr = [];
    for (var i = 0; i < d[2]; i++) {
      try {
        var a = new Audio();
        a.preload = 'auto';
        a.src = d[0];
        a.volume = d[1];
        a.setAttribute('playsinline', '');
        a.style.display = 'none';
        document.body.appendChild(a);
        try { a.load(); } catch (e) {}
        arr.push(a);
      } catch (e) {}
    }
    pools[key] = arr;
    poolIdx[key] = 0;
    return arr;
  }

  function buildAudio() {
    if (poolsReady) return;
    poolsReady = true;
    Object.keys(SFX).forEach(function (k) { ensurePool(k); });
  }

  function play(key, vol, rate) {
    if (masterMuted) return;
    var d = SFX[key];
    if (!d) return;
    var vmul = (window.__1MIN_V ? window.__1MIN_V.sfx : 1);
    if (!(vmul > 0.001)) return;            // 효과음 0% — iOS 에서도 확실히 무음
    var v = clamp((vol == null ? d[1] : vol) * vmul, 0, 1);
    var r = rate || (0.94 + Math.random() * 0.12);

    /* 겹친 발음 — 4개를 넘으면 버리고, 겹친 만큼 음량을 나눈다 */
    var fam = FAM[key];
    if (fam) {
      var now = performance.now() / 1000;
      var a2 = voiceEnd[fam] || (voiceEnd[fam] = []), k;
      for (k = a2.length - 1; k >= 0; k--) { if (a2[k] <= now) a2.splice(k, 1); }
      var n = a2.length;
      if (n >= 3) return;
      v *= 1 / (1 + 0.34 * n);
      a2.push(now + (DUR[key] || .2) / (r || 1));
    }

    if (hasWA && PauseAudio.ready(d[0]) && PauseAudio.play(d[0], v, r)) return;

    var arr = pools[key] || ensurePool(key);
    if (!arr || !arr.length) return;
    var a = arr[poolIdx[key] % arr.length];
    poolIdx[key]++;
    try {
      a.muted = false;
      a.pause();
      a.currentTime = 0;
      a.volume = v;
      a.playbackRate = r;
      var p = a.play();
      if (p && p.catch) p.catch(function () {});
    } catch (e) {}
  }

  function unlockAudio() {
    if (unlocked) return;
    unlocked = true;
    if (!poolsReady) return;             // WebAudio 엔진이 있으면 미리 재생할 필요 없음
    Object.keys(pools).forEach(function (k) {
      pools[k].forEach(function (a) {
        try {
          var v = a.volume;
          a.muted = true;
          var p = a.play();
          var back = function () { try { a.pause(); a.currentTime = 0; a.muted = false; a.volume = v; } catch (e) { a.muted = false; } };
          if (p && p.then) p.then(back).catch(function () { try { a.muted = false; } catch (e) {} });
          else setTimeout(back, 40);
        } catch (e) {}
      });
    });
  }

  /* ── 토스트 ───────────────────────────────────────────── */
  var toastTimer = null;
  function toast(msg, ms) {
    var t = $('toast');
    if (!t) return;
    t.textContent = msg;
    t.className = 'toast show';
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.className = 'toast'; }, ms || 1900);
  }

  /* ── 휴식 타이머 ──────────────────────────────────────── */
  var REST = (function () {
    var started = Date.now(), el = null, iv = null, done = false, offset = 0;
    function fmt(sec) {
      var h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = Math.floor(sec % 60);
      function p(n) { return (n < 10 ? '0' : '') + n; }
      return h > 0 ? h + ':' + p(m) + ':' + p(s) : p(m) + ':' + p(s);
    }
    function render() {
      if (!el) return;
      var sec = Math.max(0, Math.floor((Date.now() - started + offset) / 1000));
      if (sec >= 60) {
        el.textContent = '✨ 1분 휴식 중 ' + fmt(sec);
        el.classList.add('done');
        el.title = '1분 휴식을 채웠어요 · 여기 머문 시간 ' + fmt(sec);
      } else {
        el.textContent = '⏱️ ' + fmt(sec);
        el.classList.remove('done');
        el.title = '이 사이트에 머문 시간';
      }
    }
    function tick() {
      render();
      var sec = Math.floor((Date.now() - started + offset) / 1000);
      if (!done && sec >= 60) {
        done = true;
        toast('✨ 1분 휴식 완료 — 잠깐 숨 고르기 성공!', 2600);
      }
    }
    function start() {
      el = $('restTimer');
      if (!el || iv) return;
      render();
      iv = setInterval(tick, 1000);
    }
    return {
      start: start,
      render: render,
      set: function (sec) { offset = sec * 1000 - (Date.now() - started); done = sec >= 60; render(); },
      seconds: function () { return Math.floor((Date.now() - started + offset) / 1000); }
    };
  })();

  /* ── 화면 · 모드 상태 ─────────────────────────────────── */
  var room = 'smoke';        // 'smoke' | 'asmr'
  var mode = load('asmr.mode', 'wax');
  if (['wax', 'slime', 'bubble', 'keys'].indexOf(mode) < 0) mode = 'wax';
  var picks = {
    wax: clamp(parseInt(load('asmr.wax', '0'), 10) || 0, 0, 8),
    slime: clamp(parseInt(load('asmr.slime', '0'), 10) || 0, 0, 3),
    bubble: clamp(parseInt(load('asmr.bubble', '0'), 10) || 0, 0, 2),
    keys: clamp(parseInt(load('asmr.keys', '0'), 10) || 0, 0, 2)
  };
  var fillPick = load('asmr.fill', 'auto');
  if (['auto', 'candy', 'honey', 'slime', 'stars'].indexOf(fillPick) < 0) fillPick = 'auto';
  var app = $('app'), stageBox = $('asmrStage'), cv = $('asmrCanvas');
  var ctx = cv ? cv.getContext('2d') : null;
  var cw = 360, ch = 420, dpr = 1, running = false, lastT = 0, frameId = 0;

  var ITEMS = {
    wax: [
      { n: '꿀 왁뿌볼', e: '🍯', id: 'honey' },
      { n: '청사과', e: '🍏', id: 'apple' },
      { n: '레인보우 솜사탕', e: '🌈', id: 'rainbow' },
      { n: '계란후라이', e: '🍳', id: 'egg' },
      { n: '딸기 하트', e: '🍓', id: 'strawberry' },
      { n: '오로라 펄', e: '🌌', id: 'aurora' },
      { n: '곰돌이 도넛', e: '🍩', id: 'donut_bear' },
      { n: '냥이 도넛', e: '🍩', id: 'donut_cat' },
      { n: '토끼 도넛', e: '🍩', id: 'donut_rabbit' }
    ],
    bubble: [
      { n: '기본 뽁뽁이', e: '🫧', id: 'classic' },
      { n: '왕뽁뽁이', e: '🫧', id: 'big' },
      { n: '잔뽁뽁이', e: '🫧', id: 'mini' }
    ],
    keys: [
      { n: '청축 (딸깍)', e: '⌨️', id: 'blue' },
      { n: '적축 (도각)', e: '⌨️', id: 'red' },
      { n: '갈축 (도톡)', e: '⌨️', id: 'brown' }
    ],
    slime: [
      { n: '황금 생꿀', e: '🍯', id: 'honey' },
      { n: '딸기 크런치', e: '🍓', id: 'berry' },
      { n: '샤베트 슬라임', e: '❄️', id: 'sorbet' },
      { n: '투명 기포 슬라임', e: '🫧', id: 'clear' }
    ]
  };

  /* 왁뿌볼 속 내용물 — 고르거나 랜덤으로 */
  var FILLERS = [
    { id: 'auto', e: '🎲', n: '랜덤' },
    { id: 'candy', e: '🍬', n: '캔디/참', inner: ['#fffdfa', '#ffe6ef', '#ffb3cc'],
      splash: ['#ff5c9a', '#ffd166', '#6be2a5', '#68c7ff', '#c08cff', '#ffffff'], sfx: 'fillCandy' },
    { id: 'honey', e: '🍯', n: '꿀', inner: ['#fff4cb', '#f4b52c', '#9c5c03'],
      splash: ['#ffd24d', '#ffb01f', '#ffe9a3'], sfx: 'fillHoney' },
    { id: 'slime', e: '🫧', n: '슬라임', inner: ['#e9fff6', '#8fe9c8', '#3f9c85'],
      splash: ['#8ff0c8', '#54d6a4', '#d9fff1'], sfx: 'fillSlime' },
    { id: 'stars', e: '⭐', n: '별 구슬', inner: ['#2a3566', '#1b2450', '#0b1026'],
      splash: ['#fff2a8', '#ffd84d', '#fffbe8'], sfx: 'fillStars' }
  ];

  /* ── 캔버스 준비 ──────────────────────────────────────── */
  function resize() {
    if (!cv || !stageBox) return;
    var r = stageBox.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return;
    dpr = Math.min(window.devicePixelRatio || 1, 2.2);
    cw = r.width;
    ch = r.height;
    cv.width = Math.round(cw * dpr);
    cv.height = Math.round(ch * dpr);
    cv.style.width = cw + 'px';
    cv.style.height = ch + 'px';
    if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    WAX.layout(); SLIME.layout(); BUBBLE.layout(); KEYS.layout();
  }

  /* ── 공용 그리기 도구 ─────────────────────────────────── */
  function polyPath(c, pts, close) {
    c.beginPath();
    for (var i = 0; i < pts.length; i++) {
      if (i === 0) c.moveTo(pts[i][0], pts[i][1]);
      else c.lineTo(pts[i][0], pts[i][1]);
    }
    if (close !== false) c.closePath();
  }
  function roundRect(c, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }
  function softShadow(c, x, y, rx, ry, a) {
    var g = c.createRadialGradient(x, y, 0, x, y, rx);
    g.addColorStop(0, 'rgba(0,0,0,' + (a || .34) + ')');
    g.addColorStop(.55, 'rgba(0,0,0,' + (a || .34) * .45 + ')');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.save();
    c.translate(x, y);
    c.scale(1, ry / rx);
    c.fillStyle = g;
    c.beginPath();
    c.arc(0, 0, rx, 0, TAU());
    c.fill();
    c.restore();
  }


  /* ═══════════════════════════════════════════════════════
     🫧 왁뿌볼 — 불투명 왁스 껍질 · 비닐을 문질러 벗기기
     · 껍질을 격자 조각으로 나눠, 누른 자리의 조각이 금이 가고 뜯겨 나가며
       속 말랑이가 그 틈으로 봉긋— 하고 올라온다. 왁스가 다 떨어지면
       깨지는 소리는 완전히 멈추고 속 재료의 눌림 소리만 남는다.
     ═══════════════════════════════════════════════════════ */
  var WAX = (function () {
    var TYPES = {
      honey: {
        shell: ['#fdf8ea', '#eed7a8', '#a98448'], rim: '#fff8dd',
        spot: 'rgba(255,250,222,.55)', gloss: .5,
        inner: { hi: '#f4dfae', mid: '#c58c3c', lo: '#6f4416' }
      },
      apple: {
        shell: ['#f7fbe8', '#c6dc9e', '#6f8a4a'], rim: '#e9ffcf',
        spot: 'rgba(240,255,214,.55)', gloss: .52,
        inner: { hi: '#e7f0cc', mid: '#9ab264', lo: '#4e612e' }
      },
      rainbow: {
        shell: ['#fbf1f8', '#dad4ee', '#8f84b4'], rim: '#fff6ff',
        spot: 'rgba(255,255,255,.5)', gloss: .54, iri: true,
        inner: { hi: '#f8e9f2', mid: '#d5a9c4', lo: '#8a6b81' }
      },
      egg: {
        shell: ['#fffdf6', '#f4ead6', '#c0b298'], rim: '#ffffff',
        spot: 'rgba(255,255,255,.8)', gloss: .58,
        inner: { hi: '#fff4dc', mid: '#e6c583', lo: '#96722f' }
      },
      strawberry: {
        shell: ['#fdf0f2', '#f0c2cc', '#ab6678'], rim: '#ffd9e2',
        spot: 'rgba(255,240,245,.6)', gloss: .55,
        inner: { hi: '#ffdddd', mid: '#d1798a', lo: '#7d3f4b' }
      },
      aurora: {
        shell: ['#eefafa', '#bcd4e0', '#69849a'], rim: '#ddffff',
        spot: 'rgba(228,255,255,.55)', gloss: .56, iri: true,
        inner: { hi: '#e3f1f3', mid: '#96bcc8', lo: '#4d6b78' }
      },
      donut_bear: {
        shell: ['#fdf7f2', '#f0cdd8', '#b0838f'], rim: '#fff8fc',
        donut: 'bear', glaze: '#f6cbd9', glazeHi: '#fff0f5', gloss: .5,
        inner: { hi: '#ffe4d2', mid: '#e7b595', lo: '#9c6f52' }
      },
      donut_cat: {
        shell: ['#f7fbfd', '#d8e8f2', '#8fa4b0'], rim: '#f7fcff',
        donut: 'cat', glaze: '#c6dfee', glazeHi: '#eef8ff', gloss: .52,
        inner: { hi: '#eef6f9', mid: '#bcd4e0', lo: '#7d94a1' }
      },
      donut_rabbit: {
        shell: ['#fffcf5', '#efe2c8', '#b6a077'], rim: '#fffdf6',
        donut: 'rabbit', glaze: '#efdcb6', glazeHi: '#fff7e4', gloss: .5,
        inner: { hi: '#fff0d8', mid: '#dcbe8c', lo: '#97784c' }
      }
    };

    /* 속 재료 — 색과 소리가 확실히 다르다 */
    var FILL_STYLE = {
      candy: {
        base: ['#ffe9dc', '#ffc7d4', '#a9657b'], hi: '#fff1e6', mid: '#ffd2dc', lo: '#a96b7f',
        press: 'innerCandy', burst: 'fillCandy', wet: .28, kind: 'candy'
      },
      honey: {
        base: ['#ffe9a3', '#f0a81c', '#8d4d03'], hi: '#fff3bd', mid: '#f4b62a', lo: '#9a5504',
        press: 'slimePress', burst: 'fillHoney', wet: 1, kind: 'honey'
      },
      slime: {
        base: ['#eafff6', '#93ecc9', '#3f9c85'], hi: '#f2fffa', mid: '#a4f0d2', lo: '#4aa88c',
        press: 'bubble', burst: 'fillSlime', wet: .92, kind: 'slime'
      },
      stars: {
        base: ['#565a8c', '#2a2c4e', '#14152b'], hi: '#8b90bf', mid: '#565a8c', lo: '#2a2c4e',
        press: 'innerStars', burst: 'fillStars', wet: .35, kind: 'stars'
      }
    };

    var S = {
      type: 'honey', fill: 'honey', seed: 1, holeF: 0,
      tiles: [], remaining: 1, gone: 0, total: 0,
      cracks: [], lifted: [], frags: [], crumbs: [], splash: [], rings: [],
      dent: null, ptr: null, hold: 0, lastSnd: 0, lastCrack: 0,
      wrap: 1, peel: 0, peelPts: [], peelT: 0, wrapFade: 1, peelSnd: 0,
      stress: 0, broken: false, birth: 0, sndWax: 0,
      innerOff: new Float32Array(72), innerVel: new Float32Array(72),
      bulge: 0, bulgeT: 0, bulgeAt: { x: 0, y: 0 }, drips: [], drops: [], sparkle: []
    };
    var cx = 0, cy = 0, R = 100;
    var shCv = null, sctx = null, wrCv = null, wctx = null, matCv = null, mctx = null, shdCv = null, shctx = null;

    function type() { return TYPES[S.type] || TYPES.honey; }
    function isDonut() { return !!type().donut; }

    function fillDef(id) {
      for (var i = 1; i < FILLERS.length; i++) if (FILLERS[i].id === id) return FILLERS[i];
      return FILLERS[2];
    }
    function resolveFill() {
      if (fillPick !== 'auto') return fillPick;
      return FILLERS[1 + Math.floor(Math.random() * 4)].id;
    }
    function curFill() { return fillDef(S.fill); }
    /* 속 색은 왁뿌볼 종류가 정한다 — 재료 종류(사탕·꿀·슬라임·별)는 질감·소리만 */
    function fs() { return S.fsv || FILL_STYLE[S.fill] || FILL_STYLE.slime; }
    function resolveFS() {
      var f0 = FILL_STYLE[S.fill] || FILL_STYLE.slime;
      var pal = (TYPES[S.type] || TYPES.honey).inner || null;
      if (!pal || f0.kind === 'stars') { S.fsv = f0; return; }
      S.fsv = {
        base: [pal.hi, pal.mid, pal.lo], hi: pal.hi, mid: pal.mid, lo: pal.lo,
        press: f0.press, burst: f0.burst, wet: f0.wet, kind: f0.kind
      };
    }

    /* ── 귀 실루엣 (본체와 한 덩어리로 융합) ─────────────── */
    function polyEllipse(cx0, cy0, rx, ry, rot) {
      var out = [], n = 40, co = Math.cos(rot || 0), si = Math.sin(rot || 0);
      for (var i = 0; i < n; i++) {
        var a = i / n * TAU();
        var x = Math.cos(a) * rx, y = Math.sin(a) * ry;
        out.push([cx0 + x * co - y * si, cy0 + x * si + y * co]);
      }
      return out;
    }
    /* ── 귀 — 본체 원 위에 솟아오른 부드러운 융기(같은 몰드) ── */
    function earDefs() {
      var d = type().donut, out = [], s;
      var PI = Math.PI, top = -PI / 2;
      if (d === 'bear') {
        for (s = -1; s <= 1; s += 2) out.push({ th: top + s * .60, sp: .52, h: .30, pw: .95 });
      } else if (d === 'cat') {
        for (s = -1; s <= 1; s += 2) out.push({ th: top + s * .54, sp: .36, h: .42, pw: 1.55 });
      } else if (d === 'rabbit') {
        for (s = -1; s <= 1; s += 2) out.push({ th: top + s * .50, sp: .34, h: .44, pw: 1.0 });
      }
      for (var i = 0; i < out.length; i++) {
        var e = out[i];
        var dc = 1 + e.h * .45;
        e.bx = Math.cos(e.th) * dc;
        e.by = Math.sin(e.th) * dc;
        e.br = e.h * 1.55;
        e.ux = Math.cos(e.th); e.uy = Math.sin(e.th);
      }
      return out;
    }
    /* 방향 a 에서 귀가 솟은 높이 (0 이면 본체 원) */
    function earRise(a, e) {
      var u = angDiff(a, e.th) / e.sp;
      if (u <= -1 || u >= 1) return 0;
      var v = Math.cos(u * Math.PI * .5);
      return e.h * Math.pow(v, e.pw);
    }
    function smax(x, y, w) {
      var d = x - y;
      return .5 * (x + y + Math.sqrt(d * d + w * w));
    }
    var SIL = null, SILN = 360;
    function buildSil() {
      if (!SIL || SIL.length !== SILN) SIL = new Float32Array(SILN);
      var ears = earDefs(), d = type().donut;
      for (var i = 0; i < SILN; i++) {
        var a = -Math.PI + (i + .5) / SILN * TAU();
        var r;
        if (S.type === 'strawberry') {
          r = 1 + .10 * Math.sin(a) - .19 * Math.exp(-Math.pow(angDiff(a, -Math.PI / 2) / .42, 2))
            + .09 * Math.exp(-Math.pow(angDiff(a, Math.PI / 2) / .40, 2));
        } else if (S.type === 'egg') r = 1 + .045 * Math.sin(a * 3 + 1.2) + .03 * Math.sin(a * 5 - .7);
        else if (S.type === 'rainbow') r = 1 + .018 * Math.sin(a * 4 + S.seed);
        else if (d) r = 1;
        else r = 1 + .010 * Math.sin(a * 3 + S.seed * .7);
        for (var e = 0; e < ears.length; e++) {
          var rise = earRise(a, ears[e]);
          if (rise > 0) r = Math.max(r, 1 + rise);
        }
        SIL[i] = r;
      }
    }
    function sil(a) {
      if (!SIL) buildSil();
      var f = (a + Math.PI) / TAU() * SILN - .5;
      f = f % SILN; if (f < 0) f += SILN;
      var i0 = f | 0, i1 = (i0 + 1) % SILN, t = f - i0;
      return SIL[i0] + (SIL[i1] - SIL[i0]) * t;
    }
    function shape(a) {
      var r = sil(a);
      // 누르는 동안 왁스가 눌린 쪽으로 꺼지고, 반대쪽이 밀려 올라온다
      if (S.dent) {
        var dk = 1 - S.dent.t / S.dent.life;
        if (dk > 0) {
          var da = Math.atan2(S.dent.y, S.dent.x);
          var amt = (S.dent.deep ? .030 : .017) * dk * r;
          r -= amt * Math.exp(-Math.pow(angDiff(a, da) / .50, 2));
          r += amt * .55 * Math.exp(-Math.pow(angDiff(a, da + Math.PI) / .85, 2));
        }
      }
      return r;
    }
    function radiusAt(a) { return R * shape(a); }

    /* ── 껍질 조각(타일) 만들기 ─────────────────────────── */
    /* ── 껍질 조각(셀) 만들기 ───────────────────────────── */
    function rndSeed(k) {
      var x = Math.sin(k * 127.1 + S.seed * 43.7) * 43758.5453;
      return x - Math.floor(x);
    }

    /* 반평면 클리핑: a 에 더 가까운 쪽만 남긴다 */
    function clipSeed(poly, ax, ay, bx, by) {
      var dx = bx - ax, dy = by - ay;
      var c = (bx * bx + by * by) - (ax * ax + ay * ay);
      var f = function (p) { return 2 * (p[0] * dx + p[1] * dy) - c; };
      var out = [], n = poly.length;
      for (var i = 0; i < n; i++) {
        var p = poly[i], q = poly[(i + 1) % n];
        var fp = f(p), fq = f(q);
        var inP = fp <= 0, inQ = fq <= 0;
        if (inP) out.push(p);
        if (inP !== inQ) {
          var t = fp / (fp - fq);
          out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
        }
      }
      return out;
    }

    /* 변 (a,b) 바깥쪽 반평면만 남긴다 — 볼록 구멍(도넛)을 파낼 때 */
    function clipOutside(poly, a, b) {
      var mx = (a[0] + b[0]) * .5, my = (a[1] + b[1]) * .5;
      var L = Math.hypot(mx, my) || 1;
      var nx = mx / L, ny = my / L;
      var out = [], n = poly.length;
      var f = function (p) { return (p[0] - mx) * nx + (p[1] - my) * ny; };
      for (var i = 0; i < n; i++) {
        var p = poly[i], q = poly[(i + 1) % n];
        var fp = f(p), fq = f(q);
        if (fp >= 0) out.push(p);
        if ((fp >= 0) !== (fq >= 0)) {
          var t = fp / (fp - fq);
          out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
        }
      }
      return out;
    }
    function wobble(a, b) {
      // 이웃 조각이 같은 점을 계산하도록 방향을 정규화한다
      var swapped = (a[0] > b[0]) || (a[0] === b[0] && a[1] > b[1]);
      var p = swapped ? b : a, q = swapped ? a : b;
      var len = Math.hypot(q[0] - p[0], q[1] - p[1]);
      if (len < .010) return null;
      var mx = (p[0] + q[0]) * .5, my = (p[1] + q[1]) * .5;
      var kx = Math.round(mx * 977), ky = Math.round(my * 977);
      var h = Math.sin(kx * 12.9898 + ky * 78.233) * 43758.5453;
      h = h - Math.floor(h);
      var amp = Math.min(len * .20, .019) * (h - .5) * 2;
      var nx = -(q[1] - p[1]) / len, ny = (q[0] - p[0]) / len;
      return [mx + nx * amp, my + ny * amp];
    }

    function polyWob(poly) {
      var out = [];
      for (var i = 0; i < poly.length; i++) {
        var a = poly[i], b = poly[(i + 1) % poly.length];
        out.push(a);
        var w = wobble(a, b);
        if (w) out.push(w);
      }
      return out;
    }

    function buildTiles() {
      var hf = S.holeF;
      var N = 64;
      var seeds = [];
      for (var k = 0; k < N; k++) {
        var t = (k + .45) / N;
        var rad = hf > 0 ? hf + (1.02 - hf) * Math.sqrt(t) : Math.sqrt(t) * 1.0;
        var ang = k * 2.3999632 + rndSeed(k * 5 + 3) * 1.1;
        rad *= 1 + (rndSeed(k * 17 + 9) - .5) * .22;
        if (hf > 0) rad = Math.max(hf + .03, Math.min(1.0, rad));
        seeds.push([Math.cos(ang) * rad, Math.sin(ang) * rad]);
      }
      /* 귀까지 포함한 하나의 실루엣을 그대로 타일 경계로 쓴다 */
      var base = [];
      var BN = 260;
      for (var i = 0; i < BN; i++) {
        var a2 = -Math.PI + i / BN * TAU();
        var rr = sil(a2) * 1.006;
        base.push([Math.cos(a2) * rr, Math.sin(a2) * rr]);
      }
      /* 도넛 구멍 — 씨앗을 구멍 밖에만 두고, 그리는 쪽에서 링으로 클립한다 */

      S.tiles = [];
      S.secn = BN;
      for (var s2 = 0; s2 < seeds.length; s2++) {
        var poly = base.slice();
        for (var o = 0; o < seeds.length && poly.length > 2; o++) {
          if (o === s2) continue;
          poly = clipSeed(poly, seeds[s2][0], seeds[s2][1], seeds[o][0], seeds[o][1]);
        }
        if (poly.length < 3) continue;
        poly = polyWob(poly);
        var mx = 0, my = 0;
        for (var m = 0; m < poly.length; m++) { mx += poly[m][0]; my += poly[m][1]; }
        mx /= poly.length; my /= poly.length;
        var rr2 = 0, far = 0, area = 0;
        for (var m2 = 0; m2 < poly.length; m2++) {
          var d2 = Math.hypot(poly[m2][0] - mx, poly[m2][1] - my);
          rr2 += d2; if (d2 > far) far = d2;
          var pa = poly[m2], pb = poly[(m2 + 1) % poly.length];
          area += pa[0] * pb[1] - pb[0] * pa[1];
        }
        rr2 /= poly.length;
        if (Math.abs(area) * .5 < .0008) continue;      // 구멍 가장자리 쪼가리 버림
        S.tiles.push({
          id: S.tiles.length, pts: poly, cx: mx, cy: my, sx: seeds[s2][0], sy: seeds[s2][1],
          rr: Math.max(.02, rr2), far: far, st: 0, dmg: 0, ox: 0, oy: 0, rot: 0, fall: 0,
          seed: rndSeed(S.tiles.length * 7 + 3), nb: []
        });
      }
      // 이웃: 시드 거리 가까운 4개
      S.tiles.forEach(function (t2, i2) {
        var ds = [];
        S.tiles.forEach(function (u, j2) {
          if (i2 === j2) return;
          ds.push([Math.hypot(u.sx - t2.sx, u.sy - t2.sy), j2]);
        });
        ds.sort(function (a, b) { return a[0] - b[0]; });
        t2.nb = ds.slice(0, 4).map(function (q) { return q[1]; });
      });
      S.total = S.tiles.length;
      S.gone = 0;
      S.remaining = 1;
    }

    function tileKey() { return null; }
    /* 이미 뚫린 자리(속이 드러난 곳) */
    function isHole(i) { return S.tiles[i] && S.tiles[i].st >= 3; }

    function nearestTile(lx, ly) {
      var best = -1, bd = 1e9;
      for (var i = 0; i < S.tiles.length; i++) {
        var t = S.tiles[i];
        var d = Math.hypot(t.sx * R - lx, t.sy * R - ly);
        if (d < bd) { bd = d; best = i; }
      }
      return best;
    }

    /* 뚫린 자리와 맞닿은 껍질 변 — [a, b, nx, ny] (법선은 구멍 쪽) */
    function holeEdges() {
      var out = [];
      var eps = .012;
      for (var i = 0; i < S.tiles.length; i++) {
        var t = S.tiles[i];
        if (t.st >= 2) continue;
        for (var e = 0; e < t.pts.length; e++) {
          var a = t.pts[e], b = t.pts[(e + 1) % t.pts.length];
          var mx = (a[0] + b[0]) * .5, my = (a[1] + b[1]) * .5;
          var len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
          var nx = (b[1] - a[1]) / len, ny = -(b[0] - a[0]) / len;
          // 폴리곤 바깥쪽으로 살짝 나간 점의 최근접 시드가 뚫렸으면 구멍 경계
          var qx = mx + nx * eps, qy = my + ny * eps;
          var k = nearestTile(qx * R, qy * R);
          if (k >= 0 && isHole(k)) out.push([a, b, nx, ny]);
        }
      }
      return out;
    }

    function layout() {
      cx = cw / 2;
      cy = ch * 0.52;
      R = Math.min(cw * 0.31, ch * 0.215);
      R = Math.max(72, R);
      if (!shCv) {
        shCv = document.createElement('canvas');
        sctx = shCv.getContext('2d');
        wrCv = document.createElement('canvas');
        wctx = wrCv.getContext('2d');
        matCv = document.createElement('canvas');
        mctx = matCv.getContext('2d');
        shdCv = document.createElement('canvas');
        shctx = shdCv.getContext('2d');
      }
      var d = dpr || 1;
      [shCv, wrCv, matCv, shdCv].forEach(function (c2) {
        c2.width = Math.round(cw * d);
        c2.height = Math.round(ch * d);
      });
      ballKey = ''; buildBallMat();
      if (S.birth === 0) { S.type = (ITEMS.wax[picks.wax] || ITEMS.wax[0]).id; reset(true); }
    }

    function reset(silent) {
      var n = TYPES[S.type] ? S.type : 'honey';
      S.type = n;
      S.fill = resolveFill();
      resolveFS();
      S.seed = Math.random() * 100;
      S.holeF = type().donut ? .30 : 0;
      buildSil();
      buildTiles();
      S.cracks = []; S.lifted = []; S.frags = []; S.crumbs = []; S.splash = [];
      S.drips = []; S.drops = []; S.rings = []; S.sparkle = [];
      S.stress = 0; S.broken = false;
      S.dent = null; S.ptr = null; S.hold = 0;
      S.wrap = 1; S.peel = 0; S.peelPts = []; S.wrapFade = 1; S.peelT = 0;
      S.innerOff = new Float32Array(72);
      S.innerVel = new Float32Array(72);
      S.bulge = 0; S.bulgeT = 0;
      S.birth = performance.now();
      ballKey = ''; buildBallMat();
      S.sparkle = [];
      for (var i = 0; i < 26; i++) {
        S.sparkle.push({ a: Math.random() * TAU(), r: Math.sqrt(Math.random()) * .85, ph: Math.random() * TAU, s: rnd(.4, 1.4) });
      }
      if (!silent) play('waxNew');
    }

    function pick(idx) {
      S.type = ITEMS.wax[idx].id;
      picks.wax = idx;
      store('asmr.wax', idx);
      reset(true);
      play('waxNew', .45);
    }

    function setFill(id) {
      var ok = false;
      for (var i = 0; i < FILLERS.length; i++) if (FILLERS[i].id === id) ok = true;
      fillPick = ok ? id : 'auto';
      store('asmr.fill', fillPick);
      S.fill = resolveFill();
      resolveFS();
      ballKey = ''; buildBallMat();
      play('metalClick', .3);
    }

    /* ── 좌표·경로 ──────────────────────────────────────── */
    function starPath(c, x, y, r, n, rot) {
      c.beginPath();
      for (var i = 0; i < n * 2; i++) {
        var rr = i % 2 ? r * .44 : r;
        var a = rot + i * Math.PI / n;
        var px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr;
        if (i === 0) c.moveTo(px, py); else c.lineTo(px, py);
      }
      c.closePath();
    }

    function tilePath(c, t, grow, offx, offy, rot, raw) {
      if (!raw) c.beginPath();
      var co = Math.cos(rot || 0), si = Math.sin(rot || 0);
      var gpx = (grow || 0) + (t.expandPx || 0) / Math.max(1, (t.rr || .1) * R);
      for (var i = 0; i < t.pts.length; i++) {
        var px = (t.pts[i][0] - (t.cx || 0)) * (1 + gpx) + t.cx;
        var py = (t.pts[i][1] - (t.cy || 0)) * (1 + gpx) + t.cy;
        var rx = px * co - py * si, ry = px * si + py * co;
        var x = cx + (rx + (offx || 0)) * R;
        var y = cy + (ry + (offy || 0)) * R;
        if (i === 0) c.moveTo(x, y); else c.lineTo(x, y);
      }
      c.closePath();
    }
    function ballPath(c, grow) {
      c.beginPath();
      var N2 = 90;
      for (var i = 0; i <= N2; i++) {
        var a = -Math.PI + i / N2 * TAU();
        var r = radiusAt(a) * (1 + (grow || 0));
        var x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
        if (i === 0) c.moveTo(x, y); else c.lineTo(x, y);
      }
      c.closePath();
    }

    /* ── 조각 상태 전이 ────────────────────────────────── */
    function tileAt(lx, ly) {
      var k = nearestTile(lx, ly);
      if (k < 0) return -1;
      var t = S.tiles[k];
      if (t.st >= 2) return -1;          // 이미 뜯겨 나간 자리 → 속을 누른다
      return k;
    }

    function crackAt(t) {
      if (t.st >= 2) return;
      if (t.st === 0) {
        t.st = 1;
        S.stress++;
      }
    }

    /* 누른 점에서 뻗어나가는 진짜 균열 — 타일 격자와 무관하게 유기적으로 */
    function spawnCrack(lx, ly, ang, len, power) {
      if (S.cracks.length > 14) S.cracks.shift();
      var pts = [[lx, ly]];
      var a = ang, r = 0, d = 0;
      var steps = 3 + Math.floor(len / (R * .10));
      for (var i = 0; i < steps; i++) {
        a += rnd(-.42, .42);
        d += len / steps * rnd(.55, 1.4);
        var x = lx + Math.cos(a) * d, y = ly + Math.sin(a) * d;
        var rr = Math.hypot(x, y);
        if (rr > R * .98) break;
        pts.push([x, y]);
      }
      S.cracks.push({ pts: pts, w: (0.8 + power * 1.5) * rnd(.85, 1.15), a: 1, t: 0 });
      if (Math.random() < .55) {
        var bi = Math.floor(pts.length / 2);
        if (bi > 0) {
          var ba = ang + rnd(0.5, 1.3) * (Math.random() < .5 ? 1 : -1);
          var bx = pts[bi][0], by = pts[bi][1], bd = 0, bp = [[bx, by]];
          for (var j = 0; j < 3; j++) {
            ba += rnd(-.35, .35); bd += len * rnd(.10, .22);
            var bxx = bx + Math.cos(ba) * bd, byy = by + Math.sin(ba) * bd;
            if (Math.hypot(bxx, byy) > R * .98) break;
            bp.push([bxx, byy]);
          }
          S.cracks.push({ pts: bp, w: .7 + power, a: 1, t: 0 });
        }
      }
    }

    function waxSnd(kind, vol, rate) {
      if (S.remaining <= 0.0001) return;      // 왁스가 없으면 절대 나지 않는다
      var now = performance.now();
      if (now - S.lastCrack < (kind === 'tick' ? 60 : 105)) return;
      S.lastCrack = now;
      if (kind === 'tick') play(Math.random() < .5 ? 'waxTick' : 'waxTick2', vol || .5, rate || rnd(.92, 1.1));
      else if (kind === 'crack') play(Math.random() < .5 ? 'waxCrack' : 'waxCrack2', vol || .62, rate || rnd(.94, 1.08));
      else play(Math.random() < .5 ? 'waxBreak' : 'waxBreak2', vol || .72, rate || rnd(.95, 1.05));
    }

    function liftTile(i, power) {
      var t = S.tiles[i];
      if (t.st >= 2) return;
      t.st = 2;
      t.fall = 0;
      t.ox = (t.cx) * .012;
      t.oy = (t.cy) * .012;
      t.rot = rnd(-.05, .05);
      t.dmg = 1;
      S.lifted.push(i);
      spawnCrumbs(t.cx * R, t.cy * R, 3 + Math.floor(Math.random() * 3), t.rr * R * .5);
      waxSnd('break', .82 + Math.min(.18, power * .08));
      haptic(8);
      // 이웃도 조금씩 손상
      for (var k = 0; k < t.nb.length; k++) {
        var nb = S.tiles[t.nb[k]];
        if (nb.st === 0) { nb.dmg = Math.max(nb.dmg, .28); crackAt(nb); }
        else nb.dmg = Math.min(1, nb.dmg + .18);
      }
    }

    function dropTile(i) {
      var t = S.tiles[i];
      if (t.st === 3) return;
      t.st = 3;
      S.gone++;
      S.remaining = Math.max(0, 1 - S.gone / Math.max(1, S.total));
      spawnFrag(t);
      spawnCrumbs(t.cx * R, t.cy * R, 4, t.rr * R);
      var idx2 = S.lifted.indexOf(i);
      if (idx2 >= 0) S.lifted.splice(idx2, 1);
      // 속이 드러난 자리 — 말랑이가 봉긋
      bulgeKick(t.cx * R, t.cy * R, .55);
      if (S.remaining <= 0.0001) {
        S.broken = true;
        play('waxBreak', 1.0, .95);
        haptic([14, 40, 26]);
        play(fs().burst, .6, .98);
        toast('와자작— 껍질이 다 깨졌어! 이제 ' + curFill().e + ' ' + curFill().n + '만 남았어', 2400);
        setHint('말랑한 속만 남았어 — 누르고 문질러 봐 (' + curFill().n + ')');
      }
    }

    function spawnFrag(t) {
      var a = Math.atan2(t.cy, t.cx);
      S.frags.push({
        x: cx + t.cx * R, y: cy + t.cy * R,
        vx: Math.cos(a) * rnd(30, 150) + rnd(-30, 30), vy: Math.sin(a) * rnd(20, 90) - rnd(30, 90),
        rot: t.rot, vr: rnd(-7, 7), pts: t.pts, sz: t.rr, life: 0, max: rnd(1.1, 1.9),
        ox0: t.cx, oy0: t.cy, z: 1
      });
      if (S.frags.length > 40) S.frags.shift();
    }
    function spawnCrumbs(x, y, n, sz) {
      for (var i = 0; i < n; i++) {
        var a = Math.random() * TAU(), sp = rnd(10, 60);
        S.crumbs.push({
          x: cx + x, y: cy + y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - rnd(10, 50),
          s: rnd(1.1, 2.6), rot: rnd(0, 6.28), vr: rnd(-9, 9), life: 0, max: rnd(.7, 1.4)
        });
      }
      if (S.crumbs.length > 120) S.crumbs.splice(0, S.crumbs.length - 120);
    }

    function bulgeKick(x, y, amt) {
      S.bulgeT = Math.min(1.2, S.bulgeT + amt);
      S.bulgeAt = { x: x, y: y };
      var a = Math.atan2(y, x);
      for (var i = 0; i < 72; i++) {
        var th = -Math.PI + (i + .5) / 72 * TAU();
        var w = Math.exp(-Math.pow(angDiff(th, a) / .7, 2));
        S.innerVel[i] += amt * w * .10;
      }
    }

    /* ── 누르기 ─────────────────────────────────────────── */
    function pressAt(px, py, deep) {
      if (deep === undefined) deep = false;
      var lx = px - cx, ly = py - cy;
      var d = Math.hypot(lx, ly);
      var a = Math.atan2(ly, lx);
      if (d > radiusAt(a) * 1.02) return;
      if (isDonut() && d < R * S.holeF * 1.02) return;
      if (S.wrap > 0) {
        // 비닐은 '문질러' 벗긴다 — 한 번 탭으로는 벗겨지지 않는다
        var now0 = performance.now();
        if (now0 - S.peelSnd > 120) {
          S.peelSnd = now0;
          play('wrapCrackle', .34, rnd(.9, 1.12));
        }
        if (!S.toldPeel) {
          S.toldPeel = true;
          setHint('비닐을 잡고 드래그해서 쫙— 벗겨봐');
        }
        haptic(2);
        return;
      }
      var idx2 = tileAt(lx, ly);
      if (idx2 < 0) {
        // 이미 뚫린 자리 — 말랑이를 누르고, 가장자리 껍질도 함께 부서진다
        innerPress(lx, ly, deep ? 1 : .6);
        var near = -1, nd = 1e9;
        for (var ni = 0; ni < S.tiles.length; ni++) {
          var nt = S.tiles[ni];
          if (nt.st >= 2) continue;
          var ndd = Math.hypot(nt.sx * R - lx, nt.sy * R - ly);
          if (ndd < nd) { nd = ndd; near = ni; }
        }
        if (near >= 0 && nd < R * .34) {
          var ntl = S.tiles[near];
          var np = deep ? 1.15 : .55;
          ntl.dmg = Math.min(1.5, ntl.dmg + np);
          ntl.ox += (lx / R) * .004 * np;
          ntl.oy += (ly / R) * .004 * np;
          if (ntl.st === 0 && ntl.dmg > .2) crackAt(ntl);
          if (ntl.dmg > 1.02 && ntl.st < 2) liftTile(near, np);
          else if (Math.random() < .5) spawnCrack(lx, ly, rnd(0, TAU()), R * rnd(.07, .16), np);
        }
        return;
      }
      var t = S.tiles[idx2];
      var power = deep ? 1.35 : .85;
      t.dmg = Math.min(1.35, t.dmg + power);
      t.ox += (lx / R) * .006 * power;
      t.oy += (ly / R) * .006 * power;
      if (t.st === 0) crackAt(t);
      spawnCrack(lx, ly, Math.atan2(ly, lx) + rnd(-.5, .5), R * rnd(.10, .22), power);
      // 주변 조각도 함께 눌림·균열
      var ring = [], i;
      for (i = 0; i < t.nb.length; i++) {
        var nb = S.tiles[t.nb[i]];
        var dd = Math.hypot(nb.cx * R - lx, nb.cy * R - ly);
        var w = clamp(1 - dd / (R * .34), 0, 1);
        if (w <= 0) continue;
        nb.dmg = Math.min(1.2, nb.dmg + power * w * .32);
        nb.ox += (lx / R) * .004 * w;
        nb.oy += (ly / R) * .004 * w;
        if (nb.st === 0 && nb.dmg > .22) crackAt(nb);
        if (w > .45) ring.push(t.nb[i]);
      }
      S.dent = { x: lx, y: ly, t: 0, life: .55, r: R * .21, deep: deep ? 1 : .6 };
      // 조각이 뜯겨 나간다
      if (t.dmg > 1.02 && t.st < 2) liftTile(idx2, power);
      else if (Math.random() < .4) {
        var nb2 = ring.length ? ring[Math.floor(Math.random() * ring.length)] : -1;
        if (nb2 >= 0 && S.tiles[nb2].dmg > .78) liftTile(nb2, power * .8);
      }
      // 소리 · 반동
      if (deep) {
        waxSnd('crack', .92, rnd(.94, 1.06));
        S.pressFlip = !S.pressFlip;
        if (S.pressFlip) play('waxPress', .52, rnd(.92, 1.08));   // 85ms 마다 겹치지 않게 한 번 걸러
      } else waxSnd('tick', .78, rnd(.9, 1.14));
      S.rings.push({ a: a, d: d, t: 0, life: .45, r: R * .07 });
      haptic(deep ? 7 : 3);
      S.hold = performance.now();
    }

    function innerPress(lx, ly, str) {
      var f = fs();
      bulgeKick(lx, ly, .5 * str);
      S.dent = { x: lx, y: ly, t: 0, life: .7, r: R * .24, deep: 1 };
      var now = performance.now();
      if (now - S.lastSnd < 110) return;
      S.lastSnd = now;
      if (f.kind === 'candy') play(Math.random() < .55 ? 'innerCandy' : 'fillCandy', .62, rnd(.92, 1.1));
      else if (f.kind === 'stars') play(Math.random() < .55 ? 'innerStars' : 'fillStars', .55, rnd(.94, 1.1));
      else if (f.kind === 'slime') play(Math.random() < .5 ? 'bubble' : 'slimePress2', .62, rnd(.9, 1.12));
      else play(Math.random() < .5 ? 'slimePress' : 'slimeSticky', .62, rnd(.9, 1.08));
      // 재료가 흘러내리거나 알갱이가 밀린다
      if (f.kind === 'honey' && Math.random() < .55) {
        S.drops.push({ x: lx, y: ly, vy: 0, r: R * rnd(.02, .035), life: 0, max: rnd(1.2, 2.4) });
      }
      if (f.kind === 'candy' || f.kind === 'stars') {
        for (var i = 0; i < 3; i++) {
          var aa = Math.atan2(ly, lx) + rnd(-1, 1);
          S.splash.push({
            x: cx + lx, y: cy + ly, vx: Math.cos(aa) * rnd(8, 40), vy: Math.sin(aa) * rnd(8, 40) - rnd(4, 24),
            r: R * rnd(.014, .03), life: 0, max: rnd(.5, 1.0), rot: rnd(0, 6.28), vr: rnd(-6, 6),
            kind: f.kind,
            col: f.kind === 'candy' ? ['#ff5c9a', '#ffd166', '#6be2a5', '#68c7ff', '#c08cff'][Math.floor(Math.random() * 5)] : '#ffe27a'
          });
        }
      }
      haptic(4);
    }

    /* ── 비닐 벗기기 (드래그 궤적) ─────────────────────── */
    function addPeelPoint(lx, ly, dir) {
      var pr0 = R * (.12 + .04 * Math.random() + S.peel * .10);
      S.peelPts.push({ x: lx, y: ly, r: pr0, t: 0, dir: dir || 0 });
      if (S.peelPts.length > 26) S.peelPts.shift();
    }

    /* 드래그 궤적을 따라 벗겨진 '한 장'의 윤곽 */
    function peelShape(scale) {
      var pts = S.peelPts;
      var n = pts.length;
      if (!n) return null;
      scale = scale == null ? 1 : scale;
      var Lp = [], Rp = [];
      for (var i = 0; i < n; i++) {
        var pa = pts[Math.max(0, i - 1)], pb = pts[Math.min(n - 1, i + 1)];
        var tx = pb.x - pa.x, ty = pb.y - pa.y;
        var tl = Math.hypot(tx, ty) || 1;
        tx /= tl; ty /= tl;
        var r = pts[i].r * scale;
        Lp.push([pts[i].x - ty * r, pts[i].y + tx * r]);
        Rp.push([pts[i].x + ty * r, pts[i].y - tx * r]);
      }
      var poly = Lp.slice();
      // 끝 캡 (둥글게)
      var endP = pts[n - 1], endR = endP.r * scale;
      var a0 = Math.atan2(Lp[n - 1][1] - endP.y, Lp[n - 1][0] - endP.x);
      for (var e = 1; e < 7; e++) {
        var aa = a0 - e / 7 * Math.PI;
        poly.push([endP.x + Math.cos(aa) * endR, endP.y + Math.sin(aa) * endR]);
      }
      for (var j = Rp.length - 1; j >= 0; j--) poly.push(Rp[j]);
      var stP = pts[0], stR = stP.r * scale;
      var a1 = Math.atan2(Rp[0][1] - stP.y, Rp[0][0] - stP.x);
      for (var f = 1; f < 7; f++) {
        var a2 = a1 - f / 7 * Math.PI;
        poly.push([stP.x + Math.cos(a2) * stR, stP.y + Math.sin(a2) * stR]);
      }
      return poly;
    }

    function peelDrag(px, py, dx, dy) {
      var lx = px - cx, ly = py - cy;
      var d = Math.hypot(lx, ly);
      if (d > radiusAt(Math.atan2(ly, lx)) * 1.28) return;
      var step = Math.hypot(dx, dy);
      if (step < 1.5) return;
      S.peel = Math.min(1.02, S.peel + step / (R * 3.9));
      var last = S.peelPts[S.peelPts.length - 1];
      if (!last || Math.hypot(last.x - lx, last.y - ly) > R * .14) {
        addPeelPoint(lx, ly, Math.atan2(dy, dx));
      }
      var now = performance.now();
      if (now - S.peelSnd > 105) {
        S.peelSnd = now;
        play('wrapCrackle', .30 + Math.random() * .12, rnd(.88, 1.16));
        haptic(2);
      }
      if (S.peel >= 1 && S.wrap > 0) {
        S.wrap = 0;
        S.peelT = performance.now();
        play('wrapTear', .62, rnd(.96, 1.04));
        haptic([8, 16, 8]);
        setHint('껍질을 톡톡 눌러봐 — 누른 자리가 금이 가고 조각이 떨어져');
        toast('바스락 — 비닐 벗겼어! 이제 껍질을 톡톡', 1700);
      }
    }

    /* ── 입력 ───────────────────────────────────────────── */
    function down(px, py) {
      var lx = px - cx, ly = py - cy;
      S.ptr = { x: lx, y: ly, px: lx, py: ly, t: performance.now(), moved: 0, wrap: S.wrap > 0 };
      if (S.wrap > 0) {
        if (!S.peelPts.length) addPeelPoint(lx, ly, 0);
        play('wrapCrackle', .26, rnd(.9, 1.14));
      } else {
        pressAt(px, py, false);
      }
    }
    function move(px, py) {
      if (!S.ptr) return;
      var lx = px - cx, ly = py - cy;
      var dx = lx - S.ptr.px, dy = ly - S.ptr.py;
      var d = Math.hypot(dx, dy);
      S.ptr.moved += d;
      if (S.ptr.wrap && S.wrap > 0) {
        peelDrag(px, py, dx, dy);
      } else if (S.wrap <= 0) {
        if (d > 2.2) {
          // 문지른 궤적을 따라 계속 파고든다
          pressAt(px, py, false);
          if (Math.random() < .25) pressAt(px - dx * .5, py - dy * .5, false);
        }
      }
      S.ptr.px = lx; S.ptr.py = ly; S.ptr.t = performance.now();
    }
    function up() {
      if (!S.ptr) return;
      if (S.ptr.wrap && S.wrap > 0 && S.ptr.moved > R * .35 && S.peel > .35) {
        play('wrapTear', .3, rnd(.98, 1.08));
      }
      S.ptr = null;
    }
    function hold(dt) {
      if (!S.ptr || S.wrap > 0) return;
      var now = performance.now();
      // 꾹 누르고 있으면 계속 꾸겨진다 (연타 없이도 손이 편하게)
      if (now - S.ptr.t > 150) {
        S.holdT = (S.holdT || 0) + dt;
        if (S.holdT > .085) {
          S.holdT = 0;
          pressAt(cx + S.ptr.px + rnd(-R * .05, R * .05), cy + S.ptr.py + rnd(-R * .05, R * .05), true);
        }
      }
    }

    /* ── 업데이트 ───────────────────────────────────────── */
    function update(dt) {
      var s = Math.min(dt, .05) * 60;
      // 뜯겨 나온 조각은 잠깐 매달렸다가 떨어진다
      for (var i = S.lifted.length - 1; i >= 0; i--) {
        var t = S.tiles[S.lifted[i]];
        if (!t) { S.lifted.splice(i, 1); continue; }
        t.fall += dt;
        t.ox += (t.cx * .20 + .01 - t.ox) * Math.min(1, dt * 9);
        t.oy += (t.cy * .20 + .02 - t.oy) * Math.min(1, dt * 9);
        t.rot += Math.sin(t.fall * 18) * .004;
        if (t.fall > .10 + t.seed * .16) dropTile(S.lifted[i]);
      }
      // 속 말랑이 출렁임
      for (var k = 0; k < 72; k++) {
        var v = S.innerVel[k];
        var acc = -S.innerOff[k] * .08 - v * .18;
        S.innerVel[k] = v + acc * s;
        S.innerOff[k] = clamp(S.innerOff[k] + S.innerVel[k] * s * .05, -.10, .22);
      }
      for (var p = 0; p < 2; p++) {
        for (var j = 0; j < 72; j++) {
          var m = S.innerOff[(j + 1) % 72], q = S.innerOff[(j + 71) % 72];
          S.innerOff[j] = S.innerOff[j] * .9 + (m + q) * .05;
        }
      }
      S.bulgeT *= Math.pow(.35, dt);
      hold(dt);
      // 조각·부스러기·물방울
      for (var f = S.frags.length - 1; f >= 0; f--) {
        var o = S.frags[f];
        o.life += dt;
        o.vy += 900 * dt;
        o.x += o.vx * dt; o.y += o.vy * dt;
        o.rot += o.vr * dt;
        o.vx *= (1 - .5 * dt);
        if (o.life > o.max) S.frags.splice(f, 1);
      }
      for (var c2 = S.crumbs.length - 1; c2 >= 0; c2--) {
        var q2 = S.crumbs[c2];
        q2.life += dt; q2.vy += 620 * dt;
        q2.x += q2.vx * dt; q2.y += q2.vy * dt;
        q2.rot += q2.vr * dt;
        if (q2.life > q2.max) S.crumbs.splice(c2, 1);
      }
      for (var sp = S.splash.length - 1; sp >= 0; sp--) {
        var s2 = S.splash[sp];
        s2.life += dt; s2.vy += 560 * dt;
        s2.x += s2.vx * dt; s2.y += s2.vy * dt;
        s2.rot += s2.vr * dt;
        if (s2.life > s2.max) S.splash.splice(sp, 1);
      }
      // 흘러내리는 속 재료
      for (var dr = S.drips.length - 1; dr >= 0; dr--) {
        var d2 = S.drips[dr];
        d2.len += dt * R * .22;
        if (d2.len > R * .95) S.drips.splice(dr, 1);
      }
      for (var dp = S.drops.length - 1; dp >= 0; dp--) {
        var p2 = S.drops[dp];
        p2.life += dt; p2.vy += 420 * dt; p2.y += p2.vy * dt;
        if (p2.life > p2.max) S.drops.splice(dp, 1);
      }
      for (var r = S.rings.length - 1; r >= 0; r--) {
        S.rings[r].t += dt;
        if (S.rings[r].t > S.rings[r].life) S.rings.splice(r, 1);
      }
      if (S.dent) { S.dent.t += dt; if (S.dent.t > S.dent.life) S.dent = null; }
      S.wrapFade = S.wrap > 0 ? 0 : Math.min(1, S.wrapFade + dt * 4);
      if (S.wrap <= 0) {
        for (var pp = S.peelPts.length - 1; pp >= 0; pp--) {
          S.peelPts[pp].t += dt;
          if (S.peelPts[pp].t > 3) S.peelPts.splice(pp, 1);
        }
      }
    }

    /* ── 그리기 : 껍질 ─────────────────────────────────── */
    function shellShade(t) {
      // 구 표면 법선으로 밝기 계산 — 빛은 좌상단
      var nx = t.cx / 1.0, ny = t.cy / 1.0;
      var nz = Math.sqrt(Math.max(0, 1 - Math.min(1, nx * nx + ny * ny)));
      var lx2 = -.46, ly2 = -.52, lz = .72;
      var lit = clamp(nx * lx2 + ny * ly2 + nz * lz, -1, 1);
      return lit;
    }

    /* ══ 실사 텍스처 (밀랍 표면·깨진 단면·비닐·속재료) ══════════
       사진을 한 번만 디코딩해 두고, 캔버스에서 색만 입혀 쓴다 → 렉 없음. */
    var TEX = { shell: null, broken: null, vinyl: null, inner: null, ball: null };
    var grayShell = null, brkPat = null, brkCv = null, vinCv = null, innerCv = null, candyPat = null;
    var ballCv = null, ballCtx = null, ballKey = '', BM = 1.55;

    function hexA(hex, a) {
      if (!hex) return 'rgba(255,255,255,' + a + ')';
      if (hex.charAt(0) !== '#') return hex;
      var h = hex.slice(1);
      if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
      var n = parseInt(h, 16);
      return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
    }

    function mixHex(a, b, t) {
      function rgb(h) {
        h = String(h || '#ffffff').replace('#', '');
        if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
        var n = parseInt(h, 16);
        return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
      }
      var x = rgb(a), y = rgb(b);
      return 'rgb(' + Math.round(x[0] + (y[0] - x[0]) * t) + ',' +
        Math.round(x[1] + (y[1] - x[1]) * t) + ',' + Math.round(x[2] + (y[2] - x[2]) * t) + ')';
    }

    function toGray(img) {
      var cv = document.createElement('canvas');
      cv.width = img.width; cv.height = img.height;
      var c = cv.getContext('2d');
      c.drawImage(img, 0, 0);
      try {
        var d = c.getImageData(0, 0, cv.width, cv.height), p = d.data, i, l, sum = 0, n = 0;
        for (i = 0; i < p.length; i += 4) {
          l = p[i] * .299 + p[i + 1] * .587 + p[i + 2] * .114;
          p[i] = p[i + 1] = p[i + 2] = l;
          sum += l; n++;
        }
        var mean = sum / Math.max(1, n), k = 128 / Math.max(1, mean);
        for (i = 0; i < p.length; i += 4) {
          l = Math.max(0, Math.min(255, p[i] * k));
          p[i] = p[i + 1] = p[i + 2] = l;
        }
        c.putImageData(d, 0, 0);
      } catch (e) {}
      return cv;
    }

    function texSrc() {
      return window.__1MIN_WAXTEX || {
        shell: 'tex_wax_shell.jpg', broken: 'tex_wax_broken.jpg',
        vinyl: 'tex_vinyl.jpg', inner: 'tex_inner_candy.jpg', ball: 'tex_ball.jpg'
      };
    }

    function loadTex() {
      if (loadTex.done) return;
      loadTex.done = true;
      var src = texSrc();
      ['shell', 'broken', 'vinyl', 'inner', 'ball'].forEach(function (k) {
        try {
          var im = new Image();
          im.decoding = 'async';
          im.onload = function () {
            TEX[k] = im;
            if (k === 'shell') { grayShell = toGray(im); }
            if (k === 'ball') { ballKey = ''; buildBallMat(); }
            if (k === 'broken') buildBrk();
            if (k === 'vinyl') buildVin();
            if (k === 'inner') buildInner();
          };
          im.src = src[k];
        } catch (e) {}
      });
    }

    /* 깨진 단면 — 흰 파라핀 결정 사진을 작게 줄여 패턴으로 */
    function buildBrk() {
      if (!TEX.broken) return;
      var w = 256, h = Math.round(256 * TEX.broken.height / TEX.broken.width);
      brkCv = document.createElement('canvas');
      brkCv.width = w; brkCv.height = h;
      var c = brkCv.getContext('2d');
      c.drawImage(TEX.broken, 0, 0, w, h);
      c.globalAlpha = .28;
      c.fillStyle = '#fffdf7';
      c.fillRect(0, 0, w, h);
      brkPat = null;
    }

    function buildVin() {
      if (!TEX.vinyl) return;
      var w = 512, h = Math.round(512 * TEX.vinyl.height / TEX.vinyl.width);
      vinCv = document.createElement('canvas');
      vinCv.width = w; vinCv.height = h;
      vinCv.getContext('2d').drawImage(TEX.vinyl, 0, 0, w, h);
    }

    function buildInner() {
      if (!TEX.inner) return;
      var w = 512, h = Math.round(512 * TEX.inner.height / TEX.inner.width);
      innerCv = document.createElement('canvas');
      innerCv.width = w; innerCv.height = h;
      innerCv.getContext('2d').drawImage(TEX.inner, 0, 0, w, h);
    }

    /* 실루엣 경로 — 캔버스 좌표로 */
    function matPath(c, ccx, ccy, s, grow) {
      c.beginPath();
      var N = 260;
      for (var i = 0; i <= N; i++) {
        var a = -Math.PI + i / N * TAU();
        var r = sil(a) * s * (1 + (grow || 0));
        var x = ccx + Math.cos(a) * r, y = ccy + Math.sin(a) * r;
        if (i === 0) c.moveTo(x, y); else c.lineTo(x, y);
      }
      c.closePath();
    }
    function earPath(c, e, ccx, ccy, s, grow) {
      c.beginPath();
      var p = e.poly, g = 1 + (grow || 0);
      for (var i = 0; i < p.length; i++) {
        var x = ccx + p[i][0] * s * g, y = ccy + p[i][1] * s * g;
        if (i === 0) c.moveTo(x, y); else c.lineTo(x, y);
      }
      c.closePath();
    }

    /* 하나로 이어진 밀랍 몰드 — 본체+귀를 같은 재질·같은 조명으로 한 번에 굽는다 */
    function buildBallMat() {
      if (!grayShell || !R) return;
      var t = type();
      var key = S.type + '|' + S.fill + '|' + Math.round(R) + '|' + Math.round((dpr || 1) * 10) + '|' + Math.round(SILN);
      if (ballCv && key === ballKey) return;
      ballKey = key;
      var dd = Math.min(2, dpr || 1);
      var u = Math.max(120, Math.round(R * 2 * BM * dd));
      if (!ballCv) { ballCv = document.createElement('canvas'); ballCtx = ballCv.getContext('2d'); }
      ballCv.width = u; ballCv.height = u;
      var c = ballCtx, ccx = u / 2, ccy = u / 2, rr = R * dd;
      var ears = earDefs(), i;
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.clearRect(0, 0, u, u);

      /* 1) 실루엣 전체에 파스텔 왁스 바탕 */
      c.save();
      matPath(c, ccx, ccy, rr, .002);
      c.clip();
      var g = c.createRadialGradient(ccx - rr * .42, ccy - rr * .46, rr * .02, ccx + rr * .10, ccy + rr * .24, rr * 1.55);
      g.addColorStop(0, mixHex(t.shell[1], '#ffffff', .46));
      g.addColorStop(.42, mixHex(t.shell[1], '#ffffff', .22));
      g.addColorStop(.74, t.shell[1]);
      g.addColorStop(1, mixHex(t.shell[1], t.shell[2], .58));
      c.fillStyle = g;
      c.fillRect(0, 0, u, u);

      /* 2) 실제 밀랍 사진 — 구 테두리(비네트)는 잘라 내고 '결'만 가져온다 */
      if (TEX.ball) {
        var iw = TEX.ball.width, ih = TEX.ball.height;
        c.save();
        c.globalAlpha = .42;
        c.drawImage(TEX.ball, iw * .14, ih * .14, iw * .72, ih * .72,
          ccx - rr * BM, ccy - rr * BM, rr * BM * 2, rr * BM * 2);
        c.restore();
      }

      /* 3) 밀랍 결 (회색조 사진을 소프트라이트로) — 귀까지 같은 결 */
      c.save();
      c.globalCompositeOperation = 'soft-light';
      c.globalAlpha = .85;
      var sc = Math.max(u / (grayShell.width * 1.0), u / (grayShell.height * 1.0)) * .92;
      var w = grayShell.width * sc, h = grayShell.height * sc;
      c.drawImage(grayShell, (u - w) / 2, (u - h) / 2, w, h);
      c.restore();

      /* 4) 색 — 파스텔로 살짝 물들인다 (사진의 누런 기를 눌러 준다) */
      c.save();
      c.globalCompositeOperation = 'multiply';
      c.globalAlpha = .34;
      c.fillStyle = mixHex(t.shell[1], '#ffffff', .04);
      c.fillRect(0, 0, u, u);
      c.globalCompositeOperation = 'screen';
      c.globalAlpha = .30;
      c.fillStyle = mixHex(t.shell[1], '#ffffff', .58);
      c.fillRect(0, 0, u, u);
      c.restore();

      /* 5) 반투명 — 속재료 빛이 은은하게 배어 나온다 */
      var f = fs();
      c.save();
      c.globalCompositeOperation = 'source-atop';
      var ig = c.createRadialGradient(ccx, ccy + rr * .34, rr * .04, ccx, ccy + rr * .30, rr * 1.02);
      ig.addColorStop(0, hexA(f.mid, .10));
      ig.addColorStop(.55, hexA(f.mid, .04));
      ig.addColorStop(1, hexA(f.lo, 0));
      c.fillStyle = ig;
      c.fillRect(0, 0, u, u);
      c.restore();

      /* 6) 귀 — 본체 위에 솟은 둥근 융기 (가장자리 없이 부드럽게) */
      for (i = 0; i < ears.length; i++) {
        var e2 = ears[i];
        var bx = ccx + e2.bx * rr, by = ccy + e2.by * rr, br2 = e2.h * rr * .78;
        c.save();
        matPath(c, ccx, ccy, rr, 0);
        c.clip();
        /* 밝은 면 */
        var eg = c.createRadialGradient(bx - e2.ux * br2 * .30, by - e2.uy * br2 * .30 - br2 * .08, br2 * .02,
          bx + br2 * .06, by + br2 * .14, br2 * 1.30);
        eg.addColorStop(0, 'rgba(255,255,255,.42)');
        eg.addColorStop(.48, 'rgba(255,255,255,.17)');
        eg.addColorStop(.78, 'rgba(255,255,255,.04)');
        eg.addColorStop(1, 'rgba(255,255,255,0)');
        c.fillStyle = eg;
        c.fillRect(bx - br2 * 2, by - br2 * 2, br2 * 4, br2 * 4);
        c.restore();
      }

      /* 7) 구면 음영 + 프레넬 (본체) */
      c.save();
      c.globalCompositeOperation = 'source-atop';
      c.beginPath();
      c.arc(ccx, ccy, rr * 1.02, 0, TAU());
      c.clip();
      var sg = c.createRadialGradient(ccx - rr * .18, ccy - rr * .16, rr * .26, ccx + rr * .06, ccy + rr * .28, rr * 1.02);
      sg.addColorStop(0, 'rgba(0,0,0,0)');
      sg.addColorStop(.56, 'rgba(0,0,0,.07)');
      sg.addColorStop(.86, 'rgba(0,0,0,.11)');
      sg.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = sg;
      c.fillRect(0, 0, u, u);
      c.restore();

      /* 7b) 도넛 — 링 단면이 둥글게 보이도록 안·밖 가장자리를 가라앉힌다 */
      if (isDonut()) {
        c.save();
        c.globalCompositeOperation = 'multiply';
        c.beginPath();
        c.arc(ccx, ccy, rr * 1.01, 0, TAU());
        c.arc(ccx, ccy, rr * S.holeF * .99, 0, TAU(), true);
        c.clip('evenodd');
        var r0 = rr * S.holeF * .99, r1 = rr * 1.01, rm = (r0 + r1) * .5;
        var rg = c.createRadialGradient(ccx, ccy, r0, ccx, ccy, r1);
        rg.addColorStop(0, 'rgba(150,116,92,.30)');
        rg.addColorStop(.06, 'rgba(255,255,255,.10)');
        rg.addColorStop(.30, 'rgba(255,255,255,.16)');
        rg.addColorStop(.62, 'rgba(255,255,255,.06)');
        rg.addColorStop(.92, 'rgba(150,116,92,.22)');
        rg.addColorStop(1, 'rgba(120,88,66,.34)');
        c.fillStyle = rg;
        c.fillRect(0, 0, u, u);
        c.restore();
      }

      /* 9) 방향성 조명 — 좌상단에서 빛이 들어와 우하단이 가라앉는다 */
      c.save();
      c.globalCompositeOperation = 'multiply';
      c.globalAlpha = .46;
      var lg = c.createLinearGradient(ccx - rr * .62, ccy - rr * .70, ccx + rr * .70, ccy + rr * .95);
      lg.addColorStop(0, '#ffffff');
      lg.addColorStop(.42, '#fdfaf6');
      lg.addColorStop(.76, '#eee7e2');
      lg.addColorStop(1, '#dcd2cd');
      c.fillStyle = lg;
      c.fillRect(0, 0, u, u);
      c.restore();

      /* 10) 촛농 광택 — 창 반사 + 작은 점광 */
      c.save();
      c.globalCompositeOperation = 'lighter';
      var hg = c.createRadialGradient(ccx - rr * .34, ccy - rr * .44, 0, ccx - rr * .34, ccy - rr * .44, rr * .52);
      hg.addColorStop(0, 'rgba(255,255,255,' + (.11 * (t.gloss || .5)) + ')');
      hg.addColorStop(.35, 'rgba(255,255,255,' + (.07 * (t.gloss || .5)) + ')');
      hg.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = hg;
      c.save();
      c.translate(ccx - rr * .34, ccy - rr * .44);
      c.rotate(-.7);
      c.scale(1, .52);
      c.beginPath(); c.arc(0, 0, rr * .52, 0, Math.PI * 2); c.fill();
      c.restore();
      var pg = c.createRadialGradient(ccx - rr * .18, ccy - rr * .60, 0, ccx - rr * .18, ccy - rr * .60, rr * .12);
      pg.addColorStop(0, 'rgba(255,255,255,.30)');
      pg.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = pg;
      c.beginPath(); c.arc(ccx - rr * .18, ccy - rr * .60, rr * .12, 0, Math.PI * 2); c.fill();
      /* 아래 반사광 */
      var rg = c.createRadialGradient(ccx + rr * .18, ccy + rr * .62, 0, ccx + rr * .18, ccy + rr * .62, rr * .34);
      rg.addColorStop(0, 'rgba(255,240,205,.14)');
      rg.addColorStop(1, 'rgba(255,240,205,0)');
      c.fillStyle = rg;
      c.beginPath(); c.arc(ccx + rr * .18, ccy + rr * .62, rr * .34, 0, Math.PI * 2); c.fill();
      /* 귀에도 작은 점광 */
      for (i = 0; i < ears.length; i++) {
        var e4 = ears[i];
        var ex4 = ccx + e4.bx * rr, ey4 = ccy + e4.by * rr, er4 = e4.h * rr * .78;
        var sx2 = ex4 - er4 * .30, sy2 = ey4 - er4 * .38;
        var sg2 = c.createRadialGradient(sx2, sy2, 0, sx2, sy2, er4 * .82);
        sg2.addColorStop(0, 'rgba(255,255,255,' + (.20 * (t.gloss || .5)) + ')');
        sg2.addColorStop(.45, 'rgba(255,255,255,.05)');
        sg2.addColorStop(1, 'rgba(255,255,255,0)');
        c.fillStyle = sg2;
        c.beginPath(); c.arc(sx2, sy2, er4 * .82, 0, TAU()); c.fill();
      }
      c.restore();

      /* 11) 실루엣 테두리를 따라 도는 프레넬 (귀 끝까지 같은 윤곽) */
      c.save();
      matPath(c, ccx, ccy, rr, .004);
      c.clip();
      c.lineJoin = 'round';
      c.strokeStyle = 'rgba(86,58,34,.20)';
      c.lineWidth = rr * .075;
      matPath(c, ccx, ccy, rr, -.012);
      c.stroke();
      c.strokeStyle = 'rgba(255,252,244,.22)';
      c.lineWidth = Math.max(1, rr * .010);
      matPath(c, ccx, ccy, rr, -.004);
      c.stroke();
      c.restore();
    }

    function paintSphere(c) {
      var t = type();
      if (!loadTex.done) loadTex();
      if (!ballCv) buildBallMat();
      if (ballCv) {
        c.save();
        c.globalAlpha = 1;
        c.drawImage(ballCv, 0, 0, ballCv.width, ballCv.height,
          cx - R * BM, cy - R * BM, R * 2 * BM, R * 2 * BM);
        c.restore();
        return;
      }
      /* 텍스처 준비 전 폴백 */
      var grd = c.createRadialGradient(cx - R * .42, cy - R * .48, R * .01, cx + R * .10, cy + R * .16, R * 1.22);
      grd.addColorStop(0, t.shell[0]);
      grd.addColorStop(.6, t.shell[1]);
      grd.addColorStop(1, t.shell[2]);
      c.fillStyle = grd;
      c.fillRect(cx - R * 1.4, cy - R * 1.4, R * 2.8, R * 2.8);
    }

    function drawShell() {
      if (!sctx) return;
      var d = dpr || 1;
      sctx.setTransform(d, 0, 0, d, 0, 0);
      sctx.clearRect(0, 0, cw, ch);
      // 남아 있는 조각들만 그린다 — 지우개 자국(이음선)이 생기지 않는다
      var any = false;
      sctx.save();
      sctx.beginPath();
      for (var i = 0; i < S.tiles.length; i++) {
        var tt = S.tiles[i];
        if (tt.st >= 2) continue;
        any = true;
        tilePath(sctx, tt, .004, 0, 0, 0, true);
      }
      if (!any) { sctx.restore(); return; }
      sctx.save();
      sctx.clip();
      ballPath(sctx);
      if (isDonut()) {
        sctx.moveTo(cx + R * S.holeF, cy);
        sctx.arc(cx, cy, R * S.holeF, 0, TAU(), true);
      }
      sctx.clip('evenodd');
      paintSphere(sctx);
      paintCracks(sctx);
      sctx.restore();
      sctx.restore();
      ctx.drawImage(shCv, 0, 0, cw * d, ch * d, 0, 0, cw, ch);
    }

    /* ── 그리기 : 속 재료 ──────────────────────────────── */
    function innerPath(c, grow) {
      c.beginPath();
      var N2 = 72;
      for (var i = 0; i <= N2; i++) {
        var k = i % N2;
        var a = -Math.PI + k / N2 * TAU();
        var wob = Math.sin(a * 3 + S.seed) * .012 + Math.sin(a * 5 - S.seed * .6) * .008;
        var r = R * (0.965 + S.innerOff[k] + wob) * (1 + (grow || 0));
        var x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
        if (i === 0) c.moveTo(x, y); else c.lineTo(x, y);
      }
      c.closePath();
      if (isDonut()) {
        c.moveTo(cx + R * S.holeF, cy);
        c.arc(cx, cy, R * S.holeF, 0, TAU(), true);
      }
    }

    /* 껍질 속살 — 껍질이 깨져 나간 자리(귀·테두리)에 보이는 밀랍 단면 */
    function drawCore() {
      var t = type();
      ctx.save();
      ballPath(ctx);
      if (isDonut()) {
        ctx.moveTo(cx + R * S.holeF, cy);
        ctx.arc(cx, cy, R * S.holeF, 0, TAU(), true);
      }
      ctx.clip('evenodd');
      var g = ctx.createRadialGradient(cx - R * .30, cy - R * .36, R * .08, cx + R * .06, cy + R * .18, R * 1.30);
      g.addColorStop(0, mixHex(t.shell[1], '#ffffff', .60));
      g.addColorStop(.55, mixHex(t.shell[1], '#ffffff', .34));
      g.addColorStop(1, mixHex(t.shell[1], t.shell[2], .42));
      ctx.fillStyle = g;
      ctx.fillRect(cx - R * 1.6, cy - R * 1.6, R * 3.2, R * 3.2);
      ctx.restore();
    }

    function innerTexture(c) {
      var f = fs();
      var now = performance.now();
      if (f.kind === 'candy') {
        var cols = ['#ff5c9a', '#ffd166', '#6be2a5', '#68c7ff', '#c08cff', '#ffffff', '#ff8a3d'];
        for (var i = 0; i < 52; i++) {
          var a = i * 2.399 + S.seed, rr = Math.sqrt((i + .5) / 52) * R * .84;
          var x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr;
          var s = R * (.050 + (i % 4) * .012);
          c.save(); c.translate(x, y); c.rotate(a * 1.7 + S.seed);
          var col = cols[i % cols.length];
          var g = c.createRadialGradient(-s * .35, -s * .40, s * .08, 0, 0, s * 1.15);
          g.addColorStop(0, '#ffffff'); g.addColorStop(.30, col);
          g.addColorStop(.85, col); g.addColorStop(1, 'rgba(60,20,30,.55)');
          c.fillStyle = g;
          if (i % 3 === 0) { c.beginPath(); c.arc(0, 0, s * .82, 0, TAU()); c.fill(); }
          else {
            roundRect(c, -s, -s * .74, s * 2, s * 1.48, s * .5); c.fill();
          }
          c.fillStyle = 'rgba(255,255,255,.72)';
          c.beginPath(); c.ellipse(-s * .30, -s * .34, s * .34, s * .20, -.5, 0, TAU()); c.fill();
          c.strokeStyle = 'rgba(120,40,60,.18)';
          c.lineWidth = 1;
          c.stroke();
          c.restore();
        }
      } else if (f.kind === 'honey') {
        for (var h = 0; h < 7; h++) {
          var ha = h * 1.7 + S.seed, hr = R * (.16 + (h % 4) * .13);
          var hx = cx + Math.cos(ha) * hr, hy = cy + Math.sin(ha) * hr * .95 + Math.sin(now / 900 + h) * R * .01;
          var hg = c.createRadialGradient(hx - R * .05, hy - R * .05, 0, hx, hy, R * .30);
          hg.addColorStop(0, 'rgba(255,246,190,.42)');
          hg.addColorStop(1, 'rgba(255,220,120,0)');
          c.fillStyle = hg;
          c.beginPath(); c.arc(hx, hy, R * .30, 0, TAU()); c.fill();
        }
        // 흐르는 꿀의 은은한 광택 줄기 (테두리로 갈수록 사라진다)
        for (var d2 = 0; d2 < 4; d2++) {
          var dx = cx + (d2 - 1.5) * R * .22;
          var wob = Math.sin(now / 900 + d2 * 1.3) * R * .015;
          var ga = (now / 1000 + d2 * .7) % 1;
          var gA = c.createLinearGradient(0, cy - R * .1, 0, cy + R * .8);
          gA.addColorStop(0, 'rgba(255,246,200,0)');
          gA.addColorStop(.35, 'rgba(255,246,200,' + (.10 + .05 * Math.sin(d2)) + ')');
          gA.addColorStop(.75, 'rgba(255,236,170,.05)');
          gA.addColorStop(1, 'rgba(255,236,170,0)');
          c.strokeStyle = gA;
          c.lineWidth = R * (.030 + .012 * ((d2 * 7) % 3));
          c.lineCap = 'round';
          c.beginPath();
          c.moveTo(dx, cy - R * .06);
          c.bezierCurveTo(dx + wob, cy + R * .30, dx - wob, cy + R * .55, dx + wob * .4, cy + R * .78);
          c.stroke();
        }
      } else if (f.kind === 'slime') {
        for (var b = 0; b < 12; b++) {
          var ba = b * 2.1 + S.seed, br = Math.sqrt((b + .4) / 12) * R * .72;
          var bx = cx + Math.cos(ba) * br, by = cy + Math.sin(ba) * br + Math.sin(now / 1400 + b) * R * .012;
          var bs = R * (.035 + (b % 3) * .02);
          var bg = c.createRadialGradient(bx - bs * .3, by - bs * .35, 0, bx, by, bs);
          bg.addColorStop(0, 'rgba(255,255,255,.55)');
          bg.addColorStop(.62, 'rgba(255,255,255,.10)');
          bg.addColorStop(1, 'rgba(255,255,255,.02)');
          c.fillStyle = bg;
          c.beginPath(); c.arc(bx, by, bs, 0, TAU()); c.fill();
        }
      } else {
        // 별 구슬 — 짙은 액체 속 반짝이는 별
        for (var k2 = 0; k2 < 18; k2++) {
          var ka = k2 * 2.399 + S.seed, kr = Math.sqrt((k2 + .4) / 18) * R * .74;
          var kx = cx + Math.cos(ka) * kr, ky = cy + Math.sin(ka) * kr;
          var ks = R * (.024 + (k2 % 3) * .012);
          c.save(); c.translate(kx, ky); c.rotate(Math.sin(now / 1100 + k2) * .2);
          var kg = c.createRadialGradient(-ks * .3, -ks * .3, 0, 0, 0, ks * 1.3);
          kg.addColorStop(0, '#fffbe8'); kg.addColorStop(.5, '#ffd84d'); kg.addColorStop(1, '#a97c0d');
          c.fillStyle = kg;
          starPath(c, 0, 0, ks * 1.3, 5, -Math.PI / 2);
          c.fill();
          c.restore();
        }
        S.sparkle.forEach(function (sp) {
          var sx = cx + Math.cos(sp.a + now / 4200) * R * sp.r;
          var sy = cy + Math.sin(sp.a + now / 4200) * R * sp.r;
          var tw = .35 + .65 * Math.abs(Math.sin(now / 700 + sp.ph));
          c.fillStyle = 'rgba(255,255,255,' + (.45 * tw) + ')';
          c.beginPath(); c.arc(sx, sy, sp.s, 0, TAU()); c.fill();
        });
      }
    }

    function paintInnerMaterial(c) {
      var f = fs();
      /* 사탕 속 — 실제 사탕 사진을 깔고 색만 살짝 얹는다 */
      if (f.kind === 'candy' && innerCv) {
        c.save();
        c.globalAlpha = 1;
        if (!candyPat) {
          try {
            candyPat = c.createPattern(innerCv, 'repeat');
          } catch (e) { candyPat = null; }
        }
        if (candyPat && candyPat.setTransform) {
          try {
            var k2 = R * .62 / innerCv.width;
            candyPat.setTransform(new DOMMatrix([k2, 0, 0, k2, 0, 0]));
          } catch (e) {}
        }
        c.fillStyle = candyPat || f.mid;
        c.fillRect(cx - R * 1.02, cy - R * 1.02, R * 2.04, R * 2.04);
        c.globalCompositeOperation = 'multiply';
        c.globalAlpha = .34;
        c.fillStyle = f.mid;
        c.fillRect(cx - R * 1.5, cy - R * 1.5, R * 3, R * 3);
        c.restore();
        /* 축축한 시럽 광택 */
        var sh0 = c.createRadialGradient(cx - R * .26, cy - R * .30, 0, cx - R * .26, cy - R * .30, R * .92);
        sh0.addColorStop(0, 'rgba(255,255,255,' + (.20 * f.wet) + ')');
        sh0.addColorStop(.55, 'rgba(255,255,255,.05)');
        sh0.addColorStop(1, 'rgba(255,255,255,0)');
        c.fillStyle = sh0;
        c.fillRect(cx - R * 1.5, cy - R * 1.5, R * 3, R * 3);
        return;
      }
      var g = c.createRadialGradient(cx - R * .22, cy - R * .28, R * .04, cx, cy, R * 1.10);
      g.addColorStop(0, f.hi);
      g.addColorStop(.45, f.mid);
      g.addColorStop(1, f.lo);
      c.fillStyle = g;
      c.fillRect(cx - R * 1.5, cy - R * 1.5, R * 3, R * 3);
      innerTexture(c);
      // 젖은 광택
      var sh = c.createRadialGradient(cx - R * .26, cy - R * .32, 0, cx - R * .26, cy - R * .32, R * .95);
      sh.addColorStop(0, 'rgba(255,255,255,' + (.16 * f.wet) + ')');
      sh.addColorStop(.5, 'rgba(255,255,255,.06)');
      sh.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = sh;
      c.fillRect(cx - R * 1.5, cy - R * 1.5, R * 3, R * 3);
    }

    function drawInner() {
      ctx.save();
      innerPath(ctx);
      ctx.clip('evenodd');
      paintInnerMaterial(ctx);
      // 구멍 속 전체의 깊이 — 가운데는 밝고 가장자리로 갈수록 어둡다
      var aoI = ctx.createRadialGradient(cx, cy, R * .08, cx, cy, R * .98);
      aoI.addColorStop(0, 'rgba(0,0,0,0)');
      aoI.addColorStop(.58, 'rgba(24,12,2,.10)');
      aoI.addColorStop(.88, 'rgba(18,9,1,.30)');
      aoI.addColorStop(1, 'rgba(14,7,1,.52)');
      ctx.fillStyle = aoI;
      ctx.fillRect(cx - R * 1.3, cy - R * 1.3, R * 2.6, R * 2.6);
      // 껍질 두께가 속 위로 드리우는 가장자리 그림자
      var esI = holeEdges();
      if (esI.length) {
        ctx.save();
        ctx.lineCap = 'round';
        for (var eI = 0; eI < esI.length; eI++) {
          var gI = esI[eI];
          ctx.beginPath();
          ctx.moveTo(cx + gI[0][0] * R, cy + gI[0][1] * R);
          ctx.lineTo(cx + gI[1][0] * R, cy + gI[1][1] * R);
          ctx.strokeStyle = 'rgba(26,12,2,.10)';
          ctx.lineWidth = 9;
          ctx.stroke();
          ctx.strokeStyle = 'rgba(26,12,2,.16)';
          ctx.lineWidth = 4;
          ctx.stroke();
        }
        ctx.restore();
      }
      // 구멍으로 봉긋 올라온 말랑이 — 돔 셰이딩 + 젤리 하이라이트
      var hs = [];
      for (var hi = 0; hi < S.tiles.length; hi++) if (S.tiles[hi].st >= 3) hs.push(S.tiles[hi]);
      if (hs.length) {
        ctx.save();
        ctx.beginPath();
        for (var hj = 0; hj < hs.length; hj++) {
          var hp = hs[hj];
          for (var hk = 0; hk < hp.pts.length; hk++) {
            var hx = cx + hp.pts[hk][0] * R, hy = cy + hp.pts[hk][1] * R;
            if (hk === 0) ctx.moveTo(hx, hy); else ctx.lineTo(hx, hy);
          }
          ctx.closePath();
        }
        ctx.clip();
        var dx0 = 0, dy0 = 0;
        for (var hc = 0; hc < hs.length; hc++) { dx0 += hs[hc].cx; dy0 += hs[hc].cy; }
        dx0 = cx + dx0 / hs.length * R; dy0 = cy + dy0 / hs.length * R;
        var rad = Math.max(R * .28, Math.sqrt(hs.length / Math.max(1, S.tiles.length)) * R * 1.6);
        var dg = ctx.createRadialGradient(dx0 - rad * .34, dy0 - rad * .40, R * .02, dx0, dy0, rad * 1.28);
        dg.addColorStop(0, 'rgba(255,255,255,.20)');
        dg.addColorStop(.26, 'rgba(255,255,255,.06)');
        dg.addColorStop(.58, 'rgba(0,0,0,.14)');
        dg.addColorStop(.86, 'rgba(0,0,0,.42)');
        dg.addColorStop(1, 'rgba(0,0,0,.55)');
        ctx.fillStyle = dg;
        ctx.fillRect(cx - R * 1.5, cy - R * 1.5, R * 3, R * 3);
        // 젤리 하이라이트
        var shg = ctx.createRadialGradient(dx0 - rad * .36, dy0 - rad * .42, 0, dx0 - rad * .36, dy0 - rad * .42, rad * .52);
        shg.addColorStop(0, 'rgba(255,255,255,' + (.16 * fs().wet) + ')');
        shg.addColorStop(.55, 'rgba(255,255,255,.05)');
        shg.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = shg;
        ctx.beginPath(); ctx.ellipse(dx0 - rad * .34, dy0 - rad * .40, rad * .50, rad * .28, -.5, 0, TAU()); ctx.fill();
        // 반짝 점
        ctx.fillStyle = 'rgba(255,255,255,' + (.55 * Math.max(.35, fs().wet)) + ')';
        ctx.beginPath(); ctx.ellipse(dx0 - rad * .30, dy0 - rad * .44, rad * .20, rad * .11, -.55, 0, TAU()); ctx.fill();
        ctx.restore();
      }
      // 누른 자리 그림자
      if (S.dent) {
        var k = 1 - S.dent.t / S.dent.life;
        var dx = cx + S.dent.x, dy = cy + S.dent.y;
        var dg = ctx.createRadialGradient(dx, dy, 0, dx, dy, S.dent.r);
        dg.addColorStop(0, 'rgba(0,0,0,' + (.26 * k * S.dent.deep) + ')');
        dg.addColorStop(.6, 'rgba(0,0,0,' + (.10 * k * S.dent.deep) + ')');
        dg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = dg;
        ctx.beginPath(); ctx.arc(dx, dy, S.dent.r, 0, TAU()); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,' + (.34 * k) + ')';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(dx, dy + S.dent.r * .16, S.dent.r * .74, Math.PI * .12, Math.PI * .88);
        ctx.stroke();
      }
      ctx.restore();
    }

    /* ── 그리기 : 균열 · 뚫린 자리 ─────────────────────── */
    function crackLine(c, ax, ay, bx, by, seed, alpha, wid) {
      c.beginPath();
      var n = 4;
      for (var i = 0; i <= n; i++) {
        var u = i / n;
        var jx = Math.sin(i * 12.9898 + seed * 78.233) * 43758.5453;
        jx = (jx - Math.floor(jx) - .5) * R * .018;
        var x = cx + (ax + (bx - ax) * u) * R + jx;
        var y = cy + (ay + (by - ay) * u) * R + jx * .6;
        if (i === 0) c.moveTo(x, y); else c.lineTo(x, y);
      }
      c.lineCap = 'round';
      c.strokeStyle = 'rgba(30,16,4,' + (.48 * alpha) + ')';
      c.lineWidth = wid || 1.5;
      c.stroke();
      c.strokeStyle = 'rgba(255,252,240,' + (.34 * alpha) + ')';
      c.lineWidth = Math.max(.6, (wid || 1.5) * .45);
      c.save();
      c.translate(-.8, -1);
      c.stroke();
      c.restore();
    }

    function paintCracks(c) {
      // 진짜 균열선 — 뿌리에서 굵고 끝으로 갈수록 가늘게
      for (var i = 0; i < S.cracks.length; i++) {
        var k = S.cracks[i];
        if (k.a <= .02) continue;
        var pts = k.pts;
        if (pts.length < 2) continue;
        c.save();
        c.lineCap = 'round';
        c.lineJoin = 'round';
        c.beginPath();
        for (var p = 0; p < pts.length; p++) {
          var x = cx + pts[p][0], y = cy + pts[p][1];
          if (p === 0) c.moveTo(x, y); else c.lineTo(x, y);
        }
        c.strokeStyle = 'rgba(30,18,4,.42)';
        c.lineWidth = k.w * 1.15;
        c.stroke();
        // 벌어진 틈 사이로 보이는 속 색
        c.strokeStyle = fs().mid;
        c.globalAlpha = .30;
        c.lineWidth = Math.max(.4, k.w * .40);
        c.stroke();
        c.globalAlpha = 1;
        // 부러진 밝은 날
        c.strokeStyle = 'rgba(255,250,236,.42)';
        c.lineWidth = Math.max(.4, k.w * .42);
        c.translate(.7, .9);
        c.stroke();
        c.restore();
      }
    }

    function drawLifted() {
      var t = type();
      for (var i = 0; i < S.lifted.length; i++) {
        var tt = S.tiles[S.lifted[i]];
        if (!tt) continue;
        ctx.save();
        var px = cx + (tt.cx + tt.ox) * R, py = cy + (tt.cy + tt.oy) * R;
        /* 테이블 위 그림자 */
        var shg = ctx.createRadialGradient(px + R * .02, py + R * .05, 0, px + R * .02, py + R * .05, tt.rr * R * 1.25);
        shg.addColorStop(0, 'rgba(0,0,0,.34)');
        shg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = shg;
        ctx.beginPath();
        ctx.ellipse(px + R * .02, py + R * .05, tt.rr * R * 1.25, tt.rr * R * 1.05, 0, 0, TAU());
        ctx.fill();

        ctx.translate(px, py);
        ctx.rotate(tt.rot);
        ctx.translate(-px, -py);

        /* 겉면 — 가장자리 조각도 비지 않도록 파스텔 바탕을 먼저 깐다 */
        tilePath(ctx, tt, -.06, tt.ox, tt.oy, tt.rot);
        ctx.save();
        ctx.clip();
        var lbg = ctx.createLinearGradient(px - tt.rr * R, py - tt.rr * R, px + tt.rr * R, py + tt.rr * R);
        lbg.addColorStop(0, mixHex(t.shell[1], '#ffffff', .40));
        lbg.addColorStop(.55, mixHex(t.shell[1], '#ffffff', .10));
        lbg.addColorStop(1, mixHex(t.shell[1], t.shell[2], .28));
        ctx.fillStyle = lbg;
        ctx.fillRect(px - tt.rr * R * 1.2, py - tt.rr * R * 1.2, tt.rr * R * 2.4, tt.rr * R * 2.4);
        if (ballCv) {
          ctx.drawImage(ballCv, 0, 0, ballCv.width, ballCv.height,
            cx - R * BM - (tt.ox) * R, cy - R * BM - (tt.oy) * R, R * 2 * BM, R * 2 * BM);
        } else {
          var g = ctx.createLinearGradient(px - tt.rr * R, py - tt.rr * R, px + tt.rr * R, py + tt.rr * R);
          g.addColorStop(0, t.shell[0]); g.addColorStop(.5, t.shell[1]); g.addColorStop(1, t.shell[2]);
          ctx.fillStyle = g;
          ctx.fillRect(px - tt.rr * R, py - tt.rr * R, tt.rr * R * 2, tt.rr * R * 2);
        }
        ctx.restore();

        /* 아래로 보이는 두께 단면 — 흰 결정 */
        ctx.save();
        tilePath(ctx, tt, -.06, tt.ox, tt.oy, tt.rot);
        ctx.clip();
        if (!brkPat && brkCv) { try { brkPat = ctx.createPattern(brkCv, 'repeat'); } catch (e) {} }
        ctx.strokeStyle = brkPat || 'rgba(252,250,244,.92)';
        ctx.lineWidth = Math.max(2.2, tt.rr * R * .22);
        tilePath(ctx, tt, -.14, tt.ox, tt.oy, tt.rot);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,.62)';
        ctx.lineWidth = 1;
        tilePath(ctx, tt, -.02, tt.ox, tt.oy, tt.rot);
        ctx.stroke();
        ctx.restore();
        ctx.restore();
      }
    }

    function drawDents() {
      if (!S.dent) return;
      var k = 1 - S.dent.t / S.dent.life;
      var dx = cx + S.dent.x, dy = cy + S.dent.y;
      var r2 = S.dent.r * (1.15 - .15 * k);
      ctx.save();
      // 껍질이 눌린 그늘
      var g = ctx.createRadialGradient(dx + r2 * .10, dy + r2 * .12, r2 * .12, dx, dy, r2);
      g.addColorStop(0, 'rgba(0,0,0,' + (.30 * k) + ')');
      g.addColorStop(.55, 'rgba(0,0,0,' + (.13 * k) + ')');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(dx, dy, r2, r2 * .9, 0, 0, TAU());
      ctx.fill();
      // 아래쪽에 밀려 올라온 밝은 테
      ctx.strokeStyle = 'rgba(255,255,255,' + (.28 * k) + ')';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(dx, dy + r2 * .18, r2 * .78, Math.PI * .22, Math.PI * .78);
      ctx.stroke();
      ctx.restore();
    }

    /* 금이 간 조각의 이음선 — 눌린 자리에서 금이 번져 보인다 */
    function paintSeams() {
      var eps = .012;
      ctx.save();
      ballPath(ctx);
      if (isDonut()) {
        ctx.moveTo(cx + R * S.holeF, cy);
        ctx.arc(cx, cy, R * S.holeF, 0, TAU(), true);
      }
      ctx.clip('evenodd');
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (var i = 0; i < S.tiles.length; i++) {
        var t = S.tiles[i];
        if (t.st >= 2) continue;
        var k = t.st === 1 ? Math.max(.45, t.dmg) : t.dmg;
        if (k < .22) continue;
        var al = Math.min(1, k);
        for (var e = 0; e < t.pts.length; e++) {
          var a = t.pts[e], b = t.pts[(e + 1) % t.pts.length];
          var mx = (a[0] + b[0]) * .5, my = (a[1] + b[1]) * .5;
          var len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
          var nx = (b[1] - a[1]) / len, ny = -(b[0] - a[0]) / len;
          var nb = nearestTile((mx + nx * eps) * R, (my + ny * eps) * R);
          if (nb >= 0 && nb > i) continue;
          if (nb >= 0 && S.tiles[nb].st >= 2) continue;
          var ax = cx + a[0] * R, ay = cy + a[1] * R;
          var bx = cx + b[0] * R, by = cy + b[1] * R;
          ctx.beginPath();
          ctx.moveTo(ax, ay); ctx.lineTo(bx, by);
          /* 밀랍이 눌리면 선 주변 결정이 하얗게 일어난다 (stress whitening) */
          ctx.strokeStyle = 'rgba(255,253,246,' + (.15 * al) + ')';
          ctx.lineWidth = 1.7 + al * 1.1;
          ctx.stroke();
          ctx.strokeStyle = 'rgba(255,255,250,' + (.12 * al) + ')';
          ctx.lineWidth = 1.0 + al * .6;
          ctx.stroke();
          /* 갈라진 틈 — 아주 얇고 어둡게 */
          ctx.strokeStyle = 'rgba(28,16,6,' + (.40 * al) + ')';
          ctx.lineWidth = .55 + al * .7;
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    function drawHoles() {
      var t0 = type();
      var es = holeEdges();
      if (!es.length) return;
      if (!brkCv) buildBrk();
      if (!brkPat && brkCv) { try { brkPat = ctx.createPattern(brkCv, 'repeat'); } catch (e) {} }
      var pat = brkPat;

      function seg(e, off) {
        var ox = e[2] * off / R, oy = e[3] * off / R;
        ctx.beginPath();
        ctx.moveTo(cx + (e[0][0] + ox) * R, cy + (e[0][1] + oy) * R);
        ctx.lineTo(cx + (e[1][0] + ox) * R, cy + (e[1][1] + oy) * R);
      }
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      var i, e;

      /* 1) 구멍 안쪽 그늘 — 껍질이 두껍게 남아 속이 들어앉은 느낌 */
      for (i = 0; i < es.length; i++) {
        e = es[i];
        seg(e, 2.6); ctx.strokeStyle = 'rgba(54,32,14,.07)'; ctx.lineWidth = 16; ctx.stroke();
        seg(e, 1.4); ctx.strokeStyle = 'rgba(38,22,8,.13)'; ctx.lineWidth = 7; ctx.stroke();
      }

      /* 2) 부러진 밀랍 단면 — 흰 결정 알갱이가 보이는 두께 */
      for (i = 0; i < es.length; i++) {
        e = es[i];
        var hv = Math.abs(Math.sin((e[0][0] * 91.7 + e[0][1] * 57.3) * 13.1));
        var wv = 1.5 + hv * 1.5;
        seg(e, -wv * .5);
        ctx.strokeStyle = pat || 'rgba(252,250,244,.9)';
        ctx.globalAlpha = .55;
        ctx.lineWidth = wv * .95;
        ctx.stroke();
        /* 단면의 미세한 결 */
        seg(e, -wv * .5);
        ctx.strokeStyle = 'rgba(206,198,188,.18)';
        ctx.globalAlpha = 1;
        ctx.lineWidth = wv * .8;
        ctx.stroke();
        /* 부러진 날의 밝은 선 — '칼같이 갈라진' 느낌 */
        seg(e, -wv * 1.06);
        ctx.strokeStyle = 'rgba(255,255,255,.34)';
        ctx.lineWidth = .6;
        ctx.stroke();
      }
      ctx.globalAlpha = 1;

      /* 3) 구멍 경계 — 검은 테두리 대신 얇은 어두운 틈만 */
      for (i = 0; i < es.length; i++) {
        e = es[i];
        seg(e, .2);
        ctx.strokeStyle = 'rgba(46,28,12,.20)';
        ctx.lineWidth = 1.1;
        ctx.stroke();
      }
      ctx.restore();
    }

    function drawDrips() {
      var f = fs();
      var wob = Math.sin(performance.now() / 620) * .03;
      for (var i = 0; i < S.drips.length; i++) {
        var d = S.drips[i];
        var x = cx + d.x, y = cy + d.y;
        var len = Math.min(d.len, R * .34);
        var w = d.w * .62;
        ctx.save();
        // 가운데가 불룩하고 끝으로 갈수록 가늘어지는 점성 줄기
        var grad2 = ctx.createLinearGradient(x, y, x, y + len);
        grad2.addColorStop(0, f.mid);
        grad2.addColorStop(.55, f.mid);
        grad2.addColorStop(1, f.lo);
        ctx.fillStyle = grad2;
        ctx.beginPath();
        ctx.moveTo(x - w * .55, y);
        ctx.bezierCurveTo(x - w * .75 + wob * R, y + len * .35, x - w * .40 + wob * R, y + len * .7, x + wob * R * .5 - w * .18, y + len);
        ctx.bezierCurveTo(x + wob * R * .5 + w * .18, y + len, x + w * .40 + wob * R, y + len * .7, x + w * .75 + wob * R, y + len * .35);
        ctx.bezierCurveTo(x + w * 1.05, y + len * .22, x + w * .55, y - R * .005, x - w * .55, y);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,.22)';
        ctx.lineWidth = Math.max(1, w * .16);
        ctx.beginPath();
        ctx.moveTo(x - w * .22, y + len * .08);
        ctx.bezierCurveTo(x - w * .34 + wob * R, y + len * .38, x - w * .20 + wob * R, y + len * .68, x + wob * R * .5 - w * .10, y + len * .92);
        ctx.stroke();
        // 끝 방울
        var dr = w * .62 * (1 + Math.sin(performance.now() / 400 + i) * .12);
        var dg = ctx.createRadialGradient(x + wob * R * .5 - dr * .3, y + len - dr * .3, 0, x + wob * R * .5, y + len, dr);
        dg.addColorStop(0, f.hi); dg.addColorStop(.6, f.mid); dg.addColorStop(1, f.lo);
        ctx.fillStyle = dg;
        ctx.beginPath(); ctx.arc(x + wob * R * .5, y + len, dr, 0, TAU()); ctx.fill();
        ctx.restore();
      }
      for (var j = 0; j < S.drops.length; j++) {
        var p = S.drops[j];
        var k = 1 - p.life / p.max;
        ctx.globalAlpha = clamp(k * 1.4, 0, 1);
        ctx.fillStyle = f.mid;
        ctx.beginPath(); ctx.arc(cx + p.x, cy + p.y, p.r, 0, TAU()); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.4)';
        ctx.beginPath(); ctx.arc(cx + p.x - p.r * .3, cy + p.y - p.r * .3, p.r * .3, 0, TAU()); ctx.fill();
        ctx.globalAlpha = 1;
      }
    }

    function drawBits() {
      var t = type();
      // 떨어져 나가는 조각 = 겉 왁스 껍질 한 장 (두께·하얀 단면·같은 결)
      var pi;
      for (var f = 0; f < S.frags.length; f++) {
        var o = S.frags[f];
        var al = 1 - Math.pow(o.life / o.max, 2.2);
        var gx0 = -o.ox0 * R, gy0 = -o.oy0 * R;
        ctx.save();
        ctx.globalAlpha = clamp(al, 0, 1);
        ctx.translate(o.x, o.y);
        ctx.rotate(o.rot);
        /* 바닥 그림자 */
        ctx.save();
        ctx.globalAlpha = clamp(al, 0, 1) * .28;
        ctx.fillStyle = 'rgba(20,10,2,.75)';
        ctx.beginPath();
        ctx.ellipse(R * .02, o.sz * R * .30, o.sz * R * 1.05, o.sz * R * .48, 0, 0, TAU());
        ctx.fill();
        ctx.restore();
        /* 조각 경로 (자기 중심 기준) */
        var fragPath = (function (oo, xx0, yy0) {
          return function (grow) {
            ctx.beginPath();
            for (pi = 0; pi < oo.pts.length; pi++) {
              var px = xx0 + (oo.pts[pi][0] - oo.ox0) * R * (1 + (grow || 0));
              var py = yy0 + (oo.pts[pi][1] - oo.oy0) * R * (1 + (grow || 0));
              if (pi === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
            }
            ctx.closePath();
          };
        })(o, gx0, gy0);
        /* 두께(단면) — 아래로 살짝 비스듬히 */
        fragPath(.02);
        ctx.save();
        ctx.translate(0, o.sz * R * .07);
        fragPath(.02);
        ctx.fillStyle = '#fdfaf2';
        ctx.fill();
        ctx.restore();
        /* 겉면 — 껍질과 같은 파스텔 왁스 (조각 크기에 맞춘 그라디언트 + 결) */
        fragPath(0);
        ctx.save();
        ctx.clip();
        var fg3 = ctx.createLinearGradient(-o.sz * R, -o.sz * R, o.sz * R, o.sz * R);
        fg3.addColorStop(0, mixHex(t.shell[1], '#ffffff', .42));
        fg3.addColorStop(.52, mixHex(t.shell[1], '#ffffff', .12));
        fg3.addColorStop(1, mixHex(t.shell[1], t.shell[2], .30));
        ctx.fillStyle = fg3;
        ctx.fill();
        if (grayShell) {
          ctx.globalCompositeOperation = 'soft-light';
          ctx.globalAlpha = .75;
          var fw = o.sz * R * 2.6;
          ctx.drawImage(grayShell, -fw * .5, -fw * .5, fw, fw);
          ctx.globalCompositeOperation = 'source-over';
          ctx.globalAlpha = 1;
        }
        /* 잘린 안쪽 면은 하얀 밀랍 결정 */
        if (!brkPat && brkCv) { try { brkPat = ctx.createPattern(brkCv, 'repeat'); } catch (e) {} }
        ctx.strokeStyle = brkPat || 'rgba(253,251,244,.95)';
        ctx.lineWidth = Math.max(2.0, o.sz * R * .30);
        fragPath(.012);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,.55)';
        ctx.lineWidth = 1.1;
        fragPath(.045);
        ctx.stroke();
        ctx.restore();
        /* 테두리 — 부러진 날 */
        fragPath(.02);
        ctx.strokeStyle = 'rgba(255,253,246,.92)';
        ctx.lineWidth = Math.max(1.2, o.sz * R * .07);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(34,18,4,.22)';
        ctx.lineWidth = .8;
        ctx.stroke();
        ctx.restore();
      }
      // 부스러기
      for (var c = 0; c < S.crumbs.length; c++) {
        var q = S.crumbs[c];
        var k = 1 - q.life / q.max;
        ctx.save();
        ctx.globalAlpha = clamp(k * 1.3, 0, 1);
        ctx.translate(q.x, q.y);
        ctx.rotate(q.rot);
        ctx.fillStyle = mixHex(t.shell[1], '#ffffff', .35);
        ctx.fillRect(-q.s, -q.s * .8, q.s * 2, q.s * 1.6);
        ctx.restore();
      }
      // 속 재료가 튄 것
      var fdef = fs();
      for (var s = 0; s < S.splash.length; s++) {
        var sp = S.splash[s];
        var kk = 1 - sp.life / sp.max;
        ctx.save();
        ctx.globalAlpha = clamp(kk * 1.5, 0, 1);
        ctx.translate(sp.x, sp.y);
        if (sp.kind === 'stars') {
          ctx.fillStyle = sp.col;
          starPath(ctx, 0, 0, sp.r * 1.5, 5, -Math.PI / 2);
          ctx.fill();
        } else {
          var g = ctx.createRadialGradient(-sp.r * .3, -sp.r * .35, 0, 0, 0, sp.r);
          g.addColorStop(0, '#fff'); g.addColorStop(.42, sp.col); g.addColorStop(1, sp.col);
          ctx.fillStyle = g;
          ctx.beginPath(); ctx.arc(0, 0, sp.r, 0, TAU()); ctx.fill();
        }
        ctx.restore();
      }
    }

    /* ── 그리기 : 비닐 ─────────────────────────────────── */
    function drawWrap() {
      if (S.wrap <= 0 || !wctx) return;
      var d = dpr || 1;
      wctx.setTransform(d, 0, 0, d, 0, 0);
      wctx.clearRect(0, 0, cw, ch);
      var now = performance.now();
      var bagR = R * 1.16;
      if (!vinCv) buildVin();
      // 봉지 몸통 — 실제 비닐 주름 사진을 옅게 깐다
      wctx.save();
      wctx.beginPath();
      wctx.arc(cx, cy, bagR, 0, TAU());
      wctx.clip();
      if (vinCv) {
        var vw = bagR * 1.7, vh = vw * vinCv.height / vinCv.width;
        /* 필름 주름은 볼 바깥 테두리에만 (볼 위에는 투명하니 광택만) */
        wctx.save();
        wctx.beginPath();
        wctx.arc(cx, cy, bagR * 1.02, 0, TAU());
        wctx.arc(cx, cy, R * .985, 0, TAU(), true);
        wctx.clip('evenodd');
        wctx.globalCompositeOperation = 'screen';
        wctx.globalAlpha = .30;
        wctx.drawImage(vinCv, cx - vw / 2, cy - vh / 2, vw, vh);
        wctx.restore();
      }
      var grd = wctx.createRadialGradient(cx - bagR * .4, cy - bagR * .5, 0, cx, cy, bagR * 1.3);
      grd.addColorStop(0, 'rgba(248,252,255,.10)');
      grd.addColorStop(.48, 'rgba(212,230,248,.04)');
      grd.addColorStop(1, 'rgba(176,202,232,.10)');
      wctx.fillStyle = grd;
      wctx.fillRect(cx - bagR, cy - bagR, bagR * 2, bagR * 2);
      wctx.restore();
      wctx.save();
      wctx.beginPath();
      wctx.arc(cx, cy, bagR, 0, TAU());
      // 대각 광택
      wctx.save();
      wctx.beginPath();
      wctx.arc(cx, cy, bagR, 0, TAU());
      wctx.clip();
      var sh = wctx.createLinearGradient(cx - bagR, cy + bagR, cx + bagR, cy - bagR);
      sh.addColorStop(0, 'rgba(255,255,255,.04)');
      sh.addColorStop(.30, 'rgba(255,255,255,.20)');
      sh.addColorStop(.345, 'rgba(255,255,255,.04)');
      sh.addColorStop(.60, 'rgba(255,255,255,.14)');
      sh.addColorStop(.665, 'rgba(255,255,255,.01)');
      sh.addColorStop(1, 'rgba(255,255,255,.16)');
      wctx.fillStyle = sh;
      wctx.fillRect(cx - bagR, cy - bagR, bagR * 2, bagR * 2);
      // 봉지 가장자리로 모이는 부드러운 주름 (3가닥만)
      wctx.strokeStyle = 'rgba(255,255,255,.10)';
      wctx.lineWidth = 1.1;
      for (var i = 0; i < 3; i++) {
        var a = i * 2.1 + S.seed + .8;
        wctx.beginPath();
        wctx.moveTo(cx + Math.cos(a) * R * .55, cy + Math.sin(a) * R * .55);
        wctx.quadraticCurveTo(cx + Math.cos(a + .5) * R * .95, cy + Math.sin(a + .5) * R * .95,
          cx + Math.cos(a + .22) * bagR * .96, cy + Math.sin(a + .22) * bagR * .96);
        wctx.stroke();
      }
      // 잔주름 (아주 옅게)
      wctx.strokeStyle = 'rgba(255,255,255,.055)';
      wctx.lineWidth = .9;
      for (var cw2 = 0; cw2 < 12; cw2++) {
        var aa2 = cw2 / 12 * TAU() + S.seed * 1.7;
        wctx.beginPath();
        var r1 = R * (.45 + (cw2 % 3) * .14);
        wctx.arc(cx + Math.cos(aa2) * R * .12, cy + Math.sin(aa2) * R * .12, r1, aa2, aa2 + .8);
        wctx.stroke();
      }
      // 가장자리 크링클 (필름이 접혀 생긴 잔 주름)
      wctx.strokeStyle = 'rgba(255,255,255,.20)';
      wctx.lineWidth = 1;
      for (var cr = 0; cr < 16; cr++) {
        var ca = cr / 16 * TAU() + S.seed * .8;
        var r0 = bagR * .72, r1 = bagR * .97;
        wctx.beginPath();
        wctx.moveTo(cx + Math.cos(ca) * r0, cy + Math.sin(ca) * r0);
        wctx.quadraticCurveTo(cx + Math.cos(ca + .06) * (r0 + r1) * .5, cy + Math.sin(ca + .06) * (r0 + r1) * .5,
          cx + Math.cos(ca + .02) * r1, cy + Math.sin(ca + .02) * r1);
        wctx.stroke();
      }
      // 볼을 감싸는 하이라이트 띠
      var rg2 = wctx.createLinearGradient(cx - R, cy - R, cx + R * .4, cy + R);
      rg2.addColorStop(0, 'rgba(255,255,255,.34)');
      rg2.addColorStop(.30, 'rgba(255,255,255,.02)');
      rg2.addColorStop(.62, 'rgba(255,255,255,.10)');
      rg2.addColorStop(1, 'rgba(255,255,255,0)');
      wctx.strokeStyle = rg2;
      wctx.lineWidth = R * .07;
      wctx.beginPath();
      wctx.arc(cx, cy, R * 1.02, Math.PI * 1.02, Math.PI * 1.72);
      wctx.stroke();
      // 필름이 볼을 감싸며 생기는 이중 광택 아크 (유리 같은 하이라이트)
      wctx.save();
      wctx.globalCompositeOperation = 'lighter';
      for (var ha2 = 0; ha2 < 2; ha2++) {
        var arcG = wctx.createLinearGradient(cx - R, cy - R, cx + R, cy + R);
        arcG.addColorStop(0, 'rgba(255,255,255,' + (ha2 ? .10 : .20) + ')');
        arcG.addColorStop(.45, 'rgba(255,255,255,.02)');
        arcG.addColorStop(1, 'rgba(255,255,255,0)');
        wctx.strokeStyle = arcG;
        wctx.lineWidth = ha2 ? R * .16 : R * .075;
        wctx.beginPath();
        wctx.arc(cx - R * .06, cy + R * .04, R * (ha2 ? 1.10 : 1.06), Math.PI * .88, Math.PI * 1.58);
        wctx.stroke();
      }
      // 검지로 누른 자리의 필름 눌림 광
      wctx.restore();
      // 필름 속 공기방울
      for (var ab = 0; ab < 9; ab++) {
        var aba = ab * 2.399 + S.seed * 1.3, abr = Math.sqrt((ab + .4) / 9) * bagR * .78;
        var abx = cx + Math.cos(aba) * abr, aby = cy + Math.sin(aba) * abr * .92;
        var abs2 = R * (.016 + (ab % 4) * .010);
        var abg = wctx.createRadialGradient(abx - abs2 * .35, aby - abs2 * .4, 0, abx, aby, abs2);
        abg.addColorStop(0, 'rgba(255,255,255,.55)');
        abg.addColorStop(.6, 'rgba(255,255,255,.10)');
        abg.addColorStop(1, 'rgba(255,255,255,.02)');
        wctx.fillStyle = abg;
        wctx.beginPath(); wctx.arc(abx, aby, abs2, 0, TAU()); wctx.fill();
        wctx.strokeStyle = 'rgba(255,255,255,.18)';
        wctx.lineWidth = .7;
        wctx.beginPath(); wctx.arc(abx, aby, abs2, 0, TAU()); wctx.stroke();
      }
      // 뜯기 시작할 자리(모서리) — 비닐이 살짝 들뜬 표시
      wctx.save();
      wctx.translate(cx + bagR * .78, cy - bagR * .78);
      wctx.rotate(.6);
      wctx.fillStyle = 'rgba(255,255,255,.55)';
      wctx.beginPath();
      wctx.moveTo(-R * .10, 0);
      wctx.quadraticCurveTo(0, -R * .085, R * .05, R * .02);
      wctx.quadraticCurveTo(0, R * .01, -R * .10, R * .012);
      wctx.closePath();
      wctx.fill();
      wctx.restore();
      // 라벨 스티커
      wctx.save();
      wctx.translate(cx + bagR * .30, cy - bagR * .44);
      wctx.rotate(-.12);
      wctx.fillStyle = 'rgba(255,253,246,.94)';
      roundRect(wctx, -R * .21, -R * .115, R * .42, R * .23, R * .04);
      wctx.fill();
      wctx.strokeStyle = 'rgba(150,120,70,.35)';
      wctx.lineWidth = 1;
      wctx.stroke();
      wctx.fillStyle = 'rgba(90,62,26,.82)';
      wctx.font = '700 ' + Math.round(R * .068) + 'px Pretendard, sans-serif';
      wctx.textAlign = 'center';
      wctx.fillText('1MIN', 0, -R * .010);
      wctx.font = '600 ' + Math.round(R * .042) + 'px Pretendard, sans-serif';
      wctx.fillStyle = 'rgba(120,92,50,.7)';
      wctx.fillText('WAX BALL', 0, R * .058);
      wctx.restore();
      wctx.restore();
      // 크림프(봉인) 가장자리
      wctx.strokeStyle = 'rgba(248,252,255,.62)';
      wctx.lineWidth = 1.5;
      wctx.beginPath();
      wctx.arc(cx, cy, bagR, 0, TAU());
      wctx.stroke();
      wctx.strokeStyle = 'rgba(170,196,226,.45)';
      wctx.lineWidth = 1;
      wctx.beginPath();
      roundRect(wctx, cx - bagR + 2.4, cy - bagR + 2.4, bagR * 2 - 4.8, bagR * 2 - 4.8, R * .09);
      wctx.stroke();
      wctx.strokeStyle = 'rgba(255,255,255,.20)';
      wctx.lineWidth = .8;
      for (var sx = -bagR * .9; sx <= bagR * .9; sx += bagR * .09) {
        wctx.beginPath(); wctx.moveTo(cx + sx, cy - bagR + 2); wctx.lineTo(cx + sx + 3, cy - bagR - 3); wctx.stroke();
        wctx.beginPath(); wctx.moveTo(cx + sx, cy + bagR - 2); wctx.lineTo(cx + sx + 3, cy + bagR + 3); wctx.stroke();
      }
      wctx.restore();

      // 벗겨진 자리 — 한 장의 필름이 통째로 말려 올라간다
      var poly = peelShape(1);
      if (poly && poly.length > 5) {
        wctx.globalCompositeOperation = 'destination-out';
        wctx.beginPath();
        for (var pp = 0; pp < poly.length; pp++) {
          var px3 = cx + poly[pp][0], py3 = cy + poly[pp][1];
          if (pp === 0) wctx.moveTo(px3, py3); else wctx.lineTo(px3, py3);
        }
        wctx.closePath();
        wctx.fillStyle = '#000'; wctx.fill();
        wctx.globalCompositeOperation = 'source-over';
      }
      ctx.drawImage(wrCv, 0, 0, cw * d, ch * d, 0, 0, cw, ch);

      if (poly && poly.length > 5) {
        var pathPoly = function (off) {
          ctx.beginPath();
          for (var q2 = 0; q2 < poly.length; q2++) {
            var qx2 = cx + poly[q2][0] + (off || 0), qy2 = cy + poly[q2][1] - (off || 0);
            if (q2 === 0) ctx.moveTo(qx2, qy2); else ctx.lineTo(qx2, qy2);
          }
          ctx.closePath();
        };
        ctx.save();
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        // 1) 껍질 위로 드리우는 그림자 (필름이 들뜬 느낌)
        pathPoly(3.2);
        ctx.strokeStyle = 'rgba(6,12,4,.16)';
        ctx.lineWidth = R * .16;
        ctx.stroke();
        // 2) 말려 올라간 필름 몸통 — 반투명 막
        pathPoly(0);
        ctx.strokeStyle = 'rgba(226,240,255,.24)';
        ctx.lineWidth = R * .072;
        ctx.stroke();
        ctx.strokeStyle = 'rgba(248,252,255,.55)';
        ctx.lineWidth = R * .040;
        ctx.stroke();
        // 3) 필름 두께의 밝은 중심선 (하이라이트)
        pathPoly(-.6);
        ctx.strokeStyle = 'rgba(255,255,255,.85)';
        ctx.lineWidth = Math.max(1.0, R * .012);
        ctx.stroke();
        // 4) 안쪽 그늘 (말린 틈)
        pathPoly(2.6);
        ctx.strokeStyle = 'rgba(10,20,8,.22)';
        ctx.lineWidth = Math.max(1.2, R * .016);
        ctx.stroke();
        // 5) 주름 — 경계에서 바깥으로 뻗는 잔 금
        ctx.strokeStyle = 'rgba(255,255,255,.42)';
        ctx.lineWidth = 1;
        for (var wq = 0; wq < poly.length; wq += 2) {
          var a1q = poly[wq], a2q = poly[(wq + 1) % poly.length];
          var mxq = (a1q[0] + a2q[0]) * .5, myq = (a1q[1] + a2q[1]) * .5;
          var lenq = Math.hypot(a2q[0] - a1q[0], a2q[1] - a1q[1]) || 1;
          var nxq = (a2q[1] - a1q[1]) / lenq, nyq = -(a2q[0] - a1q[0]) / lenq;
          var wl = R * (.10 + .16 * ((wq * 37) % 10) / 10);
          ctx.beginPath();
          ctx.moveTo(cx + mxq, cy + myq);
          ctx.lineTo(cx + mxq + nxq * wl, cy + myq + nyq * wl);
          ctx.stroke();
        }
        // 6) 찢긴 필름 조각 — 가장자리에 매달린 자락
        ctx.fillStyle = 'rgba(240,248,255,.34)';
        for (var fq = 0; fq < poly.length; fq += 5) {
          var fp = poly[fq], fp2 = poly[(fq + 3) % poly.length];
          var fx = cx + fp[0], fy = cy + fp[1];
          var gx = cx + fp2[0], gy = cy + fp2[1];
          ctx.beginPath();
          ctx.moveTo(fx, fy);
          ctx.lineTo(gx, gy);
          ctx.lineTo((fx + gx) * .5 - R * .05, (fy + gy) * .5 - R * .09);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = 'rgba(255,255,255,.55)';
          ctx.lineWidth = .9;
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    function setHint(txt) {
      var h = $('asmrHint');
      if (h) h.textContent = txt;
    }

    /* ── 메인 draw ─────────────────────────────────────── */
    function draw() {
      var now = performance.now();
      var breathe = 1 + Math.sin(now / 1600) * .004;
      softShadow(ctx, cx, cy + R * .96, R * .96 * (0.5 + .5 * S.remaining), R * .26, .40 * (0.5 + .5 * S.remaining));
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(breathe, breathe);
      ctx.translate(-cx, -cy);

      drawInner();
      drawCore();
      drawShell();
      paintSeams();
      drawDents();
      drawHoles();
      drawLifted();
      drawDrips();
      drawBits();
      drawWrap();

      // 누른 자리 물결
      for (var i = 0; i < S.rings.length; i++) {
        var r = S.rings[i];
        var k = r.t / r.life;
        ctx.globalAlpha = (1 - k) * .38;
        ctx.strokeStyle = 'rgba(255,255,255,.9)';
        ctx.lineWidth = 1.5 * (1 - k) + .3;
        ctx.beginPath();
        ctx.ellipse(cx + Math.cos(r.a) * r.d, cy + Math.sin(r.a) * r.d,
          r.r + k * R * .5, (r.r + k * R * .5) * .84, r.a, 0, TAU());
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
      ctx.restore();
    }

    function drawEars() {
      if (!isDonut()) return;
      var t = type();
      var g = ctx.createLinearGradient(cx - R, cy - R, cx + R, cy);
      g.addColorStop(0, t.glazeHi || t.shell[0]);
      g.addColorStop(.55, t.glaze || t.shell[1]);
      g.addColorStop(1, t.shell[2]);
      ctx.save();
      ctx.shadowColor = 'rgba(10,6,2,.28)';
      ctx.shadowBlur = 14;
      ctx.shadowOffsetY = 3;
      ctx.fillStyle = g;
      var i, sx;
      if (t.donut === 'bear') {
        for (i = 0; i < 2; i++) {
          sx = i ? .58 : -.58;
          ctx.beginPath(); ctx.arc(cx + sx * R, cy - R * .86, R * .24, 0, TAU()); ctx.fill();
        }
      } else if (t.donut === 'cat') {
        for (i = 0; i < 2; i++) {
          sx = i ? .5 : -.5;
          ctx.beginPath();
          ctx.moveTo(cx + sx * R - R * .18, cy - R * .60);
          ctx.quadraticCurveTo(cx + sx * R - R * .02, cy - R * 1.22, cx + sx * R + R * .19, cy - R * .84);
          ctx.quadraticCurveTo(cx + sx * R + R * .05, cy - R * .66, cx + sx * R - R * .18, cy - R * .60);
          ctx.closePath(); ctx.fill();
        }
      } else {
        for (i = 0; i < 2; i++) {
          sx = i ? .40 : -.40;
          ctx.save();
          ctx.translate(cx + sx * R, cy - R * .98);
          ctx.rotate(sx < 0 ? -.18 : .18);
          ctx.beginPath(); ctx.ellipse(0, 0, R * .145, R * .46, 0, 0, TAU()); ctx.fill();
          ctx.restore();
        }
      }
      ctx.restore();
      ctx.save();
      ctx.fillStyle = 'rgba(255,255,255,.30)';
      if (t.donut === 'bear') {
        for (i = 0; i < 2; i++) { sx = i ? .58 : -.58; ctx.beginPath(); ctx.arc(cx + sx * R, cy - R * .86, R * .13, 0, TAU()); ctx.fill(); }
      } else if (t.donut === 'rabbit') {
        for (i = 0; i < 2; i++) {
          sx = i ? .40 : -.40;
          ctx.save(); ctx.translate(cx + sx * R, cy - R * .99); ctx.rotate(sx < 0 ? -.18 : .18);
          ctx.beginPath(); ctx.ellipse(0, 0, R * .065, R * .30, 0, 0, TAU()); ctx.fill(); ctx.restore();
        }
      }
      ctx.restore();
    }

    return {
      layout: layout, reset: reset, pick: pick, setFill: setFill,
      pressAt: pressAt, dragInner: function () {}, down: down, move: move, up: up,
      update: update, draw: draw, setHint: setHint,
      fill: function () { return S.fill; },
      fillEmoji: function () { return curFill().e; },
      fillName: function () { return curFill().n; },
      remaining: function () { return S.remaining; },
      wrapOn: function () { return S.wrap > 0; },
      debugMat: function () { return ballCv ? ballCv.toDataURL('image/png') : ''; },
      state: function () {
        return {
          type: S.type, fill: S.fill, fillPick: fillPick, wrap: S.wrap, peel: +S.peel.toFixed(2),
          broken: S.broken, stress: S.stress, cracks: S.cracks.length, holes: S.gone,
          remaining: +S.remaining.toFixed(3), total: S.total, frags: S.frags.length,
          R: Math.round(R), cx: cx, cy: cy, tiles: S.tiles.length,
          live: S.tiles.filter(function (q) { return q.st < 2; }).length,
          ballCv: !!ballCv, ballKey: ballKey, shW: shCv ? shCv.width : 0
        };
      }
    };
  })();

  /* ═══════════════════════════════════════════════════════
     🍯 꿀 · 슬라임 — 재료마다 다르게 흐르고 부서진다
     생꿀은 눌린 자리에서 천천히 흘러내리고, 딸기 크런치는
     시럽과 알갱이가 밀리며, 샤베트는 서걱하고, 투명 슬라임은
     기포가 톡톡 터진다.
     ═══════════════════════════════════════════════════════ */
  var SLIME = (function () {
    var N = 96;
    var TYPES = {
      honey: {
        hi: '#fff1b8', mid: '#f0a91c', lo: '#8a4a02', rim: 'rgba(255,247,200,.85)',
        alpha: 1, wet: 1, drip: 'strand', particles: 0, bubbles: 0, sheen: 'rgba(255,252,220,.75)',
        label: '생꿀'
      },
      berry: {
        hi: '#ff9fb2', mid: '#d8163e', lo: '#5e0413', rim: 'rgba(255,214,226,.85)',
        alpha: 1, wet: .95, drip: 'syrup', particles: 1, bubbles: 0, sheen: 'rgba(255,226,234,.6)',
        label: '딸기 크런치'
      },
      sorbet: {
        hi: '#e8fbff', mid: '#93d8f0', lo: '#3a89ad', rim: 'rgba(240,252,255,.9)',
        alpha: 1, wet: .45, drip: 'none', particles: 2, bubbles: 0, sheen: 'rgba(255,255,255,.6)',
        label: '샤베트'
      },
      clear: {
        hi: 'rgba(236,252,255,.92)', mid: 'rgba(150,214,236,.62)', lo: 'rgba(64,132,170,.55)',
        rim: 'rgba(255,255,255,.95)', alpha: .86, wet: 1, drip: 'none', particles: 0, bubbles: 1,
        sheen: 'rgba(255,255,255,.8)', label: '투명 슬라임'
      }
    };
    var S = {
      type: 'honey', off: new Float32Array(N), vel: new Float32Array(N),
      press: null, birth: 0, seed: 1, lastSq: 0, gather: false,
      marks: [], bubbles: [], bits: [], drips: [], drops: [], splash: [],
      strands: [], puddle: 0, lastBubble: 0
    };
    var cx = 0, cy = 0, R = 100;

    function type() { return TYPES[S.type] || TYPES.honey; }

    function layout() {
      cx = cw / 2;
      cy = ch * 0.52;
      R = Math.min(cw * 0.30, ch * 0.205);
      R = Math.max(70, R);
      if (S.birth === 0) { S.type = (ITEMS.slime[picks.slime] || ITEMS.slime[0]).id; reset(true); }
    }

    function reset(silent) {
      S.off = new Float32Array(N);
      S.vel = new Float32Array(N);
      S.press = null;
      S.seed = Math.random() * 100;
      S.birth = performance.now();
      S.marks = []; S.drips = []; S.drops = []; S.splash = []; S.strands = [];
      S.puddle = 0;
      var t = type();
      S.bubbles = [];
      var nb = t.bubbles ? 16 : (t.drip === 'strand' ? 5 : 6);
      for (var i = 0; i < nb; i++) {
        S.bubbles.push({
          a: Math.random() * TAU(), r: Math.sqrt(Math.random()) * .55,
          s: rnd(.02, .07), ph: Math.random() * 6.28, sp: rnd(.3, .9), pop: 0
        });
      }
      S.bits = [];
      if (t.particles === 1) {
        // 딸기 크런치 알갱이
        for (var b = 0; b < 90; b++) {
          var a2 = Math.random() * TAU(), rr = Math.sqrt(Math.random()) * .84;
          S.bits.push({
            x: Math.cos(a2) * rr, y: Math.sin(a2) * rr * .92, s: rnd(.012, .028),
            rot: Math.random() * 6.28, kind: b % 5 === 0 ? 1 : 0
          });
        }
      } else if (t.particles === 2) {
        // 샤베트 얼음 알갱이
        for (var c = 0; c < 130; c++) {
          var a3 = Math.random() * TAU(), rr3 = Math.sqrt(Math.random()) * .9;
          S.bits.push({
            x: Math.cos(a3) * rr3, y: Math.sin(a3) * rr3 * .92, s: rnd(.006, .016),
            rot: Math.random() * 6.28, kind: 0
          });
        }
      }
      if (!silent) play('slimePress', .45);
    }

    function pick(idx) {
      S.type = ITEMS.slime[idx].id;
      picks.slime = idx;
      store('asmr.slime', idx);
      reset(true);
      play('slimePress', .45);
    }

    function blobR(a) {
      var i = Math.round((a + Math.PI) / TAU() * N) % N;
      if (i < 0) i += N;
      return R + (S.off[i] || 0);
    }

    function pressAt(px, py) {
      var lx = px - cx, ly = py - cy, d = Math.hypot(lx, ly), a = Math.atan2(ly, lx);
      if (d > blobR(a) * 1.08) return;
      var t = type();
      S.press = { x: lx, y: ly, lx: lx, ly: ly, t: performance.now() };
      var depth = R * .072 * (1 - .32 * clamp(d / R, 0, 1));
      for (var i = 0; i < N; i++) {
        var th = -Math.PI + (i + .5) / N * TAU();
        var w = Math.exp(-Math.pow(angDiff(th, a) / .62, 2));
        S.off[i] -= depth * w;
        S.vel[i] -= depth * w * .06;
      }
      // 아래쪽이 축 처진다
      for (var q2 = 0; q2 < N; q2++) {
        var th2 = -Math.PI + (q2 + .5) / N * TAU();
        var w2 = Math.exp(-Math.pow(angDiff(th2, Math.PI / 2) / .8, 2));
        S.off[q2] += depth * w2 * .20;
      }
      // 눌린 자리에서 재료가 밀려난다
      if (S.marks.length > 14) S.marks.shift();
      S.marks.push({ x: lx, y: ly, r: R * rnd(.10, .16), a: Math.random() * TAU(), t: 0 });
      // 알갱이 밀림
      for (var b = 0; b < S.bits.length; b++) {
        var q = S.bits[b];
        var qx = q.x * R, qy = q.y * R;
        var dd = Math.hypot(qx - lx, qy - ly);
        if (dd < R * .34) {
          var ang = Math.atan2(qy - ly, qx - lx);
          var push = (1 - dd / (R * .34)) * R * .06;
          q.x += Math.cos(ang) * push / R;
          q.y += Math.sin(ang) * push / R;
        }
      }
      // 기포 터뜨리기
      for (var bb = S.bubbles.length - 1; bb >= 0; bb--) {
        var bu = S.bubbles[bb];
        var bx = Math.cos(bu.a) * bu.r * R, by = Math.sin(bu.a) * bu.r * R;
        if (Math.hypot(bx - lx, by - ly) < R * .12 + bu.s * R) {
          S.bubbles.splice(bb, 1);
          S.bubbles.push({ a: Math.random() * TAU(), r: Math.sqrt(Math.random()) * .55, s: rnd(.02, .06), ph: 0, sp: rnd(.3, .9), pop: 0 });
          play(Math.random() < .5 ? 'bubble' : 'bubble2', .42, rnd(.9, 1.15));
          haptic(4);
          break;
        }
      }
      // 점성 있는 재료: 눌린 자리에서 줄기가 늘어난다
      if (t.drip === 'strand' || t.drip === 'syrup') {
        if (S.drips.length < 12 && Math.random() < .92) {
          S.drips.push({
            x: lx, y: ly, len: 0, v: 0, w: R * rnd(.02, .04),
            age: 0, max: t.drip === 'strand' ? 4.5 : 2.6, syrup: t.drip === 'syrup'
          });
        }
      } else if (t.particles === 2) {
        for (var sp = 0; sp < 5; sp++) {
          var sa = Math.random() * TAU();
          S.splash.push({
            x: cx + lx, y: cy + ly, vx: Math.cos(sa) * rnd(10, 45), vy: Math.sin(sa) * rnd(10, 45) - 20,
            r: R * rnd(.006, .014), life: 0, max: rnd(.4, .8)
          });
        }
      }
      if (performance.now() - S.lastSq > 150) {
        S.lastSq = performance.now();
        if (t.particles === 1) play('crunchBerry', .46, rnd(.94, 1.06));
        else play(Math.random() < .5 ? 'slimePress' : 'slimePress2', .5, rnd(.92, 1.08));
      }
      haptic(4);
    }

    function moveAt(px, py) {
      if (!S.press) return;
      var lx = px - cx, ly = py - cy;
      var dx = lx - S.press.lx, dy = ly - S.press.ly;
      var mag = Math.hypot(dx, dy);
      var t = type();
      if (mag > .4) {
        var a = Math.atan2(dy, dx);
        var pull = clamp(mag * .5, 0, R * .18);
        for (var i = 0; i < N; i++) {
          var th = -Math.PI + (i + .5) / N * TAU();
          var lead = Math.exp(-Math.pow(angDiff(th, a) / .70, 2));
          var trail = Math.exp(-Math.pow(angDiff(th, a + Math.PI) / .95, 2));
          S.off[i] += pull * lead * .55 - pull * trail * .26;
          S.vel[i] += pull * lead * .02;
        }
        cx = clamp(cx + dx * .07, R * 1.04, cw - R * 1.04);
        cy = clamp(cy + dy * .07, R * .92, ch - R * .92);
        if (performance.now() - S.lastSq > 210 && mag > 2.2) {
          S.lastSq = performance.now();
          play(t.drip === 'syrup' ? 'crunchBerry' : (Math.random() < .55 ? 'slimeStretch' : 'sticky'), .40, rnd(.9, 1.1));
        }
        // 끈적한 줄기
        if ((t.drip === 'strand' || t.drip === 'syrup') && mag > 3) {
          S.strands.push({ x1: lx, y1: ly, x2: lx - dx * 3.2, y2: ly - dy * 3.2, life: 0, max: .55, w: R * .028 });
          if (S.strands.length > 8) S.strands.shift();
        }
      }
      S.press.lx = lx; S.press.ly = ly; S.press.t = performance.now();
    }

    function up() { S.press = null; }

    function smooth() {
      S.gather = true;
      S.marks.forEach(function (m) { m.t = 99; });
      S.bubbles.forEach(function (b) { b.pop = 1; });
      S.drips = [];
      play('slimePress', .5, .86);
      haptic(6);
      toast('말랑하게 다듬었어 🍯', 1400);
    }

    function update(dt) {
      var s = Math.min(dt, .05) * 60;
      for (var i = 0; i < N; i++) {
        var k = S.gather ? .06 : .0014;
        var a = -k * S.off[i] - (S.gather ? .13 : .020) * S.vel[i];
        S.vel[i] += a * s;
        S.off[i] += S.vel[i] * s;
        S.off[i] = clamp(S.off[i], -R * .46, R * .34);
      }
      for (var p = 0; p < 3; p++) {
        for (var j = 0; j < N; j++) {
          var m = S.off[(j + 1) % N], q = S.off[(j + N - 1) % N];
          S.off[j] = S.off[j] * .91 + (m + q) * .045;
        }
      }
      S.marks.forEach(function (mm) { mm.t += dt; });
      S.bubbles.forEach(function (b) {
        b.ph += dt * b.sp;
        if (b.pop > 0) b.pop = Math.max(0, b.pop - dt * 3);
      });
      if (S.gather && Math.abs(Math.max.apply(null, Array.prototype.slice.call(S.off))) < .3) S.gather = false;
      // 흘러내리는 꿀줄기 / 시럽
      for (var d = S.drips.length - 1; d >= 0; d--) {
        var dr = S.drips[d];
        dr.age += dt;
        dr.v += dt * (dr.syrup ? 200 : 92);
        dr.len += dr.v * dt;
        if (dr.len > R * 1.25) {
          S.drops.push({ x: dr.x, y: dr.y + dr.len, vy: 40, r: dr.w * 1.3, life: 0, max: 1.1, syrup: dr.syrup });
          S.drips.splice(d, 1);
        } else if (dr.age > dr.max) S.drips.splice(d, 1);
      }
      for (var dp = S.drops.length - 1; dp >= 0; dp--) {
        var q2 = S.drops[dp];
        q2.life += dt; q2.vy += 900 * dt;
        q2.y += q2.vy * dt;
        if (q2.life > q2.max) S.drops.splice(dp, 1);
      }
      for (var st = S.strands.length - 1; st >= 0; st--) {
        S.strands[st].life += dt;
        if (S.strands[st].life > S.strands[st].max) S.strands.splice(st, 1);
      }
      for (var sp2 = S.splash.length - 1; sp2 >= 0; sp2--) {
        var q3 = S.splash[sp2];
        q3.life += dt; q3.vy += 620 * dt;
        q3.x += q3.vx * dt; q3.y += q3.vy * dt;
        if (q3.life > q3.max) S.splash.splice(sp2, 1);
      }
      S.puddle = Math.min(1, S.puddle + dt * .35);
    }

    function blobPath(c, grow) {
      c.beginPath();
      for (var i = 0; i <= N; i++) {
        var idx = i % N, a = -Math.PI + idx / N * TAU();
        var r = R + S.off[idx] + (grow || 0);
        var x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r * .94;
        if (i === 0) c.moveTo(x, y); else c.lineTo(x, y);
      }
      c.closePath();
    }

    function draw() {
      var t = type();
      var now = performance.now();
      var bob = Math.sin(now / 1700) * .005;

      // 바닥에 퍼진 웅덩이
      softShadow(ctx, cx, cy + R * .92, R * (0.86 + S.puddle * .18), R * .22, .34);
      ctx.save();
      ctx.globalAlpha = t.alpha * .82;
      var pg = ctx.createRadialGradient(cx - R * .1, cy + R * .84, R * .02, cx, cy + R * .86, R * .82);
      pg.addColorStop(0, t.hi);
      pg.addColorStop(.45, t.mid);
      pg.addColorStop(1, t.lo);
      ctx.fillStyle = pg;
      ctx.beginPath();
      ctx.ellipse(cx, cy + R * .88, R * (.66 + S.puddle * .16), R * .135, 0, 0, TAU());
      ctx.fill();
      // 웅덩이 테두리 하이라이트
      ctx.strokeStyle = 'rgba(255,255,255,.35)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(cx, cy + R * .88, R * (.66 + S.puddle * .16), R * .135, 0, Math.PI * 1.05, Math.PI * 1.95);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.28)';
      ctx.beginPath();
      ctx.ellipse(cx - R * .22, cy + R * .83, R * .12, R * .026, -.08, 0, TAU());
      ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(1 + bob, 1 + bob);
      ctx.translate(-cx, -cy);

      // 몸통
      blobPath(ctx);
      var g = ctx.createRadialGradient(cx - R * .32, cy - R * .40, R * .03, cx + R * .05, cy + R * .16, R * 1.16);
      g.addColorStop(0, t.hi);
      g.addColorStop(.42, t.mid);
      g.addColorStop(.86, t.lo);
      g.addColorStop(1, t.lo);
      ctx.globalAlpha = t.alpha;
      ctx.fillStyle = g;
      ctx.fill();
      ctx.globalAlpha = 1;

      ctx.save();
      blobPath(ctx);
      ctx.clip();

      // 속 굴절 · 광택
      var sh = ctx.createRadialGradient(cx - R * .34, cy - R * .44, 0, cx - R * .30, cy - R * .40, R * 1.05);
      sh.addColorStop(0, t.sheen);
      sh.addColorStop(.38, 'rgba(255,255,255,.10)');
      sh.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = sh;
      ctx.fillRect(cx - R * 1.4, cy - R * 1.4, R * 2.8, R * 2.8);

      // 아래쪽 반사광
      var wg = ctx.createRadialGradient(cx + R * .10, cy + R * .62, 0, cx + R * .10, cy + R * .60, R * .70);
      wg.addColorStop(0, 'rgba(255,244,200,.24)');
      wg.addColorStop(1, 'rgba(255,244,200,0)');
      ctx.fillStyle = wg;
      ctx.fillRect(cx - R, cy - R, R * 2, R * 2);

      // 점광 (또렷한 반사)
      var spg = ctx.createRadialGradient(cx - R * .31, cy - R * .35, 0, cx - R * .31, cy - R * .35, R * .19);
      spg.addColorStop(0, 'rgba(255,255,255,' + (.66 * t.wet) + ')');
      spg.addColorStop(.45, 'rgba(255,255,255,.16)');
      spg.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = spg;
      ctx.beginPath();
      ctx.ellipse(cx - R * .31, cy - R * .35, R * .155, R * .092, -.55, 0, TAU());
      ctx.fill();

      // 끈적한 액체의 긴 광택 — 왼쪽 위에서 아래로 흐르는 하이라이트
      var gl = ctx.createLinearGradient(cx - R * .52, cy - R * .62, cx - R * .10, cy + R * .10);
      gl.addColorStop(0, 'rgba(255,255,255,' + (.52 * t.wet) + ')');
      gl.addColorStop(.35, 'rgba(255,255,255,' + (.16 * t.wet) + ')');
      gl.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.strokeStyle = gl;
      ctx.lineWidth = R * .085;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - R * .40, cy - R * .52);
      ctx.bezierCurveTo(cx - R * .56, cy - R * .26, cx - R * .50, cy - R * .02, cx - R * .40, cy + R * .12);
      ctx.stroke();
      // 두꺼운 액체가 겹친 듯한 은은한 물결 띠
      for (var wv2 = 0; wv2 < 3; wv2++) {
        var wy0 = cy - R * .10 + wv2 * R * .26;
        var wg2 = ctx.createLinearGradient(0, wy0 - R * .05, 0, wy0 + R * .10);
        wg2.addColorStop(0, 'rgba(255,255,255,0)');
        wg2.addColorStop(.45, 'rgba(255,255,255,' + (.05 + wv2 * .012) + ')');
        wg2.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.strokeStyle = wg2;
        ctx.lineWidth = R * (.05 + wv2 * .012);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx - R * .78, wy0);
        ctx.bezierCurveTo(cx - R * .30, wy0 - R * .07, cx + R * .28, wy0 + R * .07, cx + R * .80, wy0 - R * .02);
        ctx.stroke();
      }
      // 테두리를 따라 도는 얇은 반사광 (젤리 림라이트)
      var rl = ctx.createLinearGradient(cx + R * .2, cy + R * .9, cx + R * .6, cy + R * .1);
      rl.addColorStop(0, 'rgba(255,255,255,' + (.42 * t.wet) + ')');
      rl.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.strokeStyle = rl;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(cx, cy, R * .965, Math.PI * .12, Math.PI * .52);
      ctx.stroke();

      // 재료별 알갱이
      if (t.particles === 1) {
        for (var b = 0; b < S.bits.length; b++) {
          var q = S.bits[b];
          var bx = cx + q.x * R, by = cy + q.y * R;
          ctx.save();
          ctx.translate(bx, by);
          ctx.rotate(q.rot);
          if (q.kind === 1) {
            ctx.fillStyle = 'rgba(255,240,246,.85)';
            ctx.beginPath();
            ctx.ellipse(0, 0, q.s * R * 1.5, q.s * R, 0, 0, TAU());
            ctx.fill();
          } else {
            ctx.fillStyle = 'rgba(120,6,26,.55)';
            roundRect(ctx, -q.s * R, -q.s * R * .7, q.s * R * 2, q.s * R * 1.4, q.s * R * .4);
            ctx.fill();
            ctx.fillStyle = 'rgba(255,180,190,.45)';
            ctx.fillRect(-q.s * R * .5, -q.s * R * .5, q.s * R * .7, q.s * R * .25);
          }
          ctx.restore();
        }
      } else if (t.particles === 2) {
        for (var c2 = 0; c2 < S.bits.length; c2++) {
          var q2 = S.bits[c2];
          ctx.fillStyle = 'rgba(255,255,255,' + (0.20 + (c2 % 4) * .12) + ')';
          ctx.fillRect(cx + q2.x * R, cy + q2.y * R, q2.s * R, q2.s * R);
        }
      }

      // 기포
      S.bubbles.forEach(function (bb) {
        var x = cx + Math.cos(bb.a) * bb.r * R;
        var y = cy + Math.sin(bb.a) * bb.r * R + Math.sin(bb.ph) * R * .01;
        var rr = bb.s * R * (1 + bb.pop * .8);
        var bg = ctx.createRadialGradient(x - rr * .35, y - rr * .40, 0, x, y, rr);
        bg.addColorStop(0, 'rgba(255,255,255,.72)');
        bg.addColorStop(.55, 'rgba(255,255,255,.14)');
        bg.addColorStop(1, 'rgba(255,255,255,.03)');
        ctx.fillStyle = bg;
        ctx.beginPath(); ctx.arc(x, y, rr, 0, TAU()); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,' + (.36 - bb.pop * .3) + ')';
        ctx.lineWidth = 1;
        ctx.stroke();
      });

      // 꾹 누른 자리 — 오목하게 들어가고 테두리가 젖어 번쩍인다
      if (S.press) {
        var pAge = (performance.now() - S.press.t) / 1000;
        var pk = Math.max(0, 1 - pAge / 1.15);
        if (pk > 0) {
          var ppx = cx + S.press.x, ppy = cy + S.press.y;
          var prr = R * (.34 - .05 * pk);
          var pdg = ctx.createRadialGradient(ppx + R * .02, ppy + R * .03, prr * .05, ppx, ppy, prr);
          pdg.addColorStop(0, 'rgba(0,0,0,' + (.26 * pk).toFixed(3) + ')');
          pdg.addColorStop(.55, 'rgba(0,0,0,' + (.10 * pk).toFixed(3) + ')');
          pdg.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = pdg;
          ctx.beginPath(); ctx.ellipse(ppx, ppy + prr * .05, prr, prr * .92, 0, 0, TAU()); ctx.fill();
          ctx.strokeStyle = 'rgba(255,255,255,' + (.40 * pk).toFixed(3) + ')';
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.arc(ppx, ppy + prr * .18, prr * .80, Math.PI * .16, Math.PI * .88);
          ctx.stroke();
        }
      }
      // 끌어당기면 눌렀던 자리와 손가락 사이가 끈적하게 이어진다
      if (S.press) {
        var gax = cx + S.press.x, gay = cy + S.press.y;
        var gbx = cx + (S.press.lx == null ? S.press.x : S.press.lx);
        var gby = cy + (S.press.ly == null ? S.press.y : S.press.ly);
        var gd = Math.hypot(gbx - gax, gby - gay);
        if (gd > R * .07) {
          var gwid = Math.max(3.2, R * .11 * (1 - Math.min(1, gd / (R * 1.05))));
          var gg = ctx.createLinearGradient(gax, gay, gbx, gby);
          gg.addColorStop(0, t.hi);
          gg.addColorStop(.55, t.mid);
          gg.addColorStop(1, t.lo);
          ctx.strokeStyle = gg;
          ctx.lineWidth = gwid;
          ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(gax, gay); ctx.lineTo(gbx, gby); ctx.stroke();
          ctx.strokeStyle = 'rgba(255,255,255,' + (.30 * t.wet) + ')';
          ctx.lineWidth = Math.max(1, gwid * .20);
          ctx.beginPath();
          ctx.moveTo(gax, gay - gwid * .16);
          ctx.quadraticCurveTo((gax + gbx) / 2, (gay + gby) / 2 - gwid * .22, gbx, gby - gwid * .12);
          ctx.stroke();
          ctx.fillStyle = 'rgba(255,255,255,.35)';
          ctx.beginPath(); ctx.arc(gbx - gwid * .2, gby - gwid * .25, gwid * .22, 0, TAU()); ctx.fill();
        }
      }
      // 손자국
      S.marks.forEach(function (m) {
        ctx.save();
        var mk = Math.max(0, 1 - m.t / 2.6);
        if (mk <= 0) return;
        ctx.globalAlpha = .34 * mk;
        var mx0 = cx + m.x, my0 = cy + m.y;
        var mg = ctx.createRadialGradient(mx0 + m.r * .10, my0 + m.r * .14, m.r * .06, mx0, my0, m.r * 1.10);
        mg.addColorStop(0, 'rgba(0,0,0,.5)');
        mg.addColorStop(.62, 'rgba(0,0,0,.16)');
        mg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = mg;
        ctx.beginPath(); ctx.ellipse(mx0, my0, m.r * 1.06, m.r * .92, m.a * .2, 0, TAU()); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,' + (.5 * mk).toFixed(3) + ')';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(mx0, my0 + m.r * .16, m.r * .86, Math.PI * .14, Math.PI * .86);
        ctx.stroke();
        ctx.restore();
      });

      ctx.restore();

      // 테두리 (위는 밝게, 아래는 어둡게)
      blobPath(ctx);
      var rg = ctx.createLinearGradient(cx - R, cy - R, cx + R, cy + R);
      rg.addColorStop(0, t.rim);
      rg.addColorStop(.5, 'rgba(255,255,255,.05)');
      rg.addColorStop(1, 'rgba(0,0,0,.26)');
      ctx.strokeStyle = rg;
      ctx.lineWidth = 1.8;
      ctx.stroke();

      // 점성 줄기 (늘어난 실)
      for (var s2 = 0; s2 < S.strands.length; s2++) {
        var st = S.strands[s2];
        var k2 = 1 - st.life / st.max;
        ctx.save();
        ctx.globalAlpha = k2 * .8;
        var sx1 = cx + st.x1, sy1 = cy + st.y1, sx2 = cx + st.x2, sy2 = cy + st.y2;
        var ctx2x = (sx1 + sx2) * .5, cty2 = (sy1 + sy2) * .5 + R * .03;
        ctx.strokeStyle = t.mid;
        ctx.lineWidth = st.w * (1 + k2 * .5);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(sx1, sy1);
        ctx.quadraticCurveTo(ctx2x, cty2, sx2, sy2);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,.30)';
        ctx.lineWidth = st.w * .34;
        ctx.beginPath();
        ctx.moveTo(sx1 - st.w * .2, sy1);
        ctx.quadraticCurveTo(ctx2x - st.w * .2, cty2 - st.w * .2, sx2, sy2);
        ctx.stroke();
        // 끝에 맺힌 방울
        var bdr = st.w * .85;
        var bdg = ctx.createRadialGradient(sx2 - bdr * .3, sy2 - bdr * .35, 0, sx2, sy2, bdr);
        bdg.addColorStop(0, t.hi); bdg.addColorStop(.55, t.mid); bdg.addColorStop(1, t.lo);
        ctx.fillStyle = bdg;
        ctx.beginPath(); ctx.arc(sx2, sy2, bdr, 0, TAU()); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.45)';
        ctx.beginPath(); ctx.arc(sx2 - bdr * .3, sy2 - bdr * .34, bdr * .3, 0, TAU()); ctx.fill();
        ctx.restore();
      }

      // 흘러내리는 방울/줄기
      for (var d2 = 0; d2 < S.drips.length; d2++) {
        var dr = S.drips[d2];
        var x0 = cx + dr.x, y0 = cy + dr.y;
        var wob = Math.sin(now / 700 + d2) * R * .012;
        ctx.save();
        ctx.strokeStyle = dr.syrup ? '#c41230' : t.mid;
        ctx.lineWidth = dr.w;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.bezierCurveTo(x0 + wob, y0 + dr.len * .35, x0 - wob, y0 + dr.len * .7, x0 + wob * .4, y0 + dr.len);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,.42)';
        ctx.lineWidth = dr.w * .28;
        ctx.beginPath();
        ctx.moveTo(x0 - dr.w * .2, y0);
        ctx.bezierCurveTo(x0 + wob - dr.w * .2, y0 + dr.len * .35, x0 - wob - dr.w * .2, y0 + dr.len * .7, x0 + wob * .4 - dr.w * .2, y0 + dr.len);
        ctx.stroke();
        var rr2 = dr.w * .95;
        var dg = ctx.createRadialGradient(x0 + wob * .4 - rr2 * .3, y0 + dr.len - rr2 * .3, 0, x0 + wob * .4, y0 + dr.len, rr2);
        dg.addColorStop(0, dr.syrup ? '#ff7d94' : t.hi);
        dg.addColorStop(.6, dr.syrup ? '#b70f2c' : t.mid);
        dg.addColorStop(1, t.lo);
        ctx.fillStyle = dg;
        ctx.beginPath();
        ctx.arc(x0 + wob * .4, y0 + dr.len, rr2, 0, TAU());
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.5)';
        ctx.beginPath();
        ctx.arc(x0 + wob * .4 - rr2 * .3, y0 + dr.len - rr2 * .35, rr2 * .22, 0, TAU());
        ctx.fill();
        ctx.restore();
      }
      // 떨어진 방울
      for (var d3 = 0; d3 < S.drops.length; d3++) {
        var q4 = S.drops[d3];
        var kk = 1 - q4.life / q4.max;
        ctx.save();
        ctx.globalAlpha = clamp(kk * 1.4, 0, 1);
        var gg = ctx.createRadialGradient(cx + q4.x - q4.r * .3, cy + q4.y - q4.r * .35, 0, cx + q4.x, cy + q4.y, q4.r);
        gg.addColorStop(0, q4.syrup ? '#ff8fa3' : t.hi);
        gg.addColorStop(.6, q4.syrup ? '#b70f2c' : t.mid);
        gg.addColorStop(1, t.lo);
        ctx.fillStyle = gg;
        ctx.beginPath();
        ctx.ellipse(cx + q4.x, cy + q4.y, q4.r * .8, q4.r, 0, 0, TAU());
        ctx.fill();
        ctx.restore();
      }
      // 샤베트 부스러기
      for (var s3 = 0; s3 < S.splash.length; s3++) {
        var sp3 = S.splash[s3];
        ctx.globalAlpha = clamp(1 - sp3.life / sp3.max, 0, 1);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(sp3.x, sp3.y, sp3.r, sp3.r);
        ctx.globalAlpha = 1;
      }
      ctx.restore();
    }

    return {
      layout: layout, reset: reset, pick: pick, pressAt: pressAt, moveAt: moveAt, up: up,
      smooth: smooth, update: update, draw: draw,
      state: function () {
        return {
          type: S.type, marks: S.marks.length, bubbles: S.bubbles.length,
          drips: S.drips.length, bits: S.bits.length,
          maxOff: +Math.max.apply(null, Array.prototype.slice.call(S.off).map(Math.abs)).toFixed(1)
        };
      }
    };
  })();
  try { window.__1MIN_SLIME = SLIME; } catch (e) {}
  try { window.__1MIN_WAX = WAX; } catch (e) {}

  /* ═══════════════════════════════════════════════════════════
     🫧 뽁뽁이 (에어캡) — 무한 터뜨리기
     · 시트를 그리드로 깔고, 누르거나 문지르면 지나간 칸이 터진다
     · 소리는 자체 합성(asmr_bubble_*) · 계열 동시 발음 3개 제한 + 45ms 스로틀
     ═══════════════════════════════════════════════════════════ */
  var BUBBLE = (function () {
    var TYPES = {
      classic: { cols: 7, r: 1.00, tint: ['#eaf2ff', '#c8dcff'] },
      big:     { cols: 5, r: 1.00, tint: ['#e8f6ff', '#bfe4ff'] },
      mini:    { cols: 9, r: 1.00, tint: ['#f2ecff', '#d8ccff'] }
    };
    var S = { type: 'classic', cells: [], popped: 0, total: 0, rings: [], bits: [], popMarks: [],
              seed: 1, lastPop: 0, wx: 0, wy: 0, drag: false, rows: 0, cols: 0, step: 0 };
    var sheet = { x: 0, y: 0, w: 0, h: 0 };

    function type() { return TYPES[S.type] || TYPES.classic; }

    function layout() {
      var m = 12, topPad = 34, botPad = 10;
      var t = type();
      var availW = cw - m * 2, availH = ch - topPad - botPad;
      if (availW < 40 || availH < 40) return;
      var cols = t.cols;
      var step = availW / cols;
      var rows = Math.max(4, Math.floor(availH / step));
      // 남는 세로 공간에 맞춰 한 칸을 조금 키우거나 줄여 딱 맞춘다
      step = Math.min(step, availH / rows);
      rows = Math.max(4, Math.floor(availH / step));
      sheet.w = cols * step;
      sheet.h = rows * step;
      sheet.x = (cw - sheet.w) / 2;
      sheet.y = topPad + (availH - sheet.h) / 2;
      S.rows = rows; S.cols = cols; S.step = step; S.rr = step * .44 * t.r;
      resetCells(true, true);       // 주소창 접힘·회전으로 판 크기가 바뀌어도 터뜨린 칸은 그대로
    }

    function resetCells(silent, keepPops) {
      var t = type();
      var step = S.step || 12;
      /* 터뜨린 자리는 판(시트) 안 비율 좌표로 기억해 둔다 —
         주소창이 접혀 판 높이가 바뀌어도 터뜨린 기포가 되살아나지 않는다 */
      var marks = keepPops ? S.popMarks.slice() : [];
      if (!keepPops) S.popMarks = [];
      S.cells = [];
      S.popped = 0;
      S.rings = []; S.bits = [];
      for (var ry = 0; ry < S.rows; ry++) {
        for (var rx = 0; rx < S.cols; rx++) {
          S.cells.push({
            x: sheet.x + step * (rx + .5),
            y: sheet.y + step * (ry + .5),
            r: step * .435 * t.r * (.97 + Math.random() * .06),
            pop: 0, jitter: Math.random() * 6.28
          });
        }
      }
      S.total = S.cells.length;
      if (marks.length) {
        /* 비율 좌표를 가장 가까운 칸 하나로 스냅한다 (중복 없이 정확히 되살리지 않는다) */
        for (var mk = 0; mk < marks.length; mk++) {
          var rx2 = Math.round(marks[mk].u * S.cols - .5);
          var ry2 = Math.round(marks[mk].v * S.rows - .5);
          if (rx2 < 0 || ry2 < 0 || rx2 >= S.cols || ry2 >= S.rows) continue;
          var c2 = S.cells[ry2 * S.cols + rx2];
          if (!c2 || c2.pop) continue;
          c2.pop = performance.now() - 1000;   // 이미 터진 칸
          S.popped++;
        }
      }
      S.seed = Math.random() * 100;
      if (!silent) play('bubbleSheet', .5);
    }

    function reset(silent) { resetCells(!!silent); }

    function remaining() { return S.total - S.popped; }

    function pop(cell, px, py) {
      if (cell.pop) return false;
      cell.pop = performance.now();
      S.popped++;
      if (sheet.w > 0 && sheet.h > 0) {
        S.popMarks.push({ u: (cell.x - sheet.x) / sheet.w, v: (cell.y - sheet.y) / sheet.h });
        if (S.popMarks.length > 400) S.popMarks.shift();
      }
      S.rings.push({ x: cell.x, y: cell.y, r: cell.r, t: 0, max: .30 });
      // 필름 부스러기
      var n = 3 + Math.floor(Math.random() * 3);
      for (var i = 0; i < n; i++) {
        var a = Math.random() * TAU();
        S.bits.push({ x: cell.x + Math.cos(a) * cell.r * .7, y: cell.y + Math.sin(a) * cell.r * .55,
          vx: Math.cos(a) * rnd(16, 54), vy: Math.sin(a) * rnd(10, 40) - 12, life: 0, max: rnd(.22, .42), r: rnd(.7, 1.7) });
      }
      return true;
    }

    function popAt(px, py, drag) {
      var now = performance.now();
      if (now - S.lastPop < (drag ? 42 : 26)) return;
      var hit = null;
      for (var i = 0; i < S.cells.length; i++) {
        var c = S.cells[i];
        if (c.pop) continue;
        var d = Math.hypot(c.x - px, c.y - py);
        if (d <= c.r * 1.02) { hit = c; break; }
      }
      if (!hit) return;
      S.lastPop = now;
      if (pop(hit, px, py)) {
        var k = 1 + Math.floor(Math.random() * 3);
        play('bubblePop' + k, .5, .94 + Math.random() * .16);
        haptic(6);
        updateHint();
      }
    }

    function down(px, py) { S.wx = px; S.wy = py; S.drag = false; popAt(px, py, false); }
    function moveAt(px, py) {
      // 문지르면 지나간 자리를 따라 터진다 — 중간 지점도 훑어 빠짐없이
      var d = Math.hypot(px - S.wx, py - S.wy);
      var steps = Math.max(1, Math.min(6, Math.round(d / (S.rr || 10))));
      for (var s = 1; s <= steps; s++) {
        popAt(S.wx + (px - S.wx) * s / steps, S.wy + (py - S.wy) * s / steps, true);
      }
      S.wx = px; S.wy = py;
      S.drag = true;
    }
    function up() { S.drag = false; }

    function pick(i) {
      var keys = Object.keys(TYPES);
      var id = keys[clamp(i, 0, keys.length - 1)];
      if (!id) return;
      S.type = id;
      picks.bubble = i;
      store('asmr.bubble', i);
      S.cells = [];                     // 판 종류를 바꾸면 새 시트 (터뜨린 자리 승계 없음)
      S.popMarks = [];
      layout();
      play('bubbleSheet', .5);
      updateHint();
    }

    function update(dt) {
      for (var i = S.rings.length - 1; i >= 0; i--) {
        var g = S.rings[i]; g.t += dt;
        if (g.t >= g.max) S.rings.splice(i, 1);
      }
      for (var b = S.bits.length - 1; b >= 0; b--) {
        var p = S.bits[b];
        p.life += dt;
        if (p.life >= p.max) { S.bits.splice(b, 1); continue; }
        p.vy += 210 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      }
    }

    function rrPath(c, x, y, w, h, r) {
      r = Math.min(r, w / 2, h / 2);
      c.beginPath();
      c.moveTo(x + r, y);
      c.arcTo(x + w, y, x + w, y + h, r);
      c.arcTo(x + w, y + h, x, y + h, r);
      c.arcTo(x, y + h, x, y, r);
      c.arcTo(x, y, x + w, y, r);
      c.closePath();
    }

    function draw() {
      if (!ctx) return;
      var t = type();
      ctx.save();
      // 비닐 시트 — 안쪽이 살짝 밝은 반투명 필름
      rrPath(ctx, sheet.x, sheet.y, sheet.w, sheet.h, 12);
      var sg = ctx.createLinearGradient(sheet.x, sheet.y, sheet.x + sheet.w * .7, sheet.y + sheet.h);
      sg.addColorStop(0, 'rgba(255,255,255,.20)');
      sg.addColorStop(.42, 'rgba(226,238,252,.10)');
      sg.addColorStop(1, 'rgba(255,255,255,.16)');
      ctx.fillStyle = sg;
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.34)';
      ctx.lineWidth = 1;
      ctx.stroke();
      // 비닐 특유의 비스듬한 광택
      ctx.save();
      rrPath(ctx, sheet.x, sheet.y, sheet.w, sheet.h, 12);
      ctx.clip();
      ctx.globalAlpha = .055;
      ctx.fillStyle = '#ffffff';
      for (var gx = -sheet.h; gx < sheet.w; gx += 52) {
        ctx.beginPath();
        ctx.moveTo(sheet.x + gx, sheet.y + sheet.h);
        ctx.lineTo(sheet.x + gx + 18, sheet.y + sheet.h);
        ctx.lineTo(sheet.x + gx + 18 + sheet.h * .5, sheet.y);
        ctx.lineTo(sheet.x + gx + sheet.h * .5, sheet.y);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      for (var i = 0; i < S.cells.length; i++) {
        var c = S.cells[i];
        if (!c.pop) {
          // 기포 아래 그림자 — 판이 오목하게 눌린 느낌
          ctx.fillStyle = 'rgba(10,20,36,.10)';
          ctx.beginPath();
          ctx.ellipse(c.x, c.y + c.r * .18, c.r * 1.02, c.r * .96, 0, 0, TAU());
          ctx.fill();
          // 살아있는 기포 — 위쪽 하이라이트가 있는 반투명 돔
          var g = ctx.createRadialGradient(c.x - c.r * .32, c.y - c.r * .38, c.r * .08,
                                           c.x, c.y, c.r * 1.04);
          g.addColorStop(0, 'rgba(255,255,255,.95)');
          g.addColorStop(.34, 'rgba(247,252,255,.72)');
          g.addColorStop(.72, 'rgba(214,232,250,.46)');
          g.addColorStop(1, 'rgba(166,196,228,.30)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(c.x, c.y, c.r, 0, TAU());
          ctx.fill();
          ctx.strokeStyle = 'rgba(255,255,255,.62)';
          ctx.lineWidth = .9;
          ctx.stroke();
          // 아래쪽 반사 테두리
          ctx.strokeStyle = 'rgba(200,224,250,.42)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(c.x, c.y, c.r * .84, Math.PI * .18, Math.PI * .82);
          ctx.stroke();
          // 작은 반사광
          ctx.fillStyle = 'rgba(255,255,255,.92)';
          ctx.beginPath();
          ctx.ellipse(c.x - c.r * .34, c.y - c.r * .38, c.r * .24, c.r * .15, -.55, 0, TAU());
          ctx.fill();
          ctx.globalAlpha = .55;
          ctx.beginPath();
          ctx.arc(c.x + c.r * .30, c.y + c.r * .34, c.r * .10, 0, TAU());
          ctx.fill();
          ctx.globalAlpha = 1;
        } else {
          // 터진 자리 — 눌린 비닐 주름
          var age = (performance.now() - c.pop) / 1000;
          ctx.globalAlpha = 1;
          // 터진 자리 — 눌려 붙은 비닐 (밝은 주름 + 오목한 그림자)
          var pg2 = ctx.createRadialGradient(c.x, c.y - c.r * .1, c.r * .05, c.x, c.y, c.r);
          pg2.addColorStop(0, 'rgba(214,227,244,.62)');
          pg2.addColorStop(.55, 'rgba(194,213,238,.56)');
          pg2.addColorStop(.88, 'rgba(232,242,255,.46)');
          pg2.addColorStop(1, 'rgba(255,255,255,.22)');
          ctx.fillStyle = pg2;
          ctx.beginPath();
          ctx.ellipse(c.x, c.y, c.r * .95, c.r * .82, 0, 0, TAU());
          ctx.fill();
          ctx.strokeStyle = 'rgba(255,255,255,.60)';
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.ellipse(c.x, c.y, c.r * .95, c.r * .82, 0, 0, TAU());
          ctx.stroke();
          // 찢긴 필름 주름 — 중심에서 뻗는 5가닥
          ctx.lineCap = 'round';
          for (var k = 0; k < 5; k++) {
            var a = c.jitter + k * 1.256;
            ctx.strokeStyle = k % 2 ? 'rgba(255,255,255,.70)' : 'rgba(214,232,252,.60)';
            ctx.lineWidth = k % 2 ? 1.3 : .95;
            ctx.beginPath();
            ctx.moveTo(c.x + Math.cos(a) * c.r * .14, c.y + Math.sin(a) * c.r * .12);
            ctx.quadraticCurveTo(
              c.x + Math.cos(a + .34) * c.r * .58, c.y + Math.sin(a + .34) * c.r * .48,
              c.x + Math.cos(a) * c.r * .93, c.y + Math.sin(a) * c.r * .78);
            ctx.stroke();
          }
          // 오목하게 남은 가운데 그늘
          var dg2 = ctx.createRadialGradient(c.x, c.y, 0, c.x, c.y, c.r * .40);
          dg2.addColorStop(0, 'rgba(76,98,130,.35)');
          dg2.addColorStop(1, 'rgba(10,18,32,0)');
          ctx.fillStyle = dg2;
          ctx.beginPath();
          ctx.arc(c.x, c.y, c.r * .40, 0, TAU());
          ctx.fill();
        }
      }

      // 터질 때 퍼지는 고리
      for (var r2 = 0; r2 < S.rings.length; r2++) {
        var g2 = S.rings[r2];
        var k2 = g2.t / g2.max;
        ctx.globalAlpha = (1 - k2) * .55;
        ctx.strokeStyle = 'rgba(255,255,255,.9)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(g2.x, g2.y, g2.r * (1 + k2 * 1.15), 0, TAU());
        ctx.stroke();
      }
      // 필름 부스러기
      for (var b2 = 0; b2 < S.bits.length; b2++) {
        var p2 = S.bits[b2];
        ctx.globalAlpha = clamp(1 - p2.life / p2.max, 0, 1) * .7;
        ctx.fillStyle = 'rgba(235,245,255,.9)';
        ctx.fillRect(p2.x, p2.y, p2.r, p2.r);
      }
      ctx.globalAlpha = 1;
      ctx.restore();
    }

    layout();

    return {
      layout: layout, reset: reset, pick: pick, up: up, update: update, draw: draw,
      down: down, moveAt: moveAt,
      remaining: remaining, total: function () { return S.total; },
      state: function () {
        return { type: S.type, total: S.total, popped: S.popped, left: remaining(),
                 rows: S.rows, cols: S.cols, drag: S.drag,
                 step: S.step, sx: sheet.x, sy: sheet.y, sw: sheet.w, sh: sheet.h };
      },
      label: function () { return ITEMS.bubble[picks.bubble] ? ITEMS.bubble[picks.bubble].n : '뽁뽁이'; }
    };
  })();
  try { window.__1MIN_BUBBLE = BUBBLE; } catch (e) {}

  /* ═══════════════════════════════════════════════════════════
     ⌨️ 기계식 키보드 — 청축 / 적축 / 갈축 타건
     · 누르면 키캡이 내려앉고 딸깍, 손을 떼면 스프링 복귀음
     · 키캡 색은 랜덤 파스텔 · 소리는 자체 합성(asmr_key_*)
     ═══════════════════════════════════════════════════════════ */
  var KEYS = (function () {
    var AXES = {
      blue:  { label: '청축', sfx: 'keyBlue', tick: 0.045, accent: '#bcd8ff' },
      red:   { label: '적축', sfx: 'keyRed',  tick: 0.055, accent: '#ffcdd6' },
      brown: { label: '갈축', sfx: 'keyBrown', tick: 0.050, accent: '#f4dfc4' }
    };
    var ROWS = ['QWERTYU', 'ASDFGHJ', 'ZXCVBNM', '1234567'];
    var CAPS = ['#dbeafe', '#c9d9f6', '#e8efff', '#e6e1ff', '#ffe6ee', '#dcf7ea', '#fff3d6'];
    var S = { type: 'blue', keys: [], pressed: null, last: 0, cx: 0, cy: 0, kw: 0, kh: 0, gap: 4, seed: 1 };
    var base = { x: 0, y: 0, w: 0, h: 0 };

    function axis() { return AXES[S.type] || AXES.blue; }

    function layout() {
      var m = 12;
      base.w = cw - m * 2;
      base.x = m;
      var rows = ROWS.length + 1;              // + 스페이스 줄
      var cols = 7;
      var gap = Math.max(4, base.w * .012);
      var kw = (base.w - gap * (cols - 1)) / cols;
      var kh = Math.min(kw * 1.12, (ch - 30) / rows / 1.10);
      S.gap = gap; S.kh = kh; S.kw = kw;
      var totalH = rows * kh + (rows - 1) * gap;
      base.y = Math.max(8, (ch - totalH) / 2 - 2);
      S.cx = cw / 2;
      buildKeys();
    }

    function buildKeys() {
      var kw = S.kw, kh = S.kh, gap = S.gap;
      S.keys = [];
      var y = base.y;
      var seed = S.seed;
      ROWS.forEach(function (row, ri) {
        var n = row.length;
        var rowW = n * kw + (n - 1) * gap;
        var x0 = (cw - rowW) / 2;
        for (var i = 0; i < n; i++) {
          var ch2 = row[i];
          if (ch2 === ' ') continue;                       // 가운데 빈 칸
          // 같은 키는 다시 열어도 같은 색, 섞으면 새 색 (랜덤 키캡)
          var h = (seed * 31 + ri * 17 + i * 7 + ch2.charCodeAt(0)) % CAPS.length;
          S.keys.push({
            x: x0 + i * (kw + gap), y: y, w: kw, h: kh,
            label: ch2, row: ri, down: 0, at: 0, tint: CAPS[h]
          });
        }
        y += kh + gap;
      });
      // 마지막 줄: ESC + 스페이스 + ⌫
      var restW = base.w;
      var smallW = kw * 1.55;
      var spaceW = restW - smallW * 2 - gap * 2;
      var sx = base.x;
      S.keys.push({ x: sx, y: y, w: smallW, h: kh, label: 'ESC', row: 4, down: 0, at: 0, tint: axis().accent });
      S.keys.push({ x: sx + smallW + gap, y: y, w: spaceW, h: kh, label: '', row: 4, down: 0, at: 0, tint: '#e7eefc', space: 1 });
      S.keys.push({ x: sx + smallW + gap + spaceW + gap, y: y, w: smallW, h: kh, label: '⌫', row: 4, down: 0, at: 0, tint: '#e7eefc' });
    }

    function cadjust(hex, d) {
      try {
        var n = parseInt(hex.slice(1), 16);
        var r = clamp(((n >> 16) & 255) * (1 + d), 0, 255) | 0;
        var g = clamp(((n >> 8) & 255) * (1 + d), 0, 255) | 0;
        var b = clamp((n & 255) * (1 + d), 0, 255) | 0;
        return 'rgb(' + r + ',' + g + ',' + b + ')';
      } catch (e) { return hex; }
    }

    function hit(px, py) {
      for (var i = S.keys.length - 1; i >= 0; i--) {
        var k = S.keys[i];
        if (px >= k.x - 1 && px <= k.x + k.w + 1 && py >= k.y - 1 && py <= k.y + k.h + 1) return k;
      }
      return null;
    }

    function tap(k) {
      var ax = axis();
      var now = performance.now();
      if (now - S.last < ax.tick * 1000) { k.down = 1; return; }
      S.last = now;
      k.down = 1;
      k.at = now;
      var v = 1 + Math.floor(Math.random() * 2);
      play(ax.sfx + v, .5, .95 + Math.random() * .12);
      haptic(5);
      // 손을 떼면 키캡이 돌아오는 소리
      var kk = k;
      clearTimeout(kk._up);
      kk._up = setTimeout(function () {
        play('keyUp', .34, .96 + Math.random() * .1);
        if (kk.down && performance.now() - kk.at > 70) kk.down = 0;
      }, 70);
      clearTimeout(k._rel);
      k._rel = setTimeout(function () { k.down = 0; }, 120);
    }

    function down(px, py) {
      var k = hit(px, py);
      S.pressed = k;
      if (k) tap(k);
    }

    function moveAt(px, py) {
      var k = hit(px, py);
      if (k && k !== S.pressed) {
        if (S.pressed) S.pressed.down = 0;
        S.pressed = k;
        tap(k);
      }
    }

    function up() {
      if (S.pressed) {
        var k = S.pressed;
        clearTimeout(k._rel);
        k._rel = setTimeout(function () { k.down = 0; }, 60);
      }
      S.pressed = null;
    }

    function pick(i) {
      var ids = Object.keys(AXES);
      var id = ids[clamp(i, 0, ids.length - 1)];
      if (!id) return;
      S.type = id;
      picks.keys = i;
      store('asmr.keys', i);
      buildKeys();
      play('metalClick', .35, 1.05);
      updateHint();
    }

    function shuffle() {
      S.seed = 1 + Math.floor(Math.random() * 997);
      buildKeys();
      play('keyUp', .45, 1.0);
      toast('🎨 키캡을 새로 섞었어 · ' + axis().label, 1300);
    }

    function reset() { buildKeys(); }

    function update(dt) {}
    function rrPath2(c, x, y, w, h, r) {
      r = Math.min(r, w / 2, h / 2);
      c.beginPath();
      c.moveTo(x + r, y);
      c.arcTo(x + w, y, x + w, y + h, r);
      c.arcTo(x + w, y + h, x, y + h, r);
      c.arcTo(x, y + h, x, y, r);
      c.arcTo(x, y, x + w, y, r);
      c.closePath();
    }

    function draw() {
      if (!ctx) return;
      // 케이스
      var ax = axis();
      ctx.save();
      rrPath2(ctx, base.x - 4, base.y - 8, base.w + 8, (S.kh + S.gap) * 5 + 6, 14);
      var cg = ctx.createLinearGradient(base.x, base.y, base.x, base.y + (S.kh + S.gap) * 5);
      cg.addColorStop(0, 'rgba(28,36,52,.62)');
      cg.addColorStop(1, 'rgba(14,20,32,.72)');
      ctx.fillStyle = cg;
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.14)';
      ctx.lineWidth = 1;
      ctx.stroke();

      for (var i = 0; i < S.keys.length; i++) {
        var k = S.keys[i];
        var pr = k.down ? 1 : 0;
        var dy = pr * Math.min(6, k.h * .22);
        // 키캡 그림자
        ctx.fillStyle = 'rgba(0,0,0,.30)';
        rrPath2(ctx, k.x + 1, k.y + 2.5, k.w, k.h, Math.min(7, k.h * .22));
        ctx.fill();
        // 키캡 몸통
        rrPath2(ctx, k.x, k.y + dy, k.w, k.h - dy, Math.min(7, k.h * .22));
        var kg = ctx.createLinearGradient(k.x, k.y + dy, k.x, k.y + k.h);
        kg.addColorStop(0, pr ? cadjust(k.tint, -.14) : k.tint);
        kg.addColorStop(1, pr ? cadjust(ax.accent, -.26) : cadjust(k.tint, -.16));
        ctx.fillStyle = kg;
        ctx.fill();
        ctx.strokeStyle = pr ? 'rgba(255,255,255,.45)' : 'rgba(255,255,255,.22)';
        ctx.lineWidth = .8;
        ctx.stroke();
        // 윗면 하이라이트
        ctx.globalAlpha = pr ? .10 : .30;
        ctx.fillStyle = '#ffffff';
        rrPath2(ctx, k.x + 2, k.y + dy + 1.6, k.w - 4, (k.h - dy) * .46, Math.min(5, k.h * .18));
        ctx.fill();
        ctx.globalAlpha = 1;
        // 글자
        if (k.label) {
          ctx.fillStyle = pr ? 'rgba(30,42,60,.45)' : 'rgba(38,52,74,.72)';
          ctx.font = '700 ' + Math.round(Math.min(k.h * .40, k.w * .52)) + 'px "Pretendard","Apple SD Gothic Neo",system-ui,sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(k.label, k.x + k.w / 2, k.y + dy + (k.h - dy) * .55);
        }
      }
      ctx.restore();
    }

    layout();

    return {
      layout: layout, reset: reset, shuffle: shuffle, pick: pick,
      down: down, moveAt: moveAt, up: up, update: update, draw: draw,
      state: function () {
        var d = 0;
        for (var i = 0; i < S.keys.length; i++) if (S.keys[i].down) d++;
        return { type: S.type, keys: S.keys.length, down: d, pressed: !!S.pressed };
      },
      label: function () { return '⌨️ ' + axis().label; }
    };
  })();
  try { window.__1MIN_KEYS = KEYS; } catch (e) {}

  /* ── 모드 디스패치 ────────────────────────────────────── */
  var cur = null;
  function mod() {
    if (mode === 'slime') return SLIME;
    if (mode === 'bubble') return BUBBLE;
    if (mode === 'keys') return KEYS;
    return WAX;
  }
  function idx() { return picks[mode] || 0; }

  function setMode(m, silent) {
    if (['wax', 'slime', 'bubble', 'keys'].indexOf(m) < 0) return;
    if (m !== mode) resetPointers();
    mode = m;
    store('asmr.mode', m);
    var tabs = document.querySelectorAll('#asmrModes button');
    Array.prototype.forEach.call(tabs, function (b) {
      b.classList.toggle('on', b.getAttribute('data-am') === m);
    });
    renderItems();
    renderActions();
    cur = mod();
    if (room === 'asmr') preloadMode(m);
    if (!silent && room === 'asmr') {
      play('metalClick', .25, 1.1);
    }
    updateHint();
    if (room === 'asmr' && mode === 'wax' && !silent && !waxPicked) setTimeout(openWaxPick, 260);
  }

  function renderItems() {
    var box = $('asmrItems');
    if (!box) return;
    var list = ITEMS[mode], h = '';
    for (var i = 0; i < list.length; i++) {
      h += '<button type="button" class="aitem' + (i === idx() ? ' on' : '') + '" data-i="' + i + '" aria-pressed="' + (i === idx()) + '">' +
        '<b>' + list[i].e + '</b><span>' + list[i].n + '</span></button>';
    }
    box.innerHTML = h;
  }

  function renderActions() {
    var box = $('asmrActions');
    if (!box) return;
    var h = '', fillRow = '';
    if (mode === 'wax') {
      fillRow = '<div class="afill" role="group" aria-label="속 내용물">';
      for (var fi = 0; fi < FILLERS.length; fi++) {
        var f = FILLERS[fi], fon = f.id === fillPick;
        fillRow += '<button type="button" class="afill-btn' + (fon ? ' on' : '') + '" data-fill="' + f.id +
          '" aria-pressed="' + (fon ? 'true' : 'false') + '"><b>' + f.e + '</b>' + f.n + '</button>';
      }
      fillRow += '</div>';
      h = '<div class="abtns"><button type="button" class="abtn primary" id="asmrReset">🔄 새 왁뿌볼</button>' +
        '<button type="button" class="abtn" id="asmrSound">🔊 소리</button>' +
        '<button type="button" class="abtn" data-mix="1">🎚️ 믹서</button></div>';
    } else if (mode === 'slime') {
      h = '<div class="abtns"><button type="button" class="abtn primary" id="asmrReset">🔄 다듬기</button>' +
        '<button type="button" class="abtn" id="asmrNew">🫳 새 슬라임</button>' +
        '<button type="button" class="abtn" data-mix="1">🎚️ 믹서</button></div>';
    } else if (mode === 'bubble') {
      h = '<div class="abtns"><button type="button" class="abtn primary" id="asmrReset">🫧 새 시트</button>' +
        '<button type="button" class="abtn" id="asmrSound">🔊 소리</button>' +
        '<button type="button" class="abtn" data-mix="1">🎚️ 믹서</button></div>';
    } else if (mode === 'keys') {
      h = '<div class="abtns"><button type="button" class="abtn primary" id="asmrReset">🎨 키캡 섞기</button>' +
        '<button type="button" class="abtn" id="asmrSound">🔊 소리</button>' +
        '<button type="button" class="abtn" data-mix="1">🎚️ 믹서</button></div>';
    }
    box.innerHTML = fillRow + h;
    var r = $('asmrReset');
    if (r) r.addEventListener('click', function () {
      if (mode === 'wax') { openWaxPick(); }
      else if (mode === 'bubble') { BUBBLE.reset(); toast('🫧 새 뽁뽁이 시트 — 마음껏 터뜨려', 1300); updateHint(); }
      else if (mode === 'keys') { KEYS.shuffle(); }
      else SLIME.smooth();
    });
    var n = $('asmrNew');
    if (n) n.addEventListener('click', function () { SLIME.reset(); toast('말랑한 새 슬라임 🍯', 1300); });
    var s = $('asmrSound');
    if (s) s.addEventListener('click', function () { toggleSound(); });
    syncSoundBtn();
    updateHint();
  }


  /* ── 왁뿌볼 고르기 패널 ─────────────────────────────── */
  var waxPicked = false;
  function buildPickPanel() {
    var box = $('waxPickGrid'), fbox = $('waxPickFills');
    if (!box || !fbox) return;
    var h = '';
    ITEMS.wax.forEach(function (it, i) {
      h += '<button type="button" class="waxpick-item' + (i === picks.wax ? ' on' : '') + '" data-wi="' + i + '">' +
        '<b>' + it.e + '</b><span>' + it.n + '</span></button>';
    });
    box.innerHTML = h;
    var f = '';
    FILLERS.forEach(function (fl) {
      f += '<button type="button" class="waxpick-fill' + (fl.id === fillPick ? ' on' : '') + '" data-wf="' + fl.id + '">' +
        '<b>' + fl.e + '</b>' + fl.n + '</button>';
    });
    fbox.innerHTML = f;
  }
  function openWaxPick() {
    var el = $('waxPick');
    if (!el) return;
    buildPickPanel();
    el.hidden = false;
    el.classList.remove('out');
    el.classList.add('in');
  }
  function closeWaxPick() {
    var el = $('waxPick');
    if (!el) return;
    el.classList.add('out');
    setTimeout(function () { el.hidden = true; el.classList.remove('out', 'in'); }, 180);
  }
  function startWax(i, fillId) {
    if (fillId) { WAX.setFill(fillId); }
    WAX.pick(i);
    renderItems(); renderActions(); updateHint();
    waxPicked = true;
    closeWaxPick();
    toast(ITEMS.wax[i].e + ' ' + ITEMS.wax[i].n + ' · 속 ' + WAX.fillEmoji() + ' ' + WAX.fillName(), 1600);
    play('waxNew', .5);
  }

  function updateHint() {
    var h = $('asmrHint');
    if (!h) return;
    if (mode === 'wax') {
      h.textContent = WAX.wrapOn() ? '비닐을 잡고 드래그해서 쫙— 벗겨봐'
        : (WAX.remaining() > .001 ? '톡톡 누르면 금이 가고 조각이 떨어져 — 꾹 누르면 더 깊게'
          : '말랑한 속만 남았어 — 누르고 문질러 봐 (' + WAX.fillEmoji() + ' ' + WAX.fillName() + ')');
    } else if (mode === 'bubble') {
      var left = BUBBLE.remaining();
      h.textContent = left > 0
        ? '톡톡 누르거나 문질러서 터뜨려 — 남은 기포 ' + left + ' / ' + BUBBLE.total() + '개'
        : '시트를 다 터뜨렸어 🫧 — 새 시트로 한 판 더';
    } else if (mode === 'keys') {
      h.textContent = '키캡을 눌러봐 — ' + KEYS.label() + ' 타건 · 드래그하면 연타돼';
    } else {
      h.textContent = '꾹 누른 자국이 남아요 · 드래그하면 쭉 늘어나요';
    }
  }

  function toggleSound() {
    masterMuted = !masterMuted;
    // 본체 소리 버튼과도 맞춘다
    try {
      var b = $('soundBtn');
      var off = !!(b && b.classList.contains('off'));
      if (off !== masterMuted) b.click();
    } catch (e) {}
    syncSoundBtn();
    if (!masterMuted) play('metalClick', .4);
    toast(masterMuted ? '🔇 소리 껐어' : '🔊 소리 켰어', 1200);
  }
  function syncSoundBtn() {
    var s = $('asmrSound');
    if (!s) return;
    s.classList.toggle('off', masterMuted);
    s.innerHTML = masterMuted ? '🔇 꺼짐' : '🔊 소리';
  }

  /* ── 포인터 ──────────────────────────────────────────── */
  var pt = { id: null, down: false, x: 0, y: 0, moved: 0, mode: null };
  var holdTimer = 0;
  /* 손을 떼지 않은 채 방·모드를 바꿔도 엉뚱한 놀이가 눌린 채 남지 않게 한다 */
  function resetPointers() {
    pt.down = false; pt.id = null; pt.mode = null;
    try { WAX.up(); } catch (e) {}
    try { SLIME.up(); } catch (e) {}
    try { BUBBLE.up(); } catch (e) {}
    try { KEYS.up(); } catch (e) {}
  }
  function local(e) {
    var r = cv.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }
  function onDown(e) {
    if (room !== 'asmr' || !cur) return;
    unlockAudio();
    var p = local(e);
    pt.down = true; pt.id = e.pointerId; pt.x = p.x; pt.y = p.y; pt.moved = 0; pt.mode = mode;
    try { cv.setPointerCapture(e.pointerId); } catch (err) {}
    e.preventDefault();
    if (mode === 'wax') WAX.down(p.x, p.y);
    else if (mode === 'bubble') BUBBLE.down(p.x, p.y);
    else if (mode === 'keys') KEYS.down(p.x, p.y);
    else cur.pressAt(p.x, p.y, false);
  }
  function onMove(e) {
    if (!pt.down || e.pointerId !== pt.id || room !== 'asmr') return;
    var p = local(e);
    var d = Math.hypot(p.x - pt.x, p.y - pt.y);
    pt.moved += d;
    pt.x = p.x; pt.y = p.y;
    e.preventDefault();
    var m = pt.mode || mode;          // 누르기 시작한 놀이로 계속 보낸다
    if (m === 'slime') SLIME.moveAt(p.x, p.y);
    else if (m === 'bubble') BUBBLE.moveAt(p.x, p.y);
    else if (m === 'keys') KEYS.moveAt(p.x, p.y);
    else if (m === 'wax') WAX.move(p.x, p.y);
  }
  function onUp(e) {
    if (!pt.down) return;
    var m = pt.mode || mode;
    pt.down = false; pt.id = null; pt.mode = null;
    if (m === 'wax') WAX.up();
    else if (m === 'slime') SLIME.up();
    else if (m === 'bubble') BUBBLE.up();
    else if (m === 'keys') KEYS.up();
  }

  /* ── 방 전환 ─────────────────────────────────────────── */
  function setRoom(r, silent) {
    room = r === 'asmr' ? 'asmr' : 'smoke';
    resetPointers();
    window.__1MIN_ROOM = room;                 // 담배방 캔버스 루프가 숨은 화면을 그리지 않게
    document.body.setAttribute('data-room', room);
    if (app) app.setAttribute('data-room', room);
    var tabs = document.querySelectorAll('#roomTabs button');
    Array.prototype.forEach.call(tabs, function (b) {
      var on = b.getAttribute('data-room') === room;
      b.classList.toggle('on', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    var box = $('asmrRoom');
    if (box) box.hidden = room !== 'asmr';
    if (room === 'asmr') {
      cur = mod();
      preloadMode(mode);
      setTimeout(function () { resize(); }, 30);
      if (!silent) play('metalClick', .2, 1.2);
      updateHint();
      if (!silent && mode === 'wax' && !waxPicked) setTimeout(openWaxPick, 300);
    }
    store('room', room);
  }

  /* ── 렌더 루프 ───────────────────────────────────────── */
  function loop(t) {
    frameId = requestAnimationFrame(loop);
    var dt = Math.min(.06, (t - lastT) / 1000 || .016);
    lastT = t;
    if (room !== 'asmr' || !ctx) return;
    if (document.hidden) return;
    if (!cw || !ch) return;
    ctx.clearRect(0, 0, cw, ch);
    if (mode === 'wax') { WAX.update(dt); WAX.draw(); }
    else if (mode === 'slime') { SLIME.update(dt); SLIME.draw(); }
    else if (mode === 'bubble') { BUBBLE.update(dt); BUBBLE.draw(); }
    else if (mode === 'keys') { KEYS.update(dt); KEYS.draw(); }
  }

  /* 이탈·백그라운드로 갈 때 캔버스 루프를 완전히 멈춘다 (이탈 렉 방지) */
  function pauseLoop() {
    running = false;
    if (frameId) { try { cancelAnimationFrame(frameId); } catch (e) {} frameId = 0; }
  }
  function resumeLoop() {
    if (running || room !== 'asmr') return;
    running = true; lastT = 0;
    frameId = requestAnimationFrame(loop);
  }
  window.addEventListener('pagehide', pauseLoop);
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) pauseLoop(); else resumeLoop();
  });

  /* ── 부팅 ────────────────────────────────────────────── */
  function boot() {
    if (!cv) return;
    if (!hasWA) buildAudio();           // 폴백 웹뷰에서만 100여 개 <audio> 를 만든다
    REST.start();

    Array.prototype.forEach.call(document.querySelectorAll('#roomTabs button'), function (b) {
      b.addEventListener('click', function () { setRoom(b.getAttribute('data-room')); });
    });
    Array.prototype.forEach.call(document.querySelectorAll('#asmrModes button'), function (b) {
      b.addEventListener('click', function () { setMode(b.getAttribute('data-am')); });
    });
    var items = $('asmrItems');
    if (items) items.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('.aitem') : null;
      if (!b) return;
      var i = Number(b.getAttribute('data-i')) || 0;
      if (mode === 'wax') { WAX.pick(i); renderItems(); }
      else { mod().pick(i); renderItems(); updateHint(); }
    });

    var pickEl = $('waxPick');
    if (pickEl) {
      pickEl.addEventListener('click', function (e) {
        var t = e.target.closest ? e.target.closest('[data-wi],[data-wf],#waxPickX') : null;
        if (!t) { if (e.target === pickEl) closeWaxPick(); return; }
        if (t.id === 'waxPickX') { closeWaxPick(); return; }
        var wi = t.getAttribute('data-wi'), wf = t.getAttribute('data-wf');
        if (wf) {
          WAX.setFill(wf);
          buildPickPanel();
          play('metalClick', .3);
          return;
        }
        if (wi != null) {
          startWax(Number(wi), WAX.fill());
        }
      });
    }

    // 가로 아이템 스트립 — 마우스 드래그·휠 모두 지원
    (function enableDragScroll(el) {
      if (!el) return;
      var dragging = false, sx = 0, sl = 0, moved = 0;
      el.addEventListener('pointerdown', function (e) {
        if (e.pointerType === 'touch') return;
        dragging = true; sx = e.clientX; sl = el.scrollLeft; moved = 0;
        el.classList.add('grab');
      });
      window.addEventListener('pointermove', function (e) {
        if (!dragging) return;
        var dx = e.clientX - sx;
        if (Math.abs(dx) > 3) { moved = 1; el.scrollLeft = sl - dx; }
      });
      window.addEventListener('pointerup', function () { dragging = false; el.classList.remove('grab'); });
      el.addEventListener('wheel', function (e) {
        if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { el.scrollLeft += e.deltaY; e.preventDefault(); }
      }, { passive: false });
      el.addEventListener('click', function (e) {
        if (moved) { e.stopPropagation(); e.preventDefault(); moved = 0; }
      }, true);
    })($('asmrItems'));

    var acts = $('asmrActions');
    if (acts) acts.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('[data-fill]') : null;
      if (!b || mode !== 'wax') return;
      WAX.setFill(b.getAttribute('data-fill'));
      renderActions();
      updateHint();
    });

    cv.addEventListener('pointerdown', onDown, { passive: false });
    cv.addEventListener('pointermove', onMove, { passive: false });
    cv.addEventListener('pointerup', onUp);
    cv.addEventListener('pointercancel', onUp);
    cv.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    cv.addEventListener('pointerdown', unlockAudio, { once: true });
    document.addEventListener('1min:vol', function () {
      var vm = (window.__1MIN_V ? window.__1MIN_V.sfx : 1);
      Object.keys(pools).forEach(function (k) {
        pools[k].forEach(function (a) {
          if (!a.paused) { try { a.volume = clamp(SFX[k][1] * vm, 0, 1); } catch (e) {} }
        });
      });
    });

    if (window.ResizeObserver) {
      new ResizeObserver(function () { resize(); }).observe(stageBox);
    }
    window.addEventListener('resize', resize);
    window.addEventListener('orientationchange', function () { setTimeout(resize, 200); });

    // 본체 소리 버튼과 상태 동기화
    var sb = $('soundBtn');
    if (sb && sb.classList.contains('off')) { masterMuted = true; syncSoundBtn(); }
    if (sb) {
      new MutationObserver(function () {
        masterMuted = sb.classList.contains('off');
        syncSoundBtn();
      }).observe(sb, { attributes: true, attributeFilter: ['class'] });
    }

    // 바다앞 해안도로: 윤슬 반짝임 생성
    (function buildGlints() {
      var box = document.getElementById('coastalGlint');
      if (!box || box.childNodes.length) return;
      var frag = document.createDocumentFragment();
      for (var i = 0; i < 30; i++) {
        var el = document.createElement('i');
        var top = 46 + Math.pow(Math.random(), 1.6) * 20;
        var left = 4 + Math.random() * 92;
        if (i < 12) { left = 52 + Math.random() * 34; top = 47.5 + Math.random() * 10; }
        var sz = 1.5 + Math.random() * 2.6;
        el.style.left = left.toFixed(2) + '%';
        el.style.top = top.toFixed(2) + '%';
        el.style.width = sz.toFixed(1) + 'px';
        el.style.height = (sz * (0.8 + Math.random() * 0.9)).toFixed(1) + 'px';
        el.style.setProperty('--d', (2.2 + Math.random() * 2.8).toFixed(2) + 's');
        el.style.setProperty('--dl', (Math.random() * 4.5).toFixed(2) + 's');
        frag.appendChild(el);
      }
      box.appendChild(frag);
    })();

    // 마지막 방 복원 (담배방이 기본)
    var lastRoom = load('room', 'smoke');
    setRoom(lastRoom === 'asmr' ? 'asmr' : 'smoke', true);
    setMode(mode, true);
    resize();
    running = true;
    frameId = requestAnimationFrame(loop);

  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
