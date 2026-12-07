/* ─────────────────────────────────────────────────────────────
   1분 휴식 · 1MIN — 미니멀 아코디언 UI
   · 상단: 구역(담배/ASMR) · 배경 ▾ · 종류 ▾  → 탭하면 촤르륵, 고르면 스르륵 접힘
   · 하단: 자세히 보기 📂 / 접어두기 🔼
   웹과 피클 미니앱(damta_sim) 공통. 서버·계정과 무관하게 DOM만 다룹니다.
   ───────────────────────────────────────────────────────────── */
(function () {
  'use strict';

  function $(id) { return document.getElementById(id); }
  var body = document.body;
  var sceneBlock = $('sceneBlock'), kindBlock = $('kindBlock'), extraBlock = $('extraBlock');
  var sceneBtn = $('sceneBtn'), kindBtn = $('kindBtn'), moreToggle = $('moreToggle');
  var sceneName = $('sceneName'), kindName = $('kindName');
  var moreIcon = $('moreIcon'), moreText = $('moreText');
  if (!sceneBlock || !kindBlock || !sceneBtn || !kindBtn) return;

  function isAsmr() { return body.getAttribute('data-room') === 'asmr'; }
  function isOpen(el) { return !!(el && el.classList.contains('open')); }

  function setBlock(el, open, btn) {
    if (!el) return;
    el.classList.toggle('open', !!open);
    el.setAttribute('aria-hidden', open ? 'false' : 'true');
    if (btn) {
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      btn.classList.toggle('on', !!open);
    }
  }

  function syncMore() {
    var any = isOpen(sceneBlock) || isOpen(kindBlock) || (isOpen(extraBlock) && !isAsmr());
    if (moreToggle) {
      moreToggle.setAttribute('aria-expanded', any ? 'true' : 'false');
      moreToggle.classList.toggle('on', any);
    }
    if (moreIcon) moreIcon.textContent = any ? '🔼' : '📂';
    if (moreText) moreText.textContent = any ? '접어두기' : '자세히';
  }

  function apply(o) {
    o = o || {};
    setBlock(sceneBlock, o.scene, sceneBtn);
    setBlock(kindBlock, o.kind, kindBtn);
    setBlock(extraBlock, o.extra && !isAsmr(), null);
    syncMore();
  }

  function closeAll() { apply({}); }

  /* ── 라벨 (지금 배경 · 지금 종류) ── */
  function txt(el) { return el ? String(el.textContent || '').replace(/\s+/g, ' ').trim() : ''; }
  function bare(s) {
    // 앞쪽 이모지·기호만 떼고 이름만 남긴다 ("❄️ 눈 오는 날" → "눈 오는 날")
    return s.replace(/^[^0-9A-Za-z가-힣]+/, '').trim() || s;
  }

  function syncLabels() {
    var sc = document.querySelector('#scenes .chip.on');
    if (sc && sceneName) sceneName.textContent = bare(txt(sc)) || '배경';

    var fl = document.querySelector('#flavors .flv.on');
    var md = document.querySelector('#modes button.on');
    var ai = document.querySelector('#asmrItems .aitem.on');
    var am = document.querySelector('#asmrModes button.on');
    var label = isAsmr()
      ? (ai ? bare(txt(ai)) : (am ? bare(txt(am)) : ''))
      : (fl ? bare(txt(fl)) : (md ? bare(txt(md)) : ''));
    if (label && kindName) kindName.textContent = label;
  }

  /* ── 구역 세그먼트 ── */
  var seg = $('roomSeg');
  function syncSeg() {
    if (!seg) return;
    var room = isAsmr() ? 'asmr' : 'smoke';
    Array.prototype.forEach.call(seg.querySelectorAll('button'), function (b) {
      var on = b.getAttribute('data-go') === room;
      b.classList.toggle('on', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
  }

  if (seg) {
    seg.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('button') : null;
      if (!b) return;
      var want = b.getAttribute('data-go');
      var tab = document.querySelector('#roomTabs button[data-room="' + want + '"]');
      apply({});
      if (tab) tab.click();
      syncSeg();
      syncLabels();
    });
  }

  /* ── 열고 닫기 ── */
  if (sceneBtn) sceneBtn.addEventListener('click', function () { apply({ scene: !isOpen(sceneBlock) }); });
  if (kindBtn) kindBtn.addEventListener('click', function () { apply({ kind: !isOpen(kindBlock) }); });
  if (moreToggle) {
    moreToggle.addEventListener('click', function () {
      var any = isOpen(sceneBlock) || isOpen(kindBlock) || isOpen(extraBlock);
      apply(any ? {} : { scene: true, kind: true, extra: true });
    });
  }

  /* 하나 고르면 스르륵 접힘 */
  function pick(e) {
    var t = e.target.closest ? e.target.closest('button') : null;
    if (!t) return;
    setTimeout(function () { if (isOpen(sceneBlock) || isOpen(kindBlock) || isOpen(extraBlock)) closeAll(); }, 160);
  }
  ['scenes', 'modes', 'flavors', 'asmrModes', 'asmrItems'].forEach(function (id) {
    var el = $(id);
    if (el) el.addEventListener('click', pick);
  });

  document.addEventListener('keydown', function (e) {
    if ((e.key === 'Escape' || e.key === 'Esc') &&
        (isOpen(sceneBlock) || isOpen(kindBlock) || isOpen(extraBlock))) closeAll();
  });

  /* ── 상태 변화 감시 (배경·종류·구역이 바뀌면 라벨/세그먼트 갱신) ── */
  var labelTimer = 0;
  function schedule() {
    clearTimeout(labelTimer);
    labelTimer = setTimeout(function () { syncSeg(); syncLabels(); }, 40);
  }
  ['scenes', 'modes', 'flavors', 'asmrModes', 'asmrItems', 'roomTabs'].forEach(function (id) {
    var el = $(id);
    if (!el || !window.MutationObserver) return;
    new MutationObserver(schedule).observe(el, {
      subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'aria-selected', 'aria-pressed']
    });
  });
  if (window.MutationObserver) {
    new MutationObserver(schedule).observe(body, { attributes: true, attributeFilter: ['data-room'] });
  }

  /* 시작은 항상 접힌 상태 */
  apply({});
  syncSeg();
  syncLabels();
  setTimeout(function () { syncSeg(); syncLabels(); }, 400);
  setTimeout(function () { syncSeg(); syncLabels(); }, 1400);

  window.__pauseUI = {
    openScene: function (v) { apply({ scene: v !== false }); },
    openKind: function (v) { apply({ kind: v !== false }); },
    openAll: function (v) { apply(v === false ? {} : { scene: true, kind: true, extra: true }); },
    closeAll: closeAll,
    state: function () {
      return { scene: isOpen(sceneBlock), kind: isOpen(kindBlock), extra: isOpen(extraBlock), room: body.getAttribute('data-room') };
    },
    labels: function () {
      return { scene: sceneName ? sceneName.textContent : '', kind: kindName ? kindName.textContent : '' };
    }
  };
})();
