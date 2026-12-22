export type UserRole = 'student' | 'faculty' | 'admin';

export type AppView = 'landing' | 'auth' | 'workspace';

export type ThemeMode = 'light' | 'dark' | 'system';

export type DashboardPage =
  | 'overview'
  | 'resources'
  | 'papers'
  | 'labs'
  | 'assignments'
  | 'assistant'
  | 'tests'
  | 'progress'
  | 'announcements'
  | 'faculty'
  | 'faculty-labs'
  | 'admin'
  | 'help'
  | 'settings';

export type CompilerLanguage = 'c' | 'cpp' | 'python';

export type BranchName =
  | 'Computer Science'
  | 'Electronics'
  | 'Mechanical'
  | 'Civil'
  | 'Information Science';

export type ResourceCategory =
  | 'Notes'
  | 'Previous Papers'
  | 'Model Papers'
  | 'Laboratory Programs'
  | 'Assignments'
  | 'Reference Materials';

export type AcademicYear = string;

export type SemesterName = 'Semester 1' | 'Semester 2' | 'Semester 3' | 'Semester 4';

export interface SubjectInfo {
  id?: string;
  code: string;
  name: string;
  semester: SemesterName;
  branches: BranchName[];
  credits: number;
}

export interface ProjectContext {
  productName: string;
  subtitle: string;
  institution: string;
  department: string;
  academicYear: string;
  cohort: string;
  courseTitle: string;
  courseCode: string;
  guide: string;
}

export interface DemoAccount {
  role: UserRole;
  identifier: string;
  password: string;
  displayName: string;
}

export interface AiConfig {
  defaultAiModel: GeminiChatModel;
  fastAiModel: 'gemini-3.5-flash-lite' | 'gemini-helium';
  aiEnabled: boolean;
}

export interface FacultyInvite {
  email: string;
  displayName: string;
  department: string;
  addedBy: string;
  updatedAt: string;
}

export interface BranchRecord {
  id: string;
  name: string;
  code: string;
}

export interface AppData {
  projectContext: ProjectContext;
  aiConfig: AiConfig;
  branches: BranchName[];
  semesters: SemesterName[];
  resourceCategories: ResourceCategory[];
  academicYears: AcademicYear[];
  subjects: SubjectInfo[];
  resources: ResourceItem[];
  assignments: AssignmentItem[];
  announcements: AnnouncementItem[];
  practiceTests: PracticeTest[];
  suggestedPrompts: string[];
  demoAccounts: DemoAccount[];
}

export type ConversionStatus = 'native-pdf' | 'converted' | 'original-only' | 'inline-text';

export interface ResourceItem {
  id: string;
  title: string;
  branch: BranchName;
  academicYear: AcademicYear;
  semester: SemesterName;
  subjectCode: string;
  subjectName: string;
  category: ResourceCategory;
  fileType: string;
  fileSizeBytes?: number;
  fileSizeLabel: string;
  originalFilename?: string;
  mimeType?: string;
  storagePath?: string;
  downloadUrl?: string;
  previewPdfStoragePath?: string;
  previewPdfUrl?: string;
  previewAvailable?: boolean;
  conversionStatus?: ConversionStatus;
  uploadedByUid?: string;
  uploadedBy: string;
  updatedAt: string;
  description: string;
  previewContent: string;
  codeSnippet?: string;
  codeLanguage?: string;
  isDemoSample?: boolean;
}

export type AssignmentStatus = 'Pending' | 'In Progress' | 'Completed';

export type AssignmentSubmissionStatus = 'Submitted' | 'Completed';

export interface AssignmentSubmission {
  id: string;
  assignmentId: string;
  assignmentTitle: string;
  subjectCode: string;
  studentUid: string;
  studentName: string;
  studentEmail: string;
  studentBranch: string;
  studentSemester: string;
  fileName: string;
  fileSizeBytes: number;
  fileSizeLabel: string;
  storagePath: string;
  downloadUrl: string;
  status: AssignmentSubmissionStatus;
  submittedNote?: string;
  facultyFeedback?: string;
  reviewedByUid?: string;
  reviewedByName?: string;
  submittedAt: string;
  updatedAt: string;
  completedAt?: string;
}

export interface AssignmentItem {
  id: string;
  title: string;
  subjectCode: string;
  subjectName: string;
  branch: BranchName;
  semester: SemesterName;
  dueDate: string;
  description: string;
  facultyName: string;
  status: AssignmentStatus;
  linkedResourceId?: string;
  isDemoSample?: boolean;
}

export type AnnouncementPriority = 'Urgent' | 'Important' | 'General';

export interface AnnouncementItem {
  id: string;
  title: string;
  subjectCode: string;
  subjectName: string;
  priority: AnnouncementPriority;
  publishedAt: string;
  author: string;
  content: string;
  isRead?: boolean;
  isDemoSample?: boolean;
}

export interface PracticeQuestion {
  id: string;
  prompt: string;
  options: string[];
  correctIndex: number;
  topic: string;
  explanation: string;
}

export interface PracticeTest {
  id: string;
  title: string;
  subjectCode: string;
  subjectName: string;
  semester: SemesterName;
  durationMinutes: number;
  description: string;
  questions: PracticeQuestion[];
}

export interface TopicBreakdown {
  topic: string;
  correct: number;
  total: number;
  accuracy: number;
}

export interface TestAttempt {
  id: string;
  testId: string;
  testTitle: string;
  subjectCode: string;
  subjectName: string;
  score: number;
  totalQuestions: number;
  percentage: number;
  durationSecondsUsed: number;
  completedAt: string;
  topicBreakdown: TopicBreakdown[];
}

export type GeminiChatModel =
  | 'gemini-4-hydrogen'
  | 'gemini-3.5-flash-lite'
  | 'gemini-helium'
  | 'gemini-4-neon'
  | 'gemini-4-carbon';

export type AssistantPersona =
  | 'student-tutor'
  | 'student-lab'
  | 'student-viva'
  | 'faculty-copilot';

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  model?: GeminiChatModel;
  persona?: AssistantPersona;
  isError?: boolean;
  isPending?: boolean;
  references?: string[];
  codeBlock?: {
    language: string;
    code: string;
  };
}

export interface AppSettings {
  compactLayout: boolean;
  reducedMotion: boolean;
  themeMode: ThemeMode;
  defaultResourceView: 'list' | 'grid';
}

export interface UserProfileRecord {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  branch: string;
  semester: string;
  usn?: string;
  emailVerified?: boolean;
}

export interface NotificationItem {
  id: string;
  userId: string;
  title: string;
  body: string;
  type: 'resource' | 'assignment' | 'announcement' | 'system';
  refId?: string;
  read: boolean;
  createdAtLabel: string;
}

export interface AuthSession {
  isAuthenticated: boolean;
  uid: string;
  email: string;
  role: UserRole;
  actualRole: UserRole;
  identifier: string;
  displayName: string;
  branch: string;
  semester: string;
  photoURL?: string;
  emailVerified?: boolean;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  text: string;
}
