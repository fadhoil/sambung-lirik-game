'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AvatarRow, HowTo, QrIcon, Scanner } from '../components/ui';

const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const newCode = () => Array.from({ length: 5 }, () => A[Math.floor(Math.random() * A.length)]).join('');
const parseCode = t => {
  const s = String(t);
  const m = s.match(/\/room\/([A-Za-z0-9]{5})/) || s.trim().toUpperCase().match(/^([A-Z0-9]{5})$/);
  return m?.[1].toUpperCase();
};
// TV / laptop / desktop: UA smart TV, atau layar lebar dengan mouse
const isBigScreen = () =>
  /SmartTV|Tizen|Web0S|WebOS|NetCast|BRAVIA|HbbTV|AppleTV|CrKey|GoogleTV|Android TV|AFT/i.test(navigator.userAgent) ||
  (innerWidth >= 1000 && matchMedia('(pointer:fine)').matches);

export default function Home() {
  const router = useRouter();
  const [name, setName] = useState(''); // diisi dari nama tersimpan di perangkat
  const [av, setAv] = useState('🦊');
  const [tab, setTab] = useState('buat');
  const [code, setCode] = useState('');
  const [how, setHow] = useState(false);
  const [scan, setScan] = useState(false);
  const [tvAsk, setTvAsk] = useState(false);
  const [note, setNote] = useState('');
  useEffect(() => {
    setAv(localStorage.avatar || '🦊'); setName(localStorage.name || '');
    setNote(sessionStorage.notice || ''); sessionStorage.removeItem('notice');
    if (isBigScreen()) setTvAsk(true);
  }, []);

  const go = (c, host) => {
    if (!name.trim()) return alert('Isi nama dulu');
    sessionStorage.name = name.trim(); localStorage.name = name.trim(); localStorage.avatar = av;
    if (host) sessionStorage['host-' + c] = Date.now(); // pembuat room dari HP otomatis jadi host
    router.push('/room/' + c);
  };
  const createTv = () => { // room mode TV: langsung tampil QR + kode, host dipilih pemain pertama
    const c = newCode();
    sessionStorage['tvmk-' + c] = '1'; sessionStorage['tvauto-' + c] = '1';
    router.push(`/room/${c}/tv`);
  };

  return (
    <main>
      <img src="/logo.png" alt="Sambung Lirik" className="logo" />
      <div className="pills"><span className="pill">2–16 pemain</span></div>
      <div className="pills">
        <Link href="/usul" className="pill">💡 Usulkan Lagu</Link>
        <button className="pill" onClick={() => setHow(true)}>📖 Cara Bermain</button>
      </div>
      {note && <p className="notice">{note}</p>}
      <div className="card left">
        <label className="lbl">Avatar</label>
        <AvatarRow value={av} onChange={setAv} />
        <label className="lbl">Nama kamu</label>
        <input className="full" placeholder="mis. Budi" maxLength={20} value={name} onChange={e => setName(e.target.value)} />
        <div className="seg">
          <button className={tab === 'buat' ? 'on' : ''} onClick={() => setTab('buat')}>Buat Room</button>
          <button className={tab === 'gabung' ? 'on' : ''} onClick={() => setTab('gabung')}>Gabung Room</button>
        </div>
        {tab === 'gabung' && (
          <div className="coderow">
            <input placeholder="Kode room" maxLength={5} value={code} onChange={e => setCode(e.target.value.toUpperCase())} />
            <button className="ghost iconbtn" aria-label="Scan QR" onClick={() => setScan(true)}><QrIcon size={22} /></button>
          </div>
        )}
        <button className="big-btn" disabled={tab === 'gabung' && code.length !== 5} onClick={() => (tab === 'buat' ? go(newCode(), true) : go(code))}>
          {tab === 'buat' ? 'Buat & Masuk' : 'Gabung'}
        </button>
      </div>
      {how && <HowTo onClose={() => setHow(false)} />}
      {scan && <Scanner onClose={() => setScan(false)} onCode={t => { const c = parseCode(t); if (c) { setScan(false); go(c); } }} />}
      {tvAsk && (
        <div className="modal">
          <div className="sheet">
            <h3>📺 Pakai TV / laptop?</h3>
            <p className="mut">Buat room sebagai layar TV: QR dan kode room tampil di layar, pemain bergabung dari HP.</p>
            <button onClick={createTv}>📺 Buat Room</button>
            <button className="ghost" onClick={() => setTvAsk(false)}>Nanti Saja</button>
          </div>
        </div>
      )}
    </main>
  );
}
