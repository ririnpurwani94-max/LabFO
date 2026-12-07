import { useMemo, useState, type FormEvent } from 'react';
import { AlertCircle, Download, Edit3, Search, Trash2, UserPlus } from 'lucide-react';
import { apiRequest } from '../lib/api';
import type { AcademicYear, GenderType, Student } from '../types/school';

interface StudentsViewProps {
  token: string;
  academicYears: AcademicYear[];
  students: Student[];
  activeYearId: string;
  onRefresh: () => Promise<void>;
}

const SUGGESTED_CLASSES = [
  'X TJKT 1',
  'X TJKT 2',
  'XI TJKT 1',
  'XI TJKT 2',
  'XII TJKT 1',
  'XII TJKT 2',
];

export function StudentsView({
  token,
  academicYears,
  students,
  activeYearId,
  onRefresh,
}: StudentsViewProps) {
  const defaultYearId =
    academicYears.find((y) => y.id === activeYearId)?.id ??
    academicYears.find((y) => y.isActive)?.id ??
    academicYears[0]?.id ??
    '';

  const [editingId, setEditingId] = useState<string | null>(null);
  const [nis, setNis] = useState('');
  const [name, setName] = useState('');
  const [className, setClassName] = useState('XI TJKT 1');
  const [academicYearId, setAcademicYearId] = useState(defaultYearId);
  const [gender, setGender] = useState<GenderType>('Laki-laki');

  const [filterYearId, setFilterYearId] = useState<string>('all');
  const [filterClass, setFilterClass] = useState<string>('all');
  const [search, setSearch] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const yearMap = useMemo(
    () => new Map(academicYears.map((y) => [y.id, y])),
    [academicYears]
  );

  // Live duplicate NIS check within the selected academic year
  const duplicateNisWarning = useMemo(() => {
    const trimmed = nis.trim().toLowerCase();
    if (!trimmed || !academicYearId) return null;
    const conflict = students.find(
      (s) =>
        s.id !== editingId &&
        s.nis.toLowerCase() === trimmed &&
        s.academicYearId === academicYearId
    );
    if (!conflict) return null;
    const y = yearMap.get(academicYearId);
    return `NIS ${nis.trim()} sudah digunakan oleh "${conflict.name}" (${conflict.className}) pada tahun ajaran ${y ? `${y.label} ${y.semester}` : ''}.`;
  }, [nis, academicYearId, students, editingId, yearMap]);

  const classOptions = useMemo(() => {
    const filteredByYear =
      filterYearId === 'all'
        ? students
        : students.filter((s) => s.academicYearId === filterYearId);
    return Array.from(new Set(filteredByYear.map((s) => s.className))).sort();
  }, [students, filterYearId]);

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return students
      .filter((s) => {
        if (filterYearId !== 'all' && s.academicYearId !== filterYearId) return false;
        if (filterClass !== 'all' && s.className !== filterClass) return false;
        if (q) {
          return (
            s.nis.toLowerCase().includes(q) ||
            s.name.toLowerCase().includes(q) ||
            s.className.toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => {
        const cmpClass = a.className.localeCompare(b.className);
        if (cmpClass !== 0) return cmpClass;
        return a.name.localeCompare(b.name);
      });
  }, [students, filterYearId, filterClass, search]);

  function resetForm() {
    setEditingId(null);
    setNis('');
    setName('');
    setClassName('XI TJKT 1');
    setAcademicYearId(defaultYearId);
    setGender('Laki-laki');
  }

  function startEdit(stu: Student) {
    setEditingId(stu.id);
    setNis(stu.nis);
    setName(stu.name);
    setClassName(stu.className);
    setAcademicYearId(stu.academicYearId);
    setGender(stu.gender);
    setError(null);
    setSuccessMsg(null);
  }

  function handleExportStudentsCsv() {
    const header = [
      'NIS',
      'Nama Lengkap',
      'Kelas',
      'Jenis Kelamin',
      'Tahun Ajaran',
      'Semester',
    ];
    const escapeCsv = (val: string | number | null) => {
      const raw = val === null ? '' : String(val);
      const safe = /^[=+\-@]/.test(raw) ? `'${raw}` : raw;
      return `"${safe.replace(/"/g, '""')}"`;
    };
    const lines = filteredStudents.map((stu) => {
      const y = yearMap.get(stu.academicYearId);
      return [
        stu.nis,
        stu.name,
        stu.className,
        stu.gender,
        y?.label ?? stu.academicYearId,
        y?.semester ?? '',
      ]
        .map(escapeCsv)
        .join(',');
    });
    const csvContent = '\uFEFF' + [header.map(escapeCsv).join(','), ...lines].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `data-siswa-smk-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    const trimmedNis = nis.trim();
    const trimmedName = name.trim();
    const trimmedClass = className.trim();

    if (!/^[A-Za-z0-9-]{4,20}$/.test(trimmedNis)) {
      setError('NIS harus berisi 4–20 karakter angka atau huruf tanpa spasi.');
      return;
    }
    if (trimmedName.length < 3) {
      setError('Nama lengkap siswa minimal 3 karakter.');
      return;
    }
    if (trimmedClass.length < 2) {
      setError('Kelas wajib diisi.');
      return;
    }
    if (!academicYearId) {
      setError('Pilih tahun ajaran terlebih dahulu.');
      return;
    }
    if (duplicateNisWarning) {
      setError(duplicateNisWarning);
      return;
    }

    setSubmitting(true);
    try {
      if (editingId) {
        await apiRequest(`/api/students/${editingId}`, {
          method: 'PUT',
          token,
          body: {
            nis: trimmedNis,
            name: trimmedName,
            className: trimmedClass,
            academicYearId,
            gender,
          },
        });
        setSuccessMsg(`Data siswa "${trimmedName}" berhasil diperbarui.`);
      } else {
        await apiRequest('/api/students', {
          method: 'POST',
          token,
          body: {
            nis: trimmedNis,
            name: trimmedName,
            className: trimmedClass,
            academicYearId,
            gender,
          },
        });
        setSuccessMsg(
          `Siswa "${trimmedName}" (NIS ${trimmedNis}) berhasil ditambahkan.`
        );
      }
      resetForm();
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan data siswa.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(id: string) {
    setError(null);
    setSuccessMsg(null);
    try {
      await apiRequest(`/api/students/${id}`, {
        method: 'DELETE',
        token,
      });
      setConfirmDeleteId(null);
      if (editingId === id) resetForm();
      setSuccessMsg('Data siswa berhasil dihapus.');
      await onRefresh();
    } catch (err) {
      setConfirmDeleteId(null);
      setError(err instanceof Error ? err.message : 'Gagal menghapus data siswa.');
    }
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Form Input Data Siswa */}
      <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex items-center gap-2.5 mb-3">
          <UserPlus className="w-5 h-5 text-teal-700" />
          <h2 className="font-display text-lg font-bold text-slate-900">
            {editingId ? 'Edit Data Siswa' : 'Input Data Siswa'}
          </h2>
        </div>
        <p className="text-xs text-slate-600 mb-5">
          Sistem otomatis mencegah duplikasi NIS pada tahun ajaran yang sama. NIS yang
          sama tetap dapat didaftarkan pada tahun ajaran berbeda saat kenaikan kelas.
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="stu-year"
              className="block text-sm font-medium text-slate-700 mb-1"
            >
              Tahun Ajaran
            </label>
            <select
              id="stu-year"
              value={academicYearId}
              onChange={(e) => setAcademicYearId(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              required
            >
              <option value="" disabled>
                Pilih Tahun Ajaran
              </option>
              {academicYears.map((y) => (
                <option key={y.id} value={y.id}>
                  {y.label} · {y.semester} {y.isActive ? '(Aktif)' : ''}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="stu-nis"
              className="block text-sm font-medium text-slate-700 mb-1"
            >
              NIS (Nomor Induk Siswa)
            </label>
            <input
              id="stu-nis"
              type="text"
              value={nis}
              onChange={(e) => setNis(e.target.value)}
              placeholder="Contoh: 2526105"
              className={`w-full px-3.5 py-2 text-sm font-mono bg-white border rounded-lg focus:outline-none focus:ring-2 ${
                duplicateNisWarning
                  ? 'border-red-400 focus:ring-red-500'
                  : 'border-slate-300 focus:ring-teal-600'
              }`}
              required
            />
            {duplicateNisWarning && (
              <p className="mt-1.5 text-xs text-red-700 flex items-start gap-1.5">
                <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                <span>{duplicateNisWarning}</span>
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="stu-name"
              className="block text-sm font-medium text-slate-700 mb-1"
            >
              Nama Lengkap Siswa
            </label>
            <input
              id="stu-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Nama lengkap sesuai absen"
              className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="stu-class"
                className="block text-sm font-medium text-slate-700 mb-1"
              >
                Kelas
              </label>
              <input
                id="stu-class"
                type="text"
                list="smk-classes-list"
                value={className}
                onChange={(e) => setClassName(e.target.value)}
                placeholder="XI TJKT 1"
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                required
              />
              <datalist id="smk-classes-list">
                {SUGGESTED_CLASSES.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </div>

            <div>
              <label
                htmlFor="stu-gender"
                className="block text-sm font-medium text-slate-700 mb-1"
              >
                Jenis Kelamin
              </label>
              <select
                id="stu-gender"
                value={gender}
                onChange={(e) => setGender(e.target.value as GenderType)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              >
                <option value="Laki-laki">Laki-laki</option>
                <option value="Perempuan">Perempuan</option>
              </select>
            </div>
          </div>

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
              disabled={submitting || Boolean(duplicateNisWarning)}
              className="flex-1 py-2.5 px-4 bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white text-sm font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              {submitting
                ? 'Menyimpan...'
                : editingId
                  ? 'Simpan Perubahan'
                  : 'Simpan Data Siswa'}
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

      {/* Daftar Data Siswa */}
      <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900">
              Direktori Siswa Lintas Tahun Ajaran
            </h3>
            <p className="text-xs text-slate-500 tabular-nums">
              Menampilkan {filteredStudents.length} dari {students.length} catatan siswa
            </p>
          </div>
          <button
            type="button"
            onClick={handleExportStudentsCsv}
            disabled={filteredStudents.length === 0}
            className="inline-flex items-center justify-center gap-2 px-3.5 py-2 bg-slate-100 hover:bg-slate-200 disabled:opacity-50 text-slate-800 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Ekspor CSV Siswa</span>
          </button>
        </div>

        {/* Filter Bar */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 mb-5">
          <div className="sm:col-span-5 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari NIS atau nama siswa..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>
          <div className="sm:col-span-4">
            <select
              aria-label="Filter Tahun Ajaran"
              value={filterYearId}
              onChange={(e) => {
                setFilterYearId(e.target.value);
                setFilterClass('all');
              }}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            >
              <option value="all">Semua Tahun Ajaran</option>
              {academicYears.map((y) => (
                <option key={y.id} value={y.id}>
                  {y.label} · {y.semester}
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-3">
            <select
              aria-label="Filter Kelas"
              value={filterClass}
              onChange={(e) => setFilterClass(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            >
              <option value="all">Semua Kelas</option>
              {classOptions.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        </div>

        {filteredStudents.length === 0 ? (
          <div className="py-12 text-center text-sm text-slate-500 border border-dashed border-slate-200 rounded-lg">
            Tidak ada data siswa yang sesuai dengan filter pencarian.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                  <th className="py-2.5 pr-3">NIS</th>
                  <th className="py-2.5 pr-3">Nama Lengkap</th>
                  <th className="py-2.5 pr-3">Kelas</th>
                  <th className="py-2.5 pr-3">Tahun Ajaran</th>
                  <th className="py-2.5 pr-3">L/P</th>
                  <th className="py-2.5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredStudents.map((stu) => {
                  const yr = yearMap.get(stu.academicYearId);
                  return (
                    <tr key={stu.id} className="hover:bg-slate-50/70">
                      <td className="py-3 pr-3 font-mono text-xs text-slate-700 tabular-nums">
                        {stu.nis}
                      </td>
                      <td className="py-3 pr-3 font-medium text-slate-900">
                        {stu.name}
                      </td>
                      <td className="py-3 pr-3 text-slate-700">{stu.className}</td>
                      <td className="py-3 pr-3 text-xs text-slate-600">
                        {yr ? `${yr.label} · ${yr.semester}` : stu.academicYearId}
                      </td>
                      <td className="py-3 pr-3 text-xs text-slate-600">
                        {stu.gender === 'Laki-laki' ? 'L' : 'P'}
                      </td>
                      <td className="py-3 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => startEdit(stu)}
                            className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
                            title="Edit siswa"
                            aria-label={`Edit ${stu.name}`}
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          {confirmDeleteId === stu.id ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleDelete(stu.id)}
                                className="px-2 py-1 text-xs font-medium text-white bg-red-600 hover:bg-red-700 rounded cursor-pointer"
                              >
                                Hapus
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
                              onClick={() => setConfirmDeleteId(stu.id)}
                              className="p-1.5 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded-md transition-colors cursor-pointer"
                              title="Hapus siswa"
                              aria-label={`Hapus ${stu.name}`}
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
