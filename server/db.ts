import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { SupabaseClient } from '@supabase/supabase-js';
import {
  getSupabaseClient,
  getSupabaseConfig,
  type SupabaseStorageStatus,
} from './supabaseClient.ts';
import type {
  AcademicYear,
  DashboardAnalytics,
  EnrichedGradeRow,
  GenderType,
  GradeRecord,
  QuizAttemptSummary,
  SemesterType,
  Student,
  StudentAccountView,
  TeacherAccountView,
} from '../src/types/school.ts';

export interface StoredStudentAccount {
  id: string;
  nis: string;
  passwordHash: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface StoredTeacherAccount {
  id: string;
  username: string;
  fullName: string;
  subject: string;
  passwordHash: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface StoredTeacherAuth {
  passwordHash: string;
  claimedAt: string;
}

export interface SchoolDatabase {
  teacherAuth: StoredTeacherAuth | null;
  teacherAccounts: StoredTeacherAccount[];
  academicYears: AcademicYear[];
  students: Student[];
  accounts: StoredStudentAccount[];
  grades: GradeRecord[];
  quizAttempts: QuizAttemptSummary[];
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_PATH = path.join(DATA_DIR, 'school_db.json');

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

export function computeFinalScore(
  quizScore: number | null,
  practiceScore: number | null,
  assignmentScore: number | null
): number | null {
  const components: Array<{ value: number; weight: number }> = [];
  if (quizScore !== null && Number.isFinite(quizScore)) {
    components.push({ value: quizScore, weight: 0.3 });
  }
  if (practiceScore !== null && Number.isFinite(practiceScore)) {
    components.push({ value: practiceScore, weight: 0.45 });
  }
  if (assignmentScore !== null && Number.isFinite(assignmentScore)) {
    components.push({ value: assignmentScore, weight: 0.25 });
  }
  if (components.length === 0) return null;
  const totalWeight = components.reduce((sum, item) => sum + item.weight, 0);
  const weightedSum = components.reduce((sum, item) => sum + item.value * item.weight, 0);
  return Math.round(weightedSum / totalWeight);
}

function createInitialDatabase(): SchoolDatabase {
  const now = new Date().toISOString();
  const ayPrev: AcademicYear = {
    id: 'ay-2024-genap',
    label: '2024/2025',
    semester: 'Genap',
    kkm: 75,
    isActive: false,
    createdAt: now,
  };
  const ayActive: AcademicYear = {
    id: 'ay-2025-ganjil',
    label: '2025/2026',
    semester: 'Ganjil',
    kkm: 75,
    isActive: true,
    createdAt: now,
  };

  const students: Student[] = [
    {
      id: 'stu-prev-1',
      nis: '2425001',
      name: 'Ahmad Fauzan Ramadhan',
      className: 'XI TJKT 1',
      academicYearId: ayPrev.id,
      gender: 'Laki-laki',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'stu-prev-2',
      nis: '2425002',
      name: 'Siti Nurhaliza Putri',
      className: 'XI TJKT 1',
      academicYearId: ayPrev.id,
      gender: 'Perempuan',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'stu-prev-3',
      nis: '2425003',
      name: 'Dimas Pratama Wijaya',
      className: 'XI TJKT 2',
      academicYearId: ayPrev.id,
      gender: 'Laki-laki',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'stu-prev-4',
      nis: '2425004',
      name: 'Nadia Kusuma Wardani',
      className: 'XI TJKT 2',
      academicYearId: ayPrev.id,
      gender: 'Perempuan',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'stu-act-1',
      nis: '2425001',
      name: 'Ahmad Fauzan Ramadhan',
      className: 'XII TJKT 1',
      academicYearId: ayActive.id,
      gender: 'Laki-laki',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'stu-act-2',
      nis: '2425002',
      name: 'Siti Nurhaliza Putri',
      className: 'XII TJKT 1',
      academicYearId: ayActive.id,
      gender: 'Perempuan',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'stu-act-3',
      nis: '2425003',
      name: 'Dimas Pratama Wijaya',
      className: 'XII TJKT 2',
      academicYearId: ayActive.id,
      gender: 'Laki-laki',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'stu-act-4',
      nis: '2526101',
      name: 'Bima Sakti Nugroho',
      className: 'XI TJKT 1',
      academicYearId: ayActive.id,
      gender: 'Laki-laki',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'stu-act-5',
      nis: '2526102',
      name: 'Rani Puspita Sari',
      className: 'XI TJKT 1',
      academicYearId: ayActive.id,
      gender: 'Perempuan',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'stu-act-6',
      nis: '2526103',
      name: 'Bagas Aditya Mahendra',
      className: 'XI TJKT 2',
      academicYearId: ayActive.id,
      gender: 'Laki-laki',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'stu-act-7',
      nis: '2526104',
      name: 'Dewi Anggraini Lestari',
      className: 'XI TJKT 2',
      academicYearId: ayActive.id,
      gender: 'Perempuan',
      createdAt: now,
      updatedAt: now,
    },
  ];

  const seedScores: Record<
    string,
    { q: number | null; p: number | null; a: number | null; fb: string }
  > = {
    'stu-prev-1': {
      q: 80,
      p: 86,
      a: 84,
      fb: 'Pemahaman topologi Point-to-Point dan konfigurasi Access Point sudah sangat baik.',
    },
    'stu-prev-2': {
      q: 87,
      p: 90,
      a: 88,
      fb: 'Sangat teliti saat melakukan site survey RSSI dan pemetaan kanal non-overlapping.',
    },
    'stu-prev-3': {
      q: 60,
      p: 72,
      a: 70,
      fb: 'Perlu pendampingan tambahan pada materi Fresnel Zone dan perhitungan Link Budget.',
    },
    'stu-prev-4': {
      q: 73,
      p: 78,
      a: 80,
      fb: 'Menunjukkan peningkatan baik pada praktik instalasi PoE dan keamanan WPA2/WPA3.',
    },
    'stu-act-1': {
      q: 87,
      p: 88,
      a: 85,
      fb: 'Konsisten tuntas. Mampu menganalisis interferensi kanal 2,4 GHz secara mandiri.',
    },
    'stu-act-2': {
      q: 93,
      p: 92,
      a: 90,
      fb: 'Capaian sangat memuaskan. Siap menjadi tutor sebaya pada praktik Multi-SSID VLAN.',
    },
    'stu-act-3': {
      q: 67,
      p: 74,
      a: 72,
      fb: 'Perlu penguatan konsep DHCP VLAN dan latihan kuis ulang untuk mencapai KKM 75.',
    },
    'stu-act-4': {
      q: 80,
      p: 82,
      a: 78,
      fb: 'Baik dalam perakitan kabel PoE dan pengujian jangkauan antena omnidirectional.',
    },
    'stu-act-5': {
      q: null,
      p: 84,
      a: 82,
      fb: 'Praktik instalasi selesai dengan baik; silakan kerjakan Quiz Interaktif 15 soal.',
    },
    'stu-act-6': {
      q: 60,
      p: 68,
      a: 70,
      fb: 'Belum mencapai KKM. Disarankan mengulang materi standar 802.11 dan analisis dBm.',
    },
    'stu-act-7': {
      q: null,
      p: 80,
      a: 85,
      fb: 'Menunggu penyelesaian Quiz Interaktif sebagai komponen nilai teori.',
    },
  };

  const grades: GradeRecord[] = students.map((student) => {
    const s = seedScores[student.id];
    const finalScore = computeFinalScore(s.q, s.p, s.a);
    return {
      id: `grd-${student.id}`,
      studentId: student.id,
      academicYearId: student.academicYearId,
      subject: 'Instalasi Jaringan Nirkabel',
      quizScore: s.q,
      practiceScore: s.p,
      assignmentScore: s.a,
      finalScore,
      feedback: s.fb,
      quizAttemptCount: s.q !== null ? 1 : 0,
      lastQuizAt: s.q !== null ? now : null,
      updatedAt: now,
    };
  });

  return {
    teacherAuth: null,
    teacherAccounts: [],
    academicYears: [ayPrev, ayActive],
    students,
    accounts: [],
    grades,
    quizAttempts: [],
  };
}

function readLocalDatabase(): SchoolDatabase {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DB_PATH)) {
    const initial = createInitialDatabase();
    writeLocalDatabase(initial);
    return initial;
  }
  const raw = fs.readFileSync(DB_PATH, 'utf-8');
  const parsed = JSON.parse(raw) as SchoolDatabase;
  if (!Array.isArray(parsed.teacherAccounts)) {
    parsed.teacherAccounts = [];
  }
  return parsed;
}

function writeLocalDatabase(db: SchoolDatabase): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpPath = `${DB_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(db, null, 2), 'utf-8');
  fs.renameSync(tmpPath, DB_PATH);
}

// --- Supabase Mapping & Repository Helpers ---
let lastStorageStatus: SupabaseStorageStatus = {
  backend: 'local',
  supabaseConfigured: false,
  supabaseReady: false,
  message: 'Menggunakan penyimpanan lokal server.',
};

export function getStorageStatus(): SupabaseStorageStatus {
  return lastStorageStatus;
}

async function seedSupabaseIfEmpty(supabase: SupabaseClient): Promise<void> {
  const [yearsCheck, teachersCheck] = await Promise.all([
    supabase.from('academic_years').select('id').limit(1),
    supabase.from('teacher_accounts').select('id').limit(1),
  ]);

  if (yearsCheck.error) throw yearsCheck.error;
  if (teachersCheck.error) throw teachersCheck.error;

  const hasRemoteYears = Boolean(yearsCheck.data && yearsCheck.data.length > 0);
  const hasRemoteTeachers = Boolean(teachersCheck.data && teachersCheck.data.length > 0);
  if (hasRemoteYears || hasRemoteTeachers) {
    return;
  }

  // Migrate existing local file data if present; otherwise seed defaults
  const source = fs.existsSync(DB_PATH) ? readLocalDatabase() : createInitialDatabase();

  if (source.teacherAuth) {
    const { error: taErr } = await supabase.from('teacher_auth').upsert(
      {
        id: 'primary',
        password_hash: source.teacherAuth.passwordHash,
        claimed_at: source.teacherAuth.claimedAt,
      },
      { onConflict: 'id', ignoreDuplicates: true }
    );
    if (taErr) throw taErr;
  }

  if (source.teacherAccounts.length > 0) {
    const teacherRows = source.teacherAccounts.map((t) => ({
      id: t.id,
      username: t.username,
      full_name: t.fullName,
      subject: t.subject,
      password_hash: t.passwordHash,
      is_active: t.isActive,
      created_at: t.createdAt,
      updated_at: t.updatedAt,
    }));
    const { error: tErr } = await supabase
      .from('teacher_accounts')
      .upsert(teacherRows, { onConflict: 'id', ignoreDuplicates: true });
    if (tErr) throw tErr;
  }

  if (source.academicYears.length > 0) {
    const yearRows = source.academicYears.map((y) => ({
      id: y.id,
      label: y.label,
      semester: y.semester,
      kkm: y.kkm,
      is_active: y.isActive,
      created_at: y.createdAt,
    }));
    const { error: yErr } = await supabase
      .from('academic_years')
      .upsert(yearRows, { onConflict: 'id', ignoreDuplicates: true });
    if (yErr) throw yErr;
  }

  if (source.students.length > 0) {
    const studentRows = source.students.map((s) => ({
      id: s.id,
      nis: s.nis,
      name: s.name,
      class_name: s.className,
      academic_year_id: s.academicYearId,
      gender: s.gender,
      created_at: s.createdAt,
      updated_at: s.updatedAt,
    }));
    const { error: sErr } = await supabase
      .from('students')
      .upsert(studentRows, { onConflict: 'id', ignoreDuplicates: true });
    if (sErr) throw sErr;
  }

  if (source.accounts.length > 0) {
    const accRows = source.accounts.map((a) => ({
      id: a.id,
      nis: a.nis,
      password_hash: a.passwordHash,
      is_active: a.isActive,
      created_at: a.createdAt,
      updated_at: a.updatedAt,
    }));
    const { error: aErr } = await supabase
      .from('student_accounts')
      .upsert(accRows, { onConflict: 'id', ignoreDuplicates: true });
    if (aErr) throw aErr;
  }

  if (source.grades.length > 0) {
    const gradeRows = source.grades.map((g) => ({
      id: g.id,
      student_id: g.studentId,
      academic_year_id: g.academicYearId,
      subject: g.subject,
      quiz_score: g.quizScore,
      practice_score: g.practiceScore,
      assignment_score: g.assignmentScore,
      final_score: g.finalScore,
      feedback: g.feedback,
      quiz_attempt_count: g.quizAttemptCount,
      last_quiz_at: g.lastQuizAt,
      updated_at: g.updatedAt,
    }));
    const { error: gErr } = await supabase
      .from('grades')
      .upsert(gradeRows, { onConflict: 'id', ignoreDuplicates: true });
    if (gErr) throw gErr;
  }

  if (source.quizAttempts.length > 0) {
    const attemptRows = source.quizAttempts.map((q) => ({
      id: q.id,
      nis: q.nis,
      student_id: q.studentId,
      academic_year_id: q.academicYearId,
      score: q.score,
      correct_count: q.correctCount,
      total_questions: q.totalQuestions,
      submitted_at: q.submittedAt,
    }));
    const { error: qErr } = await supabase
      .from('quiz_attempts')
      .upsert(attemptRows, { onConflict: 'id', ignoreDuplicates: true });
    if (qErr) throw qErr;
  }
}

async function loadFromSupabase(supabase: SupabaseClient): Promise<SchoolDatabase> {
  await seedSupabaseIfEmpty(supabase);

  const [
    authRes,
    teachersRes,
    yearsRes,
    studentsRes,
    stuAccRes,
    gradesRes,
    attemptsRes,
  ] = await Promise.all([
    supabase.from('teacher_auth').select('*').limit(1),
    supabase.from('teacher_accounts').select('*'),
    supabase.from('academic_years').select('*').order('created_at', { ascending: true }),
    supabase.from('students').select('*'),
    supabase.from('student_accounts').select('*'),
    supabase.from('grades').select('*'),
    supabase.from('quiz_attempts').select('*').order('submitted_at', { ascending: false }),
  ]);

  const firstError =
    authRes.error ||
    teachersRes.error ||
    yearsRes.error ||
    studentsRes.error ||
    stuAccRes.error ||
    gradesRes.error ||
    attemptsRes.error;

  if (firstError) {
    throw firstError;
  }

  const authRow = authRes.data?.[0];
  const teacherAuth: StoredTeacherAuth | null = authRow
    ? {
        passwordHash: String(authRow.password_hash),
        claimedAt: String(authRow.claimed_at),
      }
    : null;

  const teacherAccounts: StoredTeacherAccount[] = (teachersRes.data || []).map((r) => ({
    id: String(r.id),
    username: String(r.username),
    fullName: String(r.full_name),
    subject: String(r.subject),
    passwordHash: String(r.password_hash),
    isActive: Boolean(r.is_active),
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
  }));

  const academicYears: AcademicYear[] = (yearsRes.data || []).map((r) => ({
    id: String(r.id),
    label: String(r.label),
    semester: r.semester as SemesterType,
    kkm: Number(r.kkm),
    isActive: Boolean(r.is_active),
    createdAt: String(r.created_at),
  }));

  const students: Student[] = (studentsRes.data || []).map((r) => ({
    id: String(r.id),
    nis: String(r.nis),
    name: String(r.name),
    className: String(r.class_name),
    academicYearId: String(r.academic_year_id),
    gender: r.gender as GenderType,
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
  }));

  const accounts: StoredStudentAccount[] = (stuAccRes.data || []).map((r) => ({
    id: String(r.id),
    nis: String(r.nis),
    passwordHash: String(r.password_hash),
    isActive: Boolean(r.is_active),
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
  }));

  const grades: GradeRecord[] = (gradesRes.data || []).map((r) => ({
    id: String(r.id),
    studentId: String(r.student_id),
    academicYearId: String(r.academic_year_id),
    subject: String(r.subject),
    quizScore: r.quiz_score === null ? null : Number(r.quiz_score),
    practiceScore: r.practice_score === null ? null : Number(r.practice_score),
    assignmentScore: r.assignment_score === null ? null : Number(r.assignment_score),
    finalScore: r.final_score === null ? null : Number(r.final_score),
    feedback: String(r.feedback || ''),
    quizAttemptCount: Number(r.quiz_attempt_count || 0),
    lastQuizAt: r.last_quiz_at ? String(r.last_quiz_at) : null,
    updatedAt: String(r.updated_at),
  }));

  const quizAttempts: QuizAttemptSummary[] = (attemptsRes.data || []).map((r) => ({
    id: String(r.id),
    nis: String(r.nis),
    studentId: String(r.student_id),
    academicYearId: String(r.academic_year_id),
    score: Number(r.score),
    correctCount: Number(r.correct_count),
    totalQuestions: Number(r.total_questions),
    submittedAt: String(r.submitted_at),
  }));

  return {
    teacherAuth,
    teacherAccounts,
    academicYears,
    students,
    accounts,
    grades,
    quizAttempts,
  };
}

function formatSupabaseFailureMessage(err: unknown, usingServiceRole: boolean): string {
  const errObj = err as { code?: string; message?: string };
  const detail = errObj?.message || 'Gagal terhubung ke tabel Supabase.';
  if (errObj?.code === '42501' || /permission denied/i.test(detail)) {
    return usingServiceRole
      ? `Akses Supabase ditolak (${detail}). Periksa izin peran pada basis data Supabase.`
      : 'Akses Supabase ditolak oleh Row Level Security (42501). Ganti kunci di Secrets dengan SUPABASE_SERVICE_ROLE_KEY agar server dapat membaca dan menulis tabel.';
  }
  if (errObj?.code === 'PGRST205') {
    return 'Tabel Supabase belum dibuat. Jalankan skrip supabase/schema.sql pada SQL Editor Supabase Anda.';
  }
  return `Koneksi Supabase gagal (${detail}). Periksa SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY di panel Secrets.`;
}

export async function loadDatabase(): Promise<SchoolDatabase> {
  const cfg = getSupabaseConfig();
  const supabase = getSupabaseClient();

  if (!cfg.url || !cfg.key || !supabase) {
    lastStorageStatus = {
      backend: 'local',
      supabaseConfigured: false,
      supabaseReady: false,
      message:
        'SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY / SUPABASE_ANON_KEY belum diatur di panel Secrets. Menggunakan penyimpanan lokal.',
    };
    return readLocalDatabase();
  }

  try {
    const db = await loadFromSupabase(supabase);
    lastStorageStatus = {
      backend: 'supabase',
      supabaseConfigured: true,
      supabaseReady: true,
      message: 'Terhubung langsung ke basis data PostgreSQL Supabase.',
    };
    return db;
  } catch (err) {
    const message = formatSupabaseFailureMessage(err, cfg.usingServiceRole);
    console.error('[Supabase]', message);
    lastStorageStatus = {
      backend: 'local',
      supabaseConfigured: true,
      supabaseReady: false,
      message,
    };
    return readLocalDatabase();
  }
}

function isSupabaseActive(): SupabaseClient | null {
  if (lastStorageStatus.supabaseConfigured && !lastStorageStatus.supabaseReady) {
    throw new Error(lastStorageStatus.message);
  }
  if (!lastStorageStatus.supabaseReady) return null;
  return getSupabaseClient();
}

export async function saveTeacherAccount(
  account: StoredTeacherAccount,
  isNew: boolean
): Promise<void> {
  const supabase = isSupabaseActive();
  if (supabase) {
    const row = {
      id: account.id,
      username: account.username,
      full_name: account.fullName,
      subject: account.subject,
      password_hash: account.passwordHash,
      is_active: account.isActive,
      created_at: account.createdAt,
      updated_at: account.updatedAt,
    };
    const { error } = isNew
      ? await supabase.from('teacher_accounts').insert(row)
      : await supabase.from('teacher_accounts').update(row).eq('id', account.id);
    if (error) throw new Error(error.message);
    return;
  }

  const db = readLocalDatabase();
  const idx = db.teacherAccounts.findIndex((t) => t.id === account.id);
  if (idx >= 0) db.teacherAccounts[idx] = account;
  else db.teacherAccounts.push(account);
  writeLocalDatabase(db);
}

export async function removeTeacherAccount(id: string): Promise<void> {
  const supabase = isSupabaseActive();
  if (supabase) {
    const { error } = await supabase.from('teacher_accounts').delete().eq('id', id);
    if (error) throw new Error(error.message);
    return;
  }
  const db = readLocalDatabase();
  db.teacherAccounts = db.teacherAccounts.filter((t) => t.id !== id);
  writeLocalDatabase(db);
}

export async function saveAcademicYear(
  year: AcademicYear,
  isNew: boolean,
  deactivateOthers: boolean
): Promise<void> {
  const supabase = isSupabaseActive();
  if (supabase) {
    if (deactivateOthers) {
      const { error: deactErr } = await supabase
        .from('academic_years')
        .update({ is_active: false })
        .neq('id', year.id);
      if (deactErr) throw new Error(deactErr.message);
    }
    const row = {
      id: year.id,
      label: year.label,
      semester: year.semester,
      kkm: year.kkm,
      is_active: year.isActive,
      created_at: year.createdAt,
    };
    const { error } = isNew
      ? await supabase.from('academic_years').insert(row)
      : await supabase.from('academic_years').update(row).eq('id', year.id);
    if (error) throw new Error(error.message);
    return;
  }

  const db = readLocalDatabase();
  if (deactivateOthers) {
    for (const y of db.academicYears) {
      if (y.id !== year.id) y.isActive = false;
    }
  }
  const idx = db.academicYears.findIndex((y) => y.id === year.id);
  if (idx >= 0) db.academicYears[idx] = year;
  else db.academicYears.push(year);
  writeLocalDatabase(db);
}

export async function removeAcademicYear(
  id: string,
  activateFallbackId?: string
): Promise<void> {
  const supabase = isSupabaseActive();
  if (supabase) {
    const { error } = await supabase.from('academic_years').delete().eq('id', id);
    if (error) throw new Error(error.message);
    if (activateFallbackId) {
      const { error: fbErr } = await supabase
        .from('academic_years')
        .update({ is_active: true })
        .eq('id', activateFallbackId);
      if (fbErr) throw new Error(fbErr.message);
    }
    return;
  }

  const db = readLocalDatabase();
  db.academicYears = db.academicYears.filter((y) => y.id !== id);
  if (activateFallbackId) {
    const fb = db.academicYears.find((y) => y.id === activateFallbackId);
    if (fb) fb.isActive = true;
  }
  writeLocalDatabase(db);
}

export async function saveStudentWithGrade(
  student: Student,
  initialGrade: GradeRecord | null,
  oldAcademicYearId?: string
): Promise<void> {
  const supabase = isSupabaseActive();
  if (supabase) {
    const row = {
      id: student.id,
      nis: student.nis,
      name: student.name,
      class_name: student.className,
      academic_year_id: student.academicYearId,
      gender: student.gender,
      created_at: student.createdAt,
      updated_at: student.updatedAt,
    };
    if (initialGrade) {
      const { error: sErr } = await supabase.from('students').insert(row);
      if (sErr) throw new Error(sErr.message);
      const { error: gErr } = await supabase.from('grades').insert({
        id: initialGrade.id,
        student_id: initialGrade.studentId,
        academic_year_id: initialGrade.academicYearId,
        subject: initialGrade.subject,
        quiz_score: initialGrade.quizScore,
        practice_score: initialGrade.practiceScore,
        assignment_score: initialGrade.assignmentScore,
        final_score: initialGrade.finalScore,
        feedback: initialGrade.feedback,
        quiz_attempt_count: initialGrade.quizAttemptCount,
        last_quiz_at: initialGrade.lastQuizAt,
        updated_at: initialGrade.updatedAt,
      });
      if (gErr) throw new Error(gErr.message);
    } else {
      const { error: sErr } = await supabase
        .from('students')
        .update(row)
        .eq('id', student.id);
      if (sErr) throw new Error(sErr.message);
      if (oldAcademicYearId && oldAcademicYearId !== student.academicYearId) {
        const { error: moveErr } = await supabase
          .from('grades')
          .update({ academic_year_id: student.academicYearId })
          .eq('student_id', student.id)
          .eq('academic_year_id', oldAcademicYearId);
        if (moveErr) throw new Error(moveErr.message);
      }
    }
    return;
  }

  const db = readLocalDatabase();
  const idx = db.students.findIndex((s) => s.id === student.id);
  if (idx >= 0) db.students[idx] = student;
  else db.students.push(student);

  if (initialGrade) {
    db.grades.push(initialGrade);
  } else if (oldAcademicYearId && oldAcademicYearId !== student.academicYearId) {
    for (const g of db.grades) {
      if (g.studentId === student.id && g.academicYearId === oldAcademicYearId) {
        g.academicYearId = student.academicYearId;
      }
    }
  }
  writeLocalDatabase(db);
}

export async function removeStudent(id: string): Promise<void> {
  const supabase = isSupabaseActive();
  if (supabase) {
    const { error } = await supabase.from('students').delete().eq('id', id);
    if (error) throw new Error(error.message);
    return;
  }

  const db = readLocalDatabase();
  db.students = db.students.filter((s) => s.id !== id);
  db.grades = db.grades.filter((g) => g.studentId !== id);
  db.quizAttempts = db.quizAttempts.filter((a) => a.studentId !== id);
  writeLocalDatabase(db);
}

export async function saveStudentAccount(
  account: StoredStudentAccount,
  isNew: boolean
): Promise<void> {
  const supabase = isSupabaseActive();
  if (supabase) {
    const row = {
      id: account.id,
      nis: account.nis,
      password_hash: account.passwordHash,
      is_active: account.isActive,
      created_at: account.createdAt,
      updated_at: account.updatedAt,
    };
    const { error } = isNew
      ? await supabase.from('student_accounts').insert(row)
      : await supabase.from('student_accounts').update(row).eq('id', account.id);
    if (error) throw new Error(error.message);
    return;
  }

  const db = readLocalDatabase();
  const idx = db.accounts.findIndex((a) => a.id === account.id);
  if (idx >= 0) db.accounts[idx] = account;
  else db.accounts.push(account);
  writeLocalDatabase(db);
}

export async function removeStudentAccount(id: string): Promise<void> {
  const supabase = isSupabaseActive();
  if (supabase) {
    const { error } = await supabase.from('student_accounts').delete().eq('id', id);
    if (error) throw new Error(error.message);
    return;
  }

  const db = readLocalDatabase();
  db.accounts = db.accounts.filter((a) => a.id !== id);
  writeLocalDatabase(db);
}

export async function saveGradeRecord(
  grade: GradeRecord,
  isNew: boolean
): Promise<void> {
  const supabase = isSupabaseActive();
  if (supabase) {
    const row = {
      id: grade.id,
      student_id: grade.studentId,
      academic_year_id: grade.academicYearId,
      subject: grade.subject,
      quiz_score: grade.quizScore,
      practice_score: grade.practiceScore,
      assignment_score: grade.assignmentScore,
      final_score: grade.finalScore,
      feedback: grade.feedback,
      quiz_attempt_count: grade.quizAttemptCount,
      last_quiz_at: grade.lastQuizAt,
      updated_at: grade.updatedAt,
    };
    const { error } = isNew
      ? await supabase.from('grades').insert(row)
      : await supabase.from('grades').update(row).eq('id', grade.id);
    if (error) throw new Error(error.message);
    return;
  }

  const db = readLocalDatabase();
  const idx = db.grades.findIndex((g) => g.id === grade.id);
  if (idx >= 0) db.grades[idx] = grade;
  else db.grades.push(grade);
  writeLocalDatabase(db);
}

export async function saveQuizAttempt(attempt: QuizAttemptSummary): Promise<void> {
  const supabase = isSupabaseActive();
  if (supabase) {
    const { error } = await supabase.from('quiz_attempts').insert({
      id: attempt.id,
      nis: attempt.nis,
      student_id: attempt.studentId,
      academic_year_id: attempt.academicYearId,
      score: attempt.score,
      correct_count: attempt.correctCount,
      total_questions: attempt.totalQuestions,
      submitted_at: attempt.submittedAt,
    });
    if (error) throw new Error(error.message);
    return;
  }

  const db = readLocalDatabase();
  db.quizAttempts.unshift(attempt);
  writeLocalDatabase(db);
}

export function buildEnrichedGrades(
  db: SchoolDatabase,
  academicYearId?: string,
  className?: string,
  search?: string
): EnrichedGradeRow[] {
  const yearMap = new Map(db.academicYears.map((y) => [y.id, y]));
  const gradeMap = new Map(
    db.grades.map((g) => [`${g.studentId}::${g.academicYearId}`, g])
  );

  const normalizedSearch = (search || '').trim().toLowerCase();

  return db.students
    .filter((stu) => {
      if (academicYearId && academicYearId !== 'all' && stu.academicYearId !== academicYearId) {
        return false;
      }
      if (className && className !== 'all' && stu.className !== className) {
        return false;
      }
      if (normalizedSearch) {
        const matchNis = stu.nis.toLowerCase().includes(normalizedSearch);
        const matchName = stu.name.toLowerCase().includes(normalizedSearch);
        const matchClass = stu.className.toLowerCase().includes(normalizedSearch);
        if (!matchNis && !matchName && !matchClass) return false;
      }
      return true;
    })
    .map((student) => {
      const academicYear = yearMap.get(student.academicYearId) ?? {
        id: student.academicYearId,
        label: 'Tidak Diketahui',
        semester: 'Ganjil' as SemesterType,
        kkm: 75,
        isActive: false,
        createdAt: student.createdAt,
      };
      const existingGrade = gradeMap.get(`${student.id}::${student.academicYearId}`);
      const grade: GradeRecord = existingGrade ?? {
        id: `grd-${student.id}`,
        studentId: student.id,
        academicYearId: student.academicYearId,
        subject: 'Instalasi Jaringan Nirkabel',
        quizScore: null,
        practiceScore: null,
        assignmentScore: null,
        finalScore: null,
        feedback: '',
        quizAttemptCount: 0,
        lastQuizAt: null,
        updatedAt: student.updatedAt,
      };
      const isPassed =
        grade.finalScore === null ? null : grade.finalScore >= academicYear.kkm;
      return { student, academicYear, grade, isPassed };
    })
    .sort((a, b) => {
      const classCmp = a.student.className.localeCompare(b.student.className);
      if (classCmp !== 0) return classCmp;
      return a.student.name.localeCompare(b.student.name);
    });
}

export function buildAccountViews(db: SchoolDatabase): StudentAccountView[] {
  const yearMap = new Map(db.academicYears.map((y) => [y.id, y]));
  return db.accounts
    .map((acc) => {
      const matchedStudents = db.students.filter(
        (s) => s.nis.toLowerCase() === acc.nis.toLowerCase()
      );
      const studentName = matchedStudents[0]?.name ?? null;
      const classNames = Array.from(new Set(matchedStudents.map((s) => s.className)));
      const academicYears = Array.from(
        new Set(
          matchedStudents.map((s) => {
            const y = yearMap.get(s.academicYearId);
            return y ? `${y.label} (${y.semester})` : s.academicYearId;
          })
        )
      );
      return {
        id: acc.id,
        nis: acc.nis,
        isActive: acc.isActive,
        createdAt: acc.createdAt,
        updatedAt: acc.updatedAt,
        studentName,
        classNames,
        academicYears,
      };
    })
    .sort((a, b) => a.nis.localeCompare(b.nis));
}

export function buildTeacherAccountViews(db: SchoolDatabase): TeacherAccountView[] {
  return (db.teacherAccounts || [])
    .map((t) => ({
      id: t.id,
      username: t.username,
      fullName: t.fullName,
      subject: t.subject,
      isActive: t.isActive,
      createdAt: t.createdAt,
      updatedAt: t.updatedAt,
    }))
    .sort((a, b) => a.fullName.localeCompare(b.fullName));
}

export function buildDashboardAnalytics(
  db: SchoolDatabase,
  academicYearId?: string,
  className?: string
): DashboardAnalytics {
  const activeYear =
    db.academicYears.find((y) => y.isActive) ?? db.academicYears[0];
  const selectedYearId =
    academicYearId && academicYearId !== 'all'
      ? academicYearId
      : activeYear?.id ?? 'all';

  const selectedYear = db.academicYears.find((y) => y.id === selectedYearId);
  const kkm = selectedYear?.kkm ?? activeYear?.kkm ?? 75;

  const rows = buildEnrichedGrades(
    db,
    academicYearId === 'all' ? 'all' : selectedYearId,
    className
  );

  const gradedRows = rows.filter((r) => r.grade.finalScore !== null);
  const passedRows = gradedRows.filter((r) => (r.grade.finalScore ?? 0) >= r.academicYear.kkm);
  const remedialRows = gradedRows.filter((r) => (r.grade.finalScore ?? 0) < r.academicYear.kkm);
  const quizRows = rows.filter((r) => r.grade.quizScore !== null);

  const averageFinalScore =
    gradedRows.length > 0
      ? Math.round(
          (gradedRows.reduce((sum, r) => sum + (r.grade.finalScore ?? 0), 0) /
            gradedRows.length) *
            10
        ) / 10
      : 0;

  const averageQuizScore =
    quizRows.length > 0
      ? Math.round(
          (quizRows.reduce((sum, r) => sum + (r.grade.quizScore ?? 0), 0) /
            quizRows.length) *
            10
        ) / 10
      : 0;

  const passRate =
    gradedRows.length > 0
      ? Math.round((passedRows.length / gradedRows.length) * 100)
      : 0;

  const classMap = new Map<string, EnrichedGradeRow[]>();
  for (const row of rows) {
    const list = classMap.get(row.student.className) ?? [];
    list.push(row);
    classMap.set(row.student.className, list);
  }

  const classBreakdown = Array.from(classMap.entries())
    .map(([cls, list]) => {
      const clsGraded = list.filter((r) => r.grade.finalScore !== null);
      const clsPassed = clsGraded.filter(
        (r) => (r.grade.finalScore ?? 0) >= r.academicYear.kkm
      );
      const avg =
        clsGraded.length > 0
          ? Math.round(
              (clsGraded.reduce((s, r) => s + (r.grade.finalScore ?? 0), 0) /
                clsGraded.length) *
                10
            ) / 10
          : 0;
      const rate =
        clsGraded.length > 0
          ? Math.round((clsPassed.length / clsGraded.length) * 100)
          : 0;
      return {
        className: cls,
        totalStudents: list.length,
        gradedCount: clsGraded.length,
        passedCount: clsPassed.length,
        averageScore: avg,
        passRate: rate,
      };
    })
    .sort((a, b) => a.className.localeCompare(b.className));

  const yearComparison = db.academicYears.map((y) => {
    const yRows = buildEnrichedGrades(db, y.id, className);
    const yGraded = yRows.filter((r) => r.grade.finalScore !== null);
    const yPassed = yGraded.filter((r) => (r.grade.finalScore ?? 0) >= y.kkm);
    const avg =
      yGraded.length > 0
        ? Math.round(
            (yGraded.reduce((s, r) => s + (r.grade.finalScore ?? 0), 0) /
              yGraded.length) *
              10
          ) / 10
        : 0;
    const rate =
      yGraded.length > 0
        ? Math.round((yPassed.length / yGraded.length) * 100)
        : 0;
    return {
      academicYearId: y.id,
      label: `${y.label} ${y.semester}`,
      totalStudents: yRows.length,
      averageScore: avg,
      passRate: rate,
      kkm: y.kkm,
    };
  });

  const ranges = [
    { range: '< 60', min: 0, max: 59 },
    { range: '60 - 74', min: 60, max: 74 },
    { range: '75 - 84', min: 75, max: 84 },
    { range: '85 - 100', min: 85, max: 100 },
  ];

  const scoreDistribution = ranges.map((bucket) => ({
    range: bucket.range,
    count: gradedRows.filter((r) => {
      const score = r.grade.finalScore ?? 0;
      return score >= bucket.min && score <= bucket.max;
    }).length,
  }));

  const needsAttention = rows
    .filter(
      (r) =>
        (r.grade.finalScore !== null && r.grade.finalScore < r.academicYear.kkm) ||
        r.grade.quizScore === null
    )
    .slice(0, 8)
    .map(({ student, academicYear, grade }) => ({
      student,
      academicYear,
      grade,
    }));

  return {
    totalStudents: rows.length,
    gradedCount: gradedRows.length,
    passedCount: passedRows.length,
    remedialCount: remedialRows.length,
    ungradedCount: rows.length - gradedRows.length,
    passRate,
    averageFinalScore,
    averageQuizScore,
    kkm,
    classBreakdown,
    yearComparison,
    scoreDistribution,
    needsAttention,
  };
}

export function isValidGender(val: unknown): val is GenderType {
  return val === 'Laki-laki' || val === 'Perempuan';
}

export function isValidSemester(val: unknown): val is SemesterType {
  return val === 'Ganjil' || val === 'Genap';
}
