import { createClient } from '@supabase/supabase-js';
import { cats } from '../../../lib/data';

const bad = (m, status = 400) => Response.json({ error: m }, { status });
const ID = /^[\w-]{11}$/;
const dec = s => String(s || '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>');

export async function POST(req) {
  const b = (await req.json().catch(() => null)) || {};

  if (b.action === 'search') {
    const key = process.env.YOUTUBE_API_KEY;
    const q = String(b.q || '').trim().slice(0, 100);
    if (!key) return bad('YOUTUBE_API_KEY belum diisi', 500);
    if (!q) return bad('Ketik judul lagu');
    const u = new URL('https://www.googleapis.com/youtube/v3/search');
    Object.entries({ part: 'snippet', type: 'video', videoEmbeddable: 'true', maxResults: '6', q, key }).forEach(([k, v]) => u.searchParams.set(k, v));
    const r = await fetch(u);
    const j = await r.json();
    if (!r.ok) return bad(j.error?.message || 'pencarian gagal', 502);
    return Response.json({
      items: (j.items || []).map(i => ({ id: i.id.videoId, title: dec(i.snippet.title), channel: dec(i.snippet.channelTitle), thumb: i.snippet.thumbnails?.medium?.url })),
    });
  }

  // Saran lirik: Gemini mendengarkan potongan [stop, stop+12s] dan menulis baris pertama yang dinyanyikan.
  if (b.action === 'guess') {
    const key = process.env.GEMINI_API_KEY;
    const stop = Math.floor(+b.stop);
    if (!key) return Response.json({ lyric: '', note: 'GEMINI_API_KEY belum diisi' });
    if (!ID.test(b.id) || !(stop >= 0)) return bad('bad');
    const model = process.env.GEMINI_MODEL || 'gemini-3.7-flash';
    const tail = 'Tulis HANYA baris lirik itu persis seperti dinyanyikan (maks 12 kata), tanpa tanda kutip dan tanpa penjelasan. Jika vokal tidak jelas, balas kosong.';
    const call = clip => fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({
        contents: [{ parts: [
          { fileData: { fileUri: `https://www.youtube.com/watch?v=${b.id}` }, ...(clip ? { videoMetadata: { startOffset: `${stop}s`, endOffset: `${stop + 12}s` } } : {}) },
          { text: clip ? `Dengarkan potongan lagu ini. Baris lirik pertama yang dinyanyikan di awal potongan? ${tail}` : `Lagu ini berhenti di detik ${stop}. Baris lirik yang dinyanyikan tepat setelah detik itu? ${tail}` },
        ] }],
      }),
    });
    let r = await call(true);
    if (!r.ok) r = await call(false);
    const j = await r.json().catch(() => ({}));
    if (!r.ok) return Response.json({ lyric: '', note: j.error?.message });
    const t = (j.candidates?.[0]?.content?.parts || []).map(p => p.text || '').join('').trim().split('\n')[0];
    return Response.json({ lyric: t.replace(/^["“'\s]+|["”'\s]+$/g, '').slice(0, 200) });
  }

  if (b.action === 'submit') {
    const stop = Math.floor(+b.stop);
    const answer = String(b.answer || '').trim().slice(0, 200);
    if (!ID.test(b.id)) return bad('video tidak valid');
    if (!(stop >= 7)) return bad('detik minimal 0:07');
    if (!answer) return bad('jawaban lirik kosong');
    const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY);
    const { count } = await db.from('suggestions').select('*', { count: 'exact', head: true });
    if (count >= 300) return bad('antrian usulan penuh, coba lagi nanti', 429);
    const { error } = await db.from('suggestions').insert({
      youtube_id: b.id, title: String(b.title || '').slice(0, 150), artist: String(b.artist || '').slice(0, 80), stop_sec: stop, answer,
      categories: cats(b.categories),
    });
    return error ? bad(error.message, 500) : Response.json({ ok: true });
  }

  return bad('bad action');
}
