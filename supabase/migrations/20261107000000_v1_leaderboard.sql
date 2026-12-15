-- Latihan TKA v1: peringkat pekanan dan penghapusan akun.
-- STATUS: BELUM DIJALANKAN/DIUJI pada instance Supabase. Tinjau, lalu terapkan lewat
--   supabase db push    (atau tempel di SQL Editor).
--
-- Prinsip:
--  * Tabel dilindungi RLS; klien TIDAK boleh menulis langsung. Penulisan hanya lewat fungsi submit_weekly_points.
--  * Klien hanya melihat peringkat lewat view (label berupa inisial/nama samaran), tanpa user_id atau email.
--  * Poin v1 dihitung di perangkat (aplikasi offline-first), sehingga dapat dimanipulasi oleh klien yang
--    dimodifikasi. Server membatasi: pekan harus pekan berjalan, rentang poin masuk akal, dan poin tidak turun.
--    Untuk peringkat yang tahan curang, versi berikutnya perlu penilaian sisi server (lihat docs/06-keamanan-privasi.md).

create table if not exists public.leaderboard_entries (
  user_id    uuid        not null references auth.users (id) on delete cascade,
  week_start date        not null,
  grade      smallint    not null check (grade in (6, 9, 12)),
  label      text        not null check (char_length(label) between 1 and 24),
  points     integer     not null check (points between 0 and 20000),
  updated_at timestamptz not null default now(),
  primary key (user_id, week_start)
);

create index if not exists leaderboard_entries_rank_idx
  on public.leaderboard_entries (week_start, grade, points desc);

alter table public.leaderboard_entries enable row level security;

-- Tanpa kebijakan INSERT/UPDATE/DELETE untuk klien: semua penulisan lewat fungsi di bawah.
revoke all on public.leaderboard_entries from anon, authenticated;
grant select on public.leaderboard_entries to authenticated;

drop policy if exists "baca baris sendiri" on public.leaderboard_entries;
create policy "baca baris sendiri"
  on public.leaderboard_entries
  for select to authenticated
  using (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- Kirim poin pekanan (hanya untuk pengguna yang masuk)
-- ---------------------------------------------------------------------------
create or replace function public.submit_weekly_points(
  p_week   date,
  p_grade  smallint,
  p_label  text,
  p_points integer
) returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  uid       uuid := auth.uid();
  this_week date := date_trunc('week', (now() at time zone 'Asia/Jakarta'))::date; -- Senin, WIB
  clean     text := left(btrim(coalesce(p_label, '')), 24);
begin
  if uid is null then
    raise exception 'not authenticated';
  end if;
  if p_week is distinct from this_week then
    raise exception 'invalid week';
  end if;
  if p_grade not in (6, 9, 12) then
    raise exception 'invalid grade';
  end if;
  if p_points is null or p_points < 0 or p_points > 20000 then
    raise exception 'invalid points';
  end if;
  if char_length(clean) = 0 then
    raise exception 'invalid label';
  end if;

  insert into public.leaderboard_entries as e (user_id, week_start, grade, label, points)
  values (uid, p_week, p_grade, clean, p_points)
  on conflict (user_id, week_start) do update
    set grade      = excluded.grade,
        label      = excluded.label,
        points     = greatest(e.points, excluded.points),
        updated_at = now();
end;
$$;

revoke all on function public.submit_weekly_points(date, smallint, text, integer) from public;
grant execute on function public.submit_weekly_points(date, smallint, text, integer) to authenticated;

-- ---------------------------------------------------------------------------
-- View peringkat. Sengaja berjalan dengan hak pemilik view (bukan security_invoker) agar dapat
-- membandingkan antar-pengguna; hanya kolom aman yang dikeluarkan. Peringatan linter Supabase
-- "security definer view" untuk view ini disengaja.
-- ---------------------------------------------------------------------------
create or replace view public.leaderboard_weekly as
select
  week_start,
  grade,
  label,
  points,
  (rank() over (partition by week_start, grade order by points desc))::int as rank,
  (user_id = auth.uid()) as is_me
from public.leaderboard_entries;

revoke all on public.leaderboard_weekly from anon, authenticated;
grant select on public.leaderboard_weekly to authenticated;

-- ---------------------------------------------------------------------------
-- Hapus akun sendiri (kewajiban privasi dan syarat toko aplikasi). Baris peringkat ikut terhapus (cascade).
-- ---------------------------------------------------------------------------
create or replace function public.delete_my_account() returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;
  delete from auth.users where id = auth.uid();
end;
$$;

revoke all on function public.delete_my_account() from public;
grant execute on function public.delete_my_account() to authenticated;
