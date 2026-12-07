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

  var ctx = null, master = null;
  var buffers = {}, loading = {}, order = [], MAX_BUF = 72;
  var live = [];

  function ensure() {
    if (ctx) return ctx;
    try {
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 1;
      master.connect(ctx.destination);
    } catch (e) { ctx = null; }
    return ctx;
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
    if (src) load(src);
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
          if (v) load(v);
        }
      });
    }
  } catch (e) {}

  /* 첫 손가락이 닿는 순간 오디오를 깨운다 (click 대기 없음) */
  /* 이미 만들어진 <audio> 들도 미리 받아 디코딩 (본체 스크립트가 먼저 실행됨) */
  function primeExisting() {
    var urls = [];
    try {
      var list = document.getElementsByTagName('audio');
      for (var i = 0; i < list.length; i++) {
        var u = list[i].getAttribute('src') || list[i].src;
        if (u && urls.indexOf(u) < 0) urls.push(u);
      }
      var app = document.getElementById('app');
      var scene = app && app.getAttribute('data-scene');
      if (scene) urls.push('amb_' + scene + '.mp3');
    } catch (e) {}
    urls.forEach(function (u, i) {
      setTimeout(function () { load(u); }, 40 * i);
    });
  }
  primeExisting();

  function unlock() {
    var c = ensure();
    if (c && c.state !== 'running') { try { c.resume(); } catch (e) {} }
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
    preload: function (list) { (list || []).forEach(function (s) { load(s); }); },
    state: function () { return ctx ? ctx.state : 'none'; },
    decoded: function () { return Object.keys(buffers).length; },
    source: function () { return 'webaudio'; }
  };
})();
