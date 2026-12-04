import { createClient } from '@supabase/supabase-js';
import { accuracy, points, rank } from '../../../lib/score.mjs';
import { cats } from '../../../lib/data';

const db = () => createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY);
const bad = (m, status = 400) => Response.json({ error: m }, { status });
// "Kamu Cinta Aku" -> "K _ _ _   C _ _ _ _   A _ _"
const hint = a => a.trim().split(/\s+/)
  .map(w => [...w].map((c, i) => (i === 0 ? c.toUpperCase() : /[\p{L}\p{N}]/u.test(c) ? '_' : c)).join(' '))
  .join('   ');
const clamp = (v, lo, hi, d) => Math.min(hi, Math.max(lo, +v || d));

// Server menyimpan lagu ronde + waktu buka. 'pick' tidak pernah mengirim jawaban,
// 'score' ditolak sebelum unlock_at. Jadi host boleh berganti dan tidak ada yang bisa mengintip.
export async function POST(req) {
  const b = await req.json().catch(() => null);
  const code = String(b?.code || '').slice(0, 8);
  if (!code && b?.action !== 'cats') return bad('code');
  const sb = db();

  if (b.action === 'pick') {
    const sec = clamp(b.answerSec, 5, 30, 10);
    const { data: room } = await sb.from('rooms').select('used').eq('code', code).maybeSingle();
    const used = b.reset ? [] : room?.used || [];
    const cat = cats([b.cat])[0];
    let qy = sb.from('songs').select('*').eq('checked', true); // hanya lagu yang sudah dicek admin ('*': kolom plays boleh belum ada)
    if (cat) qy = qy.contains('categories', [cat]);
    const { data, error } = await qy;
    if (error) return bad(error.message, 500);
    const left = data.filter(s => !used.includes(s.id));
    // acak berbobot: makin jarang diputar, makin besar peluangnya (bobot 1/(1+plays))
    const w = left.map(s => 1 / (1 + (s.plays || 0)));
    let r = Math.random() * w.reduce((a, x) => a + x, 0);
    const song = left.find((_, i) => (r -= w[i]) < 0) || left[left.length - 1];
    if (!song) return Response.json({ song: null });
    if ('plays' in song) await sb.from('songs').update({ plays: song.plays + 1 }).eq('id', song.id);
    const clip = Math.min(30, song.stop_sec); // lagu diputar 30 detik sebelum stop_sec
    const unlock_at = new Date(Date.now() + 3500 + clip * 1000 + sec * 1000 + 1500).toISOString();
    const { error: e2 } = await sb.from('rooms').upsert({ code, used: [...used, song.id], song_id: song.id, unlock_at });
    if (e2) return bad(e2.message, 500);
    // jawaban tidak dikirim; hanya hint huruf awal
    return Response.json({ song: { id: song.id, youtube_id: song.youtube_id, stop_sec: song.stop_sec, clip, hint: hint(song.answer) } });
  }

  // jumlah lagu siap main per kategori (tanpa jawaban), untuk pilihan di room dan saran di halaman usul
  if (b.action === 'cats') {
    const { data, error } = await sb.from('songs').select('categories').eq('checked', true);
    if (error) return bad(error.message, 500);
    const count = {};
    data.forEach(s => (s.categories || []).forEach(c => { count[c] = (count[c] || 0) + 1; }));
    return Response.json({ total: data.length, cats: Object.entries(count).sort((x, y) => y[1] - x[1]) });
  }

  // room yang dibubarkan host tidak bisa dimasuki lagi. Jika kolom closed belum dibuat, anggap room terbuka.
  if (b.action === 'status') {
    const { data } = await sb.from('rooms').select('closed').eq('code', code).maybeSingle();
    return Response.json({ closed: !!data?.closed });
  }
  if (b.action === 'close') {
    const { error } = await sb.from('rooms').upsert({ code, closed: true });
    return error ? bad(error.message, 500) : Response.json({ ok: true });
  }

  if (b.action === 'score') {
    if (!Array.isArray(b.answers)) return bad('answers');
    const { data: room } = await sb.from('rooms').select('song_id,unlock_at').eq('code', code).maybeSingle();
    if (!room?.song_id) return bad('no round');
    const win = clamp(b.windowMs, 5000, 30000, 10000);
    // 'early' (semua pemain sudah menjawab) boleh menilai lebih awal, tapi hanya setelah fase menjawab dimulai
    const open = new Date(room.unlock_at).getTime() - (b.early ? win + 1500 : 0);
    if (Date.now() < open) return bad('ronde belum selesai', 403);
    const { data, error } = await sb.from('songs').select('title,artist,answer').eq('id', room.song_id).single();
    if (error) return bad(error.message, 500);
    const results = b.answers.slice(0, 32).map(a => {
      const text = String(a.text || '').slice(0, 200);
      const t = a.t === 0 ? 0 : clamp(a.t, 0, win, win); // ms sejak waktu menjawab dibuka
      const acc = accuracy(text, data.answer);
      return { name: String(a.name || '').slice(0, 30), text, acc, t, pts: points(acc, 1 - 0.5 * (t / win)) };
    });
    rank(results); // pakai akurasi mentah: 0.996 tidak boleh dianggap 100% tepat
    results.forEach(r => { r.acc = +r.acc.toFixed(2); });
    return Response.json({ ...data, results });
  }

  return bad('bad action');
}
