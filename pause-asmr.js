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
    metalSlide2: ['asmr_metal_slide2.mp3', .42, 3]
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
    var a = arr[poolIdx[key] % arr.length];
    poolIdx[key]++;
    try {
      a.muted = false;
      a.pause();
      a.currentTime = 0;
      var vmul = (window.__1MIN_V ? window.__1MIN_V.sfx : 1);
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
      { n: '리볼버 실린더', e: '🔫', id: 'cylinder' },
      { n: '메탈 자석 슬라이더', e: '🧲', id: 'slider' },
      { n: '건 피젯 스피너', e: '🌀', id: 'spinner' }
    ]
  };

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
        donut: 'bear', glaze: '#f7b6d6', glazeHi: '#ffe3f1', sprinkles: true
      },
      donut_cat: {
        shell: ['#eef8ff', '#bfe0f5', '#6c9bbb'], rim: '#f7fcff',
        inner: ['#fffefb', '#f6ecd8', '#c9b58e'], innerStyle: 'cream2',
        donut: 'cat', glaze: '#a9d6f2', glazeHi: '#ddf2ff', sprinkles: true
      },
      donut_rabbit: {
        shell: ['#fffaf0', '#f6e4bd', '#bfa06a'], rim: '#fffdf6',
        inner: ['#fffbe6', '#ffe49a', '#cf9a24'], innerStyle: 'custard',
        donut: 'rabbit', glaze: '#f6dfb2', glazeHi: '#fff6dc', sprinkles: true
      }
    };

    var S = {
      type: 'honey', off: new Float32Array(N), vel: new Float32Array(N), rest: new Float32Array(N),
      cracks: [], holes: [], frags: [], dots: [], bubbles: [], dents: [], ripples: [],
      stress: 0, broken: false, press: null, hold: 0, birth: 0, seed: 1, chips: 0, drag: null,
      donut: null
    };
    var cx = 0, cy = 0, R = 100, lastHit = 0;

    function type() { return TYPES[S.type] || TYPES.honey; }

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
        if (Math.random() < .5) play('waxSquish', .45, rnd(.9, 1.1));
        else play('waxPress', .3);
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

    function dragInner(px, py) {
      if (!S.broken) return;
      S.drag = { x: px - cx, y: py - cy, t: performance.now() };
      if (Math.random() < .22) play('waxSquish', .28, rnd(.9, 1.1));
    }

    function breakShell(a, d) {
      S.broken = true;
      play(Math.random() < .5 ? 'waxBreak' : 'waxBreak2', .72);
      haptic([12, 40, 22]);
      var ox = Math.cos(a) * d * .7, oy = Math.sin(a) * d * .7;
      addHole(ox, oy, R * rnd(.30, .42), 12);
      addHole(ox * .2 + rnd(-.2, .2) * R, oy * .2 + rnd(-.2, .2) * R, R * rnd(.18, .3), 8);
      for (var i = 0; i < 3; i++) {
        addHole(rnd(-.35, .35) * R, rnd(-.35, .35) * R, R * rnd(.09, .17), 4);
      }
      for (var j = 0; j < 8; j++) addCrack(Math.random() * TAU(), R * rnd(.4, .9));
      S.ripples.push({ a: a, d: d, t: 0, life: .8, r: .4 * R });
      toast('콰삭! 껍질이 깨졌어 — 속을 만져봐 🫧', 2000);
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
      S.dots.forEach(function (d) {
        var x = cx + Math.cos(d.a) * d.r * R * .95, y = cy + Math.sin(d.a) * d.r * R * .95;
        c.fillStyle = 'rgba(255,255,255,' + d.o + ')';
        c.beginPath();
        c.arc(x, y, d.s, 0, TAU());
        c.fill();
      });
      c.restore();

      // 스프링클
      if (t.sprinkles) {
        var cols = ['#ff8fb1', '#7fd4ff', '#ffd166', '#b39dff', '#8ee6b0'];
        c.save();
        bodyPath(c);
        c.clip();
        for (var si = 0; si < 28; si++) {
          var sa = si * 2.399 + S.seed, sr = R * (.44 + ((si * 37) % 53) / 53 * .44);
          var sx2 = cx + Math.cos(sa) * sr, sy2 = cy + Math.sin(sa) * sr;
          c.save();
          c.translate(sx2, sy2);
          c.rotate(sa * 1.7 + si);
          c.fillStyle = cols[si % cols.length];
          roundRect(c, -R * .042, -R * .014, R * .084, R * .028, R * .01);
          c.fill();
          c.restore();
        }
        c.restore();
      }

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
          c.strokeStyle = 'rgba(28,16,6,.55)';
          c.lineWidth = k.w;
          c.stroke();
          c.strokeStyle = 'rgba(255,255,255,.22)';
          c.lineWidth = k.w * .55;
          c.save();
          c.translate(.7, .9);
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

    function drawInner() {
      var t = type();
      ctx.save();
      bodyPath(ctx);
      ctx.clip();

      var g = ctx.createRadialGradient(cx - R * .2, cy - R * .28, R * .05, cx, cy, R * 1.1);
      g.addColorStop(0, t.inner[0]);
      g.addColorStop(.55, t.inner[1]);
      g.addColorStop(1, t.inner[2]);
      ctx.fillStyle = g;
      ctx.fillRect(cx - R * 1.4, cy - R * 1.4, R * 2.8, R * 2.8);

      // 속 재질
      if (t.innerStyle === 'honey') {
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

      // 속 하이라이트
      var hg2 = ctx.createRadialGradient(cx - R * .3, cy - R * .38, 0, cx - R * .3, cy - R * .38, R * .9);
      hg2.addColorStop(0, 'rgba(255,255,255,.38)');
      hg2.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = hg2;
      ctx.fillRect(cx - R * 1.4, cy - R * 1.4, R * 2.8, R * 2.8);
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
      state: function () {
        return {
          type: S.type, broken: S.broken, stress: S.stress, cracks: S.cracks.length,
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
     ⚙️ 메탈 피젯토이
     ═══════════════════════════════════════════════════════ */
  var METAL = (function () {
    var CYL = { rot: 0, vel: 0, drag: false, lastA: 0, lastT: 0, tickIdx: 0, open: 0, openV: 0 };
    var SLD = { pos: .5, vel: 0, drag: false, target: .5, flash: 0, side: 0, snapPending: null };
    var SPN = { rot: 0, vel: 0, drag: false, lastA: 0, lastT: 0, tickIdx: 0, glow: 0 };
    var cx = 0, cy = 0, R = 100, lastSlide = 0;

    function layout() {
      cx = cw / 2;
      cy = ch * 0.52;
      R = Math.min(cw * 0.30, ch * 0.28);
    }

    function pick() { }

    function reset() {
      if (picks.metal === 0) { CYL.rot = 0; CYL.vel = 0; CYL.open = 0; CYL.openV = 0; }
      if (picks.metal === 1) { SLD.pos = .5; SLD.vel = 0; SLD.target = .5; SLD.flash = 0; }
      if (picks.metal === 2) { SPN.rot = 0; SPN.vel = 0; SPN.glow = 0; }
      play('metalClick', .5);
      haptic(6);
      toast('처음 상태로 돌렸어 ⚙️', 1200);
    }

    /* ── 공통: 금속 원판 ── */
    function brushed(c, x, y, w, h, a) {
      c.save();
      c.globalAlpha = a == null ? .5 : a;
      for (var i = 0; i < 26; i++) {
        var yy = y + (i / 26) * h + rnd(-1, 1);
        c.strokeStyle = i % 2 ? 'rgba(255,255,255,.10)' : 'rgba(20,28,40,.10)';
        c.lineWidth = rnd(.5, 1.3);
        c.beginPath();
        c.moveTo(x, yy);
        c.lineTo(x + w, yy + rnd(-1.5, 1.5));
        c.stroke();
      }
      c.restore();
    }

    /* ── 1. 리볼버 실린더 ── */
    function drawCylinder() {
      var r = R * 1.02;
      softShadow(ctx, cx, cy + r * .92, r * .92, r * .26, .4);

      var lift = CYL.open * R * .14;
      var scale = 1 + CYL.open * .06;

      ctx.save();
      ctx.translate(cx, cy - lift);
      ctx.scale(scale, scale);

      // 실린더 몸통
      var g = ctx.createRadialGradient(-r * .35, -r * .4, r * .08, 0, 0, r * 1.15);
      g.addColorStop(0, '#f2f6fb');
      g.addColorStop(.35, '#c8d2df');
      g.addColorStop(.62, '#8c97a6');
      g.addColorStop(.85, '#5d6774');
      g.addColorStop(1, '#39414c');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, TAU());
      ctx.fill();

      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, TAU());
      ctx.clip();
      brushed(ctx, -r, -r, r * 2, r * 2, .45);
      // 상단 하이라이트
      var hg = ctx.createLinearGradient(0, -r, 0, r * .2);
      hg.addColorStop(0, 'rgba(255,255,255,.5)');
      hg.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = hg;
      ctx.fillRect(-r, -r, r * 2, r * 1.2);
      // 하단 음영
      var sg = ctx.createLinearGradient(0, 0, 0, r);
      sg.addColorStop(0, 'rgba(0,0,0,0)');
      sg.addColorStop(1, 'rgba(4,8,14,.55)');
      ctx.fillStyle = sg;
      ctx.fillRect(-r, 0, r * 2, r);
      ctx.restore();

      // 회전하는 약실 6개
      ctx.save();
      ctx.rotate(CYL.rot);
      for (var k = 0; k < 6; k++) {
        var a = k / 6 * TAU();
        var x = Math.cos(a) * r * .56, y = Math.sin(a) * r * .56;
        var cr = r * .19;
        var cg = ctx.createRadialGradient(x - cr * .3, y - cr * .35, 0, x, y, cr);
        cg.addColorStop(0, '#1d2430');
        cg.addColorStop(.55, '#0c1118');
        cg.addColorStop(.88, '#05080d');
        cg.addColorStop(1, '#4b5563');
        ctx.fillStyle = cg;
        ctx.beginPath();
        ctx.arc(x, y, cr, 0, TAU());
        ctx.fill();
        ctx.strokeStyle = 'rgba(198,164,88,.65)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(x, y, cr * .82, 0, TAU());
        ctx.stroke();
        // 약실 안쪽 하이라이트
        ctx.strokeStyle = 'rgba(255,255,255,.18)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(x, y, cr * .55, Math.PI * 1.05, Math.PI * 1.75);
        ctx.stroke();
      }
      // 플루트(홈)
      for (var f = 0; f < 6; f++) {
        var fa = f / 6 * TAU() + Math.PI / 6;
        ctx.save();
        ctx.rotate(fa);
        ctx.fillStyle = 'rgba(18,24,34,.32)';
        roundRect(ctx, r * .68, -r * .085, r * .27, r * .17, r * .08);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.24)';
        roundRect(ctx, r * .69, -r * .075, r * .25, r * .05, r * .03);
        ctx.fill();
        ctx.restore();
      }
      // 중심 핀
      var pg = ctx.createRadialGradient(-r * .03, -r * .04, 0, 0, 0, r * .14);
      pg.addColorStop(0, '#f6f9fd');
      pg.addColorStop(.5, '#b9c3d0');
      pg.addColorStop(1, '#5b6472');
      ctx.fillStyle = pg;
      ctx.beginPath();
      ctx.arc(0, 0, r * .13, 0, TAU());
      ctx.fill();
      ctx.strokeStyle = 'rgba(12,18,26,.55)';
      ctx.lineWidth = r * .035;
      ctx.beginPath();
      ctx.moveTo(-r * .07, 0);
      ctx.lineTo(r * .07, 0);
      ctx.stroke();
      ctx.restore();

      // 외곽 링 · 노치
      ctx.strokeStyle = 'rgba(255,255,255,.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, r - 1.2, Math.PI * .95, Math.PI * 1.75);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(8,12,20,.5)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, r - 1.2, Math.PI * .05, Math.PI * .62);
      ctx.stroke();

      // 회전 눈금 링(너클)
      ctx.save();
      ctx.rotate(CYL.rot);
      for (var n = 0; n < 48; n++) {
        var na = n / 48 * TAU();
        ctx.strokeStyle = n % 4 === 0 ? 'rgba(240,246,255,.42)' : 'rgba(240,246,255,.16)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(Math.cos(na) * (r * .90), Math.sin(na) * (r * .90));
        ctx.lineTo(Math.cos(na) * (r * .965), Math.sin(na) * (r * .965));
        ctx.stroke();
      }
      // 기준 마커
      ctx.fillStyle = 'rgba(255,214,140,.9)';
      ctx.beginPath();
      ctx.moveTo(0, -r * 1.02);
      ctx.lineTo(-r * .045, -r * .9);
      ctx.lineTo(r * .045, -r * .9);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // 열린 상태 그림자
      if (CYL.open > .02) {
        ctx.strokeStyle = 'rgba(0,0,0,' + (.35 * CYL.open) + ')';
        ctx.lineWidth = r * .1;
        ctx.beginPath();
        ctx.arc(0, 0, r * 1.02, 0, TAU());
        ctx.stroke();
      }
      ctx.restore();
    }

    function drawSlider() {
      var w = Math.min(cw * .82, 380), h = Math.min(ch * .30, 150);
      var x = cx - w / 2, y = cy - h / 2;
      softShadow(ctx, cx, cy + h * .62, w * .48, h * .22, .4);

      // 몸체
      ctx.save();
      var g = metalFill(ctx, x, y, x + w, y + h, '#f7faff', '#ced8e5', '#4d5562');
      ctx.fillStyle = g;
      roundRect(ctx, x, y, w, h, h * .42);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.45)';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      ctx.save();
      roundRect(ctx, x, y, w, h, h * .42);
      ctx.clip();
      brushed(ctx, x, y, w, h, .35);
      var lg = ctx.createLinearGradient(0, y, 0, y + h);
      lg.addColorStop(0, 'rgba(255,255,255,.38)');
      lg.addColorStop(.35, 'rgba(255,255,255,0)');
      lg.addColorStop(1, 'rgba(0,0,0,.34)');
      ctx.fillStyle = lg;
      ctx.fillRect(x, y, w, h);
      // 슬롯
      var sy = cy, sh = h * .22;
      ctx.fillStyle = 'rgba(10,14,20,.55)';
      roundRect(ctx, x + w * .10, sy - sh / 2, w * .80, sh, sh / 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.18)';
      roundRect(ctx, x + w * .10, sy - sh / 2, w * .80, sh * .3, sh * .15);
      ctx.fill();
      // 양끝 자석
      [x + w * .085, x + w * .915].forEach(function (mx, i) {
        var mg = ctx.createRadialGradient(mx - 3, cy - 4, 0, mx, cy, h * .17);
        mg.addColorStop(0, '#eef3fa');
        mg.addColorStop(.55, '#9aa5b4');
        mg.addColorStop(1, '#3a424d');
        ctx.fillStyle = mg;
        ctx.beginPath();
        ctx.arc(mx, cy, h * .17, 0, TAU());
        ctx.fill();
        ctx.strokeStyle = 'rgba(198,164,88,.5)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(mx, cy, h * .115, 0, TAU());
        ctx.stroke();
      });
      // 각인
      ctx.fillStyle = 'rgba(20,28,38,.42)';
      ctx.font = '700 ' + Math.round(h * .072) + 'px Pretendard, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('1MIN · SLIDE', cx, y + h * .135);
      ctx.font = '600 ' + Math.round(h * .062) + 'px Pretendard, sans-serif';
      ctx.fillStyle = 'rgba(255,255,255,.32)';
      ctx.fillText('PUSH  ⟷  SNAP', cx, y + h * .965);
      ctx.restore();

      // 노브
      var kx = x + w * .10 + (w * .80) * SLD.pos;
      var kw = h * .52, kh = h * .78;
      ctx.save();
      ctx.translate(kx, cy);
      ctx.shadowColor = 'rgba(0,0,0,.45)';
      ctx.shadowBlur = 12;
      ctx.shadowOffsetY = 4;
      var kg = metalFill(ctx, -kw / 2, -kh / 2, kw / 2, kh / 2, '#ffffff', '#d7e1ee', '#59626f');
      ctx.fillStyle = kg;
      roundRect(ctx, -kw / 2, -kh / 2, kw, kh, kw * .34);
      ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.strokeStyle = 'rgba(255,255,255,.6)';
      ctx.lineWidth = 1;
      ctx.stroke();
      // 노브 그립 홈
      for (var i = -2; i <= 2; i++) {
        ctx.strokeStyle = i === 0 ? 'rgba(255,255,255,.5)' : 'rgba(20,28,38,.28)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(i * kw * .13, -kh * .28);
        ctx.lineTo(i * kw * .13, kh * .28);
        ctx.stroke();
      }
      // 중앙 점
      ctx.fillStyle = 'rgba(255,214,140,.9)';
      ctx.beginPath();
      ctx.arc(0, 0, kw * .07, 0, TAU());
      ctx.fill();
      ctx.restore();

      // 스냅 파동
      if (SLD.flash > 0) {
        var mx = SLD.side ? x + w * .915 : x + w * .085;
        ctx.globalAlpha = SLD.flash;
        ctx.strokeStyle = 'rgba(255,226,150,.9)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(mx, cy, h * .17 + (1 - SLD.flash) * h * .5, 0, TAU());
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
      ctx.restore();
    }

    function drawSpinner() {
      var r = R * .95;
      softShadow(ctx, cx, cy + r * .86, r * .9, r * .22, .38);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(SPN.rot);

      // 3개의 총알 날개
      for (var i = 0; i < 3; i++) {
        ctx.save();
        ctx.rotate(i / 3 * TAU());

        // 중심에서 이어지는 금속 팔
        var ag = ctx.createLinearGradient(0, -r * .1, 0, r * .1);
        ag.addColorStop(0, '#eef3fa');
        ag.addColorStop(.42, '#b7c2d0');
        ag.addColorStop(.6, '#7d8998');
        ag.addColorStop(1, '#3f4753');
        ctx.fillStyle = ag;
        ctx.beginPath();
        ctx.moveTo(r * .10, -r * .15);
        ctx.quadraticCurveTo(r * .30, -r * .17, r * .47, -r * .145);
        ctx.lineTo(r * .47, r * .145);
        ctx.quadraticCurveTo(r * .30, r * .17, r * .10, r * .15);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,.30)';
        ctx.lineWidth = 1;
        ctx.stroke();

        var bg = ctx.createLinearGradient(-r * .1, 0, r * .86, 0);
        bg.addColorStop(0, '#c9a75c');
        bg.addColorStop(.35, '#f2dea4');
        bg.addColorStop(.62, '#c69a45');
        bg.addColorStop(1, '#7e5c1d');
        ctx.fillStyle = bg;
        // 탄피 몸통
        roundRect(ctx, r * .40, -r * .135, r * .40, r * .27, r * .1);
        ctx.fill();
        // 탄두
        ctx.beginPath();
        ctx.moveTo(r * .80, -r * .12);
        ctx.quadraticCurveTo(r * 1.02, 0, r * .80, r * .12);
        ctx.closePath();
        ctx.fillStyle = '#e3c887';
        ctx.fill();
        ctx.strokeStyle = 'rgba(60,42,10,.55)';
        ctx.lineWidth = 1;
        ctx.stroke();
        // 홈
        ctx.strokeStyle = 'rgba(80,58,16,.45)';
        for (var g2 = 0; g2 < 3; g2++) {
          ctx.beginPath();
          ctx.moveTo(r * (.46 + g2 * .07), -r * .12);
          ctx.lineTo(r * (.46 + g2 * .07), r * .12);
          ctx.stroke();
        }
        // 하이라이트
        ctx.strokeStyle = 'rgba(255,255,255,.6)';
        ctx.lineWidth = r * .018;
        ctx.beginPath();
        ctx.moveTo(r * .44, -r * .085);
        ctx.lineTo(r * .78, -r * .085);
        ctx.stroke();
        ctx.restore();
      }

      // 중심 베어링
      ctx.fillStyle = 'rgba(20,26,34,.35)';
      ctx.beginPath();
      ctx.arc(0, 0, r * .34, 0, TAU());
      ctx.fill();
      var cg = ctx.createRadialGradient(-r * .05, -r * .06, 0, 0, 0, r * .30);
      cg.addColorStop(0, '#ffffff');
      cg.addColorStop(.35, '#d3dce8');
      cg.addColorStop(.7, '#7c8795');
      cg.addColorStop(1, '#333a44');
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.arc(0, 0, r * .30, 0, TAU());
      ctx.fill();
      for (var b = 0; b < 6; b++) {
        var ba = b / 6 * TAU() + SPN.rot;
        ctx.fillStyle = 'rgba(24,30,38,.55)';
        ctx.beginPath();
        ctx.arc(Math.cos(ba) * r * .21, Math.sin(ba) * r * .21, r * .022, 0, TAU());
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.55)';
        ctx.beginPath();
        ctx.arc(Math.cos(ba) * r * .21 - r * .008, Math.sin(ba) * r * .21 - r * .008, r * .009, 0, TAU());
        ctx.fill();
      }
      ctx.strokeStyle = 'rgba(255,255,255,.5)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(0, 0, r * .30, Math.PI * .9, Math.PI * 1.7);
      ctx.stroke();
      ctx.restore();

      // 회전 잔상 아크
      var sp = Math.min(1, Math.abs(SPN.vel) / 14);
      if (sp > .08) {
        ctx.save();
        ctx.globalAlpha = sp * .35;
        ctx.strokeStyle = 'rgba(240,248,255,.9)';
        ctx.lineWidth = R * .5;
        ctx.beginPath();
        ctx.arc(cx, cy, R * .62, SPN.rot, SPN.rot + Math.min(5, Math.abs(SPN.vel) * .18) * Math.sign(SPN.vel), SPN.vel < 0);
        ctx.stroke();
        ctx.restore();
      }
      if (SPN.glow > 0) {
        ctx.globalAlpha = SPN.glow * .5;
        ctx.strokeStyle = 'rgba(255,224,150,.8)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(cx, cy, R * 1.05, 0, TAU());
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
    }

    function draw() {
      if (picks.metal === 0) drawCylinder();
      else if (picks.metal === 1) drawSlider();
      else drawSpinner();
      // 안내 캡션
      ctx.save();
      ctx.globalAlpha = .55;
      ctx.fillStyle = '#eaf2ff';
      ctx.font = '600 11px Pretendard, sans-serif';
      ctx.textAlign = 'center';
      var hint = picks.metal === 0 ? '휙 돌려보고 · 세게 튕기면 뚜껑이 열려요'
        : picks.metal === 1 ? '노브를 밀면 착 — 자석에 붙어요'
          : '날개를 튕겨 회전 · 딸깍딸깍';
      ctx.fillText(hint, cx, Math.min(ch - 8, cy + R * 1.25));
      ctx.restore();
    }

    function down(px, py) {
      if (picks.metal === 0) {
        var a = Math.atan2(py - cy, px - cx);
        CYL.drag = true; CYL.lastA = a; CYL.lastT = performance.now();
      } else if (picks.metal === 1) {
        var w = Math.min(cw * .82, 380), h = Math.min(ch * .30, 150);
        var x = cx - w / 2;
        var kx = x + w * .10 + (w * .80) * SLD.pos;
        if (Math.abs(py - cy) < h * .6 && px > x - 10 && px < x + w + 10) {
          SLD.drag = true;
          SLD.vel = 0;
          moveSlider(px);
          play('metalSlide', .35, rnd(.95, 1.05));
        }
      } else {
        var sa = Math.atan2(py - cy, px - cx);
        SPN.drag = true; SPN.lastA = sa; SPN.lastT = performance.now();
      }
    }

    function moveSlider(px) {
      var w = Math.min(cw * .82, 380);
      var x = cx - w / 2;
      var p = clamp((px - (x + w * .10)) / (w * .80), 0, 1);
      SLD.pos = p;
    }

    function move(px, py) {
      if (picks.metal === 0 && CYL.drag) {
        var a = Math.atan2(py - cy, px - cx);
        var d = angDiff(a, CYL.lastA);
        CYL.rot += d;
        var now = performance.now();
        var dtt = Math.max(8, now - CYL.lastT);
        CYL.vel = CYL.vel * .6 + (d / (dtt / 1000)) * .4;
        CYL.lastA = a; CYL.lastT = now;
        tickCyl();
      } else if (picks.metal === 1 && SLD.drag) {
        var prev = SLD.pos;
        moveSlider(px);
        var dv = (SLD.pos - prev);
        SLD.vel = dv * 60;
      } else if (picks.metal === 2 && SPN.drag) {
        var sa = Math.atan2(py - cy, px - cx);
        var sd = angDiff(sa, SPN.lastA);
        SPN.rot += sd;
        var snd = performance.now();
        var sdt = Math.max(8, snd - SPN.lastT);
        SPN.vel = SPN.vel * .55 + (sd / (sdt / 1000)) * .45;
        SPN.lastA = sa; SPN.lastT = snd;
        tickSpn();
      }
    }

    function up() {
      if (picks.metal === 0) {
        if (CYL.drag) {
          CYL.drag = false;
          // 강하게 튕기면 뚜껑 열림
          if (Math.abs(CYL.vel) > 7) {
            CYL.openV = .9;
            play('metalRing', .5);
            haptic([10, 30, 16]);
            toast('드르륵! 실린더가 열린 채로 돌아가요 ⚙️', 1800);
          }
        }
      } else if (picks.metal === 1) {
        if (SLD.drag) {
          SLD.drag = false;
          var target = SLD.pos < .5 ? 0 : 1;
          if (Math.abs(SLD.vel) > .9) target = SLD.vel > 0 ? 1 : 0;
          SLD.target = target;
          SLD.snapPending = target;
        }
      } else if (picks.metal === 2) {
        SPN.drag = false;
        if (Math.abs(SPN.vel) > 8) {
          SPN.glow = 1;
          play('metalRing', .42);
        }
      }
    }

    function snapTo(end) {
      SLD.side = end;
      SLD.flash = 1;
      play('metalSnap', .6, rnd(.96, 1.04));
      haptic(12);
      toast(end ? '찰칵! 자석 끝에 붙었어 🧲' : '찰칵! 반대쪽 자석에 붙었어 🧲', 1500);
    }

    function tickCyl() {
      var step = TAU() / 6;
      var idx = Math.floor((CYL.rot + Math.PI * .3) / step);
      if (idx !== CYL.tickIdx) {
        CYL.tickIdx = idx;
        var sp = Math.min(1, Math.abs(CYL.vel) / 9);
        play('metalTick', .25 + sp * .35, rnd(.9, 1.15));
        if (sp > .35) haptic(4);
      }
    }

    function tickSpn() {
      var step = TAU() / 3;
      var idx = Math.floor((SPN.rot + Math.PI * .3) / step);
      if (idx !== SPN.tickIdx) {
        SPN.tickIdx = idx;
        play('metalTick', .3, rnd(.88, 1.18));
        if (Math.abs(SPN.vel) > 3) haptic(3);
      }
    }

    function update(dt) {
      // 실린더 관성
      if (!CYL.drag) {
        CYL.rot += CYL.vel * dt;
        CYL.vel *= Math.pow(.986, dt * 60);
        if (Math.abs(CYL.vel) > .25) tickCyl();
        else CYL.vel *= .9;
      }
      // 열림
      if (CYL.openV) {
        CYL.open = clamp(CYL.open + CYL.openV * dt, 0, 1);
        CYL.openV *= .97;
        if (CYL.open >= 1) CYL.openV = 0;
      } else if (CYL.open > 0 && Math.abs(CYL.vel) < .8) {
        CYL.open = Math.max(0, CYL.open - dt * .8);
      }

      // 슬라이더: 손을 떼면 자석 쪽으로 스르륵
      if (!SLD.drag) {
        var d = SLD.target - SLD.pos;
        if (Math.abs(d) > .0025) {
          SLD.pos += d * Math.min(1, dt * 12);
          if (performance.now() - lastSlide > 100) {
            lastSlide = performance.now();
            play('metalSlide2', .16, rnd(.9, 1.1));
          }
        } else {
          SLD.pos = SLD.target; SLD.vel = 0;
          if (SLD.snapPending != null) { snapTo(SLD.snapPending); SLD.snapPending = null; }
        }
      }
      SLD.flash = Math.max(0, SLD.flash - dt * 1.6);

      // 스피너 관성
      if (!SPN.drag) {
        SPN.rot += SPN.vel * dt;
        SPN.vel *= Math.pow(.992, dt * 60);
        if (Math.abs(SPN.vel) > .35) tickSpn();
        else SPN.vel = 0;
      }
      SPN.glow = Math.max(0, SPN.glow - dt * .5);
    }

    return {
      layout: layout, reset: reset, draw: draw, down: down, move: move, up: up, update: update,
      state: function () {
        return {
          item: picks.metal,
          cyl: { rot: +CYL.rot.toFixed(2), vel: +CYL.vel.toFixed(2), open: +CYL.open.toFixed(2) },
          slider: { pos: +SLD.pos.toFixed(2), target: SLD.target },
          spinner: { rot: +SPN.rot.toFixed(2), vel: +SPN.vel.toFixed(2) }
        };
      },
      openCyl: function () { CYL.openV = 1; }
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
    var h = '';
    if (mode === 'wax') {
      h = '<button type="button" class="abtn primary" id="asmrReset">🔄 새 왁뿌볼</button>' +
        '<button type="button" class="abtn" id="asmrSound">🔊 소리</button>' +
        '<button type="button" class="abtn" data-mix="1">🎚️ 믹서</button>';
    } else if (mode === 'slime') {
      h = '<button type="button" class="abtn primary" id="asmrReset">🔄 다듬기</button>' +
        '<button type="button" class="abtn" id="asmrNew">🫳 새 슬라임</button>' +
        '<button type="button" class="abtn" data-mix="1">🎚️ 믹서</button>';
    } else {
      h = '<button type="button" class="abtn primary" id="asmrReset">🔄 처음 상태</button>' +
        '<button type="button" class="abtn" id="asmrSound">🔊 소리</button>' +
        '<button type="button" class="abtn" data-mix="1">🎚️ 믹서</button>';
    }
    box.innerHTML = h;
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
      ? '톡톡 누르면 금이 가고, 꾹 누르면 콰삭! — 깨진 속을 만져봐'
      : mode === 'slime'
        ? '꾹 누른 자국이 남아요 · 드래그하면 쭉 늘어나요'
        : '돌리고, 밀고, 튕겨보세요 — 딸깍 차르륵';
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
        reset: function () { WAX.reset(); SLIME.reset(); METAL.reset(); },
        timerSet: REST.set
      };
    } catch (e) {}
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
