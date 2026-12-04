'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useRoom } from '../../../../lib/room';
import { makeShareImage } from '../../../../lib/share';

export default function Result() {
  const r = useRoom();
  const router = useRouter();
  const res = r.result;
  const [busy, setBusy] = useState(false);
  // belum ada hasil (room masih aktif / hasil sudah ditutup): kembali ke lobby
  useEffect(() => { if (r.synced && !res) router.replace(`/room/${r.code}`); }, [r.synced, res]);
  if (!res) return null;

  const rank = Object.entries(res.totals).sort((a, b) => b[1] - a[1]);
  const top = rank[0]?.[1] ?? 0;
  const winners = rank.filter(x => x[1] === top).map(x => x[0]);
  const st = n => {
    if (r.outs.some(o => o.n === n)) return 'no';
    const p = r.players.find(x => x.n === n);
    if (!p) return 'no'; // sudah tidak di room
    return r.again.includes(p.id) ? 'ok' : '';
  };
  const myAgain = r.again.includes(r.myId);

  const share = async () => {
    setBusy(true);
    try {
      const blob = await makeShareImage({ code: r.code, rank, avs: res.avs });
      const file = new File([blob], 'sambung-lirik.png', { type: 'image/png' });
      const text = `Aku main Sambung Lirik! Pemenang: ${winners.join(', ')}`;
      if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], text });
      else { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'sambung-lirik.png'; a.click(); }
    } catch {}
    setBusy(false);
  };

  return (
    <main>
      <img src="/logo.png" alt="Sambung Lirik" className="logo" style={{ width: 200 }} />
      <div className="card">
        <div className="trophy">🏆</div>
        <small className="mut">{winners.length > 1 ? 'PEMENANG (SERI)' : 'PEMENANG'}</small>
        <h2>{winners.map(n => `${res.avs[n] || '🙂'} ${n}`).join(' & ')}</h2>
        <div className="mut">{top} poin</div>
      </div>
      <div className="card left">
        <b>Papan skor</b>
        {rank.map(([n, s], i) => (
          <div key={n} className={'rrow ' + st(n)}>
            <span>{['🥇', '🥈', '🥉'][i] || i + 1 + '.'}</span><span className="av">{res.avs[n] || '🙂'}</span><b>{n}</b>
            <span className="pts">{s}</span>
          </div>
        ))}
      </div>
      <div className="actions">
        <button className="ghost" disabled={busy} onClick={share}>{busy ? '...' : '📤 Bagikan'}</button>
        <button className="ghost" onClick={r.outGame}>🚪 Keluar</button>
      </div>
      <button className="big-btn" disabled={myAgain} onClick={r.againGame}>{myAgain ? '✅ Menunggu host...' : '🔁 Main Lagi'}</button>
    </main>
  );
}
