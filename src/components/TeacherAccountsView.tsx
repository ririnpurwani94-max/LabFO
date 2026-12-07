import { useMemo, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  Edit3,
  Eye,
  EyeOff,
  Search,
  ShieldCheck,
  ShieldOff,
  Trash2,
  UserPlus,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import type { TeacherAccountView, TeacherSessionProfile } from '../types/school';

interface TeacherAccountsViewProps {
  token: string;
  teacherAccounts: TeacherAccountView[];
  currentTeacher: TeacherSessionProfile | null;
  onRefresh: () => Promise<void>;
}

export function TeacherAccountsView({
  token,
  teacherAccounts,
  currentTeacher,
  onRefresh,
}: TeacherAccountsViewProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [username, setUsername] = useState('');
  const [fullName, setFullName] = useState('');
  const [subject, setSubject] = useState('Instalasi Jaringan Nirkabel');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isActive, setIsActive] = useState(true);
  const [search, setSearch] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const filteredAccounts = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return teacherAccounts;
    return teacherAccounts.filter(
      (t) =>
        t.username.toLowerCase().includes(q) ||
        t.fullName.toLowerCase().includes(q) ||
        t.subject.toLowerCase().includes(q)
    );
  }, [teacherAccounts, search]);

  function resetForm() {
    setEditingId(null);
    setUsername('');
    setFullName('');
    setSubject('Instalasi Jaringan Nirkabel');
    setPassword('');
    setIsActive(true);
  }

  function startEdit(acc: TeacherAccountView) {
    setEditingId(acc.id);
    setUsername(acc.username);
    setFullName(acc.fullName);
    setSubject(acc.subject);
    setPassword('');
    setIsActive(acc.isActive);
    setError(null);
    setSuccessMsg(null);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    const trimmedUsername = username.trim();
    const trimmedName = fullName.trim();
    const trimmedSubject = subject.trim() || 'Instalasi Jaringan Nirkabel';

    if (!/^[A-Za-z0-9._@-]{3,40}$/.test(trimmedUsername)) {
      setError(
        'Username/NIP guru harus 3–40 karakter tanpa spasi (huruf, angka, titik, garis bawah, atau @).'
      );
      return;
    }
    if (trimmedName.length < 3) {
      setError('Nama lengkap guru minimal 3 karakter.');
      return;
    }
    if (!editingId && password.length < 6) {
      setError('Kata sandi akun guru minimal 6 karakter.');
      return;
    }
    if (editingId && password.length > 0 && password.length < 6) {
      setError('Kata sandi baru minimal 6 karakter.');
      return;
    }

    setSubmitting(true);
    try {
      if (editingId) {
        await apiRequest(`/api/teacher-accounts/${editingId}`, {
          method: 'PUT',
          token,
          body: {
            username: trimmedUsername,
            fullName: trimmedName,
            subject: trimmedSubject,
            password: password || undefined,
            isActive,
          },
        });
        setSuccessMsg(`Akun guru "${trimmedName}" berhasil diperbarui.`);
      } else {
        await apiRequest('/api/teacher-accounts', {
          method: 'POST',
          token,
          body: {
            username: trimmedUsername,
            fullName: trimmedName,
            subject: trimmedSubject,
            password,
            isActive,
          },
        });
        setSuccessMsg(
          `Akun guru "${trimmedName}" (${trimmedUsername}) berhasil dibuat dan siap digunakan untuk login.`
        );
      }
      resetForm();
      await onRefresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Gagal menyimpan akun login guru.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleToggleActive(acc: TeacherAccountView) {
    setError(null);
    setSuccessMsg(null);
    try {
      await apiRequest(`/api/teacher-accounts/${acc.id}`, {
        method: 'PUT',
        token,
        body: { isActive: !acc.isActive },
      });
      setSuccessMsg(
        `Akun guru "${acc.fullName}" ${!acc.isActive ? 'diaktifkan' : 'dinonaktifkan'}.`
      );
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengubah status akun guru.');
    }
  }

  async function handleDelete(id: string) {
    setError(null);
    setSuccessMsg(null);
    try {
      await apiRequest(`/api/teacher-accounts/${id}`, {
        method: 'DELETE',
        token,
      });
      setConfirmDeleteId(null);
      if (editingId === id) resetForm();
      setSuccessMsg('Akun login guru berhasil dihapus.');
      await onRefresh();
    } catch (err) {
      setConfirmDeleteId(null);
      setError(err instanceof Error ? err.message : 'Gagal menghapus akun guru.');
    }
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Form Buat / Edit Akun Guru */}
      <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex items-center gap-2.5 mb-3">
          <ShieldCheck className="w-5 h-5 text-teal-700" />
          <h2 className="font-display text-lg font-bold text-slate-900">
            {editingId ? 'Edit Akun Login Guru' : 'Buat Akun Login Guru'}
          </h2>
        </div>
        <p className="text-xs text-slate-600 mb-5">
          Tambahkan akun guru mata pelajaran atau wali kelas agar dapat masuk ke dasbor
          monitoring dan pengelolaan nilai menggunakan username/NIP masing-masing.
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="tch-username"
              className="block text-sm font-medium text-slate-700 mb-1"
            >
              Username / NIP Guru
            </label>
            <input
              id="tch-username"
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Contoh: ririn.purwani"
              className="w-full px-3.5 py-2 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              required
            />
          </div>

          <div>
            <label
              htmlFor="tch-fullname"
              className="block text-sm font-medium text-slate-700 mb-1"
            >
              Nama Lengkap & Gelar
            </label>
            <input
              id="tch-fullname"
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Contoh: Ririn Purwani, S.Kom"
              className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              required
            />
          </div>

          <div>
            <label
              htmlFor="tch-subject"
              className="block text-sm font-medium text-slate-700 mb-1"
            >
              Mata Pelajaran / Jabatan
            </label>
            <input
              id="tch-subject"
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Instalasi Jaringan Nirkabel"
              className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          <div>
            <label
              htmlFor="tch-password"
              className="block text-sm font-medium text-slate-700 mb-1"
            >
              {editingId ? 'Kata Sandi Baru (Opsional)' : 'Kata Sandi Login'}
            </label>
            <div className="relative">
              <input
                id="tch-password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={
                  editingId
                    ? 'Kosongkan jika tidak ingin mengubah sandi'
                    : 'Minimal 6 karakter'
                }
                className="w-full pl-3.5 pr-10 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                required={!editingId}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <label className="flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="w-4 h-4 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
            />
            <span>Akun Aktif (Diizinkan Masuk Dasbor)</span>
          </label>

          {error && (
            <div
              role="alert"
              className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700"
            >
              {error}
            </div>
          )}

          {successMsg && (
            <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
              {successMsg}
            </div>
          )}

          <div className="flex items-center gap-2 pt-1">
            <button
              type="submit"
              disabled={submitting}
              className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white text-sm font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <UserPlus className="w-4 h-4" />
              <span>
                {submitting
                  ? 'Menyimpan...'
                  : editingId
                    ? 'Simpan Perubahan'
                    : 'Tambah Akun Guru'}
              </span>
            </button>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="py-2.5 px-4 bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              >
                Batal
              </button>
            )}
          </div>
        </form>
      </div>

      {/* Daftar Akun Guru */}
      <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900">
              Daftar Akun Login Guru ({teacherAccounts.length})
            </h3>
            <p className="text-xs text-slate-500">
              Kelola kredensial login untuk guru pengampu dan koordinator evaluasi SMK
            </p>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari username atau nama guru..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>
        </div>

        {filteredAccounts.length === 0 ? (
          <div className="py-12 text-center text-sm text-slate-500 border border-dashed border-slate-200 rounded-lg">
            {teacherAccounts.length === 0
              ? 'Belum ada akun guru bernama yang terdaftar. Gunakan formulir di samping untuk menambahkan akun login guru.'
              : 'Tidak ada akun guru yang cocok dengan pencarian.'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                  <th className="py-2.5 pr-3">Username / NIP</th>
                  <th className="py-2.5 pr-3">Nama Guru</th>
                  <th className="py-2.5 pr-3">Mata Pelajaran</th>
                  <th className="py-2.5 pr-3">Status</th>
                  <th className="py-2.5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredAccounts.map((acc) => {
                  const isSelf = currentTeacher?.teacherId === acc.id;
                  return (
                    <tr key={acc.id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 pr-3 font-mono font-medium text-slate-900">
                        {acc.username}
                      </td>
                      <td className="py-3.5 pr-3 font-medium text-slate-800">
                        {acc.fullName}
                        {isSelf && (
                          <span className="ml-2 text-xs font-normal text-teal-700">
                            (Sesi aktif)
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 pr-3 text-xs text-slate-600">
                        {acc.subject}
                      </td>
                      <td className="py-3.5 pr-3 text-xs">
                        {acc.isActive ? (
                          <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Aktif</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-slate-500 font-medium">
                            <ShieldOff className="w-3.5 h-3.5" />
                            <span>Nonaktif</span>
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            disabled={isSelf}
                            onClick={() => handleToggleActive(acc)}
                            className="px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-40 rounded-md transition-colors cursor-pointer whitespace-nowrap"
                          >
                            {acc.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                          </button>
                          <button
                            type="button"
                            onClick={() => startEdit(acc)}
                            className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
                            title="Edit / Reset kata sandi"
                            aria-label={`Edit akun ${acc.username}`}
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          {confirmDeleteId === acc.id ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleDelete(acc.id)}
                                className="px-2 py-1 text-xs font-medium text-white bg-red-600 hover:bg-red-700 rounded cursor-pointer"
                              >
                                Ya, Hapus
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-2 py-1 text-xs font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 rounded cursor-pointer"
                              >
                                Batal
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              disabled={isSelf}
                              onClick={() => setConfirmDeleteId(acc.id)}
                              className="p-1.5 text-slate-500 hover:text-red-700 hover:bg-red-50 disabled:opacity-35 rounded-md transition-colors cursor-pointer"
                              title={
                                isSelf
                                  ? 'Akun yang sedang aktif tidak dapat dihapus'
                                  : 'Hapus akun guru'
                              }
                              aria-label={`Hapus akun ${acc.username}`}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
