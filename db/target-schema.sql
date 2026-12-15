-- CATATAN v1: berkas ini adalah SKEMA TARGET jangka panjang (penilaian sisi server, kunci jawaban terpisah,
-- peran orang tua/guru). Aplikasi v1 TIDAK memakainya. Skema yang dipakai v1 ada di
-- supabase/migrations/20261107000000_v1_leaderboard.sql.

-- Draf skema database (PostgreSQL, ditulis agar cocok dengan Supabase).
-- STATUS: DRAF, BELUM DIJALANKAN/DIUJI. Tinjau dulu sebelum dipakai.
-- Catatan: "auth.users" dan "auth.uid()" adalah milik Supabase Auth.

create extension if not exists "pgcrypto";

-- ---------- Tipe ----------
create type user_role        as enum ('student', 'teacher', 'parent', 'admin');
create type question_type    as enum ('single', 'multi', 'category');
create type difficulty_level as enum ('easy', 'medium', 'hard');
create type attempt_mode     as enum ('practice', 'daily_quiz', 'remedial', 'tryout');
create type review_status    as enum ('draft', 'reviewed', 'published');
create type subject_kind     as enum ('mandatory', 'elective');

-- ---------- Pengguna ----------
create table profiles (
  id                       uuid primary key references auth.users on delete cascade,
  role                     user_role   not null default 'student',
  display_name             text        not null,
  show_name_on_leaderboard boolean     not null default false,  -- default: tampil inisial
  grade                    smallint    check (grade in (6, 9, 12)),
  school_name              text,
  birth_year               smallint,
  parental_consent_at      timestamptz,                          -- wajib terisi untuk siswa < 13 tahun (diatur di aplikasi)
  created_at               timestamptz not null default now()
);

create table guardianships (            -- orang tua <-> siswa
  parent_id   uuid not null references profiles(id) on delete cascade,
  student_id  uuid not null references profiles(id) on delete cascade,
  approved_at timestamptz,
  primary key (parent_id, student_id)
);

create table classrooms (               -- kelas buatan guru
  id         uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references profiles(id) on delete cascade,
  name       text not null,
  grade      smallint not null check (grade in (6, 9, 12)),
  join_code  text unique,
  created_at timestamptz not null default now()
);

create table classroom_members (
  classroom_id uuid not null references classrooms(id) on delete cascade,
  student_id   uuid not null references profiles(id)   on delete cascade,
  primary key (classroom_id, student_id)
);

-- ---------- Kurikulum ----------
create table subjects (
  id   serial primary key,
  code text unique not null,            -- contoh: MAT, BIN, BING, FIS, BIO
  name text not null
);

create table subject_grades (           -- mapel apa tersedia di kelas berapa, wajib atau pilihan
  subject_id int      not null references subjects(id) on delete cascade,
  grade      smallint not null check (grade in (6, 9, 12)),
  kind       subject_kind not null,
  primary key (subject_id, grade)
);

create table student_subject_choices (  -- 2 mapel pilihan kelas 12 (jumlah dijaga di aplikasi/trigger)
  profile_id uuid not null references profiles(id) on delete cascade,
  subject_id int  not null references subjects(id),
  primary key (profile_id, subject_id)
);

create table chapters (
  id         serial primary key,
  subject_id int      not null references subjects(id),
  grade      smallint not null check (grade in (6, 9, 12)),
  title      text     not null,
  position   int      not null default 0
);

create table competencies (             -- diselaraskan dengan kisi-kisi resmi
  id         serial primary key,
  chapter_id int  not null references chapters(id) on delete cascade,
  code       text,
  title      text not null
);

-- ---------- Bank soal ----------
create table question_groups (          -- teks/stimulus bersama untuk soal grup
  id       uuid primary key default gen_random_uuid(),
  stimulus text not null
);

create table questions (
  id            uuid primary key default gen_random_uuid(),
  grade         smallint         not null check (grade in (6, 9, 12)),
  subject_id    int              not null references subjects(id),
  chapter_id    int              references chapters(id),
  competency_id int              references competencies(id),
  group_id      uuid             references question_groups(id),
  type          question_type    not null,
  difficulty    difficulty_level not null default 'medium',
  stem          text             not null,
  explanation   text,
  status        review_status    not null default 'draft',
  author_id     uuid             references profiles(id),
  reviewer_id   uuid             references profiles(id),
  version       int              not null default 1,
  created_at    timestamptz      not null default now()
);

-- Opsi yang boleh dibaca klien. Untuk tipe 'category', baris opsi berisi pernyataan (label '1','2','3', ...).
create table question_options (
  id          uuid primary key default gen_random_uuid(),
  question_id uuid not null references questions(id) on delete cascade,
  label       text not null,            -- 'A','B','C','D' atau '1','2','3'
  body        text not null,
  unique (question_id, label)
);

-- Kunci jawaban DIPISAH agar tidak bocor ke klien. Hanya dibaca oleh fungsi server (security definer / service role).
--   single:   ["A"]
--   multi:    ["A","C"]
--   category: {"1":"true","2":"false","3":"true"}
create table question_keys (
  question_id uuid primary key references questions(id) on delete cascade,
  correct     jsonb not null
);

-- ---------- Paket simulasi ----------
create table tryout_packages (
  id               uuid primary key default gen_random_uuid(),
  grade            smallint not null check (grade in (6, 9, 12)),
  subject_id       int      references subjects(id),   -- null = paket gabungan beberapa mapel
  title            text     not null,
  duration_minutes int      not null,
  published        boolean  not null default false
);

create table tryout_package_questions (
  package_id  uuid not null references tryout_packages(id) on delete cascade,
  question_id uuid not null references questions(id),
  position    int  not null,
  primary key (package_id, question_id)
);

-- ---------- Pengerjaan ----------
create table attempts (
  id             uuid primary key default gen_random_uuid(),
  profile_id     uuid         not null references profiles(id) on delete cascade,
  mode           attempt_mode not null,
  subject_id     int          references subjects(id),
  chapter_id     int          references chapters(id),
  package_id     uuid         references tryout_packages(id),
  started_at     timestamptz  not null default now(),
  finished_at    timestamptz,
  score          numeric(6,2),
  weighted_score numeric(8,2)            -- bobot kesulitan ditentukan di konfigurasi aplikasi
);

create table attempt_answers (
  attempt_id         uuid not null references attempts(id) on delete cascade,
  question_id        uuid not null references questions(id),
  selected           jsonb,              -- format sama dengan question_keys.correct
  is_correct         boolean,            -- diisi server
  time_spent_seconds int,
  flagged            boolean not null default false,
  primary key (attempt_id, question_id)
);

create index on attempts (profile_id, finished_at);
create index on attempt_answers (question_id);

-- ---------- Statistik soal (untuk kalibrasi kesulitan) ----------
create view question_stats as
select question_id,
       count(*)                                           as times_answered,
       avg(case when is_correct then 1.0 else 0.0 end)    as correct_rate,
       avg(time_spent_seconds)                            as avg_seconds
from attempt_answers
where is_correct is not null
group by question_id;

-- ---------- Lencana ----------
create table badges (
  id          serial primary key,
  code        text unique not null,
  title       text not null,
  description text
);

create table user_badges (
  profile_id uuid not null references profiles(id) on delete cascade,
  badge_id   int  not null references badges(id),
  earned_at  timestamptz not null default now(),
  primary key (profile_id, badge_id)
);

-- ---------- Peringkat mingguan ----------
-- View ini sengaja berjalan dengan hak pemilik agar bisa membandingkan antar pengguna.
-- Ia hanya mengeluarkan label tampilan (inisial atau nama samaran), BUKAN id/email.
create view leaderboard_weekly as
select p.grade,
       p.id as profile_id,   -- batasi kolom ini di lapisan API agar tidak ikut tampil ke klien
       case when p.show_name_on_leaderboard
            then p.display_name
            else regexp_replace(p.display_name, '(\S)\S*', '\1.', 'g')
       end as label,
       sum(a.weighted_score) as points
from attempts a
join profiles p on p.id = a.profile_id
where a.finished_at >= date_trunc('week', now())
  and p.role = 'student'
group by p.grade, p.id, p.display_name, p.show_name_on_leaderboard;

-- ---------- Row Level Security (contoh dasar; lengkapi sebelum rilis) ----------
alter table profiles          enable row level security;
alter table attempts          enable row level security;
alter table attempt_answers   enable row level security;
alter table question_keys     enable row level security;   -- tanpa policy = tidak terbaca klien

create policy profiles_self on profiles
  for select using (id = auth.uid());
create policy profiles_self_update on profiles
  for update using (id = auth.uid()) with check (id = auth.uid());

create policy attempts_owner on attempts
  for all using (profile_id = auth.uid()) with check (profile_id = auth.uid());

create policy answers_owner on attempt_answers
  for all using (exists (select 1 from attempts t where t.id = attempt_id and t.profile_id = auth.uid()))
  with check (exists (select 1 from attempts t where t.id = attempt_id and t.profile_id = auth.uid()));

-- TODO sebelum rilis:
--  * policy untuk orang tua (via guardianships) dan guru (via classrooms)
--  * policy baca questions/question_options hanya untuk status 'published'
--  * RPC "submit_answer" yang memeriksa jawaban memakai question_keys di sisi server
--  * trigger: tepat 2 pilihan di student_subject_choices untuk kelas 12
