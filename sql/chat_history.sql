-- Jalankan di Supabase Dashboard -> SQL Editor
create table if not exists public.chat_history (
  id         bigint generated always as identity primary key,
  user_id    text        not null,                       -- nomor HP / BSUID pengirim
  role       text        not null check (role in ('user', 'model')),
  content    text        not null,
  created_at timestamptz not null default now()
);

create index if not exists chat_history_user_id_id_idx
  on public.chat_history (user_id, id desc);

-- RLS aktif tanpa policy = hanya service_role/secret key (dipakai Worker) yang bisa akses
alter table public.chat_history enable row level security;
