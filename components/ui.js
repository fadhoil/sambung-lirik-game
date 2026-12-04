'use client';
import { useEffect, useState } from 'react';
import { AVATARS, EMOTES, cats } from '../lib/data';

export function Modal({ onClose, children }) {
  return (
    <div className="modal" onClick={onClose}>
      <div className="sheet" onClick={e => e.stopPropagation()}>{children}</div>
    </div>
  );
}

export function HowTo({ onClose }) {
  return (
    <Modal onClose={onClose}>
      <h3>📖 Cara bermain</h3>
      <ol className="how">
        <li>Lagu diputar 30 detik lalu berhenti tepat sebelum satu baris lirik, ikut bernyanyi dulu!</li>
        <li>Lihat <b>hint</b> (huruf awal tiap kata), ketik lanjutan liriknya, lalu tekan <b>Kirim</b> untuk mengunci jawaban.</li>
        <li>Jawab lebih cepat = poin lebih tinggi. Typo kecil dikurangi sedikit, jawaban jauh meleset tidak dapat poin. Yang pertama menjawab 100% tepat dapat 100 poin. Skor tertinggi menang.</li>
        <li>Mau cuma nonton? Pilih <b>Jadi Penonton</b> di lobby.</li>
      </ol>
      <button onClick={onClose}>Mengerti 👍</button>
    </Modal>
  );
}

export const AvatarRow = ({ value, onChange }) => (
  <div className="avrow">
    {AVATARS.map(a => <button key={a} className={a === value ? 'on' : ''} onClick={() => onChange(a)}>{a}</button>)}
  </div>
);

export function Profile({ onDone }) {
  const [name, setName] = useState('');
  const [av, setAv] = useState(() => (typeof localStorage !== 'undefined' && localStorage.avatar) || '🦊');
  const ok = () => name.trim() && onDone(name.trim(), av);
  return (
    <div className="modal">
      <div className="sheet left">
        <img src="/logo.png" alt="Sambung Lirik" className="logo" style={{ width: 170 }} />
        <h3 style={{ textAlign: 'center' }}>Isi namamu dulu</h3>
        <label className="lbl">Avatar</label>
        <AvatarRow value={av} onChange={setAv} />
        <label className="lbl">Nama kamu</label>
        <input className="full" autoFocus placeholder="mis. Budi" maxLength={20} value={name}
          onChange={e => setName(e.target.value)} onKeyDown={e => e.key === 'Enter' && ok()} />
        <button className="big-btn" disabled={!name.trim()} onClick={ok}>Masuk ke room</button>
      </div>
    </div>
  );
}

export const QrIcon = ({ size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" />
    <path d="M14 14h3v3h-3zM20 14v.01M14 20h3M20 17v4" />
  </svg>
);

// "K _ _ _   C _ _ _ _" -> kotak per huruf, kata dipisah jarak
export const Hint = ({ text }) => (
  <div className="hintbox">
    {text.split('   ').map((w, i) => (
      <span key={i} className="hw">{w.split(' ').map((c, j) => <i key={j} className={c === '_' ? 'b' : ''}>{c === '_' ? '' : c}</i>)}</span>
    ))}
  </div>
);

export const EmoteBar = ({ onPick }) => (
  <div className="emotebar">{EMOTES.map(e => <button key={e} className="em" onClick={() => onPick(e)}>{e}</button>)}</div>
);

// Scan QR room lewat kamera
export function Scanner({ onCode, onClose }) {
  const [err, setErr] = useState('');
  useEffect(() => {
    let q, dead = false;
    (async () => {
      try {
        const { Html5Qrcode } = await import('html5-qrcode');
        q = new Html5Qrcode('qr-reader');
        await q.start({ facingMode: 'environment' }, { fps: 10, qrbox: 220 }, t => { if (!dead) { dead = true; onCode(t); } });
      } catch { setErr('Kamera tidak bisa dibuka. Izinkan akses kamera, atau ketik kode room.'); }
    })();
    return () => {
      dead = true;
      try { Promise.resolve(q?.stop()).then(() => q?.clear()).catch(() => {}); } catch {}
    };
  }, []);
  return (
    <Modal onClose={onClose}>
      <h3>📷 Scan QR room</h3>
      <div id="qr-reader" style={{ width: '100%' }} />
      <p className="mut">{err}</p>
      <button className="ghost" onClick={onClose}>Tutup</button>
    </Modal>
  );
}

// Kategori sebagai chip: ketik lalu koma/Enter, klik ✕ untuk hapus, klik saran untuk menambah
export function TagInput({ value, onChange, options = [] }) {
  const [t, setT] = useState('');
  const add = s => { onChange(cats([...value, ...s.split(',')])); setT(''); };
  const opts = options.filter(o => !value.includes(o) && o.includes(t.trim().toLowerCase())).slice(0, 12);
  return (
    <div className="tags">
      {value.map(c => <span key={c} className="tag">{c}<button type="button" aria-label={'Hapus ' + c} onClick={() => onChange(value.filter(x => x !== c))}>✕</button></span>)}
      <input value={t} placeholder="Kategori (pisahkan koma)" onBlur={() => t.trim() && add(t)}
        onChange={e => (e.target.value.includes(',') ? add(e.target.value) : setT(e.target.value))}
        onKeyDown={e => {
          if (e.key === 'Enter' && t.trim()) { e.preventDefault(); add(t); }
          if (e.key === 'Backspace' && !t && value.length) onChange(value.slice(0, -1));
        }} />
      {opts.length > 0 && <div className="tagopts">{opts.map(o => <button type="button" key={o} className="tag opt" onMouseDown={e => e.preventDefault()} onClick={() => onChange(cats([...value, o]))}>+ {o}</button>)}</div>}
    </div>
  );
}

export const Loading = ({ text }) => (
  <div className="loading" role="status"><span className="spin" />{text && <span className="mut">{text}</span>}</div>
);

export const Wave = ({ on }) => (
  <div className={'wave' + (on ? ' on' : '')}>
    {Array.from({ length: 24 }, (_, i) => <span key={i} style={{ animationDelay: ((i * 0.11) % 0.7) + 's', animationDuration: 0.35 + (i % 5) * 0.12 + 's' }} />)}
  </div>
);
