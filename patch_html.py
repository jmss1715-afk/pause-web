import io, re, sys

p = 'work/pause_web/index.html'
s = io.open(p, encoding='utf-8').read()

def rep(old, new, count=1):
    global s
    assert s.count(old) >= 1, 'NOT FOUND: ' + old[:60]
    s = s.replace(old, new, count)

# 1) title / brand tag / copyright
rep('<title>한모금 쉼표 · Pause &amp; Puff (Proto)</title>',
    '<title>한모금 쉼표 · PAUSE</title>')
rep('<span class="proto-tag">PROTO</span>', '<span class="proto-tag">PAUSE</span>')
rep('© 2026 Pause &amp; Puff Prototype · 무단 복제 및 재배포 금지',
    '© 2026 한모금 쉼표 · PAUSE · 무단 복제 및 재배포 금지')

# 2) stylesheet
rep('</style>\n</head>',
    '</style>\n<link rel="stylesheet" href="pause-social.css">\n</head>')

# 3) social bar inside .top (after modes)
socialbar = '''
    <div class="socialbar" id="socialBar">
      <div class="sb-live wait" id="sbLive" title="지금 이 화면을 함께 보고 있는 사람 수"><i></i><span id="onlineCount">접속 확인 중</span></div>
      <div class="sb-acts">
        <button class="sb-btn" id="chatToggle" type="button" aria-expanded="false" aria-controls="chatPanel" title="실시간 전체 채팅 켜기/끄기">💬 <span class="lbl">채팅</span></button>
        <button class="sb-btn" id="fbOpen" type="button" title="요청·불만 건의함 열기">📮 <span class="lbl">건의함</span></button>
        <a class="sb-btn sb-melon" id="melonBtn" href="https://qr.kakaopay.com/Ej8t8VvIp" target="_blank" rel="noopener noreferrer" title="고생했다고 메로나 한 개 보내기">🍈 <span class="lbl">메로나 값</span></a>
      </div>
    </div>
'''
anchor = '    </div>\n  </div>\n\n  <div class="stage" id="stage"'
assert anchor in s
s = s.replace(anchor, '    </div>\n' + socialbar + '  </div>\n\n  <div class="stage" id="stage"', 1)

# 4) chat panel + feedback sheet before toast
chatpanel = '''
<section class="chat-panel" id="chatPanel" aria-label="실시간 전체 채팅">
  <div class="cp-head">
    <b>💬 쉼터 채팅</b>
    <span class="cp-online" id="cpOnline">🟢 0명</span>
    <button class="cp-x" id="chatHide" type="button" title="채팅 접기" aria-label="채팅 접기">✕</button>
  </div>
  <div class="cp-log" id="chatLog" role="log" aria-live="polite">
    <div class="cp-empty" id="chatEmpty">같은 화면을 보러 온 사람들과 가볍게 한마디.<br>닉네임은 자동으로 정해지고 바꿀 수 있어요.</div>
  </div>
  <form class="cp-form" id="chatForm" autocomplete="off">
    <input id="chatNick" maxlength="12" aria-label="닉네임" placeholder="닉네임">
    <input id="chatInput" maxlength="120" aria-label="채팅 내용" placeholder="한마디 남기기 (2초 쿨타임)">
    <button class="cp-send" id="chatSend" type="submit">보내기</button>
  </form>
  <div class="cp-foot">도배 방지 2초 · 욕설/링크 자동 차단<button type="button" id="chatOff">채팅 끄기</button></div>
</section>

<div class="sheet" id="fbSheet" role="dialog" aria-modal="true" aria-labelledby="fbTitle">
  <div class="sheet-card">
    <div class="pack-head"><b id="fbTitle">📮 요청·불만 건의함</b><span class="proto-tag">운영자에게 바로</span></div>
    <p class="fb-lead">불편한 점, 있었으면 하는 기능, 오류 제보 무엇이든 좋아요. 운영자에게 그대로 전달됩니다.</p>
    <form class="fb-form" id="fbForm">
      <div class="fb-chips" id="fbCats">
        <button class="fb-chip on" type="button" data-cat="요청">🙏 요청</button>
        <button class="fb-chip" type="button" data-cat="불만">😤 불만</button>
        <button class="fb-chip" type="button" data-cat="오류">🐞 오류</button>
        <button class="fb-chip" type="button" data-cat="칭찬">💚 칭찬</button>
      </div>
      <input id="fbNick" maxlength="12" placeholder="닉네임 (선택)" aria-label="닉네임 (선택)">
      <textarea id="fbContent" maxlength="500" rows="5" placeholder="예: 새벽 숲속 장면에서 소리가 살짝 늦게 들려요 / 이런 장면도 넣어 주세요!" aria-label="건의 내용" required></textarea>
      <div class="fb-meta"><span>개인정보 없이 익명으로 접수됩니다</span><span class="fb-count" id="fbCount">0/500</span></div>
      <button class="fb-send" type="submit" id="fbSend">건의 보내기</button>
    </form>
    <div class="pack-foot">
      <button class="mini" id="fbClose" type="button">닫기</button>
    </div>
  </div>
</div>

'''
rep('<div class="toast" id="toast"></div>', chatpanel + '<div class="toast" id="toast"></div>')

# 5) scripts before </body>
scripts = '''<script src="pause-config.js"></script>
<script src="vendor/supabase.js"></script>
<script src="pause-social.js"></script>
</body>'''
rep('</body>', scripts)

io.open(p, 'w', encoding='utf-8').write(s)
print('patched', len(s))
