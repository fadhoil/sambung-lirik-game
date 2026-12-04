'use client';
import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { useParams, usePathname, useRouter } from 'next/navigation';
import { supabase } from './supabase';
import { sfx, tone } from './sfx';
import { BGM_ID, BGM_START, RC_MS, REVEAL_MS } from './data';
import { EmoteBar, Loading, Profile } from '../components/ui';

const Ctx = createContext(null);
export const useRoom = () => useContext(Ctx);

const api = b => fetch('/api/round', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) }).then(r => r.json());
const order = (a, b) => a.at - b.at || (a.id < b.id ? -1 : 1);
const loadYT = () => new Promise(res => {
  if (window.YT?.Player) return res(window.YT);
  const prev = window.onYouTubeIframeAPIReady;
  window.onYouTubeIframeAPIReady = () => { prev?.(); res(window.YT); };
  if (!document.getElementById('yt-api')) {
    const s = document.createElement('script');
    s.id = 'yt-api'; s.src = 'https://www.youtube.com/iframe_api';
    document.head.appendChild(s);
  }
});

// Satu koneksi room untuk semua halaman (lobby, permainan, hasil, TV). Tidak putus saat pindah halaman.
export default function RoomProvider({ children }) {
  const { code } = useParams();
  const router = useRouter();
  const isTv = usePathname().endsWith('/tv');
  const [me, setMe] = useState(undefined); // undefined = memuat, null = perlu isi nama
  const [players, setPlayers] = useState([]); // semua di presence (termasuk TV), urut masuk
  const [synced, setSynced] = useState(false);
  const [cfg, setCfg] = useState({ rounds: 5, answerSec: 10, cat: '' }); // cat '' = acak semua kategori
  const [ui, setUi] = useState({ phase: 'lobby' });
  const [totals, setTotals] = useState({});
  const [text, setTextS] = useState('');
  const [locked, setLocked] = useState(false);
  const [done, setDone] = useState([]);
  const [emotes, setEmotes] = useState({});
  const [ready, setReady] = useState(null);
  const [spec, setSpec] = useState(false);
  const [gameOn, setGameOn] = useState(false);
  const [rc, setRc] = useState(null);
  const [claim, setClaim] = useState(null); // waktu aku mengklaim host
  const [declined, setDeclined] = useState(false);
  const [result, setResult] = useState(null);
  const [again, setAgain] = useState([]);
  const [outs, setOuts] = useState([]);
  const [now, setNow] = useState(Date.now());
  const [needTap, setNeedTap] = useState(false); // iPhone: pemain harus mengetuk video sekali
  const [rcSent, setRcSent] = useState(null); // jumlah pemain yang dikirimi ready check
  const ch = useRef(), yt = useRef(), ytq = useRef([]), onMsg = useRef(), bgm = useRef();
  const idRef = useRef({}), metaRef = useRef({}), sub = useRef(false), joined = useRef(false), wasHost = useRef(false), mk = useRef(false);
  const gen = useRef(0), emoteAt = useRef(0), readyRef = useRef(null), phaseRef = useRef('lobby'), needTapRef = useRef(false), isIOS = useRef(false);
  const answers = useRef([]), roundN = useRef(0), textRef = useRef(''), totalsRef = useRef({}), cfgRef = useRef(cfg);
  const lockedRef = useRef(false), stopRef = useRef(0), ansStart = useRef(0);
  const gpRef = useRef(), rcRef = useRef(null), readyFn = useRef();
  const scoreRef = useRef(), earlyRef = useRef(false), doneRef = useRef([]);
  const pre = useRef(null), stopT = useRef(); // pre = detik awal klip yang sedang dimuat diam-diam

  const mine = { n: me?.name, a: me?.a, ready, s: spec, g: gameOn, h: claim != null, ha: claim };
  const real = players.filter(p => !p.tv).map(p => (p.id === idRef.current.id ? { ...p, ...mine } : p));
  const active = real.filter(p => !p.s);
  const specs = real.filter(p => p.s);
  const tvRoom = players.some(p => p.tv && p.mk); // room dibuat dari TV: host dipilih lewat klaim
  const tvUp = players.some(p => p.tv);
  const myId = idRef.current.id;
  const claimed = real.filter(p => p.h).sort((a, b) => a.ha - b.ha || (a.id < b.id ? -1 : 1));
  const hostId = claimed[0]?.id ?? (tvRoom ? null : (active[0] ?? real[0])?.id ?? null); // satu host saja per room
  const isHost = !isTv && hostId === myId; // host tetap host walau jadi penonton
  const canStart = isHost && active.length >= 2 && active.every(p => p.ready === true);
  const name = me?.name;
  readyRef.current = ready;
  phaseRef.current = ui.phase;
  rcRef.current = rc;
  metaRef.current = isTv
    ? { n: 'TV', a: '📺', ...idRef.current, tv: true, mk: mk.current, ts: Date.now() }
    : { n: me?.name, a: me?.a, ...idRef.current, ready, s: spec, g: gameOn, h: claim != null, ha: claim, ts: Date.now() };

  useEffect(() => {
    const k = 'ml-' + code;
    let s;
    try { s = JSON.parse(sessionStorage[k]); } catch {}
    if (!s?.id) { s = { id: Math.random().toString(36).slice(2), at: Date.now() }; sessionStorage[k] = JSON.stringify(s); }
    idRef.current = s;
    mk.current = sessionStorage['tvmk-' + code] === '1';
    const hf = +sessionStorage['host-' + code];
    if (hf) setClaim(hf);
    try { const r = JSON.parse(sessionStorage['res-' + code]); if (r) setResult(r); } catch {}
    try { const t = JSON.parse(sessionStorage['tot-' + code]); if (t) { totalsRef.current = t; setTotals(t); } } catch {} // skor tetap ada setelah refresh
    const nm = sessionStorage.name || localStorage.name; // sessionStorage = nama setelah diberi angka (kembar), localStorage = nama tersimpan
    const who = isTv ? { name: 'TV', a: '📺' } : nm ? { name: nm, a: localStorage.avatar || '🦊' } : null;
    api({ action: 'status', code }).then(j => { // room yang sudah dibubarkan tidak bisa dimasuki lagi
      if (j.closed) { sessionStorage.notice = 'Room sudah dibubarkan atau berakhir'; router.replace('/'); } else setMe(who);
    }).catch(() => setMe(who));
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => { clearInterval(t); try { bgm.current?.destroy(); } catch {} };
  }, []);

  useEffect(() => {
    if (!me) return;
    const c = supabase.channel('room:' + code, { config: { broadcast: { self: true }, presence: { key: idRef.current.id } } });
    ch.current = c;
    c.on('presence', { event: 'sync' }, () => {
      const list = Object.values(c.presenceState())
        .map(v => v.reduce((a, b) => ((b.ts || 0) >= (a.ts || 0) ? b : a))) // meta terbaru
        .filter(p => p?.id).sort(order);
      const people = list.filter(p => !p.tv);
      const idx = people.findIndex(p => p.id === idRef.current.id);
      if (!isTv && idx > 0 && people.slice(0, idx).some(p => p.n === me.name)) { // nama kembar: tambah angka
        const nn = me.name + (10 + Math.floor(Math.random() * 90));
        sessionStorage.name = nn; setMe({ ...me, name: nn });
        return;
      }
      if (!isTv && idx >= 0 && !joined.current) { // masuk saat game berjalan / room penuh = penonton
        joined.current = true;
        const others = people.filter(p => p.id !== idRef.current.id);
        const inGame = others.some(p => p.g);
        const back = sessionStorage['pl-' + code] === '1' && inGame; // pemain yang tadi ikut main (refresh / keluar tak sengaja) lanjut main
        if (!inGame) sessionStorage.removeItem('pl-' + code);
        if (!back && (inGame || others.filter(p => !p.s).length >= 16)) setSpec(true);
        if (inGame) { setGameOn(true); router.push(`/room/${code}/play`); }
      }
      setPlayers(list); setSynced(true);
    })
      .on('broadcast', { event: 'msg' }, ({ payload }) => onMsg.current(payload))
      .subscribe(st => { if (st === 'SUBSCRIBED') { sub.current = true; c.track(metaRef.current); } });
    return () => { sub.current = false; supabase.removeChannel(c); };
  }, [me?.name]);

  useEffect(() => { // klik beruntun (mis. penonton/pemain) hanya mengirim status akhir
    if (!sub.current) return;
    const t = setTimeout(() => ch.current?.track(metaRef.current), 200);
    return () => clearTimeout(t);
  }, [ready, spec, gameOn, claim]);

  // HP: player lagu dibuat sekali saat masuk room dan tetap hidup di semua halaman, jadi
  // ketukan "aktifkan video" (iPhone) cukup dilakukan sekali, mis. di lobby.
  useEffect(() => { if (me && !isTv) mountPlayer(); }, [me?.name]);
  // player digeser mengikuti elemen [data-gp] yang tampil di halaman (video permainan / pop up / kartu lobby)
  useEffect(() => {
    const t = setInterval(() => {
      const g = gpRef.current;
      if (!g) return;
      const slots = document.querySelectorAll('[data-gp]');
      const s = slots[slots.length - 1];
      g.classList.toggle('off', !s);
      g.classList.toggle('tap', needTapRef.current);
      if (!s) return;
      const r = s.getBoundingClientRect();
      g.style.top = r.top + 'px'; g.style.left = r.left + 'px'; g.style.width = r.width + 'px'; g.style.height = r.height + 'px';
      g.style.borderRadius = getComputedStyle(s).borderRadius;
    }, 100);
    return () => clearInterval(t);
  }, []);
  useEffect(() => { if (isHost && !gameOn && sub.current) send({ t: 'cfg', cfg }); }, [cfg, players.length, isHost, gameOn]);

  // host berganti saat game jalan: host baru lanjut ke ronde berikutnya
  useEffect(() => {
    if (isHost && !wasHost.current && gameOn && !['lobby', 'end'].includes(ui.phase)) later(nextRound, 3000);
    wasHost.current = isHost;
  }, [isHost]);


  const send = m => ch.current?.send({ type: 'broadcast', event: 'msg', payload: m });
  const later = (fn, ms) => { const g = gen.current; setTimeout(() => { if (gen.current === g) fn(); }, ms); };
  const yp = fn => { if (yt.current?.rdy) fn(yt.current); else ytq.current.push(fn); }; // perintah ke player lagu
  const setText = v => { textRef.current = v; setTextS(v); };
  // jeda tepat di detik berhenti (bukan pakai timer), jadi buffering tidak memotong akhir klip
  const stopAt = (p, s) => {
    clearInterval(stopT.current);
    stopT.current = setInterval(() => { try { if (p.getCurrentTime() >= s) { p.pauseVideo(); clearInterval(stopT.current); } } catch {} }, 50);
  };
  const bgmPlay = () => { try { bgm.current?.playVideo(); } catch {} };
  const bgmPause = () => { try { bgm.current?.pauseVideo(); } catch {} };
  const startBgm = () => loadYT().then(YT => {
    if (bgm.current) return bgmPlay();
    bgm.current = new YT.Player('bgm', {
      width: 200, height: 200, videoId: BGM_ID,
      playerVars: { start: BGM_START, autoplay: 1, controls: 0, disablekb: 1, playsinline: 1 },
      events: {
        onReady: e => { e.target.setVolume(30); e.target.playVideo(); },
        onStateChange: e => { if (e.data === 0) { e.target.seekTo(BGM_START, true); e.target.playVideo(); } },
      },
    });
  });
  const resetResult = () => { setResult(null); sessionStorage.removeItem('res-' + code); setAgain([]); setOuts([]); };

  onMsg.current = m => {
    if (m.t === 'cfg' && !isHost) setCfg(m.cfg);
    if (m.t === 'emote') {
      sfx('emote');
      setEmotes(e => ({ ...e, [m.id]: { e: m.e, k: m.k } }));
      setTimeout(() => setEmotes(e => (e[m.id]?.k === m.k ? Object.fromEntries(Object.entries(e).filter(([id]) => id !== m.id)) : e)), 2200);
    }
    if (m.t === 'rc' && !isTv && !spec) {
      readyRef.current = null; setReady(null); setRc({ k: m.k, until: m.until });
      setTimeout(() => { setRc(null); if (readyRef.current !== true) { setReady(false); sfx('bad'); } }, RC_MS);
    }
    if (m.t === 'go') {
      cfgRef.current = m.cfg; setCfg(m.cfg); totalsRef.current = m.totals; setTotals(m.totals);
      if (!isTv && !spec) sessionStorage['pl-' + code] = '1';
      sessionStorage['tot-' + code] = JSON.stringify(m.totals);
      resetResult(); bgmPause(); setGameOn(true); setUi({ phase: 'wait' });
      if (!isTv) router.push(`/room/${code}/play`);
    }
    if (m.t === 'lobby') {
      gen.current++; clearInterval(stopT.current); pre.current = null; sessionStorage.removeItem('pl-' + code);
      yp(p => p.pauseVideo()); resetResult(); setGameOn(false); setUi({ phase: 'lobby' });
      if (readyRef.current === true) bgmPlay();
      if (!isTv) router.push(`/room/${code}`);
    }
    if (m.t === 'close' && m.by !== idRef.current.id) { sessionStorage.removeItem('pl-' + code); sessionStorage.notice = 'Room dibubarkan oleh host'; router.push('/'); }
    if (m.t === 'kick' && m.id === idRef.current.id) { sessionStorage.removeItem('pl-' + code); sessionStorage.notice = 'Kamu dikeluarkan dari room'; router.push('/'); }
    if (m.t === 'again') setAgain(a => (a.includes(m.id) ? a : [...a, m.id]));
    if (m.t === 'out') setOuts(o => [...o, { id: m.id, n: m.n, a: m.a }]);
    if (m.t === 'answer') {
      setDone(d => [...d, m.name]);
      doneRef.current = [...doneRef.current, m.name];
      // semua perangkat mencatat jawaban (bukan hanya host), supaya host pengganti tetap bisa menilai
      answers.current = [...answers.current.filter(a => a.name !== m.name), { name: m.name, text: m.text, t: Date.now() - ansStart.current }];
      // pemain terakhir sudah menjawab dan waktu masih > 4 detik: semua perangkat langsung ke hitung mundur 3-2-1
      if (phaseRef.current === 'answering' && !earlyRef.current && ui.until - Date.now() > 4000 && active.every(p => doneRef.current.includes(p.n))) {
        earlyRef.current = true;
        setUi(u => ({ ...u, until: Date.now() + 3000, early: true }));
        const rn = roundN.current;
        if (isHost) later(() => { if (roundN.current === rn) scoreRef.current?.(true); }, 3300);
      }
    }
    if (m.t === 'reveal') {
      totalsRef.current = m.totals; setTotals(m.totals); sessionStorage['tot-' + code] = JSON.stringify(m.totals);
      setUi(u => ({ ...u, phase: 'reveal', ...m, nextAt: Date.now() + REVEAL_MS, last: roundN.current >= cfgRef.current.rounds })); // u dipertahankan agar info ronde tetap tampil
      clearInterval(stopT.current);
      yp(p => { p.seekTo(stopRef.current, true); p.playVideo(); }); // pembuktian: lagu dilanjutkan
    }
    if (m.t === 'end') {
      gen.current++; clearInterval(stopT.current); pre.current = null; sessionStorage.removeItem('pl-' + code); yp(p => p.pauseVideo()); bgmPause();
      const res = { totals: m.totals, avs: Object.fromEntries(active.map(p => [p.n, p.a])) };
      sessionStorage['res-' + code] = JSON.stringify(res);
      setResult(res); setAgain([]); setOuts([]); setTotals(m.totals); setGameOn(false); setUi({ phase: 'end' });
      if (!isTv) router.push(`/room/${code}/result`);
    }
    if (m.t === 'round') {
      roundN.current = m.n; stopRef.current = m.stop;
      cfgRef.current = { ...cfgRef.current, rounds: m.total, answerSec: m.answerSec };
      lockedRef.current = false; earlyRef.current = false; doneRef.current = []; answers.current = []; setLocked(false); setText(''); setDone([]);
      const wait = Math.max(0, m.startAt - Date.now()), play = wait + m.clip * 1000;
      [3, 2, 1, 0].forEach(k => {
        const d = m.startAt - Date.now() - k * 1000;
        if (d > -200) later(() => tone(k ? 660 : 990, k ? 0.15 : 0.5), Math.max(0, d));
      });
      setUi({ phase: 'countdown', startAt: m.startAt, n: m.n, total: m.total, hint: m.hint });
      // selama hitung mundur: muat + putar tanpa suara, lalu dijeda di detik awal (onStateChange) supaya sudah ter-buffer
      if (!isIOS.current) yp(p => { pre.current = m.start; p.mute(); p.loadVideoById({ videoId: m.vid, startSeconds: m.start }); });
      later(() => {
        yp(p => {
          try { p.setPlaybackQuality('tiny'); } catch {}
          if (isIOS.current) p.loadVideoById({ videoId: m.vid, startSeconds: m.start }); // iOS: langsung muat+putar
          else {
            if (pre.current != null) { pre.current = null; p.seekTo(m.start, true); } // belum selesai dimuat
            p.unMute(); p.playVideo();
          }
          stopAt(p, m.stop);
        });
        setUi(u => ({ ...u, phase: 'playing' }));
      }, wait);
      later(() => { ansStart.current = Date.now(); setUi(u => ({ ...u, phase: 'answering', until: Date.now() + m.answerSec * 1000 })); }, play);
      later(() => { clearInterval(stopT.current); yp(p => p.pauseVideo()); }, play + 3000); // cadangan bila video macet lama
      later(() => { if (!isTv && !spec && !lockedRef.current && roundN.current === m.n && phaseRef.current === 'answering') send({ t: 'answer', name, text: textRef.current }); }, play + m.answerSec * 1000);
    }
  };

  // hanya host yang menjalankan ronde
  async function nextRound() {
    const c = cfgRef.current, n = ++roundN.current, g = gen.current;
    const finish = () => send({ t: 'end', totals: totalsRef.current });
    if (n > c.rounds) return finish();
    const r = await api({ action: 'pick', code, answerSec: c.answerSec, cat: c.cat, reset: n === 1 });
    if (gen.current !== g) return;
    if (r.error) return alert(r.error);
    if (!r.song) return finish();
    const s = r.song;
    answers.current = [];
    send({ t: 'round', n, total: c.rounds, vid: s.youtube_id, stop: s.stop_sec, start: Math.max(0, s.stop_sec - s.clip), clip: s.clip, hint: s.hint, answerSec: c.answerSec, startAt: Date.now() + 3500 });
    let done = false; // dipanggil timer normal atau lebih awal (semua sudah menjawab); hanya yang pertama jalan
    const score = async early => { // tiap ronde punya fungsi sendiri: timer ronde lama tidak boleh menilai ronde baru
      if (done) return;
      done = true;
      const res = await api({ action: 'score', code, answers: answers.current, windowMs: c.answerSec * 1000, early: !!early });
      if (gen.current !== g) return;
      if (res.error) {
        if (early) { done = false; return; } // ditolak server: biarkan timer normal yang menilai
        return alert(res.error);
      }
      const t = { ...totalsRef.current };
      res.results.forEach(x => { t[x.name] = (t[x.name] || 0) + x.pts; });
      totalsRef.current = t;
      send({ t: 'reveal', ...res, totals: t });
      later(nextRound, REVEAL_MS);
    };
    scoreRef.current = score;
    later(() => score(), 3500 + s.clip * 1000 + c.answerSec * 1000 + 1500);
  }

  const start = max => { // max = jumlah lagu di kategori terpilih; ronde tidak boleh lebih
    if (!canStart) return;
    const t = Object.fromEntries(active.map(p => [p.n, 0]));
    const c = { ...cfg, rounds: Math.min(cfg.rounds, max ?? cfg.rounds) };
    cfgRef.current = c; roundN.current = 0; totalsRef.current = t; gen.current++;
    send({ t: 'go', cfg: c, totals: t });
    later(nextRound, 3000); // beri waktu semua pemain membuka halaman permainan
  };
  const endGame = () => send({ t: 'lobby' });
  const startRc = () => {
    send({ t: 'rc', k: Math.random(), until: Date.now() + RC_MS });
    setRcSent(active.length); setTimeout(() => setRcSent(null), RC_MS + 500);
  };
  const iAmReady = () => {
    readyRef.current = true; setReady(true); sfx('good');
    startBgm(); // musik latar lobby
    setTimeout(() => setRc(null), 1500);
  };
  readyFn.current = iAmReady;
  const lock = () => {
    if (lockedRef.current || !textRef.current.trim()) return;
    lockedRef.current = true; setLocked(true); sfx('good');
    send({ t: 'answer', name, text: textRef.current });
  };
  const emote = e => {
    if (Date.now() - emoteAt.current < 500) return;
    emoteAt.current = Date.now();
    send({ t: 'emote', id: idRef.current.id, e, k: Math.random() });
  };
  const leave = () => {
    sessionStorage.removeItem('pl-' + code);
    if (isHost) { api({ action: 'close', code }).catch(() => {}); send({ t: 'close', by: idRef.current.id }); setTimeout(() => router.push('/'), 300); } else router.push('/');
  };
  const outGame = () => { // keluar dari halaman hasil
    if (isHost) return leave();
    send({ t: 'out', id: idRef.current.id, n: name, a: me.a });
    setTimeout(() => router.push('/'), 900);
  };
  const againGame = () => { if (isHost) endGame(); else send({ t: 'again', id: idRef.current.id }); };
  const kick = id => send({ t: 'kick', id });
  const toggleSpec = () => {
    if (!gameOn) setSpec(s => !s);
  };
  const claimHost = () => { const t = Date.now(); sessionStorage['host-' + code] = t; setClaim(t); };
  const mountPlayer = () => loadYT().then(YT => {
    if (yt.current) return;
    const ios = /iP(hone|ad|od)/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
    isIOS.current = ios;
    // Safari iPhone hanya mengizinkan pemutaran setelah pemain mengetuk video sekali; setelah itu dikunci lagi
    needTapRef.current = ios; setNeedTap(ios);
    yt.current = new YT.Player('yt', {
      width: '100%', height: '100%', ...(ios ? { videoId: BGM_ID } : {}),
      playerVars: { controls: ios ? 1 : 0, fs: 0, disablekb: 1, playsinline: 1, vq: 'tiny' },
      events: {
        onReady: e => { e.target.rdy = true; try { e.target.setPlaybackQuality('tiny'); } catch {} ytq.current.splice(0).forEach(f => f(e.target)); },
        onStateChange: e => {
          if (pre.current != null && e.data === 1) { e.target.pauseVideo(); e.target.seekTo(pre.current, true); pre.current = null; }
          if (needTapRef.current && e.data === 1) {
            needTapRef.current = false; setNeedTap(false);
            if (!['playing', 'reveal'].includes(phaseRef.current)) e.target.pauseVideo();
            if (rcRef.current) readyFn.current?.(); // ketukan saat ready check = siap
          }
        },
      },
    });
  });
  const unmountPlayer = () => { try { yt.current?.pauseVideo(); } catch {} }; // player tidak dibuang, hanya dijeda

  if (me === undefined) return <Loading text="Memuat room..." />;
  if (me === null) return <Profile onDone={(n, a) => { sessionStorage.name = n; localStorage.name = n; localStorage.avatar = a; setMe({ name: n, a }); }} />;

  const v = {
    code, me, myId, isTv, isHost, hostId, canStart, tvRoom, tvUp, synced, players, active, specs, spec, gameOn, cfg, setCfg, ui, totals,
    text, setText, locked, done, emotes, now, result, again, outs,
    send, start, endGame, startRc, lock, emote, leave, outGame, againGame, kick, toggleSpec, claimHost, mountPlayer, unmountPlayer, needTap, rcSent,
  };
  const rcLeft = rc ? Math.max(0, ((rc.until - now) / RC_MS) * 100) : 0;
  return (
    <Ctx.Provider value={v}>
      {children}
      {!isTv && <EmoteBar onPick={emote} />}
      <div className="bgm"><div id="bgm" /></div>
      <div ref={gpRef} className="gp off"><div id="yt" /></div>
      {tvRoom && hostId === null && !declined && !isTv && synced && (
        <div className="modal">
          <div className="sheet">
            <h3>👑 Jadi host room ini?</h3>
            <p className="mut">Host mengatur ronde, ready check, dan memulai permainan. Hanya ada satu host per room.</p>
            <button onClick={claimHost}>Ya, jadi host</button>
            <button className="ghost" onClick={() => setDeclined(true)}>Bukan saya</button>
          </div>
        </div>
      )}
      {rc && !isTv && !spec && (
        <div className="modal">
          <div className="sheet">
            <h3>🎧 Udah siap belum?</h3>
            {needTap ? (
              <>
                <p className="mut">👆 iPhone: ketuk video sekali untuk mengaktifkan video dan suara</p>
                <div className="gpslot" data-gp />
              </>
            ) : <p className="mut">Pasang volume, lalu tekan Siap kalau kamu sudah siap main!</p>}
            <div className="bar"><i style={{ width: rcLeft + '%' }} /></div>
            {!needTap && <button disabled={ready === true} onClick={iAmReady}>{ready === true ? '✅ Siap!' : '🙋 Siap!'}</button>}
          </div>
        </div>
      )}
    </Ctx.Provider>
  );
}
