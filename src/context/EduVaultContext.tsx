import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  getRedirectResult,
  onAuthStateChanged,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut as firebaseSignOut,
  updateProfile as firebaseUpdateAuthProfile,
} from 'firebase/auth';
import {
  AI_SUGGESTED_PROMPTS,
  BRANCHES,
  DEMO_ACCOUNTS,
  PRACTICE_TESTS,
  PROJECT_CONTEXT,
  RESOURCE_CATEGORIES,
  SEED_ANNOUNCEMENTS,
  SEED_ASSIGNMENTS,
  SEED_RESOURCES,
  SEMESTERS,
  SUBJECTS,
} from '../data/seedData';
import { auth as firebaseAuth, googleProvider } from '../firebase/config';
import { testFirestoreConnection } from '../firebase/firestoreHelpers';
import {
  DEFAULT_AI_CONFIG,
  LegacyAdminEntry,
  addFacultyInviteByEmail,
  clearUserChatChannel,
  clearUserPersonalProgress,
  createAnnouncementRecord,
  createAssignmentRecord,
  createBranchRecord,
  createSubjectRecord,
  createTextOrCodeResource,
  deleteAnnouncementRecord,
  deleteAssignmentRecord,
  deleteAssignmentSubmissionRecord,
  deleteBranchRecord,
  deletePracticeTestRecord,
  deleteResourceRecord,
  deleteSubjectRecord,
  ensureUserProfile,
  grantFacultyAccessByUid,
  markAllNoticesRead,
  markNoticeRead,
  removeFacultyInviteByEmail,
  revokeLegacyFacultyAdmin,
  reviewAssignmentSubmissionRecord,
  saveChatMessageRecord,
  saveTestAttemptRecord,
  saveUserProgressRecord,
  seedInitialCatalogIfNeeded,
  setBookmarkState,
  setRegisteredUserRole,
  setUserAssignmentState,
  subscribeAdminDirectory,
  subscribeAllSubmissions,
  subscribeGlobalCatalog,
  subscribeStudentSubmissions,
  subscribeUserScopedData,
  updateAnnouncementRecord,
  updateAssignmentRecord,
  updateBranchRecord,
  updateGlobalSiteSettings,
  updateOwnUserProfile,
  updateResourceRecord,
  updateSubjectRecord,
  uploadAssignmentSubmissionPdf,
  uploadResourceWithFile,
} from '../services/firebaseCatalog';
import {
  AiConfig,
  AnnouncementItem,
  AppData,
  AppSettings,
  AppView,
  AssignmentItem,
  AssignmentStatus,
  AssignmentSubmission,
  AssignmentSubmissionStatus,
  AuthSession,
  BranchName,
  BranchRecord,
  ChatMessage,
  DashboardPage,
  FacultyInvite,
  NotificationItem,
  PracticeTest,
  ProjectContext,
  ResourceCategory,
  ResourceItem,
  SubjectInfo,
  TestAttempt,
  ToastMessage,
  UserProfileRecord,
  UserRole,
} from '../types/eduvault';

const DEFAULT_SETTINGS: AppSettings = {
  compactLayout: false,
  reducedMotion: false,
  themeMode: 'light',
  defaultResourceView: 'list',
};

const DEFAULT_AUTH: AuthSession = {
  isAuthenticated: false,
  uid: '',
  email: '',
  role: 'student',
  actualRole: 'student',
  identifier: '',
  displayName: '',
  branch: 'Computer Science',
  semester: 'Semester 1',
};

const STUDENT_PAGES: DashboardPage[] = [
  'overview',
  'resources',
  'papers',
  'labs',
  'assignments',
  'assistant',
  'tests',
  'progress',
  'announcements',
  'help',
  'settings',
];

const FACULTY_PAGES: DashboardPage[] = [
  'faculty',
  'faculty-labs',
  'help',
  'settings',
];

const ADMIN_PAGES: DashboardPage[] = [
  'admin',
  'help',
  'settings',
];

function sanitizePageForRole(page: DashboardPage, role: UserRole): DashboardPage {
  const allowed = role === 'admin' ? ADMIN_PAGES : role === 'faculty' ? FACULTY_PAGES : STUDENT_PAGES;
  if (allowed.includes(page)) return page;
  return role === 'admin' ? 'admin' : role === 'faculty' ? 'faculty' : 'overview';
}

function formatFirestoreErrorMessage(raw: string): string {
  try {
    const parsed = JSON.parse(raw) as { error?: string; path?: string; operationType?: string };
    if (parsed && typeof parsed.error === 'string') {
      const target = parsed.path ? ` (${parsed.path})` : '';
      return `${parsed.error}${target}`;
    }
  } catch {
    // Plain-text error message
  }
  return raw;
}

function getFirebaseAuthErrorCode(err: unknown): string {
  if (err && typeof err === 'object' && 'code' in err && typeof (err as { code: unknown }).code === 'string') {
    return (err as { code: string }).code;
  }
  const msg = err instanceof Error ? err.message : '';
  const match = msg.match(/\((auth\/[a-z0-9-]+)\)/i);
  return match ? match[1] : '';
}

function formatGoogleAuthError(err: unknown): { message: string; suggestRedirect: boolean } {
  const code = getFirebaseAuthErrorCode(err);
  switch (code) {
    case 'auth/popup-closed-by-user':
      return {
        message: 'Sign-in popup was closed before completing. Please try again.',
        suggestRedirect: false,
      };
    case 'auth/cancelled-popup-request':
      return {
        message: 'Another sign-in popup was already open. Please try again.',
        suggestRedirect: false,
      };
    case 'auth/popup-blocked':
      return {
        message:
          'Your browser blocked the Google sign-in popup. Allow popups for this site or use Redirect Sign-In below.',
        suggestRedirect: true,
      };
    case 'auth/unauthorized-domain':
      return {
        message: `This domain (${window.location.hostname}) is not authorized in Firebase Authentication. Add "${window.location.hostname}" under Firebase Console → Authentication → Settings → Authorized domains.`,
        suggestRedirect: false,
      };
    case 'auth/operation-not-allowed':
      return {
        message:
          'Google Sign-In is not enabled for this Firebase project. Enable it under Firebase Console → Authentication → Sign-in method.',
        suggestRedirect: false,
      };
    case 'auth/account-exists-with-different-credential':
      return {
        message:
          'An account already exists with this email using a different sign-in method. Try Email & Password sign-in instead.',
        suggestRedirect: false,
      };
    case 'auth/network-request-failed':
      return {
        message: 'Network error while reaching Google Sign-In. Check your internet connection and retry.',
        suggestRedirect: true,
      };
    case 'auth/internal-error':
      return {
        message:
          'Google Sign-In encountered an internal browser or iframe restriction. Try Redirect Sign-In or open this app in a standalone tab.',
        suggestRedirect: true,
      };
    default: {
      const msg = err instanceof Error ? err.message : 'Google Sign-In failed.';
      return {
        message: msg,
        suggestRedirect: /popup|cross-origin|opener|cookie|storage/i.test(msg),
      };
    }
  }
}

function formatEmailAuthError(err: unknown): string {
  const code = getFirebaseAuthErrorCode(err);
  switch (code) {
    case 'auth/operation-not-allowed':
      return 'Email/Password sign-in is not enabled in this Firebase project. Use Google Sign-In above, or enable Email/Password under Firebase Console → Authentication → Sign-in method.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Incorrect email or password. Please double-check and try again.';
    case 'auth/email-already-in-use':
      return 'An account already exists with this email. Switch to Sign In instead.';
    case 'auth/weak-password':
      return 'Password is too weak. Use at least 6 characters.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/too-many-requests':
      return 'Too many failed attempts. Please wait a few minutes before trying again.';
    case 'auth/network-request-failed':
      return 'Network error. Check your internet connection and try again.';
    case 'auth/unauthorized-domain':
      return `This domain (${window.location.hostname}) is not authorized in Firebase Authentication.`;
    default:
      return err instanceof Error ? err.message : 'Authentication failed.';
  }
}

interface UploadDocumentInput {
  file: File;
  title: string;
  branch: BranchName;
  academicYear: string;
  semester: ResourceItem['semester'];
  subjectCode: string;
  subjectName: string;
  category: ResourceCategory;
  description: string;
  onProgress: (pct: number) => void;
}

interface EduVaultContextValue {
  authReady: boolean;
  firestoreOffline: boolean;
  catalogSeeded: boolean;
  appData: AppData;
  appDataLoading: boolean;
  appDataError: string | null;
  clearAppDataError: () => void;
  appView: AppView;
  setAppView: (view: AppView) => void;
  activePage: DashboardPage;
  setActivePage: (page: DashboardPage) => void;
  auth: AuthSession;
  pendingEmailVerification: boolean;
  resendVerificationEmail: () => Promise<{ ok: boolean; error?: string }>;
  refreshEmailVerification: () => Promise<{ ok: boolean; verified: boolean; error?: string }>;
  signInWithGoogle: () => Promise<{ ok: boolean; error?: string; suggestRedirect?: boolean }>;
  signInWithGoogleRedirect: () => Promise<{ ok: boolean; error?: string }>;
  signInWithEmail: (
    email: string,
    password: string,
    mode: 'login' | 'register',
    displayName?: string,
    branch?: string,
    semester?: string,
  ) => Promise<{ ok: boolean; error?: string; needsVerification?: boolean }>;
  signOut: () => Promise<void>;
  switchPreviewRole: (role: UserRole) => void;
  updateUserProfile: (patch: {
    displayName: string;
    branch: string;
    semester: string;
    usn?: string;
  }) => Promise<void>;
  grantFacultyRole: (targetUid: string, email: string, displayName: string) => Promise<void>;
  initializeSampleCatalog: (force?: boolean) => Promise<boolean>;

  branchRecords: BranchRecord[];
  facultyInvites: FacultyInvite[];
  registeredUsers: UserProfileRecord[];
  legacyAdmins: LegacyAdminEntry[];
  addFacultyEmail: (email: string, displayName: string, department: string) => Promise<void>;
  removeFacultyEmail: (email: string) => Promise<void>;
  promoteUserToFaculty: (user: UserProfileRecord) => Promise<void>;
  revokeFacultyMember: (params: { uid?: string; email?: string; isLegacyAdmin?: boolean }) => Promise<void>;
  saveGlobalSettings: (ctx: ProjectContext, prompts: string[], aiConfig: AiConfig) => Promise<void>;
  saveAiConfig: (aiConfig: AiConfig) => Promise<void>;
  createBranch: (name: string, code?: string) => Promise<void>;
  updateBranch: (id: string, name: string, code: string) => Promise<void>;
  deleteBranch: (id: string) => Promise<void>;
  createSubject: (subject: Omit<SubjectInfo, 'id'>) => Promise<void>;
  updateSubject: (id: string, subject: Omit<SubjectInfo, 'id'>) => Promise<void>;
  deleteSubject: (id: string) => Promise<void>;
  deletePracticeTest: (id: string) => Promise<void>;

  allResources: ResourceItem[];
  addLocalResource: (resource: Omit<ResourceItem, 'id' | 'updatedAt'>) => Promise<void>;
  updateLocalResource: (id: string, patch: Partial<ResourceItem>) => Promise<void>;
  deleteResource: (resource: ResourceItem) => Promise<void>;
  uploadDocument: (input: UploadDocumentInput) => Promise<{ ok: boolean; error?: string }>;

  bookmarks: string[];
  toggleBookmark: (resourceId: string) => void;
  recentResourceIds: string[];
  markResourceAccessed: (resourceId: string) => void;

  assignments: AssignmentItem[];
  assignmentSubmissions: AssignmentSubmission[];
  updateAssignmentStatus: (id: string, status: AssignmentStatus) => void;
  submitAssignmentPdf: (
    assignment: AssignmentItem,
    file: File,
    note: string,
    onProgress: (pct: number) => void,
  ) => Promise<{ ok: boolean; error?: string }>;
  reviewAssignmentSubmission: (
    submissionId: string,
    status: AssignmentSubmissionStatus,
    facultyFeedback?: string,
  ) => Promise<void>;
  deleteAssignmentSubmission: (sub: AssignmentSubmission) => Promise<void>;
  addAssignment: (item: Omit<AssignmentItem, 'id'>) => Promise<void>;
  updateAssignment: (id: string, patch: Partial<AssignmentItem>) => Promise<void>;
  deleteAssignment: (id: string) => Promise<void>;

  announcements: AnnouncementItem[];
  markAnnouncementRead: (id: string) => void;
  markAllAnnouncementsRead: () => void;
  addAnnouncement: (item: Omit<AnnouncementItem, 'id' | 'publishedAt'>) => Promise<void>;
  updateAnnouncement: (id: string, patch: Partial<AnnouncementItem>) => Promise<void>;
  deleteAnnouncement: (id: string) => Promise<void>;

  testAttempts: TestAttempt[];
  recordTestAttempt: (attempt: TestAttempt) => Promise<void>;

  notifications: NotificationItem[];

  chatMessages: ChatMessage[];
  setChatMessages: React.Dispatch<React.SetStateAction<ChatMessage[]>>;
  persistChatMessage: (channel: 'student' | 'faculty', message: ChatMessage) => Promise<void>;
  clearChat: () => Promise<void>;

  facultyChatMessages: ChatMessage[];
  setFacultyChatMessages: React.Dispatch<React.SetStateAction<ChatMessage[]>>;
  clearFacultyChat: () => Promise<void>;

  chatDrawerOpen: boolean;
  setChatDrawerOpen: (open: boolean) => void;

  settings: AppSettings;
  resolvedTheme: 'light' | 'dark';
  updateSettings: (patch: Partial<AppSettings>) => void;
  clearAllLocalData: () => Promise<boolean>;

  previewResource: ResourceItem | null;
  setPreviewResource: (res: ResourceItem | null) => void;
  globalSearchQuery: string;
  setGlobalSearchQuery: (q: string) => void;

  toasts: ToastMessage[];
  addToast: (type: ToastMessage['type'], text: string) => void;
  dismissToast: (id: string) => void;
}

const EduVaultContext = createContext<EduVaultContextValue | null>(null);

export const EduVaultProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [authReady, setAuthReady] = useState(false);
  const [firestoreOffline, setFirestoreOffline] = useState(false);
  const [auth, setAuth] = useState<AuthSession>(DEFAULT_AUTH);
  const [appView, setAppView] = useState<AppView>('landing');
  const [activePage, setActivePageState] = useState<DashboardPage>('overview');

  const [catalogSeeded, setCatalogSeeded] = useState(false);
  const [appDataLoading, setAppDataLoading] = useState(false);
  const [appDataError, setAppDataError] = useState<string | null>(null);
  const [pendingEmailVerification, setPendingEmailVerification] = useState(false);
  const clearAppDataError = useCallback(() => setAppDataError(null), []);

  const [projectContext, setProjectContext] = useState<ProjectContext>(PROJECT_CONTEXT);
  const [aiConfig, setAiConfig] = useState<AiConfig>(DEFAULT_AI_CONFIG);
  const [suggestedPrompts, setSuggestedPrompts] = useState<string[]>(AI_SUGGESTED_PROMPTS);
  const [branches, setBranches] = useState<BranchName[]>(BRANCHES);
  const [branchRecords, setBranchRecords] = useState<BranchRecord[]>([]);
  const [subjects, setSubjects] = useState<SubjectInfo[]>(SUBJECTS);
  const [resources, setResources] = useState<ResourceItem[]>(SEED_RESOURCES);
  const [rawAssignments, setRawAssignments] = useState<Omit<AssignmentItem, 'status'>[]>(
    SEED_ASSIGNMENTS.map(({ status: _s, ...rest }) => rest),
  );
  const [rawAnnouncements, setRawAnnouncements] = useState<Omit<AnnouncementItem, 'isRead'>[]>(
    SEED_ANNOUNCEMENTS.map(({ isRead: _r, ...rest }) => rest),
  );
  const [practiceTests, setPracticeTests] = useState<PracticeTest[]>(PRACTICE_TESTS);

  const [facultyInvites, setFacultyInvites] = useState<FacultyInvite[]>([]);
  const [registeredUsers, setRegisteredUsers] = useState<UserProfileRecord[]>([]);
  const [legacyAdmins, setLegacyAdmins] = useState<LegacyAdminEntry[]>([]);

  const [bookmarks, setBookmarks] = useState<string[]>([]);
  const [assignmentStates, setAssignmentStates] = useState<Record<string, AssignmentStatus>>({});
  const [assignmentSubmissions, setAssignmentSubmissions] = useState<AssignmentSubmission[]>([]);
  const [readNoticeIds, setReadNoticeIds] = useState<Set<string>>(new Set());
  const [testAttempts, setTestAttempts] = useState<TestAttempt[]>([]);
  const [recentResourceIds, setRecentResourceIds] = useState<string[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [facultyChatMessages, setFacultyChatMessages] = useState<ChatMessage[]>([]);
  const [chatDrawerOpen, setChatDrawerOpen] = useState(false);

  const [settings, setSettings] = useState<AppSettings>(() => {
    try {
      const savedTheme = localStorage.getItem('eduvault_theme_mode');
      if (savedTheme === 'dark' || savedTheme === 'light' || savedTheme === 'system') {
        return { ...DEFAULT_SETTINGS, themeMode: savedTheme };
      }
    } catch {
      // Ignore storage access
    }
    return DEFAULT_SETTINGS;
  });

  const [osDark, setOsDark] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.matchMedia('(prefers-color-scheme: dark)').matches : false,
  );

  const [previewResource, setPreviewResource] = useState<ResourceItem | null>(null);
  const [globalSearchQuery, setGlobalSearchQuery] = useState('');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const recentResourceIdsRef = useRef<string[]>(recentResourceIds);
  const settingsRef = useRef<AppSettings>(settings);
  const catalogSeededRef = useRef<boolean>(catalogSeeded);
  useEffect(() => {
    recentResourceIdsRef.current = recentResourceIds;
  }, [recentResourceIds]);
  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);
  useEffect(() => {
    catalogSeededRef.current = catalogSeeded;
  }, [catalogSeeded]);

  const addToast = useCallback((type: ToastMessage['type'], text: string) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, type, text }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // OS dark mode listener
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    setOsDark(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setOsDark(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const resolvedTheme: 'light' | 'dark' =
    settings.themeMode === 'system' ? (osDark ? 'dark' : 'light') : settings.themeMode;

  useEffect(() => {
    if (resolvedTheme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    try {
      localStorage.setItem('eduvault_theme_mode', settings.themeMode);
    } catch {
      // Ignore
    }
  }, [resolvedTheme, settings.themeMode]);

  useEffect(() => {
    if (settings.reducedMotion) {
      document.documentElement.classList.add('reduced-motion');
    } else {
      document.documentElement.classList.remove('reduced-motion');
    }
  }, [settings.reducedMotion]);

  // Startup Firestore connectivity check
  useEffect(() => {
    void testFirestoreConnection().then((res) => {
      setFirestoreOffline(res.offline);
    });
  }, []);

  const setActivePage = useCallback(
    (page: DashboardPage) => {
      setActivePageState(sanitizePageForRole(page, auth.role));
    },
    [auth.role],
  );

  // Firebase Auth Gate
  const pendingRegRef = useRef<{ displayName?: string; branch?: string; semester?: string } | null>(null);

  // Complete any pending Google Sign-In redirect flow on mount
  useEffect(() => {
    void getRedirectResult(firebaseAuth).catch((err) => {
      const formatted = formatGoogleAuthError(err);
      setAppDataError(formatted.message);
    });
  }, []);

  const hydrateUserSession = useCallback(
    async (fbUser: import('firebase/auth').User) => {
      setAppDataLoading(true);
      setAppDataError(null);
      try {
        const regMeta = pendingRegRef.current;
        pendingRegRef.current = null;
        const profile = await ensureUserProfile(
          fbUser,
          regMeta?.branch || 'Computer Science',
          regMeta?.semester || 'Semester 1',
          regMeta?.displayName,
        );

        const isVerified = fbUser.emailVerified;
        setPendingEmailVerification(!isVerified);

        // Non-fatal catalog bootstrap restricted to Super Admin per Firestore rules
        if (profile.role === 'admin' && isVerified) {
          try {
            await seedInitialCatalogIfNeeded(fbUser.uid, false);
          } catch (seedErr) {
            console.warn('Initial catalog seeding skipped:', seedErr);
            addToast(
              'info',
              'Signed in as Admin. Use Admin Portal → Site Settings if you need to re-sync sample catalog data.',
            );
          }
        }

        const nextSession: AuthSession = {
          isAuthenticated: isVerified,
          uid: fbUser.uid,
          email: profile.email,
          role: profile.role,
          actualRole: profile.role,
          identifier: profile.usn || profile.email,
          displayName: profile.displayName,
          branch: profile.branch,
          semester: profile.semester,
          photoURL: fbUser.photoURL || undefined,
          emailVerified: isVerified,
        };
        setAuth(nextSession);

        if (isVerified) {
          setActivePageState(
            profile.role === 'admin' ? 'admin' : profile.role === 'faculty' ? 'faculty' : 'overview',
          );
          setAppView((prev) => (prev === 'auth' || prev === 'landing' ? 'workspace' : prev));
        } else {
          setAppView('auth');
        }
      } catch (err) {
        const msg = err instanceof Error ? formatFirestoreErrorMessage(err.message) : 'Unable to initialize user profile.';
        setAppDataError(msg);
      } finally {
        setAuthReady(true);
        setAppDataLoading(false);
      }
    },
    [addToast],
  );

  useEffect(() => {
    const unsub = onAuthStateChanged(firebaseAuth, async (fbUser) => {
      if (!fbUser) {
        setAuth(DEFAULT_AUTH);
        setPendingEmailVerification(false);
        setAuthReady(true);
        // Reset user-scoped state back to defaults
        setBookmarks([]);
        setAssignmentStates({});
        setReadNoticeIds(new Set());
        setTestAttempts([]);
        setRecentResourceIds([]);
        setNotifications([]);
        setChatMessages([]);
        setFacultyChatMessages([]);
        setAssignmentSubmissions([]);
        setFacultyInvites([]);
        setRegisteredUsers([]);
        setLegacyAdmins([]);
        setBranchRecords([]);
        setAiConfig(DEFAULT_AI_CONFIG);
        setResources(SEED_RESOURCES);
        setRawAssignments(SEED_ASSIGNMENTS.map(({ status: _s, ...rest }) => rest));
        setRawAnnouncements(SEED_ANNOUNCEMENTS.map(({ isRead: _r, ...rest }) => rest));
        setPracticeTests(PRACTICE_TESTS);
        setAppDataLoading(false);
        return;
      }
      await hydrateUserSession(fbUser);
    });
    return () => unsub();
  }, [hydrateUserSession]);

  // Real-time Firestore subscriptions (only when authReady && authenticated)
  useEffect(() => {
    if (!authReady || !auth.isAuthenticated || !auth.uid) return;

    const unsubGlobal = subscribeGlobalCatalog({
      onSettings: (ctx, prompts, seeded, nextAiConfig) => {
        setProjectContext(ctx);
        setSuggestedPrompts(prompts);
        setAiConfig(nextAiConfig);
        catalogSeededRef.current = seeded;
        setCatalogSeeded(seeded);
      },
      onBranches: (list, records) => {
        if (list.length > 0 || catalogSeededRef.current) setBranches(list);
        setBranchRecords(records);
      },
      onSubjects: (list) => {
        if (list.length > 0 || catalogSeededRef.current) setSubjects(list);
      },
      onResources: (list) => {
        if (list.length > 0 || catalogSeededRef.current) setResources(list);
      },
      onAssignments: (list) => {
        if (list.length > 0 || catalogSeededRef.current) setRawAssignments(list);
      },
      onAnnouncements: (list) => {
        if (list.length > 0 || catalogSeededRef.current) setRawAnnouncements(list);
      },
      onPracticeTests: (list) => {
        if (list.length > 0 || catalogSeededRef.current) setPracticeTests(list);
      },
      onError: (err) => {
        setAppDataError(formatFirestoreErrorMessage(err.message));
      },
    });

    const unsubUser = subscribeUserScopedData(auth.uid, {
      onBookmarks: setBookmarks,
      onAssignmentStates: setAssignmentStates,
      onReadNotices: setReadNoticeIds,
      onTestAttempts: setTestAttempts,
      onUserProgress: (data) => {
        setRecentResourceIds(data.recentResourceIds);
        setSettings((prev) => ({
          ...prev,
          ...data.settings,
        }));
      },
      onNotifications: setNotifications,
      onChatHistory: (studentMsgs, facultyMsgs) => {
        const mergeTransient = (prev: ChatMessage[], incoming: ChatMessage[]) => {
          const incomingIds = new Set(incoming.map((m) => m.id));
          const transient = prev.filter(
            (m) => (m.isPending || m.isError) && !incomingIds.has(m.id),
          );
          if (transient.length === 0) return incoming;
          return [...incoming, ...transient];
        };
        setChatMessages((prev) => mergeTransient(prev, studentMsgs));
        setFacultyChatMessages((prev) => mergeTransient(prev, facultyMsgs));
      },
      onError: (err) => {
        setAppDataError(formatFirestoreErrorMessage(err.message));
      },
    });

    return () => {
      unsubGlobal();
      unsubUser();
    };
  }, [authReady, auth.isAuthenticated, auth.uid]);

  // Super Admin directory subscription (faculty allowlist, users, legacy UID admins)
  useEffect(() => {
    if (!authReady || !auth.isAuthenticated || auth.actualRole !== 'admin') {
      setFacultyInvites([]);
      setRegisteredUsers([]);
      setLegacyAdmins([]);
      return;
    }

    const unsubAdmin = subscribeAdminDirectory({
      onFacultyInvites: setFacultyInvites,
      onUsers: setRegisteredUsers,
      onLegacyAdmins: setLegacyAdmins,
      onError: (err) => {
        setAppDataError(formatFirestoreErrorMessage(err.message));
      },
    });

    return () => unsubAdmin();
  }, [authReady, auth.isAuthenticated, auth.actualRole]);

  // Assignment PDF submissions subscription (faculty/admin receive all; students receive own)
  useEffect(() => {
    if (!authReady || !auth.isAuthenticated || !auth.uid) {
      setAssignmentSubmissions([]);
      return;
    }

    const onErr = (err: Error) => {
      setAppDataError(formatFirestoreErrorMessage(err.message));
    };

    if (auth.actualRole === 'faculty' || auth.actualRole === 'admin') {
      return subscribeAllSubmissions(setAssignmentSubmissions, onErr);
    }
    return subscribeStudentSubmissions(auth.uid, setAssignmentSubmissions, onErr);
  }, [authReady, auth.isAuthenticated, auth.uid, auth.actualRole]);

  const assignments: AssignmentItem[] = useMemo(() => {
    const submissionByAssignment = new Map<string, AssignmentSubmission>();
    assignmentSubmissions.forEach((sub) => {
      if (sub.studentUid === auth.uid) {
        submissionByAssignment.set(sub.assignmentId, sub);
      }
    });
    return rawAssignments.map((a) => {
      const sub = submissionByAssignment.get(a.id);
      const derivedStatus: AssignmentStatus =
        sub?.status === 'Completed'
          ? 'Completed'
          : sub?.status === 'Submitted' && (assignmentStates[a.id] || 'Pending') === 'Pending'
            ? 'In Progress'
            : assignmentStates[a.id] || 'Pending';
      return {
        ...a,
        status: derivedStatus,
      };
    });
  }, [rawAssignments, assignmentStates, assignmentSubmissions, auth.uid]);

  const announcements: AnnouncementItem[] = useMemo(
    () =>
      rawAnnouncements.map((a) => ({
        ...a,
        isRead: readNoticeIds.has(a.id),
      })),
    [rawAnnouncements, readNoticeIds],
  );

  const academicYears = useMemo(
    () =>
      Array.from(
        new Set(
          resources
            .map((r) => r.academicYear)
            .concat(['2026-27', '2025-26']),
        ),
      ),
    [resources],
  );

  const appData: AppData = useMemo(
    () => ({
      projectContext,
      aiConfig,
      branches,
      semesters: SEMESTERS,
      resourceCategories: RESOURCE_CATEGORIES,
      academicYears,
      subjects,
      resources,
      assignments,
      announcements,
      practiceTests,
      suggestedPrompts,
      demoAccounts: DEMO_ACCOUNTS,
    }),
    [
      projectContext,
      aiConfig,
      branches,
      academicYears,
      subjects,
      resources,
      assignments,
      announcements,
      practiceTests,
      suggestedPrompts,
    ],
  );

  const signInWithGoogle = useCallback(async () => {
    setAppDataError(null);
    try {
      await signInWithPopup(firebaseAuth, googleProvider);
      return { ok: true };
    } catch (err) {
      const formatted = formatGoogleAuthError(err);
      return {
        ok: false,
        error: formatted.message,
        suggestRedirect: formatted.suggestRedirect,
      };
    }
  }, []);

  const signInWithGoogleRedirect = useCallback(async () => {
    setAppDataError(null);
    try {
      await signInWithRedirect(firebaseAuth, googleProvider);
      return { ok: true };
    } catch (err) {
      const formatted = formatGoogleAuthError(err);
      return { ok: false, error: formatted.message };
    }
  }, []);

  const signInWithEmail = useCallback(
    async (
      email: string,
      password: string,
      mode: 'login' | 'register',
      displayName?: string,
      branch?: string,
      semester?: string,
    ) => {
      setAppDataError(null);
      try {
        if (mode === 'register') {
          pendingRegRef.current = { displayName, branch, semester };
          const cred = await createUserWithEmailAndPassword(firebaseAuth, email.trim(), password);
          if (displayName?.trim()) {
            await firebaseUpdateAuthProfile(cred.user, { displayName: displayName.trim() });
          }
          try {
            await sendEmailVerification(cred.user);
          } catch (verErr) {
            console.warn('Verification email could not be sent immediately:', verErr);
          }
          return { ok: true, needsVerification: !cred.user.emailVerified };
        }
        const cred = await signInWithEmailAndPassword(firebaseAuth, email.trim(), password);
        return { ok: true, needsVerification: !cred.user.emailVerified };
      } catch (err) {
        return { ok: false, error: formatEmailAuthError(err) };
      }
    },
    [],
  );

  const resendVerificationEmail = useCallback(async () => {
    const current = firebaseAuth.currentUser;
    if (!current) return { ok: false, error: 'No signed-in account found.' };
    try {
      await sendEmailVerification(current);
      addToast('success', `Verification email sent to ${current.email}.`);
      return { ok: true };
    } catch (err) {
      return { ok: false, error: formatEmailAuthError(err) };
    }
  }, [addToast]);

  const refreshEmailVerification = useCallback(async () => {
    const current = firebaseAuth.currentUser;
    if (!current) return { ok: false, verified: false, error: 'No signed-in account found.' };
    try {
      await current.reload();
      if (current.emailVerified) {
        await hydrateUserSession(current);
        return { ok: true, verified: true };
      }
      return {
        ok: true,
        verified: false,
        error: 'Email is not verified yet. Open the verification link in your inbox, then check again.',
      };
    } catch (err) {
      return { ok: false, verified: false, error: formatEmailAuthError(err) };
    }
  }, [hydrateUserSession]);

  const signOut = useCallback(async () => {
    await firebaseSignOut(firebaseAuth);
    setAppDataError(null);
    setPendingEmailVerification(false);
    setAppView('landing');
  }, []);

  const switchPreviewRole = useCallback(
    (_role: UserRole) => {
      // Strict role separation: each account stays locked to its verified role.
      const home: DashboardPage =
        auth.actualRole === 'admin' ? 'admin' : auth.actualRole === 'faculty' ? 'faculty' : 'overview';
      setAuth((prev) => ({ ...prev, role: prev.actualRole }));
      setActivePageState(home);
    },
    [auth.actualRole],
  );

  const updateUserProfile = useCallback(
    async (patch: { displayName: string; branch: string; semester: string; usn?: string }) => {
      if (!auth.uid) return;
      await updateOwnUserProfile(auth.uid, patch);
      setAuth((prev) => ({
        ...prev,
        displayName: patch.displayName,
        branch: patch.branch,
        semester: patch.semester,
        identifier: patch.usn || prev.email,
      }));
      addToast('success', 'Academic profile updated.');
    },
    [auth.uid, addToast],
  );

  const grantFacultyRole = useCallback(
    async (targetUid: string, email: string, displayName: string) => {
      if (!auth.uid || auth.actualRole !== 'admin') return;
      await grantFacultyAccessByUid(auth.uid, targetUid, email, displayName);
      addToast('success', `Granted Faculty access to ${displayName}.`);
    },
    [auth.uid, auth.actualRole, addToast],
  );

  const initializeSampleCatalog = useCallback(
    async (force = false) => {
      if (!auth.uid || auth.actualRole !== 'admin') return false;
      const seeded = await seedInitialCatalogIfNeeded(auth.uid, force);
      addToast('success', 'Sample RRCE academic catalog synced to Firestore.');
      return seeded;
    },
    [auth.uid, auth.actualRole, addToast],
  );

  const addFacultyEmail = useCallback(
    async (email: string, displayName: string, department: string) => {
      if (!auth.uid || auth.actualRole !== 'admin') return;
      await addFacultyInviteByEmail(auth.uid, email, displayName, department);
      const clean = email.trim().toLowerCase();
      const matchingUser = registeredUsers.find((u) => u.email.toLowerCase() === clean);
      if (matchingUser && matchingUser.role !== 'admin') {
        await setRegisteredUserRole(matchingUser.uid, 'faculty');
      }
      addToast('success', `Added ${clean} as approved faculty.`);
    },
    [auth.uid, auth.actualRole, registeredUsers, addToast],
  );

  const removeFacultyEmail = useCallback(
    async (email: string) => {
      if (auth.actualRole !== 'admin') return;
      const clean = email.trim().toLowerCase();
      await removeFacultyInviteByEmail(clean);
      const matchingUser = registeredUsers.find((u) => u.email.toLowerCase() === clean);
      if (matchingUser && matchingUser.role === 'faculty') {
        await setRegisteredUserRole(matchingUser.uid, 'student');
      }
      addToast('info', `Revoked faculty access for ${clean}.`);
    },
    [auth.actualRole, registeredUsers, addToast],
  );

  const promoteUserToFaculty = useCallback(
    async (user: UserProfileRecord) => {
      if (!auth.uid || auth.actualRole !== 'admin' || user.role === 'admin') return;
      await addFacultyInviteByEmail(
        auth.uid,
        user.email,
        user.displayName || 'Faculty Member',
        user.branch || 'Computer Science',
      );
      await setRegisteredUserRole(user.uid, 'faculty');
      addToast('success', `Promoted ${user.displayName || user.email} to Faculty.`);
    },
    [auth.uid, auth.actualRole, addToast],
  );

  const revokeFacultyMember = useCallback(
    async (params: { uid?: string; email?: string; isLegacyAdmin?: boolean }) => {
      if (auth.actualRole !== 'admin') return;
      const cleanEmail = params.email?.trim().toLowerCase();
      if (cleanEmail) {
        try {
          await removeFacultyInviteByEmail(cleanEmail);
        } catch {
          // May not exist in allowlist if legacy UID-only
        }
      }
      if (params.uid && params.isLegacyAdmin) {
        await revokeLegacyFacultyAdmin(params.uid);
      }
      if (params.uid) {
        const target = registeredUsers.find((u) => u.uid === params.uid);
        if (!target || target.role !== 'admin') {
          await setRegisteredUserRole(params.uid, 'student');
        }
      }
      addToast('info', `Faculty access revoked${cleanEmail ? ` for ${cleanEmail}` : ''}.`);
    },
    [auth.actualRole, registeredUsers, addToast],
  );

  const saveGlobalSettings = useCallback(
    async (ctx: ProjectContext, prompts: string[], nextAiConfig: AiConfig) => {
      if (!auth.uid || auth.actualRole !== 'admin') return;
      await updateGlobalSiteSettings(auth.uid, ctx, prompts, nextAiConfig, catalogSeededRef.current);
      setProjectContext(ctx);
      setSuggestedPrompts(prompts);
      setAiConfig(nextAiConfig);
      addToast('success', 'Site configuration saved across all users.');
    },
    [auth.uid, auth.actualRole, addToast],
  );

  const saveAiConfig = useCallback(
    async (nextAiConfig: AiConfig) => {
      if (!auth.uid || auth.actualRole !== 'admin') return;
      await updateGlobalSiteSettings(
        auth.uid,
        projectContext,
        suggestedPrompts,
        nextAiConfig,
        catalogSeededRef.current,
      );
      setAiConfig(nextAiConfig);
      addToast('success', 'AI model settings updated.');
    },
    [auth.uid, auth.actualRole, projectContext, suggestedPrompts, addToast],
  );

  const createBranch = useCallback(
    async (name: string, code?: string) => {
      if (!auth.uid || auth.actualRole !== 'admin') return;
      await createBranchRecord(auth.uid, name, code);
      addToast('success', `Branch "${name}" added.`);
    },
    [auth.uid, auth.actualRole, addToast],
  );

  const updateBranch = useCallback(
    async (id: string, name: string, code: string) => {
      if (auth.actualRole !== 'admin') return;
      await updateBranchRecord(id, name, code);
      addToast('success', `Branch "${name}" updated.`);
    },
    [auth.actualRole, addToast],
  );

  const deleteBranch = useCallback(
    async (id: string) => {
      if (auth.actualRole !== 'admin') return;
      await deleteBranchRecord(id);
      addToast('info', 'Branch removed.');
    },
    [auth.actualRole, addToast],
  );

  const createSubject = useCallback(
    async (subject: Omit<SubjectInfo, 'id'>) => {
      if (!auth.uid || auth.actualRole !== 'admin') return;
      await createSubjectRecord(auth.uid, subject);
      addToast('success', `Subject ${subject.code.toUpperCase()} added to syllabus.`);
    },
    [auth.uid, auth.actualRole, addToast],
  );

  const updateSubject = useCallback(
    async (id: string, subject: Omit<SubjectInfo, 'id'>) => {
      if (auth.actualRole !== 'admin') return;
      await updateSubjectRecord(id, subject);
      addToast('success', `Subject ${subject.code.toUpperCase()} updated.`);
    },
    [auth.actualRole, addToast],
  );

  const deleteSubject = useCallback(
    async (id: string) => {
      if (auth.actualRole !== 'admin') return;
      await deleteSubjectRecord(id);
      addToast('info', 'Subject removed from syllabus.');
    },
    [auth.actualRole, addToast],
  );

  const deletePracticeTest = useCallback(
    async (id: string) => {
      if (auth.actualRole !== 'admin') return;
      await deletePracticeTestRecord(id);
      addToast('info', 'Practice test deleted.');
    },
    [auth.actualRole, addToast],
  );

  const addLocalResource = useCallback(
    async (resource: Omit<ResourceItem, 'id' | 'updatedAt'>) => {
      if (!auth.uid) return;
      await createTextOrCodeResource(auth.uid, auth.displayName || 'Faculty', resource);
    },
    [auth.uid, auth.displayName],
  );

  const updateLocalResource = useCallback(async (id: string, patch: Partial<ResourceItem>) => {
    await updateResourceRecord(id, patch);
  }, []);

  const deleteResource = useCallback(
    async (resource: ResourceItem) => {
      await deleteResourceRecord(resource);
      setBookmarks((prev) => prev.filter((id) => id !== resource.id));
      setRecentResourceIds((prev) => prev.filter((id) => id !== resource.id));
    },
    [],
  );

  const uploadDocument = useCallback(
    async (input: UploadDocumentInput) => {
      if (!auth.uid) return { ok: false, error: 'You must be signed in to upload documents.' };
      return uploadResourceWithFile({
        ...input,
        uid: auth.uid,
        uploadedByName: auth.displayName || auth.email || 'Faculty',
      });
    },
    [auth.uid, auth.displayName, auth.email],
  );

  const toggleBookmark = useCallback(
    (resourceId: string) => {
      if (!auth.uid) return;
      const exists = bookmarks.includes(resourceId);
      setBookmarks((prev) =>
        exists ? prev.filter((id) => id !== resourceId) : [resourceId, ...prev],
      );
      setBookmarkState(auth.uid, resourceId, !exists)
        .then(() => {
          addToast('info', exists ? 'Removed from bookmarks.' : 'Resource bookmarked across devices.');
        })
        .catch((err) => {
          console.warn('Bookmark update failed:', err);
          setBookmarks((prev) =>
            exists ? (prev.includes(resourceId) ? prev : [resourceId, ...prev]) : prev.filter((id) => id !== resourceId),
          );
          addToast('error', 'Could not update bookmark in Cloud Firestore.');
        });
    },
    [auth.uid, bookmarks, addToast],
  );

  const markResourceAccessed = useCallback(
    (resourceId: string) => {
      if (!auth.uid) return;
      const next = [resourceId, ...recentResourceIdsRef.current.filter((id) => id !== resourceId)].slice(0, 8);
      recentResourceIdsRef.current = next;
      setRecentResourceIds(next);
      saveUserProgressRecord(auth.uid, next, settingsRef.current).catch((err) => {
        console.warn('Failed to save recent resource progress:', err);
      });
    },
    [auth.uid],
  );

  const updateAssignmentStatus = useCallback(
    (id: string, status: AssignmentStatus) => {
      if (!auth.uid) return;
      const prevStatus = assignmentStates[id];
      setAssignmentStates((prev) => ({ ...prev, [id]: status }));
      setUserAssignmentState(auth.uid, id, status)
        .then(() => {
          addToast('success', `Assignment marked as ${status}.`);
        })
        .catch((err) => {
          console.warn('Failed to update assignment state:', err);
          setAssignmentStates((prev) => {
            const copy = { ...prev };
            if (prevStatus) copy[id] = prevStatus;
            else delete copy[id];
            return copy;
          });
          addToast('error', 'Could not sync assignment status to Cloud Firestore.');
        });
    },
    [auth.uid, assignmentStates, addToast],
  );

  const submitAssignmentPdf = useCallback(
    async (
      assignment: AssignmentItem,
      file: File,
      note: string,
      onProgress: (pct: number) => void,
    ) => {
      if (!auth.uid) {
        return { ok: false, error: 'You must be signed in to submit an assignment.' };
      }
      const existing = assignmentSubmissions.find(
        (s) => s.assignmentId === assignment.id && s.studentUid === auth.uid,
      );
      return uploadAssignmentSubmissionPdf({
        assignment,
        studentUid: auth.uid,
        studentName: auth.displayName || auth.email || 'Student',
        studentEmail: auth.email || 'student@rrce.org',
        studentBranch: auth.branch || 'Computer Science',
        studentSemester: auth.semester || 'Semester 1',
        file,
        note,
        existingSubmission: existing,
        onProgress,
      });
    },
    [auth.uid, auth.displayName, auth.email, auth.branch, auth.semester, assignmentSubmissions],
  );

  const reviewAssignmentSubmission = useCallback(
    async (
      submissionId: string,
      status: AssignmentSubmissionStatus,
      facultyFeedback?: string,
    ) => {
      if (!auth.uid || (auth.actualRole !== 'faculty' && auth.actualRole !== 'admin')) {
        throw new Error('Only faculty or admin accounts can review student submissions.');
      }
      await reviewAssignmentSubmissionRecord({
        submissionId,
        reviewerUid: auth.uid,
        reviewerName: auth.displayName || auth.email || 'Faculty',
        status,
        facultyFeedback,
      });
      addToast(
        'success',
        status === 'Completed'
          ? 'Submission marked as Completed.'
          : 'Submission status set back to Submitted.',
      );
    },
    [auth.uid, auth.actualRole, auth.displayName, auth.email, addToast],
  );

  const deleteAssignmentSubmission = useCallback(
    async (sub: AssignmentSubmission) => {
      await deleteAssignmentSubmissionRecord(sub);
      addToast('info', 'Submission removed.');
    },
    [addToast],
  );

  const addAssignment = useCallback(
    async (item: Omit<AssignmentItem, 'id'>) => {
      if (!auth.uid) return;
      await createAssignmentRecord(auth.uid, item);
    },
    [auth.uid],
  );

  const updateAssignment = useCallback(async (id: string, patch: Partial<AssignmentItem>) => {
    await updateAssignmentRecord(id, patch);
  }, []);

  const deleteAssignment = useCallback(async (id: string) => {
    await deleteAssignmentRecord(id);
  }, []);

  const markAnnouncementRead = useCallback(
    (id: string) => {
      if (!auth.uid) return;
      setReadNoticeIds((prev) => new Set(prev).add(id));
      markNoticeRead(auth.uid, id).catch((err) => {
        console.warn('Failed to mark announcement as read:', err);
      });
    },
    [auth.uid],
  );

  const markAllAnnouncementsRead = useCallback(() => {
    if (!auth.uid) return;
    const ids = rawAnnouncements.map((a) => a.id);
    setReadNoticeIds(new Set(ids));
    markAllNoticesRead(auth.uid, ids).catch((err) => {
      console.warn('Failed to mark all announcements as read:', err);
    });
  }, [auth.uid, rawAnnouncements]);

  const addAnnouncement = useCallback(
    async (item: Omit<AnnouncementItem, 'id' | 'publishedAt'>) => {
      if (!auth.uid) return;
      await createAnnouncementRecord(auth.uid, item);
    },
    [auth.uid],
  );

  const updateAnnouncement = useCallback(async (id: string, patch: Partial<AnnouncementItem>) => {
    await updateAnnouncementRecord(id, patch);
  }, []);

  const deleteAnnouncement = useCallback(async (id: string) => {
    await deleteAnnouncementRecord(id);
  }, []);

  const recordTestAttempt = useCallback(
    async (attempt: TestAttempt) => {
      if (!auth.uid) return;
      await saveTestAttemptRecord(auth.uid, attempt);
      addToast('success', `Recorded test score: ${attempt.percentage}%`);
    },
    [auth.uid, addToast],
  );

  const persistChatMessage = useCallback(
    async (channel: 'student' | 'faculty', message: ChatMessage) => {
      if (!auth.uid) return;
      await saveChatMessageRecord(auth.uid, channel, message);
    },
    [auth.uid],
  );

  const clearChat = useCallback(async () => {
    setChatMessages([]);
    if (auth.uid) {
      await clearUserChatChannel(auth.uid, 'student');
    }
  }, [auth.uid]);

  const clearFacultyChat = useCallback(async () => {
    setFacultyChatMessages([]);
    if (auth.uid) {
      await clearUserChatChannel(auth.uid, 'faculty');
    }
  }, [auth.uid]);

  const updateSettings = useCallback(
    (patch: Partial<AppSettings>) => {
      const next = { ...settingsRef.current, ...patch };
      settingsRef.current = next;
      setSettings(next);
      if (auth.uid) {
        saveUserProgressRecord(auth.uid, recentResourceIdsRef.current, next).catch((err) => {
          console.warn('Failed to save workspace settings:', err);
        });
      }
    },
    [auth.uid],
  );

  const clearAllLocalData = useCallback(async () => {
    if (!auth.uid) return false;
    try {
      await clearUserPersonalProgress(auth.uid);
      if (auth.actualRole === 'admin') {
        await seedInitialCatalogIfNeeded(auth.uid, true);
      }
      settingsRef.current = DEFAULT_SETTINGS;
      setSettings(DEFAULT_SETTINGS);
      addToast('success', 'Your synced workspace data has been reset.');
      return true;
    } catch {
      addToast('error', 'Unable to reset synced progress.');
      return false;
    }
  }, [auth.uid, auth.actualRole, addToast]);

  return (
    <EduVaultContext.Provider
      value={{
        authReady,
        firestoreOffline,
        catalogSeeded,
        appData,
        appDataLoading,
        appDataError,
        clearAppDataError,
        appView,
        setAppView,
        activePage,
        setActivePage,
        auth,
        pendingEmailVerification,
        resendVerificationEmail,
        refreshEmailVerification,
        signInWithGoogle,
        signInWithGoogleRedirect,
        signInWithEmail,
        signOut,
        switchPreviewRole,
        updateUserProfile,
        grantFacultyRole,
        initializeSampleCatalog,
        branchRecords,
        facultyInvites,
        registeredUsers,
        legacyAdmins,
        addFacultyEmail,
        removeFacultyEmail,
        promoteUserToFaculty,
        revokeFacultyMember,
        saveGlobalSettings,
        saveAiConfig,
        createBranch,
        updateBranch,
        deleteBranch,
        createSubject,
        updateSubject,
        deleteSubject,
        deletePracticeTest,
        allResources: resources,
        addLocalResource,
        updateLocalResource,
        deleteResource,
        uploadDocument,
        bookmarks,
        toggleBookmark,
        recentResourceIds,
        markResourceAccessed,
        assignments,
        assignmentSubmissions,
        updateAssignmentStatus,
        submitAssignmentPdf,
        reviewAssignmentSubmission,
        deleteAssignmentSubmission,
        addAssignment,
        updateAssignment,
        deleteAssignment,
        announcements,
        markAnnouncementRead,
        markAllAnnouncementsRead,
        addAnnouncement,
        updateAnnouncement,
        deleteAnnouncement,
        testAttempts,
        recordTestAttempt,
        notifications,
        chatMessages,
        setChatMessages,
        persistChatMessage,
        clearChat,
        facultyChatMessages,
        setFacultyChatMessages,
        clearFacultyChat,
        chatDrawerOpen,
        setChatDrawerOpen,
        settings,
        resolvedTheme,
        updateSettings,
        clearAllLocalData,
        previewResource,
        setPreviewResource,
        globalSearchQuery,
        setGlobalSearchQuery,
        toasts,
        addToast,
        dismissToast,
      }}
    >
      {children}
    </EduVaultContext.Provider>
  );
};

export function useEduVault(): EduVaultContextValue {
  const ctx = useContext(EduVaultContext);
  if (!ctx) throw new Error('useEduVault must be used within EduVaultProvider');
  return ctx;
}
