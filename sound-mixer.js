/* ─────────────────────────────────────────────────────────────
   1분 휴식 · 1MIN — 🎚️ 사운드 믹서
   배경 ASMR / 효과음(담배·왁뿌볼·슬라임·메탈) 볼륨을 따로 조절한다.
   이 파일은 본체 스크립트보다 먼저 로드되어 window.__1MIN_V 를 만든다.
   ───────────────────────────────────────────────────────────── */
(function () {
  'use strict';

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function ls(k, d) { try { var v = localStorage.getItem('1min.' + k); return v == null ? d : v; } catch (e) { return d; } }
  function ss(k, v) { try { localStorage.setItem('1min.' + k, String(v)); } catch (e) {} }
  function $(id) { return document.getElementById(id); }

  var bgPct = clamp(parseInt(ls('vol.bg', '23'), 10) || 0, 0, 100);   // 첫 방문 기본 배경음 23% (이어폰으로 들어와도 놀라지 않게)
  var sfxPct = clamp(parseInt(ls('vol.sfx', '85'), 10) || 0, 0, 100);
  var bgMute = ls('vol.bgm', '0') === '1';
  var sfxMute = ls('vol.sfxm', '0') === '1';

  // 본체 스크립트가 오디오를 만들 때 참조하는 전역 배율
  var V = window.__1MIN_V = window.__1MIN_V || { bg: 0, sfx: 0 };
  function sync() {
    V.bg = bgMute ? 0 : bgPct / 100;
    V.sfx = sfxMute ? 0 : sfxPct / 100;
  }
  sync();

  function ambientEls() {
    var out = [];
    try {
      var list = document.querySelectorAll('audio[data-src]');
      for (var i = 0; i < list.length; i++) {
        if (/^amb_/.test(list[i].getAttribute('data-src') || '')) out.push(list[i]);
      }
    } catch (e) {}
    return out;
  }

  function isAmb(a) { return /^amb_/.test(a.getAttribute('data-src') || ''); }

  /* 배경음 실제 음소거 — iOS 는 audio.volume 을 무시하므로 muted+pause 로 끊는다 */
  function bgOn() { return V.bg > 0.001; }

  function apply() {
    sync();
    var ambHook = window.__1MIN_AMB, reapply = window.__1MIN_REAPPLY;
    ambientEls().forEach(function (a) {
      try {
        if (!bgOn()) {
          if (!a.muted) a.muted = true;
          if (!a.paused) a.pause();
        } else {
          try { a.volume = V.bg; } catch (e) {}
          if (typeof ambHook !== 'function') {
            if (a.muted) a.muted = false;
            if (a.paused) { var p = a.play(); if (p && p.catch) p.catch(function () {}); }
          }
        }
      } catch (e) {}
    });
    // 본체의 반복 재생(담배 연기·전자담배·비타민)은 base 에 배율을 곱해 다시 맞춘다
    try {
      var all = document.querySelectorAll('audio');
      for (var i = 0; i < all.length; i++) {
        var a = all[i];
        if (a.__base != null && a.loop && !isAmb(a)) {
          try { a.volume = a.__base * V.sfx; } catch (e) {}
          if (!(V.sfx > 0.001)) { try { a.muted = true; } catch (e) {} }
        }
      }
    } catch (e) {}
    // 본체 번들(소리 토글·배경 재생)에도 같은 상태를 반영
    if (typeof reapply === 'function') { try { reapply(); } catch (e) {} }
    else if (typeof ambHook === 'function') { try { ambHook(); } catch (e) {} }
    try { document.dispatchEvent(new CustomEvent('1min:vol')); } catch (e) {}
    render();
  }

  /* ── 믹서 시트 ── */
  var sheet = null, bgInput = null, sfxInput = null, bgVal = null, sfxVal = null, bgBtn = null, sfxBtn = null, allBtn = null;

  function build() {
    if (sheet) return;
    sheet = document.createElement('div');
    sheet.className = 'mix-sheet';
    sheet.id = 'mixSheet';
    sheet.setAttribute('aria-hidden', 'true');
    sheet.innerHTML =
      '<div class="mix-card" role="dialog" aria-modal="false" aria-label="사운드 믹서">' +
      '<div class="mix-head"><b>🎚️ 사운드 믹서</b><button type="button" class="mix-x" id="mixX" aria-label="닫기">✕</button></div>' +
      '<div class="mix-row">' +
      '<div class="mix-lbl"><span>🌊 배경 ASMR</span><em id="mixBgVal">23%</em></div>' +
      '<div class="mix-ctrl"><button type="button" class="mix-mute" id="mixBgMute" aria-label="배경음 음소거">🔊</button>' +
      '<input type="range" id="mixBg" min="0" max="100" step="1" value="23" aria-label="배경 ASMR 볼륨"></div>' +
      '</div>' +
      '<div class="mix-row">' +
      '<div class="mix-lbl"><span>✨ 효과음</span><em id="mixSfxVal">85%</em></div>' +
      '<div class="mix-ctrl"><button type="button" class="mix-mute" id="mixSfxMute" aria-label="효과음 음소거">🔊</button>' +
      '<input type="range" id="mixSfx" min="0" max="100" step="1" value="85" aria-label="효과음 볼륨"></div>' +
      '</div>' +
      '<div class="mix-foot"><button type="button" id="mixAllMute">🔇 전체 음소거</button>' +
      '<span>담배방 · ASMR방 모두 적용<br>이 브라우저에 자동 저장</span></div>' +
      '</div>';
    document.body.appendChild(sheet);

    bgInput = $('mixBg'); sfxInput = $('mixSfx');
    bgVal = $('mixBgVal'); sfxVal = $('mixSfxVal');
    bgBtn = $('mixBgMute'); sfxBtn = $('mixSfxMute'); allBtn = $('mixAllMute');

    bgInput.addEventListener('input', function () {
      bgPct = clamp(Number(bgInput.value) || 0, 0, 100);
      if (bgPct > 0 && bgMute) { bgMute = false; ss('vol.bgm', 0); }
      ss('vol.bg', bgPct); apply();
    });
    sfxInput.addEventListener('input', function () {
      sfxPct = clamp(Number(sfxInput.value) || 0, 0, 100);
      if (sfxPct > 0 && sfxMute) { sfxMute = false; ss('vol.sfxm', 0); }
      ss('vol.sfx', sfxPct); apply();
    });
    if (bgBtn) bgBtn.addEventListener('click', function () {
      bgMute = !bgMute; ss('vol.bgm', bgMute ? 1 : 0); apply();
    });
    if (sfxBtn) sfxBtn.addEventListener('click', function () {
      sfxMute = !sfxMute; ss('vol.sfxm', sfxMute ? 1 : 0); apply();
    });
    if (allBtn) allBtn.addEventListener('click', function () {
      var on = !(bgMute && sfxMute);
      bgMute = on; sfxMute = on;
      ss('vol.bgm', on ? 1 : 0); ss('vol.sfxm', on ? 1 : 0);
      apply();
    });
    $('mixX').addEventListener('click', close);
    sheet.addEventListener('click', function (e) { if (e.target === sheet) close(); });
    apply();
  }

  function render() {
    if (!sheet) return;
    if (bgInput) { bgInput.value = bgPct; bgInput.style.setProperty('--p', bgPct + '%'); }
    if (sfxInput) { sfxInput.value = sfxPct; sfxInput.style.setProperty('--p', sfxPct + '%'); }
    if (bgVal) bgVal.textContent = bgMute ? '음소거' : bgPct + '%';
    if (sfxVal) sfxVal.textContent = sfxMute ? '음소거' : sfxPct + '%';
    if (bgBtn) { bgBtn.textContent = bgMute ? '🔇' : '🔊'; bgBtn.classList.toggle('off', bgMute); }
    if (sfxBtn) { sfxBtn.textContent = sfxMute ? '🔇' : '🔊'; sfxBtn.classList.toggle('off', sfxMute); }
    if (allBtn) {
      var allOff = bgMute && sfxMute;
      allBtn.textContent = allOff ? '🔊 전체 켜기' : '🔇 전체 음소거';
      allBtn.classList.toggle('off', allOff);
    }
  }

  var open = false;
  function openSheet() {
    build();
    open = true;
    sheet.classList.add('open');
    sheet.setAttribute('aria-hidden', 'false');
    render();
    apply();
  }
  function close() {
    if (!sheet) return;
    open = false;
    sheet.classList.remove('open');
    sheet.setAttribute('aria-hidden', 'true');
  }

  function boot() {
    build();
    // 씬이 바뀌며 배경음이 다시 시작되면 볼륨을 다시 맞춘다
    try {
      var app = document.getElementById('app');
      if (app && window.MutationObserver) {
        new MutationObserver(function () { apply(); }).observe(app, { attributes: true, attributeFilter: ['data-scene'] });
      }
    } catch (e) {}
    document.addEventListener('click', function (e) {
      var t = e.target;
      if (t && t.closest && t.closest('#mixBtn,[data-mix]')) { openSheet(); }
    }, true);
    // 안전망: 씬 전환·외부 코드가 배경음을 되살려도 0% 상태를 계속 지킨다
    setInterval(function () {
      ambientEls().forEach(function (a) {
        try {
          if (!bgOn()) {
            if (!a.muted) a.muted = true;
            if (!a.paused) a.pause();
          } else if (Math.abs((a.volume || 0) - V.bg) > 0.02) {
            a.volume = V.bg;
          }
        } catch (e) {}
      });
    }, 600);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  window.__1MIN_SOUND = {
    bg: function () { return V.bg; },
    sfx: function () { return V.sfx; },
    pct: function () { return { bg: bgPct, sfx: sfxPct, bgMute: bgMute, sfxMute: sfxMute }; },
    setBg: function (p) { bgPct = clamp(Math.round(p), 0, 100); ss('vol.bg', bgPct); apply(); },
    setSfx: function (p) { sfxPct = clamp(Math.round(p), 0, 100); ss('vol.sfx', sfxPct); apply(); },
    open: openSheet, close: close,
    isOpen: function () { return open; }
  };
})();
