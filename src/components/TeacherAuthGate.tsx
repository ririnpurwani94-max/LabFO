import { useState, type FormEvent } from 'react';
import {
  ArrowRight,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  ShieldCheck,
  User,
  Wifi,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import type { TeacherSessionProfile } from '../types/school';

interface TeacherAuthGateProps {
  mode: 'env' | 'accounts' | 'claimed' | 'unclaimed';
  hasNamedAccounts: boolean;
  hasLegacyAuth?: boolean;
  onAuthenticated: (token: string, teacher: TeacherSessionProfile) => void;
  onOpenStudentQuiz: () => void;
}

export function TeacherAuthGate({
  mode,
  hasNamedAccounts,
  hasLegacyAuth = false,
  onAuthenticated,
  onOpenStudentQuiz,
}: TeacherAuthGateProps) {
  const [username, setUsername] = useState('');
  const [fullName, setFullName] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isClaimMode = mode === 'unclaimed';
  const showUsernameField =
    isClaimMode || mode === 'accounts' || (mode === 'env' && hasNamedAccounts);
  const canUseFallbackPasscode = mode === 'env' || (mode === 'accounts' && hasLegacyAuth);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (isClaimMode) {
      if (!/^[A-Za-z0-9._@-]{3,40}$/.test(username.trim())) {
        setError(
          'Username/NIP guru harus 3–40 karakter tanpa spasi (huruf, angka, titik, garis bawah, atau @).'
        );
        return;
      }
      if (fullName.trim().length < 3) {
        setError('Nama lengkap guru minimal 3 karakter.');
        return;
      }
      if (password.trim().length < 6) {
        setError('Kata sandi guru minimal 6 karakter.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Konfirmasi kata sandi tidak cocok.');
        return;
      }
    } else {
      if (mode === 'accounts' && !hasLegacyAuth && !username.trim()) {
        setError('Masukkan username atau NIP guru.');
        return;
      }
      if (!password) {
        setError('Silakan masukkan kata sandi guru.');
        return;
      }
    }

    setLoading(true);
    try {
      const endpoint = isClaimMode
        ? '/api/auth/teacher-claim'
        : '/api/auth/teacher-login';
      const data = await apiRequest<{
        token: string;
        teacher: TeacherSessionProfile;
      }>(endpoint, {
        method: 'POST',
        body: isClaimMode
          ? {
              username: username.trim(),
              fullName: fullName.trim(),
              password,
            }
          : {
              username: username.trim(),
              password,
            },
      });
      onAuthenticated(data.token, data.teacher);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal masuk ke sistem.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-8 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-3 text-teal-700 mb-6">
              <div className="w-10 h-10 rounded-lg bg-teal-50 border border-teal-200 flex items-center justify-center shrink-0">
                <Wifi className="w-5 h-5" />
              </div>
              <div>
                <span className="font-display font-bold text-lg text-slate-900 block leading-tight">
                  SiNilai Nirkabel
                </span>
                <span className="text-xs text-slate-500">
                  Evaluasi Pembelajaran SMK · Instalasi Jaringan Nirkabel
                </span>
              </div>
            </div>

            <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight mb-3 text-balance">
              Sistem Terpadu Penilaian dan Pemantauan Belajar Siswa SMK
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed mb-6">
              Kelola data tahun ajaran, pencatatan siswa lintas angkatan tanpa duplikasi NIS,
              akun login guru dan siswa, penilaian berbobot berbasis KKM, serta umpan balik
              personal dalam satu dasbor terstruktur.
            </p>

            <div className="relative rounded-lg overflow-hidden border border-slate-200 bg-slate-100 aspect-video mb-6">
              <img
                src="/src/assets/images/banner_jaringan_nirkabel_1796565768211.jpg"
                alt="Ilustrasi topologi instalasi jaringan nirkabel sekolah"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          </div>

          <div className="pt-5 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <img
                src="/src/assets/images/avatar_guru_smk_1796565770480.jpg"
                alt="Profil guru SMK"
                referrerPolicy="no-referrer"
                className="w-10 h-10 rounded-full object-cover border border-slate-200 shrink-0"
              />
              <div className="text-xs text-slate-600">
                <p className="font-medium text-slate-900">Apakah Anda Siswa?</p>
                <p>Masuk langsung ke portal kuis menggunakan NIS dan sandi.</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onOpenStudentQuiz}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Portal Quiz Siswa</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-8 flex flex-col justify-center">
          <div className="mb-6">
            <div className="inline-flex items-center gap-2 text-xs font-medium text-teal-700 mb-2">
              {isClaimMode ? (
                <>
                  <ShieldCheck className="w-4 h-4" />
                  <span>Pengaturan Awal Akun Guru</span>
                </>
              ) : (
                <>
                  <Lock className="w-4 h-4" />
                  <span>Masuk Portal Guru Pengelola</span>
                </>
              )}
            </div>
            <h2 className="font-display text-xl font-bold text-slate-900 mb-1">
              {isClaimMode
                ? 'Buat Akun Guru Pertama Kali'
                : 'Masuk sebagai Guru Mata Pelajaran'}
            </h2>
            <p className="text-sm text-slate-600">
              {isClaimMode
                ? 'Daftarkan akun pengelola pertama untuk mengamankan data siswa, buku nilai, dan pengelolaan akun sekolah.'
                : mode === 'accounts'
                  ? 'Masukkan username/NIP dan kata sandi akun guru Anda untuk membuka dasbor evaluasi.'
                  : 'Masukkan kata sandi guru untuk membuka dasbor monitoring, data siswa, akun login, dan pengelolaan nilai.'}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {showUsernameField && (
              <div>
                <label
                  htmlFor="teacher-username"
                  className="block text-sm font-medium text-slate-700 mb-1.5"
                >
                  Username / NIP Guru{' '}
                  {canUseFallbackPasscode && (
                    <span className="font-normal text-slate-500">
                      (Opsional jika memakai kata sandi utama)
                    </span>
                  )}
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="teacher-username"
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Contoh: ririn.purwani atau NIP guru"
                    className="w-full pl-10 pr-4 py-2.5 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-teal-600"
                    required={isClaimMode || (mode === 'accounts' && !hasLegacyAuth)}
                  />
                </div>
                {!isClaimMode && mode === 'accounts' && hasLegacyAuth && (
                  <p className="mt-1.5 text-xs text-slate-500">
                    Masukkan Username/NIP akun guru, atau kosongkan (atau ketik{' '}
                    <span className="font-mono font-medium text-slate-700">guru</span>) untuk
                    masuk memakai kata sandi guru awal.
                  </p>
                )}
              </div>
            )}

            {isClaimMode && (
              <div>
                <label
                  htmlFor="teacher-fullname"
                  className="block text-sm font-medium text-slate-700 mb-1.5"
                >
                  Nama Lengkap & Gelar
                </label>
                <input
                  id="teacher-fullname"
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Contoh: Ririn Purwani, S.Kom"
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-teal-600"
                  required
                />
              </div>
            )}

            <div>
              <label
                htmlFor="teacher-password"
                className="block text-sm font-medium text-slate-700 mb-1.5"
              >
                {isClaimMode ? 'Buat Kata Sandi Guru' : 'Kata Sandi Guru'}
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="teacher-password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={
                    isClaimMode ? 'Minimal 6 karakter' : 'Masukkan kata sandi guru'
                  }
                  className="w-full pl-10 pr-11 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-teal-600"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                  aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {isClaimMode && (
              <div>
                <label
                  htmlFor="teacher-confirm-password"
                  className="block text-sm font-medium text-slate-700 mb-1.5"
                >
                  Ulangi Kata Sandi Guru
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="teacher-confirm-password"
                    type={showConfirmPassword ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Ketik ulang kata sandi"
                    className="w-full pl-10 pr-11 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-teal-600"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                    aria-label={
                      showConfirmPassword ? 'Sembunyikan konfirmasi sandi' : 'Tampilkan konfirmasi sandi'
                    }
                  >
                    {showConfirmPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700"
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white text-sm font-medium rounded-lg transition-colors cursor-pointer"
            >
              {loading
                ? 'Memproses...'
                : isClaimMode
                  ? 'Buat Akun & Masuk Dasbor Guru'
                  : 'Masuk Dasbor Guru'}
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-slate-100 text-xs text-slate-500 space-y-1.5">
            <p>
              Setelah masuk, Anda dapat menambah akun login untuk guru lainnya melalui menu
              Pengelolaan Akun Guru serta membuat akun login siswa untuk Portal Quiz.
            </p>
            {!isClaimMode && (
              <p className="text-slate-500">
                Lupa seluruh kata sandi guru? Atur variabel{' '}
                <span className="font-mono font-medium text-slate-700">TEACHER_PASSCODE</span>{' '}
                di panel <span className="font-medium text-slate-700">Settings → Secrets</span>{' '}
                untuk masuk dan mengatur ulang akun guru.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
