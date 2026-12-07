import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  Download,
  Edit3,
  FileText,
  Printer,
  Search,
  X,
  AlertTriangle,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import type { AcademicYear, EnrichedGradeRow } from '../types/school';

interface GradesFeedbackViewProps {
  token: string;
  academicYears: AcademicYear[];
  selectedYearId: string;
  onChangeYear: (yearId: string) => void;
  initialSearch?: string;
  onRefresh: () => Promise<void>;
}

const FEEDBACK_TEMPLATES = [
  'Pemahaman instalasi perangkat Access Point, antena, dan keamanan jaringan nirkabel sudah sangat baik. Pertahankan ketelitian kerja.',
  'Keterampilan praktik konfigurasi Point-to-Point dan PoE baik, tingkatkan pemahaman konsep teori standar IEEE 802.11 dan analisis kanal.',
  'Perlu pendampingan tambahan pada perhitungan Link Budget, Fresnel Zone, serta pengukuran kekuatan sinyal (dBm) agar mencapai standar KKM.',
  'Menunjukkan kemajuan belajar yang positif. Silakan selesaikan Quiz Interaktif untuk melengkapi komponen nilai teori.',
];

function previewWeightedScore(q: string, p: string, a: string): number | null {
  const parts: Array<{ val: number; weight: number }> = [];
  const qNum = q.trim() === '' ? null : Number(q);
  const pNum = p.trim() === '' ? null : Number(p);
  const aNum = a.trim() === '' ? null : Number(a);
  if (qNum !== null && Number.isFinite(qNum)) parts.push({ val: qNum, weight: 0.3 });
  if (pNum !== null && Number.isFinite(pNum)) parts.push({ val: pNum, weight: 0.45 });
  if (aNum !== null && Number.isFinite(aNum)) parts.push({ val: aNum, weight: 0.25 });
  if (parts.length === 0) return null;
  const tw = parts.reduce((s, i) => s + i.weight, 0);
  const ws = parts.reduce((s, i) => s + i.val * i.weight, 0);
  return Math.round(ws / tw);
}

export function GradesFeedbackView({
  token,
  academicYears,
  selectedYearId,
  onChangeYear,
  initialSearch = '',
  onRefresh,
}: GradesFeedbackViewProps) {
  const [rows, setRows] = useState<EnrichedGradeRow[]>([]);
  const [selectedClass, setSelectedClass] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'passed' | 'remedial' | 'pending'>('all');
  const [search, setSearch] = useState(initialSearch);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Modal edit state
  const [editingRow, setEditingRow] = useState<EnrichedGradeRow | null>(null);
  const [quizInput, setQuizInput] = useState('');
  const [practiceInput, setPracticeInput] = useState('');
  const [assignmentInput, setAssignmentInput] = useState('');
  const [feedbackInput, setFeedbackInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  // Report preview modal
  const [reportRow, setReportRow] = useState<EnrichedGradeRow | null>(null);

  useEffect(() => {
    if (initialSearch) {
      setSearch(initialSearch);
    }
  }, [initialSearch]);

  async function loadGrades() {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (selectedYearId) params.set('academicYearId', selectedYearId);
      const data = await apiRequest<{ rows: EnrichedGradeRow[] }>(
        `/api/grades?${params.toString()}`,
        { token }
      );
      setRows(data.rows);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat daftar nilai siswa.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadGrades();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, selectedYearId]);

  const classOptions = useMemo(
    () => Array.from(new Set(rows.map((r) => r.student.className))).sort(),
    [rows]
  );

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (selectedClass !== 'all' && r.student.className !== selectedClass) return false;
      if (statusFilter === 'passed' && r.isPassed !== true) return false;
      if (statusFilter === 'remedial' && r.isPassed !== false) return false;
      if (statusFilter === 'pending' && r.grade.finalScore !== null) return false;
      if (q) {
        return (
          r.student.nis.toLowerCase().includes(q) ||
          r.student.name.toLowerCase().includes(q) ||
          r.student.className.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [rows, selectedClass, statusFilter, search]);

  function openEditModal(row: EnrichedGradeRow) {
    setEditingRow(row);
    setQuizInput(row.grade.quizScore !== null ? String(row.grade.quizScore) : '');
    setPracticeInput(
      row.grade.practiceScore !== null ? String(row.grade.practiceScore) : ''
    );
    setAssignmentInput(
      row.grade.assignmentScore !== null ? String(row.grade.assignmentScore) : ''
    );
    setFeedbackInput(row.grade.feedback || '');
    setModalError(null);
  }

  async function handleSaveGrade(e: FormEvent) {
    e.preventDefault();
    if (!editingRow) return;
    setModalError(null);

    const checkVal = (s: string) => {
      if (s.trim() === '') return true;
      const n = Number(s);
      return Number.isFinite(n) && n >= 0 && n <= 100;
    };

    if (!checkVal(quizInput) || !checkVal(practiceInput) || !checkVal(assignmentInput)) {
      setModalError('Nilai setiap komponen harus berupa angka 0 sampai 100.');
      return;
    }

    setSaving(true);
    try {
      await apiRequest(`/api/grades/${editingRow.student.id}`, {
        method: 'PUT',
        token,
        body: {
          quizScore: quizInput.trim() === '' ? null : Number(quizInput),
          practiceScore: practiceInput.trim() === '' ? null : Number(practiceInput),
          assignmentScore:
            assignmentInput.trim() === '' ? null : Number(assignmentInput),
          feedback: feedbackInput.trim(),
        },
      });
      setEditingRow(null);
      await loadGrades();
      await onRefresh();
    } catch (err) {
      setModalError(
        err instanceof Error ? err.message : 'Gagal menyimpan perubahan nilai.'
      );
    } finally {
      setSaving(false);
    }
  }

  function handleExportCsv() {
    const header = [
      'NIS',
      'Nama Siswa',
      'Jenis Kelamin',
      'Kelas',
      'Tahun Ajaran',
      'Semester',
      'Mata Pelajaran',
      'KKM',
      'Nilai Quiz (30%)',
      'Nilai Praktik (45%)',
      'Nilai Tugas (25%)',
      'Nilai Akhir',
      'Status Ketuntasan',
      'Umpan Balik Personal',
    ];

    const escapeCsv = (val: string | number | null) => {
      const raw = val === null ? '' : String(val);
      const safe = /^[=+\-@]/.test(raw) ? `'${raw}` : raw;
      return `"${safe.replace(/"/g, '""')}"`;
    };

    const lines = filteredRows.map((r) => {
      const status =
        r.isPassed === true
          ? 'Tuntas'
          : r.isPassed === false
            ? 'Belum Tuntas'
            : 'Menunggu Nilai';
      return [
        r.student.nis,
        r.student.name,
        r.student.gender,
        r.student.className,
        r.academicYear.label,
        r.academicYear.semester,
        r.grade.subject,
        r.academicYear.kkm,
        r.grade.quizScore,
        r.grade.practiceScore,
        r.grade.assignmentScore,
        r.grade.finalScore,
        status,
        r.grade.feedback,
      ]
        .map(escapeCsv)
        .join(',');
    });

    const csvContent = '\uFEFF' + [header.map(escapeCsv).join(','), ...lines].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `nilai-instalasi-jaringan-nirkabel-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  const liveFinalPreview = previewWeightedScore(
    quizInput,
    practiceInput,
    assignmentInput
  );

  return (
    <div className="space-y-6">
      {/* Header & Actions */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900">
            Buku Nilai & Umpan Balik Personal
          </h2>
          <p className="text-sm text-slate-600 mt-0.5">
            Instalasi Jaringan Nirkabel · Bobot: Quiz 30% · Praktik 45% · Tugas 25%
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          disabled={filteredRows.length === 0}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-teal-700 hover:bg-teal-800 disabled:opacity-50 text-white text-sm font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Download className="w-4 h-4" />
          <span>Ekspor CSV (Google Sheets)</span>
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3">
        <div className="lg:col-span-4 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari NIS atau nama siswa..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
          />
        </div>

        <div className="lg:col-span-3">
          <select
            aria-label="Filter Tahun Ajaran"
            value={selectedYearId}
            onChange={(e) => {
              onChangeYear(e.target.value);
              setSelectedClass('all');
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

        <div className="lg:col-span-2">
          <select
            aria-label="Filter Kelas"
            value={selectedClass}
            onChange={(e) => setSelectedClass(e.target.value)}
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

        <div className="lg:col-span-3">
          <select
            aria-label="Filter Ketuntasan"
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(
                e.target.value as 'all' | 'passed' | 'remedial' | 'pending'
              )
            }
            className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
          >
            <option value="all">Semua Status KKM</option>
            <option value="passed">Tuntas KKM</option>
            <option value="remedial">Belum Tuntas</option>
            <option value="pending">Belum Ada Nilai</option>
          </select>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="p-4 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {/* Grades Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Memuat data penilaian siswa...
          </div>
        ) : filteredRows.length === 0 ? (
          <div className="p-12 text-center text-sm text-slate-500">
            Tidak ada data nilai siswa yang cocok dengan filter yang dipilih.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-500">
                  <th className="py-3 px-4">Siswa</th>
                  <th className="py-3 px-3">Kelas & Tahun</th>
                  <th className="py-3 px-3 text-right">Quiz</th>
                  <th className="py-3 px-3 text-right">Praktik</th>
                  <th className="py-3 px-3 text-right">Tugas</th>
                  <th className="py-3 px-3 text-right">Akhir</th>
                  <th className="py-3 px-3">Ketuntasan</th>
                  <th className="py-3 px-4">Umpan Balik Personal</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredRows.map((row) => (
                  <tr key={row.student.id} className="hover:bg-slate-50/70 align-top">
                    <td className="py-3.5 px-4">
                      <p className="font-medium text-slate-900">{row.student.name}</p>
                      <p className="font-mono text-xs text-slate-500 tabular-nums">
                        NIS {row.student.nis}
                      </p>
                    </td>
                    <td className="py-3.5 px-3 text-xs text-slate-600">
                      <p className="font-medium text-slate-800">{row.student.className}</p>
                      <p>
                        {row.academicYear.label} · {row.academicYear.semester}
                      </p>
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono tabular-nums text-slate-700">
                      {row.grade.quizScore !== null ? row.grade.quizScore : '—'}
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono tabular-nums text-slate-700">
                      {row.grade.practiceScore !== null ? row.grade.practiceScore : '—'}
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono tabular-nums text-slate-700">
                      {row.grade.assignmentScore !== null ? row.grade.assignmentScore : '—'}
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono font-semibold tabular-nums text-slate-900">
                      {row.grade.finalScore !== null ? row.grade.finalScore : '—'}
                    </td>
                    <td className="py-3.5 px-3 text-xs whitespace-nowrap">
                      {row.isPassed === true ? (
                        <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Tuntas</span>
                        </span>
                      ) : row.isPassed === false ? (
                        <span className="inline-flex items-center gap-1 text-red-700 font-medium">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          <span>Belum Tuntas</span>
                        </span>
                      ) : (
                        <span className="text-slate-400">Menunggu</span>
                      )}
                      <span className="block text-[11px] text-slate-400 tabular-nums">
                        KKM {row.academicYear.kkm}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-600 max-w-xs">
                      {row.grade.feedback ? (
                        <p className="line-clamp-2">{row.grade.feedback}</p>
                      ) : (
                        <span className="text-slate-400 italic">
                          Belum ada umpan balik
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditModal(row)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-teal-700 hover:bg-teal-50 rounded-md transition-colors cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>Nilai & Catatan</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setReportRow(row)}
                          className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
                          title="Pratinjau Lembar Evaluasi Siswa"
                          aria-label={`Lihat lembar evaluasi ${row.student.name}`}
                        >
                          <FileText className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal Edit Nilai & Umpan Balik Personal */}
      {editingRow && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-grade-title"
          className="fixed inset-0 z-50 bg-slate-900/45 flex items-center justify-center p-4"
        >
          <div className="bg-white border border-slate-200 rounded-xl max-w-xl w-full p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-200">
              <div>
                <h3
                  id="modal-grade-title"
                  className="font-display text-lg font-bold text-slate-900"
                >
                  Penilaian & Umpan Balik Personal
                </h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  {editingRow.student.name} · NIS {editingRow.student.nis} ·{' '}
                  {editingRow.student.className} · {editingRow.academicYear.label} (
                  {editingRow.academicYear.semester})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingRow(null)}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
                aria-label="Tutup modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveGrade} className="mt-5 space-y-4">
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label
                    htmlFor="inp-quiz"
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
                    Nilai Quiz (30%)
                  </label>
                  <input
                    id="inp-quiz"
                    type="number"
                    min={0}
                    max={100}
                    value={quizInput}
                    onChange={(e) => setQuizInput(e.target.value)}
                    placeholder="0 - 100"
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>

                <div>
                  <label
                    htmlFor="inp-practice"
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
                    Nilai Praktik (45%)
                  </label>
                  <input
                    id="inp-practice"
                    type="number"
                    min={0}
                    max={100}
                    value={practiceInput}
                    onChange={(e) => setPracticeInput(e.target.value)}
                    placeholder="0 - 100"
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>

                <div>
                  <label
                    htmlFor="inp-assignment"
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
                    Nilai Tugas (25%)
                  </label>
                  <input
                    id="inp-assignment"
                    type="number"
                    min={0}
                    max={100}
                    value={assignmentInput}
                    onChange={(e) => setAssignmentInput(e.target.value)}
                    placeholder="0 - 100"
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>
              </div>

              <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between text-sm">
                <span className="text-slate-600">
                  Pratinjau Nilai Akhir (KKM {editingRow.academicYear.kkm})
                </span>
                <div className="font-mono font-semibold tabular-nums">
                  {liveFinalPreview !== null ? (
                    <span
                      className={
                        liveFinalPreview >= editingRow.academicYear.kkm
                          ? 'text-emerald-700'
                          : 'text-red-700'
                      }
                    >
                      {liveFinalPreview} ·{' '}
                      {liveFinalPreview >= editingRow.academicYear.kkm
                        ? 'Tuntas'
                        : 'Belum Tuntas'}
                    </span>
                  ) : (
                    <span className="text-slate-400">Belum dihitung</span>
                  )}
                </div>
              </div>

              <div>
                <label
                  htmlFor="inp-feedback"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Umpan Balik Personal untuk Siswa
                </label>
                <textarea
                  id="inp-feedback"
                  rows={3}
                  value={feedbackInput}
                  onChange={(e) => setFeedbackInput(e.target.value)}
                  placeholder="Tuliskan catatan perkembangan belajar, kekuatan praktik, dan saran perbaikan..."
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>

              <div>
                <p className="text-xs font-medium text-slate-500 mb-2">
                  Templat Cepat Umpan Balik:
                </p>
                <div className="grid grid-cols-1 gap-1.5">
                  {FEEDBACK_TEMPLATES.map((tpl, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setFeedbackInput(tpl)}
                      className="text-left text-xs text-slate-600 hover:text-slate-900 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg px-3 py-2 transition-colors cursor-pointer"
                    >
                      {tpl}
                    </button>
                  ))}
                </div>
              </div>

              {modalError && (
                <div
                  role="alert"
                  className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700"
                >
                  {modalError}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingRow(null)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg cursor-pointer"
                >
                  {saving ? 'Menyimpan...' : 'Simpan Nilai & Umpan Balik'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Lembar Evaluasi Siswa (Cetak) */}
      {reportRow && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-slate-900/45 flex items-center justify-center p-4"
        >
          <div className="bg-white border border-slate-200 rounded-xl max-w-2xl w-full p-8 max-h-[90vh] overflow-y-auto">
            <div className="no-print flex items-center justify-between pb-4 mb-6 border-b border-slate-200">
              <span className="text-xs font-medium text-slate-500">
                Pratinjau Lembar Evaluasi Pembelajaran SMK
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Cetak / Simpan PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => setReportRow(null)}
                  className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
                  aria-label="Tutup pratinjau"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="space-y-6">
              <div className="flex items-start justify-between border-b border-slate-200 pb-4">
                <div>
                  <h3 className="font-display text-xl font-bold text-slate-900">
                    Laporan Evaluasi Belajar Siswa
                  </h3>
                  <p className="text-sm text-slate-600">
                    Mata Pelajaran: Instalasi Jaringan Nirkabel (TJKT)
                  </p>
                </div>
                <div className="text-right text-xs text-slate-600">
                  <p className="font-semibold text-slate-900">
                    Tahun Ajaran {reportRow.academicYear.label}
                  </p>
                  <p>Semester {reportRow.academicYear.semester}</p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 text-sm bg-slate-50 border border-slate-200 rounded-lg p-4">
                <div>
                  <p className="text-xs text-slate-500">Nama Lengkap Siswa</p>
                  <p className="font-semibold text-slate-900">{reportRow.student.name}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Nomor Induk Siswa (NIS)</p>
                  <p className="font-mono font-semibold text-slate-900 tabular-nums">
                    {reportRow.student.nis}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Kelas / Kompetensi Keahlian</p>
                  <p className="font-medium text-slate-800">{reportRow.student.className}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Standar KKM</p>
                  <p className="font-mono font-semibold text-slate-900 tabular-nums">
                    {reportRow.academicYear.kkm}
                  </p>
                </div>
              </div>

              <table className="w-full text-left border-collapse text-sm border border-slate-200">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-600">
                    <th className="py-2.5 px-4">Komponen Penilaian</th>
                    <th className="py-2.5 px-4 text-right">Bobot</th>
                    <th className="py-2.5 px-4 text-right">Skor</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  <tr>
                    <td className="py-2.5 px-4">Quiz Interaktif Teori Nirkabel</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums">30%</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                      {reportRow.grade.quizScore ?? '—'}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-4">Praktik Instalasi & Konfigurasi AP</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums">45%</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                      {reportRow.grade.practiceScore ?? '—'}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-4">Tugas & Laporan Site Survey</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums">25%</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                      {reportRow.grade.assignmentScore ?? '—'}
                    </td>
                  </tr>
                  <tr className="bg-slate-50 font-semibold">
                    <td className="py-3 px-4">Nilai Akhir & Status KKM</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">100%</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">
                      {reportRow.grade.finalScore ?? '—'}{' '}
                      {reportRow.isPassed === true
                        ? '(Tuntas)'
                        : reportRow.isPassed === false
                          ? '(Belum Tuntas)'
                          : ''}
                    </td>
                  </tr>
                </tbody>
              </table>

              <div className="border border-slate-200 rounded-lg p-4">
                <p className="text-xs font-semibold text-slate-600 mb-1.5">
                  Umpan Balik Personal Guru Mata Pelajaran
                </p>
                <p className="text-sm text-slate-800 leading-relaxed">
                  {reportRow.grade.feedback ||
                    'Terus tingkatkan ketelitian dan pemahaman konsep instalasi jaringan nirkabel.'}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
