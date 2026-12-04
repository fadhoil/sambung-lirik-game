const rr = (g, x, y, w, h, r) => {
  g.beginPath(); g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
};
const img = src => new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });

// Gambar hasil format story (1080x1920), digambar di canvas supaya selalu rapi dan meriah.
export async function makeShareImage({ code, rank, avs }) {
  const W = 1080, H = 1920, c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  const bg = g.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#7b61ff'); bg.addColorStop(0.55, '#5f8fe0'); bg.addColorStop(1, '#9fe3ff');
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  const cols = ['#ffb020', '#ff6b6b', '#16c784', '#ffffff', '#ffd93d'];
  for (let i = 0; i < 110; i++) {
    g.save(); g.fillStyle = cols[i % 5]; g.globalAlpha = 0.85;
    g.translate(Math.random() * W, Math.random() * H); g.rotate(Math.random() * 6.28);
    g.fillRect(0, 0, 14 + Math.random() * 16, 8 + Math.random() * 10); g.restore();
  }
  const logo = await img('/logo.png');
  if (logo) { const w = 640; g.drawImage(logo, (W - w) / 2, 70, w, (logo.height * w) / logo.width); }

  const top = 560;
  rr(g, 70, top, W - 140, H - top - 150, 60); g.fillStyle = '#fff'; g.fill();
  g.textAlign = 'center'; g.fillStyle = '#1f2a44';
  g.font = 'bold 56px system-ui, sans-serif'; g.fillText('🏆 PEMENANG 🏆', W / 2, top + 110);
  const win = rank[0];
  g.font = '150px system-ui, sans-serif'; g.fillText(avs[win[0]] || '🙂', W / 2, top + 290);
  g.font = 'bold 84px system-ui, sans-serif'; g.fillText(win[0], W / 2, top + 400);
  g.font = 'bold 56px system-ui, sans-serif'; g.fillStyle = '#5f8fe0'; g.fillText(`${win[1]} poin`, W / 2, top + 475);
  rank.slice(0, 6).forEach(([n, s], i) => {
    const y = top + 515 + i * 104;
    rr(g, 120, y, W - 240, 90, 26); g.fillStyle = i === 0 ? '#fff4d6' : '#f1f4fb'; g.fill();
    g.fillStyle = '#1f2a44'; g.textAlign = 'left';
    g.font = 'bold 44px system-ui, sans-serif'; g.fillText(['🥇', '🥈', '🥉'][i] || `${i + 1}.`, 150, y + 62);
    g.font = '50px system-ui, sans-serif'; g.fillText(avs[n] || '🙂', 250, y + 64);
    g.font = 'bold 40px system-ui, sans-serif'; g.fillText(n.length > 14 ? n.slice(0, 13) + '…' : n, 335, y + 60);
    g.textAlign = 'right'; g.fillText(String(s), W - 150, y + 60);
  });
  g.textAlign = 'center'; g.fillStyle = '#fff'; g.font = 'bold 42px system-ui, sans-serif';
  g.fillText(`Main bareng di ${location.host}  ·  Room ${code}`, W / 2, H - 70);
  return new Promise(res => c.toBlob(res, 'image/png'));
}
