import { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  deleteObject,
  getDownloadURL,
  ref as storageRef,
  uploadBytes,
  uploadBytesResumable,
} from 'firebase/storage';
import {
  AI_SUGGESTED_PROMPTS,
  BRANCHES,
  PRACTICE_TESTS,
  PROJECT_CONTEXT,
  SEED_ANNOUNCEMENTS,
  SEED_ASSIGNMENTS,
  SEED_RESOURCES,
  SEMESTERS,
  SUBJECTS,
} from '../data/seedData';
import { BOOTSTRAP_FACULTY_EMAIL, db, storage } from '../firebase/config';
import { handleFirestoreError, OperationType } from '../firebase/firestoreHelpers';
import {
  AiConfig,
  AnnouncementItem,
  AppSettings,
  AssignmentItem,
  AssignmentStatus,
  AssignmentSubmission,
  AssignmentSubmissionStatus,
  BranchName,
  BranchRecord,
  ChatMessage,
  ConversionStatus,
  FacultyInvite,
  GeminiChatModel,
  NotificationItem,
  PracticeTest,
  ProjectContext,
  ResourceCategory,
  ResourceItem,
  SemesterName,
  SubjectInfo,
  TestAttempt,
  UserProfileRecord,
  UserRole,
} from '../types/eduvault';

export const DEFAULT_AI_CONFIG: AiConfig = {
  defaultAiModel: 'gemini-4-hydrogen',
  fastAiModel: 'gemini-3.5-flash-lite',
  aiEnabled: true,
};

const VALID_DEFAULT_MODELS: GeminiChatModel[] = [
  'gemini-4-hydrogen',
  'gemini-3.5-flash-lite',
  'gemini-helium',
  'gemini-4-neon',
  'gemini-4-carbon',
];
const VALID_FAST_MODELS: Array<'gemini-3.5-flash-lite' | 'gemini-helium'> = [
  'gemini-3.5-flash-lite',
  'gemini-helium',
];

export function normalizeEmailKey(raw: string): string {
  return raw.trim().toLowerCase();
}

export function isValidEmailAddress(raw: string): boolean {
  const email = normalizeEmailKey(raw);
  return /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(email) && email.length <= 180;
}

export const MAX_UPLOAD_BYTES = 25 * 1024 * 1024; // 25 MB

export const ALLOWED_EXTENSIONS = new Set([
  '.pdf',
  '.doc',
  '.docx',
  '.ppt',
  '.pptx',
  '.txt',
  '.png',
  '.jpg',
  '.jpeg',
]);

export const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'text/plain',
  'image/png',
  'image/jpeg',
]);

export function validateSupportedFile(file: File): { ok: boolean; ext: string; error?: string } {
  const dotIdx = file.name.lastIndexOf('.');
  const ext = dotIdx >= 0 ? file.name.slice(dotIdx).toLowerCase() : '';
  if (!ALLOWED_EXTENSIONS.has(ext)) {
    return {
      ok: false,
      ext,
      error: `Unsupported file extension "${ext || 'none'}". Allowed: PDF, DOC, DOCX, PPT, PPTX, TXT, PNG, JPG, JPEG.`,
    };
  }
  if (file.type && !ALLOWED_MIME_TYPES.has(file.type)) {
    return {
      ok: false,
      ext,
      error: `Invalid MIME type "${file.type}". Please upload a genuine PDF, Office document, TXT, or PNG/JPG image.`,
    };
  }
  if (file.size <= 0) {
    return { ok: false, ext, error: 'Selected file is empty (0 bytes).' };
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return { ok: false, ext, error: 'File exceeds the 25 MB maximum upload limit.' };
  }
  return { ok: true, ext };
}

export function sanitizeId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120) || `id_${Date.now()}`;
}

export function sanitizeFilename(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 140) || 'document';
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function timestampToIsoDate(ts: unknown): string {
  if (ts instanceof Timestamp) {
    return ts.toDate().toISOString().slice(0, 10);
  }
  if (typeof ts === 'string' && ts.length >= 10) {
    return ts.slice(0, 10);
  }
  return new Date().toISOString().slice(0, 10);
}

function timestampToMillis(ts: unknown): number {
  if (ts instanceof Timestamp) {
    return ts.toMillis();
  }
  if (typeof ts === 'string') {
    const parsed = Date.parse(ts);
    return Number.isNaN(parsed) ? 0 : parsed;
  }
  return 0;
}

const BRANCH_CODE_MAP: Record<string, string> = {
  'Computer Science': 'CSE',
  Electronics: 'ECE',
  Mechanical: 'ME',
  Civil: 'CE',
  'Information Science': 'ISE',
};

function resolveBranchCode(name: string): string {
  const mapped = BRANCH_CODE_MAP[name];
  if (mapped && mapped.length >= 2) return mapped;
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w[0])
    .join('')
    .toUpperCase()
    .slice(0, 6);
  if (initials.length >= 2) return initials;
  return name.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 4).padEnd(2, 'X');
}

function ensureMinLen(val: string, fallback: string, minLen = 2, maxLen = 200): string {
  const clean = val.trim();
  const resolved = clean.length >= minLen ? clean : fallback;
  return resolved.slice(0, maxLen);
}

export async function ensureUserProfile(
  user: User,
  preferredBranch: string = 'Computer Science',
  preferredSemester: string = 'Semester 1',
  preferredDisplayName?: string,
): Promise<UserProfileRecord> {
  const uid = user.uid;
  const email = normalizeEmailKey(user.email || '');
  const isSuperAdmin = email === BOOTSTRAP_FACULTY_EMAIL.toLowerCase() && user.emailVerified;

  let isFaculty = isSuperAdmin;
  if (!isSuperAdmin && user.emailVerified && email && isValidEmailAddress(email)) {
    try {
      const inviteSnap = await getDoc(doc(db, 'facultyAllowlist', email));
      if (inviteSnap.exists()) {
        isFaculty = true;
      }
    } catch {
      // Non-fatal if allowlist entry doesn't exist
    }
  }

  const adminRef = doc(db, 'admins', uid);
  try {
    const adminSnap = await getDoc(adminRef);
    if (adminSnap.exists()) {
      isFaculty = true;
    } else if (isSuperAdmin) {
      await setDoc(adminRef, {
        uid,
        email: email || BOOTSTRAP_FACULTY_EMAIL.toLowerCase(),
        displayName: (preferredDisplayName?.trim() || user.displayName || 'Super Admin').slice(0, 120),
        grantedBy: 'bootstrap',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `admins/${uid}`);
  }

  const resolvedRole: UserRole = isSuperAdmin ? 'admin' : isFaculty ? 'faculty' : 'student';
  const resolvedDisplayName = (
    preferredDisplayName?.trim() ||
    user.displayName ||
    user.email?.split('@')[0] ||
    'EduVault Member'
  ).slice(0, 120);

  const userRef = doc(db, 'users', uid);
  try {
    const userSnap = await getDoc(userRef);
    if (userSnap.exists()) {
      const data = userSnap.data() as Partial<UserProfileRecord>;
      return {
        uid,
        email: data.email || user.email || '',
        displayName: data.displayName || resolvedDisplayName,
        role: resolvedRole,
        branch: data.branch || preferredBranch,
        semester: data.semester || preferredSemester,
        usn: data.usn || '',
        emailVerified: user.emailVerified,
      };
    }

    const newProfile: UserProfileRecord = {
      uid,
      email: user.email || `${uid}@eduvault.local`,
      displayName: resolvedDisplayName,
      role: resolvedRole,
      branch: preferredBranch,
      semester: preferredSemester,
      usn: resolvedRole === 'student' ? '1RR26CS042' : '',
      emailVerified: user.emailVerified,
    };

    // firestore.rules enforces isVerifiedUser() for creating users/{uid} and userProgress/{uid}.
    // Skip writes for unverified Email/Password accounts until they verify their email.
    if (user.emailVerified) {
      await setDoc(userRef, {
        uid: newProfile.uid,
        email: newProfile.email,
        displayName: newProfile.displayName,
        role: newProfile.role,
        branch: newProfile.branch,
        semester: newProfile.semester,
        usn: newProfile.usn,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      const progressRef = doc(db, 'userProgress', uid);
      const progressSnap = await getDoc(progressRef);
      if (!progressSnap.exists()) {
        await setDoc(progressRef, {
          userId: uid,
          recentResourceIds: [],
          compactLayout: false,
          reducedMotion: false,
          themeMode: 'light',
          defaultResourceView: 'list',
          updatedAt: serverTimestamp(),
        });
      }
    }

    return newProfile;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${uid}`);
  }
}

export async function updateOwnUserProfile(
  uid: string,
  patch: { displayName: string; branch: string; semester: string; usn?: string },
): Promise<void> {
  const userRef = doc(db, 'users', uid);
  try {
    await updateDoc(userRef, {
      displayName: patch.displayName.trim().slice(0, 120),
      branch: patch.branch.slice(0, 80),
      semester: patch.semester.slice(0, 40),
      usn: (patch.usn ?? '').trim().slice(0, 40),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function seedInitialCatalogIfNeeded(uid: string, force = false): Promise<boolean> {
  const settingsRef = doc(db, 'appSettings', 'global');
  try {
    if (!force) {
      const existing = await getDoc(settingsRef);
      if (existing.exists() && existing.data()?.seeded === true) {
        return false;
      }
    }

    const batch = writeBatch(db);

    batch.set(settingsRef, {
      ...PROJECT_CONTEXT,
      suggestedPrompts: AI_SUGGESTED_PROMPTS,
      defaultAiModel: DEFAULT_AI_CONFIG.defaultAiModel,
      fastAiModel: DEFAULT_AI_CONFIG.fastAiModel,
      aiEnabled: DEFAULT_AI_CONFIG.aiEnabled,
      seeded: true,
      updatedBy: uid,
      updatedAt: serverTimestamp(),
    });

    BRANCHES.forEach((name) => {
      const id = sanitizeId(`br-${name.toLowerCase()}`);
      const code = resolveBranchCode(name);
      batch.set(doc(db, 'branches', id), {
        name,
        code,
        createdBy: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });

    SUBJECTS.forEach((sub) => {
      const id = sanitizeId(`sub-${sub.code.toLowerCase()}`);
      batch.set(doc(db, 'subjects', id), {
        code: sub.code,
        name: sub.name,
        semester: sub.semester,
        branches: sub.branches,
        credits: sub.credits,
        createdBy: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });

    SEED_RESOURCES.forEach((res) => {
      const id = sanitizeId(res.id);
      const docData: Record<string, unknown> = {
        title: res.title,
        branch: res.branch,
        academicYear: res.academicYear,
        semester: res.semester,
        subjectCode: res.subjectCode,
        subjectName: res.subjectName,
        category: res.category,
        fileType: res.fileType,
        fileSizeLabel: res.fileSizeLabel,
        previewAvailable: Boolean(res.previewContent || res.codeSnippet),
        conversionStatus: 'inline-text' as ConversionStatus,
        uploadedByUid: uid,
        uploadedByName: res.uploadedBy,
        description: res.description,
        previewContent: res.previewContent,
        isDemoSample: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (res.codeSnippet) docData.codeSnippet = res.codeSnippet;
      if (res.codeLanguage) docData.codeLanguage = res.codeLanguage;
      batch.set(doc(db, 'resources', id), docData);
    });

    SEED_ASSIGNMENTS.forEach((asg) => {
      const id = sanitizeId(asg.id);
      const docData: Record<string, unknown> = {
        title: asg.title,
        subjectCode: asg.subjectCode,
        subjectName: asg.subjectName,
        branch: asg.branch,
        semester: asg.semester,
        dueDate: asg.dueDate,
        description: asg.description,
        facultyName: asg.facultyName,
        createdByUid: uid,
        isDemoSample: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (asg.linkedResourceId) docData.linkedResourceId = asg.linkedResourceId;
      batch.set(doc(db, 'assignments', id), docData);
    });

    SEED_ANNOUNCEMENTS.forEach((ann) => {
      const id = sanitizeId(ann.id);
      batch.set(doc(db, 'announcements', id), {
        title: ann.title,
        subjectCode: ann.subjectCode,
        subjectName: ann.subjectName,
        priority: ann.priority,
        publishedAt: ann.publishedAt,
        author: ann.author,
        content: ann.content,
        createdByUid: uid,
        isDemoSample: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });

    PRACTICE_TESTS.forEach((test) => {
      const id = sanitizeId(test.id);
      batch.set(doc(db, 'practiceTests', id), {
        title: test.title,
        subjectCode: test.subjectCode,
        subjectName: test.subjectName,
        semester: test.semester,
        durationMinutes: test.durationMinutes,
        description: test.description,
        questions: test.questions,
        createdByUid: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });

    await batch.commit();
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'appSettings/global');
  }
}

export function subscribeGlobalCatalog(
  callbacks: {
    onSettings: (ctx: ProjectContext, prompts: string[], seeded: boolean, aiConfig: AiConfig) => void;
    onBranches: (branches: BranchName[], branchRecords: BranchRecord[]) => void;
    onSubjects: (subjects: SubjectInfo[]) => void;
    onResources: (resources: ResourceItem[]) => void;
    onAssignments: (assignments: Omit<AssignmentItem, 'status'>[]) => void;
    onAnnouncements: (announcements: Omit<AnnouncementItem, 'isRead'>[]) => void;
    onPracticeTests: (tests: PracticeTest[]) => void;
    onError: (err: Error) => void;
  },
): () => void {
  const unsubs: Array<() => void> = [];

  unsubs.push(
    onSnapshot(
      doc(db, 'appSettings', 'global'),
      (snap) => {
        if (snap.exists()) {
          const d = snap.data();
          const defaultAiModel = VALID_DEFAULT_MODELS.includes(d.defaultAiModel as GeminiChatModel)
            ? (d.defaultAiModel as GeminiChatModel)
            : DEFAULT_AI_CONFIG.defaultAiModel;
          const fastAiModel = VALID_FAST_MODELS.includes(
            d.fastAiModel as 'gemini-3.5-flash-lite' | 'gemini-helium',
          )
            ? (d.fastAiModel as 'gemini-3.5-flash-lite' | 'gemini-helium')
            : DEFAULT_AI_CONFIG.fastAiModel;
          const aiEnabled = typeof d.aiEnabled === 'boolean' ? d.aiEnabled : true;
          callbacks.onSettings(
            {
              productName: String(d.productName || PROJECT_CONTEXT.productName),
              subtitle: String(d.subtitle || PROJECT_CONTEXT.subtitle),
              institution: String(d.institution || PROJECT_CONTEXT.institution),
              department: String(d.department || PROJECT_CONTEXT.department),
              academicYear: String(d.academicYear || PROJECT_CONTEXT.academicYear),
              cohort: String(d.cohort || PROJECT_CONTEXT.cohort),
              courseTitle: String(d.courseTitle || PROJECT_CONTEXT.courseTitle),
              courseCode: String(d.courseCode || PROJECT_CONTEXT.courseCode),
              guide: String(d.guide || PROJECT_CONTEXT.guide),
            },
            Array.isArray(d.suggestedPrompts) ? d.suggestedPrompts : AI_SUGGESTED_PROMPTS,
            Boolean(d.seeded),
            { defaultAiModel, fastAiModel, aiEnabled },
          );
        }
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.GET, 'appSettings/global');
        } catch (wrapped) {
          callbacks.onError(wrapped as Error);
        }
      },
    ),
  );

  unsubs.push(
    onSnapshot(
      query(collection(db, 'branches'), limit(30)),
      (snap) => {
        const records: BranchRecord[] = snap.docs
          .map((d) => ({
            id: d.id,
            name: String(d.data().name || ''),
            code: String(d.data().code || ''),
          }))
          .filter((r) => Boolean(r.name));
        const list = records.map((r) => r.name) as BranchName[];
        if (list.length > 0) callbacks.onBranches(list, records);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, 'branches');
        } catch (wrapped) {
          callbacks.onError(wrapped as Error);
        }
      },
    ),
  );

  unsubs.push(
    onSnapshot(
      query(collection(db, 'subjects'), limit(60)),
      (snap) => {
        const list: SubjectInfo[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            code: String(data.code || ''),
            name: String(data.name || ''),
            semester: (data.semester || 'Semester 1') as SemesterName,
            branches: Array.isArray(data.branches) ? (data.branches as BranchName[]) : [],
            credits: Number(data.credits || 3),
          };
        });
        if (list.length > 0) callbacks.onSubjects(list);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, 'subjects');
        } catch (wrapped) {
          callbacks.onError(wrapped as Error);
        }
      },
    ),
  );

  unsubs.push(
    onSnapshot(
      query(collection(db, 'resources'), orderBy('updatedAt', 'desc'), limit(150)),
      (snap) => {
        const list: ResourceItem[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            title: String(data.title || 'Untitled Resource'),
            branch: (data.branch || 'Computer Science') as BranchName,
            academicYear: String(data.academicYear || '2026-27'),
            semester: (data.semester || 'Semester 1') as SemesterName,
            subjectCode: String(data.subjectCode || ''),
            subjectName: String(data.subjectName || ''),
            category: (data.category || 'Notes') as ResourceCategory,
            fileType: String(data.fileType || 'PDF'),
            fileSizeBytes: typeof data.fileSizeBytes === 'number' ? data.fileSizeBytes : undefined,
            fileSizeLabel: String(data.fileSizeLabel || 'Unknown'),
            originalFilename: data.originalFilename ? String(data.originalFilename) : undefined,
            mimeType: data.mimeType ? String(data.mimeType) : undefined,
            storagePath: data.storagePath ? String(data.storagePath) : undefined,
            downloadUrl: data.downloadUrl ? String(data.downloadUrl) : undefined,
            previewPdfStoragePath: data.previewPdfStoragePath
              ? String(data.previewPdfStoragePath)
              : undefined,
            previewPdfUrl: data.previewPdfUrl ? String(data.previewPdfUrl) : undefined,
            previewAvailable: Boolean(data.previewAvailable),
            conversionStatus: (data.conversionStatus || 'inline-text') as ConversionStatus,
            uploadedByUid: data.uploadedByUid ? String(data.uploadedByUid) : undefined,
            uploadedBy: String(data.uploadedByName || 'Faculty'),
            updatedAt: timestampToIsoDate(data.updatedAt),
            description: String(data.description || ''),
            previewContent: String(data.previewContent || ''),
            codeSnippet: data.codeSnippet ? String(data.codeSnippet) : undefined,
            codeLanguage: data.codeLanguage ? String(data.codeLanguage) : undefined,
            isDemoSample: Boolean(data.isDemoSample),
          };
        });
        callbacks.onResources(list);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, 'resources');
        } catch (wrapped) {
          callbacks.onError(wrapped as Error);
        }
      },
    ),
  );

  unsubs.push(
    onSnapshot(
      query(collection(db, 'assignments'), orderBy('dueDate', 'asc'), limit(100)),
      (snap) => {
        const list = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            title: String(data.title || ''),
            subjectCode: String(data.subjectCode || ''),
            subjectName: String(data.subjectName || ''),
            branch: (data.branch || 'Computer Science') as BranchName,
            semester: (data.semester || 'Semester 1') as SemesterName,
            dueDate: String(data.dueDate || ''),
            description: String(data.description || ''),
            facultyName: String(data.facultyName || 'Faculty'),
            linkedResourceId: data.linkedResourceId ? String(data.linkedResourceId) : undefined,
            isDemoSample: Boolean(data.isDemoSample),
          };
        });
        callbacks.onAssignments(list);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, 'assignments');
        } catch (wrapped) {
          callbacks.onError(wrapped as Error);
        }
      },
    ),
  );

  unsubs.push(
    onSnapshot(
      query(collection(db, 'announcements'), orderBy('publishedAt', 'desc'), limit(100)),
      (snap) => {
        const list = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            title: String(data.title || ''),
            subjectCode: String(data.subjectCode || ''),
            subjectName: String(data.subjectName || ''),
            priority: (data.priority || 'General') as AnnouncementItem['priority'],
            publishedAt: String(data.publishedAt || ''),
            author: String(data.author || 'Faculty'),
            content: String(data.content || ''),
            isDemoSample: Boolean(data.isDemoSample),
          };
        });
        callbacks.onAnnouncements(list);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, 'announcements');
        } catch (wrapped) {
          callbacks.onError(wrapped as Error);
        }
      },
    ),
  );

  unsubs.push(
    onSnapshot(
      query(collection(db, 'practiceTests'), limit(40)),
      (snap) => {
        const list: PracticeTest[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            title: String(data.title || ''),
            subjectCode: String(data.subjectCode || ''),
            subjectName: String(data.subjectName || ''),
            semester: (data.semester || 'Semester 1') as SemesterName,
            durationMinutes: Number(data.durationMinutes || 10),
            description: String(data.description || ''),
            questions: Array.isArray(data.questions) ? data.questions : [],
          };
        });
        callbacks.onPracticeTests(list);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, 'practiceTests');
        } catch (wrapped) {
          callbacks.onError(wrapped as Error);
        }
      },
    ),
  );

  return () => {
    unsubs.forEach((fn) => fn());
  };
}

export function subscribeUserScopedData(
  uid: string,
  callbacks: {
    onBookmarks: (resourceIds: string[]) => void;
    onAssignmentStates: (states: Record<string, AssignmentStatus>) => void;
    onReadNotices: (readIds: Set<string>) => void;
    onTestAttempts: (attempts: TestAttempt[]) => void;
    onUserProgress: (data: {
      recentResourceIds: string[];
      settings: Partial<AppSettings>;
    }) => void;
    onNotifications: (items: NotificationItem[]) => void;
    onChatHistory: (studentMsgs: ChatMessage[], facultyMsgs: ChatMessage[]) => void;
    onError: (err: Error) => void;
  },
): () => void {
  const unsubs: Array<() => void> = [];

  unsubs.push(
    onSnapshot(
      query(collection(db, 'bookmarks'), where('userId', '==', uid), limit(100)),
      (snap) => {
        callbacks.onBookmarks(snap.docs.map((d) => String(d.data().resourceId || '')));
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, 'bookmarks');
        } catch (wrapped) {
          callbacks.onError(wrapped as Error);
        }
      },
    ),
  );

  unsubs.push(
    onSnapshot(
      query(collection(db, 'users', uid, 'assignmentStates'), where('userId', '==', uid), limit(100)),
      (snap) => {
        const states: Record<string, AssignmentStatus> = {};
        snap.docs.forEach((d) => {
          const data = d.data();
          if (data.assignmentId && data.status) {
            states[String(data.assignmentId)] = data.status as AssignmentStatus;
          }
        });
        callbacks.onAssignmentStates(states);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, `users/${uid}/assignmentStates`);
        } catch (wrapped) {
          callbacks.onError(wrapped as Error);
        }
      },
    ),
  );

  unsubs.push(
    onSnapshot(
      query(collection(db, 'users', uid, 'readNotices'), where('userId', '==', uid), limit(100)),
      (snap) => {
        const set = new Set<string>();
        snap.docs.forEach((d) => {
          const id = d.data().announcementId;
          if (id) set.add(String(id));
        });
        callbacks.onReadNotices(set);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, `users/${uid}/readNotices`);
        } catch (wrapped) {
          callbacks.onError(wrapped as Error);
        }
      },
    ),
  );

  unsubs.push(
    onSnapshot(
      query(
        collection(db, 'testAttempts'),
        where('userId', '==', uid),
        limit(50),
      ),
      (snap) => {
        const list = snap.docs
          .map((d) => {
            const data = d.data();
            return {
              createdMs: timestampToMillis(data.createdAt) || timestampToMillis(data.completedAt),
              item: {
                id: d.id,
                testId: String(data.testId || ''),
                testTitle: String(data.testTitle || ''),
                subjectCode: String(data.subjectCode || ''),
                subjectName: String(data.subjectName || ''),
                score: Number(data.score || 0),
                totalQuestions: Number(data.totalQuestions || 1),
                percentage: Number(data.percentage || 0),
                durationSecondsUsed: Number(data.durationSecondsUsed || 0),
                completedAt: String(data.completedAt || ''),
                topicBreakdown: Array.isArray(data.topicBreakdown) ? data.topicBreakdown : [],
              } as TestAttempt,
            };
          })
          .sort((a, b) => b.createdMs - a.createdMs)
          .map((entry) => entry.item);
        callbacks.onTestAttempts(list);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, 'testAttempts');
        } catch (wrapped) {
          callbacks.onError(wrapped as Error);
        }
      },
    ),
  );

  unsubs.push(
    onSnapshot(
      doc(db, 'userProgress', uid),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          callbacks.onUserProgress({
            recentResourceIds: Array.isArray(data.recentResourceIds)
              ? data.recentResourceIds.map(String)
              : [],
            settings: {
              compactLayout: Boolean(data.compactLayout),
              reducedMotion: Boolean(data.reducedMotion),
              themeMode:
                data.themeMode === 'dark' || data.themeMode === 'system' ? data.themeMode : 'light',
              defaultResourceView: data.defaultResourceView === 'grid' ? 'grid' : 'list',
            },
          });
        }
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.GET, `userProgress/${uid}`);
        } catch (wrapped) {
          callbacks.onError(wrapped as Error);
        }
      },
    ),
  );

  unsubs.push(
    onSnapshot(
      query(
        collection(db, 'notifications'),
        where('userId', '==', uid),
        limit(30),
      ),
      (snap) => {
        const list = snap.docs
          .map((d) => {
            const data = d.data();
            return {
              createdMs: timestampToMillis(data.createdAt),
              item: {
                id: d.id,
                userId: String(data.userId || uid),
                title: String(data.title || ''),
                body: String(data.body || ''),
                type: (data.type || 'system') as NotificationItem['type'],
                refId: data.refId ? String(data.refId) : undefined,
                read: Boolean(data.read),
                createdAtLabel: timestampToIsoDate(data.createdAt),
              } as NotificationItem,
            };
          })
          .sort((a, b) => b.createdMs - a.createdMs)
          .map((entry) => entry.item);
        callbacks.onNotifications(list);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, 'notifications');
        } catch (wrapped) {
          callbacks.onError(wrapped as Error);
        }
      },
    ),
  );

  unsubs.push(
    onSnapshot(
      query(
        collection(db, 'chatHistory'),
        where('userId', '==', uid),
        limit(80),
      ),
      (snap) => {
        const studentMsgs: ChatMessage[] = [];
        const facultyMsgs: ChatMessage[] = [];
        const sortedDocs = [...snap.docs].sort(
          (a, b) => timestampToMillis(a.data().createdAt) - timestampToMillis(b.data().createdAt),
        );
        sortedDocs.forEach((d) => {
          const data = d.data();
          const msg: ChatMessage = {
            id: d.id,
            role: data.role === 'assistant' ? 'assistant' : 'user',
            content: String(data.content || ''),
            timestamp: String(data.timestampLabel || ''),
            persona: data.persona,
            model: data.model,
          };
          if (data.channel === 'faculty') facultyMsgs.push(msg);
          else studentMsgs.push(msg);
        });
        callbacks.onChatHistory(studentMsgs, facultyMsgs);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, 'chatHistory');
        } catch (wrapped) {
          callbacks.onError(wrapped as Error);
        }
      },
    ),
  );

  return () => {
    unsubs.forEach((fn) => fn());
  };
}

export async function uploadResourceWithFile(params: {
  file: File;
  uid: string;
  uploadedByName: string;
  title: string;
  branch: BranchName;
  academicYear: string;
  semester: SemesterName;
  subjectCode: string;
  subjectName: string;
  category: ResourceCategory;
  description: string;
  onProgress: (pct: number) => void;
}): Promise<{ ok: boolean; resourceId?: string; error?: string }> {
  const validation = validateSupportedFile(params.file);
  if (!validation.ok) {
    return { ok: false, error: validation.error };
  }

  const resourceId = sanitizeId(`res-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`);
  const safeOriginal = sanitizeFilename(params.file.name);
  const filePath = `resources/${resourceId}/${safeOriginal}`;
  const fileRef = storageRef(storage, filePath);
  const EXT_MIME_MAP: Record<string, string> = {
    '.pdf': 'application/pdf',
    '.doc': 'application/msword',
    '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    '.ppt': 'application/vnd.ms-powerpoint',
    '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    '.txt': 'text/plain',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
  };
  const browserMime = params.file.type && params.file.type !== 'application/octet-stream' ? params.file.type : '';
  const mimeType = browserMime || EXT_MIME_MAP[validation.ext] || 'application/octet-stream';

  try {
    await new Promise<void>((resolve, reject) => {
      const task = uploadBytesResumable(fileRef, params.file, {
        contentType: mimeType,
        customMetadata: {
          originalFilename: safeOriginal,
          uploadedByUid: params.uid,
        },
      });
      task.on(
        'state_changed',
        (snap) => {
          const pct = snap.totalBytes > 0 ? Math.round((snap.bytesTransferred / snap.totalBytes) * 85) : 10;
          params.onProgress(pct);
        },
        (err) => reject(err),
        () => resolve(),
      );
    });

    const downloadUrl = await getDownloadURL(fileRef);
    params.onProgress(90);

    let conversionStatus: ConversionStatus = 'original-only';
    let previewPdfStoragePath: string | undefined;
    let previewPdfUrl: string | undefined;
    let previewAvailable = false;
    let previewContent = `Uploaded document "${params.file.name}" (${formatBytes(params.file.size)}).`;

    if (validation.ext === '.pdf') {
      conversionStatus = 'native-pdf';
      previewPdfStoragePath = filePath;
      previewPdfUrl = downloadUrl;
      previewAvailable = true;
    } else if (['.png', '.jpg', '.jpeg'].includes(validation.ext)) {
      previewAvailable = true;
      previewContent = `Image asset "${params.file.name}" (${formatBytes(params.file.size)}).`;
    } else if (validation.ext === '.txt') {
      previewAvailable = true;
      try {
        const text = await params.file.text();
        previewContent = text.slice(0, 15000);
      } catch {
        previewContent = `Text file "${params.file.name}" uploaded. Preview inline or download as PDF.`;
      }
    } else if (['.doc', '.docx', '.ppt', '.pptx'].includes(validation.ext)) {
      previewAvailable = true;
      // Attempt stateless server-side Office -> PDF conversion while keeping original untouched
      try {
        const fd = new FormData();
        fd.append('file', params.file);
        const convRes = await fetch('/api/convert-pdf', { method: 'POST', body: fd });
        if (convRes.ok && convRes.headers.get('content-type')?.includes('application/pdf')) {
          const pdfBlob = await convRes.blob();
          const pdfName = `${safeOriginal.replace(/\.[^.]+$/, '')}.pdf`;
          const previewPath = `previews/${resourceId}/${pdfName}`;
          const prevRef = storageRef(storage, previewPath);
          await uploadBytes(prevRef, pdfBlob, { contentType: 'application/pdf' });
          previewPdfUrl = await getDownloadURL(prevRef);
          previewPdfStoragePath = previewPath;
          conversionStatus = 'converted';
        } else {
          previewContent = `Uploaded "${params.file.name}" (${validation.ext.toUpperCase()}). Open Preview to view inside EduVault, or use Download PDF to export a PDF copy.`;
        }
      } catch {
        previewContent = `Uploaded "${params.file.name}". Open Preview to view inside EduVault, or use Download PDF to export a PDF copy.`;
      }
    }

    const docPayload: Record<string, unknown> = {
      title: params.title.trim().slice(0, 220),
      branch: params.branch,
      academicYear: params.academicYear,
      semester: params.semester,
      subjectCode: params.subjectCode,
      subjectName: params.subjectName,
      category: params.category,
      fileType: validation.ext.replace('.', '').toUpperCase() || 'FILE',
      fileSizeBytes: params.file.size,
      fileSizeLabel: formatBytes(params.file.size),
      originalFilename: safeOriginal.slice(0, 200),
      mimeType: mimeType.slice(0, 120),
      storagePath: filePath,
      downloadUrl,
      previewAvailable,
      conversionStatus,
      uploadedByUid: params.uid,
      uploadedByName: params.uploadedByName.slice(0, 120),
      description: (params.description.trim() || `Uploaded ${params.file.name}`).slice(0, 2000),
      previewContent: previewContent.slice(0, 16000),
      isDemoSample: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (previewPdfStoragePath) docPayload.previewPdfStoragePath = previewPdfStoragePath;
    if (previewPdfUrl) docPayload.previewPdfUrl = previewPdfUrl;

    await setDoc(doc(db, 'resources', resourceId), docPayload);
    params.onProgress(100);
    return { ok: true, resourceId };
  } catch (err) {
    const raw = err instanceof Error ? err.message : 'Upload failed.';
    if (raw.includes('storage/unauthorized') || raw.includes('storage/bucket-not-found') || raw.includes('storage/unknown')) {
      return {
        ok: false,
        error:
          'Firebase Storage is not enabled or rejected this upload. Enable Firebase Storage in the Firebase Console and deploy storage.rules.',
      };
    }
    return { ok: false, error: raw };
  }
}

export async function createTextOrCodeResource(
  uid: string,
  uploadedByName: string,
  resource: Omit<ResourceItem, 'id' | 'updatedAt' | 'uploadedBy'>,
): Promise<string> {
  const resourceId = sanitizeId(`res-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`);
  const docPayload: Record<string, unknown> = {
    title: resource.title.trim().slice(0, 220),
    branch: resource.branch,
    academicYear: resource.academicYear,
    semester: resource.semester,
    subjectCode: resource.subjectCode,
    subjectName: resource.subjectName,
    category: resource.category,
    fileType: resource.fileType.slice(0, 32),
    fileSizeLabel: resource.fileSizeLabel.slice(0, 32),
    previewAvailable: true,
    conversionStatus: 'inline-text' as ConversionStatus,
    uploadedByUid: uid,
    uploadedByName: uploadedByName.slice(0, 120),
    description: resource.description.slice(0, 2000),
    previewContent: resource.previewContent.slice(0, 16000),
    isDemoSample: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (resource.codeSnippet) docPayload.codeSnippet = resource.codeSnippet.slice(0, 24000);
  if (resource.codeLanguage) docPayload.codeLanguage = resource.codeLanguage.slice(0, 20);

  try {
    await setDoc(doc(db, 'resources', resourceId), docPayload);
    return resourceId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `resources/${resourceId}`);
  }
}

export async function updateResourceRecord(
  id: string,
  patch: Partial<ResourceItem>,
): Promise<void> {
  const updateData: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  const allowedKeys: Array<keyof ResourceItem> = [
    'title',
    'branch',
    'academicYear',
    'semester',
    'subjectCode',
    'subjectName',
    'category',
    'description',
    'previewContent',
    'codeSnippet',
    'codeLanguage',
  ];
  allowedKeys.forEach((k) => {
    if (patch[k] !== undefined) {
      updateData[k] = patch[k];
    }
  });
  try {
    await updateDoc(doc(db, 'resources', id), updateData);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `resources/${id}`);
  }
}

export async function deleteResourceRecord(resource: ResourceItem): Promise<void> {
  try {
    await deleteDoc(doc(db, 'resources', resource.id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `resources/${resource.id}`);
  }
  const pathsToDelete = [resource.storagePath, resource.previewPdfStoragePath].filter(
    (p): p is string => Boolean(p),
  );
  for (const p of pathsToDelete) {
    try {
      await deleteObject(storageRef(storage, p));
    } catch {
      // Ignore missing Storage object
    }
  }
}

export async function setBookmarkState(uid: string, resourceId: string, active: boolean): Promise<void> {
  const bookmarkId = sanitizeId(`${uid}_${resourceId}`);
  const ref = doc(db, 'bookmarks', bookmarkId);
  try {
    if (active) {
      await setDoc(ref, {
        userId: uid,
        resourceId,
        createdAt: serverTimestamp(),
      });
    } else {
      await deleteDoc(ref);
    }
  } catch (err) {
    handleFirestoreError(err, active ? OperationType.CREATE : OperationType.DELETE, `bookmarks/${bookmarkId}`);
  }
}

export async function setUserAssignmentState(
  uid: string,
  assignmentId: string,
  status: AssignmentStatus,
): Promise<void> {
  const ref = doc(db, 'users', uid, 'assignmentStates', assignmentId);
  try {
    await setDoc(ref, {
      userId: uid,
      assignmentId,
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${uid}/assignmentStates/${assignmentId}`);
  }
}

export async function createAssignmentRecord(
  uid: string,
  item: Omit<AssignmentItem, 'id' | 'status'>,
): Promise<string> {
  const id = sanitizeId(`asg-${Date.now()}`);
  const fallbackDueDate = new Date(Date.now() + 7 * 86400_000).toISOString().slice(0, 10);
  const dueDate = item.dueDate && item.dueDate.trim().length >= 4 ? item.dueDate.trim().slice(0, 32) : fallbackDueDate;
  const payload: Record<string, unknown> = {
    title: ensureMinLen(item.title, 'Untitled Assignment', 2, 200),
    subjectCode: ensureMinLen(item.subjectCode, 'GEN', 2, 20),
    subjectName: ensureMinLen(item.subjectName, 'General', 2, 120),
    branch: item.branch,
    semester: item.semester,
    dueDate,
    description: item.description.slice(0, 2000),
    facultyName: ensureMinLen(item.facultyName, 'Faculty', 1, 120),
    createdByUid: uid,
    isDemoSample: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (item.linkedResourceId) payload.linkedResourceId = item.linkedResourceId;
  try {
    await setDoc(doc(db, 'assignments', id), payload);
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `assignments/${id}`);
  }
}

export async function updateAssignmentRecord(
  id: string,
  patch: Partial<AssignmentItem>,
): Promise<void> {
  const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
  (['title', 'subjectCode', 'subjectName', 'branch', 'semester', 'dueDate', 'description', 'facultyName', 'linkedResourceId'] as const).forEach(
    (k) => {
      if (patch[k] !== undefined) {
        if (k === 'dueDate' && String(patch[k]).trim().length < 4) return;
        payload[k] = patch[k];
      }
    },
  );
  try {
    await updateDoc(doc(db, 'assignments', id), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `assignments/${id}`);
  }
}

export async function deleteAssignmentRecord(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'assignments', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `assignments/${id}`);
  }
}

export function sanitizePdfFilename(rawName: string): string {
  const withoutExt = rawName.replace(/\.[^.]+$/, '');
  const safeBase = withoutExt.replace(/[^a-zA-Z0-9._-]/g, '_').replace(/^_+|_+$/g, '').slice(0, 120);
  return `${safeBase || 'assignment_submission'}.pdf`;
}

export async function validatePdfSubmissionFile(file: File): Promise<{ ok: boolean; error?: string }> {
  const ext = file.name.includes('.') ? file.name.slice(file.name.lastIndexOf('.')).toLowerCase() : '';
  if (ext !== '.pdf') {
    return { ok: false, error: 'Only PDF (.pdf) files are accepted for assignment submissions.' };
  }
  if (file.type && file.type !== 'application/pdf' && file.type !== 'application/octet-stream') {
    return { ok: false, error: 'Selected file must be a valid PDF document (application/pdf).' };
  }
  if (file.size <= 0) {
    return { ok: false, error: 'Selected PDF file is empty (0 bytes).' };
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return { ok: false, error: 'PDF file exceeds the 25 MB maximum upload limit.' };
  }
  try {
    const headerBuf = await file.slice(0, 5).arrayBuffer();
    const header = new TextDecoder('ascii').decode(headerBuf);
    if (!header.startsWith('%PDF-')) {
      return { ok: false, error: 'This file is not a valid PDF document. Please export or scan your work as a real PDF.' };
    }
  } catch {
    // Allow fallback if File.slice is restricted
  }
  return { ok: true };
}

export function submissionToResourceItem(sub: AssignmentSubmission): ResourceItem {
  return {
    id: `sub-preview-${sub.id}`,
    title: `${sub.assignmentTitle} — ${sub.studentName}`,
    branch: (sub.studentBranch || 'Computer Science') as BranchName,
    academicYear: PROJECT_CONTEXT.academicYear,
    semester: (sub.studentSemester || 'Semester 1') as SemesterName,
    subjectCode: sub.subjectCode,
    subjectName: sub.assignmentTitle,
    category: 'Assignments',
    fileType: 'PDF',
    fileSizeBytes: sub.fileSizeBytes,
    fileSizeLabel: sub.fileSizeLabel,
    originalFilename: sub.fileName,
    mimeType: 'application/pdf',
    storagePath: sub.storagePath,
    downloadUrl: sub.downloadUrl,
    previewPdfStoragePath: sub.storagePath,
    previewPdfUrl: sub.downloadUrl,
    previewAvailable: true,
    conversionStatus: 'native-pdf',
    uploadedByUid: sub.studentUid,
    uploadedBy: `${sub.studentName} (${sub.studentEmail})`,
    updatedAt: sub.submittedAt,
    description: sub.submittedNote || `PDF assignment submission by ${sub.studentName}.`,
    previewContent: `Submitted PDF: ${sub.fileName} (${sub.fileSizeLabel})`,
    isDemoSample: false,
  };
}

function mapSubmissionDoc(id: string, data: Record<string, unknown>): AssignmentSubmission {
  const status: AssignmentSubmissionStatus = data.status === 'Completed' ? 'Completed' : 'Submitted';
  return {
    id,
    assignmentId: String(data.assignmentId || ''),
    assignmentTitle: String(data.assignmentTitle || 'Assignment'),
    subjectCode: String(data.subjectCode || 'GEN'),
    studentUid: String(data.studentUid || ''),
    studentName: String(data.studentName || 'Student'),
    studentEmail: String(data.studentEmail || ''),
    studentBranch: String(data.studentBranch || 'Computer Science'),
    studentSemester: String(data.studentSemester || 'Semester 1'),
    fileName: String(data.fileName || 'submission.pdf'),
    fileSizeBytes: Number(data.fileSizeBytes || 0),
    fileSizeLabel: String(data.fileSizeLabel || 'Unknown'),
    storagePath: String(data.storagePath || ''),
    downloadUrl: String(data.downloadUrl || ''),
    status,
    submittedNote: typeof data.submittedNote === 'string' && data.submittedNote.trim() ? data.submittedNote : undefined,
    facultyFeedback: typeof data.facultyFeedback === 'string' && data.facultyFeedback.trim() ? data.facultyFeedback : undefined,
    reviewedByUid: typeof data.reviewedByUid === 'string' && data.reviewedByUid ? data.reviewedByUid : undefined,
    reviewedByName: typeof data.reviewedByName === 'string' && data.reviewedByName ? data.reviewedByName : undefined,
    submittedAt: timestampToIsoDate(data.submittedAt),
    updatedAt: timestampToIsoDate(data.updatedAt),
    completedAt: data.completedAt ? timestampToIsoDate(data.completedAt) : undefined,
  };
}

export function subscribeStudentSubmissions(
  uid: string,
  onList: (items: AssignmentSubmission[]) => void,
  onError: (err: Error) => void,
): () => void {
  return onSnapshot(
    query(collection(db, 'assignmentSubmissions'), where('studentUid', '==', uid), limit(100)),
    (snap) => {
      const list = snap.docs
        .map((d) => ({
          ms: timestampToMillis(d.data().updatedAt),
          item: mapSubmissionDoc(d.id, d.data() as Record<string, unknown>),
        }))
        .sort((a, b) => b.ms - a.ms)
        .map((entry) => entry.item);
      onList(list);
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, 'assignmentSubmissions');
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    },
  );
}

export function subscribeAllSubmissions(
  onList: (items: AssignmentSubmission[]) => void,
  onError: (err: Error) => void,
): () => void {
  return onSnapshot(
    query(collection(db, 'assignmentSubmissions'), limit(200)),
    (snap) => {
      const list = snap.docs
        .map((d) => ({
          ms: timestampToMillis(d.data().updatedAt),
          item: mapSubmissionDoc(d.id, d.data() as Record<string, unknown>),
        }))
        .sort((a, b) => b.ms - a.ms)
        .map((entry) => entry.item);
      onList(list);
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, 'assignmentSubmissions');
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    },
  );
}

export async function uploadAssignmentSubmissionPdf(params: {
  assignment: AssignmentItem;
  studentUid: string;
  studentName: string;
  studentEmail: string;
  studentBranch: string;
  studentSemester: string;
  file: File;
  note?: string;
  existingSubmission?: AssignmentSubmission;
  onProgress: (pct: number) => void;
}): Promise<{ ok: boolean; error?: string; submissionId?: string }> {
  const validation = await validatePdfSubmissionFile(params.file);
  if (!validation.ok) {
    return { ok: false, error: validation.error };
  }

  const assignmentId = sanitizeId(params.assignment.id);
  const submissionId = `${assignmentId}_${params.studentUid}`;
  if (submissionId.length > 128) {
    return { ok: false, error: 'Invalid assignment identifier for submission.' };
  }

  const safePdfName = sanitizePdfFilename(params.file.name);
  const filePath = `submissions/${assignmentId}/${params.studentUid}/${safePdfName}`;
  const fileRef = storageRef(storage, filePath);

  try {
    await new Promise<void>((resolve, reject) => {
      const task = uploadBytesResumable(fileRef, params.file, {
        contentType: 'application/pdf',
        customMetadata: {
          assignmentId,
          studentUid: params.studentUid,
          originalFilename: safePdfName,
        },
      });
      task.on(
        'state_changed',
        (snap) => {
          const pct = snap.totalBytes > 0 ? Math.round((snap.bytesTransferred / snap.totalBytes) * 88) : 10;
          params.onProgress(pct);
        },
        (err) => reject(err),
        () => resolve(),
      );
    });

    const downloadUrl = await getDownloadURL(fileRef);
    params.onProgress(94);

    const subRef = doc(db, 'assignmentSubmissions', submissionId);
    const existingSnap = params.existingSubmission ? { exists: () => true } : await getDoc(subRef);
    const cleanNote = (params.note || '').trim().slice(0, 1000);
    const studentName = ensureMinLen(params.studentName, 'Student', 1, 120);
    const studentBranch = ensureMinLen(params.studentBranch, 'Computer Science', 2, 80);
    const studentSemester = ensureMinLen(params.studentSemester, 'Semester 1', 2, 40);

    if (existingSnap.exists()) {
      const updatePayload: Record<string, unknown> = {
        fileName: safePdfName,
        fileSizeBytes: params.file.size,
        fileSizeLabel: formatBytes(params.file.size),
        storagePath: filePath,
        downloadUrl,
        studentName,
        studentBranch,
        studentSemester,
        status: 'Submitted',
        submittedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (cleanNote || params.existingSubmission?.submittedNote) {
        updatePayload.submittedNote = cleanNote;
      }
      await updateDoc(subRef, updatePayload);
      if (
        params.existingSubmission?.storagePath &&
        params.existingSubmission.storagePath !== filePath
      ) {
        try {
          await deleteObject(storageRef(storage, params.existingSubmission.storagePath));
        } catch {
          // Ignore old file cleanup failure
        }
      }
    } else {
      const createPayload: Record<string, unknown> = {
        assignmentId,
        assignmentTitle: ensureMinLen(params.assignment.title, 'Assignment', 2, 200),
        subjectCode: ensureMinLen(params.assignment.subjectCode, 'GEN', 2, 20),
        studentUid: params.studentUid,
        studentName,
        studentEmail: ensureMinLen(params.studentEmail.toLowerCase(), 'student@rrce.org', 3, 180),
        studentBranch,
        studentSemester,
        fileName: safePdfName,
        fileSizeBytes: params.file.size,
        fileSizeLabel: formatBytes(params.file.size),
        storagePath: filePath,
        downloadUrl,
        status: 'Submitted',
        submittedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (cleanNote) {
        createPayload.submittedNote = cleanNote;
      }
      await setDoc(subRef, createPayload);
    }

    params.onProgress(100);
    return { ok: true, submissionId };
  } catch (err) {
    const raw = err instanceof Error ? err.message : 'PDF upload failed.';
    if (raw.includes('storage/unauthorized') || raw.includes('storage/bucket-not-found') || raw.includes('storage/unknown')) {
      return {
        ok: false,
        error:
          'Firebase Storage is not enabled or rejected this upload. Enable Firebase Storage in the Firebase Console and deploy storage.rules.',
      };
    }
    return { ok: false, error: raw };
  }
}

export async function reviewAssignmentSubmissionRecord(params: {
  submissionId: string;
  reviewerUid: string;
  reviewerName: string;
  status: AssignmentSubmissionStatus;
  facultyFeedback?: string;
}): Promise<void> {
  const id = sanitizeId(params.submissionId);
  const payload: Record<string, unknown> = {
    status: params.status,
    facultyFeedback: (params.facultyFeedback || '').trim().slice(0, 1000),
    reviewedByUid: params.reviewerUid,
    reviewedByName: ensureMinLen(params.reviewerName, 'Faculty', 1, 120),
    updatedAt: serverTimestamp(),
  };
  if (params.status === 'Completed') {
    payload.completedAt = serverTimestamp();
  }
  try {
    await updateDoc(doc(db, 'assignmentSubmissions', id), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `assignmentSubmissions/${id}`);
  }
}

export async function deleteAssignmentSubmissionRecord(sub: AssignmentSubmission): Promise<void> {
  try {
    await deleteDoc(doc(db, 'assignmentSubmissions', sub.id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `assignmentSubmissions/${sub.id}`);
  }
  if (sub.storagePath) {
    try {
      await deleteObject(storageRef(storage, sub.storagePath));
    } catch {
      // Ignore missing Storage object
    }
  }
}

export async function createAnnouncementRecord(
  uid: string,
  item: Omit<AnnouncementItem, 'id' | 'publishedAt' | 'isRead'>,
): Promise<string> {
  const id = sanitizeId(`ann-${Date.now()}`);
  try {
    await setDoc(doc(db, 'announcements', id), {
      title: ensureMinLen(item.title, 'Campus Notice', 2, 200),
      subjectCode: ensureMinLen(item.subjectCode, 'GEN', 2, 20),
      subjectName: ensureMinLen(item.subjectName, 'General', 2, 120),
      priority: item.priority,
      publishedAt: new Date().toISOString().slice(0, 10),
      author: ensureMinLen(item.author, 'Faculty', 1, 120),
      content: ensureMinLen(item.content, 'Notice posted.', 2, 4000),
      createdByUid: uid,
      isDemoSample: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `announcements/${id}`);
  }
}

export async function updateAnnouncementRecord(
  id: string,
  patch: Partial<AnnouncementItem>,
): Promise<void> {
  const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
  (['title', 'subjectCode', 'subjectName', 'priority', 'publishedAt', 'author', 'content'] as const).forEach(
    (k) => {
      if (patch[k] !== undefined) payload[k] = patch[k];
    },
  );
  try {
    await updateDoc(doc(db, 'announcements', id), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `announcements/${id}`);
  }
}

export async function deleteAnnouncementRecord(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'announcements', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `announcements/${id}`);
  }
}

export async function markNoticeRead(uid: string, announcementId: string): Promise<void> {
  try {
    await setDoc(doc(db, 'users', uid, 'readNotices', announcementId), {
      userId: uid,
      announcementId,
      readAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${uid}/readNotices/${announcementId}`);
  }
}

export async function markAllNoticesRead(uid: string, announcementIds: string[]): Promise<void> {
  const batch = writeBatch(db);
  announcementIds.slice(0, 50).forEach((aid) => {
    batch.set(doc(db, 'users', uid, 'readNotices', aid), {
      userId: uid,
      announcementId: aid,
      readAt: serverTimestamp(),
    });
  });
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${uid}/readNotices`);
  }
}

export async function saveTestAttemptRecord(uid: string, attempt: TestAttempt): Promise<void> {
  const id = sanitizeId(attempt.id);
  try {
    await setDoc(doc(db, 'testAttempts', id), {
      userId: uid,
      testId: attempt.testId,
      testTitle: attempt.testTitle.slice(0, 200),
      subjectCode: attempt.subjectCode.slice(0, 20),
      subjectName: attempt.subjectName.slice(0, 120),
      score: attempt.score,
      totalQuestions: attempt.totalQuestions,
      percentage: attempt.percentage,
      durationSecondsUsed: attempt.durationSecondsUsed,
      completedAt: attempt.completedAt,
      topicBreakdown: attempt.topicBreakdown.slice(0, 20),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `testAttempts/${id}`);
  }
}

export async function saveUserProgressRecord(
  uid: string,
  recentResourceIds: string[],
  settings: AppSettings,
): Promise<void> {
  try {
    await setDoc(doc(db, 'userProgress', uid), {
      userId: uid,
      recentResourceIds: recentResourceIds.slice(0, 10),
      compactLayout: settings.compactLayout,
      reducedMotion: settings.reducedMotion,
      themeMode: settings.themeMode,
      defaultResourceView: settings.defaultResourceView,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `userProgress/${uid}`);
  }
}

export async function saveChatMessageRecord(
  uid: string,
  channel: 'student' | 'faculty',
  message: ChatMessage,
): Promise<void> {
  if (!message.content.trim() || message.isError) return;
  const id = sanitizeId(message.id);
  const payload: Record<string, unknown> = {
    userId: uid,
    channel,
    role: message.role,
    content: message.content.slice(0, 12000),
    timestampLabel: message.timestamp.slice(0, 40) || 'Just now',
    createdAt: serverTimestamp(),
  };
  if (message.persona) payload.persona = message.persona;
  if (message.model) payload.model = message.model;
  try {
    await setDoc(doc(db, 'chatHistory', id), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `chatHistory/${id}`);
  }
}

export async function clearUserChatChannel(uid: string, channel: 'student' | 'faculty'): Promise<void> {
  try {
    const q = query(
      collection(db, 'chatHistory'),
      where('userId', '==', uid),
      limit(80),
    );
    const snap = await getDocs(q);
    const batch = writeBatch(db);
    snap.docs.forEach((d) => {
      if (d.data().channel === channel) {
        batch.delete(d.ref);
      }
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, 'chatHistory');
  }
}

export async function clearUserPersonalProgress(uid: string): Promise<void> {
  try {
    const [bookmarksSnap, attemptsSnap, statesSnap, readSnap, chatSnap] = await Promise.all([
      getDocs(query(collection(db, 'bookmarks'), where('userId', '==', uid), limit(100))),
      getDocs(query(collection(db, 'testAttempts'), where('userId', '==', uid), limit(50))),
      getDocs(query(collection(db, 'users', uid, 'assignmentStates'), where('userId', '==', uid), limit(100))),
      getDocs(query(collection(db, 'users', uid, 'readNotices'), where('userId', '==', uid), limit(100))),
      getDocs(query(collection(db, 'chatHistory'), where('userId', '==', uid), limit(80))),
    ]);

    const batch = writeBatch(db);
    [bookmarksSnap, attemptsSnap, statesSnap, readSnap, chatSnap].forEach((snap) => {
      snap.docs.forEach((d) => batch.delete(d.ref));
    });
    batch.set(doc(db, 'userProgress', uid), {
      userId: uid,
      recentResourceIds: [],
      compactLayout: false,
      reducedMotion: false,
      themeMode: 'light',
      defaultResourceView: 'list',
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `userProgress/${uid}`);
  }
}

export async function grantFacultyAccessByUid(
  adminUid: string,
  targetUid: string,
  email: string,
  displayName: string,
): Promise<void> {
  const cleanTarget = sanitizeId(targetUid);
  try {
    await setDoc(doc(db, 'admins', cleanTarget), {
      uid: cleanTarget,
      email: email.trim().slice(0, 180),
      displayName: ensureMinLen(displayName, 'Faculty Member', 1, 120),
      grantedBy: adminUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const targetUserRef = doc(db, 'users', cleanTarget);
    const snap = await getDoc(targetUserRef);
    if (snap.exists()) {
      await updateDoc(targetUserRef, {
        role: 'faculty',
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `admins/${cleanTarget}`);
  }
}

export async function addFacultyInviteByEmail(
  adminUid: string,
  rawEmail: string,
  displayName: string,
  department: string,
): Promise<void> {
  const email = normalizeEmailKey(rawEmail);
  if (!isValidEmailAddress(email)) {
    throw new Error('Please enter a valid Gmail or institutional email address.');
  }
  try {
    await setDoc(doc(db, 'facultyAllowlist', email), {
      email,
      displayName: ensureMinLen(displayName, 'Faculty Member', 1, 120),
      department: ensureMinLen(department, 'Computer Science', 2, 100),
      addedBy: adminUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `facultyAllowlist/${email}`);
  }
}

export async function removeFacultyInviteByEmail(rawEmail: string): Promise<void> {
  const email = normalizeEmailKey(rawEmail);
  try {
    await deleteDoc(doc(db, 'facultyAllowlist', email));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `facultyAllowlist/${email}`);
  }
}

export async function revokeLegacyFacultyAdmin(targetUid: string): Promise<void> {
  const cleanTarget = sanitizeId(targetUid);
  try {
    await deleteDoc(doc(db, 'admins', cleanTarget));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `admins/${cleanTarget}`);
  }
}

export async function setRegisteredUserRole(
  targetUid: string,
  role: 'student' | 'faculty',
): Promise<void> {
  const cleanTarget = sanitizeId(targetUid);
  try {
    await updateDoc(doc(db, 'users', cleanTarget), {
      role,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${cleanTarget}`);
  }
}

export interface LegacyAdminEntry {
  uid: string;
  email: string;
  displayName: string;
  grantedBy: string;
}

export function subscribeAdminDirectory(callbacks: {
  onFacultyInvites: (invites: FacultyInvite[]) => void;
  onUsers: (users: UserProfileRecord[]) => void;
  onLegacyAdmins: (admins: LegacyAdminEntry[]) => void;
  onError: (err: Error) => void;
}): () => void {
  const unsubs: Array<() => void> = [];

  unsubs.push(
    onSnapshot(
      query(collection(db, 'facultyAllowlist'), limit(100)),
      (snap) => {
        const list: FacultyInvite[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            email: String(data.email || d.id),
            displayName: String(data.displayName || 'Faculty Member'),
            department: String(data.department || 'General'),
            addedBy: String(data.addedBy || ''),
            updatedAt: timestampToIsoDate(data.updatedAt),
          };
        });
        list.sort((a, b) => a.email.localeCompare(b.email));
        callbacks.onFacultyInvites(list);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, 'facultyAllowlist');
        } catch (wrapped) {
          callbacks.onError(wrapped as Error);
        }
      },
    ),
  );

  unsubs.push(
    onSnapshot(
      query(collection(db, 'users'), limit(150)),
      (snap) => {
        const list: UserProfileRecord[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            uid: String(data.uid || d.id),
            email: String(data.email || ''),
            displayName: String(data.displayName || 'Member'),
            role: (data.role === 'admin' || data.role === 'faculty' ? data.role : 'student') as UserRole,
            branch: String(data.branch || ''),
            semester: String(data.semester || ''),
            usn: data.usn ? String(data.usn) : '',
          };
        });
        list.sort((a, b) => a.email.localeCompare(b.email));
        callbacks.onUsers(list);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, 'users');
        } catch (wrapped) {
          callbacks.onError(wrapped as Error);
        }
      },
    ),
  );

  unsubs.push(
    onSnapshot(
      query(collection(db, 'admins'), limit(50)),
      (snap) => {
        const list: LegacyAdminEntry[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            uid: String(data.uid || d.id),
            email: String(data.email || ''),
            displayName: String(data.displayName || 'Faculty'),
            grantedBy: String(data.grantedBy || ''),
          };
        });
        callbacks.onLegacyAdmins(list);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, 'admins');
        } catch (wrapped) {
          callbacks.onError(wrapped as Error);
        }
      },
    ),
  );

  return () => {
    unsubs.forEach((fn) => fn());
  };
}

export async function updateGlobalSiteSettings(
  adminUid: string,
  ctx: ProjectContext,
  suggestedPrompts: string[],
  aiConfig: AiConfig,
  seeded = true,
): Promise<void> {
  const cleanPrompts = suggestedPrompts
    .map((p) => p.trim())
    .filter(Boolean)
    .slice(0, 12);
  try {
    await setDoc(doc(db, 'appSettings', 'global'), {
      productName: ensureMinLen(ctx.productName, PROJECT_CONTEXT.productName, 1, 80),
      subtitle: ensureMinLen(ctx.subtitle, PROJECT_CONTEXT.subtitle, 1, 160),
      institution: ensureMinLen(ctx.institution, PROJECT_CONTEXT.institution, 1, 160),
      department: ensureMinLen(ctx.department, PROJECT_CONTEXT.department, 1, 160),
      academicYear: ensureMinLen(ctx.academicYear, PROJECT_CONTEXT.academicYear, 4, 20),
      cohort: ensureMinLen(ctx.cohort, PROJECT_CONTEXT.cohort, 1, 120),
      courseTitle: ensureMinLen(ctx.courseTitle, PROJECT_CONTEXT.courseTitle, 1, 120),
      courseCode: ensureMinLen(ctx.courseCode, PROJECT_CONTEXT.courseCode, 2, 30),
      guide: ensureMinLen(ctx.guide, PROJECT_CONTEXT.guide, 1, 80),
      suggestedPrompts: cleanPrompts,
      defaultAiModel: VALID_DEFAULT_MODELS.includes(aiConfig.defaultAiModel)
        ? aiConfig.defaultAiModel
        : DEFAULT_AI_CONFIG.defaultAiModel,
      fastAiModel: VALID_FAST_MODELS.includes(aiConfig.fastAiModel)
        ? aiConfig.fastAiModel
        : DEFAULT_AI_CONFIG.fastAiModel,
      aiEnabled: Boolean(aiConfig.aiEnabled),
      seeded,
      updatedBy: adminUid,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'appSettings/global');
  }
}

export async function createBranchRecord(
  adminUid: string,
  name: string,
  code?: string,
): Promise<void> {
  const cleanName = ensureMinLen(name, 'Branch', 2, 80);
  const cleanCode = ensureMinLen((code || resolveBranchCode(cleanName)).toUpperCase(), 'BR', 2, 16);
  const id = sanitizeId(`br-${cleanName.toLowerCase()}`);
  try {
    await setDoc(doc(db, 'branches', id), {
      name: cleanName,
      code: cleanCode,
      createdBy: adminUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `branches/${id}`);
  }
}

export async function updateBranchRecord(
  branchId: string,
  name: string,
  code: string,
): Promise<void> {
  const id = sanitizeId(branchId);
  try {
    await updateDoc(doc(db, 'branches', id), {
      name: ensureMinLen(name, 'Branch', 2, 80),
      code: ensureMinLen(code.toUpperCase(), 'BR', 2, 16),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `branches/${id}`);
  }
}

export async function deleteBranchRecord(branchId: string): Promise<void> {
  const id = sanitizeId(branchId);
  try {
    await deleteDoc(doc(db, 'branches', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `branches/${id}`);
  }
}

export async function createSubjectRecord(
  adminUid: string,
  subject: Omit<SubjectInfo, 'id'>,
): Promise<void> {
  const cleanCode = ensureMinLen(subject.code.toUpperCase(), 'SUB101', 2, 20);
  const id = sanitizeId(`sub-${cleanCode.toLowerCase()}`);
  const branches = subject.branches.length > 0 ? subject.branches.slice(0, 10) : (['Computer Science'] as BranchName[]);
  try {
    await setDoc(doc(db, 'subjects', id), {
      code: cleanCode,
      name: ensureMinLen(subject.name, 'Untitled Subject', 2, 120),
      semester: ensureMinLen(subject.semester, 'Semester 1', 2, 40),
      branches,
      credits: Math.min(10, Math.max(1, Number(subject.credits) || 3)),
      createdBy: adminUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `subjects/${id}`);
  }
}

export async function updateSubjectRecord(
  subjectId: string,
  subject: Omit<SubjectInfo, 'id'>,
): Promise<void> {
  const id = sanitizeId(subjectId);
  const branches = subject.branches.length > 0 ? subject.branches.slice(0, 10) : (['Computer Science'] as BranchName[]);
  try {
    await updateDoc(doc(db, 'subjects', id), {
      code: ensureMinLen(subject.code.toUpperCase(), 'SUB101', 2, 20),
      name: ensureMinLen(subject.name, 'Untitled Subject', 2, 120),
      semester: ensureMinLen(subject.semester, 'Semester 1', 2, 40),
      branches,
      credits: Math.min(10, Math.max(1, Number(subject.credits) || 3)),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `subjects/${id}`);
  }
}

export async function deleteSubjectRecord(subjectId: string): Promise<void> {
  const id = sanitizeId(subjectId);
  try {
    await deleteDoc(doc(db, 'subjects', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `subjects/${id}`);
  }
}

export async function deletePracticeTestRecord(testId: string): Promise<void> {
  const id = sanitizeId(testId);
  try {
    await deleteDoc(doc(db, 'practiceTests', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `practiceTests/${id}`);
  }
}
