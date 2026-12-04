'use client';
import { useEffect, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { useRoom } from '../../../../lib/room';
import { Hint, Wave } from '../../../../components/ui';
import { buildResults } from '../../../../lib/data';

export default function TV() {
  const r = useRoom();
  const { ui } = r;
  const [on, setOn] = useState(false);
  // dibuat dari beranda TV: langsung aktif tanpa menekan tombol
  useEffect(() => { if (sessionStorage['tvauto-' + r.code]) setOn(true); }, []);
  useEffect(() => {
    if (!on) return;
    r.mountPlayer();
    return r.unmountPlayer;
  }, [on]);

  if (!on)
    return (
      <main className="tvboot">
        <img src="/logo.png" alt="Sambung Lirik" className="logo" />
        <h2>Layar TV · Room {r.code}</h2>
        <p className="mut">Layar ini hanya menampilkan permainan, bukan pemain.</p>
        <button onClick={() => setOn(true)}>📺 Aktifkan layar TV</button>
      </main>
    );

  const lobby = !(r.gameOn || r.players.some(p => p.g));
  const ph = ui.phase === 'lobby' ? 'wait' : ui.phase;
  const left = ui.until ? Math.max(0, Math.ceil((ui.until - r.now) / 1000)) : 0;
  const cd = ui.startAt ? Math.min(3, Math.max(1, Math.ceil((ui.startAt - r.now) / 1000))) : 0;
  const pts = p => r.totals[p.n] ?? 0;
  const rank = [...r.active].sort((a, b) => pts(b) - pts(a));
  const rs = ph === 'reveal' ? buildResults(ui.results, r.active) : [];

  return (
    <main className="tvgrid">
      <section className="tvmain">
        <img className="gtitle" src="/logo-wide.png" alt="Sambung Lirik" />
        <div className="hdr">
          <span className="pill">Room {r.code}</span>
          {ui.n && !lobby && <span className="pill">Ronde {ui.n}/{ui.total}</span>}
        </div>
        <div className={'video' + (lobby ? ' hid' : '')} data-gp>
          {ph === 'countdown' && <div key={cd} className="ov cd">{cd}</div>}
          {ph === 'answering' && <div className="ov">{left}</div>}
        </div>
        {lobby ? (
          <div className="card tvlobby">
            <QRCodeSVG value={`${location.origin}/room/${r.code}`} size={240} />
            <div className="code">{r.code}</div>
            <p>Scan QR atau buka <b>{location.host}/room/{r.code}</b> untuk gabung</p>
            <p className="mut">{r.hostId ? '👑 Host: ' + (r.active.find(p => p.id === r.hostId)?.n || '') : r.tvRoom ? 'Menunggu pemain pertama menjadi host...' : ''}</p>
          </div>
        ) : (
          <div className="tvinfo">
            {['countdown', 'playing', 'answering'].includes(ph) && ui.hint && <Hint text={ui.hint} />}
            {['countdown', 'playing', 'answering'].includes(ph) && <Wave on={ph === 'playing'} />}
            {ph === 'playing' && <p className="mut">🎵 Dengarkan baik-baik...</p>}
            {ph === 'answering' && <p className="mut">{r.done.length}/{r.active.length} pemain sudah menjawab</p>}
            {ph === 'reveal' && (
              <>
                <div className="ans">{ui.answer}</div>
                <div className="rlist tvres">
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
            {ph === 'end' && <h1>🏆 {rank[0]?.n || '-'} menang!</h1>}
          </div>
        )}
      </section>
      <aside className="tvlb">
        <h3>🏆 Papan skor</h3>
        {rank.map((p, i) => (
          <div key={p.id} className={'tvrow2' + (ph === 'answering' && r.done.includes(p.n) ? ' done' : '')}>
            {r.emotes[p.id] && <span key={r.emotes[p.id].k} className="emote">{r.emotes[p.id].e}</span>}
            <span>{i + 1}.</span><span className="av">{p.a}</span><b>{p.n}</b><span className="pts">{pts(p)}</span>
          </div>
        ))}
        {r.specs.length > 0 && <p className="mut">👀 {r.specs.length} penonton</p>}
      </aside>
    </main>
  );
}
