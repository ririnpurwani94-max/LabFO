export type SemesterType = 'Ganjil' | 'Genap';

export type GenderType = 'Laki-laki' | 'Perempuan';

export interface AcademicYear {
  id: string;
  label: string;
  semester: SemesterType;
  kkm: number;
  isActive: boolean;
  createdAt: string;
}

export interface Student {
  id: string;
  nis: string;
  name: string;
  className: string;
  academicYearId: string;
  gender: GenderType;
  createdAt: string;
  updatedAt: string;
}

export interface StudentAccountView {
  id: string;
  nis: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  studentName: string | null;
  classNames: string[];
  academicYears: string[];
}

export interface TeacherAccountView {
  id: string;
  username: string;
  fullName: string;
  subject: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface TeacherSessionProfile {
  teacherId: string | null;
  username: string;
  fullName: string;
  subject: string;
}

export interface GradeRecord {
  id: string;
  studentId: string;
  academicYearId: string;
  subject: string;
  quizScore: number | null;
  practiceScore: number | null;
  assignmentScore: number | null;
  finalScore: number | null;
  feedback: string;
  quizAttemptCount: number;
  lastQuizAt: string | null;
  updatedAt: string;
}

export interface EnrichedGradeRow {
  student: Student;
  academicYear: AcademicYear;
  grade: GradeRecord;
  isPassed: boolean | null;
}

export interface QuizQuestionPublic {
  id: string;
  number: number;
  topic: string;
  question: string;
  options: string[];
}

export interface QuizReviewItem {
  questionId: string;
  number: number;
  topic: string;
  question: string;
  options: string[];
  selectedIndex: number | null;
  correctIndex: number;
  isCorrect: boolean;
  explanation: string;
}

export interface QuizAttemptSummary {
  id: string;
  nis: string;
  studentId: string;
  academicYearId: string;
  score: number;
  correctCount: number;
  totalQuestions: number;
  submittedAt: string;
}

export interface QuizSubmissionResponse {
  attempt: QuizAttemptSummary;
  kkm: number;
  passed: boolean;
  grade: GradeRecord;
  review: QuizReviewItem[];
}

export interface StudentSessionUser {
  nis: string;
  studentId: string;
  name: string;
  className: string;
  academicYearId: string;
  academicYearLabel: string;
  semester: SemesterType;
  kkm: number;
  enrollments: Array<{
    studentId: string;
    academicYearId: string;
    academicYearLabel: string;
    semester: SemesterType;
    className: string;
    isActiveYear: boolean;
  }>;
  latestGrade: GradeRecord | null;
}

export interface DashboardAnalytics {
  totalStudents: number;
  gradedCount: number;
  passedCount: number;
  remedialCount: number;
  ungradedCount: number;
  passRate: number;
  averageFinalScore: number;
  averageQuizScore: number;
  kkm: number;
  classBreakdown: Array<{
    className: string;
    totalStudents: number;
    gradedCount: number;
    passedCount: number;
    averageScore: number;
    passRate: number;
  }>;
  yearComparison: Array<{
    academicYearId: string;
    label: string;
    totalStudents: number;
    averageScore: number;
    passRate: number;
    kkm: number;
  }>;
  scoreDistribution: Array<{
    range: string;
    count: number;
  }>;
  needsAttention: Array<{
    student: Student;
    academicYear: AcademicYear;
    grade: GradeRecord;
  }>;
}
