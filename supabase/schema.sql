-- Skema Basis Data PostgreSQL untuk SiNilai Nirkabel (Supabase)
-- Jalankan skrip ini di Supabase Dashboard -> SQL Editor

create table if not exists public.teacher_auth (
  id text primary key,
  password_hash text not null,
  claimed_at timestamptz not null default now()
);

create table if not exists public.teacher_accounts (
  id text primary key,
  username text not null unique,
  full_name text not null,
  subject text not null default 'Instalasi Jaringan Nirkabel',
  password_hash text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.academic_years (
  id text primary key,
  label text not null,
  semester text not null check (semester in ('Ganjil', 'Genap')),
  kkm integer not null check (kkm >= 50 and kkm <= 95),
  is_active boolean not null default false,
  created_at timestamptz not null default now(),
  constraint academic_years_label_semester_unique unique (label, semester)
);

create table if not exists public.students (
  id text primary key,
  nis text not null,
  name text not null,
  class_name text not null,
  academic_year_id text not null references public.academic_years(id) on delete restrict,
  gender text not null check (gender in ('Laki-laki', 'Perempuan')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint students_nis_academic_year_unique unique (nis, academic_year_id)
);

create table if not exists public.student_accounts (
  id text primary key,
  nis text not null unique,
  password_hash text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.grades (
  id text primary key,
  student_id text not null references public.students(id) on delete cascade,
  academic_year_id text not null references public.academic_years(id) on delete cascade,
  subject text not null default 'Instalasi Jaringan Nirkabel',
  quiz_score integer check (quiz_score is null or (quiz_score >= 0 and quiz_score <= 100)),
  practice_score integer check (practice_score is null or (practice_score >= 0 and practice_score <= 100)),
  assignment_score integer check (assignment_score is null or (assignment_score >= 0 and assignment_score <= 100)),
  final_score integer check (final_score is null or (final_score >= 0 and final_score <= 100)),
  feedback text not null default '',
  quiz_attempt_count integer not null default 0,
  last_quiz_at timestamptz,
  updated_at timestamptz not null default now(),
  constraint grades_student_year_unique unique (student_id, academic_year_id)
);

create table if not exists public.quiz_attempts (
  id text primary key,
  nis text not null,
  student_id text not null references public.students(id) on delete cascade,
  academic_year_id text not null references public.academic_years(id) on delete cascade,
  score integer not null check (score >= 0 and score <= 100),
  correct_count integer not null,
  total_questions integer not null,
  submitted_at timestamptz not null default now()
);

create index if not exists idx_students_academic_year on public.students(academic_year_id);
create index if not exists idx_students_nis on public.students(nis);
create index if not exists idx_grades_student_year on public.grades(student_id, academic_year_id);
create index if not exists idx_quiz_attempts_nis on public.quiz_attempts(nis);

-- Aktifkan Row Level Security (RLS) pada seluruh tabel
alter table public.teacher_auth enable row level security;
alter table public.teacher_accounts enable row level security;
alter table public.academic_years enable row level security;
alter table public.students enable row level security;
alter table public.student_accounts enable row level security;
alter table public.grades enable row level security;
alter table public.quiz_attempts enable row level security;

-- Catatan Keamanan:
-- Gunakan SUPABASE_SERVICE_ROLE_KEY pada panel Secrets agar hanya server Express
-- yang memiliki akses penuh ke tabel di atas sementara akses publik anon tetap tertutup.
--
-- Jika sementara hanya menggunakan SUPABASE_ANON_KEY dari server Express, Anda dapat
-- menambahkan policy eksplisit di Supabase Dashboard sesuai kebutuhan pengujian internal.
