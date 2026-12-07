/* ─────────────────────────────────────────────────────────────
   1분 휴식 · 1MIN — 🎧 ASMR방
   🫧 왁뿌볼(깨기·속 만지기)  ·  🍯 꿀/슬라임 누르기  ·  ⚙️ 메탈 피젯토이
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
    waxPress:  ['asmr_wax_press.mp3', .5, 3],
    waxTick:   ['asmr_wax_tick.mp3', .55, 3],
    waxTick2:  ['asmr_wax_tick2.mp3', .5, 3],
    waxCrack:  ['asmr_wax_crack.mp3', .62, 3],
    waxCrack2: ['asmr_wax_crack2.mp3', .62, 3],
    waxBreak:  ['asmr_wax_break.mp3', .7, 2],
    waxBreak2: ['asmr_wax_break2.mp3', .7, 2],
    waxSquish: ['asmr_wax_squish.mp3', .55, 3],
    waxNew:    ['asmr_wax_new.mp3', .5, 2],
    fillCandy: ['asmr_fill_candy.mp3', .62, 2],
    fillHoney: ['asmr_fill_honey.mp3', .6, 2],
    fillSlime: ['asmr_fill_slime.mp3', .6, 2],
    fillStars: ['asmr_fill_stars.mp3', .55, 2],
    wrapCrackle: ['asmr_wrap_crackle.mp3', .5, 3],
    wrapTear:  ['asmr_wrap_tear.mp3', .58, 2],
    slimePress: ['asmr_slime_press.mp3', .55, 3],
    slimePress2: ['asmr_slime_press2.mp3', .55, 3],
    slimeStretch: ['asmr_slime_stretch.mp3', .48, 2],
    bubble:    ['asmr_bubble_pop.mp3', .5, 3],
    bubble2:   ['asmr_bubble_pop2.mp3', .5, 3],
    sticky:    ['asmr_slime_sticky.mp3', .5, 3],
    metalClick: ['asmr_metal_click.mp3', .6, 3],
    metalTick:  ['asmr_metal_tick.mp3', .5, 4],
    metalSnap:  ['asmr_metal_snap.mp3', .62, 3],
    metalRing:  ['asmr_metal_ring.mp3', .5, 2],
    metalSlide: ['asmr_metal_slide.mp3', .42, 2],
    metalSlide2: ['asmr_metal_slide2.mp3', .42, 3],
    gunMetalTouch: ['asmr_gun_touch.mp3', .4, 4],
    gunSlideShort: ['asmr_gun_slide_short.mp3', .55, 3],
    gunRack: ['asmr_gun_rack.mp3', .62, 2],
    gunHammer: ['asmr_gun_hammer.mp3', .58, 3],
    gunDry: ['asmr_gun_dry.mp3', .55, 3],
    gunShot: ['asmr_gun_shot.mp3', .8, 2],
    gunShotBig: ['asmr_gun_shot_big.mp3', .84, 2],
    gunLoad: ['asmr_gun_load.mp3', .5, 4],
    gunUnload: ['asmr_gun_unload.mp3', .48, 4],
    gunCylTick: ['asmr_gun_cyl_tick.mp3', .45, 5],
    gunCylStop: ['asmr_gun_cyl_stop.mp3', .55, 3],
    gunCylAdvance: ['asmr_gun_cyl_advance.mp3', .45, 3],
    gunCylSpin: ['asmr_gun_cyl_spin.mp3', .5, 2],
    gunBoltUp: ['asmr_gun_bolt_up.mp3', .6, 2],
    gunBoltBack: ['asmr_gun_bolt_back.mp3', .62, 2],
    gunBoltClose: ['asmr_gun_bolt_close.mp3', .68, 2]
  };
  var pools = {}, poolIdx = {}, unlocked = false, masterMuted = false;

  function buildAudio() {
    Object.keys(SFX).forEach(function (k) {
      var d = SFX[k], n = d[2], arr = [];
      for (var i = 0; i < n; i++) {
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
      pools[k] = arr;
      poolIdx[k] = 0;
    });
  }

  function play(key, vol, rate) {
    if (masterMuted) return;
    var arr = pools[key];
    if (!arr || !arr.length) return;
    var vmul = (window.__1MIN_V ? window.__1MIN_V.sfx : 1);
    if (!(vmul > 0.001)) return;            // 효과음 0% — iOS 에서도 확실히 무음
    var a = arr[poolIdx[key] % arr.length];
    poolIdx[key]++;
    try {
      a.muted = false;
      a.pause();
      a.currentTime = 0;
      a.volume = clamp((vol == null ? SFX[key][1] : vol) * vmul, 0, 1);
      a.playbackRate = rate || (0.94 + Math.random() * 0.12);
      var p = a.play();
      if (p && p.catch) p.catch(function () {});
    } catch (e) {}
  }

  function unlockAudio() {
    if (unlocked) return;
    unlocked = true;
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
  if (['wax', 'slime', 'metal'].indexOf(mode) < 0) mode = 'wax';
  var picks = {
    wax: clamp(parseInt(load('asmr.wax', '0'), 10) || 0, 0, 8),
    slime: clamp(parseInt(load('asmr.slime', '0'), 10) || 0, 0, 3),
    metal: clamp(parseInt(load('asmr.metal', '0'), 10) || 0, 0, 2)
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
    slime: [
      { n: '황금 생꿀', e: '🍯', id: 'honey' },
      { n: '딸기 크런치', e: '🍓', id: 'berry' },
      { n: '샤베트 슬라임', e: '❄️', id: 'sorbet' },
      { n: '투명 기포 슬라임', e: '🫧', id: 'clear' }
    ],
    metal: [
      { n: '슬라이드 피스톨', e: '🔫', id: 'pistol' },
      { n: '6발 리볼버', e: '🎡', id: 'revolver' },
      { n: '볼트액션', e: '⚡', id: 'bolt' }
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
    WAX.layout(); SLIME.layout(); METAL.layout();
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
  function metalFill(c, x0, y0, x1, y1, hi, mid, lo) {
    var g = c.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, hi || '#f4f8ff');
    g.addColorStop(.32, mid || '#cfd9e6');
    g.addColorStop(.55, '#8e9aa9');
    g.addColorStop(.78, mid || '#b9c4d2');
    g.addColorStop(1, lo || '#5c6673');
    return g;
  }

  /* ═══════════════════════════════════════════════════════
     🫧 왁뿌볼
     ═══════════════════════════════════════════════════════ */
  var WAX = (function () {
    var N = 156;
    var TYPES = {
      honey: {
        shell: ['#ffe49b', '#f0a92c', '#8a4c02'], rim: '#fff6cf',
        inner: ['#fff2c4', '#f6c23f', '#b06c05'], innerStyle: 'honey',
        spot: 'rgba(255,246,206,.55)'
      },
      apple: {
        shell: ['#c8f08a', '#6fbf3c', '#245c12'], rim: '#ecffd2',
        inner: ['#f2ffd9', '#cbe89a', '#87b05a'], innerStyle: 'flesh',
        spot: 'rgba(255,255,255,.5)'
      },
      rainbow: {
        shell: ['#ffd7ec', '#c6b5ff', '#7ad9f7'], rim: '#fff4ff',
        inner: ['#fff3fb', '#ffd7ef', '#c9bcff'], innerStyle: 'nugget',
        spot: 'rgba(255,255,255,.7)', iri: true
      },
      egg: {
        shell: ['#ffffff', '#f6efdd', '#cbbfa2'], rim: '#ffffff',
        inner: ['#ffe27a', '#f5a71c', '#b96b06'], innerStyle: 'yolk',
        spot: 'rgba(255,255,255,.8)'
      },
      strawberry: {
        shell: ['#ff91a8', '#e11d48', '#7d0a24'], rim: '#ffd3dd',
        inner: ['#ffd7e1', '#ff9db3', '#d4526e'], innerStyle: 'berry',
        spot: 'rgba(255,235,240,.75)'
      },
      aurora: {
        shell: ['#a8fff2', '#7b7bff', '#2a1f63'], rim: '#d6ffff',
        inner: ['#c9fbff', '#9c8dff', '#4b3a9b'], innerStyle: 'pearl',
        spot: 'rgba(220,255,255,.6)', iri: true
      },
      donut_bear: {
        shell: ['#fff2fa', '#f9c9e4', '#c07fa6'], rim: '#fff7fc',
        inner: ['#fffdfe', '#ffdbe6', '#e08fa6'], innerStyle: 'cream',
        donut: 'bear', glaze: '#f7b6d6', glazeHi: '#ffe3f1', sprinkles: false
      },
      donut_cat: {
        shell: ['#eef8ff', '#bfe0f5', '#6c9bbb'], rim: '#f7fcff',
        inner: ['#fffefb', '#f6ecd8', '#c9b58e'], innerStyle: 'cream2',
        donut: 'cat', glaze: '#a9d6f2', glazeHi: '#ddf2ff', sprinkles: false
      },
      donut_rabbit: {
        shell: ['#fffaf0', '#f6e4bd', '#bfa06a'], rim: '#fffdf6',
        inner: ['#fffbe6', '#ffe49a', '#cf9a24'], innerStyle: 'custard',
        donut: 'rabbit', glaze: '#f6dfb2', glazeHi: '#fff6dc', sprinkles: false
      }
    };

    var S = {
      type: 'honey', off: new Float32Array(N), vel: new Float32Array(N), rest: new Float32Array(N),
      cracks: [], holes: [], frags: [], dots: [], bubbles: [], dents: [], ripples: [],
      stress: 0, broken: false, press: null, hold: 0, birth: 0, seed: 1, chips: 0, drag: null,
      donut: null, wrap: 1, peel: 0, wrapFade: 1, wrinkles: [], charms: [], splash: [],
      fill: 'honey'
    };
    var cx = 0, cy = 0, R = 100, lastHit = 0;

    function type() { return TYPES[S.type] || TYPES.honey; }

    function fillDef(id) {
      for (var i = 1; i < FILLERS.length; i++) if (FILLERS[i].id === id) return FILLERS[i];
      return FILLERS[2];
    }
    function resolveFill() {
      if (fillPick !== 'auto') return fillPick;
      return FILLERS[1 + Math.floor(Math.random() * 4)].id;
    }
    function curFill() { return fillDef(S.fill); }

    function shape(a) {
      if (S.type === 'strawberry') {
        // 하트: 위쪽 살짝 파임 + 아래쪽 뾰족한 로브
        return 1 + .12 * Math.sin(a) - .20 * Math.exp(-Math.pow(angDiff(a, -Math.PI / 2) / .42, 2))
          + .10 * Math.exp(-Math.pow(angDiff(a, Math.PI / 2) / .40, 2));
      }
      if (S.type === 'egg') {
        return 1 + .055 * Math.sin(a * 3 + 1.2) + .035 * Math.sin(a * 5 - .7);
      }
      if (S.type === 'rainbow') {
        return 1 + .022 * Math.sin(a * 4 + S.seed);
      }
      if (S.donut) {
        return 1 + .016 * Math.sin(a * 3 + S.seed) + .01 * Math.sin(a * 6 - S.seed);
      }
      return 1 + .012 * Math.sin(a * 3 + S.seed * .7);
    }

    function radiusAt(a) {
      return R * shape(a);
    }

    function offAt(a) {
      var i = Math.round((a + Math.PI) / TAU() * N) % N;
      if (i < 0) i += N;
      return S.off[i] + S.rest[i];
    }

    function layout() {
      cx = cw / 2;
      cy = ch * 0.52;
      R = Math.min(cw * 0.30, ch * 0.29);
      if (S.birth === 0) { S.type = (ITEMS.wax[picks.wax] || ITEMS.wax[0]).id; reset(true); }
    }

    function reset(silent) {
      var n = TYPES[S.type] ? S.type : 'honey';
      S.type = n;
      S.fill = resolveFill();
      S.seed = Math.random() * 100;
      S.off = new Float32Array(N);
      S.vel = new Float32Array(N);
      S.rest = new Float32Array(N);
      S.cracks = [];
      S.holes = [];
      S.frags = [];
      S.dents = [];
      S.ripples = [];
      S.bubbles = [];
      S.stress = 0;
      S.broken = false;
      S.chips = 0;
      S.press = null;
      S.donut = TYPES[S.type] && TYPES[S.type].donut ? TYPES[S.type].donut : null;
      S.wrap = 1; S.peel = 0; S.wrapFade = 1; S.wrinkles = []; S.splash = [];
      S.charms = [];
      var nch = S.donut ? 0 : 4 + Math.floor(Math.random() * 3);
      for (var ci = 0; ci < nch; ci++) {
        S.charms.push({
          a: Math.random() * TAU(), r: Math.sqrt(Math.random()) * .58,
          s: rnd(.035, .062), rot: Math.random() * TAU(),
          col: ['#ff8fb1', '#7fd4ff', '#ffd166', '#b39dff', '#8ee6b0', '#ffffff'][Math.floor(Math.random() * 6)],
          ph: Math.random() * TAU(), x: 0, y: 0, vx: 0, vy: 0
        });
      }
      S.drag = null;
      S.birth = performance.now();
      // 표면 스펙클 · 속 내용물
      S.dots = [];
      for (var i = 0; i < 22; i++) {
        var a = Math.random() * TAU(), r = Math.sqrt(Math.random()) * .82;
        S.dots.push({ a: a, r: r, s: rnd(.6, 1.9), o: rnd(.12, .4) });
      }
      for (var b = 0; b < 9; b++) {
        S.bubbles.push({ a: Math.random() * TAU(), r: Math.sqrt(Math.random()) * .6, s: rnd(.02, .06), ph: Math.random() * 6.28, sp: rnd(.2, .7) });
      }
      if (!silent) play('waxNew');
    }

    function pick(idx) {
      S.type = ITEMS.wax[idx].id;
      picks.wax = idx;
      store('asmr.wax', idx);
      reset(true);
      play('waxNew', .45);
      toast(ITEMS.wax[idx].e + ' ' + ITEMS.wax[idx].n + ' 왁뿌볼', 1400);
    }

    function setFill(id) {
      var ok = false;
      for (var i = 0; i < FILLERS.length; i++) if (FILLERS[i].id === id) ok = true;
      fillPick = ok ? id : 'auto';
      store('asmr.fill', fillPick);
      S.fill = resolveFill();
      play('metalClick', .3);
      var fl = curFill();
      toast('속 내용물 ' + (fillPick === 'auto' ? '🎲 랜덤 · ' : '') + fl.e + ' ' + fl.n, 1400);
    }

    function addCrack(a0, len) {
      if (S.cracks.length > 34) S.cracks.shift();
      var segs = [];
      var a = a0, r0 = R * .16, steps = 5 + Math.floor(Math.random() * 4);
      for (var i = 0; i < steps; i++) {
        a += rnd(-.26, .26);
        r0 += (len / steps) * rnd(.6, 1.35);
        segs.push([Math.cos(a) * r0, Math.sin(a) * r0]);
        if (i === 2 && Math.random() < .75) {
          var ba = a + rnd(-1.1, 1.1), br = r0 + rnd(4, 14), bs = [];
          for (var j = 0; j < 3; j++) {
            br += rnd(3, 9); ba += rnd(-.22, .22);
            bs.push([Math.cos(ba) * br, Math.sin(ba) * br]);
          }
          segs.branch = bs;
        }
      }
      S.cracks.push({ pts: segs, w: rnd(.9, 1.9), a: 1 });
    }

    function addHole(x, y, r, strength) {
      if (S.donut) {
        var dd = Math.hypot(x, y), need = holeR() + r * .75;
        if (dd < need) {
          var ang = dd < 1 ? Math.random() * TAU() : Math.atan2(y, x);
          x = Math.cos(ang) * need;
          y = Math.sin(ang) * need;
        }
      }
      var pts = [], seg = 26 + Math.floor(Math.random() * 8);
      for (var i = 0; i < seg; i++) {
        var a = i / seg * TAU() + rnd(-.03, .03);
        var rr = r * rnd(.86, 1.08);
        if (i % 6 === 3) rr *= rnd(.78, .9);
        pts.push([Math.cos(a) * rr, Math.sin(a) * rr]);
      }
      S.holes.push({ x: x, y: y, r: r, pts: pts, t: performance.now() });
      for (var f = 0; f < (strength || 8); f++) spawnFrag(x, y, r);
    }

    function spawnFrag(x, y, r) {
      var a = Math.random() * TAU(), d = r * rnd(.4, 1.05);
      var pts = [], n = 4 + Math.floor(Math.random() * 4), sz = r * rnd(.18, .42);
      for (var i = 0; i < n; i++) {
        var aa = i / n * TAU();
        pts.push([Math.cos(aa) * sz * rnd(.6, 1.2), Math.sin(aa) * sz * rnd(.6, 1.2)]);
      }
      S.frags.push({
        x: cx + x + Math.cos(a) * d, y: cy + y + Math.sin(a) * d,
        vx: Math.cos(a) * rnd(40, 190), vy: Math.sin(a) * rnd(40, 150) - rnd(40, 130),
        rot: Math.random() * 6.28, vr: rnd(-6, 6), pts: pts, life: 0, max: rnd(.9, 1.8), sz: sz
      });
    }

    function pressAt(px, py, deep) {
      var lx = px - cx, ly = py - cy;
      var d = Math.hypot(lx, ly);
      var a = Math.atan2(ly, lx);
      var bound = radiusAt(a);
      if (d > bound * 1.06) return;
      if (S.donut && d < holeR() * 1.04) return;
      lastHit = performance.now();
      if (S.wrap > 0) { peelAt(a, d, deep ? 1.7 : 1); return; }
      var t = type();
      var depthR = (S.broken ? .055 : .105) * R * (deep ? 1.45 : 1) * (1 - .45 * clamp(d / bound, 0, 1));

      for (var i = 0; i < N; i++) {
        var th = -Math.PI + (i + .5) / N * TAU();
        var w = Math.exp(-Math.pow(angDiff(th, a) / (S.broken ? .5 : .34), 2));
        if (w < .004) continue;
        var pull = 1 - clamp(d / bound, 0, 1) * .45;
        S.off[i] -= depthR * w * pull;
        S.rest[i] -= depthR * w * pull * (S.broken ? .9 : .34);
        // 옆면은 살짝 밀려나와 부피가 유지되는 느낌
        var far = Math.abs(angDiff(th, a));
        S.off[i] += depthR * .22 * Math.exp(-Math.pow((far - .62) / .26, 2)) * pull;
      }

      S.ripples.push({ a: a, d: d, t: 0, life: .5, r: .10 * R });

      if (!S.broken) {
        S.stress += deep ? 1.5 : 1;
        addCrack(a, R * rnd(.28, .55));
        if (S.stress >= 3 && Math.random() < .6) {
          // 조금씩 떨어져 나가는 파편
          addHole(Math.cos(a) * d * .85, Math.sin(a) * d * .85, R * rnd(.07, .12), 3);
          S.chips++;
          play('waxCrack' + (Math.random() < .5 ? '' : '2'), .55, rnd(.92, 1.1));
          haptic(8);
        } else {
          play(Math.random() < .5 ? 'waxTick' : 'waxTick2', .5, rnd(.9, 1.12));
          if (deep) play('waxPress', .4);
          haptic(5);
        }
        if (S.stress >= (S.type === 'egg' ? 4 : 5) + (S.broken ? 0 : 1)) breakShell(a, d);
      } else {
        // 속 젤리 만지기
        S.dents.push({ x: lx, y: ly, r: R * rnd(.18, .28), t: 0, life: rnd(2.4, 4.4) });
        for (var b = S.bubbles.length - 1; b >= 0; b--) {
          var bu = S.bubbles[b];
          var bx = Math.cos(bu.a) * bu.r * R, by = Math.sin(bu.a) * bu.r * R;
          if (Math.hypot(bx - lx, by - ly) < R * .12) {
            S.bubbles.splice(b, 1);
            S.bubbles.push({ a: Math.random() * TAU(), r: Math.sqrt(Math.random()) * .62, s: rnd(.02, .05), ph: 0, sp: rnd(.2, .6) });
            play(Math.random() < .5 ? 'bubble' : 'bubble2', .4);
            break;
          }
        }
        var fid = curFill().id;
        if (fid === 'candy') play(Math.random() < .5 ? 'fillCandy' : 'waxCrack', .3, rnd(.95, 1.12));
        else if (fid === 'stars') play(Math.random() < .5 ? 'fillStars' : 'waxTick', .3, rnd(.95, 1.14));
        else if (fid === 'slime') play(Math.random() < .5 ? 'slimePress' : 'sticky', .38, rnd(.9, 1.08));
        else play('waxSquish', .45, rnd(.9, 1.1));
        haptic(4);
      }
    }

    function drawEars(c) {
      if (!S.donut) return;
      var t = type();
      var g = c.createLinearGradient(cx - R, cy - R, cx + R, cy);
      g.addColorStop(0, t.glazeHi || t.shell[0]);
      g.addColorStop(.55, t.glaze || t.shell[1]);
      g.addColorStop(1, t.shell[2]);
      c.save();
      c.shadowColor = 'rgba(10,6,2,.28)';
      c.shadowBlur = 16;
      c.shadowOffsetY = 4;
      c.fillStyle = g;
      var i, sx;
      if (S.donut === 'bear') {
        for (i = 0; i < 2; i++) {
          sx = i ? .58 : -.58;
          c.beginPath();
          c.arc(cx + sx * R, cy - R * .86, R * .24, 0, TAU());
          c.fill();
        }
      } else if (S.donut === 'cat') {
        for (i = 0; i < 2; i++) {
          sx = i ? .5 : -.5;
          c.beginPath();
          c.moveTo(cx + sx * R - R * .18, cy - R * .60);
          c.quadraticCurveTo(cx + sx * R - R * .02, cy - R * 1.22, cx + sx * R + R * .19, cy - R * .84);
          c.quadraticCurveTo(cx + sx * R + R * .05, cy - R * .66, cx + sx * R - R * .18, cy - R * .60);
          c.closePath();
          c.fill();
        }
      } else {
        for (i = 0; i < 2; i++) {
          sx = i ? .40 : -.40;
          c.save();
          c.translate(cx + sx * R, cy - R * .98);
          c.rotate(sx < 0 ? -.18 : .18);
          c.beginPath();
          c.ellipse(0, 0, R * .145, R * .46, 0, 0, TAU());
          c.fill();
          c.restore();
        }
      }
      c.restore();
      // 귀 안쪽
      c.save();
      c.fillStyle = 'rgba(255,255,255,.32)';
      if (S.donut === 'bear') {
        for (i = 0; i < 2; i++) { sx = i ? .58 : -.58; c.beginPath(); c.arc(cx + sx * R, cy - R * .86, R * .13, 0, TAU()); c.fill(); }
      } else if (S.donut === 'rabbit') {
        for (i = 0; i < 2; i++) {
          sx = i ? .40 : -.40;
          c.save(); c.translate(cx + sx * R, cy - R * .99); c.rotate(sx < 0 ? -.18 : .18);
          c.beginPath(); c.ellipse(0, 0, R * .065, R * .30, 0, 0, TAU()); c.fill(); c.restore();
        }
      }
      c.restore();
    }

    function peelAt(a, d, k) {
      S.peel = Math.min(1.02, S.peel + .085 * (k || 1));
      S.wrinkles.push({ a: a, d: d, t: 0, life: .6, s: rnd(.4, 1) });
      play('wrapCrackle', .42, rnd(.88, 1.14));
      haptic(3);
      if (S.peel >= 1) {
        S.wrap = 0;
        play('wrapTear', .58, rnd(.95, 1.05));
        haptic([8, 18, 8]);
        toast('바스락 — 비닐을 벗겼어! 이제 톡톡 눌러봐', 1800);
        var hh = $('asmrHint');
        if (hh) hh.textContent = '톡톡 누르면 금이 가고, 꾹 누르면 콰삭! — 깨진 속을 만져봐';
      }
    }

    function dragInner(px, py) {
      var lx = px - cx, ly = py - cy, d = Math.hypot(lx, ly);
      if (S.wrap > 0) {
        if (d < radiusAt(Math.atan2(ly, lx)) * 1.15) peelAt(Math.atan2(ly, lx), d, .55);
        return;
      }
      if (!S.broken) return;
      S.drag = { x: px - cx, y: py - cy, t: performance.now() };
      if (Math.random() < .22) play('waxSquish', .28, rnd(.9, 1.1));
    }

    function breakShell(a, d) {
      S.broken = true;
      play(Math.random() < .5 ? 'waxBreak' : 'waxBreak2', .72);
      haptic([12, 40, 22]);
      var ox = Math.cos(a) * d * .7, oy = Math.sin(a) * d * .7;
      addHole(ox, oy, R * rnd(.38, .50), 12);
      addHole(ox * .2 + rnd(-.2, .2) * R, oy * .2 + rnd(-.2, .2) * R, R * rnd(.18, .3), 8);
      for (var i = 0; i < 3; i++) {
        addHole(rnd(-.35, .35) * R, rnd(-.35, .35) * R, R * rnd(.09, .17), 4);
      }
      for (var j = 0; j < 8; j++) addCrack(Math.random() * TAU(), R * rnd(.4, .9));
      for (var f2 = 0; f2 < 9; f2++) spawnFrag(Math.cos(a) * d * .4, Math.sin(a) * d * .4, R * rnd(.10, .22));
      // 속 내용물이 터져 나오는 파티클 — 내용물마다 색·모양이 다르다
      var spl = curFill().splash;
      for (var sp = 0; sp < 22; sp++) {
        var sa = a + rnd(-1.15, 1.15), spd = rnd(110, 340);
        S.splash.push({
          x: ox + rnd(-.15, .15) * R, y: oy + rnd(-.15, .15) * R,
          vx: Math.cos(sa) * spd, vy: Math.sin(sa) * spd - rnd(40, 150),
          r: R * rnd(.018, .05), life: 0, max: rnd(.5, 1.1),
          col: spl[Math.floor(Math.random() * spl.length)],
          kind: curFill().id, rot: rnd(0, TAU()), vr: rnd(-9, 9)
        });
      }
      S.ripples.push({ a: a, d: d, t: 0, life: .8, r: .4 * R });
      // 내용물별 터짐 질감음 (껍질 파쇄음 바로 뒤에)
      var fsx = curFill().sfx;
      setTimeout(function () { play(fsx, .62); }, 34);
      if (curFill().id === 'honey') setTimeout(function () { play('waxSquish', .4, .92); }, 90);
      else if (curFill().id === 'slime') setTimeout(function () { play('sticky', .34, .9); }, 80);
      toast('콰삭! ' + curFill().e + ' ' + curFill().n + '이 터졌어 — 속을 만져봐', 2000);
    }

    function update(dt) {
      var s = Math.min(dt, .05) * 60;
      var k = S.broken ? .014 : .045, c = S.broken ? .11 : .17;
      for (var i = 0; i < N; i++) {
        var a = -k * (S.off[i] - 0) - c * S.vel[i];
        S.vel[i] += a * s;
        S.off[i] += S.vel[i] * s;
        S.off[i] = clamp(S.off[i], -R * .42, R * .18);
      }
      // 표면 장력(이웃과 부드럽게)
      for (var p = 0; p < 2; p++) {
        for (var j = 0; j < N; j++) {
          var m = S.off[(j + 1) % N], q = S.off[(j + N - 1) % N];
          S.off[j] = S.off[j] * .94 + (m + q) * .03;
          S.rest[j] = S.rest[j] * .9995;
        }
      }
      for (var s2 = S.splash.length - 1; s2 >= 0; s2--) {
        var q2 = S.splash[s2];
        q2.life += dt;
        q2.vy += 780 * dt;
        q2.x += q2.vx * dt; q2.y += q2.vy * dt;
        q2.vx *= .992;
        if (q2.life >= q2.max) S.splash.splice(s2, 1);
      }
      for (var f = S.frags.length - 1; f >= 0; f--) {
        var o = S.frags[f];
        o.life += dt;
        o.vy += 900 * dt;
        o.x += o.vx * dt;
        o.y += o.vy * dt;
        o.rot += o.vr * dt;
        o.vx *= (1 - .4 * dt);
        if (o.life > o.max) S.frags.splice(f, 1);
      }
      for (var r = S.ripples.length - 1; r >= 0; r--) {
        S.ripples[r].t += dt;
        if (S.ripples[r].t > S.ripples[r].life) S.ripples.splice(r, 1);
      }
      for (var dd = S.dents.length - 1; dd >= 0; dd--) {
        S.dents[dd].t += dt;
        if (S.dents[dd].t > S.dents[dd].life) S.dents.splice(dd, 1);
      }
      S.bubbles.forEach(function (b) { b.ph += dt * b.sp; });
    }

    function holeR() { return R * .335; }

    function bodyPath(c, grow) {
      c.beginPath();
      for (var i = 0; i <= N; i++) {
        var idx = i % N;
        var a = -Math.PI + idx / N * TAU();
        var r = radiusAt(a) + S.off[idx] + S.rest[idx] + (grow || 0);
        var x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
        if (i === 0) c.moveTo(x, y); else c.lineTo(x, y);
      }
      c.closePath();
      if (S.donut) {
        // 가운데 구멍: 반대 방향으로 감아 nonzero 채우기에서 비게 한다
        var hr = holeR() + (grow || 0);
        for (var j = N; j >= 0; j--) {
          var k = j % N;
          var aa = -Math.PI + k / N * TAU();
          var rr = hr + (S.off[k] + S.rest[k]) * .25;
          var xx = cx + Math.cos(aa) * rr, yy = cy + Math.sin(aa) * rr;
          if (j === N) c.moveTo(xx, yy); else c.lineTo(xx, yy);
        }
        c.closePath();
      }
    }

    function drawShell(c) {
      var t = type();
      bodyPath(c);
      var g = c.createRadialGradient(cx - R * .40, cy - R * .46, R * .04, cx + R * .10, cy + R * .14, R * 1.32);
      g.addColorStop(0, t.shell[0]);
      g.addColorStop(.38, t.shell[1]);
      g.addColorStop(.80, t.shell[2]);
      g.addColorStop(1, 'rgba(0,0,0,.55)');
      c.fillStyle = g;
      c.fill();

      // 가장자리 두께감 (껍질이 둥글게 말린 느낌)
      var eg = c.createRadialGradient(cx, cy, R * .58, cx, cy, R * 1.02);
      eg.addColorStop(0, 'rgba(0,0,0,0)');
      eg.addColorStop(.72, 'rgba(0,0,0,.10)');
      eg.addColorStop(1, 'rgba(0,0,0,.40)');
      c.fillStyle = eg;
      c.fill();

      // 무지갯빛
      if (t.iri) {
        var lg = c.createLinearGradient(cx - R, cy - R, cx + R, cy + R);
        var hh = (performance.now() / 3800) % 1;
        lg.addColorStop(0, 'hsla(' + (hh * 360) + ',100%,80%,.30)');
        lg.addColorStop(.4, 'hsla(' + ((hh * 360 + 90) % 360) + ',100%,78%,.22)');
        lg.addColorStop(.75, 'hsla(' + ((hh * 360 + 200) % 360) + ',100%,80%,.26)');
        lg.addColorStop(1, 'hsla(' + ((hh * 360 + 300) % 360) + ',100%,82%,.18)');
        c.fillStyle = lg;
        c.fill();
      }

      // 아래쪽 음영
      var sg = c.createLinearGradient(0, cy - R * .2, 0, cy + R * 1.1);
      sg.addColorStop(0, 'rgba(0,0,0,0)');
      sg.addColorStop(1, 'rgba(0,0,0,.34)');
      c.fillStyle = sg;
      c.fill();

      // 스펙클
      c.save();
      bodyPath(c);
      c.clip();
      if (!S.donut) S.dots.forEach(function (d) {
        var x = cx + Math.cos(d.a) * d.r * R * .95, y = cy + Math.sin(d.a) * d.r * R * .95;
        c.fillStyle = 'rgba(255,255,255,' + d.o + ')';
        c.beginPath();
        c.arc(x, y, d.s, 0, TAU());
        c.fill();
      });
      c.restore();

      // (스프링클·가루 없음 — 귀·윤곽·색감만)

      // 하이라이트 (은은한 면광 + 작은 점광)
      c.save();
      bodyPath(c);
      c.clip();
      var hg = c.createRadialGradient(cx - R * .40, cy - R * .46, 0, cx - R * .40, cy - R * .46, R * .62);
      hg.addColorStop(0, 'rgba(255,255,255,.42)');
      hg.addColorStop(.45, 'rgba(255,255,255,.14)');
      hg.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = hg;
      c.beginPath();
      c.ellipse(cx - R * .34, cy - R * .40, R * .40, R * .28, -.6, 0, TAU());
      c.fill();
      var sg2 = c.createRadialGradient(cx - R * .40, cy - R * .46, 0, cx - R * .40, cy - R * .46, R * .13);
      sg2.addColorStop(0, 'rgba(255,255,255,.95)');
      sg2.addColorStop(.5, 'rgba(255,255,255,.55)');
      sg2.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = sg2;
      c.beginPath();
      c.ellipse(cx - R * .40, cy - R * .46, R * .12, R * .075, -.62, 0, TAU());
      c.fill();
      c.restore();

      // 위쪽 테두리 빛
      c.beginPath();
      c.arc(cx, cy, R * .985, Math.PI * 1.02, Math.PI * 1.72);
      c.strokeStyle = 'rgba(255,255,255,.30)';
      c.lineWidth = 2.6;
      c.stroke();

      // 테두리
      bodyPath(c);
      c.strokeStyle = 'rgba(255,255,255,.30)';
      c.lineWidth = 1.6;
      c.stroke();
      bodyPath(c, -1.4);
      c.strokeStyle = 'rgba(0,0,0,.12)';
      c.lineWidth = 1;
      c.stroke();

      // 균열
      c.save();
      bodyPath(c);
      c.clip();
      c.lineCap = 'round';
      S.cracks.forEach(function (k) {
        var line = function (pts) {
          c.beginPath();
          for (var i = 0; i < pts.length; i++) {
            var px = cx + pts[i][0], py = cy + pts[i][1];
            if (i === 0) c.moveTo(px, py); else c.lineTo(px, py);
          }
          c.strokeStyle = 'rgba(44,22,6,.42)';
          c.lineWidth = k.w * 1.7;
          c.stroke();
          c.save();
          c.translate(-.9, -1.1);
          c.strokeStyle = 'rgba(255,250,235,.60)';
          c.lineWidth = Math.max(.8, k.w * .55);
          c.stroke();
          c.restore();
        };
        line(k.pts);
        if (k.pts.branch) line(k.pts.branch);
      });
      c.restore();
    }

    function holePath(c, h) {
      c.beginPath();
      for (var i = 0; i < h.pts.length; i++) {
        var a = Math.atan2(h.pts[i][1], h.pts[i][0]);
        var len = Math.hypot(h.pts[i][0], h.pts[i][1]) + offAt(a);
        var x = cx + h.x + Math.cos(a) * len;
        var y = cy + h.y + Math.sin(a) * len;
        if (i === 0) c.moveTo(x, y); else c.lineTo(x, y);
      }
      c.closePath();
    }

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

    function drawFill(fl) {
      var now = performance.now();
      if (fl.id === 'candy') {
        var cols = fl.splash;
        for (var i = 0; i < 34; i++) {
          var a = i * 2.399 + S.seed, rr = Math.sqrt((i + .5) / 34) * R * .78;
          var x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr;
          var s = R * (.035 + (i % 5) * .008);
          ctx.save(); ctx.translate(x, y); ctx.rotate(a * 2.1);
          ctx.fillStyle = cols[i % cols.length];
          roundRect(ctx, -s, -s * .8, s * 2, s * 1.6, s * .45); ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,.55)';
          roundRect(ctx, -s * .6, -s * .55, s * .9, s * .35, s * .2); ctx.fill();
          ctx.restore();
        }
      } else if (fl.id === 'honey') {
        for (var h = 0; h < 5; h++) {
          var ha = h * 1.7 + S.seed, hr = R * (.16 + h * .12);
          var hx = cx + Math.cos(ha) * hr, hy = cy + Math.sin(ha) * hr * .9;
          var hg = ctx.createRadialGradient(hx, hy, 0, hx, hy, R * .34);
          hg.addColorStop(0, 'rgba(255,246,190,.6)'); hg.addColorStop(1, 'rgba(255,220,120,0)');
          ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(hx, hy, R * .34, 0, TAU()); ctx.fill();
        }
        ctx.save();
        ctx.globalAlpha = .6;
        ctx.fillStyle = fl.inner[0];
        for (var d = 0; d < 4; d++) {
          var dx = cx + (d - 1.5) * R * .23, dy = cy + R * .44;
          var wob = Math.sin(now / 900 + d) * 3;
          ctx.beginPath();
          ctx.moveTo(dx - R * .08, cy + R * .26);
          ctx.quadraticCurveTo(dx - R * .10, dy + wob, dx, dy + R * .10 + wob);
          ctx.quadraticCurveTo(dx + R * .10, dy + wob, dx + R * .08, cy + R * .26);
          ctx.closePath(); ctx.fill();
        }
        ctx.restore();
        var gg = ctx.createRadialGradient(cx - R * .18, cy + R * .05, 0, cx - R * .1, cy + R * .12, R * .5);
        gg.addColorStop(0, 'rgba(255,252,214,.6)'); gg.addColorStop(1, 'rgba(255,252,214,0)');
        ctx.fillStyle = gg;
        ctx.beginPath(); ctx.ellipse(cx - R * .06, cy + R * .08, R * .34, R * .22, -.3, 0, TAU()); ctx.fill();
      } else if (fl.id === 'slime') {
        for (var j = 0; j < 3; j++) {
          var sa = j * 2.1 + S.seed + Math.sin(now / 1100 + j) * .12;
          var sr = R * (.30 - j * .05);
          var sx = cx + Math.cos(sa) * R * .25, sy = cy + Math.sin(sa) * R * .22;
          var sg = ctx.createRadialGradient(sx - sr * .3, sy - sr * .35, 0, sx, sy, sr);
          sg.addColorStop(0, 'rgba(255,255,255,.55)');
          sg.addColorStop(.36, 'rgba(143,233,200,.5)');
          sg.addColorStop(1, 'rgba(63,156,133,.12)');
          ctx.fillStyle = sg;
          ctx.beginPath(); ctx.ellipse(sx, sy, sr, sr * .86, sa, 0, TAU()); ctx.fill();
        }
      } else {
        for (var k = 0; k < 16; k++) {
          var ka = k * 2.399 + S.seed, kr = Math.sqrt((k + .4) / 16) * R * .7;
          var kx = cx + Math.cos(ka) * kr, ky = cy + Math.sin(ka) * kr * .9;
          var ks = R * (.028 + (k % 3) * .012);
          ctx.save();
          ctx.translate(kx, ky);
          ctx.rotate(Math.sin(now / 900 + k) * .12);
          var kg = ctx.createRadialGradient(-ks * .3, -ks * .3, 0, 0, 0, ks * 1.2);
          kg.addColorStop(0, '#fffbe8'); kg.addColorStop(.5, '#ffd84d'); kg.addColorStop(1, '#b8890f');
          ctx.fillStyle = kg;
          starPath(ctx, 0, 0, ks * 1.25, 5, -Math.PI / 2);
          ctx.fill();
          ctx.restore();
        }
        ctx.save();
        ctx.fillStyle = 'rgba(255,255,255,.7)';
        for (var sp2 = 0; sp2 < 5; sp2++) {
          var wa = now / 700 + sp2 * 1.9;
          var wx = cx + Math.cos(wa) * R * (.2 + sp2 * .09);
          var wy = cy + Math.sin(wa * 1.1) * R * (.18 + sp2 * .08);
          ctx.beginPath(); ctx.arc(wx, wy, R * .012, 0, TAU()); ctx.fill();
        }
        ctx.restore();
      }
    }

    function drawInner() {
      var t = type();
      var fl = curFill();
      var pal = fl.inner;
      ctx.save();
      bodyPath(ctx);
      ctx.clip();

      var g = ctx.createRadialGradient(cx - R * .2, cy - R * .28, R * .05, cx, cy, R * 1.1);
      g.addColorStop(0, pal[0]);
      g.addColorStop(.55, pal[1]);
      g.addColorStop(1, pal[2]);
      ctx.fillStyle = g;
      ctx.fillRect(cx - R * 1.4, cy - R * 1.4, R * 2.8, R * 2.8);

      // 속 재질
      if (fl) {
        drawFill(fl);
      } else if (t.innerStyle === 'honey') {
        for (var i = 0; i < 5; i++) {
          var a = i * 1.7 + S.seed, rad = R * (.18 + i * .13);
          var x = cx + Math.cos(a) * rad, y = cy + Math.sin(a) * rad * .9;
          var hg = ctx.createRadialGradient(x, y, 0, x, y, R * .3);
          hg.addColorStop(0, 'rgba(255,246,190,.55)');
          hg.addColorStop(1, 'rgba(255,220,120,0)');
          ctx.fillStyle = hg;
          ctx.beginPath();
          ctx.arc(x, y, R * .3, 0, TAU());
          ctx.fill();
        }
        // 아래로 흐르는 꿀
        ctx.save();
        ctx.globalAlpha = .5;
        ctx.fillStyle = t.inner[0];
        for (var d = 0; d < 4; d++) {
          var dx = cx + (d - 1.5) * R * .24, dy = cy + R * .46;
          var wob = Math.sin(performance.now() / 900 + d) * 3;
          ctx.beginPath();
          ctx.moveTo(dx - R * .09, cy + R * .30);
          ctx.quadraticCurveTo(dx - R * .11, dy + wob, dx, dy + R * .10 + wob);
          ctx.quadraticCurveTo(dx + R * .11, dy + wob, dx + R * .09, cy + R * .30);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
        // 꿀 광택
        var gg = ctx.createRadialGradient(cx - R * .18, cy + R * .05, 0, cx - R * .1, cy + R * .12, R * .5);
        gg.addColorStop(0, 'rgba(255,252,214,.55)');
        gg.addColorStop(1, 'rgba(255,252,214,0)');
        ctx.fillStyle = gg;
        ctx.beginPath();
        ctx.ellipse(cx - R * .06, cy + R * .08, R * .34, R * .22, -.3, 0, TAU());
        ctx.fill();
      } else if (t.innerStyle === 'nugget') {
        // 나노블럭처럼 알록달록한 알갱이
        var cols = ['#ff6b8a', '#ffd93d', '#6be2a5', '#68c7ff', '#c08cff', '#ff9f68'];
        for (var n = 0; n < 26; n++) {
          var aa = n * 2.399 + S.seed, rr = Math.sqrt((n + .5) / 26) * R * .8;
          var nx = cx + Math.cos(aa) * rr, ny = cy + Math.sin(aa) * rr;
          ctx.save();
          ctx.translate(nx, ny);
          ctx.rotate(aa * 1.7);
          ctx.fillStyle = cols[n % cols.length];
          roundRect(ctx, -R * .055, -R * .045, R * .11, R * .09, R * .015);
          ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,.42)';
          ctx.fillRect(-R * .04, -R * .033, R * .05, R * .018);
          ctx.restore();
        }
      } else if (t.innerStyle === 'cream' || t.innerStyle === 'cream2' || t.innerStyle === 'custard') {
        // 휘핑 크림 소용돌이
        ctx.save();
        ctx.strokeStyle = 'rgba(255,255,255,.55)';
        ctx.lineWidth = Math.max(1.2, R * .016);
        for (var ci = 0; ci < 4; ci++) {
          ctx.beginPath();
          var c0 = ci * 1.4 + S.seed;
          for (var cj = 0; cj <= 14; cj++) {
            var tt = cj / 14, aa = c0 + tt * 2.4, rr = R * (.06 + tt * .22);
            var px = cx + Math.cos(aa) * rr, py = cy + Math.sin(aa) * rr;
            cj ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
          }
          ctx.stroke();
        }
        ctx.restore();
        if (t.innerStyle === 'cream') {
          for (var si2 = 0; si2 < 12; si2++) {
            var sa2 = si2 * 2.1 + S.seed, sr2 = Math.sqrt((si2 + .3) / 12) * R * .28;
            ctx.fillStyle = 'rgba(226,74,110,.75)';
            ctx.beginPath();
            ctx.ellipse(cx + Math.cos(sa2) * sr2, cy + Math.sin(sa2) * sr2, R * .018, R * .011, sa2, 0, TAU());
            ctx.fill();
          }
        }
      } else if (t.innerStyle === 'berry') {
        for (var m = 0; m < 30; m++) {
          var ba = m * 2.1 + S.seed, br = Math.sqrt((m + .4) / 30) * R * .82;
          ctx.fillStyle = 'rgba(255,240,245,.75)';
          ctx.beginPath();
          ctx.ellipse(cx + Math.cos(ba) * br, cy + Math.sin(ba) * br, R * .03, R * .018, ba, 0, TAU());
          ctx.fill();
        }
      } else if (t.innerStyle === 'flesh') {
        ctx.strokeStyle = 'rgba(255,255,255,.32)';
        for (var f = 0; f < 16; f++) {
          var fa = f * .9, fr = R * (.2 + (f % 4) * .16);
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(fa) * fr, cy + Math.sin(fa) * fr);
          ctx.lineTo(cx + Math.cos(fa + .5) * (fr + R * .1), cy + Math.sin(fa + .5) * (fr + R * .1));
          ctx.lineWidth = 1.2;
          ctx.stroke();
        }
      } else if (t.innerStyle === 'yolk') {
        var yg = ctx.createRadialGradient(cx - R * .08, cy - R * .1, 0, cx, cy, R * .5);
        yg.addColorStop(0, '#ffe98a');
        yg.addColorStop(.62, '#ffc02e');
        yg.addColorStop(1, '#e08a08');
        ctx.fillStyle = yg;
        ctx.beginPath();
        ctx.ellipse(cx, cy, R * .46, R * .43, .2, 0, TAU());
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.55)';
        ctx.beginPath();
        ctx.ellipse(cx - R * .16, cy - R * .16, R * .10, R * .06, -.5, 0, TAU());
        ctx.fill();
      }

      // 속 기포
      S.bubbles.forEach(function (b) {
        var x = cx + Math.cos(b.a) * b.r * R + Math.sin(b.ph) * R * .008;
        var y = cy + Math.sin(b.a) * b.r * R * .95;
        var rr = b.s * R;
        var bg = ctx.createRadialGradient(x - rr * .3, y - rr * .35, 0, x, y, rr);
        bg.addColorStop(0, 'rgba(255,255,255,.55)');
        bg.addColorStop(.6, 'rgba(255,255,255,.10)');
        bg.addColorStop(1, 'rgba(255,255,255,.02)');
        ctx.fillStyle = bg;
        ctx.beginPath();
        ctx.arc(x, y, rr, 0, TAU());
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,.25)';
        ctx.lineWidth = .8;
        ctx.stroke();
      });

      // 만진 자리(속)
      S.dents.forEach(function (d) {
        var k = 1 - d.t / d.life;
        var x = cx + d.x, y = cy + d.y;
        var dg = ctx.createRadialGradient(x, y, 0, x, y, d.r);
        dg.addColorStop(0, 'rgba(92,46,0,' + (.42 * k) + ')');
        dg.addColorStop(.55, 'rgba(92,46,0,' + (.16 * k) + ')');
        dg.addColorStop(1, 'rgba(92,46,0,0)');
        ctx.fillStyle = dg;
        ctx.beginPath();
        ctx.arc(x, y, d.r, 0, TAU());
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,250,210,' + (.55 * k) + ')';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(x, y, d.r * .72, Math.PI * .85, Math.PI * 1.72);
        ctx.stroke();
      });

      // 손가락 따라 출렁이는 속
      if (S.drag) {
        var dk = 1 - Math.min(1, (performance.now() - S.drag.t) / 1300);
        if (dk > 0) {
          var gx = cx + S.drag.x, gy = cy + S.drag.y;
          var rg = ctx.createRadialGradient(gx, gy, 0, gx, gy, R * .30);
          rg.addColorStop(0, 'rgba(255,255,255,' + (.40 * dk) + ')');
          rg.addColorStop(.55, 'rgba(255,255,255,' + (.12 * dk) + ')');
          rg.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.fillStyle = rg;
          ctx.beginPath();
          ctx.arc(gx, gy, R * .30, 0, TAU());
          ctx.fill();
        }
      }

      // 속에 든 작은 참( candies / charms )
      if (S.broken && S.charms.length) {
        var now2 = performance.now();
        S.charms.forEach(function (ch, ii) {
          var jig = Math.sin(now2 / 520 + ch.ph) * R * .012;
          var bx = cx + Math.cos(ch.a) * ch.r * R * .92 + jig;
          var by = cy + Math.sin(ch.a) * ch.r * R * .92 * .78 + Math.cos(now2 / 640 + ch.ph) * R * .010;
          var cs = ch.s * R;
          ctx.save();
          ctx.translate(bx, by);
          ctx.rotate(ch.rot + Math.sin(now2 / 900 + ch.ph) * .08);
          var cg = ctx.createRadialGradient(-cs * .3, -cs * .36, 0, 0, 0, cs);
          cg.addColorStop(0, '#ffffff');
          cg.addColorStop(.28, ch.col);
          cg.addColorStop(.82, ch.col);
          cg.addColorStop(1, 'rgba(0,0,0,.45)');
          ctx.fillStyle = cg;
          if (ii % 3 === 0) {
            ctx.beginPath();
            ctx.arc(0, 0, cs, 0, TAU());
            ctx.fill();
          } else if (ii % 3 === 1) {
            roundRect(ctx, -cs * 1.5, -cs * .55, cs * 3, cs * 1.1, cs * .5);
            ctx.fill();
          } else {
            ctx.beginPath();
            for (var k2 = 0; k2 < 5; k2++) {
              var aa2 = k2 / 5 * TAU() - Math.PI / 2;
              var rr2 = k2 % 1 === 0 ? cs : cs * .48;
              var px2 = Math.cos(aa2) * cs, py2 = Math.sin(aa2) * cs;
              if (k2 === 0) ctx.moveTo(px2, py2); else ctx.lineTo(px2, py2);
              var ab = aa2 + TAU() / 10;
              ctx.lineTo(Math.cos(ab) * cs * .46, Math.sin(ab) * cs * .46);
            }
            ctx.closePath();
            ctx.fill();
          }
          ctx.fillStyle = 'rgba(255,255,255,.55)';
          ctx.beginPath();
          ctx.ellipse(-cs * .30, -cs * .34, cs * .24, cs * .16, -.5, 0, TAU());
          ctx.fill();
          ctx.restore();
        });
      }

      // 속 하이라이트
      var hg2 = ctx.createRadialGradient(cx - R * .3, cy - R * .38, 0, cx - R * .3, cy - R * .38, R * .9);
      hg2.addColorStop(0, 'rgba(255,255,255,.38)');
      hg2.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = hg2;
      ctx.fillRect(cx - R * 1.4, cy - R * 1.4, R * 2.8, R * 2.8);
      ctx.restore();
    }

    function drawWrap() {
      if (S.wrap > 0) S.wrapFade = 0;
      else S.wrapFade = Math.min(1, S.wrapFade + .045);
      var k = S.wrapFade;
      var al = 1 - k;
      if (al <= .02) return;
      var ox = k * R * .62, oy = -k * R * .52;
      var W = R * 1.14, H = R * 1.14, rr = R * .12;

      function bagPath(inset) {
        var w = W - (inset || 0), h = H - (inset || 0);
        roundRect(ctx, cx - w, cy - h, w * 2, h * 2, rr);
      }

      ctx.save();
      ctx.globalAlpha = al;
      ctx.translate(ox, oy);

      // 봉지 몸체
      bagPath(0);
      ctx.fillStyle = 'rgba(206,226,250,.20)';
      ctx.fill();

      ctx.save();
      bagPath(0);
      ctx.clip();
      // 대각선 광택 2줄
      var sh = ctx.createLinearGradient(cx - W, cy - H, cx + W, cy + H);
      sh.addColorStop(0, 'rgba(255,255,255,0)');
      sh.addColorStop(.22, 'rgba(255,255,255,.26)');
      sh.addColorStop(.30, 'rgba(255,255,255,.04)');
      sh.addColorStop(.52, 'rgba(255,255,255,.22)');
      sh.addColorStop(.60, 'rgba(255,255,255,0)');
      sh.addColorStop(1, 'rgba(255,255,255,.14)');
      ctx.fillStyle = sh;
      ctx.fillRect(cx - W, cy - H, W * 2, H * 2);
      // 주름
      ctx.strokeStyle = 'rgba(255,255,255,.34)';
      ctx.lineWidth = 1;
      for (var i = 0; i < 9; i++) {
        var aa = i / 9 * TAU() + S.seed;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(aa) * R * .34, cy + Math.sin(aa) * R * .34);
        ctx.quadraticCurveTo(cx + Math.cos(aa + .28) * R * .84, cy + Math.sin(aa + .28) * R * .84,
          cx + Math.cos(aa + .10) * R * 1.10, cy + Math.sin(aa + .10) * R * 1.10);
        ctx.stroke();
      }
      // 필름 접힘선
      ctx.strokeStyle = 'rgba(255,255,255,.22)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx - W * .95, cy + H * .52);
      ctx.lineTo(cx + W * .95, cy + H * .32);
      ctx.stroke();
      ctx.restore();

      // 봉인(크림프) 가장자리
      ctx.strokeStyle = 'rgba(240,248,255,.55)';
      ctx.lineWidth = 1.3;
      bagPath(0);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,.30)';
      ctx.lineWidth = .9;
      for (var sx2 = -W * .82; sx2 <= W * .82; sx2 += W * .10) {
        ctx.beginPath();
        ctx.moveTo(cx + sx2, cy - H + 3);
        ctx.lineTo(cx + sx2 + W * .05, cy - H - 3);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(cx + sx2, cy + H - 3);
        ctx.lineTo(cx + sx2 + W * .05, cy + H + 3);
        ctx.stroke();
      }

      // 뜯는 노치
      ctx.fillStyle = 'rgba(255,255,255,.6)';
      ctx.beginPath();
      ctx.moveTo(cx + W * .62, cy - H - 1);
      ctx.lineTo(cx + W * .74, cy - H - 1);
      ctx.lineTo(cx + W * .68, cy - H + 7);
      ctx.closePath();
      ctx.fill();

      // 벗겨지는 조각
      if (S.wrap > 0 && S.peel > .02) {
        var pk = Math.min(1, S.peel);
        ctx.save();
        ctx.translate(cx + R * (.42 + .46 * pk), cy - R * (.62 + .38 * pk));
        ctx.rotate(-.55 - pk * .7);
        ctx.fillStyle = 'rgba(226,240,255,.30)';
        ctx.beginPath();
        ctx.moveTo(-R * .34, -R * .12);
        ctx.quadraticCurveTo(R * .06, -R * .38 * (1 - pk), R * .46, R * .02);
        ctx.quadraticCurveTo(R * .10, R * .14, -R * .34, -R * .12);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(120,150,185,.55)';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
    }

    function draw() {
      var t = type();
      var breathe = 1 + Math.sin(performance.now() / 1400) * .006;
      softShadow(ctx, cx, cy + R * .93, R * .95, R * .3, .42);

      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(breathe, breathe);
      ctx.translate(-cx, -cy);

      // 속 → 껍질 → 깨진 자리로 속이 드러나게
      drawEars(ctx);
      drawInner();
      drawShell(ctx);

      if (S.donut) {
        ctx.beginPath();
        ctx.arc(cx, cy, holeR(), 0, TAU());
        ctx.strokeStyle = 'rgba(96,52,26,.30)';
        ctx.lineWidth = 9;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(cx, cy, holeR() + 4.2, 0, TAU());
        ctx.strokeStyle = 'rgba(255,255,255,.42)';
        ctx.lineWidth = 2.2;
        ctx.stroke();
      }

      S.holes.forEach(function (h) {
        ctx.save();
        holePath(ctx, h);
        ctx.clip();
        drawInner();
        ctx.restore();

        // 깨진 단면: 안쪽 그림자 + 밝은 모서리
        ctx.save();
        holePath(ctx, h);
        ctx.clip();
        holePath(ctx, h);
        ctx.strokeStyle = 'rgba(70,38,10,.16)';
        ctx.lineWidth = 7;
        ctx.stroke();
        ctx.restore();

        holePath(ctx, h);
        ctx.strokeStyle = 'rgba(38,20,4,.34)';
        ctx.lineWidth = 2.4;
        ctx.stroke();
        holePath(ctx, h);
        ctx.strokeStyle = 'rgba(255,255,255,.34)';
        ctx.lineWidth = 1;
        ctx.stroke();
      });

      // 파편
      S.frags.forEach(function (o) {
        var a = 1 - Math.pow(o.life / o.max, 2);
        ctx.save();
        ctx.globalAlpha = clamp(a, 0, 1);
        ctx.translate(o.x, o.y);
        ctx.rotate(o.rot);
        polyPath(ctx, o.pts);
        ctx.fillStyle = t.shell[1];
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.35)';
        ctx.beginPath();
        ctx.moveTo(o.pts[0][0], o.pts[0][1]);
        ctx.lineTo(o.pts[1][0], o.pts[1][1]);
        ctx.lineTo(0, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      });

      // 터져 나온 속 내용물 — 캔디 조각 · 꿀 방울 · 슬라임 덩어리 · 별 구술
      S.splash.forEach(function (q) {
        var kk = 1 - q.life / q.max;
        if (kk <= 0) return;
        ctx.save();
        ctx.globalAlpha = Math.min(1, kk * 1.6);
        ctx.translate(q.x, q.y);
        var rr = q.r * (0.6 + .4 * kk);
        if (q.kind === 'candy') {
          ctx.rotate(q.rot + q.life * q.vr);
          var cg2 = ctx.createLinearGradient(-rr, -rr, rr, rr);
          cg2.addColorStop(0, '#ffffff'); cg2.addColorStop(.45, q.col); cg2.addColorStop(1, q.col);
          ctx.fillStyle = cg2;
          roundRect(ctx, -rr, -rr * .8, rr * 2, rr * 1.6, rr * .5);
          ctx.fill();
        } else if (q.kind === 'stars') {
          ctx.rotate(q.rot + q.life * q.vr * .5);
          ctx.fillStyle = q.col;
          starPath(ctx, 0, 0, rr * 1.5, 5, -Math.PI / 2);
          ctx.fill();
        } else if (q.kind === 'slime') {
          ctx.rotate(q.rot * .3);
          var sg2 = ctx.createRadialGradient(-rr * .35, -rr * .35, 0, 0, 0, rr * 1.2);
          sg2.addColorStop(0, 'rgba(255,255,255,.9)'); sg2.addColorStop(.45, q.col); sg2.addColorStop(1, q.col);
          ctx.fillStyle = sg2;
          ctx.beginPath(); ctx.ellipse(0, 0, rr, rr * .82, 0, 0, TAU()); ctx.fill();
        } else {
          var gq = ctx.createRadialGradient(-rr * .3, -rr * .35, 0, 0, 0, rr);
          gq.addColorStop(0, 'rgba(255,255,255,.95)');
          gq.addColorStop(.4, q.col);
          gq.addColorStop(1, q.col);
          ctx.fillStyle = gq;
          ctx.beginPath(); ctx.arc(0, 0, rr, 0, TAU()); ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,.5)';
          ctx.beginPath(); ctx.arc(-rr * .3, -rr * .35, rr * .22, 0, TAU()); ctx.fill();
        }
        ctx.restore();
      });

      // 비닐 포장
      drawWrap();

      // 누른 자리 물결
      S.ripples.forEach(function (r) {
        var k = r.t / r.life;
        ctx.globalAlpha = (1 - k) * .5;
        ctx.strokeStyle = 'rgba(255,255,255,.9)';
        ctx.lineWidth = 1.6 * (1 - k) + .3;
        ctx.beginPath();
        ctx.ellipse(cx + Math.cos(r.a) * r.d, cy + Math.sin(r.a) * r.d,
          r.r + k * R * .55, (r.r + k * R * .55) * .82, r.a, 0, TAU());
        ctx.stroke();
        ctx.globalAlpha = 1;
      });

      ctx.restore();
    }

    return {
      layout: layout, reset: reset, pick: pick, pressAt: pressAt, dragInner: dragInner, update: update, draw: draw,
      setFill: setFill, fill: function () { return S.fill; }, fillEmoji: function () { return curFill().e; },
      state: function () {
        return {
          type: S.type, fill: S.fill, fillPick: fillPick, wrap: S.wrap, peel: +S.peel.toFixed(2), broken: S.broken, stress: S.stress, cracks: S.cracks.length,
          holes: S.holes.length, frags: S.frags.length, R: Math.round(R), cx: cx, cy: cy
        };
      }
    };
  })();

  /* ═══════════════════════════════════════════════════════
     🍯 꿀 · 슬라임
     ═══════════════════════════════════════════════════════ */
  var SLIME = (function () {
    var N = 200;
    var TYPES = {
      honey: { hi: '#ffe9a8', mid: '#f0ac1c', lo: '#9a5a03', rim: 'rgba(255,247,200,.85)', alpha: 1, drip: true, sheen: 'rgba(255,252,220,.72)' },
      berry: { hi: '#ff9db3', mid: '#e33b63', lo: '#8a0f2c', rim: 'rgba(255,220,232,.8)', alpha: 1, seeds: true, sheen: 'rgba(255,235,240,.5)' },
      sorbet: { hi: '#dff6ff', mid: '#8fd4ef', lo: '#3d8fb5', rim: 'rgba(240,252,255,.9)', alpha: .95, grain: true, sheen: 'rgba(255,255,255,.6)' },
      clear: { hi: 'rgba(230,250,255,.9)', mid: 'rgba(160,220,240,.65)', lo: 'rgba(90,150,190,.55)', rim: 'rgba(255,255,255,.95)', alpha: .8, bubbles: true, sheen: 'rgba(255,255,255,.75)' }
    };
    var S = {
      type: 'honey', off: new Float32Array(N), vel: new Float32Array(N), flow: [], marks: [], bubbles: [],
      press: null, birth: 0, gather: false, seed: 1, lastSq: 0
    };
    var cx = 0, cy = 0, R = 100;

    function type() { return TYPES[S.type] || TYPES.honey; }

    function layout() {
      cx = cw / 2;
      cy = ch * 0.52;
      R = Math.min(cw * 0.31, ch * 0.26);
      if (S.birth === 0) { S.type = (ITEMS.slime[picks.slime] || ITEMS.slime[0]).id; reset(true); }
    }

    function reset(silent) {
      S.off = new Float32Array(N);
      S.vel = new Float32Array(N);
      S.flow = [];
      S.marks = [];
      S.bubbles = [];
      S.press = null;
      S.seed = Math.random() * 100;
      S.birth = performance.now();
      var n = S.type === 'clear' ? 16 : 8;
      for (var i = 0; i < n; i++) {
        S.bubbles.push({
          a: Math.random() * TAU(), r: Math.sqrt(Math.random()) * .55,
          s: rnd(.025, .07), ph: Math.random() * 6.28, sp: rnd(.3, .9), pop: 0
        });
      }
      if (!silent) play('slimePress', .45);
    }

    function pick(idx) {
      S.type = ITEMS.slime[idx].id;
      picks.slime = idx;
      store('asmr.slime', idx);
      reset(true);
      play('slimePress', .45);
      toast(ITEMS.slime[idx].e + ' ' + ITEMS.slime[idx].n, 1400);
    }

    function pressAt(px, py) {
      var lx = px - cx, ly = py - cy, d = Math.hypot(lx, ly), a = Math.atan2(ly, lx);
      if (d > R * 1.12) return;
      S.gather = false;
      S.press = { x: lx, y: ly, lx: lx, ly: ly, t: performance.now() };

      var depth = R * .115 * (1 - .35 * clamp(d / R, 0, 1));
      for (var i = 0; i < N; i++) {
        var th = -Math.PI + (i + .5) / N * TAU();
        var w = Math.exp(-Math.pow(angDiff(th, a) / .46, 2));
        S.off[i] -= depth * w;
        S.vel[i] -= depth * w * .6;
      }
      // 지문 자국
      if (S.marks.length > 16) S.marks.shift();
      S.marks.push({ x: lx, y: ly, r: R * rnd(.11, .16), a: Math.random() * TAU(), t: 0 });

      // 기포 터뜨리기
      for (var b = S.bubbles.length - 1; b >= 0; b--) {
        var bu = S.bubbles[b];
        var bx = Math.cos(bu.a) * bu.r * R, by = Math.sin(bu.a) * bu.r * R;
        if (Math.hypot(bx - lx, by - ly) < R * .11 + bu.s * R) {
          S.bubbles.splice(b, 1);
          S.bubbles.push({ a: Math.random() * TAU(), r: Math.sqrt(Math.random()) * .55, s: rnd(.025, .065), ph: 0, sp: rnd(.3, .9), pop: 0 });
          play(Math.random() < .5 ? 'bubble' : 'bubble2', .42, rnd(.9, 1.15));
          S.flow.push({ x: lx, y: ly, vx: 0, vy: 0, r: R * .18, life: 0, max: .5 });
          haptic(4);
          break;
        }
      }
      play(Math.random() < .5 ? 'slimePress' : 'slimePress2', .5, rnd(.92, 1.08));
      haptic(4);
    }

    function moveAt(px, py) {
      if (!S.press) return;
      var lx = px - cx, ly = py - cy;
      var dx = lx - S.press.lx, dy = ly - S.press.ly;
      var dt = Math.max(8, performance.now() - S.press.t);
      var mag = Math.hypot(dx, dy);
      if (mag > .4) {
        var a = Math.atan2(dy, dx);
        var pull = clamp(mag * .55, 0, R * .22);
        for (var i = 0; i < N; i++) {
          var th = -Math.PI + (i + .5) / N * TAU();
          var lead = Math.exp(-Math.pow(angDiff(th, a) / .72, 2));
          var trail = Math.exp(-Math.pow(angDiff(th, a + Math.PI) / .9, 2));
          S.off[i] += pull * lead * .55 - pull * trail * .28;
          S.vel[i] += pull * lead * .02;
        }
        // 중심도 살짝 끌려간다
        cx = clamp(cx + dx * .10, R * 1.05, cw - R * 1.05);
        cy = clamp(cy + dy * .10, R * .9, ch - R * .95);
        if (performance.now() - S.lastSq > 210 && mag > 2.2) {
          S.lastSq = performance.now();
          play(Math.random() < .55 ? 'slimeStretch' : 'sticky', .38, rnd(.9, 1.1));
        }
        S.flow.push({ x: lx, y: ly, vx: dx, vy: dy, r: R * .2, life: 0, max: .7 });
      }
      S.press.lx = lx; S.press.ly = ly; S.press.t = performance.now();
    }

    function up() {
      S.press = null;
      S.gather = false;
    }

    function smooth() {
      S.gather = true;
      S.marks.forEach(function (m) { m.t = 99; });
      S.bubbles.forEach(function (b) { b.pop = 1; });
      play('slimePress', .5, .86);
      haptic(6);
      toast('말랑하게 다듬었어 🍯', 1400);
    }

    function update(dt) {
      var s = Math.min(dt, .05) * 60;
      for (var i = 0; i < N; i++) {
        // 천천히만 돌아오는 점성
        var k = S.gather ? .055 : .0026;
        var a = -k * S.off[i] - (S.gather ? .12 : .035) * S.vel[i];
        S.vel[i] += a * s;
        S.off[i] += S.vel[i] * s;
        S.off[i] = clamp(S.off[i], -R * .5, R * .34);
      }
      for (var p = 0; p < 3; p++) {
        for (var j = 0; j < N; j++) {
          var m = S.off[(j + 1) % N], q = S.off[(j + N - 1) % N];
          S.off[j] = S.off[j] * .90 + (m + q) * .05;
        }
      }
      for (var f = S.flow.length - 1; f >= 0; f--) {
        S.flow[f].life += dt;
        if (S.flow[f].life > S.flow[f].max) S.flow.splice(f, 1);
      }
      S.marks.forEach(function (m) { m.t += dt; });
      while (S.marks.length > 16) S.marks.shift();
      S.bubbles.forEach(function (b) {
        b.ph += dt * b.sp;
        if (b.pop > 0) b.pop = Math.max(0, b.pop - dt * 3);
      });
      if (S.gather && S.off.every(function (v) { return Math.abs(v) < .2; })) {
        S.gather = false;
        S.marks = [];
      }
    }

    function bodyPath(c) {
      c.beginPath();
      for (var i = 0; i <= N; i++) {
        var idx = i % N, a = -Math.PI + idx / N * TAU();
        var r = R + S.off[idx];
        var x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
        if (i === 0) c.moveTo(x, y); else c.lineTo(x, y);
      }
      c.closePath();
    }

    function drawWrap() {
      if (S.wrap > 0) S.wrapFade = 0;
      else S.wrapFade = Math.min(1, S.wrapFade + .045);
      var k = S.wrapFade;              // 0 = 포장됨, 1 = 다 벗겨짐
      var al = 1 - k;
      if (al <= .02) return;
      var ox = k * R * .55, oy = -k * R * .45;
      ctx.save();
      ctx.globalAlpha = al;
      ctx.translate(ox, oy);
      // 필름 몸통 (공보다 살짝 크게)
      bodyPath(ctx, 5);
      ctx.fillStyle = 'rgba(214,232,252,.13)';
      ctx.fill();
      ctx.save();
      bodyPath(ctx, 5);
      ctx.clip();
      // 대각선 광택
      var sh = ctx.createLinearGradient(cx - R, cy - R, cx + R, cy + R);
      sh.addColorStop(0, 'rgba(255,255,255,0)');
      sh.addColorStop(.26, 'rgba(255,255,255,.30)');
      sh.addColorStop(.34, 'rgba(255,255,255,.05)');
      sh.addColorStop(.58, 'rgba(255,255,255,.20)');
      sh.addColorStop(.66, 'rgba(255,255,255,0)');
      sh.addColorStop(1, 'rgba(255,255,255,.12)');
      ctx.fillStyle = sh;
      ctx.fillRect(cx - R * 1.2, cy - R * 1.2, R * 2.4, R * 2.4);
      // 주름
      ctx.strokeStyle = 'rgba(255,255,255,.38)';
      ctx.lineWidth = 1.1;
      for (var i = 0; i < 7; i++) {
        var aa = i / 7 * TAU() + S.seed;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(aa) * R * .22, cy + Math.sin(aa) * R * .22);
        ctx.quadraticCurveTo(cx + Math.cos(aa + .35) * R * .62, cy + Math.sin(aa + .35) * R * .62,
          cx + Math.cos(aa + .16) * R * .94, cy + Math.sin(aa + .16) * R * .94);
        ctx.stroke();
      }
      // 접힌 모서리
      ctx.strokeStyle = 'rgba(255,255,255,.5)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(cx + R * .34, cy - R * .96);
      ctx.quadraticCurveTo(cx + R * .62, cy - R * .62, cx + R * .96, cy - R * .34);
      ctx.stroke();
      ctx.restore();
      // 필름 테두리
      bodyPath(ctx, 5);
      ctx.strokeStyle = 'rgba(236,246,255,.38)';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // 벗겨진 진행 — 접힌 필름 조각
      if (S.wrap > 0 && S.peel > .02) {
        var pk = Math.min(1, S.peel);
        ctx.save();
        ctx.translate(cx + R * (.30 + .55 * pk), cy - R * (.55 + .42 * pk));
        ctx.rotate(-.5 - pk * .8);
        ctx.fillStyle = 'rgba(232,244,255,.34)';
        ctx.beginPath();
        ctx.moveTo(-R * .30, -R * .10);
        ctx.quadraticCurveTo(R * .10, -R * .34 * (1 - pk), R * .42, R * .04);
        ctx.quadraticCurveTo(R * .10, R * .12, -R * .30, -R * .10);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,.55)';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
    }

    function draw() {
      var t = type();
      var bob = Math.sin(performance.now() / 1700) * .006;
      softShadow(ctx, cx, cy + R * .98, R * .95, R * .25, .34);

      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(1 + bob, 1 + bob);
      ctx.translate(-cx, -cy);

      bodyPath(ctx);
      var g = ctx.createRadialGradient(cx - R * .32, cy - R * .38, R * .04, cx, cy, R * 1.18);
      g.addColorStop(0, t.hi);
      g.addColorStop(.5, t.mid);
      g.addColorStop(1, t.lo);
      ctx.globalAlpha = t.alpha;
      ctx.fillStyle = g;
      ctx.fill();
      ctx.globalAlpha = 1;

      ctx.save();
      bodyPath(ctx);
      ctx.clip();

      // 속 광택·굴절
      var sh = ctx.createRadialGradient(cx - R * .34, cy - R * .4, 0, cx - R * .34, cy - R * .4, R * 1.02);
      sh.addColorStop(0, t.sheen);
      sh.addColorStop(.42, 'rgba(255,255,255,.12)');
      sh.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = sh;
      ctx.fillRect(cx - R * 1.3, cy - R * 1.3, R * 2.6, R * 2.6);
      // 중앙 점광
      var sp2 = ctx.createRadialGradient(cx - R * .30, cy - R * .34, 0, cx - R * .30, cy - R * .34, R * .22);
      sp2.addColorStop(0, 'rgba(255,255,255,.75)');
      sp2.addColorStop(.5, 'rgba(255,255,255,.28)');
      sp2.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = sp2;
      ctx.beginPath();
      ctx.ellipse(cx - R * .30, cy - R * .34, R * .17, R * .10, -.55, 0, TAU());
      ctx.fill();
      // 아래쪽 따뜻한 반사광
      var wg = ctx.createRadialGradient(cx + R * .12, cy + R * .5, 0, cx + R * .12, cy + R * .5, R * .6);
      wg.addColorStop(0, 'rgba(255,240,180,.22)');
      wg.addColorStop(1, 'rgba(255,240,180,0)');
      ctx.fillStyle = wg;
      ctx.fillRect(cx - R, cy - R, R * 2, R * 2);

      // 재질별 디테일
      if (t.seeds) {
        for (var i = 0; i < 34; i++) {
          var a = i * 2.399 + S.seed, r = Math.sqrt((i + .4) / 34) * R * .82;
          ctx.save();
          ctx.translate(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
          ctx.rotate(a);
          ctx.fillStyle = 'rgba(255,246,248,.82)';
          ctx.beginPath();
          ctx.ellipse(0, 0, R * .028, R * .014, 0, 0, TAU());
          ctx.fill();
          ctx.restore();
        }
      }
      if (t.grain) {
        for (var q = 0; q < 70; q++) {
          var ga = q * 1.77 + S.seed, gr = Math.sqrt((q + .3) / 70) * R * .88;
          ctx.fillStyle = 'rgba(255,255,255,' + rnd(.05, .18) + ')';
          ctx.fillRect(cx + Math.cos(ga) * gr, cy + Math.sin(ga) * gr, 1.4, 1.4);
        }
      }

      // 기포
      S.bubbles.forEach(function (b) {
        var x = cx + Math.cos(b.a) * b.r * R;
        var y = cy + Math.sin(b.a) * b.r * R + Math.sin(b.ph) * R * .01;
        var rr = b.s * R * (1 + b.pop * .9);
        var bg = ctx.createRadialGradient(x - rr * .35, y - rr * .4, 0, x, y, rr);
        bg.addColorStop(0, 'rgba(255,255,255,.75)');
        bg.addColorStop(.55, 'rgba(255,255,255,.16)');
        bg.addColorStop(1, 'rgba(255,255,255,.04)');
        ctx.fillStyle = bg;
        ctx.beginPath();
        ctx.arc(x, y, rr, 0, TAU());
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,' + (.42 - b.pop * .35) + ')';
        ctx.lineWidth = 1;
        ctx.stroke();
      });

      // 지문 자국
      S.marks.forEach(function (m) {
        var fade = m.t > 10 ? 0 : 1;
        ctx.save();
        ctx.globalAlpha = .30 * fade;
        ctx.translate(cx + m.x, cy + m.y);
        ctx.rotate(m.a);
        for (var k = 0; k < 3; k++) {
          ctx.strokeStyle = k === 0 ? 'rgba(0,0,0,.5)' : 'rgba(255,255,255,.5)';
          ctx.lineWidth = .9;
          ctx.beginPath();
          ctx.ellipse(0, 0, m.r * (1 - k * .22), m.r * (.55 - k * .11), 0, Math.PI * .15, Math.PI * .95);
          ctx.stroke();
        }
        ctx.restore();
      });

      // 바닥에 맺힌 꿀 한 방울 (몸과 이어진 목)
      if (t.drip) {
        var wob = Math.sin(performance.now() / 620) * R * .012;
        var dg = ctx.createRadialGradient(cx - R * .05, cy + R * .9, 0, cx, cy + R * .98, R * .22);
        dg.addColorStop(0, t.hi);
        dg.addColorStop(.55, t.mid);
        dg.addColorStop(1, t.lo);
        ctx.fillStyle = dg;
        ctx.beginPath();
        ctx.moveTo(cx - R * .115, cy + R * .86);
        ctx.bezierCurveTo(cx - R * .15, cy + R * 1.12 + wob, cx + R * .15, cy + R * 1.12 + wob, cx + R * .115, cy + R * .86);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = 'rgba(255,252,225,.42)';
        ctx.beginPath();
        ctx.ellipse(cx - R * .045, cy + R * .95, R * .028, R * .055, -.2, 0, TAU());
        ctx.fill();
      }
      ctx.restore();

      // 테두리: 위쪽만 은은한 빛, 아래는 어둡게
      bodyPath(ctx);
      var rg = ctx.createLinearGradient(cx - R, cy - R, cx + R, cy + R);
      rg.addColorStop(0, 'rgba(255,255,255,.55)');
      rg.addColorStop(.45, 'rgba(255,255,255,.06)');
      rg.addColorStop(1, 'rgba(0,0,0,.28)');
      ctx.strokeStyle = rg;
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // 눌린 곳 그림자
      if (S.press) {
        var pg = ctx.createRadialGradient(cx + S.press.x, cy + S.press.y, 0, cx + S.press.x, cy + S.press.y, R * .3);
        pg.addColorStop(0, 'rgba(0,0,0,.18)');
        pg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = pg;
        ctx.beginPath();
        ctx.arc(cx + S.press.x, cy + S.press.y, R * .3, 0, TAU());
        ctx.fill();
      }
      ctx.restore();
    }

    return {
      layout: layout, reset: reset, pick: pick, pressAt: pressAt, moveAt: moveAt, up: up,
      smooth: smooth, update: update, draw: draw,
      state: function () {
        return { type: S.type, marks: S.marks.length, bubbles: S.bubbles.length, maxOff: Math.max.apply(null, Array.from(S.off).map(Math.abs)) };
      }
    };
  })();

  /* ═══════════════════════════════════════════════════════
     🔫 메탈 피젯 총 — 완전한 총 3종
     ① 슬라이드 피스톨 ② 6발 리볼버 ③ 볼트액션
     (자체 Canvas 드로잉 · 자체 합성 사운드)
     ═══════════════════════════════════════════════════════ */
  var METAL = (function () {
    var cx = 0, cy = 0, SC = 1, sel = 0;

    var RC = { x: 0, y: 0, vx: 0, vy: 0, rot: 0, vrot: 0, flash: 0, smoke: [] };
    var CASS = [];
    var lastTap = 0;

    var P = {
      ext: 0, extT: 0, slide: 0, slideT: 0, drag: false, dragX0: 0,
      ham: 0, hamT: 0, trig: 0, trigT: 0,
      mag: 8, lock: false, lockT: 0
    };
    var R = {
      rot: 0, vel: 0, drag: false, lastA: 0, lastT: 0, spinSnd: 0,
      loaded: [1, 1, 1, 0, 0, 0], ham: 0, hamT: 0, trig: 0, trigT: 0, snapPending: false, tickIdx: 0,
      stopT: 0, lastTickAt: 0
    };
    var B = {
      lever: 0, leverT: 0, ext: 0, extT: 0, trig: 0, trigT: 0, ham: 0
    };

    function sync() { try { sel = (picks.metal | 0) || 0; } catch (e) {} }

    function layout() {
      sync();
      cx = cw / 2;
      cy = ch * 0.48;
      SC = Math.min(cw / 400, ch / 360);
      RC.x = RC.y = RC.vx = RC.vy = 0;
    }

    function reset() {
      sync();
      if (sel === 0) {
        P.ext = P.extT = 0; P.slide = P.slideT = 0; P.ham = P.hamT = 0;
        P.mag = 8; P.lock = false; P.lockT = 0;
      } else if (sel === 1) {
        R.rot = 0; R.vel = 0; R.loaded = [1, 1, 1, 0, 0, 0]; R.spinSnd = 0;
      } else {
        B.lever = B.leverT = 0; B.ext = B.extT = 0;
      }
      CASS = []; RC.flash = 0;
      play('metalClick', .45); haptic(6);
      toast('처음 상태로 돌렸어 ⚙️', 1200);
    }

    /* ── 공통 드로잉 ── */
    function tg() {
      ctx.save();
      ctx.translate(cx + RC.x, cy + RC.y);
      ctx.rotate(RC.rot);
      ctx.scale(SC, SC);
    }
    function mg(x0, y0, x1, y1, hi, mid, lo) {
      var g = ctx.createLinearGradient(x0, y0, x1, y1);
      g.addColorStop(0, hi || '#fbfdff');
      g.addColorStop(.14, mid || '#dfe7f1');
      g.addColorStop(.40, '#a8b4c2');
      g.addColorStop(.58, mid || '#cdd6e2');
      g.addColorStop(.80, '#79838f');
      g.addColorStop(1, lo || '#333b45');
      return g;
    }
    function brushed(x, y, w, h, a) {
      ctx.save();
      ctx.globalAlpha = a == null ? .32 : a;
      for (var i = 0; i < 20; i++) {
        var yy = y + (i / 20) * h + rnd(-.6, .6);
        ctx.strokeStyle = i % 2 ? 'rgba(255,255,255,.16)' : 'rgba(18,26,38,.14)';
        ctx.lineWidth = rnd(.4, .9);
        ctx.beginPath();
        ctx.moveTo(x, yy);
        ctx.lineTo(x + w, yy + rnd(-1, 1));
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.restore();
    }
    function screw(x, y, r) {
      var g = ctx.createRadialGradient(x - r * .35, y - r * .35, 0, x, y, r);
      g.addColorStop(0, '#fdfefe'); g.addColorStop(.45, '#b8c3d1'); g.addColorStop(1, '#3c4551');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, y, r, 0, TAU()); ctx.fill();
      ctx.strokeStyle = 'rgba(12,18,26,.65)';
      ctx.lineWidth = Math.max(.6, r * .22);
      ctx.beginPath(); ctx.moveTo(x - r * .55, y); ctx.lineTo(x + r * .55, y); ctx.stroke();
    }
    function outline(w, a, path) {
      if (path) path();
      ctx.strokeStyle = 'rgba(8,12,18,' + (a || .5) + ')';
      ctx.lineWidth = w || 1.2;
      ctx.stroke();
    }
    function topLight(x, y, w, h) {
      var g = ctx.createLinearGradient(0, y, 0, y + h);
      g.addColorStop(0, 'rgba(255,255,255,.55)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x, y, w, h);
    }
    function bottomShade(x, y, w, h) {
      var g = ctx.createLinearGradient(0, y, 0, y + h);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(1, 'rgba(0,0,0,.45)');
      ctx.fillStyle = g;
      ctx.fillRect(x, y, w, h);
    }
    function hammer(x, y, ang, s) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(ang);
      var g = ctx.createLinearGradient(-s, -s, s, s);
      g.addColorStop(0, '#f2f7fd'); g.addColorStop(.45, '#9aa6b4'); g.addColorStop(1, '#2f3741');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(-s * .30, s * .30);
      ctx.quadraticCurveTo(-s * .70, -s * .72, -s * .06, -s * .96);
      ctx.quadraticCurveTo(s * .54, -s * .82, s * .50, -s * .40);
      ctx.quadraticCurveTo(s * .34, -s * .10, s * .22, s * .30);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(8,12,18,.55)'; ctx.lineWidth = .9; ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,.45)'; ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-s * .18, -s * .62);
      ctx.quadraticCurveTo(s * .14, -s * .70, s * .34, -s * .50);
      ctx.stroke();
      for (var i = 0; i < 4; i++) {
        ctx.strokeStyle = 'rgba(20,28,38,.34)'; ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(s * (.05 + i * .10), -s * .80);
        ctx.lineTo(s * (-.02 + i * .10), -s * .58);
        ctx.stroke();
      }
      ctx.restore();
    }
    function guardRing(x, y, w, h) {
      var ox = x, oy = y;
      var r = Math.min(w, h) * .42;
      var lw = 7.2;
      ctx.save();
      // 바깥 그림자
      ctx.beginPath();
      ctx.moveTo(ox + lw * .5, oy - 6);
      ctx.lineTo(ox + lw * .5, oy + h - r);
      ctx.quadraticCurveTo(ox + lw * .5, oy + h, ox + lw * .5 + r, oy + h);
      ctx.lineTo(ox + w - lw * .5 - r, oy + h);
      ctx.quadraticCurveTo(ox + w - lw * .5, oy + h, ox + w - lw * .5, oy + h - r);
      ctx.lineTo(ox + w - lw * .5, oy - 6);
      ctx.lineCap = 'round';
      ctx.strokeStyle = 'rgba(4,7,12,.55)';
      ctx.lineWidth = lw + 3;
      ctx.stroke();
      // 금속 링
      var g = ctx.createLinearGradient(0, oy - 4, 0, oy + h);
      g.addColorStop(0, '#e8f0fa');
      g.addColorStop(.32, '#c2cedb');
      g.addColorStop(.66, '#8793a2');
      g.addColorStop(1, '#39424c');
      ctx.strokeStyle = g;
      ctx.lineWidth = lw;
      ctx.stroke();
      // 안쪽 하이라이트
      ctx.strokeStyle = 'rgba(255,255,255,.34)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(ox + lw * .5 + 1.4, oy - 3);
      ctx.lineTo(ox + lw * .5 + 1.4, oy + h - r - 1);
      ctx.quadraticCurveTo(ox + lw * .5 + 1.4, oy + h - 1.2, ox + lw * .5 + r, oy + h - 1.2);
      ctx.stroke();
      ctx.restore();
    }
    function triggerBlade(x, y, pull, h) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(pull * .34);
      h = h || 30;
      var g = mg(-8, 0, 8, h, '#dfe8f2', '#9daab9', '#2a323c');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(-6, 0);
      ctx.quadraticCurveTo(6, h * .22, 5, h * .72);
      ctx.quadraticCurveTo(4, h * .96, -5, h);
      ctx.quadraticCurveTo(-3, h * .60, -8, h * .14);
      ctx.closePath();
      ctx.fill();
      outline(.9, .5);
      ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = .8;
      for (var i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.moveTo(-2.4, h * (.22 + i * .17));
        ctx.lineTo(1.2, h * (.18 + i * .17));
        ctx.stroke();
      }
      ctx.restore();
    }
    function muzzleFlash(x, y, sc) {
      if (RC.flash <= 0) return;
      var k = RC.flash;
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(sc * (.7 + k * .6), sc * (.7 + k * .6));
      ctx.globalAlpha = Math.min(1, k * 1.6);
      var g = ctx.createRadialGradient(0, 0, 0, 0, 0, 62);
      g.addColorStop(0, 'rgba(255,255,240,1)');
      g.addColorStop(.16, 'rgba(255,240,170,.96)');
      g.addColorStop(.40, 'rgba(255,170,60,.62)');
      g.addColorStop(.70, 'rgba(255,110,26,.22)');
      g.addColorStop(1, 'rgba(255,90,20,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(0, 0, 62, 0, TAU()); ctx.fill();
      ctx.fillStyle = 'rgba(255,248,214,.96)';
      for (var i = 0; i < 7; i++) {
        var a = i / 7 * TAU() + (i % 2 ? .12 : -.12);
        var len = (i % 2 ? 30 : 54) * (.72 + Math.random() * .5);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a - .10) * len * .5, Math.sin(a - .10) * len * .5);
        ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len);
        ctx.lineTo(Math.cos(a + .10) * len * .5, Math.sin(a + .10) * len * .5);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }
    function addCasing(x, y, big) {
      CASS.push({
        x: x, y: y, vx: rnd(34, 88) * (big ? 1.15 : 1), vy: rnd(-116, -70),
        rot: rnd(0, 6.28), vr: rnd(-13, 13), life: 0, max: 1.5, sz: big ? 7 : 5
      });
      if (CASS.length > 14) CASS.shift();
    }
    function drawCasings() {
      for (var i = CASS.length - 1; i >= 0; i--) {
        var c = CASS[i];
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - Math.pow(c.life / c.max, 3));
        ctx.translate(c.x, c.y);
        ctx.rotate(c.rot);
        var g = ctx.createLinearGradient(0, -c.sz * .5, 0, c.sz * .5);
        g.addColorStop(0, '#fff4c2'); g.addColorStop(.35, '#e8c05a'); g.addColorStop(1, '#8a6417');
        ctx.fillStyle = g;
        roundRect(ctx, -c.sz * 1.15, -c.sz * .42, c.sz * 2.3, c.sz * .84, c.sz * .3);
        ctx.fill();
        ctx.strokeStyle = 'rgba(60,40,8,.45)'; ctx.lineWidth = .5; ctx.stroke();
        ctx.restore();
      }
    }
    function fireFx(x, y, force, big) {
      RC.flash = 1;
      RC.vx = -force * .9; RC.vy = -force * .16; RC.vrot = -force * .0011;
      play(big ? 'gunShotBig' : 'gunShot', big ? .86 : .8, rnd(.94, 1.05));
      haptic(big ? [26, 34, 30] : [18, 26, 18]);
      for (var i = 0; i < (big ? 8 : 5); i++) {
        RC.smoke.push({ x: x + rnd(-4, 12), y: y + rnd(-4, 4), vx: rnd(6, 42), vy: rnd(-18, -4), r: rnd(3, 7), life: 0, max: rnd(.5, 1.1) });
      }
    }

    /* ═══════════════ ① 슬라이드 피스톨 ═══════════════ */
    function muzzleX() { return 150 + P.ext * 54; }
    function pGripPath() {
      ctx.beginPath();
      ctx.moveTo(-134, -12);
      ctx.lineTo(-70, -12);
      ctx.quadraticCurveTo(-62, 26, -72, 76);
      ctx.quadraticCurveTo(-98, 86, -128, 80);
      ctx.quadraticCurveTo(-138, 40, -134, -12);
      ctx.closePath();
    }
    function pFramePath() {
      ctx.beginPath();
      ctx.moveTo(-146, -22);
      ctx.lineTo(30, -22);
      ctx.lineTo(40, -2);
      ctx.lineTo(28, 14);
      ctx.lineTo(-54, 14);
      ctx.lineTo(-62, 2);
      ctx.lineTo(-146, 2);
      ctx.closePath();
    }
    function drawPistol() {
      softShadow(ctx, cx + 8, cy + 104 * SC, 138 * SC, 20 * SC, .42);
      tg();

      /* 그립 (프레임 아래로 이어짐) */
      ctx.save();
      ctx.fillStyle = mg(-132, -8, -56, 100, '#e9f0f8', '#b3bfcd', '#2b333d');
      pGripPath();
      ctx.fill();
      ctx.save(); ctx.clip();
      brushed(-140, -12, 90, 110, .26);
      for (var gy = 4; gy < 76; gy += 6.4) {
        for (var gx = -128; gx < -68; gx += 6.4) {
          var off = (Math.floor(gy / 6.4) % 2) * 3.2;
          ctx.strokeStyle = 'rgba(16,24,34,.34)'; ctx.lineWidth = .9;
          ctx.beginPath();
          ctx.moveTo(gx + off, gy - 2.1); ctx.lineTo(gx + off + 2.3, gy);
          ctx.lineTo(gx + off, gy + 2.1); ctx.lineTo(gx + off - 2.3, gy);
          ctx.closePath(); ctx.stroke();
        }
      }
      var bg2 = ctx.createLinearGradient(-140, 0, -116, 0);
      bg2.addColorStop(0, 'rgba(255,255,255,.32)');
      bg2.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = bg2;
      ctx.fillRect(-140, -12, 26, 96);
      ctx.restore();
      outline(1.2, .55, pGripPath);
      screw(-100, 50, 3.8);
      ctx.restore();

      /* 프레임 (그립 위를 덮음) */
      ctx.save();
      ctx.fillStyle = mg(-150, -24, 46, 18, '#f4f9ff', '#c8d3e0', '#323a44');
      pFramePath();
      ctx.fill();
      ctx.save(); ctx.clip(); brushed(-150, -24, 200, 40, .32); ctx.restore();
      outline(1.2, .5, pFramePath);
      // 액세서리 레일 홈
      ctx.fillStyle = 'rgba(16,22,30,.55)';
      roundRect(ctx, 2, -3, 32, 5, 2); ctx.fill();
      // 슬라이드 스톱 / 릴리스 레버 — 락백이면 위로 올라와 걸린다
      ctx.save();
      ctx.translate(-70, -13);
      ctx.rotate(P.lockT * -.40);
      ctx.fillStyle = mg(-2, -7, 40, 3, '#f6fbff', P.lock ? '#f0cf8a' : '#c8d3e0', '#39424d');
      roundRect(ctx, -2, -7, 46, 9, 4); ctx.fill();
      outline(.85, .55);
      screw(4, -2.5, 2.4);
      // 걸쇠 노치
      ctx.fillStyle = 'rgba(12,18,26,.55)';
      roundRect(ctx, 32, -6, 8, 7, 2); ctx.fill();
      ctx.restore();
      // 테이크다운 레버
      ctx.fillStyle = 'rgba(28,36,46,.78)';
      roundRect(ctx, -104, -6, 20, 7, 2.5); ctx.fill();
      ctx.restore();

      /* 방아쇠울 · 방아쇠 */
      guardRing(-52, 13, 44, 30);
      triggerBlade(-33, 15, P.trig, 20);

      /* 총열 — 슬라이드가 뒤로 걸리면 드러난다 */
      ctx.save();
      // 약실 블록 (배출구 아래 어두운 금속 — 슬라이드가 걸리면 빈 약실이 드러남)
      ctx.fillStyle = 'rgba(16,24,34,.92)';
      roundRect(ctx, -120, -60, 196, 22, 4); ctx.fill();
      // 총열 본체
      var bw = 104 + P.ext * 54;
      ctx.fillStyle = mg(40, -62, 150, -34, '#f8fcff', '#c7d2df', '#2c343e');
      roundRect(ctx, 44, -62, bw, 27, 4); ctx.fill();
      ctx.save();
      roundRect(ctx, 44, -62, bw, 27, 4); ctx.clip();
      brushed(44, -62, bw, 27, .22);
      topLight(44, -62, bw, 5);
      ctx.restore();
      outline(1, .5);
      // 배럴 부싱
      if (P.ext > .4) {
        ctx.fillStyle = mg(142, -66, 156, -30, '#fbfeff', '#cbd6e3', '#323a44');
        roundRect(ctx, 142, -66, 12, 36, 4); ctx.fill();
        outline(.8, .5);
      }
      ctx.restore();

      /* 슬라이드 */
      ctx.save();
      ctx.translate(-P.slide * 54, 0);
      ctx.fillStyle = mg(-150, -74, 150, -18, '#fdfeff', '#d9e3ee', '#39424d');
      roundRect(ctx, -150, -74, 296 + P.ext * 4, 50, 7);
      ctx.fill();
      ctx.save();
      roundRect(ctx, -150, -74, 296 + P.ext * 4, 50, 7);
      ctx.clip();
      brushed(-150, -74, 300, 50, .28);
      topLight(-150, -74, 300, 11);
      bottomShade(-150, -38, 300, 20);
      for (var si = 0; si < 9; si++) {
        var x = -142 + si * 6.2;
        ctx.strokeStyle = 'rgba(10,16,24,.42)'; ctx.lineWidth = 2.1;
        ctx.beginPath(); ctx.moveTo(x, -68); ctx.lineTo(x - 2, -28); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,.34)'; ctx.lineWidth = .8;
        ctx.beginPath(); ctx.moveTo(x + 1.6, -68); ctx.lineTo(x - .4, -28); ctx.stroke();
      }
      // 배출구 (총알 없이 어두운 포트)
      ctx.fillStyle = 'rgba(8,12,18,.92)';
      roundRect(ctx, -56, -68, 80, 27, 5); ctx.fill();
      var eg = ctx.createLinearGradient(0, -68, 0, -41);
      eg.addColorStop(0, 'rgba(0,0,0,.7)');
      eg.addColorStop(1, 'rgba(120,140,165,.16)');
      ctx.fillStyle = eg;
      roundRect(ctx, -54, -66, 76, 23, 4); ctx.fill();
      // 각인
      ctx.fillStyle = 'rgba(24,32,42,.30)';
      ctx.font = '700 8px Pretendard, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('1MIN · FIDGET PISTOL', 52, -46);
      ctx.restore();
      roundRect(ctx, -150, -74, 296 + P.ext * 4, 50, 7);
      ctx.strokeStyle = 'rgba(8,12,18,.55)'; ctx.lineWidth = 1.3; ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(-146, -72); ctx.lineTo(140 + P.ext * 4, -72); ctx.stroke();
      // 가늠쇠
      ctx.fillStyle = '#e2eaf4';
      ctx.beginPath();
      ctx.moveTo(114, -74); ctx.lineTo(128, -74); ctx.lineTo(125, -86); ctx.lineTo(117, -86);
      ctx.closePath(); ctx.fill();
      outline(.8, .5);
      ctx.fillStyle = 'rgba(255,255,255,.85)';
      ctx.beginPath(); ctx.arc(121, -82, 1.6, 0, TAU()); ctx.fill();
      // 후방 가늠쇠
      ctx.fillStyle = '#c4cfdc';
      roundRect(ctx, -148, -84, 20, 11, 3); ctx.fill();
      ctx.fillStyle = 'rgba(10,14,20,.85)';
      roundRect(ctx, -142, -81, 8, 5, 1.5); ctx.fill();
      // 슬라이드 끝
      ctx.restore(); /* slide */

      /* 총구 (슬라이드와 무관하게 제자리) */
      var mu = muzzleX() - 4;
      ctx.save();
      ctx.translate(mu, -49);
      var mgd = ctx.createRadialGradient(-2, -3, 0, 0, 0, 13);
      mgd.addColorStop(0, '#5f6a78'); mgd.addColorStop(.70, '#161d25'); mgd.addColorStop(1, '#05080c');
      ctx.fillStyle = mgd;
      ctx.beginPath(); ctx.arc(0, 0, 12, 0, TAU()); ctx.fill();
      ctx.strokeStyle = 'rgba(222,234,248,.55)'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(0, 0, 12, Math.PI * .82, Math.PI * 1.92); ctx.stroke();
      ctx.fillStyle = '#02040a';
      ctx.beginPath(); ctx.arc(0, 0, 7, 0, TAU()); ctx.fill();
      ctx.restore();

      /* 해머 (슬라이드 뒤) */
      hammer(-156, -40, P.ham * -.75, 21);

      muzzleFlash(muzzleX() + 8, -49, 1);
      ctx.restore();

      // 장탄 수 · 락백 상태
      ctx.save();
      ctx.textAlign = 'center';
      ctx.globalAlpha = .88;
      ctx.font = '700 10px Pretendard, sans-serif';
      ctx.fillStyle = P.lock ? '#ffd9a0' : '#eaf2ff';
      ctx.fillText(P.lock ? '⚠ SLIDE LOCK — 릴리스 레버' : '● ' + P.mag + ' / 8', cx, cy + 124 * SC);
      ctx.globalAlpha = .5;
      ctx.font = '700 8.5px Pretendard, sans-serif';
      ctx.fillStyle = '#dce6f4';
      ctx.fillText('SLIDE  ·  RACK  ·  FIRE', cx, cy + 140 * SC);
      ctx.restore();
    }

    /* ═══════════════ ② 6발 리볼버 ═══════════════ */
    function rGripPath() {
      ctx.beginPath();
      ctx.moveTo(-104, -6);
      ctx.lineTo(-56, -8);
      ctx.lineTo(-46, 4);
      ctx.quadraticCurveTo(-50, 46, -60, 88);
      ctx.quadraticCurveTo(-84, 96, -106, 90);
      ctx.quadraticCurveTo(-108, 40, -104, -6);
      ctx.closePath();
    }
    function revChamberPos(i) {
      var a = R.rot + i * TAU() / 6 + Math.PI / 2;
      return { x: Math.cos(a) * 23, y: Math.sin(a) * 23 - 20, a: a };
    }
    function revFireIdx() {
      var step = TAU() / 6;
      var k = Math.round(-R.rot / step) % 6;
      return (k + 6) % 6;
    }
    function drawRevolver() {
      softShadow(ctx, cx + 8, cy + 100 * SC, 128 * SC, 20 * SC, .42);
      tg();

      /* 그립 */
      ctx.save();
      ctx.fillStyle = mg(-96, 0, -26, 100, '#eaf1f9', '#b0bccb', '#29313a');
      rGripPath();
      ctx.fill();
      ctx.save(); ctx.clip();
      brushed(-104, -8, 80, 110, .24);
      for (var yy = 8; yy < 94; yy += 7) {
        for (var xx = -96; xx < -40; xx += 7) {
          var off = (Math.floor(yy / 7) % 2) * 3.5;
          ctx.strokeStyle = 'rgba(16,24,34,.32)'; ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(xx + off, yy - 2.4); ctx.lineTo(xx + off + 2.6, yy);
          ctx.lineTo(xx + off, yy + 2.4); ctx.lineTo(xx + off - 2.6, yy);
          ctx.closePath(); ctx.stroke();
        }
      }
      ctx.restore();
      outline(1.2, .55, rGripPath);
      ctx.fillStyle = mg(-104, 88, -44, 106, '#f2f7fd', '#c2cedb', '#39424d');
      roundRect(ctx, -104, 82, 50, 13, 6); ctx.fill(); outline(1, .5);
      screw(-80, 88, 3);
      ctx.restore();

      /* 손잡이 연결부 (프레임 뒷부분) */
      ctx.save();
      ctx.fillStyle = mg(-80, -62, -20, 4, '#eef4fc', '#c0ccda', '#2f3741');
      ctx.beginPath();
      ctx.moveTo(-78, -60);
      ctx.lineTo(-34, -60);
      ctx.lineTo(-28, 2);
      ctx.lineTo(-48, 6);
      ctx.lineTo(-78, 2);
      ctx.closePath();
      ctx.fill(); outline(1.1, .55);
      ctx.restore();

      /* 총열 */
      ctx.save();
      ctx.fillStyle = mg(20, -58, 190, -22, '#fafcff', '#d0dbe8', '#333b45');
      roundRect(ctx, 18, -58, 172, 34, 5); ctx.fill();
      ctx.save(); ctx.clip(); brushed(18, -58, 176, 34, .28);
      topLight(18, -58, 176, 5);
      bottomShade(18, -32, 176, 8);
      // 이젝터 로드 슈라우드
      var shg = ctx.createLinearGradient(0, -28, 0, -10);
      shg.addColorStop(0, '#ccd7e4'); shg.addColorStop(.55, '#8b97a6'); shg.addColorStop(1, '#3a434e');
      ctx.fillStyle = shg;
      roundRect(ctx, 26, -28, 146, 16, 7); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.30)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(32, -22); ctx.lineTo(164, -22); ctx.stroke();
      ctx.restore();
      outline(1.2, .55);
      // 가늠쇠
      ctx.fillStyle = '#e6eef7';
      ctx.beginPath();
      ctx.moveTo(162, -58); ctx.lineTo(174, -58); ctx.lineTo(171, -70); ctx.lineTo(164, -70);
      ctx.closePath(); ctx.fill(); outline(.8, .5);
      // 총구
      ctx.save();
      ctx.translate(191, -41);
      var mmg = ctx.createRadialGradient(-2, -3, 0, 0, 0, 11);
      mmg.addColorStop(0, '#647080'); mmg.addColorStop(.7, '#121820'); mmg.addColorStop(1, '#04070b');
      ctx.fillStyle = mmg;
      ctx.beginPath(); ctx.arc(0, 0, 10.5, 0, TAU()); ctx.fill();
      ctx.strokeStyle = 'rgba(224,236,250,.6)'; ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.arc(0, 0, 10.5, Math.PI * .8, Math.PI * 1.9); ctx.stroke();
      ctx.restore();
      ctx.restore();

      /* 프레임 상단 스트랩 (실린더 위) */
      ctx.save();
      ctx.fillStyle = mg(-74, -70, 30, -40, '#f3f8ff', '#c8d4e1', '#2f3741');
      ctx.beginPath();
      ctx.moveTo(-72, -66);
      ctx.lineTo(28, -66);
      ctx.quadraticCurveTo(38, -58, 40, -44);
      ctx.lineTo(24, -40);
      ctx.quadraticCurveTo(18, -54, 4, -56);
      ctx.lineTo(-72, -56);
      ctx.closePath();
      ctx.fill(); outline(1.1, .55);
      // 프레임 앞 연결부
      ctx.beginPath();
      ctx.moveTo(30, -64);
      ctx.lineTo(44, -58);
      ctx.lineTo(44, -22);
      ctx.lineTo(30, -18);
      ctx.lineTo(24, -40);
      ctx.closePath();
      ctx.fill(); outline(1, .5);
      ctx.restore();

      /* 실린더 */
      var CYY = -20, CR = 38;
      ctx.save();
      ctx.translate(0, CYY);
      // 외곽 몸통
      var ring = ctx.createLinearGradient(-CR, -CR, CR, CR);
      ring.addColorStop(0, '#eef5fd'); ring.addColorStop(.28, '#c3cedb');
      ring.addColorStop(.55, '#8a96a5'); ring.addColorStop(.8, '#4d5764'); ring.addColorStop(1, '#252d36');
      ctx.fillStyle = ring;
      ctx.beginPath(); ctx.arc(0, 0, CR, 0, TAU()); ctx.fill();
      // 회전 부분
      ctx.save();
      ctx.rotate(R.rot);
      for (var i = 0; i < 6; i++) {
        var a = i / 6 * TAU();
        var hx = Math.cos(a) * 23, hy = Math.sin(a) * 23;
        // 플루트
        ctx.save();
        ctx.rotate(a);
        var fl = ctx.createLinearGradient(18, -8, 40, 8);
        fl.addColorStop(0, 'rgba(255,255,255,.18)');
        fl.addColorStop(.5, 'rgba(16,24,34,.32)');
        fl.addColorStop(1, 'rgba(255,255,255,.14)');
        ctx.fillStyle = fl;
        roundRect(ctx, 15, -7, 21, 14, 6);
        ctx.fill();
        ctx.restore();
        // 약실
        var hole = ctx.createRadialGradient(hx - 2, hy - 2, 0, hx, hy, 10);
        hole.addColorStop(0, '#0a0f16'); hole.addColorStop(.72, '#05080c'); hole.addColorStop(1, '#3a4450');
        ctx.fillStyle = hole;
        ctx.beginPath(); ctx.arc(hx, hy, 8.8, 0, TAU()); ctx.fill();
        ctx.strokeStyle = 'rgba(206,170,96,.55)'; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.arc(hx, hy, 7.6, 0, TAU()); ctx.stroke();
        if (R.loaded[i]) {
          var bl = ctx.createRadialGradient(hx - 3, hy - 3.4, 0, hx, hy, 8);
          bl.addColorStop(0, '#fff6cd'); bl.addColorStop(.32, '#f0d27a');
          bl.addColorStop(.68, '#c9962f'); bl.addColorStop(1, '#6f4c0e');
          ctx.fillStyle = bl;
          ctx.beginPath(); ctx.arc(hx, hy, 6.8, 0, TAU()); ctx.fill();
          ctx.strokeStyle = 'rgba(70,48,8,.6)'; ctx.lineWidth = .8; ctx.stroke();
          var pr = ctx.createRadialGradient(hx - 1, hy - 1, 0, hx, hy, 3.2);
          pr.addColorStop(0, '#e6eef6'); pr.addColorStop(1, '#7c848c');
          ctx.fillStyle = pr;
          ctx.beginPath(); ctx.arc(hx, hy, 3, 0, TAU()); ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,.65)';
          ctx.beginPath(); ctx.arc(hx - 2.4, hy - 2.8, 1.4, 0, TAU()); ctx.fill();
        }
      }
      // 노치 링
      for (var n = 0; n < 36; n++) {
        var na = n / 36 * TAU();
        ctx.strokeStyle = n % 6 === 0 ? 'rgba(255,232,170,.42)' : 'rgba(230,240,250,.15)';
        ctx.lineWidth = n % 6 === 0 ? 1.4 : .7;
        ctx.beginPath();
        ctx.moveTo(Math.cos(na) * 32, Math.sin(na) * 32);
        ctx.lineTo(Math.cos(na) * 37, Math.sin(na) * 37);
        ctx.stroke();
      }
      ctx.restore();
      // 테두리
      ctx.strokeStyle = 'rgba(238,246,254,.55)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, CR - .8, Math.PI * .92, Math.PI * 1.80); ctx.stroke();
      ctx.strokeStyle = 'rgba(8,12,18,.6)'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(0, 0, CR, 0, TAU()); ctx.stroke();
      // 중심 축
      var ax = ctx.createRadialGradient(-2, -3, 0, 0, 0, 10);
      ax.addColorStop(0, '#ffffff'); ax.addColorStop(.45, '#c3cedb'); ax.addColorStop(1, '#4c5560');
      ctx.fillStyle = ax;
      ctx.beginPath(); ctx.arc(0, 0, 9, 0, TAU()); ctx.fill();
      ctx.strokeStyle = 'rgba(8,12,18,.55)'; ctx.lineWidth = 1; ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(0, 0, 5.6, Math.PI * .95, Math.PI * 1.75); ctx.stroke();
      ctx.restore();

      /* 방아쇠울 · 방아쇠 */
      guardRing(-46, 15, 44, 27);
      triggerBlade(-31, 17, R.trig, 18);

      /* 해머 */
      hammer(-92, -58, R.ham * -.85, 15);

      muzzleFlash(196, -41, 1.15);
      ctx.restore();

      // 장전 수
      ctx.save();
      ctx.globalAlpha = .8;
      ctx.fillStyle = '#eaf2ff';
      ctx.font = '700 10px Pretendard, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('● ' + R.loaded.filter(Boolean).length + ' / 6', cx, cy + 124 * SC);
      ctx.restore();
    }

    /* ═══════════════ ③ 볼트액션 ═══════════════ */
    function bStockPath() {
      ctx.beginPath();
      ctx.moveTo(-191, -16);
      ctx.quadraticCurveTo(-178, -26, -160, -28);   // 개머리판 위 곡선
      ctx.quadraticCurveTo(-143, -30, -128, -27);   // 빗(comb) 볼록
      ctx.quadraticCurveTo(-113, -24, -104, -14);   // 손목으로 내려오는 곡선
      ctx.quadraticCurveTo(-100, -8, -98, -4);
      ctx.lineTo(-90, 10);
      ctx.quadraticCurveTo(-84, 26, -92, 40);
      ctx.lineTo(-106, 46);
      ctx.quadraticCurveTo(-140, 54, -176, 52);
      ctx.quadraticCurveTo(-193, 40, -191, -16);
      ctx.closePath();
    }
    function bForePath() {
      ctx.beginPath();
      ctx.moveTo(18, -6);
      ctx.lineTo(128, -6);
      ctx.quadraticCurveTo(136, 2, 132, 20);
      ctx.lineTo(124, 22);
      ctx.lineTo(16, 22);
      ctx.quadraticCurveTo(8, 8, 18, -6);
      ctx.closePath();
    }
    function bBarrelPath() {
      ctx.beginPath();
      ctx.moveTo(40, -40); ctx.lineTo(172, -40); ctx.lineTo(172, -10); ctx.lineTo(40, -10);
      ctx.closePath();
    }
    /* 상단 스코프 — 튜브·오큘러·오브젝티브 벨·링·조정 노브 */
    function drawScope() {
      ctx.save();
      // 마운트 베이스 2개
      ctx.fillStyle = mg(-62, -54, -40, -40, '#dbe4ee', '#8b98a7', '#222a33');
      roundRect(ctx, -64, -54, 18, 12, 2); ctx.fill(); outline(.8, .5);
      roundRect(ctx, 10, -54, 18, 12, 2); ctx.fill(); outline(.8, .5);
      // 튜브
      ctx.fillStyle = mg(-80, -78, 46, -54, '#f7fbff', '#c2cedb', '#2c343e');
      roundRect(ctx, -80, -76, 122, 20, 9); ctx.fill();
      ctx.save();
      roundRect(ctx, -80, -76, 122, 20, 9); ctx.clip();
      brushed(-80, -76, 126, 20, .20);
      topLight(-80, -76, 126, 6);
      ctx.restore();
      outline(1.1, .55);
      // 링 2개
      ctx.fillStyle = mg(-54, -78, -44, -54, '#eef4fc', '#b6c2d0', '#333b45');
      roundRect(ctx, -56, -79, 11, 26, 3); ctx.fill(); outline(.8, .5);
      roundRect(ctx, 18, -79, 11, 26, 3); ctx.fill(); outline(.8, .5);
      // 오큘러(뒤) · 오브젝티브 벨(앞)
      ctx.fillStyle = mg(-100, -80, -76, -52, '#f7fbff', '#c8d4e1', '#2e3640');
      roundRect(ctx, -98, -80, 24, 28, 9); ctx.fill(); outline(1, .55);
      ctx.fillStyle = mg(36, -82, 64, -50, '#f8fcff', '#cbd6e3', '#303842');
      roundRect(ctx, 36, -82, 27, 32, 11); ctx.fill(); outline(1, .55);
      // 앞 렌즈 — 푸른 코팅 유리
      var lg = ctx.createRadialGradient(54, -75, 1, 56, -66, 13);
      lg.addColorStop(0, '#d6f7ff');
      lg.addColorStop(.45, '#4f8fd6');
      lg.addColorStop(.85, '#16325c');
      lg.addColorStop(1, '#0a1526');
      ctx.fillStyle = lg;
      ctx.beginPath(); ctx.ellipse(56, -66, 7.5, 12.5, 0, 0, TAU()); ctx.fill();
      ctx.strokeStyle = 'rgba(220,240,255,.6)'; ctx.lineWidth = 1; ctx.stroke();
      // 뒤 렌즈 (어둡게)
      ctx.fillStyle = '#0c1522';
      ctx.beginPath(); ctx.ellipse(-86, -66, 6.5, 11, 0, 0, TAU()); ctx.fill();
      // 조정 노브 (상단 · 측면)
      ctx.fillStyle = mg(-30, -90, -12, -74, '#f2f7fd', '#b9c5d3', '#2c343e');
      roundRect(ctx, -31, -90, 18, 12, 3); ctx.fill(); outline(.8, .5);
      ctx.fillStyle = 'rgba(22,30,40,.55)';
      for (var kn = 0; kn < 3; kn++) { roundRect(ctx, -28 + kn * 5, -89, 2.4, 10, 1); ctx.fill(); }
      ctx.fillStyle = mg(-14, -66, 0, -48, '#eef4fc', '#b6c2d0', '#333b45');
      roundRect(ctx, -16, -66, 13, 14, 4); ctx.fill(); outline(.8, .5);
      ctx.fillStyle = 'rgba(22,30,40,.5)';
      roundRect(ctx, -10, -62, 2.4, 7, 1); ctx.fill();
      // 유리 반짝임
      ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(54, -69, 6.5, Math.PI * 1.05, Math.PI * 1.55); ctx.stroke();
      ctx.restore();
    }

    function drawBolt() {
      softShadow(ctx, cx + 2, cy + 92 * SC, 158 * SC, 18 * SC, .42);
      tg();

      /* 스톡 */
      ctx.save();
      ctx.fillStyle = mg(-188, -22, -96, 54, '#cdd7e2', '#7f8d9c', '#1f262e');
      bStockPath();
      ctx.fill();
      ctx.save(); ctx.clip();
      brushed(-192, -22, 110, 80, .18);
      // 광택
      var sg2 = ctx.createLinearGradient(0, -22, 0, 20);
      sg2.addColorStop(0, 'rgba(255,255,255,.22)');
      sg2.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = sg2;
      ctx.fillRect(-192, -22, 110, 42);
      ctx.restore();
      outline(1.2, .55, bStockPath);
      // 볼(cheek) 패드 — 곡선 개머리판 위에 얹힌 곡선 조각
      ctx.save();
      ctx.fillStyle = mg(-176, -36, -124, -24, '#eaf2fa', '#a9b6c5', '#2a323c');
      ctx.beginPath();
      ctx.moveTo(-178, -27);
      ctx.quadraticCurveTo(-152, -41, -126, -33);
      ctx.quadraticCurveTo(-120, -29, -125, -25);
      ctx.quadraticCurveTo(-152, -33, -178, -21);
      ctx.closePath();
      ctx.fill(); outline(.9, .5);
      ctx.beginPath();
      ctx.moveTo(-172, -26);
      ctx.quadraticCurveTo(-150, -36, -130, -30);
      ctx.strokeStyle = 'rgba(255,255,255,.34)'; ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
      // 개머리판 아래 곡선 이음선
      ctx.beginPath();
      ctx.moveTo(-182, 44);
      ctx.quadraticCurveTo(-160, 50, -136, 48);
      ctx.strokeStyle = 'rgba(255,255,255,.22)'; ctx.lineWidth = 1;
      ctx.stroke();
      // 버트 플레이트
      ctx.fillStyle = 'rgba(14,19,26,.85)';
      ctx.beginPath();
      ctx.moveTo(-190, -20);
      ctx.quadraticCurveTo(-196, 12, -190, 42);
      ctx.lineTo(-182, 42);
      ctx.quadraticCurveTo(-188, 12, -182, -20);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.16)'; ctx.lineWidth = .8;
      for (var bp = 0; bp < 5; bp++) {
        ctx.beginPath();
        ctx.moveTo(-189, -8 + bp * 11);
        ctx.lineTo(-183, -8 + bp * 11);
        ctx.stroke();
      }
      screw(-140, 28, 3.4);
      ctx.restore();

      /* 리시버 */
      ctx.save();
      ctx.fillStyle = mg(-104, -44, 50, 4, '#f5faff', '#c9d4e1', '#2e3640');
      roundRect(ctx, -104, -44, 148, 48, 8);
      ctx.fill();
      ctx.save();
      roundRect(ctx, -104, -44, 148, 48, 8);
      ctx.clip();
      brushed(-104, -44, 152, 48, .30);
      topLight(-104, -44, 152, 7);
      bottomShade(-104, -2, 152, 6);
      // 배출구
      ctx.fillStyle = 'rgba(8,12,18,.88)';
      roundRect(ctx, -52, -36, 62, 20, 4); ctx.fill();
      var eg = ctx.createLinearGradient(0, -36, 0, -16);
      eg.addColorStop(0, 'rgba(0,0,0,.7)'); eg.addColorStop(1, 'rgba(130,150,175,.16)');
      ctx.fillStyle = eg;
      roundRect(ctx, -50, -34, 58, 17, 3); ctx.fill();
      // 레일
      ctx.fillStyle = 'rgba(20,28,38,.55)';
      for (var r2 = 0; r2 < 7; r2++) {
        roundRect(ctx, 26 + r2 * 6, -48, 3.6, 6, 1.4);
        ctx.fill();
      }
      // 각인
      ctx.fillStyle = 'rgba(20,28,38,.26)';
      ctx.font = '700 6.5px Pretendard, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('1MIN · BOLT', -98, -4);
      ctx.restore();
      roundRect(ctx, -104, -44, 148, 48, 8);
      outline(1.2, .55);
      ctx.restore();

      /* 총열 */
      ctx.save();
      ctx.fillStyle = mg(40, -40, 172, -10, '#fafcff', '#ccd7e4', '#313943');
      bBarrelPath(); ctx.fill();
      ctx.save(); ctx.clip();
      brushed(40, -40, 132, 30, .28);
      topLight(40, -40, 132, 5);
      ctx.restore();
      outline(1.1, .5, bBarrelPath);
      // 가늠쇠/가늠자
      ctx.fillStyle = '#e6eef7';
      ctx.beginPath();
      ctx.moveTo(158, -40); ctx.lineTo(168, -40); ctx.lineTo(165, -52); ctx.lineTo(160, -52);
      ctx.closePath(); ctx.fill(); outline(.8, .5);
      ctx.fillStyle = '#c4cfdc';
      roundRect(ctx, 22, -48, 14, 8, 2); ctx.fill();
      // 총열 연장
      var mz = 172 + B.ext * 62;
      if (B.ext > .01) {
        var ex = B.ext * 62;
        ctx.fillStyle = mg(168, -38, 168 + ex, -10, '#f6fbff', '#c6d2df', '#2f3741');
        roundRect(ctx, 168, -38, ex + 8, 28, 4); ctx.fill();
        outline(1, .5);
        for (var p2 = 0; p2 < 4; p2++) {
          ctx.fillStyle = 'rgba(10,16,24,.6)';
          roundRect(ctx, 176 + p2 * (ex - 12) / 4, -32, Math.max(4, (ex - 16) / 7), 7, 2);
          ctx.fill();
        }
        topLight(168, -38, ex + 8, 6);
      }
      // 총구
      ctx.fillStyle = mg(mz - 4, -42, mz + 12, -8, '#f8fcff', '#c8d3e0', '#2c343e');
      roundRect(ctx, mz - 4, -42, 17, 34, 4); ctx.fill();
      outline(1, .55);
      ctx.fillStyle = '#05080d';
      ctx.beginPath(); ctx.arc(mz + 7, -24, 8, 0, TAU()); ctx.fill();
      ctx.strokeStyle = 'rgba(226,238,250,.5)'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(mz + 7, -24, 8, Math.PI * .8, Math.PI * 1.95); ctx.stroke();
      ctx.restore();

      /* 포어엔드 (총열 아래, 리시버에 붙음) */
      ctx.save();
      ctx.fillStyle = mg(14, -6, 132, 22, '#dbe4ee', '#8b98a7', '#222a33');
      bForePath(); ctx.fill();
      outline(1, .5, bForePath);
      ctx.save(); bForePath(); ctx.clip();
      ctx.fillStyle = 'rgba(10,16,24,.55)';
      for (var v = 0; v < 5; v++) {
        roundRect(ctx, 48 + v * 16, 9, 9, 4, 2);
        ctx.fill();
      }
      ctx.restore();
      ctx.restore();

      /* 상단 스코프 */
      drawScope();

      /* 볼트 */
      ctx.save();
      ctx.fillStyle = mg(-44, -38, -2, -16, '#f4f9ff', '#c4cfdc', '#333c46');
      roundRect(ctx, -44, -38, 42, 20, 6); ctx.fill();
      outline(1, .5);
      ctx.save();
      ctx.translate(-24, -34);
      ctx.rotate(B.lever === 0 ? 0 : -1.28);
      var hg = ctx.createLinearGradient(0, 0, 24, -22);
      hg.addColorStop(0, '#f2f7fd'); hg.addColorStop(.45, '#b2becc'); hg.addColorStop(1, '#333b45');
      ctx.strokeStyle = hg;
      ctx.lineWidth = 8; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(20, -22); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,.30)'; ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.moveTo(1, -3); ctx.lineTo(19, -21); ctx.stroke();
      var kg = ctx.createRadialGradient(20, -26, 0, 22, -24, 11);
      kg.addColorStop(0, '#ffffff'); kg.addColorStop(.40, '#cdd8e5'); kg.addColorStop(.78, '#6c7885'); kg.addColorStop(1, '#222a33');
      ctx.fillStyle = kg;
      ctx.beginPath(); ctx.arc(22, -24, 10, 0, TAU()); ctx.fill();
      outline(1, .6);
      ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(22, -24, 5.6, Math.PI * .9, Math.PI * 1.7); ctx.stroke();
      ctx.restore();
      ctx.restore();

      /* 방아쇠울 · 방아쇠 */
      guardRing(-82, 3, 38, 26);
      triggerBlade(-60, 5, B.trig, 18);

      muzzleFlash(mz + 12, -24, 1.25);
      ctx.restore();
    }

    /* ── 그리기 진입 ── */
    function draw() {
      sync();
      if (sel === 0) drawPistol();
      else if (sel === 1) drawRevolver();
      else drawBolt();

      ctx.save();
      ctx.translate(cx, cy);
      drawCasings();
      ctx.restore();

      ctx.save();
      for (var i = 0; i < RC.smoke.length; i++) {
        var s = RC.smoke[i];
        ctx.globalAlpha = Math.max(0, .22 * (1 - s.life / s.max));
        var g = ctx.createRadialGradient(cx + s.x, cy + s.y, 0, cx + s.x, cy + s.y, s.r * SC * 3);
        g.addColorStop(0, 'rgba(232,238,246,1)');
        g.addColorStop(1, 'rgba(210,220,232,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(cx + s.x, cy + s.y, s.r * SC * 3, 0, TAU()); ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.restore();

      ctx.save();
      ctx.globalAlpha = .6;
      ctx.fillStyle = '#eaf2ff';
      ctx.font = '600 11px Pretendard, sans-serif';
      ctx.textAlign = 'center';
          var hint = sel === 0 ? '총열 톡 → 길이 · 방아쇠 격발 · 마지막 탄이면 락백 · 릴리스 레버로 재장전'
        : sel === 1 ? '약실 탭 장전 · 실린더를 휙 — 탁탁탁 점점 느려져 · 방아쇠 격발'
          : '볼트 손잡이 2단 찰칵 · 스코프 달린 볼트액션 · 방아쇠로 격발';
      ctx.fillText(hint, cx, Math.min(ch - 10, cy + 158 * SC));
      ctx.restore();
    }

    /* ═══════════════ 입력 ═══════════════ */
    function toLocal(px, py) {
      var x = (px - cx) / SC, y = (py - cy) / SC;
      var c = Math.cos(-RC.rot), s2 = Math.sin(-RC.rot);
      return { x: x * c - y * s2, y: x * s2 + y * c };
    }

    function down(px, py) {
      sync();
      var p = toLocal(px, py);
      if (sel === 0) {
        // 슬라이드 릴리스 레버 — 락백을 풀고 재장전
        if (p.x > -84 && p.x < -18 && p.y > -26 && p.y < -2) {
          if (P.lock) releaseSlide();
          else { play('gunMetalTouch', .3); toast('릴리스 레버 — 지금은 걸려 있지 않아', 1100); }
          return;
        }
        if (p.y > -80 && p.y < -18 && p.x > -156 && p.x < 60) {
          P.drag = true; P.dragX0 = p.x;
          play('gunMetalTouch', .32);
          return;
        }
        if (p.y > -80 && p.y < -18 && p.x >= 60) {
          P.extT = P.extT > .5 ? 0 : 1;
          play('gunSlideShort', .62, rnd(.95, 1.06));
          haptic([8, 14, 8]);
          toast(P.extT ? '철커덕 — 앞 총열이 길어졌어' : '찰칵 — 총열이 짧아졌어', 1300);
          return;
        }
        if (p.x > -48 && p.x < 26 && p.y > 4 && p.y < 60) { firePistol(); return; }
        if (p.x < -132 && p.y > -48 && p.y < 0) {
          P.hamT = P.hamT > .5 ? 0 : 1;
          play('gunHammer', .55); haptic(6);
          return;
        }
        return;
      }
      if (sel === 1) {
        var dd = Math.hypot(p.x, p.y + 16);
        if (dd < 48) {
          R.drag = true; R.lastA = Math.atan2(p.y + 16, p.x); R.lastT = performance.now();
          return;
        }
        for (var i = 0; i < 6; i++) {
          var cp = revChamberPos(i);
          if (Math.hypot(p.x - cp.x, p.y - cp.y) < 12) {
            if (Math.abs(R.vel) > .8) { toast('실린더가 도는 중이야 — 멈추고 장전하자', 1200); return; }
            R.loaded[i] = R.loaded[i] ? 0 : 1;
            play(R.loaded[i] ? 'gunLoad' : 'gunUnload', .55, rnd(.95, 1.08));
            haptic(5);
            return;
          }
        }
        if (p.x > -50 && p.x < 6 && p.y > 8 && p.y < 60) { fireRevolver(); return; }
        if (p.x < -60 && p.y > -62 && p.y < -20) {
          R.hamT = R.hamT > .5 ? 0 : 1;
          play('gunHammer', .5);
          return;
        }
        return;
      }
      if (p.x > -60 && p.x < 6 && p.y > -66 && p.y < -6) {
        if (B.lever === 0) {
          B.leverT = 1;
          setTimeout(function () { B.leverT = 2; play('gunBoltBack', .62); haptic([10, 18, 10]); }, 150);
          play('gunBoltUp', .62);
          toast('찰칵 — 노리쇠 올림', 1000);
        } else {
          B.leverT = 0;
          play('gunBoltClose', .66);
          haptic([8, 16, 14]);
          toast('철컥 — 노리쇠 닫힘', 1000);
        }
        return;
      }
      if (p.y > -50 && p.y < -2 && p.x > 120) {
        B.extT = B.extT > .5 ? 0 : 1;
        play('gunSlideShort', .55, rnd(.92, 1.02));
        toast(B.extT ? '철커덕 — 총열이 길어졌어' : '찰칵 — 총열이 짧아졌어', 1200);
        return;
      }
      if (p.x > -88 && p.x < -44 && p.y > 4 && p.y < 40) {
        if (B.lever !== 0) {
          toast('노리쇠를 먼저 닫아야 격발돼요', 1300);
          play('gunDry', .4);
          return;
        }
        fireBolt();
      }
    }

    function move(px, py) {
      var p = toLocal(px, py);
      if (sel === 0 && P.drag) {
        P.slide = clamp((P.dragX0 - p.x) / 58, 0, 1);
        return;
      }
      if (sel === 1 && R.drag) {
        var a = Math.atan2(p.y + 16, p.x);
        var d = angDiff(a, R.lastA);
        R.rot += d;
        var now = performance.now();
        var dt = Math.max(8, now - R.lastT);
        R.vel = R.vel * .55 + (d / (dt / 1000)) * .45;
        R.lastA = a; R.lastT = now;
        spinTick();
      }
    }

    function up() {
      if (sel === 0 && P.drag) {
        P.drag = false;
        if (P.slide > .12) {
          if (P.lock) { P.slide = .92; releaseSlide(); }
          else {
            P.slide = 0;
            play('gunRack', .62, rnd(.96, 1.04));
            haptic([12, 22, 12]);
            if (P.mag < 8) toast('철컥—찰칵! 슬라이드가 제자리로 · ' + P.mag + '발 남음', 1300);
            else toast('철컥—찰칵! 슬라이드가 제자리로', 1200);
          }
        }
      }
      if (sel === 1 && R.drag) {
        R.drag = false;
        R.snapPending = true;
      }
    }

    function spinTick() {
      var step = TAU() / 6;
      var idx = Math.floor((R.rot + Math.PI * .2) / step);
      if (idx === R.tickIdx) return;
      var crossed = Math.min(2, Math.abs(idx - R.tickIdx));
      R.tickIdx = idx;
      // 각도 변화량에 맞춰 약실을 통과할 때마다 딸깍 — 속도에 비례해 점점 느려진다
      var sp = clamp(Math.abs(R.vel) / 18, 0, 1);
      var vol = .14 + sp * .42;
      var rate = (.58 + sp * .82) * (.97 + (Math.abs(idx) % 6) * .012);
      for (var i = 0; i < crossed; i++) ratchetTick(rate, vol * (i ? .68 : 1));
      if (sp > .55) haptic(2);
      if (sp > .6 && performance.now() - R.spinSnd > 1400) {
        R.spinSnd = performance.now();
        play('gunCylSpin', .18 + sp * .12, rnd(.96, 1.05));
      }
    }

    /* 0ms 버퍼 재생(Web Audio)으로 래칫 틱 — 실린더 속도를 그대로 반영 */
    function pulsed(src, vol, rate) {
      if (window.PauseAudio) {
        try {
          if (window.PauseAudio.play(src, clamp(vol, 0, 1), rate) === true) return true;
        } catch (e) {}
      }
      return false;
    }
    function ratchetTick(rate, vol) {
      var vm = (window.__1MIN_V ? window.__1MIN_V.sfx : 1);
      if (!pulsed('asmr_gun_cyl_tick.mp3', clamp(vol * vm, 0, 1), rate)) play('gunCylTick', vol, rate);
    }

    /* ═══════════════ 격발 ═══════════════ */
    function firePistol() {
      if (performance.now() - lastTap < 220) return;
      lastTap = performance.now();
      if (P.lock) {
        play('gunDry', .55, rnd(.94, 1.05));
        haptic([5, 10, 5]);
        toast('탁 — 슬라이드가 걸려 있어. 릴리스 레버를 눌러봐', 1400);
        return;
      }
      P.mag = Math.max(0, P.mag - 1);
      P.trig = 1; P.trigT = 1;
      P.ham = 1; P.hamT = 1;
      play('gunHammer', .5);
      setTimeout(function () {
        P.hamT = 0;
        P.slide = .62;
        fireFx(muzzleX() + 16, -49, 58, false);
        addCasing(18, -52, false);
        if (P.mag <= 0) {
          setTimeout(function () {
            P.lock = true;
            play('gunSlideShort', .55, .84);
            play('metalSnap', .42, .92);
            haptic([10, 18, 10]);
            toast('철컥 — 마지막 탄! 슬라이드가 뒤로 걸렸어', 1700);
          }, 95);
        } else {
          setTimeout(function () { P.slide = 0; play('gunRack', .3, 1.15); }, 90);
        }
      }, 40);
    }

    function releaseSlide() {
      if (!P.lock) return;
      P.lock = false;
      P.mag = 8;
      P.slide = .18;
      play('gunRack', .7, .97);
      haptic([10, 22, 12]);
      setTimeout(function () { play('gunLoad', .45, 1.06); }, 70);
      toast('철컥! — 슬라이드 릴리스 · 8발 재장전', 1700);
    }
    function fireRevolver() {
      if (performance.now() - lastTap < 260) return;
      lastTap = performance.now();
      R.trig = 1; R.trigT = 1;
      R.ham = 1; R.hamT = 1;
      play('gunHammer', .52);
      var idx = revFireIdx();
      setTimeout(function () {
        R.hamT = 0;
        if (R.loaded[idx]) {
          R.loaded[idx] = 0;
          fireFx(198, -41, 66, false);
          addCasing(-12, -34, false);
        } else {
          play('gunDry', .62, rnd(.92, 1.06));
          haptic([6, 12, 6]);
          toast('틱! — 빈 약실이야', 1100);
        }
        R.rot -= TAU() / 6;
        R.tickIdx = Math.floor((R.rot + Math.PI * .2) / (TAU() / 6));
        play('gunCylAdvance', .4);
      }, 70);
    }
    function fireBolt() {
      if (performance.now() - lastTap < 320) return;
      lastTap = performance.now();
      B.trig = 1; B.trigT = 1;
      play('gunHammer', .5);
      setTimeout(function () {
        fireFx((160 + B.ext * 64) + 16, -25, 84, true);
        addCasing(-28, -42, true);
      }, 60);
    }

    /* ═══════════════ 업데이트 ═══════════════ */
    function update(dt) {
      sync();
      RC.vx += -RC.x * 240 * dt;
      RC.vy += -RC.y * 240 * dt;
      RC.vx *= Math.pow(.0025, dt); RC.vy *= Math.pow(.0025, dt);
      RC.x += RC.vx * dt; RC.y += RC.vy * dt;
      RC.vrot += -RC.rot * 220 * dt;
      RC.vrot *= Math.pow(.01, dt);
      RC.rot += RC.vrot * dt;

      RC.flash = Math.max(0, RC.flash - dt * 8);
      for (var i = RC.smoke.length - 1; i >= 0; i--) {
        var s = RC.smoke[i];
        s.life += dt; s.x += s.vx * dt; s.y += s.vy * dt;
        s.vx *= .96; s.vy -= 4 * dt; s.r += dt * 7;
        if (s.life >= s.max) RC.smoke.splice(i, 1);
      }
      for (var c = CASS.length - 1; c >= 0; c--) {
        var q = CASS[c];
        q.life += dt; q.vy += 240 * dt;
        q.x += q.vx * dt; q.y += q.vy * dt;
        q.rot += q.vr * dt;
        if (q.life >= q.max) CASS.splice(c, 1);
      }

      P.ext += (P.extT - P.ext) * Math.min(1, dt * 12);
      P.slide += ((P.drag ? P.slide : (P.lock ? .92 : 0)) - P.slide) * Math.min(1, dt * 16);
      P.lockT += ((P.lock ? 1 : 0) - P.lockT) * Math.min(1, dt * 12);
      P.ham += (P.hamT - P.ham) * Math.min(1, dt * 14);
      P.trig += ((P.trigT ? 1 : 0) - P.trig) * Math.min(1, dt * 15);
      P.trigT = 0;

      if (!R.drag) {
        var prevVel = R.vel;
        R.rot += R.vel * dt;
        R.vel *= Math.pow(.986, dt * 60);
        if (Math.abs(R.vel) > .2) spinTick();
        else {
          R.vel *= .86;
          if (Math.abs(R.vel) < .25) {
            if (Math.abs(prevVel) >= .25) {
              // 멈추기 직전 마지막 딸깍 + 짧은 금속 정지음
              ratchetTick(.9 + Math.random() * .1, .1);
              if (!pulsed('asmr_gun_cyl_stop.mp3', .26 * (window.__1MIN_V ? window.__1MIN_V.sfx : 1), .92))
                play('gunCylStop', .26, .92);
            }
            R.vel = 0;
            if (R.snapPending) { R.snapPending = false; snapCylinder(); }
          }
        }
      }
      R.ham += (R.hamT - R.ham) * Math.min(1, dt * 14);
      R.trig += ((R.trigT ? 1 : 0) - R.trig) * Math.min(1, dt * 15);
      R.trigT = 0;

      B.lever += (B.leverT - B.lever) * Math.min(1, dt * 11);
      B.ext += (B.extT - B.ext) * Math.min(1, dt * 11);
      B.trig += ((B.trigT ? 1 : 0) - B.trig) * Math.min(1, dt * 15);
      B.trigT = 0;
    }

    function snapCylinder() {
      var step = TAU() / 6;
      R.rot = Math.round(R.rot / step) * step;
      play('gunCylStop', .6, rnd(.94, 1.06));
      haptic([6, 10]);
      var idx = revFireIdx();
      toast(R.loaded[idx] ? '딸깍 — 격발 자리에 총알이 왔어' : '딸깍 — 이번엔 빈 칸이야', 1200);
    }

    return {
      layout: layout, reset: reset, draw: draw, down: down, move: move, up: up, update: update,
      state: function () {
        sync();
        return {
          item: sel, cx: cx, cy: cy, SC: SC, ch: ch, cw: cw,
          pistol: { ext: +P.ext.toFixed(2), slide: +P.slide.toFixed(2), ham: +P.ham.toFixed(2), mag: P.mag, lock: P.lock, lockT: +P.lockT.toFixed(2) },
          revolver: { rot: +R.rot.toFixed(3), vel: +R.vel.toFixed(2), loaded: R.loaded.slice(), fireIdx: revFireIdx() },
          bolt: { lever: B.leverT, ext: +B.ext.toFixed(2) },
          casings: CASS.length, flash: +RC.flash.toFixed(2)
        };
      },
      sel: function (i) { sel = i; },
      fire: function () { if (sel === 0) firePistol(); else if (sel === 1) fireRevolver(); else fireBolt(); },
      load: function (i, v) { if (sel === 1) R.loaded[i] = v ? 1 : 0; },
      spin: function (v) { if (sel === 1) R.vel = v || 22; },
      tap: function (x, y) { down(cx + x * SC, cy + y * SC); up(); }
    };
  })();

  /* ── 모드 디스패치 ────────────────────────────────────── */
  var cur = null;
  function mod() {
    if (mode === 'wax') return WAX;
    if (mode === 'slime') return SLIME;
    return METAL;
  }
  function idx() { return picks[mode] || 0; }

  function setMode(m, silent) {
    if (['wax', 'slime', 'metal'].indexOf(m) < 0) return;
    mode = m;
    store('asmr.mode', m);
    var tabs = document.querySelectorAll('#asmrModes button');
    Array.prototype.forEach.call(tabs, function (b) {
      b.classList.toggle('on', b.getAttribute('data-am') === m);
    });
    renderItems();
    renderActions();
    cur = mod();
    if (!silent && room === 'asmr') {
      play('metalClick', .25, 1.1);
    }
    updateHint();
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
    } else {
      h = '<div class="abtns"><button type="button" class="abtn primary" id="asmrReset">🔄 처음 상태</button>' +
        '<button type="button" class="abtn" id="asmrSound">🔊 소리</button>' +
        '<button type="button" class="abtn" data-mix="1">🎚️ 믹서</button></div>';
    }
    box.innerHTML = fillRow + h;
    var r = $('asmrReset');
    if (r) r.addEventListener('click', function () {
      if (mode === 'wax') { WAX.reset(); toast('새 왁뿌볼을 꺼냈어 🫧', 1300); }
      else if (mode === 'slime') SLIME.smooth();
      else METAL.reset();
    });
    var n = $('asmrNew');
    if (n) n.addEventListener('click', function () { SLIME.reset(); toast('말랑한 새 슬라임 🍯', 1300); });
    var s = $('asmrSound');
    if (s) s.addEventListener('click', function () { toggleSound(); });
    syncSoundBtn();
    updateHint();
  }

  function updateHint() {
    var h = $('asmrHint');
    if (!h) return;
    h.textContent = mode === 'wax'
      ? (WAX.state().wrap ? '비닐을 문질러 벗긴 다음, 톡톡 눌러 껍질을 깨봐' : '톡톡 누르면 금이 가고, 꾹 누르면 콰삭! — 속(' + WAX.fillEmoji() + ')을 만져봐')
      : mode === 'slime'
        ? '꾹 누른 자국이 남아요 · 드래그하면 쭉 늘어나요'
        : '총을 골라 장전하고, 슬라이드·실린더·볼트를 움직여 봐 — 철컥 차르륵';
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
  var pt = { id: null, down: false, x: 0, y: 0, moved: 0 };
  var holdTimer = 0;
  function local(e) {
    var r = cv.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }
  function onDown(e) {
    if (room !== 'asmr' || !cur) return;
    unlockAudio();
    var p = local(e);
    pt.down = true; pt.id = e.pointerId; pt.x = p.x; pt.y = p.y; pt.moved = 0;
    try { cv.setPointerCapture(e.pointerId); } catch (err) {}
    e.preventDefault();
    clearTimeout(holdTimer);
    if (mode === 'wax') {
      holdTimer = setTimeout(function () {
        if (pt.down && room === 'asmr' && mode === 'wax' && pt.moved < 14) {
          WAX.pressAt(pt.x, pt.y, true);
        }
      }, 430);
    }
    if (mode === 'metal') METAL.down(p.x, p.y);
    else cur.pressAt(p.x, p.y, false);
  }
  function onMove(e) {
    if (!pt.down || e.pointerId !== pt.id || room !== 'asmr') return;
    var p = local(e);
    var d = Math.hypot(p.x - pt.x, p.y - pt.y);
    pt.moved += d;
    pt.x = p.x; pt.y = p.y;
    e.preventDefault();
    if (mode === 'metal') METAL.move(p.x, p.y);
    else if (mode === 'slime') SLIME.moveAt(p.x, p.y);
    else if (mode === 'wax') {
      // 깨진 뒤에는 속이 손가락을 따라 출렁, 껍질은 누른 채 문지르면 더 눌린다
      WAX.dragInner(p.x, p.y);
      if (d > 2 && !WAX.state().broken && Math.random() < .12) WAX.pressAt(p.x, p.y, false);
    }
  }
  function onUp(e) {
    if (!pt.down) return;
    clearTimeout(holdTimer);
    pt.down = false; pt.id = null;
    if (mode === 'metal') METAL.up();
    else if (mode === 'slime') SLIME.up();
  }

  /* ── 방 전환 ─────────────────────────────────────────── */
  function setRoom(r, silent) {
    room = r === 'asmr' ? 'asmr' : 'smoke';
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
      setTimeout(function () { resize(); }, 30);
      if (!silent) play('metalClick', .2, 1.2);
      updateHint();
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
    else { METAL.update(dt); METAL.draw(); }
  }

  /* ── 부팅 ────────────────────────────────────────────── */
  function boot() {
    if (!cv) return;
    buildAudio();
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
      else if (mode === 'slime') { SLIME.pick(i); renderItems(); }
      else {
        picks.metal = i; store('asmr.metal', i);
        renderItems(); renderActions();
        play('metalClick', .45); haptic(6);
        toast(ITEMS.metal[i].e + ' ' + ITEMS.metal[i].n, 1300);
      }
    });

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
    frameId = requestAnimationFrame(loop);

    // 테스트·검증용 손잡이
    try {
      window.__asmrRoom = {
        state: function () {
          return {
            room: room, mode: mode, picks: { wax: picks.wax, slime: picks.slime, metal: picks.metal },
            timer: REST.seconds(), canvas: { w: cw, h: ch },
            wax: WAX.state(), slime: SLIME.state(), metal: METAL.state()
          };
        },
        center: function () { return mode === 'wax' ? { x: WAX.state().cx, y: WAX.state().cy }
          : mode === 'slime' ? { x: cw / 2, y: ch * .52 } : { x: cw / 2, y: ch * .52 }; },
        setRoom: setRoom, setMode: setMode, pick: function (i) {
          if (mode === 'wax') WAX.pick(i); else if (mode === 'slime') SLIME.pick(i);
          else { picks.metal = i; renderItems(); }
        },
        setFill: function (id) { WAX.setFill(id); renderActions(); },
        spin: function (v) { METAL.spin(v); },
        reset: function () { WAX.reset(); SLIME.reset(); METAL.reset(); },
        timerSet: REST.set
      };
    } catch (e) {}
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
