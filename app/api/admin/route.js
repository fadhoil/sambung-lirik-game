import { createClient } from '@supabase/supabase-js';
import { cats } from '../../../lib/data';

const bad = (m, status = 400) => Response.json({ error: m }, { status });
const clean = s => String(s || '').replace(/[^\p{L}\p{N}\s]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 200);

// "https://youtu.be/ID?t=62" atau "https://www.youtube.com/watch?v=ID&t=62s" -> { id, t }
function parseYt(u) {
  try {
    const x = new URL(u.trim());
    const id = x.hostname === 'youtu.be' ? x.pathname.slice(1) : x.searchParams.get('v') || x.pathname.split('/').pop();
    const t = parseInt(x.searchParams.get('t') || x.searchParams.get('start') || '0', 10) || 0;
    return /^[\w-]{11}$/.test(id) ? { id, t } : null;
  } catch { return null; }
}
const ytId = v => parseYt(String(v))?.id || (/^[\w-]{11}$/.test(String(v).trim()) ? String(v).trim() : null);

// "65" atau "1:05" -> 65
function parseTime(v) {
  const p = String(v || '').trim().split(':').map(n => parseInt(n, 10));
  if (!p.length || p.some(isNaN)) return 0;
  return p.reduce((t, n) => t * 60 + n, 0);
}

// satu baris: <link> <detik berhenti, opsional> <lirik lanjutan...> <#kategori, opsional: "#pop #90an" atau "#pop, lagu galau">
function parseLine(line) {
  const [main, ...tags] = line.split('#');
  const t = main.trim().split(/\s+/);
  const yt = parseYt(t[0]);
  const hasTime = /^\d+(:\d+)*$/.test(t[1] || '');
  const stop = (hasTime ? parseTime(t[1]) : 0) || yt?.t || 0;
  return { yt, stop, answer: clean(t.slice(hasTime ? 2 : 1).join(' ')), categories: cats(tags.join(',')) };
}

// oEmbed memberi judul + nama kanal, dan menolak (401/403) video yang melarang embed.
async function meta(id) {
  try {
    const r = await fetch(`https://www.youtube.com/oembed?format=json&url=https://www.youtube.com/watch?v=${id}`);
    if (!r.ok) return null;
    const j = await r.json();
    return { title: j.title, artist: j.author_name };
  } catch { return { title: id, artist: '' }; }
}

// PIN 6 digit. 5 kali salah berturut-turut mengunci 10 menit (disimpan di tabel rooms, kode '__admin__').
async function gate(db, pw) {
  const { data: l } = await db.from('rooms').select('song_id,unlock_at').eq('code', '__admin__').maybeSingle();
  if (l?.unlock_at && new Date(l.unlock_at) > new Date()) return 'locked';
  if (process.env.ADMIN_PASSWORD && pw === process.env.ADMIN_PASSWORD) {
    if (l?.song_id) await db.from('rooms').upsert({ code: '__admin__', song_id: 0, unlock_at: null });
    return 'ok';
  }
  const n = (l?.song_id || 0) + 1;
  await db.from('rooms').upsert({ code: '__admin__', song_id: n >= 5 ? 0 : n, unlock_at: n >= 5 ? new Date(Date.now() + 10 * 60000).toISOString() : null });
  return n >= 5 ? 'locked' : 'bad';
}

export async function POST(req) {
  const b = await req.json().catch(() => null);
  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY);
  const g = await gate(db, String(b?.password || ''));
  if (g === 'locked') return bad('Terlalu banyak percobaan. Coba lagi 10 menit lagi.', 429);
  if (g !== 'ok') return bad('PIN salah', 401);

  if (b.action === 'list') {
    const { data, error } = await db.from('songs').select('*').order('id');
    return error ? bad(error.message, 500) : Response.json({ songs: data });
  }

  if (b.action === 'delete') {
    const { error } = await db.from('songs').delete().eq('id', b.id);
    return error ? bad(error.message, 500) : Response.json({ ok: true });
  }

  if (b.action === 'update') {
    const id = ytId(b.youtube_id);
    const stop = Math.floor(+b.stop);
    const answer = clean(b.answer);
    if (!id) return bad('ID/link YouTube tidak valid');
    if (!(stop >= 7)) return bad('Detik berhenti minimal 0:07');
    if (!answer) return bad('Lirik kunci kosong');
    const row = { youtube_id: id, stop_sec: stop, answer };
    if ('checked' in b) row.checked = !!b.checked;
    if ('categories' in b) row.categories = cats(b.categories);
    const { error } = await db.from('songs').update(row).eq('id', b.id);
    return error ? bad(error.message, 500) : Response.json({ ok: true });
  }

  if (b.action === 'add') {
    const lines = String(b.text || '').split('\n').map(l => l.trim()).filter(Boolean).slice(0, 60);
    const fails = [], rows = [];
    await Promise.all(lines.map(async (line, i) => {
      const { stop, answer, yt, categories } = parseLine(line);
      const fail = m => fails.push({ i, line, m });
      if (!yt) return fail('link YouTube tidak valid');
      if (stop < 7) return fail('detik berhenti kosong atau kurang dari 0:07');
      if (!answer) return fail('lirik lanjutan kosong');
      const m = await meta(yt.id);
      if (!m) return fail('video tidak boleh di-embed');
      rows.push({ title: m.title, artist: m.artist, youtube_id: yt.id, stop_sec: stop, answer, categories });
    }));
    if (rows.length) {
      const { error } = await db.from('songs').insert(rows);
      if (error) return bad(error.message, 500);
    }
    fails.sort((x, y) => x.i - y.i);
    return Response.json({ added: rows.length, errors: fails.map(f => `Baris ${f.i + 1}: ${f.m}`), failed: fails.map(f => f.line) });
  }

  if (b.action === 'sug_list') {
    const { data, error } = await db.from('suggestions').select('*').order('id');
    return error ? bad(error.message, 500) : Response.json({ sugs: data });
  }

  if (b.action === 'sug_reject') {
    await db.from('suggestions').delete().eq('id', b.id);
    return Response.json({ ok: true });
  }

  if (b.action === 'sug_accept') {
    const { data: s } = await db.from('suggestions').select('*').eq('id', b.id).single();
    if (!s) return bad('usulan tidak ada');
    const stop = parseInt(b.stop, 10) || s.stop_sec;
    const answer = clean(b.answer || s.answer);
    if (stop < 7 || !answer) return bad('detik atau jawaban tidak valid');
    const categories = cats(b.categories ?? s.categories);
    const { error } = await db.from('songs').insert({ title: s.title || s.youtube_id, artist: s.artist || '', youtube_id: s.youtube_id, stop_sec: stop, answer, categories });
    if (error) return bad(error.message, 500);
    await db.from('suggestions').delete().eq('id', b.id);
    return Response.json({ ok: true });
  }

  return bad('bad action');
}
