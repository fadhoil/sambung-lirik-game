const norm = s => String(s || '').toLowerCase().normalize('NFKD')
  .replace(/[^\p{L}\p{N}\s]/gu, '').replace(/\s+/g, ' ').trim();

function lev(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}

// Akurasi 0..1 per kata: kata disejajarkan berurutan, typo kecil hanya mengurangi sedikit,
// kata hilang/tambahan mengurangi (dibagi jumlah kata terbanyak).
export function accuracy(guess, answer) {
  const g = norm(guess).split(' ').filter(Boolean), a = norm(answer).split(' ').filter(Boolean);
  if (!g.length || !a.length) return 0;
  const sim = (x, y) => { const r = 1 - lev(x, y) / Math.max(x.length, y.length); return r >= 0.5 ? r : 0; };
  const d = Array.from({ length: a.length + 1 }, () => Array(g.length + 1).fill(0));
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= g.length; j++)
      d[i][j] = Math.max(d[i - 1][j], d[i][j - 1], d[i - 1][j - 1] + sim(a[i - 1], g[j - 1]));
  return d[a.length][g.length] / Math.max(a.length, g.length);
}

// Di bawah 50% = tidak dapat poin. speed 1 (tercepat) .. 0.5 (paling lambat).
export const points = (acc, speed) => (acc < 0.5 ? 0 : Math.max(1, Math.round(100 * acc * speed)));

// results: [{ acc, t, pts }]. Urutan: semua jawaban 100% tepat (tercepat dulu) selalu di atas jawaban yang ada typo,
// lalu sisanya menurut poin. Poin selalu turun satu per satu menurut urutan itu (tidak ada yang sama).
// Skor 100 hanya untuk yang tercepat dengan jawaban 100% tepat; lainnya maksimal 99.
export function rank(results) {
  const exact = r => r.acc === 1;
  const order = results.filter(r => r.pts > 0)
    .sort((x, y) => exact(y) - exact(x) || (exact(x) ? x.t - y.t : y.pts - x.pts || x.t - y.t));
  let prev = 100;
  order.forEach((r, i) => { r.pts = i === 0 && exact(r) ? 100 : Math.max(1, Math.min(r.pts, 99, prev - 1)); prev = r.pts; });
  return results;
}
