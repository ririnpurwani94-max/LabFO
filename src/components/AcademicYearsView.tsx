import { useState, type FormEvent } from 'react';
import { CalendarDays, CheckCircle2, Edit3, Plus, Trash2 } from 'lucide-react';
import { apiRequest } from '../lib/api';
import type { AcademicYear, SemesterType } from '../types/school';

interface AcademicYearsViewProps {
  token: string;
  academicYears: AcademicYear[];
  onRefresh: () => Promise<void>;
}

export function AcademicYearsView({
  token,
  academicYears,
  onRefresh,
}: AcademicYearsViewProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [label, setLabel] = useState('2026/2027');
  const [semester, setSemester] = useState<SemesterType>('Ganjil');
  const [kkm, setKkm] = useState<number>(75);
  const [isActive, setIsActive] = useState<boolean>(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  function resetForm() {
    setEditingId(null);
    setLabel('2026/2027');
    setSemester('Ganjil');
    setKkm(75);
    setIsActive(false);
  }

  function startEdit(year: AcademicYear) {
    setEditingId(year.id);
    setLabel(year.label);
    setSemester(year.semester);
    setKkm(year.kkm);
    setIsActive(year.isActive);
    setError(null);
    setSuccessMsg(null);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    const trimmedLabel = label.trim();
    if (!/^\d{4}\/\d{4}$/.test(trimmedLabel)) {
      setError('Format tahun ajaran harus YYYY/YYYY, misalnya 2025/2026.');
      return;
    }
    if (kkm < 50 || kkm > 95) {
      setError('Nilai KKM harus berada di antara 50 hingga 95.');
      return;
    }

    setSubmitting(true);
    try {
      if (editingId) {
        await apiRequest(`/api/academic-years/${editingId}`, {
          method: 'PUT',
          token,
          body: { label: trimmedLabel, semester, kkm, isActive },
        });
        setSuccessMsg(`Tahun ajaran ${trimmedLabel} (${semester}) berhasil diperbarui.`);
      } else {
        await apiRequest('/api/academic-years', {
          method: 'POST',
          token,
          body: { label: trimmedLabel, semester, kkm, isActive },
        });
        setSuccessMsg(`Tahun ajaran ${trimmedLabel} (${semester}) berhasil ditambahkan.`);
      }
      resetForm();
      await onRefresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Gagal menyimpan data tahun ajaran.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSetActive(year: AcademicYear) {
    setError(null);
    setSuccessMsg(null);
    try {
      await apiRequest(`/api/academic-years/${year.id}`, {
        method: 'PUT',
        token,
        body: { isActive: true },
      });
      setSuccessMsg(
        `Tahun ajaran ${year.label} (${year.semester}) ditetapkan sebagai tahun aktif.`
      );
      await onRefresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Gagal mengaktifkan tahun ajaran.'
      );
    }
  }

  async function handleDelete(id: string) {
    setError(null);
    setSuccessMsg(null);
    try {
      await apiRequest(`/api/academic-years/${id}`, {
        method: 'DELETE',
        token,
      });
      setConfirmDeleteId(null);
      if (editingId === id) resetForm();
      setSuccessMsg('Tahun ajaran berhasil dihapus.');
      await onRefresh();
    } catch (err) {
      setConfirmDeleteId(null);
      setError(
        err instanceof Error ? err.message : 'Gagal menghapus tahun ajaran.'
      );
    }
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Form Input Tahun Ajaran */}
      <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex items-center gap-2.5 mb-4">
          <CalendarDays className="w-5 h-5 text-teal-700" />
          <h2 className="font-display text-lg font-bold text-slate-900">
            {editingId ? 'Edit Tahun Ajaran' : 'Input Tahun Ajaran Baru'}
          </h2>
        </div>
        <p className="text-xs text-slate-600 mb-5">
          Data tahun ajaran digunakan sebagai acuan dropdown pada pendaftaran siswa,
          penilaian, serta analisis lintas angkatan.
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="ay-label"
              className="block text-sm font-medium text-slate-700 mb-1"
            >
              Tahun Ajaran
            </label>
            <input
              id="ay-label"
              type="text"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="Contoh: 2025/2026"
              className="w-full px-3.5 py-2 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="ay-semester"
                className="block text-sm font-medium text-slate-700 mb-1"
              >
                Semester
              </label>
              <select
                id="ay-semester"
                value={semester}
                onChange={(e) => setSemester(e.target.value as SemesterType)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              >
                <option value="Ganjil">Ganjil</option>
                <option value="Genap">Genap</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="ay-kkm"
                className="block text-sm font-medium text-slate-700 mb-1"
              >
                Standar KKM
              </label>
              <input
                id="ay-kkm"
                type="number"
                min={50}
                max={95}
                value={kkm}
                onChange={(e) => setKkm(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                required
              />
            </div>
          </div>

          <label className="flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="w-4 h-4 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
            />
            <span>Tetapkan sebagai Tahun Ajaran Aktif</span>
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
              <Plus className="w-4 h-4" />
              <span>
                {submitting
                  ? 'Menyimpan...'
                  : editingId
                    ? 'Simpan Perubahan'
                    : 'Tambah Tahun Ajaran'}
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

      {/* Daftar Tahun Ajaran */}
      <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900">
              Daftar Tahun Ajaran Terstruktur
            </h3>
            <p className="text-xs text-slate-500">
              Total {academicYears.length} periode akademik tersimpan di basis data sekolah
            </p>
          </div>
        </div>

        {academicYears.length === 0 ? (
          <div className="py-12 text-center text-sm text-slate-500 border border-dashed border-slate-200 rounded-lg">
            Belum ada data tahun ajaran. Tambahkan tahun ajaran pertama melalui formulir di
            samping.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                  <th className="py-2.5 pr-4">Tahun Ajaran</th>
                  <th className="py-2.5 pr-4">Semester</th>
                  <th className="py-2.5 pr-4 text-right">KKM</th>
                  <th className="py-2.5 pr-4">Status</th>
                  <th className="py-2.5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {academicYears.map((y) => (
                  <tr key={y.id} className="hover:bg-slate-50/70">
                    <td className="py-3.5 pr-4 font-mono font-medium text-slate-900 tabular-nums">
                      {y.label}
                    </td>
                    <td className="py-3.5 pr-4 text-slate-700">{y.semester}</td>
                    <td className="py-3.5 pr-4 text-right font-mono tabular-nums text-slate-900">
                      {y.kkm}
                    </td>
                    <td className="py-3.5 pr-4 text-xs">
                      {y.isActive ? (
                        <span className="inline-flex items-center gap-1.5 font-medium text-emerald-700">
                          <CheckCircle2 className="w-4 h-4" />
                          <span>Aktif</span>
                        </span>
                      ) : (
                        <span className="text-slate-500">Arsip</span>
                      )}
                    </td>
                    <td className="py-3.5 text-right">
                      <div className="inline-flex items-center justify-end gap-2">
                        {!y.isActive && (
                          <button
                            type="button"
                            onClick={() => handleSetActive(y)}
                            className="px-2.5 py-1.5 text-xs font-medium text-teal-700 hover:bg-teal-50 rounded-md transition-colors cursor-pointer whitespace-nowrap"
                          >
                            Aktifkan
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => startEdit(y)}
                          className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
                          title="Edit tahun ajaran"
                          aria-label={`Edit ${y.label} ${y.semester}`}
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        {confirmDeleteId === y.id ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleDelete(y.id)}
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
                            onClick={() => setConfirmDeleteId(y.id)}
                            className="p-1.5 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded-md transition-colors cursor-pointer"
                            title="Hapus tahun ajaran"
                            aria-label={`Hapus ${y.label} ${y.semester}`}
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
