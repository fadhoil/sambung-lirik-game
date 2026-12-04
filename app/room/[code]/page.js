'use client';
import { useEffect, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { useRoom } from '../../../lib/room';
import { HowTo, Loading, Modal, QrIcon } from '../../../components/ui';

const Pills = ({ opts, val, on, fmt = x => x }) => (
  <div className="pills2">
    {opts.map(o => <button key={o} className={'pk' + (o === val ? ' on' : '')} disabled={!on} onClick={() => on(o)}>{fmt(o)}</button>)}
  </div>
);

export default function Lobby() {
  const r = useRoom();
  const [how, setHow] = useState(false);
  const [qr, setQr] = useState(false);
  const [share, setShare] = useState(false);
  const [cl, setCl] = useState(null); // { total, cats: [[nama, jumlah]] } lagu yang sudah dicek admin
  useEffect(() => {
    if (!sessionStorage['howto-' + r.code]) { sessionStorage['howto-' + r.code] = '1'; setHow(true); }
    fetch('/api/round', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'cats' }) })
      .then(x => x.json()).then(j => j.cats && setCl(j)).catch(() => {});
  }, []);
  const cn = Object.fromEntries(cl?.cats || []);
  const nCat = !cl ? undefined : r.cfg.cat ? cn[r.cfg.cat] || 0 : cl.total;

  const url = `${location.origin}/room/${r.code}`;
  const text = `Ayo main Sambung Lirik! Kode room: ${r.code}`;
  const invite = async () => {
    if (navigator.share) { try { await navigator.share({ title: 'Sambung Lirik', text, url }); } catch {} } else setShare(true);
  };
  const copy = s => navigator.clipboard?.writeText(s);
  const noHost = r.hostId == null && r.tvRoom;

  return (
    <main>
      <div className="toprow">
        <button className="ghost" onClick={() => (!r.isHost || confirm('Bubarkan room untuk semua pemain?')) && r.leave()}>🚪 Keluar</button>
      </div>

      <div className="card codecard">
        <small className="mut">KODE ROOM</small>
        <div className="code">{r.code}</div>
        <button onClick={invite}>📨 Undang</button>
        <button className="ghost iconbtn" onClick={() => setQr(true)}><QrIcon size={18} />&nbsp;Tampilkan QR</button>
      </div>

      <div className="sechead">
        <b>Pemain ({r.active.length}/16)</b>
        <button className="ghost sm" disabled={r.gameOn} onClick={r.toggleSpec}>👀 {r.spec ? 'Jadi Pemain' : 'Jadi Penonton'}</button>
      </div>
      {!r.synced && <Loading text="Menghubungkan ke room..." />}
      <div className="grid2">
        {r.active.map(p => (
          <div key={p.id} className={'pcard' + (p.ready === true ? ' ok' : p.ready === false ? ' no' : '') + (p.id === r.myId ? ' me' : '')}>
            {r.emotes[p.id] && <span key={r.emotes[p.id].k} className="emote">{r.emotes[p.id].e}</span>}
            <span className="av">{p.a}</span>
            <div><b>{p.n}</b>{p.id === r.myId ? ' (kamu)' : ''}<br /><small className="mut">{p.id === r.hostId ? '👑 host' : 'pemain'} · online</small></div>
            {r.isHost && p.id !== r.myId && <button className="x" onClick={() => r.kick(p.id)}>✕</button>}
          </div>
        ))}
      </div>
      {r.specs.length > 0 && <p className="mut">👀 Penonton: {r.specs.map(p => `${p.a} ${p.n}${p.id === r.hostId ? ' 👑' : ''}`).join(', ')}</p>}

      <div className="card set"><b>Kategori lagu 🏷</b>
        {cl ? (
          <Pills opts={['', ...cl.cats.map(c => c[0])]} val={r.cfg.cat || ''} fmt={c => (c ? `${c} (${cn[c]})` : `🎲 Acak (${cl.total})`)}
            on={r.isHost && (v => r.setCfg({ ...r.cfg, cat: v }))} />
        ) : <Loading />}
        {nCat !== undefined && nCat < r.cfg.rounds && <small className="mut">Hanya ada {nCat} lagu, jadi main {nCat} ronde.</small>}
      </div>
      <div className="setgrid">
        <div className="card set"><b>Waktu menebak ⏱</b>
          <Pills opts={[10, 15, 20, 30]} val={r.cfg.answerSec} fmt={x => x + 's'} on={r.isHost && (v => r.setCfg({ ...r.cfg, answerSec: v }))} />
        </div>
        <div className="card set"><b>Ronde 🔁</b>
          <Pills opts={[3, 5, 7, 10, 15]} val={r.cfg.rounds} on={r.isHost && (v => r.setCfg({ ...r.cfg, rounds: v }))} />
        </div>
      </div>

      <div className="card tvrow">
        📺 Layar TV: <b>{location.host}/t/{r.code}</b> {r.tvUp && '✅'} <button className="ghost sm" onClick={() => copy(`${location.origin}/t/${r.code}`)}>Salin</button>
      </div>

      {r.rcSent !== null && <p className="notice">📣 Ready check dikirim ke {r.rcSent} pemain{r.rcSent === 0 ? ' (belum ada pemain yang ikut main, penonton tidak dicek)' : ''}</p>}
      <div className="actions">
        {r.isHost && <button className="ghost" onClick={r.startRc}>✅ Ready Check</button>}
        <button className="ghost" onClick={() => setHow(true)}>📖 Cara Bermain</button>
      </div>
      {r.isHost ? (
        <>
          <button className="big-btn" disabled={!r.canStart || nCat === 0} onClick={() => r.start(nCat)}>🚀 Mulai Main</button>
          {!r.canStart && <p className="mut">{r.active.length < 2 ? 'Minimal 2 pemain yang ikut main (penonton tidak dihitung).' : 'Semua pemain harus Siap. Jalankan Ready Check.'}</p>}
        </>
      ) : noHost ? (
        <button className="big-btn" onClick={r.claimHost}>👑 Jadi Host</button>
      ) : <p className="mut">Menunggu host memulai...</p>}

      {how && <HowTo onClose={() => setHow(false)} />}
      {qr && (
        <Modal onClose={() => setQr(false)}>
          <h3>Scan untuk gabung</h3>
          <QRCodeSVG value={url} size={220} />
          <div className="code" style={{ fontSize: 26 }}>{r.code}</div>
          <button onClick={() => setQr(false)}>Tutup</button>
        </Modal>
      )}
      {share && (
        <Modal onClose={() => setShare(false)}>
          <h3>Undang teman</h3>
          <a className="pill" href={`https://wa.me/?text=${encodeURIComponent(text + ' ' + url)}`} target="_blank" rel="noreferrer">💬 WhatsApp</a>
          <button className="ghost" onClick={() => copy(url)}>🔗 Salin link</button>
          <p className="mut">{url}</p>
        </Modal>
      )}
    </main>
  );
}
