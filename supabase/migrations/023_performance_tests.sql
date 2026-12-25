-- Performans testi sonuclari (dis firmanin yaptigi olcumler).
--
-- Sonuclar yalnizca bu sitenin veritabaninda durur. Ogrenci, Akademi Pro'daki
-- ogrenci kimligiyle (akademi_student_id) isaretlenir; veli panelinde hangi
-- ogrencinin gorulecegine Akademi Pro oturumu karar verir, bu tablo sunucuda
-- service role ile ve yalnizca o ogrenci kimligiyle okunur.
--
-- Cocuklara ait olcum verisi oldugu icin herkese acik okuma YOKTUR: anon hicbir
-- satiri goremez, authenticated yalnizca app_metadata.role = 'admin' ise erisir.

create table if not exists public.performance_test_sessions (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(btrim(title)) between 2 and 120),
  test_date date not null,
  provider text check (provider is null or char_length(provider) <= 120),
  -- [{ "key": "c3", "name": "30 Metre Sprint", "unit": "sn", "direction": "lower" }]
  columns jsonb not null check (jsonb_typeof(columns) = 'array'),
  is_published boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.performance_test_entries (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.performance_test_sessions(id) on delete cascade,
  akademi_student_id uuid not null,
  student_name text not null,
  -- { "c3": 5.42 }
  results jsonb not null check (jsonb_typeof(results) = 'object'),
  note text check (note is null or char_length(note) <= 1000),
  created_at timestamptz not null default now(),
  constraint performance_test_entries_one_per_student unique (session_id, akademi_student_id)
);

create index if not exists performance_test_entries_student_idx
  on public.performance_test_entries (akademi_student_id);

alter table public.performance_test_sessions enable row level security;
alter table public.performance_test_entries enable row level security;

revoke all on public.performance_test_sessions, public.performance_test_entries from anon;
grant select, insert, update, delete
  on public.performance_test_sessions, public.performance_test_entries
  to authenticated, service_role;

drop policy if exists "performance_test_sessions admin all" on public.performance_test_sessions;
create policy "performance_test_sessions admin all"
  on public.performance_test_sessions for all
  to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

drop policy if exists "performance_test_entries admin all" on public.performance_test_entries;
create policy "performance_test_entries admin all"
  on public.performance_test_entries for all
  to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
