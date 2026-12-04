create table songs (
  id serial primary key,
  title text not null,
  artist text not null,
  youtube_id text not null,   -- ID video, harus boleh di-embed
  stop_sec int not null,      -- detik lagu BERHENTI; klip diputar 5-7 detik sebelumnya
  answer text not null        -- lirik lanjutan setelah lagu berhenti
);
-- RLS aktif tanpa policy: anon key tidak bisa baca. Hanya service key (API route) yang bisa.
alter table songs enable row level security;

-- Isi sendiri, contoh format:
-- insert into songs (title, artist, youtube_id, stop_sec, answer)
-- values ('Judul', 'Artis', 'VIDEO_ID', 62, 'lirik lanjutan');

-- State ronde di server: jawaban baru bisa dibaca setelah unlock_at, siapa pun host-nya.
create table rooms (
  code text primary key,
  used int[] not null default '{}',
  song_id int,
  unlock_at timestamptz
);
alter table rooms enable row level security;

-- Jika muncul "permission denied for table": beri hak ke service_role (key server).
grant usage on schema public to service_role;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;

-- Jika tabel songs sudah ada dari versi lama:
-- alter table songs rename column start_sec to stop_sec;

-- Usulan lagu dari pemain (diperiksa di /admin). Jalankan ulang 3 baris grant di atas setelah ini.
create table suggestions (
  id serial primary key,
  youtube_id text not null,
  title text,
  artist text,
  stop_sec int not null,
  answer text not null,
  created_at timestamptz default now()
);
alter table suggestions enable row level security;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;

-- Penanda "sudah dicek" di panel admin (jalankan sekali jika tabel songs sudah ada):
alter table songs add column if not exists checked boolean not null default false;

-- Kategori/playlist lagu, boleh lebih dari satu (jalankan sekali):
alter table songs add column if not exists categories text[] not null default '{}';
alter table suggestions add column if not exists categories text[] not null default '{}';

-- Room yang dibubarkan host tidak bisa dimasuki lagi (jalankan sekali):
alter table rooms add column if not exists closed boolean not null default false;

-- Jumlah lagu sudah dimainkan; lagu yang jarang diputar lebih sering dipilih (jalankan sekali):
alter table songs add column if not exists plays int not null default 0;
