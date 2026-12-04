'use client';
import { useEffect, useState } from 'react';
import { Loading, TagInput } from '../../components/ui';

const fmt = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const parseT = v => String(v).split(':').map(Number).reduce((t, n) => t * 60 + (n || 0), 0);
const clean = s => String(s).replace(/[^\p{L}\p{N}\s]/gu, '').replace(/\s+/g, ' ').trim();
const ytId = v => {
  try { const x = new URL(String(v).trim()); return x.hostname === 'youtu.be' ? x.pathname.slice(1) : x.searchParams.get('v') || ''; }
  catch { return /^[\w-]{11}$/.test(String(v).trim()) ? String(v).trim() : ''; }
};

function Pin({ onSubmit, msg }) {
  const [pin, setPin] = useState('');
  const [shake, setShake] = useState(false);
  useEffect(() => {
    if (pin.length < 6) return;
    onSubmit(pin).then(ok => { if (!ok) { setShake(true); setTimeout(() => { setShake(false); setPin(''); }, 450); } });
  }, [pin]);
  useEffect(() => {
    const k = e => {
      if (/^\d$/.test(e.key)) setPin(p => (p.length < 6 ? p + e.key : p));
      if (e.key === 'Backspace') setPin(p => p.slice(0, -1));
    };
    addEventListener('keydown', k);
    return () => removeEventListener('keydown', k);
  }, []);
  const add = d => setPin(p => (p.length < 6 ? p + d : p));
  return (
    <div className="pinwrap">
      <h2>🔒 Panel Admin</h2>
      <p className="mut">Masukkan PIN 6 digit</p>
      <div className={'dots' + (shake ? ' shake' : '')}>{Array.from({ length: 6 }, (_, i) => <i key={i} className={i < pin.length ? 'on' : ''} />)}</div>
      <div className="keypad">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map(d => <button key={d} onClick={() => add(d)}>{d}</button>)}
        <button className="ghost" onClick={() => setPin('')}>C</button>
        <button onClick={() => add('0')}>0</button>
        <button className="ghost" onClick={() => setPin(p => p.slice(0, -1))}>⌫</button>
      </div>
      <p className="notice" style={{ visibility: msg ? 'visible' : 'hidden' }}>{msg || '-'}</p>
    </div>
  );
}

// Uji klip: 15 detik sebelum sampai 15 detik sesudah detik berhenti
const PreviewBtn = ({ id, sec, open, setOpen }) => (
  <button className="ghost" disabled={!id} onClick={() => (open ? setOpen(null) : setOpen({ k: Math.random(), a: Math.max(0, sec - 15), b: sec + 15 }))}>
    {open ? '⏹ Tutup Video' : '▶ Uji Video REFF'}
  </button>
);
const Preview = ({ id, sec, open, onClose }) => (
  <div className="prev">
    <div className="prevh">
      <span>Pratinjau mulai <b>{fmt(open.a)}</b> → target stop <b>{fmt(sec)}</b> → selesai {fmt(open.b)}</span>
      <button onClick={onClose}>Tutup</button>
    </div>
    <div className="prevf">
      <iframe key={open.k} allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen referrerPolicy="strict-origin-when-cross-origin"
        src={`https://www.youtube.com/embed/${id}?start=${open.a}&end=${open.b}&autoplay=1&rel=0&playsinline=1`} />
    </div>
  </div>
);

function SongCard({ s, call, reload, allCats }) {
  const [yt, setYt] = useState(s.youtube_id);
  const [stop, setStop] = useState(fmt(s.stop_sec));
  const [ans, setAns] = useState(s.answer);
  const [cat, setCat] = useState(s.categories || []);
  const [open, setOpen] = useState(null);
  const [busy, setBusy] = useState(false);
  const id = ytId(yt), sec = parseT(stop);
  const dirty = id !== s.youtube_id || sec !== s.stop_sec || clean(ans) !== s.answer || cat.join() !== (s.categories || []).join();
  const adj = d => setStop(fmt(Math.max(0, sec + d)));
  const save = async checked => {
    setBusy(true);
    const j = await call({ action: 'update', id: s.id, youtube_id: id, stop: sec, answer: ans, categories: cat, ...(checked === undefined ? {} : { checked }) });
    setBusy(false);
    if (j.ok) reload();
  };
  const del = async () => { if (confirm(`Hapus "${s.title}"?`)) { await call({ action: 'delete', id: s.id }); reload(); } };
  return (
    <div className={'scard' + (s.checked ? ' ok' : '')}>
      <div className="sh">
        <div><span className="mut">#{s.id}</span> <b>{s.title}</b><div className="mut">{s.artist} • <span className="orange">Bagian REFF</span></div></div>
        <span className={'badge ' + (s.checked ? 'b-ok' : 'b-warn')}>{s.checked ? '✅ Sudah Dicek' : '⚠️ Belum Dicek'}</span>
      </div>
      <div className="sbox">
        <div className="srow">
          <span>🎬 ID Video YouTube:</span>
          <span className="sctl">
            <input value={yt} onChange={e => setYt(e.target.value)} />
            <a className="sbtn" href={`https://www.youtube.com/watch?v=${id}&t=${Math.max(0, sec - 15)}s`} target="_blank" rel="noreferrer" title="Buka di YouTube">↗</a>
          </span>
        </div>
        <div className="srow">
          <span>⏱ Detik Berhenti REFF:</span>
          <span className="sctl">
            <button onClick={() => adj(-1)}>-1s</button>
            <input className="tin" value={stop} onChange={e => setStop(e.target.value)} />
            <button onClick={() => adj(1)}>+1s</button>
          </span>
        </div>
      </div>
      <label className="lbl">Lirik Kunci REFF (otomatis huruf saja saat disimpan):</label>
      <input className="full" value={ans} onChange={e => setAns(e.target.value)} />
      <div className="mut small">Output bersih: <code>{clean(ans)}</code><span className="right">{id} | {fmt(sec)}</span></div>
      <label className="lbl">🏷 Kategori:</label>
      <TagInput value={cat} onChange={setCat} options={allCats} />
      {open && (
        <Preview id={id} sec={sec} open={open} onClose={() => setOpen(null)} />
      )}
      <div className="sfoot">
        <PreviewBtn id={id} sec={sec} open={open} setOpen={setOpen} />
        <span className="sbtns">
          <button className="ghost" onClick={del}>🗑</button>
          <button disabled={!dirty || busy} onClick={() => save()}>💾 Simpan</button>
          <button className="ghost" disabled={busy} onClick={() => save(!s.checked)}>{s.checked ? '↩ Batal Dicek' : '✓ Tandai Sudah Dicek'}</button>
        </span>
      </div>
    </div>
  );
}

function Sug({ s, act, allCats }) {
  const [stop, setStop] = useState(fmt(s.stop_sec));
  const [ans, setAns] = useState(s.answer);
  const [cat, setCat] = useState(s.categories || []);
  const [t, setT] = useState(null);
  const sec = parseT(stop);
  return (
    <div className="scard">
      <b>{s.title || s.youtube_id}</b> <small className="mut">{s.artist}</small>
      <div className="coderow">
        <input style={{ width: 90, flex: 'none' }} value={stop} onChange={e => setStop(e.target.value)} />
        <input value={ans} onChange={e => setAns(e.target.value)} />
      </div>
      <TagInput value={cat} onChange={setCat} options={allCats} />
      {t && <Preview id={s.youtube_id} sec={sec} open={t} onClose={() => setT(null)} />}
      <div className="sfoot">
        <PreviewBtn id={s.youtube_id} sec={sec} open={t} setOpen={setT} />
        <span className="sbtns">
          <button onClick={() => act('sug_accept', s.id, sec, ans, cat)}>✅ Terima</button>
          <button className="danger" onClick={() => act('sug_reject', s.id)}>❌ Tolak</button>
        </span>
      </div>
    </div>
  );
}

export default function Admin() {
  const [pw, setPw] = useState(null);
  const [songs, setSongs] = useState(null);
  const [sugs, setSugs] = useState([]);
  const [msg, setMsg] = useState('');
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState('all');
  const [text, setText] = useState('');

  const [busy, setBusy] = useState(0); // jumlah request admin yang sedang berjalan
  const call = async (b, pin = pw) => {
    setBusy(n => n + 1);
    try {
      const r = await fetch('/api/admin', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password: pin, ...b }) });
      const j = await r.json();
      if (j.error) setMsg(j.error);
      return j;
    } finally { setBusy(n => n - 1); }
  };
  const wait = busy > 0 && <div className="modal"><div className="sheet"><Loading text="Memproses..." /></div></div>;
  const load = async pin => {
    const j = await call({ action: 'list' }, pin);
    if (!j.songs) return false;
    setSongs(j.songs); setPw(pin); setMsg('');
    const k = await call({ action: 'sug_list' }, pin);
    if (k.sugs) setSugs(k.sugs);
    return true;
  };
  const reload = () => load(pw);
  const act = async (action, id, stop, answer, categories) => { const j = await call({ action, id, stop, answer, categories }); if (j.ok) reload(); };
  const add = async () => {
    setMsg('Memproses...');
    const j = await call({ action: 'add', text });
    if (j.error) return;
    setMsg(`Masuk: ${j.added}` + (j.errors.length ? `\nGagal (tetap di kotak, perbaiki lalu Tambah lagi):\n${j.errors.join('\n')}` : ''));
    setText(j.failed.join('\n'));
    if (j.added) reload();
  };

  if (!songs) return <><Pin onSubmit={load} msg={msg} />{wait}</>;

  const nOk = songs.filter(s => s.checked).length;
  const allCats = [...new Set(songs.flatMap(s => s.categories || []))].sort();
  const list = songs.filter(s =>
    (filter === 'all' || (filter === 'ok') === !!s.checked) &&
    (!q || `${s.title} ${s.artist} ${s.youtube_id} ${s.answer} ${(s.categories || []).join(' ')}`.toLowerCase().includes(q.toLowerCase())));

  return (
    <div className="admin">
      <div className="card">
        <div className="ahead">
          <div>
            <h2 style={{ margin: 0 }}>Panel Admin · Kalibrasi Lagu REFF</h2>
            <p className="mut">Uji waktu berhenti REFF, ganti ID YouTube (boleh tempel link), atau koreksi lirik kunci. Tekan <b>Simpan</b> atau <b>Tandai Sudah Dicek</b> untuk menyimpan.</p>
          </div>
          <input placeholder="Cari judul, artis, ID, atau lirik..." value={q} onChange={e => setQ(e.target.value)} />
        </div>
        <div className="filters">
          <button className={'fpill' + (filter === 'all' ? ' on' : '')} onClick={() => setFilter('all')}>Semua ({songs.length})</button>
          <button className={'fpill' + (filter === 'todo' ? ' on' : '')} onClick={() => setFilter('todo')}>⚠️ Belum Dicek ({songs.length - nOk})</button>
          <button className={'fpill' + (filter === 'ok' ? ' on' : '')} onClick={() => setFilter('ok')}>✅ Sudah Dicek ({nOk})</button>
          <span className="mut right">Menampilkan <b>{list.length}</b> lagu</span>
        </div>
      </div>
      {msg && <p className="notice" style={{ whiteSpace: 'pre-wrap' }}>{msg}</p>}

      {sugs.length > 0 && (
        <>
          <h3>💡 Usulan pemain ({sugs.length})</h3>
          <div className="sgrid">{sugs.map(s => <Sug key={s.id} s={s} act={act} allCats={allCats} />)}</div>
        </>
      )}

      <details className="card">
        <summary><b>➕ Tambah lagu</b> (banyak sekaligus)</summary>
        <p className="mut">Satu lagu per baris: <code>link detik-berhenti lirik lanjutan #kategori</code>. Kategori opsional, boleh lebih dari satu: <code>#pop #90an</code> atau <code>#pop, lagu galau</code>. Judul dan artis otomatis. Lagu baru belum bisa dimainkan sampai ditandai <b>Sudah Dicek</b>.</p>
        <textarea rows={6} style={{ width: '100%', padding: 8, border: '1px solid var(--line)', borderRadius: 12 }}
          placeholder={'https://youtu.be/ID1 1:05 lirik lanjutan lagu pertama #pop #90an\nhttps://youtu.be/ID2 0:48 lirik lanjutan lagu kedua #lagu galau'}
          value={text} onChange={e => setText(e.target.value)} />
        <button onClick={add} disabled={!text.trim()}>Tambah semua</button>
      </details>

      <div className="sgrid">
        {list.map(s => <SongCard key={`${s.id}-${s.youtube_id}-${s.stop_sec}-${s.answer}-${s.checked}-${(s.categories || []).join()}`} s={s} call={call} reload={reload} allCats={allCats} />)}
      </div>
      {wait}
    </div>
  );
}
