/* ─────────────────────────────────────────────────────────────
   1분 휴식 · 1MIN — Pages Function (advanced mode, _worker.js)
   /api/gb  : 익명 한 줄 방명록 읽기·쓰기 + 살아있는 방문 수
             (서버에서만 service_role 키를 씁니다. 브라우저에는 나가지 않습니다)
   나머지 경로는 전부 정적 자산으로 그대로 넘깁니다.
   ───────────────────────────────────────────────────────────── */
const SB = 'https://ssvuvaohdwkwxwbnrajp.supabase.co';
const ROOM = 'guestbook';
const LABEL = '📝 방명록';
const MAX_TEXT = 70;
const MAX_NICK = 12;

const BAD = ['시발', '씨발', '병신', '개새끼', '좆', 'fuck', 'shit', '섹스', '야동', '카지노', '토토', '도박', '대출', '성인'];
const lastPost = new Map();          // 따뜻한 isolate 안에서만 쓰는 초간단 스로틀
let statsCache = { at: 0, data: null };

function json(obj, status, extra) {
  return new Response(JSON.stringify(obj), {
    status: status || 200,
    headers: Object.assign({
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff'
    }, extra || {})
  });
}

function key(env) {
  return env.SUPABASE_SERVICE_KEY || env.SUPABASE_KEY || '';
}

function sbHeaders(env, prefer) {
  const h = {
    apikey: key(env),
    Authorization: 'Bearer ' + key(env),
    'content-type': 'application/json'
  };
  if (prefer) h.Prefer = prefer;
  return h;
}

function clean(s, n) {
  return String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
}

/* 오늘(한국 시간) 0시의 UTC ISO 문자열 */
function kstDayStartISO() {
  const now = new Date();
  const k = new Date(now.getTime() + 9 * 3600 * 1000);
  const startUtc = Date.UTC(k.getUTCFullYear(), k.getUTCMonth(), k.getUTCDate()) - 9 * 3600 * 1000;
  return new Date(startUtc).toISOString();
}

const BOT_FILTER =
  '&user_agent_short=not.ilike.*Linux*' +
  '&user_agent_short=not.ilike.*Headless*' +
  '&user_agent_short=not.ilike.*bot*' +
  '&visitor_id=not.like.v-op-*';

async function readStats(env) {
  if (statsCache.data && Date.now() - statsCache.at < 45000) return statsCache.data;
  const totalUrl = SB + '/rest/v1/page_visits?select=id&limit=1' + BOT_FILTER;
  const todayUrl = SB + '/rest/v1/page_visits?select=visitor_id&created_at=gte.' +
    encodeURIComponent(kstDayStartISO()) + BOT_FILTER + '&limit=5000';
  let total = 0, today = 0;
  try {
    const r1 = await fetch(totalUrl, {
      headers: Object.assign(sbHeaders(env), { Prefer: 'count=exact', Range: '0-0' })
    });
    const cr = r1.headers.get('content-range') || '';
    const m = cr.match(/\/(\d+)\s*$/);
    if (m) total = Number(m[1]) || 0;
    else {
      const rows = await r1.json().catch(() => []);
      total = Array.isArray(rows) ? rows.length : 0;
    }
  } catch (e) {}
  try {
    const r2 = await fetch(todayUrl, { headers: sbHeaders(env) });
    const rows = await r2.json().catch(() => []);
    if (Array.isArray(rows)) {
      const set = new Set();
      for (const r of rows) if (r && r.visitor_id) set.add(r.visitor_id);
      today = set.size;
    }
  } catch (e) {}
  const data = { total, today };
  statsCache = { at: Date.now(), data };
  return data;
}

async function readNotes(env, n) {
  const url = SB + '/rest/v1/chat_messages?select=nickname,content,created_at' +
    '&room_id=eq.' + ROOM + '&is_secret=eq.false&order=created_at.desc&limit=' + n;
  const r = await fetch(url, { headers: sbHeaders(env) });
  if (!r.ok) throw new Error('read ' + r.status);
  const rows = await r.json();
  return (Array.isArray(rows) ? rows : []).map(function (r0) {
    return { n: r0.nickname, t: r0.content, at: r0.created_at };
  });
}

async function onGet(request, env, url) {
  const n = Math.max(1, Math.min(24, Number(url.searchParams.get('n')) || 18));
  const out = { ok: true, notes: [], stats: { total: 0, today: 0 } };
  try { out.notes = await readNotes(env, n); } catch (e) { out.error = 'read_failed'; }
  try { out.stats = await readStats(env); } catch (e) {}
  return json(out, 200, { 'cache-control': 'public, max-age=20' });
}

async function onPost(request, env, ctx) {
  if (!key(env)) return json({ error: 'server_not_ready' }, 503);
  let body;
  try { body = await request.json(); } catch (e) { return json({ error: 'bad_json' }, 400); }

  const nick = clean(body && body.n, MAX_NICK) || '익명';
  const text = clean(body && body.t, MAX_TEXT);
  if (text.length < 2) return json({ error: 'too_short' }, 400);
  if (text.length > MAX_TEXT) return json({ error: 'too_long' }, 400);
  if (/https?:\/\/|www\.|\.(com|net|kr|io|me|ly|co)\b/i.test(text)) return json({ error: 'url' }, 400);
  const low = text.toLowerCase();
  for (const w of BAD) if (low.indexOf(w) >= 0) return json({ error: 'word' }, 400);

  const ip = request.headers.get('cf-connecting-ip') || 'x';
  const now = Date.now();
  const prev = lastPost.get(ip) || 0;
  if (now - prev < 15000) return json({ error: 'slow' }, 429);
  lastPost.set(ip, now);
  if (lastPost.size > 5000) lastPost.clear();

  const row = { room_id: ROOM, room_label: LABEL, is_secret: false, nickname: nick, content: text };
  const r = await fetch(SB + '/rest/v1/chat_messages', {
    method: 'POST',
    headers: sbHeaders(env, 'return=representation'),
    body: JSON.stringify([row])
  });
  if (!r.ok) return json({ error: 'insert_failed' }, 502);
  const rows = await r.json().catch(() => []);
  const saved = Array.isArray(rows) && rows[0] ? rows[0] : null;
  statsCache = { at: 0, data: null };
  return json({
    ok: true,
    note: saved ? { n: saved.nickname, t: saved.content, at: saved.created_at } : { n: nick, t: text, at: new Date().toISOString() }
  });
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname === '/api/gb' || url.pathname === '/api/gb/') {
      if (request.method === 'OPTIONS') {
        return new Response(null, {
          status: 204,
          headers: {
            'access-control-allow-origin': url.origin,
            'access-control-allow-methods': 'GET,POST,OPTIONS',
            'access-control-allow-headers': 'content-type',
            'access-control-max-age': '86400'
          }
        });
      }
      try {
        if (request.method === 'GET') return await onGet(request, env, url);
        if (request.method === 'POST') {
          const len = Number(request.headers.get('content-length') || 0);
          if (len > 2000) return json({ error: 'too_large' }, 413);
          return await onPost(request, env, ctx);
        }
        return json({ error: 'method' }, 405);
      } catch (e) {
        return json({ error: 'server', detail: String(e && e.message || e).slice(0, 120) }, 500);
      }
    }
    return env.ASSETS.fetch(request);
  }
};
