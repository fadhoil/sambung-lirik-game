# 🎤 Sambung Lirik

Party game tebak lirik berbasis web untuk **2-16 pemain**. Lagu dari YouTube diputar 5-7 detik lalu berhenti tepat sebelum satu baris lirik. Pemain mengetik lanjutan liriknya, yang paling tepat dapat poin.

> Status: prototipe. Belum diuji end-to-end di banyak perangkat, lihat [Catatan & batasan](#catatan--batasan).

## Fitur

- **Beranda**: logo, pilih avatar, nama, tab **Buat Room** / **Gabung Room** (kode atau 📷 scan QR lewat kamera), cara bermain, usulan lagu.
- **Lobby** sederhana: kode room, **Undang** (share ke WhatsApp dll.), **Tampilkan QR**, daftar pemain, **Jadi Penonton**, pengaturan waktu menebak (5/7/10/15 detik) dan ronde (3/5/7/10/15) yang terlihat oleh semua pemain, **Cara Bermain**, **Ready Check**, **Mulai Main**.
- **Host (👑)**: atur room, kick pemain, mulai/akhiri permainan. Tombol **Keluar**: host membubarkan room, pemain lain keluar ke beranda. Kalau host hilang, pemain tertua jadi host.
- **Ready Check**: pop up "Udah siap belum?" sekitar 5 detik sambil tes audio (video tes diputar berulang). Tekan **Siap** = badge hijau; diam = badge merah.
- **Penonton**: pemain yang memilih jadi penonton, atau masuk saat game berjalan, hanya menonton.
- **Halaman permainan terpisah** (`/room/KODE/play`), muat satu layar HP: nama room, video, hint huruf awal tiap kata, input lirik + **Kirim** (kunci jawaban), papan skor, emote (5).
- Lagu diputar **30 detik sebelum detik berhenti** (pemain bisa ikut bernyanyi), lalu pemain menebak; di akhir ronde jawaban tampil dan lagu dilanjutkan sebagai pembuktian.
- **Layar TV** (`domain/t/KODE`): halaman khusus TV, bukan pemain. Berisi video besar, hint, dan papan skor. Saat TV tersambung, lagu hanya diputar di TV.
- **Halaman hasil** (`/room/KODE/result`): pemenang, papan skor, **Bagikan** (gambar story 1080×1920 dibuat otomatis dan dibagikan lewat menu share, mis. Instagram Story), **Keluar**, **Main Lagi** (host membawa semua pemain kembali ke lobby).
- **Room dari TV/laptop**: beranda mendeteksi TV/laptop dan menawarkan *Buat Room*; layar TV langsung aktif, menampilkan QR + kode. Pemain pertama yang masuk ditawari jadi host; hanya ada satu host per room.
- Pemain harus **Siap** (Ready Check) semua sebelum host bisa Mulai. Menekan Siap menyalakan musik latar lobby (tanpa tampilan video).
- Efek suara untuk tombol dan saat halaman dibuka.
- Skor: maksimal 100. Jawaban dicek **per kata** (typo kecil dikurangi sedikit, di bawah 50% = 0) lalu dikali faktor kecepatan (tercepat 1.0 sampai paling lambat 0.5); jawaban sama-sama tepat tidak pernah sama skor. Di akhir ronde (15 detik) tiap pemain tampil dengan tebakannya dan emote 😎👍😂😭.
- **Usulan lagu** (`/usul`) dengan pencarian YouTube dan saran lirik Gemini, diperiksa admin di `/admin`.

## Cara main

1. Beranda: pilih avatar, isi nama, **Buat & Masuk**. Pemain lain **Gabung** dengan kode, scan QR, atau klik link undangan.
2. Di lobby host mengatur waktu dan ronde, bisa menjalankan **Ready Check**, lalu **Mulai Main**.
3. Tiap ronde: hitung mundur, lagu diputar lalu berhenti, ketik lanjutan lirik (pakai hint), **Kirim**, lihat jawaban dan skor.
4. Mau pakai TV? Buka `domain/t/KODE` di TV/laptop dan tekan **Aktifkan layar TV**.

## Stack

- Next.js 14 (App Router), React 18, JavaScript
- Supabase: Realtime (broadcast + presence) untuk room, Postgres untuk daftar lagu
- YouTube IFrame Player API, YouTube Data API v3 (pencarian usulan)
- Google Gemini API (saran lirik, opsional)
- Deploy: Vercel (tanpa server sendiri)

## Setup lokal

Prasyarat: Node.js 18.18+ dan akun Supabase (gratis).

1. Buat project Supabase, buka SQL Editor, jalankan seluruh isi [`supabase.sql`](supabase.sql). Ini membuat tabel `songs`, `rooms`, `suggestions` dan memberi hak akses ke `service_role`.
2. Salin env lalu isi:
   ```bash
   cp .env.example .env.local
   ```
3. Pasang dan jalankan:
   ```bash
   npm install
   npm run dev
   ```
   Buka http://localhost:3000. Tes unit skor: `npm test`.

### Environment

| Variabel | Wajib | Keterangan |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | ya | Settings > API di Supabase |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | ya | key `anon` (untuk Realtime di browser) |
| `SUPABASE_SERVICE_KEY` | ya | key `service_role`/secret. **Rahasia**, hanya di server, jangan pakai `NEXT_PUBLIC_` |
| `ADMIN_PASSWORD` | ya | **PIN 6 digit** untuk `/admin` (login memakai keypad). 5 PIN salah berturut-turut mengunci 10 menit |
| `YOUTUBE_API_KEY` | untuk `/usul` | YouTube Data API v3, kuota gratis kira-kira 100 pencarian/hari |
| `GEMINI_API_KEY` | opsional | Google AI Studio; tanpa ini kolom jawaban di `/usul` diisi manual |
| `GEMINI_MODEL` | opsional | default `gemini-3.7-flash`; ganti jika nama model berubah |

## Mengisi daftar lagu

Buka `/admin`, masuk dengan `ADMIN_PASSWORD`, tempel satu lagu per baris (maks 60 baris):

```
<link youtube> <detik berhenti> <lirik lanjutan>
https://youtu.be/ID1 1:05 lirik lanjutan lagu pertama
https://youtu.be/ID3?t=75 lirik lanjutan lagu ketiga
```

- **Detik berhenti** = waktu video dijeda tepat sebelum baris yang ditebak. Game memutar klip 5-7 detik sebelum detik itu.
- Judul dan artis terisi otomatis dari YouTube. Server menolak video yang tidak boleh di-embed.
- Baris yang gagal tetap di kotak beserta alasannya.
- Contoh format lengkap: [`contoh-songs.txt`](contoh-songs.txt).
- Pakai MV resmi, bukan video lirik (liriknya terlihat di layar dan membocorkan jawaban).

## Deploy ke Vercel

1. Push repo ke GitHub, lalu **Import** di Vercel.
2. Isi semua variabel di tabel Environment (Project Settings > Environment Variables).
3. Deploy. Setelah env berubah, lakukan **Redeploy**.

## Struktur proyek

```
app/
  page.js                    beranda
  room/[code]/layout.js      satu koneksi room untuk lobby, permainan, dan TV
  room/[code]/page.js        lobby
  room/[code]/play/page.js   halaman permainan
  room/[code]/tv/page.js     layar TV
  t/[code]/page.js           link pendek TV
  usul/page.js               usulan lagu
  admin/page.js              panel admin
  api/round | suggest | admin   route server
components/                  Modal, cara main, scanner QR, emote, bunyi
lib/room.js                  seluruh logika room (presence, ronde, ready check, kick)
lib/sfx.js  lib/data.js  lib/score.mjs  lib/supabase.js
public/logo.png  app/icon.png
supabase.sql
```

## Cara kerja singkat

- Room = satu channel Supabase Realtime yang dipegang `lib/room.js` (tetap tersambung saat pindah halaman). Host menjalankan alur ronde dan menyiarkan pesan (`round`, `reveal`, `end`, `cfg`); semua klien menyimpan state ronde sehingga host baru bisa melanjutkan.
- Kunci jawaban tidak pernah dikirim ke klien; yang dikirim hanya hint huruf awal. Server mencatat lagu dan waktu buka tiap ronde di tabel `rooms`, dan `score` ditolak sebelum ronde selesai.
- Tiap perangkat memutar lagunya sendiri berdasarkan waktu mulai dari host, jadi selisih jam bisa membuat bunyi meleset sekitar satu detik.

## Catatan & batasan

- **Lirik berhak cipta.** Repo ini tidak berisi lirik. Isi tabel `songs` dengan satu baris pendek saja dan pastikan kamu berhak menggunakannya.
- **Player YouTube harus terlihat** (syarat ToS), jadi tidak disembunyikan; hanya dikunci dari klik pemain.
- Autoplay di HP/iOS butuh tap pengguna, karena itu ada tombol **Siap** / **Aktifkan layar TV**.
- Tidak ada login. `/admin` hanya dijaga satu password tanpa pembatas percobaan.
- `/api/round` dan `/api/suggest` terbuka untuk umum; pembatasan penyalahgunaan hanya sederhana (antrian usulan maks 300).
- Pemain yang masuk saat game berjalan menunggu di lobby; pemain yang keluar saat jawab tidak dinilai di ronde itu; ronde yang terputus karena host keluar tidak dinilai.
- Kuota gratis: YouTube Data API (pencarian), Gemini (permintaan per menit/hari), Supabase (proyek gratis di-pause setelah 1 minggu tidak aktif).
- Saran lirik AI hanya tebakan; periksa dulu dengan tombol tes di admin.

## Troubleshooting

- **`permission denied for table songs`**: `SUPABASE_SERVICE_KEY` harus key `service_role`/secret (bukan `anon`), restart server setelah ubah env, dan jalankan bagian `grant` di `supabase.sql`.
- **Tidak ada suara**: tekan **Siap** / **Aktifkan layar TV** dulu, dan cek volume perangkat.
- **Video tidak muncul / tidak mau diputar**: pemilik video melarang embed. Ganti dengan MV lain.
- **Pencarian di `/usul` gagal**: cek `YOUTUBE_API_KEY` dan kuota hariannya.
- **Saran AI kosong**: cek `GEMINI_API_KEY` dan `GEMINI_MODEL`.

## Panel admin
`/admin` memakai keypad PIN 6 digit. Daftar lagu tampil sebagai kartu: ubah ID/link YouTube (↗ untuk membuka di YouTube), detik berhenti (m:ss, tombol -1s/+1s), lirik kunci (otomatis huruf saja), **▶ Uji Video REFF** (memutar 15 detik sebelum sampai 15 detik sesudah detik berhenti), dan **✓ Tandai Sudah Dicek**. Jalankan baris `alter table songs add column ... checked` di `supabase.sql` sekali agar penanda dicek tersimpan.
