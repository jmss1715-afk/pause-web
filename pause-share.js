/* ─────────────────────────────────────────────────────────────
   1분 휴식 · 1MIN — 🌿 1분 달성 공유 카드
   · 머문 시간이 1분(60초)에 닿으면 조용히 카드가 떠오른다(하루 한 번)
   · ⏱️ 상단 타이머(✨ 1분 휴식 중)를 누르면 언제든 다시 열린다
   · 📋 문구 원클릭 복사(navigator.clipboard) + 📤 Web Share API
   ───────────────────────────────────────────────────────────── */
(function () {
  'use strict';
  function $(id) { return document.getElementById(id); }
  function toast(msg, ms) {
    var t = $('toast');
    if (!t) return;
    t.textContent = msg;
    t.className = 'toast show';
    clearTimeout(window.__shToastT);
    window.__shToastT = setTimeout(function () { t.className = 'toast'; }, ms || 2200);
  }
  function todayKey() {
    var d = new Date();
    return 'pause.share.' + d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
  }
  function get(k, d) { try { var v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } }
  function set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }

  var SITE = 'https://1min-rest.pages.dev/';
  var TEXT = {
    done: '🌿 1분 휴식 완료! 오늘의 쉼표 챙겼어요 👉 ' + SITE,
    guest: '🌿 무료 ASMR 쉼터 「1분 휴식」 — 웹 왁뿌볼·뽁뽁이 터뜨리기·기계식 키보드 타건·불멍 👉 ' + SITE
  };

  var modal = $('shareModal'), preview = $('sharePreview'), copyBtn = $('shareCopy'),
      nativeBtn = $('shareNative'), closeBtn = $('shareClose'), sub = $('shareSub');
  var curKind = 'done';

  function text() { return TEXT[curKind] || TEXT.done; }

  function open(kind) {
    if (!modal) return;
    curKind = kind || 'done';
    if (preview) preview.textContent = text();
    if (nativeBtn) nativeBtn.hidden = !(navigator.share && navigator.canShare ? true : !!navigator.share);
    var gb = $('gbSheet');
    if (gb) gb.classList.remove('open');
    modal.hidden = false;
    requestAnimationFrame(function () { modal.classList.add('on'); });
    statsLine();
  }
  function close() {
    if (!modal) return;
    modal.classList.remove('on');
    setTimeout(function () { if (!modal.classList.contains('on')) modal.hidden = true; }, 220);
  }

  /* 살아있는 숫자 한 줄 — 서버가 없으면 조용히 생략 */
  var statsOnce = 0;
  function statsLine() {
    if (!sub || statsOnce && Date.now() - statsOnce < 60000) return;
    fetch('/api/gb?n=1').then(function (r) { return r.json(); }).then(function (j) {
      statsOnce = Date.now();
      var st = j && j.stats;
      if (!st) return;
      var base = curKind === 'guest' ? '지금까지 ' : '1분 동안 잘 쉬었어요 · 지금까지 ';
      sub.textContent = base + (st.total || 0) + '번, 오늘 ' + (st.today || 0) + '명이 이 쉼터에서 숨을 골랐어요';
    }).catch(function () {});
  }

  function fallbackCopy(t) {
    try {
      var ta = document.createElement('textarea');
      ta.value = t;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.left = '-9999px';
      document.body.appendChild(ta);
      ta.select();
      ta.setSelectionRange(0, t.length);
      var ok = document.execCommand && document.execCommand('copy');
      document.body.removeChild(ta);
      return !!ok;
    } catch (e) { return false; }
  }

  function copy() {
    var t = text();
    var done = function (ok) {
      if (ok) { toast('📋 공유 문구를 복사했어요 · 붙여넣기만 하면 돼요'); if (copyBtn) copyBtn.textContent = '✅ 복사됨'; }
      else toast('복사가 막혔어요 · 아래 문구를 길게 눌러 복사해 주세요');
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(t).then(function () { done(true); }, function () { done(fallbackCopy(t)); });
    } else done(fallbackCopy(t));
    setTimeout(function () { if (copyBtn) copyBtn.textContent = '📋 문구 복사'; }, 2200);
  }

  if (copyBtn) copyBtn.addEventListener('click', copy);
  if (nativeBtn) nativeBtn.addEventListener('click', function () {
    var t = text();
    try {
      navigator.share({ title: '1분 휴식 · 1MIN', text: t, url: SITE });
    } catch (e) {
      fallbackCopy(t);
      toast('공유 창을 열 수 없어 문구를 복사했어요');
    }
  });
  if (closeBtn) closeBtn.addEventListener('click', close);
  if (modal) modal.addEventListener('click', function (e) { if (e.target === modal) close(); });
  document.addEventListener('keydown', function (e) {
    if ((e.key === 'Escape' || e.key === 'Esc') && modal && !modal.hidden) close();
  });

  /* ── 60초 도달 감지 ── */
  var shown = false;
  function onDone() {
    if (shown) return;
    shown = true;
    if (get(todayKey(), '') === '1') return;      // 하루 한 번만 자동으로
    set(todayKey(), '1');
    setTimeout(function () { open('done'); }, 900);
  }

  function watchTimer() {
    var el = $('restTimer');
    if (!el) return;
    if (el.classList.contains('done')) { onDone(); return; }
    if (window.MutationObserver) {
      new MutationObserver(function () {
        if (el.classList.contains('done')) onDone();
      }).observe(el, { attributes: true, attributeFilter: ['class'] });
    }
    // 타이머를 누르면 언제든 공유 카드
    el.style.cursor = 'pointer';
    el.addEventListener('click', function () {
      open(el.classList.contains('done') ? 'done' : 'guest');
    });
  }

  window.__1MIN_SHARE = { open: open, close: close, text: text };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', watchTimer);
  else watchTimer();
})();
