import { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  BookOpenCheck,
  CalendarDays,
  ClipboardCheck,
  KeyRound,
  LogOut,
  Menu,
  ShieldCheck,
  Users,
  Wifi,
  X,
} from 'lucide-react';
import { AcademicYearsView } from './components/AcademicYearsView';
import { DashboardMonitoringView } from './components/DashboardMonitoringView';
import { GradesFeedbackView } from './components/GradesFeedbackView';
import { QuizPortalView } from './components/QuizPortalView';
import { StudentAccountsView } from './components/StudentAccountsView';
import { StudentsView } from './components/StudentsView';
import { TeacherAccountsView } from './components/TeacherAccountsView';
import { TeacherAuthGate } from './components/TeacherAuthGate';
import { apiRequest } from './lib/api';
import type {
  AcademicYear,
  Student,
  StudentAccountView,
  TeacherAccountView,
  TeacherSessionProfile,
} from './types/school';

type NavTab =
  | 'dashboard'
  | 'tahun-ajaran'
  | 'data-siswa'
  | 'akun-siswa'
  | 'akun-guru'
  | 'nilai'
  | 'quiz';

const NAV_ITEMS: Array<{
  id: NavTab;
  label: string;
  icon: typeof BarChart3;
  studentPublic?: boolean;
}> = [
  { id: 'dashboard', label: 'Dashboard Monitoring', icon: BarChart3 },
  { id: 'tahun-ajaran', label: 'Input Tahun Ajaran', icon: CalendarDays },
  { id: 'data-siswa', label: 'Input Data Siswa', icon: Users },
  { id: 'akun-siswa', label: 'Pengelolaan Akun Siswa', icon: KeyRound },
  { id: 'akun-guru', label: 'Pengelolaan Akun Guru', icon: ShieldCheck },
  { id: 'nilai', label: 'Nilai & Umpan Balik', icon: ClipboardCheck },
  { id: 'quiz', label: 'Quiz Interaktif Siswa', icon: BookOpenCheck, studentPublic: true },
];

export default function App() {
  const [teacherAuthMode, setTeacherAuthMode] = useState<
    'loading' | 'env' | 'accounts' | 'claimed' | 'unclaimed'
  >('loading');
  const [hasNamedAccounts, setHasNamedAccounts] = useState(false);
  const [hasLegacyAuth, setHasLegacyAuth] = useState(false);
  const [teacherToken, setTeacherToken] = useState<string | null>(null);
  const [teacherProfile, setTeacherProfile] = useState<TeacherSessionProfile | null>(null);
  const [studentToken, setStudentToken] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [standaloneStudentQuiz, setStandaloneStudentQuiz] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Shared teacher workspace data
  const [academicYears, setAcademicYears] = useState<AcademicYear[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [accounts, setAccounts] = useState<StudentAccountView[]>([]);
  const [teacherAccounts, setTeacherAccounts] = useState<TeacherAccountView[]>([]);
  const [selectedYearId, setSelectedYearId] = useState<string>('');
  const [gradeSearchPreFill, setGradeSearchPreFill] = useState<string>('');

  const loadTeacherAuthStatus = useCallback(async () => {
    try {
      const res = await apiRequest<{
        mode: 'env' | 'accounts' | 'claimed' | 'unclaimed';
        hasNamedAccounts?: boolean;
        hasLegacyAuth?: boolean;
      }>('/api/auth/teacher-status');
      setTeacherAuthMode(res.mode);
      setHasNamedAccounts(Boolean(res.hasNamedAccounts));
      setHasLegacyAuth(Boolean(res.hasLegacyAuth));
    } catch {
      setTeacherAuthMode('claimed');
    }
  }, []);

  useEffect(() => {
    loadTeacherAuthStatus();
  }, [loadTeacherAuthStatus]);

  const refreshTeacherData = useCallback(async () => {
    if (!teacherToken) return;
    try {
      const [yearsRes, studentsRes, accountsRes, teacherAccRes, meRes] =
        await Promise.all([
          apiRequest<{ academicYears: AcademicYear[] }>('/api/academic-years', {
            token: teacherToken,
          }),
          apiRequest<{ students: Student[] }>('/api/students', {
            token: teacherToken,
          }),
          apiRequest<{ accounts: StudentAccountView[] }>('/api/accounts', {
            token: teacherToken,
          }),
          apiRequest<{ accounts: TeacherAccountView[] }>('/api/teacher-accounts', {
            token: teacherToken,
          }),
          apiRequest<{ teacher: TeacherSessionProfile }>('/api/auth/teacher-me', {
            token: teacherToken,
          }),
        ]);
      setAcademicYears(yearsRes.academicYears);
      setStudents(studentsRes.students);
      setAccounts(accountsRes.accounts);
      setTeacherAccounts(teacherAccRes.accounts);
      setTeacherProfile(meRes.teacher);
      setHasNamedAccounts(teacherAccRes.accounts.length > 0);
      setSelectedYearId((prev) => {
        if (prev && (prev === 'all' || yearsRes.academicYears.some((y) => y.id === prev))) {
          return prev;
        }
        const active =
          yearsRes.academicYears.find((y) => y.isActive) ??
          yearsRes.academicYears[0];
        return active?.id ?? 'all';
      });
    } catch {
      setTeacherToken(null);
      setTeacherProfile(null);
    }
  }, [teacherToken]);

  useEffect(() => {
    if (teacherToken) {
      refreshTeacherData();
    }
  }, [teacherToken, refreshTeacherData]);

  function handleTeacherLogout() {
    setTeacherToken(null);
    setTeacherProfile(null);
    loadTeacherAuthStatus();
  }

  // If user is in standalone Student Quiz mode (before teacher login)
  if (!teacherToken && standaloneStudentQuiz) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col">
        <header className="bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between gap-8">
          <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
            <Wifi className="w-5 h-5 text-teal-700" />
            <span className="font-display font-bold text-lg text-slate-900">
              SiNilai Nirkabel
            </span>
          </div>

          <div className="hidden sm:block text-sm text-slate-600 truncate">
            Portal Quiz Interaktif · Instalasi Jaringan Nirkabel
          </div>

          <button
            type="button"
            onClick={() => setStandaloneStudentQuiz(false)}
            className="px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Masuk Portal Guru
          </button>
        </header>

        <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-8">
          <QuizPortalView
            studentToken={studentToken}
            onStudentLogin={(t) => setStudentToken(t)}
            onStudentLogout={() => setStudentToken(null)}
          />
        </main>
      </div>
    );
  }

  // Teacher Auth Gate when teacher isn't signed in yet
  if (!teacherToken) {
    if (teacherAuthMode === 'loading') {
      return (
        <div className="min-h-screen bg-slate-50 flex items-center justify-center text-sm text-slate-500">
          Memuat sistem evaluasi pembelajaran...
        </div>
      );
    }
    return (
      <TeacherAuthGate
        mode={teacherAuthMode}
        hasNamedAccounts={hasNamedAccounts}
        hasLegacyAuth={hasLegacyAuth}
        onAuthenticated={(token, teacher) => {
          setTeacherToken(token);
          setTeacherProfile(teacher);
          setTeacherAuthMode((prev) => (prev === 'unclaimed' ? 'accounts' : prev));
        }}
        onOpenStudentQuiz={() => setStandaloneStudentQuiz(true)}
      />
    );
  }

  const activeYear =
    academicYears.find((y) => y.isActive) ?? academicYears[0];
  const currentNavMeta = NAV_ITEMS.find((n) => n.id === activeTab)!;

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-white border-r border-slate-200">
        <div className="px-5 py-5 border-b border-slate-200 flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-teal-700 text-white flex items-center justify-center shrink-0">
            <Wifi className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <span className="font-display font-bold text-base text-slate-900 block truncate">
              SiNilai Nirkabel
            </span>
            <span className="text-[11px] text-slate-500 block truncate">
              SMK · Jaringan Nirkabel
            </span>
          </div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (item.id !== 'nilai') setGradeSearchPreFill('');
                  setActiveTab(item.id);
                }}
                className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  isActive
                    ? 'bg-teal-50 text-teal-800 border border-teal-200'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900 border border-transparent'
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    isActive ? 'text-teal-700' : 'text-slate-400'
                  }`}
                />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 space-y-3">
          <div className="flex items-center gap-3">
            <img
              src="/src/assets/images/avatar_guru_smk_1796565770480.jpg"
              alt="Guru Mata Pelajaran"
              referrerPolicy="no-referrer"
              className="w-9 h-9 rounded-full object-cover border border-slate-200 shrink-0"
            />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-900 truncate">
                {teacherProfile?.fullName ?? 'Guru Pengelola SMK'}
              </p>
              <p className="text-[11px] text-slate-500 truncate">
                {activeYear
                  ? `Aktif: ${activeYear.label} (${activeYear.semester})`
                  : 'Tahun ajaran belum aktif'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleTeacherLogout}
            className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Keluar Sesi Guru</span>
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="no-print fixed inset-0 z-50 lg:hidden bg-slate-900/40 flex">
          <div className="w-72 bg-white h-full border-r border-slate-200 flex flex-col">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <span className="font-display font-bold text-base text-slate-900">
                SiNilai Nirkabel
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 text-slate-500 hover:text-slate-900 cursor-pointer"
                aria-label="Tutup menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      if (item.id !== 'nilai') setGradeSearchPreFill('');
                      setActiveTab(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg cursor-pointer ${
                      isActive
                        ? 'bg-teal-50 text-teal-800 border border-teal-200'
                        : 'text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-slate-200">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  handleTeacherLogout();
                }}
                className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Keluar Sesi Guru</span>
              </button>
            </div>
          </div>
          <div
            className="flex-1"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Top Bar Contract */}
        <header className="no-print sticky top-0 z-30 bg-white border-b border-slate-200 px-4 sm:px-8 py-3.5 flex items-center justify-between gap-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-lg cursor-pointer"
              aria-label="Buka menu navigasi"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="text-sm font-medium text-slate-500 truncate">
              <span>Evaluasi SMK</span>
              <span aria-hidden="true" className="mx-2 text-slate-300">
                /
              </span>
              <span className="text-slate-900 font-semibold">
                {currentNavMeta.label}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('quiz')}
              className="px-3.5 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Buka Quiz Siswa
            </button>
          </div>
        </header>

        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-8 py-6">
          {activeTab === 'dashboard' && (
            <DashboardMonitoringView
              token={teacherToken}
              academicYears={academicYears}
              selectedYearId={selectedYearId}
              onChangeYear={(id) => setSelectedYearId(id)}
              onNavigateToGrades={(nis) => {
                setGradeSearchPreFill(nis ?? '');
                setActiveTab('nilai');
              }}
              onNavigateToQuiz={() => setActiveTab('quiz')}
            />
          )}

          {activeTab === 'tahun-ajaran' && (
            <AcademicYearsView
              token={teacherToken}
              academicYears={academicYears}
              onRefresh={refreshTeacherData}
            />
          )}

          {activeTab === 'data-siswa' && (
            <StudentsView
              token={teacherToken}
              academicYears={academicYears}
              students={students}
              activeYearId={selectedYearId}
              onRefresh={refreshTeacherData}
            />
          )}

          {activeTab === 'akun-siswa' && (
            <StudentAccountsView
              token={teacherToken}
              students={students}
              accounts={accounts}
              onRefresh={refreshTeacherData}
            />
          )}

          {activeTab === 'akun-guru' && (
            <TeacherAccountsView
              token={teacherToken}
              teacherAccounts={teacherAccounts}
              currentTeacher={teacherProfile}
              onRefresh={refreshTeacherData}
            />
          )}

          {activeTab === 'nilai' && (
            <GradesFeedbackView
              token={teacherToken}
              academicYears={academicYears}
              selectedYearId={selectedYearId}
              onChangeYear={(id) => setSelectedYearId(id)}
              initialSearch={gradeSearchPreFill}
              onRefresh={refreshTeacherData}
            />
          )}

          {activeTab === 'quiz' && (
            <QuizPortalView
              studentToken={studentToken}
              onStudentLogin={(t) => setStudentToken(t)}
              onStudentLogout={() => setStudentToken(null)}
              onQuizCompleted={refreshTeacherData}
            />
          )}
        </main>
      </div>
    </div>
  );
}
