/* ─────────────────────────────────────────────────────────────
   1분 휴식 · 1MIN — 초저지연 오디오 엔진 (0ms 싱크)
   · AudioContext + decodeAudioData 로 효과음을 미리 디코딩해 두고
   · 재생 순간 createBufferSource().start(0) → 디코딩/버퍼링 지연 없음
   · 기존 <audio> 코드는 그대로 두고 HTMLMediaElement.play/pause 를 갈아끼워
     페이지 전체(담배방·ASMR방·배경음·믹서)가 자동으로 이 엔진을 씁니다.
   · AudioContext 가 없는 환경(일부 앱 웹뷰)에서는 원래 <audio> 재생으로 폴백.
   ───────────────────────────────────────────────────────────── */
(function () {
  'use strict';

  var AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;                       // 폴백: 기존 <audio> 그대로 사용
  var proto = window.HTMLMediaElement && window.HTMLMediaElement.prototype;
  if (!proto || !proto.play) return;

  var ctx = null, master = null, limiter = null;
  var buffers = {}, loading = {}, order = [], MAX_BUF = 72;
  var live = [];

  /* 디코딩 대기열 — 진입 순간에 100개를 한꺼번에 디코딩하지 않는다.
     한 번에 2개까지만, 유휴 시간(requestIdleCallback)에 나눠서 처리. */
  var dq = [], dqSeen = {}, decoding = 0, MAX_CONC = 2;
  var idle = (window.requestIdleCallback || function (f) { return setTimeout(f, 16); });

  function ensure() {
    if (ctx) return ctx;
    try {
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.92;
      /* 겹쳐 재생될 때 찢어지지 않게 소프트 리미터를 둔다 */
      try {
        limiter = ctx.createDynamicsCompressor();
        limiter.threshold.value = -6;
        limiter.knee.value = 8;
        limiter.ratio.value = 12;
        limiter.attack.value = 0.003;
        limiter.release.value = 0.22;
        master.connect(limiter);
        limiter.connect(ctx.destination);
      } catch (e) {
        master.connect(ctx.destination);
      }
    } catch (e) { ctx = null; }
    return ctx;
  }

  function enqueue(src, prio) {
    if (!src) return;
    var url = abs(src);
    if (!url || buffers[url] || loading[url] || dqSeen[url]) return;
    dqSeen[url] = 1;
    if (prio) dq.unshift(url); else dq.push(url);
    pump();
  }

  function pump() {
    if (decoding >= MAX_CONC || !dq.length) return;
    var url = dq.shift();
    decoding++;
    load(url).then(function () {
      decoding--;
      if (dq.length) idle(pump, { timeout: 900 });
    }, function () { decoding--; });
  }

  function abs(u) {
    try { return new URL(u, location.href).href; } catch (e) { return u; }
  }

  function load(src) {
    if (!src) return null;
    var url = abs(src);
    if (buffers[url]) return Promise.resolve(buffers[url]);
    if (loading[url]) return loading[url];
    loading[url] = fetch(url, { cache: 'force-cache' })
      .then(function (r) {
        if (!r.ok) throw new Error('http ' + r.status);
        return r.arrayBuffer();
      })
      .then(function (ab) {
        var c = ensure();
        if (!c) throw new Error('no ctx');
        return new Promise(function (res, rej) {
          try { c.decodeAudioData(ab, res, rej); } catch (e) { rej(e); }
        });
      })
      .then(function (buf) {
        loading[url] = null;
        dqSeen[url] = 1;
        buffers[url] = buf;
        order.push(url);
        while (order.length > MAX_BUF) {
          var old = order.shift();
          if (old !== url) delete buffers[old];
        }
        return buf;
      })
      .catch(function () { loading[url] = null; return null; });
    return loading[url];
  }

  function gainOf(el) {
    if (el && el.muted) return 0;
    var v = el && typeof el.volume === 'number' ? el.volume : 1;
    return Math.max(0, Math.min(1, v));
  }

  /* iOS 는 audio.volume 대입을 무시해 읽으면 늘 1 이 된다.
     대입값을 따로 기억해 GainNode 게인과 믹서가 그 값을 쓰게 한다. */
  try {
    var vd = Object.getOwnPropertyDescriptor(proto, 'volume');
    if (vd && vd.set && vd.get && vd.configurable) {
      Object.defineProperty(proto, 'volume', {
        configurable: true,
        enumerable: vd.enumerable,
        get: function () { return this.__vol != null ? this.__vol : vd.get.call(this); },
        set: function (v) {
          this.__vol = v;
          try { vd.set.call(this, v); } catch (e) {}
        }
      });
    }
  } catch (e) {}

  function playUrl(src, el) {
    var url = abs(src);
    var buf = buffers[url];
    if (!buf) { load(url); return false; }
    var c = ensure();
    if (!c) return false;
    if (c.state === 'suspended') { try { c.resume(); } catch (e) {} }

    var node, gain;
    try {
      node = c.createBufferSource();
      node.buffer = buf;
      if (el && el.loop) node.loop = true;
      if (el) {
        var rate = el.playbackRate;
        if (rate && rate !== 1) { try { node.playbackRate.value = rate; } catch (e) {} }
      }
      gain = c.createGain();
      gain.gain.value = gainOf(el);
      node.connect(gain);
      gain.connect(master);
    } catch (e) { return false; }

    var rec = { node: node, gain: gain, el: el };
    node.onended = function () {
      var i = live.indexOf(rec);
      if (i >= 0) live.splice(i, 1);
      try { node.disconnect(); gain.disconnect(); } catch (e) {}
    };
    live.push(rec);
    try { node.start(0); } catch (e) {
      var j = live.indexOf(rec);
      if (j >= 0) live.splice(j, 1);
      return false;
    }
    return true;
  }

  function stopEl(el) {
    for (var i = live.length - 1; i >= 0; i--) {
      if (live[i].el === el) { try { live[i].node.stop(0); } catch (e) {} }
    }
  }

  /* 재생 중에도 볼륨/음소거를 따라간다 (페이드·믹서 슬라이더 반영) */
  setInterval(function () {
    for (var i = 0; i < live.length; i++) {
      var r = live[i];
      if (!r.el) continue;
      var v = gainOf(r.el);
      if (Math.abs(r.gain.gain.value - v) > 0.001) {
        try { r.gain.gain.value = v; } catch (e) {}
      }
    }
  }, 90);

  /* ── 기존 <audio> 코드를 이 엔진으로 갈아끼우기 ── */
  var nativePlay = proto.play;
  var nativePause = proto.pause;

  proto.play = function () {
    try {
      var el = this;
      var url = el.currentSrc || el.src || '';
      // 배경음(loop)은 끊김 없는 네이티브 재생을 그대로 둔다
      if (!el.loop && url) {
        if (playUrl(url, el)) return Promise.resolve();
      }
    } catch (e) {}
    return nativePlay.apply(this, arguments);
  };

  proto.pause = function () {
    try { stopEl(this); } catch (e) {}
    return nativePause.apply(this, arguments);
  };

  /* 새 <audio> 가 만들어질 때 · src 가 바뀔 때 미리 받아 디코딩 */
  var NativeAudio = window.Audio;
  function HookedAudio(src) {
    var el = new NativeAudio(src);
    if (src) enqueue(src);          // 만들자마자 디코딩하지 않고 대기열에
    return el;
  }
  HookedAudio.prototype = NativeAudio.prototype;
  try { window.Audio = HookedAudio; } catch (e) {}

  try {
    var desc = Object.getOwnPropertyDescriptor(proto, 'src');
    if (desc && desc.set) {
      Object.defineProperty(proto, 'src', {
        configurable: true,
        enumerable: desc.enumerable,
        get: desc.get,
        set: function (v) {
          desc.set.call(this, v);
          if (v) enqueue(v);
        }
      });
    }
  } catch (e) {}

  /* 첫 손가락이 닿는 순간 오디오를 깨운다 (click 대기 없음) */
  /* 이미 만들어진 <audio> 들도 미리 받아 디코딩 (본체 스크립트가 먼저 실행됨) */
  function primeExisting() {
    /* 첫 화면에 꼭 필요한 한 곡(배경음)만 미리 받는다.
       나머지 100여 개 효과음은 쓰는 방이 열릴 때/처음 손이 닿을 때 대기열로. */
    try {
      var app = document.getElementById('app');
      var scene = app && app.getAttribute('data-scene');
      if (scene) enqueue('amb_' + scene + '.mp3', true);
    } catch (e) {}
  }
  primeExisting();

  var primed = false;
  function unlock() {
    var c = ensure();
    if (!c) return;
    if (c.state !== 'running') { try { c.resume(); } catch (e) {} }
    /* iOS Safari 첫 탭 해금 — 무음 1샘플 버퍼를 한 번 재생해 두면
       이후 터치부터 효과음이 지연·차단 없이 바로 난다. */
    if (!primed) {
      primed = true;
      try {
        var b = c.createBuffer(1, 1, 22050);
        var s = c.createBufferSource();
        var g = c.createGain();
        g.gain.value = 0;
        s.buffer = b;
        s.connect(g);
        g.connect(c.destination);
        s.start(0);
      } catch (e) {}
    }
  }
  ['pointerdown', 'touchstart', 'mousedown', 'keydown', 'click'].forEach(function (t) {
    try { document.addEventListener(t, unlock, { capture: true, passive: true }); }
    catch (e) { document.addEventListener(t, unlock, true); }
  });

  window.PauseAudio = {
    /* 새 코드용 즉시 재생 (지연 0ms) — rate 로 재생 속도/음높이 조절 */
    play: function (src, vol, rate) {
      return playUrl(src, { volume: typeof vol === 'number' ? vol : 1, muted: false, loop: false,
                            playbackRate: typeof rate === 'number' ? rate : 1 });
    },
    /* 지금 방에 필요한 소리만 우선순위로 미리 디코딩 */
    preload: function (list) { (list || []).forEach(function (s) { enqueue(s, true); }); },
    ready: function (src) { return !!buffers[abs(src)]; },
    pending: function () { return dq.length + decoding; },
    stopAll: function () {
      for (var i = live.length - 1; i >= 0; i--) {
        try { live[i].node.stop(0); } catch (e) {}
      }
      live.length = 0;
    },
    state: function () { return ctx ? ctx.state : 'none'; },
    decoded: function () { return Object.keys(buffers).length; },
    source: function () { return 'webaudio'; }
  };
})();
