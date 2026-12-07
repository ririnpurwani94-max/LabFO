import { useEffect, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  CheckCircle2,
  KeyRound,
  LogOut,
  Play,
  Send,
  User,
  Wifi,
  XCircle,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import type {
  QuizAttemptSummary,
  QuizQuestionPublic,
  QuizSubmissionResponse,
  StudentSessionUser,
} from '../types/school';

interface QuizPortalViewProps {
  studentToken: string | null;
  onStudentLogin: (token: string) => void;
  onStudentLogout: () => void;
  onQuizCompleted?: () => void;
}

type QuizPhase = 'lobby' | 'taking' | 'result';

export function QuizPortalView({
  studentToken,
  onStudentLogin,
  onStudentLogout,
  onQuizCompleted,
}: QuizPortalViewProps) {
  // Login state
  const [nis, setNis] = useState('');
  const [password, setPassword] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  // Authenticated student & quiz state
  const [studentUser, setStudentUser] = useState<StudentSessionUser | null>(null);
  const [attempts, setAttempts] = useState<QuizAttemptSummary[]>([]);
  const [phase, setPhase] = useState<QuizPhase>('lobby');
  const [questions, setQuestions] = useState<QuizQuestionPublic[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [confirmSubmitOpen, setConfirmSubmitOpen] = useState(false);
  const [submittingQuiz, setSubmittingQuiz] = useState(false);
  const [submissionResult, setSubmissionResult] =
    useState<QuizSubmissionResponse | null>(null);
  const [quizError, setQuizError] = useState<string | null>(null);

  useEffect(() => {
    if (!studentToken) {
      setStudentUser(null);
      setAttempts([]);
      setPhase('lobby');
      return;
    }

    let active = true;
    async function loadProfile() {
      try {
        const data = await apiRequest<{
          student: StudentSessionUser;
          attempts: QuizAttemptSummary[];
        }>('/api/student/me', { token: studentToken });
        if (!active) return;
        setStudentUser(data.student);
        setAttempts(data.attempts);
      } catch {
        if (!active) return;
        onStudentLogout();
      }
    }
    loadProfile();
    return () => {
      active = false;
    };
  }, [studentToken, onStudentLogout]);

  async function handleLoginSubmit(e: FormEvent) {
    e.preventDefault();
    setLoginError(null);
    if (!nis.trim() || !password) {
      setLoginError('Masukkan NIS dan kata sandi akun siswa.');
      return;
    }

    setLoginLoading(true);
    try {
      const data = await apiRequest<{
        token: string;
        student: StudentSessionUser;
        attempts: QuizAttemptSummary[];
      }>('/api/auth/student-login', {
        method: 'POST',
        body: { nis: nis.trim(), password },
      });
      setStudentUser(data.student);
      setAttempts(data.attempts);
      setPassword('');
      onStudentLogin(data.token);
    } catch (err) {
      setLoginError(
        err instanceof Error ? err.message : 'Gagal masuk ke portal kuis.'
      );
    } finally {
      setLoginLoading(false);
    }
  }

  async function handleSelectYear(yearId: string) {
    if (!studentToken) return;
    setQuizError(null);
    try {
      const data = await apiRequest<{
        token: string;
        student: StudentSessionUser;
      }>('/api/student/select-year', {
        method: 'POST',
        token: studentToken,
        body: { academicYearId: yearId },
      });
      setStudentUser(data.student);
      onStudentLogin(data.token);
    } catch (err) {
      setQuizError(
        err instanceof Error ? err.message : 'Gagal memilih tahun ajaran.'
      );
    }
  }

  async function handleStartQuiz() {
    if (!studentToken) return;
    setQuizError(null);
    try {
      const data = await apiRequest<{
        questions: QuizQuestionPublic[];
      }>('/api/quiz/questions', { token: studentToken });
      setQuestions(data.questions);
      setAnswers({});
      setCurrentIdx(0);
      setSubmissionResult(null);
      setConfirmSubmitOpen(false);
      setPhase('taking');
    } catch (err) {
      setQuizError(
        err instanceof Error ? err.message : 'Gagal memuat soal quiz.'
      );
    }
  }

  async function handleSubmitQuiz() {
    if (!studentToken) return;
    setSubmittingQuiz(true);
    setQuizError(null);
    try {
      const result = await apiRequest<QuizSubmissionResponse>('/api/quiz/submit', {
        method: 'POST',
        token: studentToken,
        body: { answers },
      });
      setSubmissionResult(result);
      setConfirmSubmitOpen(false);
      setPhase('result');
      // Refresh student profile & attempts
      const profile = await apiRequest<{
        student: StudentSessionUser;
        attempts: QuizAttemptSummary[];
      }>('/api/student/me', { token: studentToken });
      setStudentUser(profile.student);
      setAttempts(profile.attempts);
      if (onQuizCompleted) onQuizCompleted();
    } catch (err) {
      setQuizError(
        err instanceof Error ? err.message : 'Gagal mengirimkan jawaban quiz.'
      );
    } finally {
      setSubmittingQuiz(false);
    }
  }

  // --- Phase 0: Mandatory Student Login Gate ---
  if (!studentToken || !studentUser) {
    return (
      <div className="max-w-4xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 text-teal-700 text-xs font-medium mb-3">
              <Wifi className="w-4 h-4" />
              <span>Evaluasi Teori · Instalasi Jaringan Nirkabel</span>
            </div>
            <h2 className="font-display text-2xl font-bold text-slate-900 mb-2">
              Quiz Interaktif 15 Soal Pilihan Ganda
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed mb-5">
              Untuk menjaga keakuratan nilai pada buku nilai siswa, setiap siswa wajib
              masuk terlebih dahulu menggunakan NIS dan kata sandi yang diberikan oleh
              guru. Hasil pengerjaan akan tersimpan otomatis ke database siswa sesuai
              tahun ajaran aktif.
            </p>
            <div className="rounded-lg overflow-hidden border border-slate-200 aspect-video bg-slate-100">
              <img
                src="/src/assets/images/banner_jaringan_nirkabel_1796565768211.jpg"
                alt="Topologi Instalasi Jaringan Nirkabel"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
          <p className="text-xs text-slate-500 mt-4 pt-4 border-t border-slate-100">
            Materi uji: Standar IEEE 802.11, Kanal 2,4/5 GHz, Antena, Fresnel Zone, PoE,
            Keamanan WPA3, RSSI/dBm, VLAN Multi-SSID, dan Troubleshooting.
          </p>
        </div>

        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 sm:p-8 flex flex-col justify-center">
          <h3 className="font-display text-xl font-bold text-slate-900 mb-1">
            Login Siswa Terlebih Dahulu
          </h3>
          <p className="text-sm text-slate-600 mb-6">
            Masukkan NIS dan kata sandi akun siswa Anda untuk memulai kuis.
          </p>

          <form onSubmit={handleLoginSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="stu-login-nis"
                className="block text-sm font-medium text-slate-700 mb-1.5"
              >
                NIS (Nomor Induk Siswa)
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="stu-login-nis"
                  type="text"
                  value={nis}
                  onChange={(e) => setNis(e.target.value)}
                  placeholder="Contoh: 2526102"
                  className="w-full pl-10 pr-4 py-2.5 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                  required
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="stu-login-pass"
                className="block text-sm font-medium text-slate-700 mb-1.5"
              >
                Kata Sandi Siswa
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="stu-login-pass"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan kata sandi"
                  className="w-full pl-10 pr-4 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                  required
                />
              </div>
            </div>

            {loginError && (
              <div
                role="alert"
                className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700"
              >
                {loginError}
              </div>
            )}

            <button
              type="submit"
              disabled={loginLoading}
              className="w-full py-2.5 px-4 bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white text-sm font-medium rounded-lg transition-colors cursor-pointer"
            >
              {loginLoading ? 'Memverifikasi Akun...' : 'Masuk & Buka Quiz'}
            </button>
          </form>

          <p className="mt-5 pt-4 border-t border-slate-100 text-xs text-slate-500">
            Belum memiliki akun atau lupa kata sandi? Hubungi guru mata pelajaran untuk
            pembuatan atau pengaturan ulang akun melalui menu Pengelolaan Akun Siswa.
          </p>
        </div>
      </div>
    );
  }

  // --- Phase 1: Student Lobby ---
  if (phase === 'lobby') {
    const yearAttempts = attempts.filter(
      (a) => a.academicYearId === studentUser.academicYearId
    );

    return (
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-teal-700 mb-1">
              Peserta Terautentikasi · Instalasi Jaringan Nirkabel
            </p>
            <h2 className="font-display text-xl font-bold text-slate-900">
              {studentUser.name}
            </h2>
            <p className="text-sm text-slate-600 mt-0.5">
              NIS <span className="font-mono tabular-nums">{studentUser.nis}</span>
              <span aria-hidden="true"> · </span>
              {studentUser.className}
              <span aria-hidden="true"> · </span>
              {studentUser.academicYearLabel} ({studentUser.semester})
            </p>
          </div>

          <button
            type="button"
            onClick={onStudentLogout}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <LogOut className="w-4 h-4" />
            <span>Keluar Akun Siswa</span>
          </button>
        </div>

        {studentUser.enrollments.length > 1 && (
          <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-sm">
              <p className="font-medium text-slate-900">Pilih Tahun Ajaran Target Nilai</p>
              <p className="text-xs text-slate-500">
                NIS Anda terdaftar di lebih dari satu tahun ajaran.
              </p>
            </div>
            <select
              value={studentUser.academicYearId}
              onChange={(e) => handleSelectYear(e.target.value)}
              className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            >
              {studentUser.enrollments.map((enr) => (
                <option key={enr.academicYearId} value={enr.academicYearId}>
                  {enr.academicYearLabel} ({enr.semester}) · {enr.className}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
          <div className="md:col-span-7 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between">
            <div>
              <h3 className="font-display text-lg font-bold text-slate-900 mb-2">
                Petunjuk Pengerjaan Quiz
              </h3>
              <ul className="text-sm text-slate-600 space-y-2 list-disc pl-5 mb-6">
                <li>
                  Quiz terdiri dari <strong>15 soal pilihan ganda (opsi A–E)</strong> materi Instalasi
                  Jaringan Nirkabel.
                </li>
                <li>
                  Nilai Kriteria Ketuntasan Minimal (KKM) pada tahun ajaran ini adalah{' '}
                  <strong className="font-mono tabular-nums">{studentUser.kkm}</strong>.
                </li>
                <li>
                  Setelah tombol <strong>Kumpulkan Jawaban</strong> diklik, skor otomatis
                  dihitung dan langsung tersimpan ke database nilai Anda.
                </li>
              </ul>
            </div>

            {quizError && (
              <div
                role="alert"
                className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700"
              >
                {quizError}
              </div>
            )}

            <button
              type="button"
              onClick={handleStartQuiz}
              className="inline-flex items-center justify-center gap-2 w-full sm:w-auto px-6 py-3 bg-teal-700 hover:bg-teal-800 text-white text-sm font-medium rounded-lg transition-colors cursor-pointer"
            >
              <Play className="w-4 h-4" />
              <span>Mulai Mengerjakan Quiz (15 Soal)</span>
            </button>
          </div>

          <div className="md:col-span-5 bg-white border border-slate-200 rounded-xl p-6">
            <h3 className="font-display text-base font-semibold text-slate-900 mb-3">
              Status Nilai Quiz Anda
            </h3>
            <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 mb-4">
              <p className="text-xs text-slate-500">Nilai Quiz Tercatat Saat Ini</p>
              <p className="font-mono text-3xl font-bold text-slate-900 tabular-nums mt-1">
                {studentUser.latestGrade?.quizScore !== null &&
                studentUser.latestGrade?.quizScore !== undefined
                  ? studentUser.latestGrade.quizScore
                  : '—'}
              </p>
              <p className="text-xs text-slate-600 mt-1">
                {studentUser.latestGrade?.quizScore !== null &&
                studentUser.latestGrade?.quizScore !== undefined
                  ? studentUser.latestGrade.quizScore >= studentUser.kkm
                    ? `Memenuhi KKM (${studentUser.kkm})`
                    : `Di bawah KKM (${studentUser.kkm})`
                  : 'Belum ada nilai kuis yang masuk'}
              </p>
            </div>

            {yearAttempts.length > 0 && (
              <div>
                <p className="text-xs font-medium text-slate-500 mb-2">
                  Riwayat Pengerjaan ({yearAttempts.length})
                </p>
                <div className="space-y-1.5 max-h-36 overflow-y-auto">
                  {yearAttempts.map((att) => (
                    <div
                      key={att.id}
                      className="flex items-center justify-between text-xs py-1.5 px-2.5 bg-slate-50 rounded border border-slate-200"
                    >
                      <span className="text-slate-600">
                        {new Date(att.submittedAt).toLocaleString('id-ID', {
                          day: '2-digit',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                      <span className="font-mono font-semibold text-slate-900 tabular-nums">
                        {att.score} ({att.correctCount}/{att.totalQuestions})
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // --- Phase 2: Taking the 15-Question Quiz ---
  if (phase === 'taking' && questions.length > 0) {
    const activeQuestion = questions[currentIdx];
    const answeredCount = Object.keys(answers).length;
    const selectedOption = answers[activeQuestion.id];

    return (
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Progress Header */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-teal-700">
              {studentUser.name} · NIS {studentUser.nis} · {studentUser.className}
            </p>
            <h2 className="font-display text-lg font-bold text-slate-900">
              Quiz Instalasi Jaringan Nirkabel
            </h2>
          </div>
          <div className="flex items-center gap-4">
            <div className="text-right">
              <p className="text-xs text-slate-500">Progres Pengerjaan</p>
              <p className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                {answeredCount} / {questions.length} terjawab
              </p>
            </div>
            <button
              type="button"
              onClick={() => setConfirmSubmitOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-teal-700 hover:bg-teal-800 text-white text-sm font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <Send className="w-4 h-4" />
              <span>Kumpulkan Jawaban</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Question Card */}
          <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
            <div className="flex items-center justify-between text-xs text-slate-500 mb-4 pb-3 border-b border-slate-100">
              <span className="font-mono font-semibold text-teal-700 tabular-nums">
                Soal {activeQuestion.number} dari {questions.length}
              </span>
              <span>Topik: {activeQuestion.topic}</span>
            </div>

            <h3 className="font-display text-base sm:text-lg font-semibold text-slate-900 leading-relaxed mb-6">
              {activeQuestion.question}
            </h3>

            <div className="space-y-3">
              {activeQuestion.options.map((opt, idx) => {
                const isSelected = selectedOption === idx;
                const letter = String.fromCharCode(65 + idx);
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() =>
                      setAnswers((prev) => ({
                        ...prev,
                        [activeQuestion.id]: idx,
                      }))
                    }
                    className={`w-full text-left p-4 rounded-xl border transition-colors flex items-start gap-3.5 cursor-pointer ${
                      isSelected
                        ? 'bg-teal-50 border-teal-600 text-slate-900'
                        : 'bg-white border-slate-200 hover:bg-slate-50 text-slate-700'
                    }`}
                  >
                    <span
                      className={`w-7 h-7 rounded-md font-mono text-xs font-semibold flex items-center justify-center shrink-0 border ${
                        isSelected
                          ? 'bg-teal-700 border-teal-700 text-white'
                          : 'bg-slate-50 border-slate-300 text-slate-700'
                      }`}
                    >
                      {letter}
                    </span>
                    <span className="text-sm leading-relaxed pt-0.5">{opt}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between mt-8 pt-5 border-t border-slate-100">
              <button
                type="button"
                disabled={currentIdx === 0}
                onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 disabled:opacity-40 rounded-lg transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Sebelumnya</span>
              </button>

              {currentIdx < questions.length - 1 ? (
                <button
                  type="button"
                  onClick={() =>
                    setCurrentIdx((i) => Math.min(questions.length - 1, i + 1))
                  }
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
                >
                  <span>Selanjutnya</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmSubmitOpen(true)}
                  className="inline-flex items-center gap-2 px-5 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                  <span>Selesai & Kumpulkan</span>
                </button>
              )}
            </div>
          </div>

          {/* Question Navigator Grid */}
          <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5">
            <h4 className="font-display text-sm font-semibold text-slate-900 mb-3">
              Navigasi Nomor Soal
            </h4>
            <div className="grid grid-cols-5 gap-2 mb-4">
              {questions.map((q, idx) => {
                const answered = answers[q.id] !== undefined;
                const isCurrent = idx === currentIdx;
                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => setCurrentIdx(idx)}
                    className={`h-10 rounded-lg font-mono text-xs font-semibold tabular-nums border transition-colors cursor-pointer ${
                      isCurrent
                        ? 'bg-slate-900 text-white border-slate-900'
                        : answered
                          ? 'bg-teal-50 text-teal-800 border-teal-300'
                          : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {q.number}
                  </button>
                );
              })}
            </div>
            <div className="text-xs text-slate-500 space-y-1 pt-3 border-t border-slate-100">
              <p>Tombol hijau muda menandakan soal sudah dijawab.</p>
              <p>Pastikan seluruh 15 soal terisi sebelum mengumpulkan.</p>
            </div>
          </div>
        </div>

        {/* Confirm Submit Modal */}
        {confirmSubmitOpen && (
          <div
            role="dialog"
            aria-modal="true"
            className="fixed inset-0 z-50 bg-slate-900/45 flex items-center justify-center p-4"
          >
            <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6">
              <h3 className="font-display text-lg font-bold text-slate-900 mb-2">
                Konfirmasi Pengumpulan Quiz
              </h3>
              <p className="text-sm text-slate-600 mb-4">
                Anda telah menjawab{' '}
                <strong className="font-mono tabular-nums">
                  {answeredCount} dari {questions.length}
                </strong>{' '}
                soal.{' '}
                {answeredCount < questions.length
                  ? 'Masih ada soal yang belum dijawab dan akan dihitung salah jika dikumpulkan sekarang.'
                  : 'Seluruh soal telah dijawab dan siap dinilai.'}
              </p>

              {quizError && (
                <div
                  role="alert"
                  className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700"
                >
                  {quizError}
                </div>
              )}

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmSubmitOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
                >
                  Periksa Kembali
                </button>
                <button
                  type="button"
                  disabled={submittingQuiz}
                  onClick={handleSubmitQuiz}
                  className="px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg cursor-pointer"
                >
                  {submittingQuiz ? 'Menilai & Menyimpan...' : 'Ya, Kumpulkan Sekarang'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // --- Phase 3: Quiz Result & Review ---
  if (phase === 'result' && submissionResult) {
    return (
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-200">
            <div>
              <p className="text-xs font-medium text-teal-700 mb-1">
                Hasil Quiz Tersimpan ke Database Siswa
              </p>
              <h2 className="font-display text-2xl font-bold text-slate-900">
                {studentUser.name} · NIS {studentUser.nis}
              </h2>
              <p className="text-sm text-slate-600 mt-0.5">
                {studentUser.className} · {studentUser.academicYearLabel} (
                {studentUser.semester})
              </p>
            </div>
            <div className="flex items-center gap-4">
              <div className="text-right">
                <p className="text-xs text-slate-500">Skor Quiz Anda</p>
                <p
                  className={`font-mono text-4xl font-bold tabular-nums ${
                    submissionResult.passed ? 'text-emerald-700' : 'text-red-700'
                  }`}
                >
                  {submissionResult.attempt.score}
                </p>
              </div>
              <Award
                className={`w-10 h-10 ${
                  submissionResult.passed ? 'text-emerald-600' : 'text-amber-600'
                }`}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 my-6">
            <div className="p-4 rounded-lg bg-slate-50 border border-slate-200">
              <p className="text-xs text-slate-500">Jawaban Benar</p>
              <p className="font-mono text-lg font-semibold text-slate-900 tabular-nums mt-0.5">
                {submissionResult.attempt.correctCount} /{' '}
                {submissionResult.attempt.totalQuestions} Soal
              </p>
            </div>
            <div className="p-4 rounded-lg bg-slate-50 border border-slate-200">
              <p className="text-xs text-slate-500">Status KKM ({submissionResult.kkm})</p>
              <p
                className={`text-base font-semibold mt-0.5 ${
                  submissionResult.passed ? 'text-emerald-700' : 'text-red-700'
                }`}
              >
                {submissionResult.passed
                  ? 'Tuntas Memenuhi KKM'
                  : 'Belum Memenuhi KKM'}
              </p>
            </div>
            <div className="p-4 rounded-lg bg-slate-50 border border-slate-200">
              <p className="text-xs text-slate-500">Nilai Akhir Terhitung</p>
              <p className="font-mono text-lg font-semibold text-slate-900 tabular-nums mt-0.5">
                {submissionResult.grade.finalScore ?? submissionResult.attempt.score}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setPhase('lobby')}
              className="px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg cursor-pointer"
            >
              Kembali ke Beranda Siswa
            </button>
            <button
              type="button"
              onClick={onStudentLogout}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
            >
              Keluar Akun Siswa
            </button>
          </div>
        </div>

        {/* Review 15 Soal */}
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h3 className="font-display text-base font-semibold text-slate-900">
            Pembahasan 15 Soal Instalasi Jaringan Nirkabel
          </h3>

          <div className="divide-y divide-slate-200">
            {submissionResult.review.map((item) => (
              <div key={item.questionId} className="py-4 first:pt-0 last:pb-0 space-y-2">
                <div className="flex items-start justify-between gap-3">
                  <p className="text-sm font-medium text-slate-900">
                    <span className="font-mono text-slate-500 mr-2 tabular-nums">
                      {item.number}.
                    </span>
                    {item.question}
                  </p>
                  {item.isCorrect ? (
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 whitespace-nowrap shrink-0">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Benar</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-red-700 whitespace-nowrap shrink-0">
                      <XCircle className="w-4 h-4" />
                      <span>Salah</span>
                    </span>
                  )}
                </div>

                <div className="text-xs space-y-1 pl-6">
                  <p className="text-slate-600">
                    Jawaban Anda:{' '}
                    <span className="font-medium text-slate-900">
                      {item.selectedIndex !== null
                        ? `${String.fromCharCode(65 + item.selectedIndex)}. ${
                            item.options[item.selectedIndex]
                          }`
                        : 'Tidak dijawab'}
                    </span>
                  </p>
                  {!item.isCorrect && (
                    <p className="text-emerald-700">
                      Kunci Benar:{' '}
                      <span className="font-medium">
                        {String.fromCharCode(65 + item.correctIndex)}.{' '}
                        {item.options[item.correctIndex]}
                      </span>
                    </p>
                  )}
                  <p className="text-slate-500 pt-0.5">{item.explanation}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return null;
}
