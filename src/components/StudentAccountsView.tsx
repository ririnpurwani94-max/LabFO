import { useMemo, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  Edit3,
  KeyRound,
  Search,
  ShieldOff,
  Trash2,
  UserCheck,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import type { Student, StudentAccountView } from '../types/school';

interface StudentAccountsViewProps {
  token: string;
  students: Student[];
  accounts: StudentAccountView[];
  onRefresh: () => Promise<void>;
}

export function StudentAccountsView({
  token,
  students,
  accounts,
  onRefresh,
}: StudentAccountsViewProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [nis, setNis] = useState('');
  const [password, setPassword] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [search, setSearch] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Deduplicate registered students by NIS to offer quick selection for account creation
  const uniqueStudentsByNis = useMemo(() => {
    const map = new Map<string, Student>();
    for (const s of students) {
      if (!map.has(s.nis.toLowerCase())) {
        map.set(s.nis.toLowerCase(), s);
      }
    }
    return Array.from(map.values()).sort((a, b) => a.nis.localeCompare(b.nis));
  }, [students]);

  const existingAccountNisSet = useMemo(
    () => new Set(accounts.map((a) => a.nis.toLowerCase())),
    [accounts]
  );

  const studentsWithoutAccount = useMemo(
    () =>
      uniqueStudentsByNis.filter(
        (s) => !existingAccountNisSet.has(s.nis.toLowerCase())
      ),
    [uniqueStudentsByNis, existingAccountNisSet]
  );

  const filteredAccounts = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return accounts;
    return accounts.filter(
      (a) =>
        a.nis.toLowerCase().includes(q) ||
        (a.studentName && a.studentName.toLowerCase().includes(q)) ||
        a.classNames.some((c) => c.toLowerCase().includes(q))
    );
  }, [accounts, search]);

  function resetForm() {
    setEditingId(null);
    setNis('');
    setPassword('');
    setIsActive(true);
  }

  function startEdit(acc: StudentAccountView) {
    setEditingId(acc.id);
    setNis(acc.nis);
    setPassword('');
    setIsActive(acc.isActive);
    setError(null);
    setSuccessMsg(null);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    const trimmedNis = nis.trim();
    if (!trimmedNis) {
      setError('NIS siswa wajib dipilih atau diisi.');
      return;
    }

    if (!editingId && password.length < 4) {
      setError('Kata sandi login siswa minimal 4 karakter.');
      return;
    }
    if (editingId && password.length > 0 && password.length < 4) {
      setError('Kata sandi baru minimal 4 karakter.');
      return;
    }

    setSubmitting(true);
    try {
      if (editingId) {
        await apiRequest(`/api/accounts/${editingId}`, {
          method: 'PUT',
          token,
          body: {
            nis: trimmedNis,
            password: password || undefined,
            isActive,
          },
        });
        setSuccessMsg(`Akun login NIS ${trimmedNis} berhasil diperbarui.`);
      } else {
        await apiRequest('/api/accounts', {
          method: 'POST',
          token,
          body: {
            nis: trimmedNis,
            password,
            isActive,
          },
        });
        setSuccessMsg(
          `Akun login untuk NIS ${trimmedNis} berhasil dibuat. Siswa kini dapat masuk ke Portal Quiz.`
        );
      }
      resetForm();
      await onRefresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Gagal menyimpan akun login siswa.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleToggleActive(acc: StudentAccountView) {
    setError(null);
    setSuccessMsg(null);
    try {
      await apiRequest(`/api/accounts/${acc.id}`, {
        method: 'PUT',
        token,
        body: { isActive: !acc.isActive },
      });
      setSuccessMsg(
        `Akun NIS ${acc.nis} ${!acc.isActive ? 'diaktifkan' : 'dinonaktifkan'}.`
      );
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengubah status akun.');
    }
  }

  async function handleDelete(id: string) {
    setError(null);
    setSuccessMsg(null);
    try {
      await apiRequest(`/api/accounts/${id}`, {
        method: 'DELETE',
        token,
      });
      setConfirmDeleteId(null);
      if (editingId === id) resetForm();
      setSuccessMsg('Akun login siswa berhasil dihapus.');
      await onRefresh();
    } catch (err) {
      setConfirmDeleteId(null);
      setError(err instanceof Error ? err.message : 'Gagal menghapus akun siswa.');
    }
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Form Pengelolaan Akun */}
      <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex items-center gap-2.5 mb-3">
          <KeyRound className="w-5 h-5 text-teal-700" />
          <h2 className="font-display text-lg font-bold text-slate-900">
            {editingId ? 'Edit Akun Login Siswa' : 'Tambah Akun Login Siswa'}
          </h2>
        </div>
        <p className="text-xs text-slate-600 mb-5">
          Guru mengatur NIS dan kata sandi untuk akses Portal Quiz Interaktif. Kata sandi
          disimpan terenkripsi di server.
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          {!editingId && studentsWithoutAccount.length > 0 && (
            <div>
              <label
                htmlFor="acc-quick-pick"
                className="block text-sm font-medium text-slate-700 mb-1"
              >
                Pilih Siswa Belum Memiliki Akun
              </label>
              <select
                id="acc-quick-pick"
                value={nis}
                onChange={(e) => setNis(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              >
                <option value="">-- Pilih Siswa Terdaftar --</option>
                {studentsWithoutAccount.map((s) => (
                  <option key={s.id} value={s.nis}>
                    {s.nis} · {s.name} ({s.className})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label
              htmlFor="acc-nis"
              className="block text-sm font-medium text-slate-700 mb-1"
            >
              NIS Login Siswa
            </label>
            <input
              id="acc-nis"
              type="text"
              value={nis}
              onChange={(e) => setNis(e.target.value)}
              placeholder="Masukkan NIS siswa terdaftar"
              className="w-full px-3.5 py-2 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              required
            />
          </div>

          <div>
            <label
              htmlFor="acc-password"
              className="block text-sm font-medium text-slate-700 mb-1"
            >
              {editingId ? 'Kata Sandi Baru (Opsional)' : 'Kata Sandi Login'}
            </label>
            <input
              id="acc-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={
                editingId
                  ? 'Kosongkan jika tidak ingin mengubah sandi'
                  : 'Minimal 4 karakter'
              }
              className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              required={!editingId}
            />
          </div>

          <label className="flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="w-4 h-4 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
            />
            <span>Akun Aktif (Diizinkan Masuk Quiz)</span>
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
              <UserCheck className="w-4 h-4" />
              <span>
                {submitting
                  ? 'Menyimpan...'
                  : editingId
                    ? 'Simpan Perubahan'
                    : 'Buat Akun Siswa'}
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

      {/* Tabel Daftar Akun Login */}
      <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900">
              Daftar Akun Login Siswa ({accounts.length})
            </h3>
            <p className="text-xs text-slate-500 tabular-nums">
              {studentsWithoutAccount.length} NIS siswa terdaftar belum memiliki akun login
            </p>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari NIS atau nama..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>
        </div>

        {filteredAccounts.length === 0 ? (
          <div className="py-12 text-center text-sm text-slate-500 border border-dashed border-slate-200 rounded-lg">
            {accounts.length === 0
              ? 'Belum ada akun login siswa yang dibuat. Pilih siswa di formulir kiri untuk membuat akun login pertama.'
              : 'Tidak ada akun yang cocok dengan kata kunci pencarian.'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                  <th className="py-2.5 pr-3">NIS Login</th>
                  <th className="py-2.5 pr-3">Nama Siswa</th>
                  <th className="py-2.5 pr-3">Kelas & Tahun</th>
                  <th className="py-2.5 pr-3">Status</th>
                  <th className="py-2.5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredAccounts.map((acc) => (
                  <tr key={acc.id} className="hover:bg-slate-50/70">
                    <td className="py-3.5 pr-3 font-mono font-medium text-slate-900 tabular-nums">
                      {acc.nis}
                    </td>
                    <td className="py-3.5 pr-3 font-medium text-slate-800">
                      {acc.studentName ?? (
                        <span className="text-slate-400 italic">Tidak terhubung</span>
                      )}
                    </td>
                    <td className="py-3.5 pr-3 text-xs text-slate-600">
                      {acc.classNames.join(', ') || '—'}
                      {acc.academicYears.length > 0 && (
                        <span className="block text-slate-400">
                          {acc.academicYears.join(' · ')}
                        </span>
                      )}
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
                          onClick={() => handleToggleActive(acc)}
                          className="px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded-md transition-colors cursor-pointer whitespace-nowrap"
                        >
                          {acc.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                        </button>
                        <button
                          type="button"
                          onClick={() => startEdit(acc)}
                          className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
                          title="Edit / Reset kata sandi"
                          aria-label={`Edit akun ${acc.nis}`}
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
                            onClick={() => setConfirmDeleteId(acc.id)}
                            className="p-1.5 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded-md transition-colors cursor-pointer"
                            title="Hapus akun"
                            aria-label={`Hapus akun ${acc.nis}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
