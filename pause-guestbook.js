/* ─────────────────────────────────────────────────────────────
   1분 휴식 · 1MIN — 📝 익명 한 줄 방명록 + 살아있는 방문 표시
   · 서버: /api/gb (Cloudflare Pages Function → Supabase service_role)
     - GET  /api/gb  → 최근 방명록 + 누적/오늘 방문 수 (봇·운영자 제외)
     - POST /api/gb  → 한 줄 남기기 (서버에서 길이·금칙어·링크 검사)
   · 브라우저에는 공개 키만 있고, service_role 키는 서버에만 있습니다.
   ───────────────────────────────────────────────────────────── */
(function () {
  'use strict';
  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }
  function read(k, d) { try { var v = localStorage.getItem('pause.' + k); return v == null ? d : v; } catch (e) { return d; } }
  function save(k, v) { try { localStorage.setItem('pause.' + k, v); } catch (e) {} }
  function toast(msg, ms) {
    var t = $('toast');
    if (!t) return;
    t.textContent = msg;
    t.className = 'toast show';
    clearTimeout(window.__gbToastT);
    window.__gbToastT = setTimeout(function () { t.className = 'toast'; }, ms || 2200);
  }
  function ago(iso) {
    var d = new Date(iso);
    if (!d.getTime()) return '';
    var s = Math.max(0, (Date.now() - d.getTime()) / 1000);
    if (s < 60) return '방금';
    if (s < 3600) return Math.floor(s / 60) + '분 전';
    if (s < 86400) return Math.floor(s / 3600) + '시간 전';
    if (s < 86400 * 7) return Math.floor(s / 86400) + '일 전';
    return (d.getMonth() + 1) + '/' + d.getDate();
  }
  function num(n) {
    n = Number(n) || 0;
    return n >= 10000 ? (n / 10000).toFixed(1).replace(/\.0$/, '') + '만' : String(n);
  }

  var gbSheet = $('gbSheet');
  var notes = $('gbNotes'), statsEl = $('gbStats');
  var form = $('gbForm'), nickIn = $('gbNick'), textIn = $('gbText'), sendBtn = $('gbSend');
  var openBtn = $('gbOpen'), closeBtn = $('gbClose');
  var lastStats = null, busy = false, loadedAt = 0;

  /* ── 닉네임: 채팅 닉네임과 같은 값을 재사용 ── */
  function nick() {
    var v = '';
    try {
      v = localStorage.getItem('pause.nick') || '';
      if (!v) {
        var ck = document.cookie.match(/(?:^|;\s*)pause_nick=([^;]+)/);
        if (ck) v = decodeURIComponent(ck[1]);
      }
    } catch (e) {}
    return String(v || '').slice(0, 12);
  }
  if (nickIn) {
    var nv = nick();
    if (nv) nickIn.value = nv;
  }

  /* ── 서버 연결 ── */
  function api(path, opts) {
    return fetch(path, opts).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (!r.ok) throw new Error((j && j.error) || ('http ' + r.status));
        return j;
      });
    });
  }

  function renderStats(st) {
    if (!statsEl || !st) return;
    lastStats = st;
    statsEl.innerHTML = '🌿 누적 <b>' + num(st.total) + '</b>번 · 오늘 <b>' + num(st.today) + '</b>명';
    var live = $('sbLive');
    if (live) live.title = '지금 함께 보는 사람 · 지금까지 ' + num(st.total) + '번, 오늘 ' + num(st.today) + '명 방문';
  }

  function renderNotes(list) {
    if (!notes) return;
    if (!list || !list.length) {
      notes.innerHTML = '<div class="gb-empty">아직 첫 글이 없어요 · 오늘의 한 줄을 남겨 주세요 🌿</div>';
      return;
    }
    var h = '';
    var tints = ['a', 'b', 'c', 'd'];
    for (var i = 0; i < list.length; i++) {
      var n = list[i];
      h += '<article class="gb-note ' + tints[i % tints.length] + '">' +
        '<b class="gb-nick">' + esc(n.n || '익명') + '</b>' +
        '<p class="gb-text">' + esc(n.t) + '</p>' +
        '<time class="gb-when">' + esc(ago(n.at)) + '</time>' +
        '</article>';
    }
    notes.innerHTML = h;
  }

  function load(force) {
    if (!gbSheet) return;
    if (!force && Date.now() - loadedAt < 20000) return;
    loadedAt = Date.now();
    // 새 글을 남긴 직후에는 브라우저 캐시(20초)를 건너뛴다
    api('/api/gb?n=18' + (force ? '&_=' + Date.now() : '')).then(function (j) {
      renderNotes((j && j.notes) || []);
      renderStats(j && j.stats);
      var empty = notes && notes.querySelector('.gb-empty');
      if (empty && j && j.notes && j.notes.length) renderNotes(j.notes);
    }).catch(function () {
      if (notes) notes.innerHTML = '<div class="gb-empty">방명록을 불러오지 못했어요 · 잠시 뒤 다시 열어 주세요</div>';
      if (statsEl) statsEl.textContent = '연결 대기';
    });
  }

  /* ── 열고 닫기 ── */
  function open() {
    if (!gbSheet) return;
    gbSheet.classList.add('open');
    if (openBtn) openBtn.classList.add('on');
    load(true);
    setTimeout(function () { if (textIn && window.innerWidth > 520) textIn.focus(); }, 220);
  }
  function close() {
    if (!gbSheet) return;
    gbSheet.classList.remove('open');
    if (openBtn) openBtn.classList.remove('on');
  }
  if (openBtn) openBtn.addEventListener('click', open);
  if (closeBtn) closeBtn.addEventListener('click', close);
  if (gbSheet) gbSheet.addEventListener('click', function (e) { if (e.target === gbSheet) close(); });
  document.addEventListener('keydown', function (e) {
    if ((e.key === 'Escape' || e.key === 'Esc') && gbSheet && gbSheet.classList.contains('open')) close();
  });

  /* ── 한 줄 남기기 ── */
  if (form) form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (busy) return;
    var text = String((textIn && textIn.value) || '').replace(/\s+/g, ' ').trim();
    if (text.length < 2) { toast('두 글자 이상 남겨 주세요 🙂'); return; }
    var last = Number(read('gb.last', '0')) || 0;
    if (Date.now() - last < 20000) { toast('방금 남겼어요 · 20초 뒤에 또 남길 수 있어요'); return; }

    busy = true;
    if (sendBtn) { sendBtn.disabled = true; sendBtn.textContent = '남기는 중…'; }
    api('/api/gb', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ n: String((nickIn && nickIn.value) || nick() || '').slice(0, 12), t: text })
    }).then(function (j) {
      busy = false;
      if (sendBtn) { sendBtn.disabled = false; sendBtn.textContent = '남기기'; }
      save('gb.last', String(Date.now()));
      if (textIn) textIn.value = '';
      if (j && j.note) renderNotes([j.note]);
      load(true);
      toast('🌿 방명록 남겼어요 · 고마워요!');
    }).catch(function (err) {
      busy = false;
      if (sendBtn) { sendBtn.disabled = false; sendBtn.textContent = '남기기'; }
      var msg = String(err && err.message || '');
      if (msg.indexOf('slow') >= 0) toast('조금 천천히 · 20초 뒤에 다시 남겨 주세요');
      else if (msg.indexOf('url') >= 0) toast('링크는 남길 수 없어요 🙅');
      else if (msg.indexOf('word') >= 0) toast('욕설은 삼가 주세요 🙏');
      else toast('남기지 못했어요 · 잠시 뒤 다시 시도해 주세요');
    });
  });

  /* 공유 버튼은 pause-share.js 가 처리 */
  var shareBtn = $('gbShare');
  if (shareBtn) shareBtn.addEventListener('click', function () {
    if (window.__1MIN_SHARE && window.__1MIN_SHARE.open) window.__1MIN_SHARE.open('guestbook');
    else toast('공유 문구를 준비 중이에요');
  });

  /* 다른 창(공유 카드)이 열려 있으면 방명록은 접는다 */
  window.__1MIN_GUESTBOOK = { open: open, close: close, reload: function () { load(true); } };
})();
