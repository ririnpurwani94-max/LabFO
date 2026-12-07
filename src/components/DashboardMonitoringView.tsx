import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  BarChart3,
  BookOpenCheck,
  CheckCircle2,
  Users,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import type { AcademicYear, DashboardAnalytics } from '../types/school';

interface DashboardMonitoringViewProps {
  token: string;
  academicYears: AcademicYear[];
  selectedYearId: string;
  onChangeYear: (yearId: string) => void;
  onNavigateToGrades: (studentNis?: string) => void;
  onNavigateToQuiz: () => void;
}

export function DashboardMonitoringView({
  token,
  academicYears,
  selectedYearId,
  onChangeYear,
  onNavigateToGrades,
  onNavigateToQuiz,
}: DashboardMonitoringViewProps) {
  const [selectedClass, setSelectedClass] = useState<string>('all');
  const [analytics, setAnalytics] = useState<DashboardAnalytics | null>(null);
  const [classes, setClasses] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams();
        if (selectedYearId) params.set('academicYearId', selectedYearId);
        if (selectedClass !== 'all') params.set('className', selectedClass);
        const data = await apiRequest<{
          analytics: DashboardAnalytics;
          classes: string[];
        }>(`/api/dashboard?${params.toString()}`, { token });
        if (!active) return;
        setAnalytics(data.analytics);
        setClasses(data.classes);
      } catch (err) {
        if (!active) return;
        setError(
          err instanceof Error ? err.message : 'Gagal memuat analitik dasbor.'
        );
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [token, selectedYearId, selectedClass]);

  const currentYear = academicYears.find((y) => y.id === selectedYearId);
  const maxDistCount = analytics
    ? Math.max(1, ...analytics.scoreDistribution.map((d) => d.count))
    : 1;

  return (
    <div className="space-y-6">
      {/* Header & Filter Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-white border border-slate-200 rounded-xl p-5">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900">
            Dashboard Monitoring Pembelajaran
          </h2>
          <p className="text-sm text-slate-600 mt-0.5">
            Mata Pelajaran: Instalasi Jaringan Nirkabel
            <span aria-hidden="true"> · </span>
            {currentYear
              ? `${currentYear.label} (${currentYear.semester}) · KKM ${currentYear.kkm}`
              : 'Seluruh Tahun Ajaran'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex flex-col">
            <label
              htmlFor="dash-year-filter"
              className="text-xs font-medium text-slate-500 mb-1"
            >
              Tahun Ajaran
            </label>
            <select
              id="dash-year-filter"
              value={selectedYearId}
              onChange={(e) => {
                onChangeYear(e.target.value);
                setSelectedClass('all');
              }}
              className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            >
              <option value="all">Semua Tahun Ajaran</option>
              {academicYears.map((y) => (
                <option key={y.id} value={y.id}>
                  {y.label} · {y.semester} {y.isActive ? '(Aktif)' : ''}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col">
            <label
              htmlFor="dash-class-filter"
              className="text-xs font-medium text-slate-500 mb-1"
            >
              Kelas
            </label>
            <select
              id="dash-class-filter"
              value={selectedClass}
              onChange={(e) => setSelectedClass(e.target.value)}
              className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            >
              <option value="all">Semua Kelas</option>
              {classes.map((cls) => (
                <option key={cls} value={cls}>
                  {cls}
                </option>
              ))}
            </select>
          </div>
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

      {loading || !analytics ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-28 bg-white border border-slate-200 rounded-xl p-5 animate-pulse"
            >
              <div className="h-3 w-24 bg-slate-200 rounded mb-3" />
              <div className="h-7 w-16 bg-slate-200 rounded" />
            </div>
          ))}
        </div>
      ) : (
        <>
          {/* 4 KPI Summary Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <div className="flex items-center justify-between text-slate-500 mb-2">
                <span className="text-xs font-medium">Total Siswa Terdaftar</span>
                <Users className="w-4 h-4 text-slate-400" />
              </div>
              <p className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                {analytics.totalStudents}
              </p>
              <p className="text-xs text-slate-500 mt-1 tabular-nums">
                {analytics.gradedCount} sudah memiliki nilai akhir
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <div className="flex items-center justify-between text-slate-500 mb-2">
                <span className="text-xs font-medium">Rata-Rata Nilai Akhir</span>
                <Award className="w-4 h-4 text-teal-600" />
              </div>
              <p className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                {analytics.averageFinalScore.toFixed(1)}
              </p>
              <p className="text-xs text-slate-500 mt-1 tabular-nums">
                Rata-rata Quiz: {analytics.averageQuizScore.toFixed(1)} · KKM {analytics.kkm}
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <div className="flex items-center justify-between text-slate-500 mb-2">
                <span className="text-xs font-medium">Ketuntasan Berbasis KKM</span>
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              </div>
              <p className="font-mono text-2xl font-semibold text-emerald-700 tabular-nums">
                {analytics.passRate}%
              </p>
              <p className="text-xs text-slate-500 mt-1 tabular-nums">
                {analytics.passedCount} Tuntas dari {analytics.gradedCount} siswa ternilai
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <div className="flex items-center justify-between text-slate-500 mb-2">
                <span className="text-xs font-medium">Perlu Pendampingan</span>
                <AlertTriangle className="w-4 h-4 text-amber-600" />
              </div>
              <p className="font-mono text-2xl font-semibold text-amber-700 tabular-nums">
                {analytics.remedialCount}
              </p>
              <p className="text-xs text-slate-500 mt-1 tabular-nums">
                Nilai akhir di bawah KKM {analytics.kkm}
              </p>
            </div>
          </div>

          {/* Middle Analytics Row */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Per-Class Analysis */}
            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6">
              <div className="flex items-center justify-between mb-5">
                <div>
                  <h3 className="font-display text-base font-semibold text-slate-900">
                    Analisis Capaian per Kelas
                  </h3>
                  <p className="text-xs text-slate-500">
                    Perbandingan rata-rata nilai akhir dan persentase ketuntasan KKM
                  </p>
                </div>
                <BarChart3 className="w-4 h-4 text-slate-400" />
              </div>

              {analytics.classBreakdown.length === 0 ? (
                <div className="py-10 text-center text-sm text-slate-500">
                  Belum ada data siswa untuk filter kelas dan tahun ajaran ini.
                </div>
              ) : (
                <div className="space-y-4">
                  {analytics.classBreakdown.map((cls) => (
                    <div
                      key={cls.className}
                      className="pb-4 border-b border-slate-100 last:border-b-0 last:pb-0"
                    >
                      <div className="flex items-center justify-between text-sm mb-1.5">
                        <div className="font-medium text-slate-900">
                          {cls.className}
                          <span className="text-xs font-normal text-slate-500 ml-2">
                            {cls.totalStudents} siswa · {cls.passedCount}/{cls.gradedCount}{' '}
                            tuntas
                          </span>
                        </div>
                        <div className="font-mono text-xs text-slate-700 tabular-nums">
                          Rata-rata <strong className="text-slate-900">{cls.averageScore}</strong>
                          <span aria-hidden="true"> · </span>
                          Ketuntasan{' '}
                          <strong
                            className={
                              cls.passRate >= 75 ? 'text-emerald-700' : 'text-amber-700'
                            }
                          >
                            {cls.passRate}%
                          </strong>
                        </div>
                      </div>
                      <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-teal-600 rounded-full transition-all duration-300"
                          style={{ width: `${Math.min(100, cls.averageScore)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Score Distribution + Cross-Year */}
            <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between space-y-6">
              <div>
                <h3 className="font-display text-base font-semibold text-slate-900">
                  Distribusi Rentang Nilai Akhir
                </h3>
                <p className="text-xs text-slate-500 mb-4">
                  Sebaran hasil evaluasi seluruh siswa ternilai
                </p>

                <div className="grid grid-cols-4 gap-3 items-end h-36 pt-4 border-b border-slate-200 pb-2">
                  {analytics.scoreDistribution.map((bucket) => {
                    const heightPct = Math.round((bucket.count / maxDistCount) * 100);
                    const isBelow =
                      bucket.range === '< 60' || bucket.range === '60 - 74';
                    return (
                      <div
                        key={bucket.range}
                        className="flex flex-col items-center justify-end h-full"
                      >
                        <span className="font-mono text-xs font-medium text-slate-700 tabular-nums mb-1">
                          {bucket.count}
                        </span>
                        <div className="w-full max-w-[42px] bg-slate-100 rounded-t-md flex items-end h-20 overflow-hidden">
                          <div
                            className={`w-full rounded-t-md transition-all duration-300 ${
                              isBelow ? 'bg-amber-500' : 'bg-teal-600'
                            }`}
                            style={{
                              height: `${bucket.count === 0 ? 4 : Math.max(12, heightPct)}%`,
                              opacity: bucket.count === 0 ? 0.25 : 1,
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div className="grid grid-cols-4 gap-3 pt-2 text-center">
                  {analytics.scoreDistribution.map((bucket) => (
                    <span
                      key={bucket.range}
                      className="font-mono text-[11px] text-slate-600 tabular-nums"
                    >
                      {bucket.range}
                    </span>
                  ))}
                </div>
              </div>

              <div className="pt-4 border-t border-slate-100">
                <h4 className="font-display text-sm font-semibold text-slate-900 mb-3">
                  Perbandingan Lintas Tahun Ajaran
                </h4>
                <div className="space-y-2.5">
                  {analytics.yearComparison.map((yr) => (
                    <div
                      key={yr.academicYearId}
                      className="flex items-center justify-between text-xs py-1.5 px-3 rounded-lg bg-slate-50 border border-slate-200"
                    >
                      <div>
                        <span className="font-medium text-slate-900">{yr.label}</span>
                        <span className="text-slate-500 ml-2 tabular-nums">
                          {yr.totalStudents} siswa
                        </span>
                      </div>
                      <div className="font-mono tabular-nums text-slate-700">
                        Rata-rata <strong>{yr.averageScore}</strong> · Tuntas{' '}
                        <strong>{yr.passRate}%</strong>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Students Needing Attention */}
          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
              <div>
                <h3 className="font-display text-base font-semibold text-slate-900">
                  Siswa Perlu Tindak Lanjut & Quiz Belum Dikerjakan
                </h3>
                <p className="text-xs text-slate-500">
                  Prioritas pendampingan belajar atau penyelesaian kuis Instalasi Jaringan Nirkabel
                </p>
              </div>
              <button
                type="button"
                onClick={onNavigateToQuiz}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-700 hover:text-teal-800 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <BookOpenCheck className="w-4 h-4" />
                <span>Buka Portal Quiz Siswa</span>
              </button>
            </div>

            {analytics.needsAttention.length === 0 ? (
              <div className="py-8 text-center text-sm text-emerald-700 bg-emerald-50/50 rounded-lg border border-emerald-200">
                Seluruh siswa pada filter ini telah menyelesaikan kuis dan memenuhi KKM.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                      <th className="py-2.5 pr-4">NIS</th>
                      <th className="py-2.5 pr-4">Nama Siswa</th>
                      <th className="py-2.5 pr-4">Kelas</th>
                      <th className="py-2.5 pr-4 text-right">Quiz</th>
                      <th className="py-2.5 pr-4 text-right">Nilai Akhir</th>
                      <th className="py-2.5 pr-4">Status Evaluasi</th>
                      <th className="py-2.5 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {analytics.needsAttention.map(({ student, academicYear, grade }) => {
                      const missingQuiz = grade.quizScore === null;
                      const belowKkm =
                        grade.finalScore !== null &&
                        grade.finalScore < academicYear.kkm;
                      return (
                        <tr key={student.id} className="hover:bg-slate-50/70">
                          <td className="py-3 pr-4 font-mono text-xs text-slate-600 tabular-nums">
                            {student.nis}
                          </td>
                          <td className="py-3 pr-4 font-medium text-slate-900">
                            {student.name}
                          </td>
                          <td className="py-3 pr-4 text-slate-600">{student.className}</td>
                          <td className="py-3 pr-4 text-right font-mono tabular-nums text-slate-700">
                            {grade.quizScore !== null ? grade.quizScore : '—'}
                          </td>
                          <td className="py-3 pr-4 text-right font-mono font-semibold tabular-nums text-slate-900">
                            {grade.finalScore !== null ? grade.finalScore : '—'}
                          </td>
                          <td className="py-3 pr-4 text-xs">
                            {belowKkm ? (
                              <span className="text-red-700 font-medium">
                                Belum Tuntas (KKM {academicYear.kkm})
                              </span>
                            ) : missingQuiz ? (
                              <span className="text-amber-700 font-medium">
                                Quiz Belum Dikerjakan
                              </span>
                            ) : (
                              <span className="text-slate-600">Perlu Tinjauan</span>
                            )}
                          </td>
                          <td className="py-3 text-right">
                            <button
                              type="button"
                              onClick={() => onNavigateToGrades(student.nis)}
                              className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:text-teal-900 whitespace-nowrap cursor-pointer"
                            >
                              <span>Beri Umpan Balik</span>
                              <ArrowRight className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
