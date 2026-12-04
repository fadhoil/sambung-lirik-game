'use client';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useRoom } from '../../../../lib/room';
import { Hint, Loading, Wave } from '../../../../components/ui';
import { buildResults } from '../../../../lib/data';

export default function Play() {
  const r = useRoom();
  const router = useRouter();
  const { ui } = r;
  useEffect(() => { r.mountPlayer(); return r.unmountPlayer; }, []);
  // tidak ada permainan berjalan: room masih aktif -> lobby, sudah selesai -> hasil
  useEffect(() => {
    if (r.synced && !r.gameOn && ui.phase !== 'end') router.replace(r.result ? `/room/${r.code}/result` : `/room/${r.code}`);
  }, [r.synced, r.gameOn]);

  const ph = ui.phase === 'lobby' ? 'wait' : ui.phase;
  const left = ui.until ? Math.max(0, Math.ceil((ui.until - r.now) / 1000)) : 0;
  const pct = ui.until ? Math.max(0, ((ui.until - r.now) / (r.cfg.answerSec * 1000)) * 100) : 0;
  const cd = ui.startAt ? Math.min(3, Math.max(1, Math.ceil((ui.startAt - r.now) / 1000))) : 0;
  const pts = p => r.totals[p.n] ?? 0;
  const rank = [...r.active].sort((a, b) => pts(b) - pts(a));
  const rs = ph === 'reveal' ? buildResults(ui.results, r.active) : [];

  return (
    <main className="play">
      <img className="gtitle" src="/logo-wide.png" alt="Sambung Lirik" />
      <div className="hdr">
        <span className="pill">Room {r.code}</span>
        {ui.n && <span className="pill">Ronde {ui.n}/{ui.total}</span>}
        <span className="grow" />
        {r.isHost && <button className="danger" onClick={() => confirm('Akhiri permainan?') && r.endGame()}>■ Akhiri</button>}
      </div>

      <div className="video" data-gp>
        {r.needTap && <div className="tapmsg">👆 Ketuk untuk lanjut main</div>}
        {ph === 'countdown' && <div key={cd} className="ov cd">{cd}</div>}
        {ph === 'answering' && <div className="ov">{left}</div>}
      </div>

      <div className="mid">
        {ph === 'wait' && <Loading text="Bersiap... ronde pertama segera dimulai" />}
        {['countdown', 'playing', 'answering'].includes(ph) && ui.hint && <Hint text={ui.hint} />}
        {['countdown', 'playing', 'answering'].includes(ph) && <Wave on={ph === 'playing'} />}
        {ph === 'playing' && <p className="mut">🎵 Dengarkan baik-baik...</p>}
        {ph === 'answering' && left === 0 && <Loading text="Menilai jawaban..." />}
        {ph === 'answering' && left > 0 && (
          <>
            {ui.early && <p className="mut">✅ Semua sudah menjawab!</p>}
            <div className="bar"><i style={{ width: pct + '%' }} /></div>
            {r.spec ? (
              <p className="mut">👀 Kamu penonton · {r.done.length}/{r.active.length} sudah menjawab</p>
            ) : (
              <div className="ansrow">
                <input autoFocus disabled={r.locked} value={r.text} placeholder="Lanjutan liriknya..."
                  onChange={e => r.setText(e.target.value)} onKeyDown={e => e.key === 'Enter' && r.lock()} />
                <button disabled={r.locked || !r.text.trim()} onClick={r.lock}>{r.locked ? '✅' : 'Kirim'}</button>
              </div>
            )}
          </>
        )}
        {ph === 'reveal' && (
          <>
            <small className="mut">{ui.last ? 'Hasil akhir' : 'Ronde berikutnya'} dalam {Math.max(0, Math.ceil((ui.nextAt - r.now) / 1000))}s</small>
            <div className="ans">{ui.answer}</div>
            <div className="rlist">
              {rs.map(x => (
                <div key={x.name} className="rr">
                  <span className="em2">{x.emoji}</span><span className="av">{x.a}</span>
                  <span className="rt"><b>{x.name}</b><small>{x.text || '— tidak menjawab —'}</small></span>
                  <b className="rp">+{x.pts}</b>
                </div>
              ))}
            </div>
          </>
        )}
        {ph === 'end' && <Loading text="Menghitung hasil..." />}
      </div>

      <div className="lbrow">
        {rank.map((p, i) => (
          <div key={p.id} className={'lb' + (p.id === r.myId ? ' me' : '') + (ph === 'answering' && r.done.includes(p.n) ? ' done' : '')}>
            {r.emotes[p.id] && <span key={r.emotes[p.id].k} className="emote">{r.emotes[p.id].e}</span>}
            <span className="av">{p.a}</span>
            <div><b>{p.n}</b><small>{i === 0 && pts(p) > 0 ? '🥇 ' : ''}{pts(p)} poin</small></div>
          </div>
        ))}
      </div>
    </main>
  );
}
