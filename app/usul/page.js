'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { TagInput } from '../../components/ui';

const fmt = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const parseT = v => String(v).split(':').map(Number).reduce((t, n) => t * 60 + (n || 0), 0);
const api = b => fetch('/api/suggest', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) }).then(r => r.json());

export default function Usul() {
  const [q, setQ] = useState('');
  const [items, setItems] = useState([]);
  const [pick, setPick] = useState(null);
  const [stop, setStop] = useState('');
  const [ans, setAns] = useState('');
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState('');
  const [cat, setCat] = useState([]);
  const [allCats, setAllCats] = useState([]);
  const pl = useRef();
  useEffect(() => {
    fetch('/api/round', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'cats' }) })
      .then(r => r.json()).then(j => setAllCats((j.cats || []).map(c => c[0]))).catch(() => {});
  }, []);

  const search = async () => {
    setBusy('search'); setMsg('');
    const j = await api({ action: 'search', q });
    setBusy('');
    if (j.error) return setMsg(j.error);
    setItems(j.items); setPick(null);
  };

  function choose(v) {
    setPick(v); setStop(''); setAns(''); setCat([]); setMsg('');
    const make = () => { pl.current = new window.YT.Player('sp', { width: '100%', height: '100%', videoId: v.id, playerVars: { playsinline: 1 } }); };
    setTimeout(() => {
      if (window.YT?.Player) return make();
      window.onYouTubeIframeAPIReady = make;
      const s = document.createElement('script');
      s.src = 'https://www.youtube.com/iframe_api';
      document.head.appendChild(s);
    }, 0);
  }

  const guess = async t => {
    if (t < 7) return setMsg('Detik minimal 0:07');
    setBusy('guess'); setMsg('');
    const j = await api({ action: 'guess', id: pick.id, stop: t });
    setBusy('');
    if (j.lyric) setAns(j.lyric); else setMsg('AI belum menemukan lirik, ketik sendiri ya.');
  };
  const grab = () => { const t = Math.floor(pl.current?.getCurrentTime?.() || 0); setStop(fmt(t)); guess(t); };
  const submit = async () => {
    const j = await api({ action: 'submit', id: pick.id, title: pick.title, artist: pick.channel, stop: parseT(stop), answer: ans, categories: cat });
    if (j.error) return setMsg(j.error);
    setMsg('Terima kasih! Usulanmu masuk antrian admin 🎉');
    setPick(null); setItems([]); setQ('');
  };

  return (
    <main style={{ maxWidth: 560 }}>
      <div className="toprow"><Link href="/" className="pill">← Kembali</Link></div>
      <h2>💡 Usulkan lagu</h2>
      <p className="mut">Cari lagu, putar videonya, jeda sebelum baris yang mau ditebak, lalu kirim.</p>

      <div className="card">
        <div className="coderow">
          <input placeholder="Cari judul lagu / artis" value={q} onChange={e => setQ(e.target.value)} onKeyDown={e => e.key === 'Enter' && search()} />
          <button onClick={search} disabled={!q.trim() || busy === 'search'}>{busy === 'search' ? '...' : '🔍 Cari'}</button>
        </div>
        {items.length > 0 && (
          <div className="vgrid">
            {items.map(v => (
              <div key={v.id} className={'vcard' + (pick?.id === v.id ? ' on' : '')} onClick={() => choose(v)}>
                {v.thumb && <img src={v.thumb} alt="" />}
                <div><span className="vt">{v.title}</span><small className="mut">{v.channel}</small></div>
              </div>
            ))}
          </div>
        )}
      </div>

      {pick && (
        <div className="card">
          <b className="vt">{pick.title}</b>
          <div key={pick.id} className="vplayer"><div id="sp" /></div>
          <p className="mut">1. Putar videonya (ketuk video). 2. Jeda tepat sebelum baris yang mau ditebak. 3. Tekan tombol di bawah.</p>
          <button className="big-btn" style={{ marginTop: 0 }} onClick={grab}>📍 Ambil detik sekarang</button>
          <div className="coderow" style={{ marginTop: 10 }}>
            <input placeholder="Detik (1:05)" style={{ maxWidth: 120 }} value={stop} onChange={e => setStop(e.target.value)} />
            <button className="ghost" onClick={() => guess(parseT(stop))} disabled={!stop || busy === 'guess'}>{busy === 'guess' ? 'AI mendengarkan...' : '✨ Saran lirik AI'}</button>
          </div>
          <input className="full" style={{ marginTop: 10 }} placeholder="Lirik lanjutan (jawaban)" value={ans} onChange={e => setAns(e.target.value)} />
          <TagInput value={cat} onChange={setCat} options={allCats} />
          <button className="big-btn" disabled={!stop || !ans.trim()} onClick={submit}>Kirim usulan</button>
        </div>
      )}
      {msg && <p className="notice" style={{ whiteSpace: 'pre-wrap' }}>{msg}</p>}
    </main>
  );
}
