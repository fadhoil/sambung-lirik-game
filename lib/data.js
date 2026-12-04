export const AVATARS = '🦊 🐼 🐨 🦁 🐯 🐸 🐵 🐧 🦉 🦄 🐙 🦖 🐢 🐳 🦋 🐝 🌟 🍀 🔥 🌈'.split(' ');
export const EMOTES = ['👏', '😂', '🔥', '😭', '❤️'];
export const REVEAL_MS = 15000; // lama layar jawaban sebelum ronde berikutnya
export const RC_MS = 5000; // lama pop up ready check
export const BGM_ID = 'pJNa75DSKN0'; // musik latar di lobby
export const BGM_START = 579; // menit 9:39

// Kategori lagu: "Pop, 90an,  Lagu Galau" atau array -> ['pop', '90an', 'lagu galau'] (unik, maks 8)
export const cats = v => [...new Set((Array.isArray(v) ? v : String(v || '').split(','))
  .map(c => String(c).toLowerCase().replace(/[^\p{L}\p{N} ]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 24))
  .filter(Boolean))].slice(0, 8);

// Hasil ronde: urut poin, semua pemain ikut (yang tidak menjawab = 0), plus emote penilaian
export function buildResults(results = [], active = []) {
  const all = [...results, ...active.filter(p => !results.some(x => x.name === p.n)).map(p => ({ name: p.n, text: '', pts: 0 }))];
  all.sort((x, y) => y.pts - x.pts);
  const top = all[0]?.pts || 0;
  return all.map((x, i) => ({
    ...x,
    a: active.find(p => p.n === x.name)?.a || '🙂',
    emoji: x.pts <= 0 ? '😭' : i === 0 ? '😎' : x.pts >= top * 0.7 ? '👍' : '😂',
  }));
}
