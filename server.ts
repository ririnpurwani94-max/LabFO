import crypto from 'node:crypto';
import path from 'node:path';
import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';
import {
  buildAccountViews,
  buildDashboardAnalytics,
  buildEnrichedGrades,
  buildTeacherAccountViews,
  computeFinalScore,
  getStorageStatus,
  hashPassword,
  isValidGender,
  isValidSemester,
  loadDatabase,
  removeAcademicYear,
  removeStudent,
  removeStudentAccount,
  removeTeacherAccount,
  saveAcademicYear,
  saveGradeRecord,
  saveQuizAttempt,
  saveStudentAccount,
  saveStudentWithGrade,
  saveTeacherAccount,
  type SchoolDatabase,
  verifyPassword,
} from './server/db.ts';
import { WIRELESS_QUIZ_BANK } from './server/quizBank.ts';
import type {
  AcademicYear,
  GradeRecord,
  QuizAttemptSummary,
  QuizReviewItem,
  Student,
  StudentSessionUser,
  TeacherSessionProfile,
} from './src/types/school.ts';

dotenv.config();

const PORT = Number(process.env.PORT) || 3000;
const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length > 0
    ? process.env.SESSION_SECRET.trim()
    : crypto.randomBytes(32).toString('hex');

interface SessionTokenPayload {
  role: 'teacher' | 'student';
  teacherId?: string | null;
  teacherUsername?: string;
  teacherName?: string;
  teacherSubject?: string;
  nis?: string;
  studentId?: string;
  academicYearId?: string;
  exp: number;
}

function signSessionToken(payload: Omit<SessionTokenPayload, 'exp'>): string {
  const fullPayload: SessionTokenPayload = {
    ...payload,
    exp: Date.now() + 1000 * 60 * 60 * 12,
  };
  const encoded = Buffer.from(JSON.stringify(fullPayload), 'utf-8').toString('base64url');
  const signature = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${signature}`;
}

function verifySessionToken(token: string): SessionTokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, providedSig] = parts;
  if (!encoded || !providedSig) return null;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');
  const a = Buffer.from(providedSig, 'utf-8');
  const b = Buffer.from(expectedSig, 'utf-8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf-8')
    ) as SessionTokenPayload;
    if (!parsed.exp || Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

interface AuthenticatedRequest extends Request {
  session?: SessionTokenPayload;
}

function extractBearer(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  return authHeader.slice(7).trim();
}

function requireTeacher(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const token = extractBearer(req);
  if (!token) {
    res.status(401).json({ error: 'Sesi guru diperlukan. Silakan masuk terlebih dahulu.' });
    return;
  }
  const payload = verifySessionToken(token);
  if (!payload || payload.role !== 'teacher') {
    res.status(401).json({ error: 'Sesi guru tidak valid atau telah berakhir.' });
    return;
  }
  req.session = payload;
  next();
}

function requireStudent(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const token = extractBearer(req);
  if (!token) {
    res.status(401).json({ error: 'Silakan login dengan NIS dan kata sandi terlebih dahulu.' });
    return;
  }
  const payload = verifySessionToken(token);
  if (!payload || payload.role !== 'student' || !payload.nis || !payload.studentId) {
    res.status(401).json({ error: 'Sesi siswa tidak valid atau telah berakhir.' });
    return;
  }
  req.session = payload;
  next();
}

function getTeacherAuthMode(
  db: SchoolDatabase
): 'env' | 'accounts' | 'claimed' | 'unclaimed' {
  if (process.env.TEACHER_PASSCODE && process.env.TEACHER_PASSCODE.trim().length > 0) {
    return 'env';
  }
  if (db.teacherAccounts && db.teacherAccounts.length > 0) {
    return 'accounts';
  }
  if (db.teacherAuth && db.teacherAuth.passwordHash) {
    return 'claimed';
  }
  return 'unclaimed';
}

function buildStudentSessionUser(
  db: SchoolDatabase,
  nis: string,
  preferredYearId?: string
): StudentSessionUser | null {
  const yearMap = new Map(db.academicYears.map((y) => [y.id, y]));
  const enrollmentsRaw = db.students.filter(
    (s) => s.nis.toLowerCase() === nis.toLowerCase()
  );
  if (enrollmentsRaw.length === 0) return null;

  const enrollments = enrollmentsRaw
    .map((stu) => {
      const y = yearMap.get(stu.academicYearId);
      return {
        studentId: stu.id,
        academicYearId: stu.academicYearId,
        academicYearLabel: y?.label ?? 'Tahun Ajaran',
        semester: y?.semester ?? ('Ganjil' as const),
        className: stu.className,
        isActiveYear: y?.isActive ?? false,
      };
    })
    .sort((a, b) => Number(b.isActiveYear) - Number(a.isActiveYear));

  const selectedEnrollment =
    enrollments.find((e) => e.academicYearId === preferredYearId) ??
    enrollments.find((e) => e.isActiveYear) ??
    enrollments[0];

  const selectedStudent = enrollmentsRaw.find(
    (s) => s.id === selectedEnrollment.studentId
  )!;
  const selectedYear = yearMap.get(selectedEnrollment.academicYearId);
  const latestGrade =
    db.grades.find(
      (g) =>
        g.studentId === selectedStudent.id &&
        g.academicYearId === selectedEnrollment.academicYearId
    ) ?? null;

  return {
    nis: selectedStudent.nis,
    studentId: selectedStudent.id,
    name: selectedStudent.name,
    className: selectedStudent.className,
    academicYearId: selectedEnrollment.academicYearId,
    academicYearLabel: selectedEnrollment.academicYearLabel,
    semester: selectedEnrollment.semester,
    kkm: selectedYear?.kkm ?? 75,
    enrollments,
    latestGrade,
  };
}

function parseScoreInput(val: unknown): { ok: true; value: number | null } | { ok: false } {
  if (val === null || val === undefined || val === '') {
    return { ok: true, value: null };
  }
  const num = Number(val);
  if (!Number.isFinite(num) || num < 0 || num > 100) {
    return { ok: false };
  }
  return { ok: true, value: Math.round(num) };
}

function handleRouteError(res: Response, err: unknown, fallbackMsg: string) {
  const message = err instanceof Error ? err.message : fallbackMsg;
  res.status(500).json({ error: message });
}

async function createApp() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  await loadDatabase();

  app.get('/api/health', async (_req, res) => {
    await loadDatabase();
    const status = getStorageStatus();
    res.json({ ok: true, backend: status.backend, supabaseReady: status.supabaseReady });
  });

  app.get('/api/storage-status', requireTeacher, async (_req, res) => {
    await loadDatabase();
    res.json({ status: getStorageStatus() });
  });

  // --- Teacher Auth Routes ---
  app.get('/api/auth/teacher-status', async (_req, res) => {
    try {
      const db = await loadDatabase();
      res.json({
        mode: getTeacherAuthMode(db),
        hasNamedAccounts: db.teacherAccounts.length > 0,
        hasLegacyAuth: Boolean(db.teacherAuth && db.teacherAuth.passwordHash),
      });
    } catch (err) {
      handleRouteError(res, err, 'Gagal memuat status autentikasi guru.');
    }
  });

  app.post('/api/auth/teacher-claim', async (req, res) => {
    try {
      const db = await loadDatabase();
      const mode = getTeacherAuthMode(db);
      if (mode !== 'unclaimed') {
        res.status(409).json({
          error: 'Akun atau kata sandi guru sudah dikonfigurasi. Silakan masuk melalui formulir login.',
        });
        return;
      }

      const username =
        typeof req.body?.username === 'string' && req.body.username.trim().length > 0
          ? req.body.username.trim()
          : 'guru_admin';
      const fullName =
        typeof req.body?.fullName === 'string' && req.body.fullName.trim().length > 0
          ? req.body.fullName.trim()
          : 'Guru Pengelola SMK';
      const subject =
        typeof req.body?.subject === 'string' && req.body.subject.trim().length > 0
          ? req.body.subject.trim()
          : 'Instalasi Jaringan Nirkabel';
      const password = typeof req.body?.password === 'string' ? req.body.password : '';

      if (!/^[A-Za-z0-9._@-]{3,40}$/.test(username)) {
        res.status(400).json({
          error:
            'Username/NIP guru harus 3–40 karakter tanpa spasi (huruf, angka, titik, garis bawah, atau @).',
        });
        return;
      }
      if (fullName.length < 3 || fullName.length > 80) {
        res.status(400).json({ error: 'Nama lengkap guru harus antara 3–80 karakter.' });
        return;
      }
      if (password.trim().length < 6) {
        res.status(400).json({ error: 'Kata sandi guru minimal 6 karakter.' });
        return;
      }

      const now = new Date().toISOString();
      const newTeacher = {
        id: `tch-${crypto.randomUUID().slice(0, 8)}`,
        username,
        fullName,
        subject,
        passwordHash: hashPassword(password),
        isActive: true,
        createdAt: now,
        updatedAt: now,
      };
      await saveTeacherAccount(newTeacher, true);

      const teacher: TeacherSessionProfile = {
        teacherId: newTeacher.id,
        username: newTeacher.username,
        fullName: newTeacher.fullName,
        subject: newTeacher.subject,
      };

      const token = signSessionToken({
        role: 'teacher',
        teacherId: teacher.teacherId,
        teacherUsername: teacher.username,
        teacherName: teacher.fullName,
        teacherSubject: teacher.subject,
      });
      res.json({ token, mode: 'accounts', teacher });
    } catch (err) {
      handleRouteError(res, err, 'Gagal membuat akun guru pertama.');
    }
  });

  app.post('/api/auth/teacher-login', async (req, res) => {
    try {
      const db = await loadDatabase();
      const mode = getTeacherAuthMode(db);
      if (mode === 'unclaimed') {
        res.status(400).json({ error: 'Silakan buat akun guru pertama kali terlebih dahulu.' });
        return;
      }

      const username = typeof req.body?.username === 'string' ? req.body.username.trim() : '';
      const password = typeof req.body?.password === 'string' ? req.body.password : '';
      if (!password) {
        res.status(400).json({ error: 'Masukkan kata sandi guru.' });
        return;
      }

      let matchedAccount = username
        ? db.teacherAccounts.find(
            (t) => t.username.toLowerCase() === username.toLowerCase()
          )
        : undefined;

      if (!matchedAccount && username) {
        const byName = db.teacherAccounts.filter(
          (t) => t.fullName.toLowerCase() === username.toLowerCase()
        );
        if (byName.length === 1) {
          matchedAccount = byName[0];
        }
      }

      // In env mode, TEACHER_PASSCODE is always accepted as primary admin credential
      if (mode === 'env') {
        const expected = process.env.TEACHER_PASSCODE!.trim();
        const a = Buffer.from(password, 'utf-8');
        const b = Buffer.from(expected, 'utf-8');
        if (a.length === b.length && crypto.timingSafeEqual(a, b)) {
          const teacher: TeacherSessionProfile =
            matchedAccount && matchedAccount.isActive
              ? {
                  teacherId: matchedAccount.id,
                  username: matchedAccount.username,
                  fullName: matchedAccount.fullName,
                  subject: matchedAccount.subject,
                }
              : {
                  teacherId: null,
                  username: username || 'guru',
                  fullName: 'Guru Pengelola SMK',
                  subject: 'Instalasi Jaringan Nirkabel',
                };
          const token = signSessionToken({
            role: 'teacher',
            teacherId: teacher.teacherId,
            teacherUsername: teacher.username,
            teacherName: teacher.fullName,
            teacherSubject: teacher.subject,
          });
          res.json({ token, mode, teacher });
          return;
        }
      }

      if (matchedAccount) {
        if (!verifyPassword(password, matchedAccount.passwordHash)) {
          res.status(401).json({ error: 'Username/NIP atau kata sandi guru tidak sesuai.' });
          return;
        }
        if (!matchedAccount.isActive) {
          res.status(403).json({
            error: 'Akun guru ini sedang dinonaktifkan. Hubungi pengelola sistem sekolah.',
          });
          return;
        }
        const teacher: TeacherSessionProfile = {
          teacherId: matchedAccount.id,
          username: matchedAccount.username,
          fullName: matchedAccount.fullName,
          subject: matchedAccount.subject,
        };
        const token = signSessionToken({
          role: 'teacher',
          teacherId: teacher.teacherId,
          teacherUsername: teacher.username,
          teacherName: teacher.fullName,
          teacherSubject: teacher.subject,
        });
        res.json({ token, mode, teacher });
        return;
      }

      if (db.teacherAuth && (!username || username.toLowerCase() === 'guru')) {
        if (verifyPassword(password, db.teacherAuth.passwordHash)) {
          const teacher: TeacherSessionProfile = {
            teacherId: null,
            username: 'guru',
            fullName: 'Guru Pengelola SMK',
            subject: 'Instalasi Jaringan Nirkabel',
          };
          const token = signSessionToken({
            role: 'teacher',
            teacherId: null,
            teacherUsername: teacher.username,
            teacherName: teacher.fullName,
            teacherSubject: teacher.subject,
          });
          res.json({ token, mode, teacher });
          return;
        }
      }

      res.status(401).json({
        error:
          mode === 'accounts'
            ? 'Username/NIP atau kata sandi guru tidak sesuai.'
            : 'Kata sandi guru tidak sesuai.',
      });
    } catch (err) {
      handleRouteError(res, err, 'Gagal memverifikasi login guru.');
    }
  });

  app.get('/api/auth/teacher-me', requireTeacher, (req: AuthenticatedRequest, res) => {
    const s = req.session!;
    const teacher: TeacherSessionProfile = {
      teacherId: s.teacherId ?? null,
      username: s.teacherUsername ?? 'guru',
      fullName: s.teacherName ?? 'Guru Pengelola SMK',
      subject: s.teacherSubject ?? 'Instalasi Jaringan Nirkabel',
    };
    res.json({ teacher });
  });

  // --- Student Auth & Quiz Routes ---
  app.post('/api/auth/student-login', async (req, res) => {
    try {
      const db = await loadDatabase();
      const nis = typeof req.body?.nis === 'string' ? req.body.nis.trim() : '';
      const password = typeof req.body?.password === 'string' ? req.body.password : '';

      if (!nis || !password) {
        res.status(400).json({ error: 'NIS dan kata sandi wajib diisi.' });
        return;
      }

      const account = db.accounts.find(
        (acc) => acc.nis.toLowerCase() === nis.toLowerCase()
      );
      if (!account || !verifyPassword(password, account.passwordHash)) {
        res.status(401).json({ error: 'NIS atau kata sandi siswa tidak sesuai.' });
        return;
      }
      if (!account.isActive) {
        res.status(403).json({
          error:
            'Akun siswa sedang dinonaktifkan. Hubungi guru mata pelajaran untuk mengaktifkan kembali.',
        });
        return;
      }

      const studentUser = buildStudentSessionUser(db, account.nis);
      if (!studentUser) {
        res.status(404).json({
          error: 'Data siswa untuk NIS tersebut belum terdaftar pada tahun ajaran mana pun.',
        });
        return;
      }

      const token = signSessionToken({
        role: 'student',
        nis: studentUser.nis,
        studentId: studentUser.studentId,
        academicYearId: studentUser.academicYearId,
      });
      const attempts = db.quizAttempts.filter(
        (a) => a.nis.toLowerCase() === studentUser.nis.toLowerCase()
      );

      res.json({ token, student: studentUser, attempts });
    } catch (err) {
      handleRouteError(res, err, 'Gagal masuk sebagai siswa.');
    }
  });

  app.get('/api/student/me', requireStudent, async (req: AuthenticatedRequest, res) => {
    try {
      const db = await loadDatabase();
      const session = req.session!;
      const studentUser = buildStudentSessionUser(
        db,
        session.nis!,
        session.academicYearId
      );
      if (!studentUser) {
        res.status(404).json({ error: 'Data siswa tidak ditemukan.' });
        return;
      }
      const attempts = db.quizAttempts.filter(
        (a) => a.nis.toLowerCase() === studentUser.nis.toLowerCase()
      );
      res.json({ student: studentUser, attempts });
    } catch (err) {
      handleRouteError(res, err, 'Gagal memuat profil siswa.');
    }
  });

  app.post('/api/student/select-year', requireStudent, async (req: AuthenticatedRequest, res) => {
    try {
      const db = await loadDatabase();
      const session = req.session!;
      const academicYearId =
        typeof req.body?.academicYearId === 'string' ? req.body.academicYearId.trim() : '';

      const matched = db.students.find(
        (s) =>
          s.nis.toLowerCase() === session.nis!.toLowerCase() &&
          s.academicYearId === academicYearId
      );
      if (!matched) {
        res.status(400).json({ error: 'Siswa tidak terdaftar pada tahun ajaran yang dipilih.' });
        return;
      }

      const studentUser = buildStudentSessionUser(db, session.nis!, academicYearId)!;
      const token = signSessionToken({
        role: 'student',
        nis: studentUser.nis,
        studentId: studentUser.studentId,
        academicYearId: studentUser.academicYearId,
      });
      res.json({ token, student: studentUser });
    } catch (err) {
      handleRouteError(res, err, 'Gagal memilih tahun ajaran.');
    }
  });

  app.get('/api/quiz/questions', requireStudent, (_req, res) => {
    const publicQuestions = WIRELESS_QUIZ_BANK.map((q) => ({
      id: q.id,
      number: q.number,
      topic: q.topic,
      question: q.question,
      options: q.options,
    }));
    res.json({
      subject: 'Instalasi Jaringan Nirkabel',
      totalQuestions: publicQuestions.length,
      questions: publicQuestions,
    });
  });

  app.post('/api/quiz/submit', requireStudent, async (req: AuthenticatedRequest, res) => {
    try {
      const db = await loadDatabase();
      const session = req.session!;
      const answers = req.body?.answers as Record<string, unknown> | undefined;

      if (!answers || typeof answers !== 'object') {
        res.status(400).json({ error: 'Format jawaban kuis tidak valid.' });
        return;
      }

      const student = db.students.find(
        (s) =>
          s.id === session.studentId &&
          s.nis.toLowerCase() === session.nis!.toLowerCase()
      );
      if (!student) {
        res.status(404).json({ error: 'Data siswa tidak ditemukan di database.' });
        return;
      }

      const academicYear = db.academicYears.find((y) => y.id === student.academicYearId);
      const kkm = academicYear?.kkm ?? 75;

      let correctCount = 0;
      const review: QuizReviewItem[] = WIRELESS_QUIZ_BANK.map((q) => {
        const rawSelected = answers[q.id];
        const selectedIndex =
          typeof rawSelected === 'number' &&
          Number.isInteger(rawSelected) &&
          rawSelected >= 0 &&
          rawSelected < q.options.length
            ? rawSelected
            : null;
        const isCorrect = selectedIndex === q.correctIndex;
        if (isCorrect) correctCount += 1;

        return {
          questionId: q.id,
          number: q.number,
          topic: q.topic,
          question: q.question,
          options: q.options,
          selectedIndex,
          correctIndex: q.correctIndex,
          isCorrect,
          explanation: q.explanation,
        };
      });

      const score = Math.round((correctCount / WIRELESS_QUIZ_BANK.length) * 100);
      const now = new Date().toISOString();

      const attempt: QuizAttemptSummary = {
        id: `qatt-${crypto.randomUUID().slice(0, 8)}`,
        nis: student.nis,
        studentId: student.id,
        academicYearId: student.academicYearId,
        score,
        correctCount,
        totalQuestions: WIRELESS_QUIZ_BANK.length,
        submittedAt: now,
      };
      await saveQuizAttempt(attempt);

      const existingGrade = db.grades.find(
        (g) => g.studentId === student.id && g.academicYearId === student.academicYearId
      );

      let gradeRecord: GradeRecord;
      if (!existingGrade) {
        gradeRecord = {
          id: `grd-${student.id}`,
          studentId: student.id,
          academicYearId: student.academicYearId,
          subject: 'Instalasi Jaringan Nirkabel',
          quizScore: score,
          practiceScore: null,
          assignmentScore: null,
          finalScore: computeFinalScore(score, null, null),
          feedback: '',
          quizAttemptCount: 1,
          lastQuizAt: now,
          updatedAt: now,
        };
        await saveGradeRecord(gradeRecord, true);
      } else {
        gradeRecord = {
          ...existingGrade,
          quizScore: score,
          quizAttemptCount: (existingGrade.quizAttemptCount || 0) + 1,
          lastQuizAt: now,
          finalScore: computeFinalScore(
            score,
            existingGrade.practiceScore,
            existingGrade.assignmentScore
          ),
          updatedAt: now,
        };
        await saveGradeRecord(gradeRecord, false);
      }

      res.json({
        attempt,
        kkm,
        passed: score >= kkm,
        grade: gradeRecord,
        review,
      });
    } catch (err) {
      handleRouteError(res, err, 'Gagal menyimpan hasil quiz.');
    }
  });

  // --- Teacher Protected Endpoints ---
  app.get('/api/academic-years', requireTeacher, async (_req, res) => {
    try {
      const db = await loadDatabase();
      res.json({ academicYears: db.academicYears });
    } catch (err) {
      handleRouteError(res, err, 'Gagal memuat tahun ajaran.');
    }
  });

  app.post('/api/academic-years', requireTeacher, async (req, res) => {
    try {
      const db = await loadDatabase();
      const label = typeof req.body?.label === 'string' ? req.body.label.trim() : '';
      const semester = req.body?.semester;
      const kkmRaw = Number(req.body?.kkm ?? 75);
      const isActive = Boolean(req.body?.isActive);

      if (!/^\d{4}\/\d{4}$/.test(label)) {
        res.status(400).json({
          error: 'Format tahun ajaran harus YYYY/YYYY, contoh: 2025/2026.',
        });
        return;
      }
      if (!isValidSemester(semester)) {
        res.status(400).json({ error: 'Semester harus Ganjil atau Genap.' });
        return;
      }
      if (!Number.isFinite(kkmRaw) || kkmRaw < 50 || kkmRaw > 95) {
        res.status(400).json({ error: 'Nilai KKM harus berada di antara 50 dan 95.' });
        return;
      }

      const duplicate = db.academicYears.find(
        (y) => y.label.toLowerCase() === label.toLowerCase() && y.semester === semester
      );
      if (duplicate) {
        res.status(409).json({
          error: `Tahun ajaran ${label} semester ${semester} sudah tersedia.`,
        });
        return;
      }

      const newYear: AcademicYear = {
        id: `ay-${crypto.randomUUID().slice(0, 8)}`,
        label,
        semester,
        kkm: Math.round(kkmRaw),
        isActive: isActive || db.academicYears.length === 0,
        createdAt: new Date().toISOString(),
      };
      await saveAcademicYear(newYear, true, newYear.isActive);
      res.status(201).json({ academicYear: newYear });
    } catch (err) {
      handleRouteError(res, err, 'Gagal menambahkan tahun ajaran.');
    }
  });

  app.put('/api/academic-years/:id', requireTeacher, async (req, res) => {
    try {
      const db = await loadDatabase();
      const target = db.academicYears.find((y) => y.id === req.params.id);
      if (!target) {
        res.status(404).json({ error: 'Tahun ajaran tidak ditemukan.' });
        return;
      }

      const label =
        typeof req.body?.label === 'string' ? req.body.label.trim() : target.label;
      const semester = req.body?.semester ?? target.semester;
      const kkmRaw = req.body?.kkm !== undefined ? Number(req.body.kkm) : target.kkm;
      const isActive =
        req.body?.isActive !== undefined ? Boolean(req.body.isActive) : target.isActive;

      if (!/^\d{4}\/\d{4}$/.test(label)) {
        res.status(400).json({ error: 'Format tahun ajaran harus YYYY/YYYY.' });
        return;
      }
      if (!isValidSemester(semester)) {
        res.status(400).json({ error: 'Semester harus Ganjil atau Genap.' });
        return;
      }
      if (!Number.isFinite(kkmRaw) || kkmRaw < 50 || kkmRaw > 95) {
        res.status(400).json({ error: 'Nilai KKM harus berada di antara 50 dan 95.' });
        return;
      }

      const duplicate = db.academicYears.find(
        (y) =>
          y.id !== target.id &&
          y.label.toLowerCase() === label.toLowerCase() &&
          y.semester === semester
      );
      if (duplicate) {
        res.status(409).json({
          error: `Tahun ajaran ${label} semester ${semester} sudah tersedia.`,
        });
        return;
      }

      const updated: AcademicYear = {
        ...target,
        label,
        semester,
        kkm: Math.round(kkmRaw),
        isActive,
      };
      await saveAcademicYear(updated, false, isActive);
      res.json({ academicYear: updated });
    } catch (err) {
      handleRouteError(res, err, 'Gagal memperbarui tahun ajaran.');
    }
  });

  app.delete('/api/academic-years/:id', requireTeacher, async (req, res) => {
    try {
      const db = await loadDatabase();
      const target = db.academicYears.find((y) => y.id === req.params.id);
      if (!target) {
        res.status(404).json({ error: 'Tahun ajaran tidak ditemukan.' });
        return;
      }

      const hasStudents = db.students.some((s) => s.academicYearId === target.id);
      if (hasStudents) {
        res.status(409).json({
          error:
            'Tahun ajaran tidak dapat dihapus karena masih memiliki data siswa terdaftar. Hapus atau pindahkan siswa terlebih dahulu.',
        });
        return;
      }

      const remaining = db.academicYears.filter((y) => y.id !== target.id);
      const fallbackId = target.isActive && remaining.length > 0 ? remaining[0].id : undefined;
      await removeAcademicYear(target.id, fallbackId);
      res.json({ deleted: true });
    } catch (err) {
      handleRouteError(res, err, 'Gagal menghapus tahun ajaran.');
    }
  });

  // --- Students ---
  app.get('/api/students', requireTeacher, async (req, res) => {
    try {
      const db = await loadDatabase();
      const academicYearId =
        typeof req.query.academicYearId === 'string' ? req.query.academicYearId : undefined;
      const className =
        typeof req.query.className === 'string' ? req.query.className : undefined;
      const search = typeof req.query.search === 'string' ? req.query.search : undefined;
      const rows = buildEnrichedGrades(db, academicYearId, className, search);
      res.json({
        students: rows.map((r) => r.student),
        rows,
      });
    } catch (err) {
      handleRouteError(res, err, 'Gagal memuat data siswa.');
    }
  });

  app.post('/api/students', requireTeacher, async (req, res) => {
    try {
      const db = await loadDatabase();
      const nis = typeof req.body?.nis === 'string' ? req.body.nis.trim() : '';
      const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
      const className =
        typeof req.body?.className === 'string' ? req.body.className.trim() : '';
      const academicYearId =
        typeof req.body?.academicYearId === 'string' ? req.body.academicYearId.trim() : '';
      const gender = req.body?.gender;

      if (!/^[A-Za-z0-9-]{4,20}$/.test(nis)) {
        res.status(400).json({
          error: 'NIS harus terdiri dari 4–20 karakter angka/huruf tanpa spasi.',
        });
        return;
      }
      if (name.length < 3 || name.length > 80) {
        res.status(400).json({ error: 'Nama lengkap siswa harus antara 3–80 karakter.' });
        return;
      }
      if (className.length < 2 || className.length > 30) {
        res.status(400).json({ error: 'Kelas wajib diisi (contoh: XI TJKT 1).' });
        return;
      }
      const year = db.academicYears.find((y) => y.id === academicYearId);
      if (!year) {
        res.status(400).json({ error: 'Pilih tahun ajaran yang valid.' });
        return;
      }
      if (!isValidGender(gender)) {
        res.status(400).json({ error: 'Jenis kelamin harus Laki-laki atau Perempuan.' });
        return;
      }

      const duplicate = db.students.find(
        (s) =>
          s.nis.toLowerCase() === nis.toLowerCase() && s.academicYearId === academicYearId
      );
      if (duplicate) {
        res.status(409).json({
          error: `NIS ${nis} sudah terdaftar pada tahun ajaran ${year.label} (${year.semester}). Duplikasi NIS dalam tahun ajaran yang sama tidak diperbolehkan.`,
        });
        return;
      }

      const now = new Date().toISOString();
      const student: Student = {
        id: `stu-${crypto.randomUUID().slice(0, 8)}`,
        nis,
        name,
        className,
        academicYearId,
        gender,
        createdAt: now,
        updatedAt: now,
      };
      const initialGrade: GradeRecord = {
        id: `grd-${student.id}`,
        studentId: student.id,
        academicYearId,
        subject: 'Instalasi Jaringan Nirkabel',
        quizScore: null,
        practiceScore: null,
        assignmentScore: null,
        finalScore: null,
        feedback: '',
        quizAttemptCount: 0,
        lastQuizAt: null,
        updatedAt: now,
      };

      await saveStudentWithGrade(student, initialGrade);
      res.status(201).json({ student, grade: initialGrade });
    } catch (err) {
      handleRouteError(res, err, 'Gagal menambahkan data siswa.');
    }
  });

  app.put('/api/students/:id', requireTeacher, async (req, res) => {
    try {
      const db = await loadDatabase();
      const target = db.students.find((s) => s.id === req.params.id);
      if (!target) {
        res.status(404).json({ error: 'Data siswa tidak ditemukan.' });
        return;
      }

      const nis = typeof req.body?.nis === 'string' ? req.body.nis.trim() : target.nis;
      const name = typeof req.body?.name === 'string' ? req.body.name.trim() : target.name;
      const className =
        typeof req.body?.className === 'string' ? req.body.className.trim() : target.className;
      const academicYearId =
        typeof req.body?.academicYearId === 'string'
          ? req.body.academicYearId.trim()
          : target.academicYearId;
      const gender = req.body?.gender ?? target.gender;

      if (!/^[A-Za-z0-9-]{4,20}$/.test(nis)) {
        res.status(400).json({
          error: 'NIS harus terdiri dari 4–20 karakter angka/huruf tanpa spasi.',
        });
        return;
      }
      if (name.length < 3 || name.length > 80) {
        res.status(400).json({ error: 'Nama lengkap siswa harus antara 3–80 karakter.' });
        return;
      }
      if (className.length < 2 || className.length > 30) {
        res.status(400).json({ error: 'Kelas wajib diisi.' });
        return;
      }
      const year = db.academicYears.find((y) => y.id === academicYearId);
      if (!year) {
        res.status(400).json({ error: 'Pilih tahun ajaran yang valid.' });
        return;
      }
      if (!isValidGender(gender)) {
        res.status(400).json({ error: 'Jenis kelamin harus Laki-laki atau Perempuan.' });
        return;
      }

      const duplicate = db.students.find(
        (s) =>
          s.id !== target.id &&
          s.nis.toLowerCase() === nis.toLowerCase() &&
          s.academicYearId === academicYearId
      );
      if (duplicate) {
        res.status(409).json({
          error: `NIS ${nis} sudah terdaftar pada tahun ajaran ${year.label} (${year.semester}).`,
        });
        return;
      }

      const oldYearId = target.academicYearId;
      const updatedStudent: Student = {
        ...target,
        nis,
        name,
        className,
        academicYearId,
        gender,
        updatedAt: new Date().toISOString(),
      };
      await saveStudentWithGrade(updatedStudent, null, oldYearId);
      res.json({ student: updatedStudent });
    } catch (err) {
      handleRouteError(res, err, 'Gagal memperbarui data siswa.');
    }
  });

  app.delete('/api/students/:id', requireTeacher, async (req, res) => {
    try {
      const db = await loadDatabase();
      const target = db.students.find((s) => s.id === req.params.id);
      if (!target) {
        res.status(404).json({ error: 'Data siswa tidak ditemukan.' });
        return;
      }
      await removeStudent(target.id);
      res.json({ deleted: true });
    } catch (err) {
      handleRouteError(res, err, 'Gagal menghapus data siswa.');
    }
  });

  // --- Student Login Accounts ---
  app.get('/api/accounts', requireTeacher, async (_req, res) => {
    try {
      const db = await loadDatabase();
      res.json({ accounts: buildAccountViews(db) });
    } catch (err) {
      handleRouteError(res, err, 'Gagal memuat akun siswa.');
    }
  });

  app.post('/api/accounts', requireTeacher, async (req, res) => {
    try {
      const db = await loadDatabase();
      const nis = typeof req.body?.nis === 'string' ? req.body.nis.trim() : '';
      const password = typeof req.body?.password === 'string' ? req.body.password : '';
      const isActive = req.body?.isActive !== undefined ? Boolean(req.body.isActive) : true;

      if (!nis) {
        res.status(400).json({ error: 'NIS wajib diisi.' });
        return;
      }
      if (password.length < 4) {
        res.status(400).json({ error: 'Kata sandi login siswa minimal 4 karakter.' });
        return;
      }

      const studentExists = db.students.some(
        (s) => s.nis.toLowerCase() === nis.toLowerCase()
      );
      if (!studentExists) {
        res.status(404).json({
          error: `Siswa dengan NIS ${nis} belum terdaftar di menu Input Data Siswa.`,
        });
        return;
      }

      const duplicate = db.accounts.find(
        (a) => a.nis.toLowerCase() === nis.toLowerCase()
      );
      if (duplicate) {
        res.status(409).json({
          error: `Akun login untuk NIS ${nis} sudah tersedia. Gunakan tombol Edit untuk mengubah kata sandi.`,
        });
        return;
      }

      const now = new Date().toISOString();
      const canonicalNis =
        db.students.find((s) => s.nis.toLowerCase() === nis.toLowerCase())?.nis ?? nis;

      const newAcc = {
        id: `acc-${crypto.randomUUID().slice(0, 8)}`,
        nis: canonicalNis,
        passwordHash: hashPassword(password),
        isActive,
        createdAt: now,
        updatedAt: now,
      };
      await saveStudentAccount(newAcc, true);

      const refreshed = await loadDatabase();
      const created = buildAccountViews(refreshed).find(
        (a) => a.nis.toLowerCase() === canonicalNis.toLowerCase()
      );
      res.status(201).json({ account: created });
    } catch (err) {
      handleRouteError(res, err, 'Gagal membuat akun siswa.');
    }
  });

  app.put('/api/accounts/:id', requireTeacher, async (req, res) => {
    try {
      const db = await loadDatabase();
      const target = db.accounts.find((a) => a.id === req.params.id);
      if (!target) {
        res.status(404).json({ error: 'Akun siswa tidak ditemukan.' });
        return;
      }

      const nis = typeof req.body?.nis === 'string' ? req.body.nis.trim() : target.nis;
      const newPassword =
        typeof req.body?.password === 'string' ? req.body.password : '';
      const isActive =
        req.body?.isActive !== undefined ? Boolean(req.body.isActive) : target.isActive;

      const studentExists = db.students.some(
        (s) => s.nis.toLowerCase() === nis.toLowerCase()
      );
      if (!studentExists) {
        res.status(404).json({ error: `NIS ${nis} tidak terdaftar pada data siswa.` });
        return;
      }

      const duplicate = db.accounts.find(
        (a) => a.id !== target.id && a.nis.toLowerCase() === nis.toLowerCase()
      );
      if (duplicate) {
        res.status(409).json({ error: `Akun login untuk NIS ${nis} sudah digunakan.` });
        return;
      }

      if (newPassword.length > 0 && newPassword.length < 4) {
        res.status(400).json({ error: 'Kata sandi baru minimal 4 karakter.' });
        return;
      }

      const updatedAcc = {
        ...target,
        nis,
        isActive,
        passwordHash: newPassword.length >= 4 ? hashPassword(newPassword) : target.passwordHash,
        updatedAt: new Date().toISOString(),
      };
      await saveStudentAccount(updatedAcc, false);

      const refreshed = await loadDatabase();
      const updated = buildAccountViews(refreshed).find((a) => a.id === target.id);
      res.json({ account: updated });
    } catch (err) {
      handleRouteError(res, err, 'Gagal memperbarui akun siswa.');
    }
  });

  app.delete('/api/accounts/:id', requireTeacher, async (req, res) => {
    try {
      const db = await loadDatabase();
      const target = db.accounts.find((a) => a.id === req.params.id);
      if (!target) {
        res.status(404).json({ error: 'Akun siswa tidak ditemukan.' });
        return;
      }
      await removeStudentAccount(target.id);
      res.json({ deleted: true });
    } catch (err) {
      handleRouteError(res, err, 'Gagal menghapus akun siswa.');
    }
  });

  // --- Teacher Login Accounts ---
  app.get('/api/teacher-accounts', requireTeacher, async (_req, res) => {
    try {
      const db = await loadDatabase();
      res.json({ accounts: buildTeacherAccountViews(db) });
    } catch (err) {
      handleRouteError(res, err, 'Gagal memuat daftar akun guru.');
    }
  });

  app.post('/api/teacher-accounts', requireTeacher, async (req, res) => {
    try {
      const db = await loadDatabase();
      const username =
        typeof req.body?.username === 'string' ? req.body.username.trim() : '';
      const fullName =
        typeof req.body?.fullName === 'string' ? req.body.fullName.trim() : '';
      const subject =
        typeof req.body?.subject === 'string' && req.body.subject.trim().length > 0
          ? req.body.subject.trim().slice(0, 80)
          : 'Instalasi Jaringan Nirkabel';
      const password = typeof req.body?.password === 'string' ? req.body.password : '';
      const isActive =
        req.body?.isActive !== undefined ? Boolean(req.body.isActive) : true;

      if (!/^[A-Za-z0-9._@-]{3,40}$/.test(username)) {
        res.status(400).json({
          error:
            'Username/NIP guru harus terdiri dari 3–40 karakter tanpa spasi (huruf, angka, titik, garis bawah, atau @).',
        });
        return;
      }
      if (fullName.length < 3 || fullName.length > 80) {
        res.status(400).json({ error: 'Nama lengkap guru harus antara 3–80 karakter.' });
        return;
      }
      if (password.length < 6) {
        res.status(400).json({ error: 'Kata sandi akun guru minimal 6 karakter.' });
        return;
      }

      const duplicate = db.teacherAccounts.find(
        (t) => t.username.toLowerCase() === username.toLowerCase()
      );
      if (duplicate) {
        res.status(409).json({
          error: `Username/NIP "${username}" sudah digunakan oleh akun guru lain.`,
        });
        return;
      }

      const now = new Date().toISOString();
      const newAccount = {
        id: `tch-${crypto.randomUUID().slice(0, 8)}`,
        username,
        fullName,
        subject,
        passwordHash: hashPassword(password),
        isActive,
        createdAt: now,
        updatedAt: now,
      };
      await saveTeacherAccount(newAccount, true);

      const refreshed = await loadDatabase();
      const view = buildTeacherAccountViews(refreshed).find((t) => t.id === newAccount.id);
      res.status(201).json({ account: view });
    } catch (err) {
      handleRouteError(res, err, 'Gagal membuat akun guru.');
    }
  });

  app.put('/api/teacher-accounts/:id', requireTeacher, async (req: AuthenticatedRequest, res) => {
    try {
      const db = await loadDatabase();
      const target = db.teacherAccounts.find((t) => t.id === req.params.id);
      if (!target) {
        res.status(404).json({ error: 'Akun guru tidak ditemukan.' });
        return;
      }

      const username =
        typeof req.body?.username === 'string'
          ? req.body.username.trim()
          : target.username;
      const fullName =
        typeof req.body?.fullName === 'string'
          ? req.body.fullName.trim()
          : target.fullName;
      const subject =
        typeof req.body?.subject === 'string' && req.body.subject.trim().length > 0
          ? req.body.subject.trim().slice(0, 80)
          : target.subject;
      const newPassword =
        typeof req.body?.password === 'string' ? req.body.password : '';
      const isActive =
        req.body?.isActive !== undefined ? Boolean(req.body.isActive) : target.isActive;

      if (!/^[A-Za-z0-9._@-]{3,40}$/.test(username)) {
        res.status(400).json({
          error: 'Username/NIP guru harus terdiri dari 3–40 karakter tanpa spasi.',
        });
        return;
      }
      if (fullName.length < 3 || fullName.length > 80) {
        res.status(400).json({ error: 'Nama lengkap guru harus antara 3–80 karakter.' });
        return;
      }
      if (newPassword.length > 0 && newPassword.length < 6) {
        res.status(400).json({ error: 'Kata sandi baru minimal 6 karakter.' });
        return;
      }

      const duplicate = db.teacherAccounts.find(
        (t) => t.id !== target.id && t.username.toLowerCase() === username.toLowerCase()
      );
      if (duplicate) {
        res.status(409).json({ error: `Username "${username}" sudah digunakan.` });
        return;
      }

      if (!isActive && req.session?.teacherId === target.id) {
        res.status(409).json({
          error: 'Anda tidak dapat menonaktifkan akun guru yang sedang digunakan saat ini.',
        });
        return;
      }

      const updatedAcc = {
        ...target,
        username,
        fullName,
        subject,
        isActive,
        passwordHash: newPassword.length >= 6 ? hashPassword(newPassword) : target.passwordHash,
        updatedAt: new Date().toISOString(),
      };
      await saveTeacherAccount(updatedAcc, false);

      const refreshed = await loadDatabase();
      const updated = buildTeacherAccountViews(refreshed).find((t) => t.id === target.id);
      res.json({ account: updated });
    } catch (err) {
      handleRouteError(res, err, 'Gagal memperbarui akun guru.');
    }
  });

  app.delete('/api/teacher-accounts/:id', requireTeacher, async (req: AuthenticatedRequest, res) => {
    try {
      const db = await loadDatabase();
      const target = db.teacherAccounts.find((t) => t.id === req.params.id);
      if (!target) {
        res.status(404).json({ error: 'Akun guru tidak ditemukan.' });
        return;
      }

      if (req.session?.teacherId === target.id) {
        res.status(409).json({
          error: 'Anda tidak dapat menghapus akun guru yang sedang digunakan untuk login.',
        });
        return;
      }

      const activeCount = db.teacherAccounts.filter((t) => t.isActive).length;
      if (target.isActive && activeCount <= 1 && !db.teacherAuth && !process.env.TEACHER_PASSCODE) {
        res.status(409).json({
          error: 'Minimal harus ada satu akun guru aktif agar akses pengelola tidak terkunci.',
        });
        return;
      }

      await removeTeacherAccount(target.id);
      res.json({ deleted: true });
    } catch (err) {
      handleRouteError(res, err, 'Gagal menghapus akun guru.');
    }
  });

  // --- Grades & Feedback ---
  app.get('/api/grades', requireTeacher, async (req, res) => {
    try {
      const db = await loadDatabase();
      const academicYearId =
        typeof req.query.academicYearId === 'string' ? req.query.academicYearId : undefined;
      const className =
        typeof req.query.className === 'string' ? req.query.className : undefined;
      const search = typeof req.query.search === 'string' ? req.query.search : undefined;
      const rows = buildEnrichedGrades(db, academicYearId, className, search);
      res.json({ rows });
    } catch (err) {
      handleRouteError(res, err, 'Gagal memuat nilai siswa.');
    }
  });

  app.put('/api/grades/:studentId', requireTeacher, async (req, res) => {
    try {
      const db = await loadDatabase();
      const student = db.students.find((s) => s.id === req.params.studentId);
      if (!student) {
        res.status(404).json({ error: 'Data siswa tidak ditemukan.' });
        return;
      }

      const qParsed = parseScoreInput(req.body?.quizScore);
      const pParsed = parseScoreInput(req.body?.practiceScore);
      const aParsed = parseScoreInput(req.body?.assignmentScore);

      if (!qParsed.ok || !pParsed.ok || !aParsed.ok) {
        res.status(400).json({ error: 'Nilai komponen harus berupa angka antara 0 hingga 100.' });
        return;
      }

      const feedback =
        typeof req.body?.feedback === 'string' ? req.body.feedback.trim().slice(0, 600) : '';

      const now = new Date().toISOString();
      const existingGrade = db.grades.find(
        (g) =>
          g.studentId === student.id && g.academicYearId === student.academicYearId
      );
      const finalScore = computeFinalScore(qParsed.value, pParsed.value, aParsed.value);

      const grade: GradeRecord = existingGrade
        ? {
            ...existingGrade,
            quizScore: qParsed.value,
            practiceScore: pParsed.value,
            assignmentScore: aParsed.value,
            finalScore,
            feedback,
            updatedAt: now,
          }
        : {
            id: `grd-${student.id}`,
            studentId: student.id,
            academicYearId: student.academicYearId,
            subject: 'Instalasi Jaringan Nirkabel',
            quizScore: qParsed.value,
            practiceScore: pParsed.value,
            assignmentScore: aParsed.value,
            finalScore,
            feedback,
            quizAttemptCount: 0,
            lastQuizAt: null,
            updatedAt: now,
          };

      await saveGradeRecord(grade, !existingGrade);
      res.json({ grade });
    } catch (err) {
      handleRouteError(res, err, 'Gagal menyimpan nilai siswa.');
    }
  });

  // --- Dashboard Monitoring ---
  app.get('/api/dashboard', requireTeacher, async (req, res) => {
    try {
      const db = await loadDatabase();
      const academicYearId =
        typeof req.query.academicYearId === 'string' ? req.query.academicYearId : undefined;
      const className =
        typeof req.query.className === 'string' ? req.query.className : undefined;
      const analytics = buildDashboardAnalytics(db, academicYearId, className);
      res.json({
        analytics,
        academicYears: db.academicYears,
        classes: Array.from(new Set(db.students.map((s) => s.className))).sort(),
      });
    } catch (err) {
      handleRouteError(res, err, 'Gagal memuat analitik dasbor.');
    }
  });

  // --- Vite / Static Serving ---
  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*all', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    const status = getStorageStatus();
    console.log(
      `SiNilai Nirkabel server berjalan pada http://0.0.0.0:${PORT} [storage: ${status.backend}]`
    );
  });
}

createApp().catch((err) => {
  console.error('Gagal menjalankan server:', err);
  process.exit(1);
});
