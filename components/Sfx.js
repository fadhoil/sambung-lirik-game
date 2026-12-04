'use client';
import { useEffect } from 'react';
import { audio, sfx } from '../lib/sfx';

// Bunyi klik di semua tombol/link, bunyi pembuka saat halaman dibuka (atau saat sentuhan pertama).
export default function Sfx() {
  useEffect(() => {
    let intro = false;
    const play = () => { intro = true; sfx('intro'); };
    if (audio()?.state === 'running') play();
    const down = e => {
      if (!intro) return play();
      if (e.target.closest?.('button,a,[role=button]')) sfx('click');
    };
    document.addEventListener('pointerdown', down, true);
    return () => document.removeEventListener('pointerdown', down, true);
  }, []);
  return null;
}
