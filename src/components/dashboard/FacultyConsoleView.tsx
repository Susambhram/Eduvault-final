import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Code2,
  Download,
  Edit3,
  Eye,
  FilePlus2,
  FileText,
  Megaphone,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { useEduVault } from '../../context/EduVaultContext';
import { submissionToResourceItem } from '../../services/firebaseCatalog';
import {
  AcademicYear,
  AnnouncementItem,
  AnnouncementPriority,
  AssignmentItem,
  AssignmentSubmission,
  BranchName,
  ResourceCategory,
  ResourceItem,
  SemesterName,
} from '../../types/eduvault';
import { exportResourceAsPdf } from '../../utils/pdfExport';

type FacultyTab = 'overview' | 'resources' | 'assignments' | 'submissions' | 'announcements';

export const FacultyConsoleView: React.FC = () => {
  const {
    auth,
    appData,
    allResources,
    assignments,
    assignmentSubmissions,
    announcements,
    addLocalResource,
    updateLocalResource,
    deleteResource,
    uploadDocument,
    addAssignment,
    updateAssignment,
    deleteAssignment,
    reviewAssignmentSubmission,
    addAnnouncement,
    updateAnnouncement,
    deleteAnnouncement,
    setPreviewResource,
    setChatDrawerOpen,
    setActivePage,
    addToast,
  } = useEduVault();
  const {
    branches: BRANCHES,
    resourceCategories: RESOURCE_CATEGORIES,
    semesters: SEMESTERS,
    subjects: SUBJECTS,
    academicYears,
  } = appData;

  const [tab, setTab] = useState<FacultyTab>('overview');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<
    | { kind: 'resource'; item: ResourceItem }
    | { kind: 'assignment'; item: AssignmentItem }
    | { kind: 'announcement'; item: AnnouncementItem }
    | null
  >(null);

  // Resource Form State
  const [editingResourceId, setEditingResourceId] = useState<string | null>(null);
  const [resTitle, setResTitle] = useState('');
  const [resBranch, setResBranch] = useState<BranchName>(BRANCHES[0]);
  const [resYear, setResYear] = useState<AcademicYear>(academicYears[0]);
  const [resSemester, setResSemester] = useState<SemesterName>(SEMESTERS[0]);
  const [resSubjectCode, setResSubjectCode] = useState(SUBJECTS[0]?.code ?? '');
  const [resCategory, setResCategory] = useState<ResourceCategory>('Notes');
  const [resDescription, setResDescription] = useState('');
  const [resPreviewText, setResPreviewText] = useState('');
  const [resFile, setResFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [uploadPct, setUploadPct] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [resSearch, setResSearch] = useState('');

  // Assignment Form State
  const getDefaultDueDate = () => {
    const d = new Date();
    d.setDate(d.getDate() + 7);
    return d.toISOString().slice(0, 10);
  };
  const [editingAssignmentId, setEditingAssignmentId] = useState<string | null>(null);
  const [asgTitle, setAsgTitle] = useState('');
  const [asgSubjectCode, setAsgSubjectCode] = useState(SUBJECTS[0]?.code ?? '');
  const [asgBranch, setAsgBranch] = useState<BranchName>(BRANCHES[0]);
  const [asgSemester, setAsgSemester] = useState<SemesterName>(SEMESTERS[0]);
  const [asgDueDate, setAsgDueDate] = useState(getDefaultDueDate);
  const [asgFaculty, setAsgFaculty] = useState(appData.projectContext.guide);
  const [asgDesc, setAsgDesc] = useState('');

  // Announcement Form State
  const [editingAnnouncementId, setEditingAnnouncementId] = useState<string | null>(null);
  const [annTitle, setAnnTitle] = useState('');
  const [annSubjectCode, setAnnSubjectCode] = useState(SUBJECTS[0]?.code ?? '');
  const [annPriority, setAnnPriority] = useState<AnnouncementPriority>('Important');
  const [annAuthor, setAnnAuthor] = useState(appData.projectContext.guide);
  const [annContent, setAnnContent] = useState('');

  // Student Submissions Review State
  const [subAssignmentFilter, setSubAssignmentFilter] = useState<string>('all');
  const [subStatusFilter, setSubStatusFilter] = useState<'all' | 'Submitted' | 'Completed'>('all');
  const [subSearch, setSubSearch] = useState('');
  const [feedbackDrafts, setFeedbackDrafts] = useState<Record<string, string>>({});
  const [reviewingId, setReviewingId] = useState<string | null>(null);

  const storageUploadedCount = allResources.filter((r) => Boolean(r.downloadUrl)).length;
  const pendingReviewCount = assignmentSubmissions.filter((s) => s.status === 'Submitted').length;

  const handleReviewSubmission = async (
    sub: AssignmentSubmission,
    nextStatus: 'Submitted' | 'Completed',
  ) => {
    setReviewingId(sub.id);
    try {
      const feedbackText =
        feedbackDrafts[sub.id] !== undefined ? feedbackDrafts[sub.id] : sub.facultyFeedback || '';
      await reviewAssignmentSubmission(sub.id, nextStatus, feedbackText);
      showBanner(
        'ok',
        nextStatus === 'Completed'
          ? `Marked ${sub.studentName}'s submission as Completed.`
          : `Reopened ${sub.studentName}'s submission for review.`,
      );
    } catch (err) {
      showBanner('err', err instanceof Error ? err.message : 'Unable to update submission status.');
    } finally {
      setReviewingId(null);
    }
  };

  const showBanner = (type: 'ok' | 'err', text: string) => {
    setFeedback({ type, text });
    window.setTimeout(() => setFeedback(null), 5000);
  };

  const resetResourceForm = () => {
    setEditingResourceId(null);
    setResTitle('');
    setResBranch(BRANCHES[0]);
    setResYear(academicYears[0]);
    setResSemester(SEMESTERS[0]);
    setResSubjectCode(SUBJECTS[0]?.code ?? '');
    setResCategory('Notes');
    setResDescription('');
    setResPreviewText('');
    setResFile(null);
    setUploadPct(0);
  };

  const handleFileSelect = (file: File | null) => {
    if (!file) return;
    setResFile(file);
    if (!resTitle.trim()) {
      setResTitle(file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' '));
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0] || null;
    handleFileSelect(file);
  };

  const handleResourceSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (resTitle.trim().length < 2) {
      showBanner('err', 'Please enter a resource title of at least 2 characters.');
      return;
    }
    const subInfo = SUBJECTS.find((s) => s.code === resSubjectCode) || SUBJECTS[0];
    if (!subInfo) {
      showBanner('err', 'Please ask the admin to add at least one syllabus subject before publishing.');
      return;
    }

    try {
      if (editingResourceId) {
        await updateLocalResource(editingResourceId, {
          title: resTitle.trim(),
          branch: resBranch,
          academicYear: resYear,
          semester: resSemester,
          subjectCode: subInfo.code,
          subjectName: subInfo.name,
          category: resCategory,
          description: resDescription.trim(),
          previewContent: resPreviewText.trim() || resDescription.trim(),
        });
        resetResourceForm();
        showBanner('ok', 'Resource record updated in Cloud Firestore.');
        return;
      }

      if (resFile) {
        if (resFile.size > 25 * 1024 * 1024) {
          showBanner('err', 'Selected file exceeds the 25 MB upload limit.');
          return;
        }
        setUploading(true);
        setUploadPct(5);
        const result = await uploadDocument({
          file: resFile,
          title: resTitle.trim(),
          branch: resBranch,
          academicYear: resYear,
          semester: resSemester,
          subjectCode: subInfo.code,
          subjectName: subInfo.name,
          category: resCategory,
          description: resDescription.trim(),
          onProgress: setUploadPct,
        });
        setUploading(false);
        if (!result.ok) {
          showBanner('err', result.error || 'Document upload failed.');
          return;
        }
        resetResourceForm();
        showBanner('ok', 'Document uploaded to Firebase Storage & synced live.');
        return;
      }

      await addLocalResource({
        title: resTitle.trim(),
        branch: resBranch,
        academicYear: resYear,
        semester: resSemester,
        subjectCode: subInfo.code,
        subjectName: subInfo.name,
        category: resCategory,
        fileType: resCategory === 'Laboratory Programs' ? 'C Source' : 'Notes Entry',
        fileSizeLabel: 'Text Entry',
        uploadedBy: 'Faculty Console',
        description: resDescription.trim() || 'Faculty-created resource entry.',
        previewContent: resPreviewText.trim() || resDescription.trim() || resTitle.trim(),
        isDemoSample: false,
      });
      resetResourceForm();
      showBanner('ok', 'Resource entry published to Cloud Firestore.');
    } catch (err) {
      setUploading(false);
      showBanner('err', err instanceof Error ? err.message : 'Unable to save resource.');
    }
  };

  const handleAssignmentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (asgTitle.trim().length < 2) {
      showBanner('err', 'Please provide an assignment title of at least 2 characters.');
      return;
    }
    const cleanDueDate = asgDueDate.trim();
    if (editingAssignmentId && cleanDueDate.length < 4) {
      showBanner('err', 'Please select a valid assignment deadline date.');
      return;
    }
    const subInfo = SUBJECTS.find((s) => s.code === asgSubjectCode) || SUBJECTS[0];
    if (!subInfo) {
      showBanner('err', 'Please ask the admin to add at least one syllabus subject before publishing.');
      return;
    }
    try {
      if (editingAssignmentId) {
        await updateAssignment(editingAssignmentId, {
          title: asgTitle.trim(),
          subjectCode: subInfo.code,
          subjectName: subInfo.name,
          branch: asgBranch,
          semester: asgSemester,
          dueDate: cleanDueDate,
          facultyName: asgFaculty.trim() || 'Faculty',
          description: asgDesc.trim(),
        });
        setEditingAssignmentId(null);
        showBanner('ok', 'Assignment updated.');
      } else {
        await addAssignment({
          title: asgTitle.trim(),
          subjectCode: subInfo.code,
          subjectName: subInfo.name,
          branch: asgBranch,
          semester: asgSemester,
          dueDate: cleanDueDate.length >= 4 ? cleanDueDate : getDefaultDueDate(),
          facultyName: asgFaculty.trim() || 'Faculty',
          description: asgDesc.trim() || 'Complete and review with subject faculty.',
          status: 'Pending',
          isDemoSample: false,
        });
        showBanner('ok', 'Assignment published to Cloud Firestore.');
      }
      setAsgTitle('');
      setAsgDesc('');
      setAsgDueDate(getDefaultDueDate());
    } catch (err) {
      showBanner('err', err instanceof Error ? err.message : 'Failed to save assignment.');
    }
  };

  const handleAnnouncementSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (annTitle.trim().length < 2 || annContent.trim().length < 2) {
      showBanner('err', 'Please enter both an announcement title and content (at least 2 characters each).');
      return;
    }
    const subInfo = SUBJECTS.find((s) => s.code === annSubjectCode) || SUBJECTS[0];
    if (!subInfo) {
      showBanner('err', 'Please ask the admin to add at least one syllabus subject before publishing.');
      return;
    }
    try {
      if (editingAnnouncementId) {
        await updateAnnouncement(editingAnnouncementId, {
          title: annTitle.trim(),
          subjectCode: subInfo.code,
          subjectName: subInfo.name,
          priority: annPriority,
          author: annAuthor.trim() || 'Faculty',
          content: annContent.trim(),
        });
        setEditingAnnouncementId(null);
        showBanner('ok', 'Announcement updated.');
      } else {
        await addAnnouncement({
          title: annTitle.trim(),
          subjectCode: subInfo.code,
          subjectName: subInfo.name,
          priority: annPriority,
          author: annAuthor.trim() || 'Faculty',
          content: annContent.trim(),
          isDemoSample: false,
        });
        showBanner('ok', 'Announcement posted across web & Android.');
      }
      setAnnTitle('');
      setAnnContent('');
    } catch (err) {
      showBanner('err', err instanceof Error ? err.message : 'Failed to publish announcement.');
    }
  };

  const executeConfirmedDelete = async () => {
    if (!confirmDelete) return;
    try {
      if (confirmDelete.kind === 'resource') {
        await deleteResource(confirmDelete.item);
        addToast('success', 'Resource deleted.');
      } else if (confirmDelete.kind === 'assignment') {
        await deleteAssignment(confirmDelete.item.id);
        addToast('success', 'Assignment deleted.');
      } else {
        await deleteAnnouncement(confirmDelete.item.id);
        addToast('success', 'Announcement deleted.');
      }
    } catch (err) {
      showBanner('err', err instanceof Error ? err.message : 'Delete operation failed.');
    } finally {
      setConfirmDelete(null);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-[var(--ev-hairline)] pb-5">
        <div className="space-y-1.5">
          <div className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--ev-copper)]">
            Academic Administration · Firebase Backend
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[var(--ev-charcoal)]">
            Faculty Management Console
          </h1>
          <p className="text-sm text-[var(--ev-muted)]">
            Upload documents to Firebase Storage and publish coursework &amp; campus circulars.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Faculty Console Sections">
          {(
            [
              { id: 'overview', label: 'Overview' },
              { id: 'resources', label: 'Resources & Uploads' },
              { id: 'assignments', label: 'Assignments' },
              {
                id: 'submissions',
                label: pendingReviewCount > 0 ? `Submissions (${pendingReviewCount})` : 'Submissions',
              },
              { id: 'announcements', label: 'Announcements' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={tab === item.id}
              onClick={() => setTab(item.id)}
              className={`px-3.5 py-2 text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                tab === item.id
                  ? 'bg-[#151A17] text-[#D4F35E] border-[#151A17]'
                  : 'bg-[var(--ev-surface)] text-[var(--ev-charcoal)] border-[var(--ev-hairline)] hover:border-[var(--ev-forest)]'
              }`}
            >
              {item.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setChatDrawerOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[var(--ev-forest)] text-[#FAF8F3] hover:opacity-95 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Draft with Gemini</span>
          </button>
        </div>
      </div>

      {feedback && (
        <div
          role="status"
          className={`flex items-center gap-2.5 p-4 text-xs font-semibold border ${
            feedback.type === 'ok'
              ? 'bg-[var(--ev-forest)] text-[#FAF8F3] border-[var(--ev-forest)]'
              : 'bg-[var(--ev-copper)]/15 text-[var(--ev-charcoal)] border-[var(--ev-copper)]'
          }`}
        >
          {feedback.type === 'ok' ? (
            <CheckCircle2 className="w-4 h-4 text-[#D4F35E] shrink-0" aria-hidden="true" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-[var(--ev-copper)] shrink-0" aria-hidden="true" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* 1. OVERVIEW */}
      {tab === 'overview' && (
        <div className="space-y-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-px bg-[var(--ev-hairline)] border border-[var(--ev-hairline)]">
            {[
              {
                label: 'Total Indexed Resources',
                value: allResources.length,
                detail: `${storageUploadedCount} Storage files · synced live`,
                action: () => setTab('resources'),
              },
              {
                label: 'Managed Assignments',
                value: assignments.length,
                detail: `Across ${SEMESTERS.length} configured semesters`,
                action: () => setTab('assignments'),
              },
              {
                label: 'PDF Submissions Pending',
                value: pendingReviewCount,
                detail: `${assignmentSubmissions.length} total received`,
                action: () => setTab('submissions'),
              },
              {
                label: 'Published Announcements',
                value: announcements.length,
                detail: 'Live notices across web & Android',
                action: () => setTab('announcements'),
              },
            ].map((stat) => (
              <button
                key={stat.label}
                type="button"
                onClick={stat.action}
                className="bg-[var(--ev-surface-elevated)] hover:bg-[var(--ev-surface)] p-6 text-left transition-colors cursor-pointer space-y-2"
              >
                <div className="text-xs font-semibold uppercase tracking-wider text-[var(--ev-muted)]">
                  {stat.label}
                </div>
                <div className="font-display text-4xl font-bold text-[var(--ev-charcoal)] tabular-nums">
                  {stat.value}
                </div>
                <div className="text-xs text-[var(--ev-forest)]">{stat.detail}</div>
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="dark-surface bg-[#151A17] text-[#F5F2EA] p-6 space-y-4">
              <FilePlus2 className="w-5 h-5 text-[#D4F35E]" aria-hidden="true" />
              <h2 className="font-display text-xl font-bold">Upload &amp; Index Files</h2>
              <p className="text-xs text-[#F5F2EA]/75 leading-relaxed">
                Drag and drop PDFs, Office files, or images up to 25 MB straight into Firebase Storage.
              </p>
              <button
                type="button"
                onClick={() => setTab('resources')}
                className="px-4 py-2 text-xs font-semibold bg-[#D4F35E] text-[#151A17] cursor-pointer"
              >
                Manage Resources
              </button>
            </div>

            <div className="bg-[var(--ev-surface)] border border-[var(--ev-hairline)] p-6 space-y-4">
              <Code2 className="w-5 h-5 text-[var(--ev-forest)]" aria-hidden="true" />
              <h2 className="font-display text-xl font-bold text-[var(--ev-charcoal)]">
                Publish Lab Programs
              </h2>
              <p className="text-xs text-[var(--ev-muted)] leading-relaxed">
                Write, compile-test in live GCC/G++/Python, and publish exercises to the Lab runner.
              </p>
              <button
                type="button"
                onClick={() => setActivePage('faculty-labs')}
                className="px-4 py-2 text-xs font-semibold bg-[#151A17] text-[#F5F2EA] cursor-pointer"
              >
                Open Lab Editor
              </button>
            </div>

            <div className="bg-[var(--ev-surface)] border border-[var(--ev-hairline)] p-6 space-y-4">
              <ClipboardList className="w-5 h-5 text-[var(--ev-forest)]" aria-hidden="true" />
              <h2 className="font-display text-xl font-bold text-[var(--ev-charcoal)]">
                Coordinate Assignments
              </h2>
              <p className="text-xs text-[var(--ev-muted)] leading-relaxed">
                Publish coursework deliverables and submission deadlines synced to every student.
              </p>
              <button
                type="button"
                onClick={() => setTab('assignments')}
                className="px-4 py-2 text-xs font-semibold bg-[#151A17] text-[#F5F2EA] cursor-pointer"
              >
                Manage Assignments
              </button>
            </div>

            <div className="bg-[var(--ev-surface)] border border-[var(--ev-hairline)] p-6 space-y-4">
              <Megaphone className="w-5 h-5 text-[var(--ev-copper)]" aria-hidden="true" />
              <h2 className="font-display text-xl font-bold text-[var(--ev-charcoal)]">
                Publish Announcements
              </h2>
              <p className="text-xs text-[var(--ev-muted)] leading-relaxed">
                Broadcast Urgent, Important, or General notices instantly to all connected devices.
              </p>
              <button
                type="button"
                onClick={() => setTab('announcements')}
                className="px-4 py-2 text-xs font-semibold bg-[#151A17] text-[#F5F2EA] cursor-pointer"
              >
                Manage Notices
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 2. RESOURCES & STORAGE UPLOAD */}
      {tab === 'resources' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <form
            onSubmit={(e) => void handleResourceSubmit(e)}
            className="lg:col-span-5 bg-[var(--ev-surface)] border border-[var(--ev-hairline)] p-6 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-[var(--ev-hairline)] pb-3">
              <h2 className="font-display text-lg font-bold text-[var(--ev-charcoal)]">
                {editingResourceId ? 'Edit Resource Entry' : 'Upload or Add Resource'}
              </h2>
              {editingResourceId && (
                <button
                  type="button"
                  onClick={resetResourceForm}
                  className="text-xs font-semibold text-[var(--ev-copper)] hover:underline cursor-pointer"
                >
                  Cancel Edit
                </button>
              )}
            </div>

            <div className="space-y-1">
              <label htmlFor="res-title" className="block text-[11px] font-semibold uppercase tracking-wider">
                Resource Title
              </label>
              <input
                id="res-title"
                type="text"
                required
                value={resTitle}
                onChange={(e) => setResTitle(e.target.value)}
                placeholder="e.g. Module 4: Structures & File Handling in C"
                className="w-full px-3 py-2.5 bg-[var(--ev-surface-elevated)] border border-[var(--ev-hairline-strong)] text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="res-branch" className="block text-[11px] font-semibold uppercase tracking-wider mb-1">
                  Branch
                </label>
                <select
                  id="res-branch"
                  value={resBranch}
                  onChange={(e) => setResBranch(e.target.value as BranchName)}
                  className="w-full px-3 py-2 bg-[var(--ev-surface-elevated)] border border-[var(--ev-hairline-strong)] text-xs"
                >
                  {BRANCHES.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="res-year" className="block text-[11px] font-semibold uppercase tracking-wider mb-1">
                  Academic Year
                </label>
                <select
                  id="res-year"
                  value={resYear}
                  onChange={(e) => setResYear(e.target.value as AcademicYear)}
                  className="w-full px-3 py-2 bg-[var(--ev-surface-elevated)] border border-[var(--ev-hairline-strong)] text-xs"
                >
                  {academicYears.map((year) => (
                    <option key={year} value={year}>
                      {year.replace('-', '–')}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="res-sem" className="block text-[11px] font-semibold uppercase tracking-wider mb-1">
                  Semester
                </label>
                <select
                  id="res-sem"
                  value={resSemester}
                  onChange={(e) => setResSemester(e.target.value as SemesterName)}
                  className="w-full px-3 py-2 bg-[var(--ev-surface-elevated)] border border-[var(--ev-hairline-strong)] text-xs"
                >
                  {SEMESTERS.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="res-cat" className="block text-[11px] font-semibold uppercase tracking-wider mb-1">
                  Category
                </label>
                <select
                  id="res-cat"
                  value={resCategory}
                  onChange={(e) => setResCategory(e.target.value as ResourceCategory)}
                  className="w-full px-3 py-2 bg-[var(--ev-surface-elevated)] border border-[var(--ev-hairline-strong)] text-xs"
                >
                  {RESOURCE_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="res-sub" className="block text-[11px] font-semibold uppercase tracking-wider mb-1">
                Subject
              </label>
              <select
                id="res-sub"
                value={resSubjectCode}
                onChange={(e) => setResSubjectCode(e.target.value)}
                className="w-full px-3 py-2.5 bg-[var(--ev-surface-elevated)] border border-[var(--ev-hairline-strong)] text-xs"
              >
                {SUBJECTS.map((s) => (
                  <option key={s.code} value={s.code}>
                    {s.code} — {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="res-desc" className="block text-[11px] font-semibold uppercase tracking-wider mb-1">
                Description
              </label>
              <textarea
                id="res-desc"
                rows={2}
                value={resDescription}
                onChange={(e) => setResDescription(e.target.value)}
                placeholder="Syllabus coverage or instructions..."
                className="w-full px-3 py-2 bg-[var(--ev-surface-elevated)] border border-[var(--ev-hairline-strong)] text-xs"
              />
            </div>

            {!editingResourceId && (
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
                className={`p-4 border-2 border-dashed transition-colors space-y-2 ${
                  isDragging
                    ? 'border-[var(--ev-forest)] bg-[var(--ev-forest)]/10'
                    : 'border-[var(--ev-hairline-strong)] bg-[var(--ev-surface-elevated)]'
                }`}
              >
                <label
                  htmlFor="res-file"
                  className="flex items-center gap-2 text-xs font-semibold text-[var(--ev-charcoal)] cursor-pointer"
                >
                  <Upload className="w-4 h-4 text-[var(--ev-forest)] shrink-0" aria-hidden="true" />
                  <span>Drop or choose file (PDF, DOCX, PPTX, TXT, PNG, JPG · max 25 MB)</span>
                </label>
                <input
                  id="res-file"
                  type="file"
                  accept=".pdf,.doc,.docx,.ppt,.pptx,.txt,.png,.jpg,.jpeg"
                  onChange={(e) => handleFileSelect(e.target.files?.[0] || null)}
                  className="block w-full text-xs text-[var(--ev-muted)]"
                />
                {resFile && (
                  <div className="flex items-center justify-between text-[11px] font-mono text-[var(--ev-forest)]">
                    <span className="truncate">
                      {resFile.name} ({(resFile.size / 1024).toFixed(1)} KB)
                    </span>
                    <button
                      type="button"
                      onClick={() => setResFile(null)}
                      className="text-[var(--ev-copper)] hover:underline ml-2 cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                )}
                {uploading && (
                  <div className="space-y-1 pt-1">
                    <div className="flex justify-between text-[11px] font-mono tabular-nums">
                      <span>Uploading to Firebase Storage…</span>
                      <span>{uploadPct}%</span>
                    </div>
                    <div className="h-2 bg-[var(--ev-surface)] overflow-hidden">
                      <div
                        className="h-full bg-[var(--ev-forest)] transition-all duration-150"
                        style={{ width: `${uploadPct}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            {!resFile && (
              <div>
                <label htmlFor="res-excerpt" className="block text-[11px] font-semibold uppercase tracking-wider mb-1">
                  Inline Preview Notes (Optional)
                </label>
                <textarea
                  id="res-excerpt"
                  rows={3}
                  value={resPreviewText}
                  onChange={(e) => setResPreviewText(e.target.value)}
                  placeholder="Optional text excerpt or code snippet..."
                  className="w-full px-3 py-2 bg-[var(--ev-surface-elevated)] border border-[var(--ev-hairline-strong)] text-xs font-mono"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={uploading}
              className="w-full py-3 px-4 bg-[#151A17] text-[#D4F35E] text-xs font-semibold hover:bg-[#232b26] disabled:opacity-50 cursor-pointer ev-tactile-btn"
            >
              {uploading
                ? `Uploading (${uploadPct}%)…`
                : editingResourceId
                  ? 'Save Resource Changes'
                  : resFile
                    ? 'Upload File to Firebase Storage'
                    : 'Publish Resource Entry'}
            </button>
          </form>

          <div className="lg:col-span-7 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h2 className="font-display text-xl font-bold text-[var(--ev-charcoal)]">
                Managed Resources ({allResources.length})
              </h2>
              <div className="relative">
                <Search
                  className="w-3.5 h-3.5 text-[var(--ev-muted)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={resSearch}
                  onChange={(e) => setResSearch(e.target.value)}
                  placeholder="Filter resources..."
                  aria-label="Filter managed resources"
                  className="pl-8 pr-3 py-1.5 bg-[var(--ev-surface)] border border-[var(--ev-hairline-strong)] text-xs text-[var(--ev-charcoal)] w-48 sm:w-56"
                />
              </div>
            </div>

            <div className="border border-[var(--ev-hairline)] bg-[var(--ev-surface-elevated)] divide-y divide-[var(--ev-hairline)]">
              {allResources
                .filter((res) => {
                  const q = resSearch.trim().toLowerCase();
                  if (!q) return true;
                  return (
                    res.title.toLowerCase().includes(q) ||
                    res.subjectCode.toLowerCase().includes(q) ||
                    res.category.toLowerCase().includes(q) ||
                    res.branch.toLowerCase().includes(q)
                  );
                })
                .map((res) => (
                  <div
                    key={res.id}
                    className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="text-[11px] font-mono text-[var(--ev-forest)]">
                        {res.subjectCode} · {res.category} · {res.fileType} ({res.fileSizeLabel})
                        {res.downloadUrl ? ' · Storage File' : ''}
                      </div>
                      <div className="font-display text-sm font-bold text-[var(--ev-charcoal)] truncate">
                        {res.title}
                      </div>
                      <div className="text-xs text-[var(--ev-muted)]">
                        {res.branch} · {res.semester} · {res.updatedAt}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => setPreviewResource(res)}
                        aria-label={`Preview ${res.title}`}
                        className="p-2 border border-[var(--ev-hairline-strong)] text-[var(--ev-charcoal)] hover:border-[var(--ev-forest)] cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingResourceId(res.id);
                          setResTitle(res.title);
                          setResBranch(res.branch);
                          setResYear(res.academicYear);
                          setResSemester(res.semester);
                          setResSubjectCode(res.subjectCode);
                          setResCategory(res.category);
                          setResDescription(res.description);
                          setResPreviewText(res.previewContent);
                          setResFile(null);
                        }}
                        aria-label={`Edit ${res.title}`}
                        className="p-2 border border-[var(--ev-hairline-strong)] text-[var(--ev-charcoal)] hover:border-[var(--ev-forest)] cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDelete({ kind: 'resource', item: res })}
                        aria-label={`Delete ${res.title}`}
                        className="p-2 border border-[var(--ev-copper)]/40 text-[var(--ev-copper)] hover:bg-[var(--ev-copper)] hover:text-[#FAF8F3] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
            </div>
          </div>
        </div>
      )}

      {/* 3. ASSIGNMENTS */}
      {tab === 'assignments' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <form
            onSubmit={(e) => void handleAssignmentSubmit(e)}
            className="lg:col-span-5 bg-[var(--ev-surface)] border border-[var(--ev-hairline)] p-6 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-[var(--ev-hairline)] pb-3">
              <h2 className="font-display text-lg font-bold text-[var(--ev-charcoal)]">
                {editingAssignmentId ? 'Edit Assignment' : 'Create Assignment'}
              </h2>
              {editingAssignmentId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingAssignmentId(null);
                    setAsgTitle('');
                    setAsgDesc('');
                  }}
                  className="text-xs font-semibold text-[var(--ev-copper)] cursor-pointer"
                >
                  Cancel
                </button>
              )}
            </div>

            <div>
              <label htmlFor="asg-title" className="block text-[11px] font-semibold uppercase tracking-wider mb-1">
                Assignment Title
              </label>
              <input
                id="asg-title"
                type="text"
                required
                value={asgTitle}
                onChange={(e) => setAsgTitle(e.target.value)}
                placeholder="e.g. Problem Set 03: Recursion & Strings"
                className="w-full px-3 py-2.5 bg-[var(--ev-surface-elevated)] border border-[var(--ev-hairline-strong)] text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="asg-sub" className="block text-[11px] font-semibold uppercase tracking-wider mb-1">
                  Subject
                </label>
                <select
                  id="asg-sub"
                  value={asgSubjectCode}
                  onChange={(e) => setAsgSubjectCode(e.target.value)}
                  className="w-full px-3 py-2 bg-[var(--ev-surface-elevated)] border border-[var(--ev-hairline-strong)] text-xs"
                >
                  {SUBJECTS.map((s) => (
                    <option key={s.code} value={s.code}>
                      {s.code} — {s.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="asg-due" className="block text-[11px] font-semibold uppercase tracking-wider mb-1">
                  Deadline
                </label>
                <input
                  id="asg-due"
                  type="date"
                  required
                  value={asgDueDate}
                  onChange={(e) => setAsgDueDate(e.target.value)}
                  className="w-full px-3 py-2 bg-[var(--ev-surface-elevated)] border border-[var(--ev-hairline-strong)] text-xs"
                />
              </div>
              <div>
                <label htmlFor="asg-branch" className="block text-[11px] font-semibold uppercase tracking-wider mb-1">
                  Branch
                </label>
                <select
                  id="asg-branch"
                  value={asgBranch}
                  onChange={(e) => setAsgBranch(e.target.value as BranchName)}
                  className="w-full px-3 py-2 bg-[var(--ev-surface-elevated)] border border-[var(--ev-hairline-strong)] text-xs"
                >
                  {BRANCHES.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="asg-sem" className="block text-[11px] font-semibold uppercase tracking-wider mb-1">
                  Semester
                </label>
                <select
                  id="asg-sem"
                  value={asgSemester}
                  onChange={(e) => setAsgSemester(e.target.value as SemesterName)}
                  className="w-full px-3 py-2 bg-[var(--ev-surface-elevated)] border border-[var(--ev-hairline-strong)] text-xs"
                >
                  {SEMESTERS.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="asg-fac" className="block text-[11px] font-semibold uppercase tracking-wider mb-1">
                Faculty Name
              </label>
              <input
                id="asg-fac"
                type="text"
                value={asgFaculty}
                onChange={(e) => setAsgFaculty(e.target.value)}
                className="w-full px-3 py-2 bg-[var(--ev-surface-elevated)] border border-[var(--ev-hairline-strong)] text-xs"
              />
            </div>

            <div>
              <label htmlFor="asg-desc" className="block text-[11px] font-semibold uppercase tracking-wider mb-1">
                Instructions
              </label>
              <textarea
                id="asg-desc"
                rows={3}
                value={asgDesc}
                onChange={(e) => setAsgDesc(e.target.value)}
                placeholder="Describe deliverables and evaluation guidelines..."
                className="w-full px-3 py-2 bg-[var(--ev-surface-elevated)] border border-[var(--ev-hairline-strong)] text-xs"
              />
            </div>

            <button
              type="submit"
              className="w-full py-3 px-4 bg-[#151A17] text-[#D4F35E] text-xs font-semibold hover:bg-[#232b26] cursor-pointer"
            >
              {editingAssignmentId ? 'Update Assignment' : 'Publish Assignment'}
            </button>
          </form>

          <div className="lg:col-span-7 space-y-4">
            <h2 className="font-display text-xl font-bold text-[var(--ev-charcoal)]">
              Current Assignments ({assignments.length})
            </h2>
            <div className="border border-[var(--ev-hairline)] bg-[var(--ev-surface-elevated)] divide-y divide-[var(--ev-hairline)]">
              {assignments.map((asg) => (
                <div
                  key={asg.id}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="text-[11px] font-mono text-[var(--ev-forest)]">
                      {asg.subjectCode} · Due {asg.dueDate} · {asg.facultyName}
                    </div>
                    <div className="font-display text-sm font-bold text-[var(--ev-charcoal)]">{asg.title}</div>
                    <p className="text-xs text-[var(--ev-muted)] line-clamp-2">{asg.description}</p>
                    {(() => {
                      const forAsg = assignmentSubmissions.filter((s) => s.assignmentId === asg.id);
                      const pending = forAsg.filter((s) => s.status === 'Submitted').length;
                      return (
                        <button
                          type="button"
                          onClick={() => {
                            setSubAssignmentFilter(asg.id);
                            setSubStatusFilter('all');
                            setTab('submissions');
                          }}
                          className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[var(--ev-copper)] hover:underline cursor-pointer pt-0.5"
                        >
                          <FileText className="w-3 h-3" aria-hidden="true" />
                          <span>
                            {forAsg.length} PDF submission{forAsg.length === 1 ? '' : 's'}
                            {pending > 0 ? ` · ${pending} pending review` : ''} →
                          </span>
                        </button>
                      );
                    })()}
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingAssignmentId(asg.id);
                        setAsgTitle(asg.title);
                        setAsgSubjectCode(asg.subjectCode);
                        setAsgBranch(asg.branch);
                        setAsgSemester(asg.semester);
                        setAsgDueDate(asg.dueDate);
                        setAsgFaculty(asg.facultyName);
                        setAsgDesc(asg.description);
                      }}
                      aria-label={`Edit ${asg.title}`}
                      className="p-2 border border-[var(--ev-hairline-strong)] text-[var(--ev-charcoal)] cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete({ kind: 'assignment', item: asg })}
                      aria-label={`Delete ${asg.title}`}
                      className="p-2 border border-[var(--ev-copper)]/40 text-[var(--ev-copper)] hover:bg-[var(--ev-copper)] hover:text-[#FAF8F3] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 3B. STUDENT PDF SUBMISSIONS REVIEW */}
      {tab === 'submissions' && (() => {
        const filteredSubs = assignmentSubmissions.filter((sub) => {
          if (subAssignmentFilter !== 'all' && sub.assignmentId !== subAssignmentFilter) return false;
          if (subStatusFilter !== 'all' && sub.status !== subStatusFilter) return false;
          const q = subSearch.trim().toLowerCase();
          if (!q) return true;
          return (
            sub.studentName.toLowerCase().includes(q) ||
            sub.studentEmail.toLowerCase().includes(q) ||
            sub.assignmentTitle.toLowerCase().includes(q) ||
            sub.subjectCode.toLowerCase().includes(q) ||
            sub.fileName.toLowerCase().includes(q) ||
            sub.studentBranch.toLowerCase().includes(q)
          );
        });

        return (
          <div className="space-y-6">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-[var(--ev-surface)] border border-[var(--ev-hairline)] p-4">
              <div className="flex flex-wrap items-center gap-3">
                <select
                  aria-label="Filter by assignment"
                  value={subAssignmentFilter}
                  onChange={(e) => setSubAssignmentFilter(e.target.value)}
                  className="px-3 py-2 bg-[var(--ev-surface-elevated)] border border-[var(--ev-hairline-strong)] text-xs text-[var(--ev-charcoal)] max-w-xs"
                >
                  <option value="all">All Assignments ({assignmentSubmissions.length})</option>
                  {assignments.map((asg) => (
                    <option key={asg.id} value={asg.id}>
                      {asg.subjectCode} — {asg.title}
                    </option>
                  ))}
                </select>

                <div className="inline-flex border border-[var(--ev-hairline-strong)] bg-[var(--ev-surface-elevated)]">
                  {(
                    [
                      { id: 'all', label: 'All' },
                      { id: 'Submitted', label: 'Needs Review' },
                      { id: 'Completed', label: 'Completed' },
                    ] as const
                  ).map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => setSubStatusFilter(st.id)}
                      className={`px-3 py-2 text-xs font-semibold cursor-pointer whitespace-nowrap ${
                        subStatusFilter === st.id
                          ? 'bg-[#151A17] text-[#D4F35E]'
                          : 'text-[var(--ev-muted)] hover:text-[var(--ev-charcoal)]'
                      }`}
                    >
                      {st.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="relative">
                <Search
                  className="w-3.5 h-3.5 text-[var(--ev-muted)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={subSearch}
                  onChange={(e) => setSubSearch(e.target.value)}
                  placeholder="Search student, email, or PDF..."
                  aria-label="Search student submissions"
                  className="pl-8 pr-3 py-2 bg-[var(--ev-surface-elevated)] border border-[var(--ev-hairline-strong)] text-xs text-[var(--ev-charcoal)] w-full sm:w-64"
                />
              </div>
            </div>

            {filteredSubs.length === 0 ? (
              <div className="p-8 bg-[var(--ev-surface)] border border-[var(--ev-hairline)] text-sm text-[var(--ev-muted)]">
                No student PDF submissions match the current filter. When students upload a PDF on their Assignments page, it appears here live.
              </div>
            ) : (
              <div className="border border-[var(--ev-hairline)] bg-[var(--ev-surface-elevated)] divide-y divide-[var(--ev-hairline)]">
                {filteredSubs.map((sub) => {
                  const isBusy = reviewingId === sub.id;
                  const draftFeedback =
                    feedbackDrafts[sub.id] !== undefined
                      ? feedbackDrafts[sub.id]
                      : sub.facultyFeedback || '';
                  const resItem = submissionToResourceItem(sub);

                  return (
                    <article key={sub.id} className="p-5 sm:p-6 space-y-4">
                      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                        <div className="space-y-1.5 min-w-0">
                          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] font-mono">
                            <span className="text-[var(--ev-forest)] font-semibold">
                              {sub.subjectCode}
                            </span>
                            <span className="text-[var(--ev-muted)]">·</span>
                            <span className="text-[var(--ev-charcoal)] font-semibold">
                              {sub.assignmentTitle}
                            </span>
                            <span className="text-[var(--ev-muted)]">·</span>
                            <span
                              className={`font-semibold ${
                                sub.status === 'Completed'
                                  ? 'text-[var(--ev-forest)]'
                                  : 'text-[var(--ev-copper)]'
                              }`}
                            >
                              {sub.status === 'Completed' ? 'Completed' : 'Awaiting Review'}
                            </span>
                          </div>

                          <div className="font-display text-base font-bold text-[var(--ev-charcoal)]">
                            {sub.studentName}{' '}
                            <span className="font-mono text-xs font-normal text-[var(--ev-muted)]">
                              ({sub.studentEmail})
                            </span>
                          </div>

                          <div className="text-xs text-[var(--ev-muted)]">
                            {sub.studentBranch} · {sub.studentSemester} · Submitted {sub.submittedAt}
                            {sub.status === 'Completed' && sub.reviewedByName
                              ? ` · Verified by ${sub.reviewedByName}`
                              : ''}
                          </div>

                          <div className="flex items-center gap-2 text-xs font-mono text-[var(--ev-charcoal)] pt-0.5">
                            <FileText className="w-3.5 h-3.5 text-[var(--ev-forest)] shrink-0" aria-hidden="true" />
                            <span className="truncate">{sub.fileName}</span>
                            <span className="text-[var(--ev-muted)] shrink-0">({sub.fileSizeLabel})</span>
                          </div>

                          {sub.submittedNote && (
                            <p className="text-xs text-[var(--ev-muted)] pt-1">
                              <span className="font-semibold text-[var(--ev-charcoal)]">Student note:</span>{' '}
                              {sub.submittedNote}
                            </p>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => setPreviewResource(resItem)}
                            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold border border-[var(--ev-hairline-strong)] bg-[var(--ev-surface)] text-[var(--ev-charcoal)] hover:border-[var(--ev-forest)] cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Preview PDF</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => void exportResourceAsPdf(resItem, addToast)}
                            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-[#151A17] text-[#F5F2EA] hover:bg-[#232b26] cursor-pointer"
                          >
                            <Download className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Download PDF</span>
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-12 gap-3 pt-3 border-t border-[var(--ev-hairline)] items-center">
                        <input
                          type="text"
                          value={draftFeedback}
                          disabled={isBusy}
                          onChange={(e) =>
                            setFeedbackDrafts((prev) => ({ ...prev, [sub.id]: e.target.value }))
                          }
                          maxLength={500}
                          placeholder="Optional faculty feedback or marks remark..."
                          aria-label={`Feedback for ${sub.studentName}`}
                          className="md:col-span-8 px-3 py-2 bg-[var(--ev-surface)] border border-[var(--ev-hairline-strong)] text-xs text-[var(--ev-charcoal)]"
                        />
                        {sub.status === 'Completed' ? (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleReviewSubmission(sub, 'Submitted')}
                            className="md:col-span-4 inline-flex items-center justify-center gap-1.5 px-4 py-2 border border-[var(--ev-hairline-strong)] bg-[var(--ev-surface)] text-xs font-semibold text-[var(--ev-charcoal)] hover:border-[var(--ev-copper)] hover:text-[var(--ev-copper)] disabled:opacity-50 cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>{isBusy ? 'Saving…' : 'Mark Awaiting Review'}</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleReviewSubmission(sub, 'Completed')}
                            className="md:col-span-4 inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-[var(--ev-forest)] text-[#FAF8F3] text-xs font-semibold hover:opacity-95 disabled:opacity-50 cursor-pointer"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5 text-[#D4F35E]" aria-hidden="true" />
                            <span>{isBusy ? 'Saving…' : 'Mark Completed'}</span>
                          </button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        );
      })()}

      {/* 4. ANNOUNCEMENTS */}
      {tab === 'announcements' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <form
            onSubmit={(e) => void handleAnnouncementSubmit(e)}
            className="lg:col-span-5 bg-[var(--ev-surface)] border border-[var(--ev-hairline)] p-6 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-[var(--ev-hairline)] pb-3">
              <h2 className="font-display text-lg font-bold text-[var(--ev-charcoal)]">
                {editingAnnouncementId ? 'Edit Announcement' : 'Post Announcement'}
              </h2>
              {editingAnnouncementId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingAnnouncementId(null);
                    setAnnTitle('');
                    setAnnContent('');
                  }}
                  className="text-xs font-semibold text-[var(--ev-copper)] cursor-pointer"
                >
                  Cancel
                </button>
              )}
            </div>

            <div>
              <label htmlFor="ann-title" className="block text-[11px] font-semibold uppercase tracking-wider mb-1">
                Notice Title
              </label>
              <input
                id="ann-title"
                type="text"
                required
                value={annTitle}
                onChange={(e) => setAnnTitle(e.target.value)}
                placeholder={`e.g. Lab viva schedule for ${appData.projectContext.cohort}`}
                className="w-full px-3 py-2.5 bg-[var(--ev-surface-elevated)] border border-[var(--ev-hairline-strong)] text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="ann-sub" className="block text-[11px] font-semibold uppercase tracking-wider mb-1">
                  Subject
                </label>
                <select
                  id="ann-sub"
                  value={annSubjectCode}
                  onChange={(e) => setAnnSubjectCode(e.target.value)}
                  className="w-full px-3 py-2 bg-[var(--ev-surface-elevated)] border border-[var(--ev-hairline-strong)] text-xs"
                >
                  {SUBJECTS.map((s) => (
                    <option key={s.code} value={s.code}>
                      {s.code} — {s.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="ann-prio" className="block text-[11px] font-semibold uppercase tracking-wider mb-1">
                  Priority
                </label>
                <select
                  id="ann-prio"
                  value={annPriority}
                  onChange={(e) => setAnnPriority(e.target.value as AnnouncementPriority)}
                  className="w-full px-3 py-2 bg-[var(--ev-surface-elevated)] border border-[var(--ev-hairline-strong)] text-xs"
                >
                  <option value="General">General</option>
                  <option value="Important">Important</option>
                  <option value="Urgent">Urgent</option>
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="ann-author" className="block text-[11px] font-semibold uppercase tracking-wider mb-1">
                Author / Department
              </label>
              <input
                id="ann-author"
                type="text"
                value={annAuthor}
                onChange={(e) => setAnnAuthor(e.target.value)}
                className="w-full px-3 py-2 bg-[var(--ev-surface-elevated)] border border-[var(--ev-hairline-strong)] text-xs"
              />
            </div>

            <div>
              <label htmlFor="ann-body" className="block text-[11px] font-semibold uppercase tracking-wider mb-1">
                Announcement Content
              </label>
              <textarea
                id="ann-body"
                rows={4}
                required
                value={annContent}
                onChange={(e) => setAnnContent(e.target.value)}
                placeholder="Write clear academic notice details..."
                className="w-full px-3 py-2 bg-[var(--ev-surface-elevated)] border border-[var(--ev-hairline-strong)] text-xs"
              />
            </div>

            <button
              type="submit"
              className="w-full py-3 px-4 bg-[#151A17] text-[#D4F35E] text-xs font-semibold hover:bg-[#232b26] cursor-pointer"
            >
              {editingAnnouncementId ? 'Update Announcement' : 'Publish Announcement'}
            </button>
          </form>

          <div className="lg:col-span-7 space-y-4">
            <h2 className="font-display text-xl font-bold text-[var(--ev-charcoal)]">
              Published Announcements ({announcements.length})
            </h2>
            <div className="border border-[var(--ev-hairline)] bg-[var(--ev-surface-elevated)] divide-y divide-[var(--ev-hairline)]">
              {announcements.map((ann) => (
                <div
                  key={ann.id}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="text-[11px] font-mono text-[var(--ev-copper)] font-semibold">
                      {ann.priority} · {ann.subjectCode} · {ann.publishedAt}
                    </div>
                    <div className="font-display text-sm font-bold text-[var(--ev-charcoal)]">{ann.title}</div>
                    <p className="text-xs text-[var(--ev-muted)] line-clamp-2">{ann.content}</p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingAnnouncementId(ann.id);
                        setAnnTitle(ann.title);
                        setAnnSubjectCode(ann.subjectCode);
                        setAnnPriority(ann.priority);
                        setAnnAuthor(ann.author);
                        setAnnContent(ann.content);
                      }}
                      aria-label={`Edit ${ann.title}`}
                      className="p-2 border border-[var(--ev-hairline-strong)] text-[var(--ev-charcoal)] cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete({ kind: 'announcement', item: ann })}
                      aria-label={`Delete ${ann.title}`}
                      className="p-2 border border-[var(--ev-copper)]/40 text-[var(--ev-copper)] hover:bg-[var(--ev-copper)] hover:text-[#FAF8F3] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {confirmDelete && (
        <div
          className="fixed inset-0 z-50 bg-[#151A17]/75 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-confirm-title"
        >
          <div className="bg-[var(--ev-surface-elevated)] border border-[var(--ev-hairline-strong)] max-w-md w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-[var(--ev-copper)] shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-1">
                <h3 id="delete-confirm-title" className="font-display text-lg font-bold text-[var(--ev-charcoal)]">
                  Delete this {confirmDelete.kind}?
                </h3>
                <p className="text-xs text-[var(--ev-muted)]">
                  “{confirmDelete.item.title}” will be removed permanently across web and Android.
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                className="px-4 py-2 text-xs font-semibold border border-[var(--ev-hairline-strong)] text-[var(--ev-charcoal)] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void executeConfirmedDelete()}
                className="px-4 py-2 text-xs font-semibold bg-[var(--ev-copper)] text-[#FAF8F3] cursor-pointer"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
