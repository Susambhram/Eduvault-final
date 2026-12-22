import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Bot,
  CheckCircle2,
  ClipboardList,
  Database,
  Edit3,
  Eye,
  EyeOff,
  FileCode2,
  MailPlus,
  Megaphone,
  Plus,
  Search,
  Settings,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserCheck,
  UserMinus,
  Users,
  X,
} from 'lucide-react';
import { useEduVault } from '../../context/EduVaultContext';
import {
  AnnouncementItem,
  AssignmentItem,
  BranchName,
  GeminiChatModel,
  PracticeTest,
  ProjectContext,
  ResourceItem,
  SemesterName,
  SubjectInfo,
  UserProfileRecord,
} from '../../types/eduvault';

type AdminTab = 'overview' | 'faculty' | 'syllabus' | 'ai' | 'settings';
type ContentFilter = 'all' | 'resources' | 'assignments' | 'announcements' | 'tests';

const DEFAULT_MODEL_OPTIONS: Array<{
  id: GeminiChatModel;
  label: string;
  description: string;
}> = [
  {
    id: 'gemini-4-hydrogen',
    label: 'Gemini 4 Hydrogen',
    description: 'Balanced default tutor for syllabus explanations, code debugging, and viva prep.',
  },
  {
    id: 'gemini-helium',
    label: 'Gemini Helium',
    description: 'Fast, low-latency model ideal for high-traffic exam weeks and quick Q&A.',
  },
  {
    id: 'gemini-4-neon',
    label: 'Gemini 4 Neon',
    description: 'Strong multi-step reasoning for algorithms, math derivations, and lab reviews (requires paid API key).',
  },
  {
    id: 'gemini-4-carbon',
    label: 'Gemini 4 Carbon',
    description: 'Deep analytical model for complex engineering topics and faculty drafting (requires paid API key).',
  },
  {
    id: 'gemini-3.5-flash-lite',
    label: 'Gemini 3.5 Flash Lite',
    description: 'Lightweight model for instant definitions, summaries, and short clarifications.',
  },
];

const FAST_MODEL_OPTIONS: Array<{
  id: 'gemini-3.5-flash-lite' | 'gemini-helium';
  label: string;
  description: string;
}> = [
  {
    id: 'gemini-3.5-flash-lite',
    label: 'Gemini 3.5 Flash Lite',
    description: 'Lowest-cost quick responses when students toggle Fast mode.',
  },
  {
    id: 'gemini-helium',
    label: 'Gemini Helium',
    description: 'Higher quality fast responses with low latency.',
  },
];

const REDACTED_TEXT = '[Content redacted by administrator pending syllabus update.]';

type ConfirmAction =
  | { kind: 'revoke-invite'; email: string; name: string }
  | { kind: 'revoke-user'; user: UserProfileRecord }
  | { kind: 'revoke-legacy'; uid: string; email: string; name: string }
  | { kind: 'delete-branch'; id: string; name: string }
  | { kind: 'delete-subject'; id: string; label: string }
  | { kind: 'delete-resource'; item: ResourceItem }
  | { kind: 'delete-assignment'; item: AssignmentItem }
  | { kind: 'delete-announcement'; item: AnnouncementItem }
  | { kind: 'delete-test'; item: PracticeTest }
  | { kind: 'redact-resource'; item: ResourceItem }
  | { kind: 'redact-assignment'; item: AssignmentItem }
  | { kind: 'redact-announcement'; item: AnnouncementItem };

export const AdminPortalView: React.FC = () => {
  const {
    auth,
    appData,
    catalogSeeded,
    branchRecords,
    facultyInvites,
    registeredUsers,
    legacyAdmins,
    allResources,
    assignments,
    announcements,
    addFacultyEmail,
    promoteUserToFaculty,
    revokeFacultyMember,
    saveGlobalSettings,
    saveAiConfig,
    initializeSampleCatalog,
    createBranch,
    updateBranch,
    deleteBranch,
    createSubject,
    updateSubject,
    deleteSubject,
    updateLocalResource,
    deleteResource,
    updateAssignment,
    deleteAssignment,
    updateAnnouncement,
    deleteAnnouncement,
    deletePracticeTest,
    setPreviewResource,
    addToast,
  } = useEduVault();

  const [tab, setTab] = useState<AdminTab>('overview');
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [confirmAction, setConfirmAction] = useState<ConfirmAction | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!confirmAction || busy) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setConfirmAction(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [confirmAction, busy]);

  // Faculty email invite form
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteName, setInviteName] = useState('');
  const [inviteDept, setInviteDept] = useState<string>(appData.branches[0] || 'Computer Science');
  const [userSearch, setUserSearch] = useState('');

  // Branch form
  const [editingBranchId, setEditingBranchId] = useState<string | null>(null);
  const [branchName, setBranchName] = useState('');
  const [branchCode, setBranchCode] = useState('');

  // Subject / Syllabus form
  const [editingSubjectId, setEditingSubjectId] = useState<string | null>(null);
  const [subCode, setSubCode] = useState('');
  const [subName, setSubName] = useState('');
  const [subSemester, setSubSemester] = useState<SemesterName>(appData.semesters[0] || 'Semester 1');
  const [subCredits, setSubCredits] = useState(3);
  const [subBranches, setSubBranches] = useState<BranchName[]>(
    appData.branches[0] ? [appData.branches[0]] : ['Computer Science'],
  );

  // Content moderation filter
  const [contentFilter, setContentFilter] = useState<ContentFilter>('all');
  const [contentSearch, setContentSearch] = useState('');

  // AI settings form
  const [aiEnabled, setAiEnabled] = useState(appData.aiConfig.aiEnabled);
  const [defaultAiModel, setDefaultAiModel] = useState<GeminiChatModel>(appData.aiConfig.defaultAiModel);
  const [fastAiModel, setFastAiModel] = useState<'gemini-3.5-flash-lite' | 'gemini-helium'>(
    appData.aiConfig.fastAiModel,
  );
  const [promptDrafts, setPromptDrafts] = useState<string[]>(appData.suggestedPrompts);
  const [newPromptText, setNewPromptText] = useState('');

  // Global site settings form
  const [siteForm, setSiteForm] = useState<ProjectContext>(appData.projectContext);
  const [seeding, setSeeding] = useState(false);

  const showBanner = (type: 'ok' | 'err', text: string) => {
    setBanner({ type, text });
    window.setTimeout(() => setBanner(null), 5000);
  };

  const syncAiTab = () => {
    setAiEnabled(appData.aiConfig.aiEnabled);
    setDefaultAiModel(appData.aiConfig.defaultAiModel);
    setFastAiModel(appData.aiConfig.fastAiModel);
    setPromptDrafts(appData.suggestedPrompts);
  };

  const syncSettingsTab = () => {
    setSiteForm(appData.projectContext);
  };

  const handleTabChange = (next: AdminTab) => {
    if (next === 'ai') syncAiTab();
    if (next === 'settings') syncSettingsTab();
    setTab(next);
  };

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return registeredUsers;
    return registeredUsers.filter(
      (u) =>
        u.email.toLowerCase().includes(q) ||
        u.displayName.toLowerCase().includes(q) ||
        u.role.toLowerCase().includes(q) ||
        u.branch.toLowerCase().includes(q),
    );
  }, [registeredUsers, userSearch]);

  const otherLegacyAdmins = useMemo(
    () => legacyAdmins.filter((a) => a.uid !== auth.uid && a.email.toLowerCase() !== auth.email.toLowerCase()),
    [legacyAdmins, auth.uid, auth.email],
  );

  const filteredContent = useMemo(() => {
    const q = contentSearch.trim().toLowerCase();
    const match = (...parts: Array<string | undefined>) =>
      !q || parts.some((p) => (p || '').toLowerCase().includes(q));

    return {
      resources:
        contentFilter === 'all' || contentFilter === 'resources'
          ? allResources.filter((r) => match(r.title, r.subjectCode, r.subjectName, r.description, r.category))
          : [],
      assignments:
        contentFilter === 'all' || contentFilter === 'assignments'
          ? assignments.filter((a) => match(a.title, a.subjectCode, a.subjectName, a.description))
          : [],
      announcements:
        contentFilter === 'all' || contentFilter === 'announcements'
          ? announcements.filter((a) => match(a.title, a.subjectCode, a.content, a.priority))
          : [],
      tests:
        contentFilter === 'all' || contentFilter === 'tests'
          ? appData.practiceTests.filter((t) => match(t.title, t.subjectCode, t.subjectName, t.description))
          : [],
    };
  }, [contentFilter, contentSearch, allResources, assignments, announcements, appData.practiceTests]);

  if (auth.actualRole !== 'admin') {
    return null;
  }

  const handleAddFacultyInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteEmail.trim()) return;
    setBusy(true);
    try {
      await addFacultyEmail(
        inviteEmail.trim(),
        inviteName.trim() || 'Faculty Member',
        inviteDept || 'Computer Science',
      );
      setInviteEmail('');
      setInviteName('');
      showBanner('ok', 'Faculty email approved. They receive Faculty Console access as soon as they sign in.');
    } catch (err) {
      showBanner('err', err instanceof Error ? err.message : 'Could not add faculty email.');
    } finally {
      setBusy(false);
    }
  };

  const handleBranchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (branchName.trim().length < 2) {
      showBanner('err', 'Branch name must be at least 2 characters.');
      return;
    }
    setBusy(true);
    try {
      if (editingBranchId) {
        await updateBranch(editingBranchId, branchName.trim(), branchCode.trim() || 'BR');
        showBanner('ok', 'Engineering branch updated.');
      } else {
        await createBranch(branchName.trim(), branchCode.trim() || undefined);
        showBanner('ok', 'Engineering branch added.');
      }
      setEditingBranchId(null);
      setBranchName('');
      setBranchCode('');
    } catch (err) {
      showBanner('err', err instanceof Error ? err.message : 'Could not save branch.');
    } finally {
      setBusy(false);
    }
  };

  const resetSubjectForm = () => {
    setEditingSubjectId(null);
    setSubCode('');
    setSubName('');
    setSubSemester(appData.semesters[0] || 'Semester 1');
    setSubCredits(3);
    setSubBranches(appData.branches[0] ? [appData.branches[0]] : ['Computer Science']);
  };

  const handleSubjectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (subCode.trim().length < 2 || subName.trim().length < 2) {
      showBanner('err', 'Enter both a valid subject code and syllabus title.');
      return;
    }
    setBusy(true);
    try {
      const payload: Omit<SubjectInfo, 'id'> = {
        code: subCode.trim().toUpperCase(),
        name: subName.trim(),
        semester: subSemester,
        credits: subCredits,
        branches: subBranches.length > 0 ? subBranches : [appData.branches[0] || 'Computer Science'],
      };
      if (editingSubjectId) {
        await updateSubject(editingSubjectId, payload);
        showBanner('ok', `Updated syllabus subject ${payload.code}.`);
      } else {
        await createSubject(payload);
        showBanner('ok', `Added syllabus subject ${payload.code}.`);
      }
      resetSubjectForm();
    } catch (err) {
      showBanner('err', err instanceof Error ? err.message : 'Could not save subject.');
    } finally {
      setBusy(false);
    }
  };

  const toggleSubBranch = (branch: BranchName) => {
    setSubBranches((prev) =>
      prev.includes(branch) ? prev.filter((b) => b !== branch) : [...prev, branch],
    );
  };

  const handleSaveAiSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const nextConfig = { aiEnabled, defaultAiModel, fastAiModel };
      await saveGlobalSettings(appData.projectContext, promptDrafts, nextConfig);
      showBanner('ok', 'AI models, availability toggle, and starter prompts updated live.');
    } catch (err) {
      showBanner('err', err instanceof Error ? err.message : 'Could not save AI settings.');
    } finally {
      setBusy(false);
    }
  };

  const handleQuickAiToggle = async () => {
    const nextEnabled = !appData.aiConfig.aiEnabled;
    setBusy(true);
    try {
      await saveAiConfig({
        ...appData.aiConfig,
        aiEnabled: nextEnabled,
      });
      setAiEnabled(nextEnabled);
      showBanner('ok', nextEnabled ? 'AI Assistant resumed for users.' : 'AI Assistant paused globally.');
    } catch (err) {
      showBanner('err', err instanceof Error ? err.message : 'Could not update AI status.');
    } finally {
      setBusy(false);
    }
  };

  const handleAddPrompt = () => {
    const clean = newPromptText.trim();
    if (!clean) return;
    if (promptDrafts.length >= 12) {
      showBanner('err', 'Maximum of 12 starter prompts allowed.');
      return;
    }
    setPromptDrafts((prev) => [...prev, clean]);
    setNewPromptText('');
  };

  const handleSaveSiteSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await saveGlobalSettings(siteForm, appData.suggestedPrompts, appData.aiConfig);
      showBanner('ok', 'Global site configuration saved.');
    } catch (err) {
      showBanner('err', err instanceof Error ? err.message : 'Could not save site settings.');
    } finally {
      setBusy(false);
    }
  };

  const handleSeedCatalog = async () => {
    setSeeding(true);
    try {
      await initializeSampleCatalog(true);
      showBanner('ok', 'RRCE sample catalog synced to Cloud Firestore.');
    } catch (err) {
      showBanner('err', err instanceof Error ? err.message : 'Catalog sync failed.');
    } finally {
      setSeeding(false);
    }
  };

  const executeConfirmAction = async () => {
    if (!confirmAction) return;
    setBusy(true);
    try {
      switch (confirmAction.kind) {
        case 'revoke-invite':
          await revokeFacultyMember({ email: confirmAction.email });
          showBanner('ok', `Removed ${confirmAction.email} from approved faculty.`);
          break;
        case 'revoke-user':
          await revokeFacultyMember({ uid: confirmAction.user.uid, email: confirmAction.user.email });
          showBanner('ok', `Revoked faculty role for ${confirmAction.user.email}.`);
          break;
        case 'revoke-legacy':
          await revokeFacultyMember({
            uid: confirmAction.uid,
            email: confirmAction.email,
            isLegacyAdmin: true,
          });
          showBanner('ok', `Removed legacy faculty access for ${confirmAction.name}.`);
          break;
        case 'delete-branch':
          await deleteBranch(confirmAction.id);
          showBanner('ok', `Deleted branch "${confirmAction.name}".`);
          break;
        case 'delete-subject':
          await deleteSubject(confirmAction.id);
          showBanner('ok', `Deleted subject ${confirmAction.label}.`);
          break;
        case 'delete-resource':
          await deleteResource(confirmAction.item);
          showBanner('ok', `Deleted resource "${confirmAction.item.title}".`);
          break;
        case 'delete-assignment':
          await deleteAssignment(confirmAction.item.id);
          showBanner('ok', `Deleted assignment "${confirmAction.item.title}".`);
          break;
        case 'delete-announcement':
          await deleteAnnouncement(confirmAction.item.id);
          showBanner('ok', `Deleted announcement "${confirmAction.item.title}".`);
          break;
        case 'delete-test':
          await deletePracticeTest(confirmAction.item.id);
          showBanner('ok', `Deleted practice test "${confirmAction.item.title}".`);
          break;
        case 'redact-resource':
          await updateLocalResource(confirmAction.item.id, {
            description: REDACTED_TEXT,
            previewContent: REDACTED_TEXT,
            codeSnippet: '',
          });
          addToast('info', `Redacted "${confirmAction.item.title}".`);
          showBanner('ok', `Sensitive text redacted from "${confirmAction.item.title}".`);
          break;
        case 'redact-assignment':
          await updateAssignment(confirmAction.item.id, {
            description: REDACTED_TEXT,
          });
          addToast('info', `Redacted "${confirmAction.item.title}".`);
          showBanner('ok', `Sensitive text redacted from "${confirmAction.item.title}".`);
          break;
        case 'redact-announcement':
          await updateAnnouncement(confirmAction.item.id, {
            content: REDACTED_TEXT,
          });
          addToast('info', `Redacted "${confirmAction.item.title}".`);
          showBanner('ok', `Sensitive text redacted from "${confirmAction.item.title}".`);
          break;
      }
    } catch (err) {
      showBanner('err', err instanceof Error ? err.message : 'Action failed.');
    } finally {
      setBusy(false);
      setConfirmAction(null);
    }
  };

  const confirmDialogCopy = (() => {
    if (!confirmAction) return null;
    switch (confirmAction.kind) {
      case 'revoke-invite':
        return {
          title: 'Revoke faculty Gmail?',
          body: `${confirmAction.name} (${confirmAction.email}) will immediately lose faculty permissions on next check.`,
          cta: 'Revoke Access',
          destructive: true,
        };
      case 'revoke-user':
        return {
          title: 'Demote faculty member to student?',
          body: `${confirmAction.user.displayName} (${confirmAction.user.email}) will be removed from the faculty allowlist and downgraded to a student account.`,
          cta: 'Revoke Faculty',
          destructive: true,
        };
      case 'revoke-legacy':
        return {
          title: 'Remove legacy faculty entry?',
          body: `${confirmAction.name} (${confirmAction.email || confirmAction.uid}) will lose legacy UID-based faculty privileges.`,
          cta: 'Remove Entry',
          destructive: true,
        };
      case 'delete-branch':
        return {
          title: `Delete branch "${confirmAction.name}"?`,
          body: 'This removes the branch option from global dropdowns. Existing study resources remain intact.',
          cta: 'Delete Branch',
          destructive: true,
        };
      case 'delete-subject':
        return {
          title: `Delete syllabus subject ${confirmAction.label}?`,
          body: 'This removes the subject from the live syllabus catalog immediately.',
          cta: 'Delete Subject',
          destructive: true,
        };
      case 'delete-resource':
      case 'delete-assignment':
      case 'delete-announcement':
      case 'delete-test':
        return {
          title: 'Permanently delete this item?',
          body: `"${confirmAction.item.title}" will be removed immediately for all students and faculty.`,
          cta: 'Delete Permanently',
          destructive: true,
        };
      case 'redact-resource':
      case 'redact-assignment':
      case 'redact-announcement':
        return {
          title: 'Redact sensitive text?',
          body: `The body text of "${confirmAction.item.title}" will be replaced immediately with a redacted administrator notice.`,
          cta: 'Redact Now',
          destructive: false,
        };
    }
  })();

  const navTabs: Array<{ id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'overview', label: 'Overview', icon: Shield },
    { id: 'faculty', label: 'Faculty Emails', icon: MailPlus },
    { id: 'syllabus', label: 'Syllabus & Content', icon: BookOpen },
    { id: 'ai', label: 'AI Models', icon: Bot },
    { id: 'settings', label: 'Site Settings', icon: Settings },
  ];

  const totalFacultyCount = facultyInvites.length;
  const studentCount = registeredUsers.filter((u) => u.role === 'student').length;

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-5 border-b border-[var(--ev-hairline)] pb-6">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-[var(--ev-copper)]">
            <ShieldCheck className="w-4 h-4" aria-hidden="true" />
            <span>Sole Super Administrator · {auth.email}</span>
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[var(--ev-charcoal)]">
            Admin Control Portal
          </h1>
          <p className="text-sm text-[var(--ev-muted)] max-w-2xl">
            Manage approved faculty Gmail accounts, edit the live syllabus, redact or remove sensitive content,
            switch active AI models, and configure global site details.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Admin Portal Sections">
          {navTabs.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={tab === item.id}
                onClick={() => handleTabChange(item.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                  tab === item.id
                    ? 'bg-[#151A17] text-[#D4F35E] border-[#151A17]'
                    : 'bg-[var(--ev-surface)] text-[var(--ev-charcoal)] border-[var(--ev-hairline)] hover:border-[var(--ev-forest)]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {banner && (
        <div
          role={banner.type === 'err' ? 'alert' : 'status'}
          className={`p-4 border text-xs flex items-center gap-2.5 ${
            banner.type === 'ok'
              ? 'border-[var(--ev-forest)] bg-[var(--ev-forest)]/10 text-[var(--ev-charcoal)]'
              : 'border-[var(--ev-copper)] bg-[var(--ev-copper)]/10 text-[var(--ev-charcoal)]'
          }`}
        >
          {banner.type === 'ok' ? (
            <CheckCircle2 className="w-4 h-4 text-[var(--ev-forest)] shrink-0" aria-hidden="true" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-[var(--ev-copper)] shrink-0" aria-hidden="true" />
          )}
          <span>{banner.text}</span>
        </div>
      )}

      {/* 1. OVERVIEW */}
      {tab === 'overview' && (
        <div className="space-y-8">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { label: 'Registered Users', value: registeredUsers.length, note: `${studentCount} students`, icon: Users },
              { label: 'Approved Faculty', value: totalFacultyCount, note: 'Gmail allowlist', icon: MailPlus },
              { label: 'Study Resources', value: allResources.length, note: 'PDFs, notes & labs', icon: BookOpen },
              { label: 'Syllabus Subjects', value: appData.subjects.length, note: `${appData.branches.length} branches`, icon: Database },
              { label: 'Assignments', value: assignments.length, note: 'Active coursework', icon: ClipboardList },
              { label: 'Announcements', value: announcements.length, note: 'Campus notices', icon: Megaphone },
              { label: 'Practice Tests', value: appData.practiceTests.length, note: 'Mock exams', icon: FileCode2 },
              {
                label: 'AI Assistant',
                value: appData.aiConfig.aiEnabled ? 'Active' : 'Paused',
                note: appData.aiConfig.defaultAiModel,
                icon: Bot,
              },
            ].map((card) => {
              const Icon = card.icon;
              return (
                <div
                  key={card.label}
                  className="p-5 bg-[var(--ev-surface-elevated)] border border-[var(--ev-hairline)] space-y-2"
                >
                  <div className="flex items-center justify-between text-[var(--ev-muted)]">
                    <span className="text-[11px] font-semibold uppercase tracking-wider">{card.label}</span>
                    <Icon className="w-4 h-4 text-[var(--ev-forest)]" aria-hidden="true" />
                  </div>
                  <div className="font-display text-2xl font-bold text-[var(--ev-charcoal)] tabular-nums">
                    {card.value}
                  </div>
                  <div className="text-[11px] font-mono text-[var(--ev-muted)] truncate">{card.note}</div>
                </div>
              );
            })}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 bg-[#151A17] text-[#F5F2EA] p-6 space-y-4">
              <div className="text-xs font-semibold uppercase tracking-[0.14em] text-[#D4F35E]">
                Quick Administration Actions
              </div>
              <p className="text-xs text-[#F5F2EA]/75 leading-relaxed max-w-xl">
                You hold exclusive administrator privileges for {appData.projectContext.productName}. Only your
                verified Google account ({auth.email}) can add or remove faculty, switch AI models, edit the
                syllabus, or adjust global settings.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => handleTabChange('faculty')}
                  className="px-4 py-3 text-left bg-[#1E2621] border border-[#F5F2EA]/15 hover:border-[#D4F35E] transition-colors cursor-pointer"
                >
                  <div className="text-xs font-bold text-[#D4F35E]">Add Faculty Gmail</div>
                  <div className="text-[11px] text-[#F5F2EA]/65 mt-0.5">Grant or revoke teaching access</div>
                </button>
                <button
                  type="button"
                  onClick={() => handleTabChange('syllabus')}
                  className="px-4 py-3 text-left bg-[#1E2621] border border-[#F5F2EA]/15 hover:border-[#D4F35E] transition-colors cursor-pointer"
                >
                  <div className="text-xs font-bold text-[#D4F35E]">Edit Syllabus / Redact</div>
                  <div className="text-[11px] text-[#F5F2EA]/65 mt-0.5">Update subjects or hide sensitive text</div>
                </button>
                <button
                  type="button"
                  onClick={() => handleTabChange('ai')}
                  className="px-4 py-3 text-left bg-[#1E2621] border border-[#F5F2EA]/15 hover:border-[#D4F35E] transition-colors cursor-pointer"
                >
                  <div className="text-xs font-bold text-[#F5F2EA]">Configure AI Models</div>
                  <div className="text-[11px] text-[#F5F2EA]/65 mt-0.5">Switch models, pause AI &amp; edit prompts</div>
                </button>
                <button
                  type="button"
                  onClick={() => handleTabChange('settings')}
                  className="px-4 py-3 text-left bg-[#1E2621] border border-[#F5F2EA]/15 hover:border-[#D4F35E] transition-colors cursor-pointer"
                >
                  <div className="text-xs font-bold text-[#F5F2EA]">Global Site Settings</div>
                  <div className="text-[11px] text-[#F5F2EA]/65 mt-0.5">Branding, institution &amp; academic cycle</div>
                </button>
              </div>
            </div>

            <div className="lg:col-span-5 bg-[var(--ev-surface)] border border-[var(--ev-hairline)] p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-[var(--ev-hairline)] pb-3">
                <h2 className="font-display text-lg font-bold text-[var(--ev-charcoal)]">
                  AI &amp; Catalog Controls
                </h2>
                <Sparkles className="w-4 h-4 text-[var(--ev-forest)]" aria-hidden="true" />
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between gap-3 p-3.5 bg-[var(--ev-surface-elevated)] border border-[var(--ev-hairline)]">
                  <div>
                    <div className="text-xs font-bold text-[var(--ev-charcoal)]">Global AI Assistant</div>
                    <div className="text-[11px] text-[var(--ev-muted)]">
                      {appData.aiConfig.aiEnabled
                        ? `Running on ${appData.aiConfig.defaultAiModel}`
                        : 'Paused for students and faculty'}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleQuickAiToggle()}
                    className={`px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                      appData.aiConfig.aiEnabled
                        ? 'bg-[var(--ev-copper)] text-[#FAF8F3]'
                        : 'bg-[var(--ev-forest)] text-[#FAF8F3]'
                    }`}
                  >
                    {appData.aiConfig.aiEnabled ? 'Pause AI' : 'Resume AI'}
                  </button>
                </div>

                <div className="p-3.5 bg-[var(--ev-surface-elevated)] border border-[var(--ev-hairline)] space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-[var(--ev-charcoal)]">Sample Catalog Status</span>
                    <span className="font-mono text-[11px] text-[var(--ev-forest)]">
                      {catalogSeeded ? 'Synced' : 'Not synced'}
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={seeding}
                    onClick={() => void handleSeedCatalog()}
                    className="w-full px-4 py-2 bg-[#151A17] text-[#D4F35E] text-xs font-semibold hover:bg-[#232b26] disabled:opacity-50 cursor-pointer"
                  >
                    {seeding ? 'Syncing Catalog…' : 'Sync / Restore Sample Catalog'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 2. FACULTY EMAILS */}
      {tab === 'faculty' && (
        <div className="space-y-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <form
              onSubmit={(e) => void handleAddFacultyInvite(e)}
              className="lg:col-span-5 bg-[var(--ev-surface)] border border-[var(--ev-hairline)] p-6 space-y-4"
            >
              <div className="flex items-center gap-2 border-b border-[var(--ev-hairline)] pb-3">
                <MailPlus className="w-5 h-5 text-[var(--ev-forest)]" aria-hidden="true" />
                <h2 className="font-display text-lg font-bold text-[var(--ev-charcoal)]">
                  Add Faculty Gmail
                </h2>
              </div>
              <p className="text-xs text-[var(--ev-muted)] leading-relaxed">
                Enter the faculty member&apos;s verified Gmail or college email address. They gain access to
                Faculty Console and Lab Editor — they cannot add other faculty or change Admin settings.
              </p>
              <div>
                <label htmlFor="admin-fac-email" className="block text-[11px] font-semibold uppercase tracking-wider mb-1">
                  Faculty Gmail / Email
                </label>
                <input
                  id="admin-fac-email"
                  type="email"
                  required
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="professor@gmail.com"
                  className="w-full px-3 py-2.5 bg-[var(--ev-surface-elevated)] border border-[var(--ev-hairline-strong)] text-xs"
                />
              </div>
              <div>
                <label htmlFor="admin-fac-name" className="block text-[11px] font-semibold uppercase tracking-wider mb-1">
                  Full Name
                </label>
                <input
                  id="admin-fac-name"
                  type="text"
                  required
                  value={inviteName}
                  onChange={(e) => setInviteName(e.target.value)}
                  placeholder="Prof. Kavitha R."
                  className="w-full px-3 py-2.5 bg-[var(--ev-surface-elevated)] border border-[var(--ev-hairline-strong)] text-xs"
                />
              </div>
              <div>
                <label htmlFor="admin-fac-dept" className="block text-[11px] font-semibold uppercase tracking-wider mb-1">
                  Department / Branch
                </label>
                <select
                  id="admin-fac-dept"
                  value={inviteDept}
                  onChange={(e) => setInviteDept(e.target.value)}
                  className="w-full px-3 py-2.5 bg-[var(--ev-surface-elevated)] border border-[var(--ev-hairline-strong)] text-xs"
                >
                  {appData.branches.map((branch) => (
                    <option key={branch} value={branch}>
                      {branch}
                    </option>
                  ))}
                  <option value="First Year / Basic Sciences">First Year / Basic Sciences</option>
                </select>
              </div>
              <button
                type="submit"
                disabled={busy}
                className="w-full py-2.5 px-4 bg-[#151A17] text-[#D4F35E] text-xs font-semibold hover:bg-[#232b26] disabled:opacity-50 cursor-pointer"
              >
                {busy ? 'Saving…' : 'Approve Faculty Gmail'}
              </button>
            </form>

            <div className="lg:col-span-7 space-y-5">
              <div className="bg-[var(--ev-surface-elevated)] border border-[var(--ev-hairline)]">
                <div className="px-5 py-3.5 bg-[var(--ev-surface)] border-b border-[var(--ev-hairline)] flex items-center justify-between">
                  <h2 className="font-display text-base font-bold text-[var(--ev-charcoal)]">
                    Approved Faculty Allowlist ({facultyInvites.length})
                  </h2>
                  <span className="text-[11px] font-mono text-[var(--ev-forest)]">Email-verified</span>
                </div>
                {facultyInvites.length === 0 ? (
                  <div className="p-6 text-xs text-[var(--ev-muted)]">
                    No faculty Gmail addresses added yet. Only your Super Admin account has elevated access.
                  </div>
                ) : (
                  <div className="divide-y divide-[var(--ev-hairline)]">
                    {facultyInvites.map((invite) => (
                      <div
                        key={invite.email}
                        className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-[var(--ev-charcoal)] truncate">
                            {invite.displayName}
                          </div>
                          <div className="text-xs font-mono text-[var(--ev-muted)] truncate">
                            {invite.email} · {invite.department}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmAction({
                              kind: 'revoke-invite',
                              email: invite.email,
                              name: invite.displayName,
                            })
                          }
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border border-[var(--ev-copper)]/40 text-[var(--ev-copper)] hover:bg-[var(--ev-copper)] hover:text-[#FAF8F3] cursor-pointer shrink-0"
                        >
                          <UserMinus className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Revoke</span>
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {otherLegacyAdmins.length > 0 && (
                <div className="bg-[var(--ev-surface-elevated)] border border-[var(--ev-copper)]/40">
                  <div className="px-5 py-3 bg-[var(--ev-copper)]/10 border-b border-[var(--ev-copper)]/25 flex items-center gap-2">
                    <ShieldAlert className="w-4 h-4 text-[var(--ev-copper)]" aria-hidden="true" />
                    <span className="text-xs font-bold text-[var(--ev-charcoal)]">
                      Legacy UID Faculty Entries ({otherLegacyAdmins.length})
                    </span>
                  </div>
                  <div className="divide-y divide-[var(--ev-hairline)]">
                    {otherLegacyAdmins.map((entry) => (
                      <div key={entry.uid} className="px-5 py-3 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-[var(--ev-charcoal)]">
                            {entry.displayName}
                          </div>
                          <div className="text-[11px] font-mono text-[var(--ev-muted)] truncate">
                            {entry.email || entry.uid}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmAction({
                              kind: 'revoke-legacy',
                              uid: entry.uid,
                              email: entry.email,
                              name: entry.displayName,
                            })
                          }
                          className="px-3 py-1.5 text-xs font-semibold border border-[var(--ev-copper)] text-[var(--ev-copper)] hover:bg-[var(--ev-copper)] hover:text-[#FAF8F3] cursor-pointer"
                        >
                          Remove
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Registered Users Directory */}
          <div className="bg-[var(--ev-surface-elevated)] border border-[var(--ev-hairline)]">
            <div className="px-5 py-4 bg-[var(--ev-surface)] border-b border-[var(--ev-hairline)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-bold text-[var(--ev-charcoal)]">
                  Registered Users ({registeredUsers.length})
                </h2>
                <p className="text-[11px] text-[var(--ev-muted)]">
                  Promote an existing verified account to Faculty or revoke back to Student.
                </p>
              </div>
              <div className="relative w-full sm:w-64">
                <Search className="w-3.5 h-3.5 text-[var(--ev-muted)] absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                <input
                  type="search"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder="Filter by email or name..."
                  className="w-full pl-8 pr-3 py-1.5 bg-[var(--ev-surface-elevated)] border border-[var(--ev-hairline-strong)] text-xs"
                />
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[var(--ev-surface)] border-b border-[var(--ev-hairline)] text-[11px] uppercase tracking-wider text-[var(--ev-muted)]">
                  <tr>
                    <th className="px-5 py-2.5 font-semibold">Member</th>
                    <th className="px-5 py-2.5 font-semibold">Branch / Sem</th>
                    <th className="px-5 py-2.5 font-semibold">Role</th>
                    <th className="px-5 py-2.5 font-semibold text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--ev-hairline)]">
                  {filteredUsers.map((user) => (
                    <tr key={user.uid}>
                      <td className="px-5 py-3">
                        <div className="font-semibold text-[var(--ev-charcoal)]">{user.displayName}</div>
                        <div className="font-mono text-[11px] text-[var(--ev-muted)]">{user.email}</div>
                      </td>
                      <td className="px-5 py-3 text-[var(--ev-muted)]">
                        {user.branch || '—'} · {user.semester || '—'}
                      </td>
                      <td className="px-5 py-3">
                        <span
                          className={`inline-block px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide ${
                            user.role === 'admin'
                              ? 'bg-[#151A17] text-[#D4F35E]'
                              : user.role === 'faculty'
                                ? 'bg-[var(--ev-forest)] text-[#FAF8F3]'
                                : 'bg-[var(--ev-surface)] text-[var(--ev-muted)] border border-[var(--ev-hairline)]'
                          }`}
                        >
                          {user.role}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-right">
                        {user.role === 'admin' ? (
                          <span className="text-[11px] font-mono text-[var(--ev-muted)]">Sole Admin</span>
                        ) : user.role === 'faculty' ? (
                          <button
                            type="button"
                            onClick={() => setConfirmAction({ kind: 'revoke-user', user })}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold border border-[var(--ev-copper)]/40 text-[var(--ev-copper)] hover:bg-[var(--ev-copper)] hover:text-[#FAF8F3] cursor-pointer"
                          >
                            <UserMinus className="w-3 h-3" aria-hidden="true" />
                            <span>Revoke</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void promoteUserToFaculty(user)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold border border-[var(--ev-forest)]/40 text-[var(--ev-forest)] hover:bg-[var(--ev-forest)] hover:text-[#FAF8F3] cursor-pointer"
                          >
                            <UserCheck className="w-3 h-3" aria-hidden="true" />
                            <span>Make Faculty</span>
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                  {filteredUsers.length === 0 && (
                    <tr>
                      <td colSpan={4} className="px-5 py-6 text-center text-[var(--ev-muted)]">
                        No matching users found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 3. SYLLABUS & CONTENT CONTROL */}
      {tab === 'syllabus' && (
        <div className="space-y-10">
          {/* Branches + Subjects Editors */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-5 space-y-4">
              <form
                onSubmit={(e) => void handleBranchSubmit(e)}
                className="bg-[var(--ev-surface)] border border-[var(--ev-hairline)] p-5 space-y-3"
              >
                <div className="flex items-center justify-between border-b border-[var(--ev-hairline)] pb-2.5">
                  <h2 className="font-display text-base font-bold text-[var(--ev-charcoal)]">
                    {editingBranchId ? 'Edit Branch' : 'Add Branch'}
                  </h2>
                  {editingBranchId && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingBranchId(null);
                        setBranchName('');
                        setBranchCode('');
                      }}
                      className="text-xs text-[var(--ev-muted)] hover:text-[var(--ev-charcoal)] cursor-pointer"
                    >
                      Cancel
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <input
                    type="text"
                    required
                    value={branchName}
                    onChange={(e) => setBranchName(e.target.value)}
                    placeholder="Branch name"
                    className="sm:col-span-2 px-3 py-2 bg-[var(--ev-surface-elevated)] border border-[var(--ev-hairline-strong)] text-xs"
                  />
                  <input
                    type="text"
                    value={branchCode}
                    onChange={(e) => setBranchCode(e.target.value.toUpperCase())}
                    placeholder="Code (CSE)"
                    className="px-3 py-2 bg-[var(--ev-surface-elevated)] border border-[var(--ev-hairline-strong)] text-xs font-mono"
                  />
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-4 py-2 bg-[#151A17] text-[#D4F35E] text-xs font-semibold cursor-pointer"
                >
                  {editingBranchId ? 'Update Branch' : 'Add Branch'}
                </button>
              </form>

              <div className="bg-[var(--ev-surface-elevated)] border border-[var(--ev-hairline)] divide-y divide-[var(--ev-hairline)]">
                <div className="px-4 py-2.5 bg-[var(--ev-surface)] text-xs font-semibold text-[var(--ev-charcoal)]">
                  Engineering Branches ({branchRecords.length})
                </div>
                {branchRecords.map((br) => (
                  <div key={br.id} className="px-4 py-2.5 flex items-center justify-between gap-2 text-xs">
                    <div>
                      <span className="font-semibold text-[var(--ev-charcoal)]">{br.name}</span>{' '}
                      <span className="font-mono text-[11px] text-[var(--ev-muted)]">({br.code})</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingBranchId(br.id);
                          setBranchName(br.name);
                          setBranchCode(br.code);
                        }}
                        aria-label={`Edit ${br.name}`}
                        className="p-1.5 border border-[var(--ev-hairline-strong)] cursor-pointer"
                      >
                        <Edit3 className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmAction({ kind: 'delete-branch', id: br.id, name: br.name })}
                        aria-label={`Delete ${br.name}`}
                        className="p-1.5 border border-[var(--ev-copper)]/40 text-[var(--ev-copper)] cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-7 space-y-4">
              <form
                onSubmit={(e) => void handleSubjectSubmit(e)}
                className="bg-[var(--ev-surface)] border border-[var(--ev-hairline)] p-5 space-y-4"
              >
                <div className="flex items-center justify-between border-b border-[var(--ev-hairline)] pb-2.5">
                  <h2 className="font-display text-base font-bold text-[var(--ev-charcoal)]">
                    {editingSubjectId ? 'Edit Updated Syllabus Subject' : 'Add Syllabus Subject'}
                  </h2>
                  {editingSubjectId && (
                    <button
                      type="button"
                      onClick={resetSubjectForm}
                      className="text-xs text-[var(--ev-muted)] hover:text-[var(--ev-charcoal)] cursor-pointer"
                    >
                      Cancel Edit
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <div>
                    <label htmlFor="sub-code" className="block text-[11px] font-semibold uppercase tracking-wider mb-1">
                      Code
                    </label>
                    <input
                      id="sub-code"
                      type="text"
                      required
                      value={subCode}
                      onChange={(e) => setSubCode(e.target.value.toUpperCase())}
                      placeholder="BCS301"
                      className="w-full px-3 py-2 bg-[var(--ev-surface-elevated)] border border-[var(--ev-hairline-strong)] text-xs font-mono"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label htmlFor="sub-name" className="block text-[11px] font-semibold uppercase tracking-wider mb-1">
                      Syllabus Title
                    </label>
                    <input
                      id="sub-name"
                      type="text"
                      required
                      value={subName}
                      onChange={(e) => setSubName(e.target.value)}
                      placeholder="Mathematics for Computer Science"
                      className="w-full px-3 py-2 bg-[var(--ev-surface-elevated)] border border-[var(--ev-hairline-strong)] text-xs"
                    />
                  </div>
                  <div>
                    <label htmlFor="sub-credits" className="block text-[11px] font-semibold uppercase tracking-wider mb-1">
                      Credits
                    </label>
                    <input
                      id="sub-credits"
                      type="number"
                      min={1}
                      max={10}
                      value={subCredits}
                      onChange={(e) => setSubCredits(Number(e.target.value))}
                      className="w-full px-3 py-2 bg-[var(--ev-surface-elevated)] border border-[var(--ev-hairline-strong)] text-xs"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-start">
                  <div>
                    <label htmlFor="sub-sem" className="block text-[11px] font-semibold uppercase tracking-wider mb-1">
                      Semester
                    </label>
                    <select
                      id="sub-sem"
                      value={subSemester}
                      onChange={(e) => setSubSemester(e.target.value as SemesterName)}
                      className="w-full px-3 py-2 bg-[var(--ev-surface-elevated)] border border-[var(--ev-hairline-strong)] text-xs"
                    >
                      {appData.semesters.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-2 space-y-1.5">
                    <span className="block text-[11px] font-semibold uppercase tracking-wider">Branches</span>
                    <div className="flex flex-wrap gap-2">
                      {appData.branches.map((br) => (
                        <label
                          key={br}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-[var(--ev-surface-elevated)] border border-[var(--ev-hairline-strong)] text-[11px] cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={subBranches.includes(br)}
                            onChange={() => toggleSubBranch(br)}
                          />
                          <span>{br}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={busy}
                  className="px-5 py-2.5 bg-[#151A17] text-[#D4F35E] text-xs font-semibold cursor-pointer"
                >
                  {editingSubjectId ? 'Save Syllabus Update' : 'Add Subject to Syllabus'}
                </button>
              </form>

              <div className="bg-[var(--ev-surface-elevated)] border border-[var(--ev-hairline)] divide-y divide-[var(--ev-hairline)] max-h-80 overflow-y-auto">
                <div className="px-4 py-2.5 bg-[var(--ev-surface)] text-xs font-semibold text-[var(--ev-charcoal)] sticky top-0">
                  Live Syllabus Subjects ({appData.subjects.length})
                </div>
                {appData.subjects.map((sub) => (
                  <div key={sub.id || sub.code} className="px-4 py-3 flex items-center justify-between gap-3 text-xs">
                    <div className="min-w-0">
                      <div className="font-semibold text-[var(--ev-charcoal)] truncate">
                        <span className="font-mono text-[var(--ev-forest)] mr-2">{sub.code}</span>
                        {sub.name}
                      </div>
                      <div className="text-[11px] text-[var(--ev-muted)]">
                        {sub.semester} · {sub.credits} credits · {(sub.branches || []).join(', ')}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingSubjectId(sub.id || `sub-${sub.code.toLowerCase()}`);
                          setSubCode(sub.code);
                          setSubName(sub.name);
                          setSubSemester(sub.semester);
                          setSubCredits(sub.credits);
                          setSubBranches(sub.branches || []);
                        }}
                        aria-label={`Edit ${sub.code}`}
                        className="p-1.5 border border-[var(--ev-hairline-strong)] cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmAction({
                            kind: 'delete-subject',
                            id: sub.id || `sub-${sub.code.toLowerCase()}`,
                            label: `${sub.code} (${sub.name})`,
                          })
                        }
                        aria-label={`Delete ${sub.code}`}
                        className="p-1.5 border border-[var(--ev-copper)]/40 text-[var(--ev-copper)] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Sensitive Content Control */}
          <div className="bg-[var(--ev-surface-elevated)] border border-[var(--ev-hairline)]">
            <div className="px-5 py-4 bg-[var(--ev-surface)] border-b border-[var(--ev-hairline)] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-lg font-bold text-[var(--ev-charcoal)]">
                  Sensitive Content Redaction &amp; Takedown
                </h2>
                <p className="text-xs text-[var(--ev-muted)]">
                  Instantly redact leaked or outdated syllabus text, preview items, or permanently delete entries across the entire app.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-[var(--ev-muted)] absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                  <input
                    type="search"
                    value={contentSearch}
                    onChange={(e) => setContentSearch(e.target.value)}
                    placeholder="Search title, code, text..."
                    className="pl-8 pr-3 py-1.5 bg-[var(--ev-surface-elevated)] border border-[var(--ev-hairline-strong)] text-xs w-52"
                  />
                </div>
                {(['all', 'resources', 'assignments', 'announcements', 'tests'] as ContentFilter[]).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setContentFilter(f)}
                    className={`px-2.5 py-1.5 text-[11px] font-semibold capitalize border cursor-pointer ${
                      contentFilter === f
                        ? 'bg-[#151A17] text-[#D4F35E] border-[#151A17]'
                        : 'bg-[var(--ev-surface-elevated)] border-[var(--ev-hairline-strong)] text-[var(--ev-charcoal)]'
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
            </div>

            <div className="divide-y divide-[var(--ev-hairline)] max-h-[520px] overflow-y-auto">
              {filteredContent.resources.map((res) => (
                <div key={`r-${res.id}`} className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-[11px] font-mono text-[var(--ev-forest)] font-semibold">
                      RESOURCE · {res.subjectCode} · {res.category} · {res.fileType}
                    </div>
                    <div className="text-sm font-semibold text-[var(--ev-charcoal)] truncate">{res.title}</div>
                    <div className="text-xs text-[var(--ev-muted)] line-clamp-1">{res.description}</div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setPreviewResource(res)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold border border-[var(--ev-hairline-strong)] cursor-pointer"
                    >
                      <Eye className="w-3 h-3" aria-hidden="true" />
                      <span>Preview</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmAction({ kind: 'redact-resource', item: res })}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold border border-[var(--ev-copper)]/40 text-[var(--ev-copper)] cursor-pointer"
                    >
                      <EyeOff className="w-3 h-3" aria-hidden="true" />
                      <span>Redact</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmAction({ kind: 'delete-resource', item: res })}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold bg-[var(--ev-copper)] text-[#FAF8F3] cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" aria-hidden="true" />
                      <span>Delete</span>
                    </button>
                  </div>
                </div>
              ))}

              {filteredContent.assignments.map((asg) => (
                <div key={`a-${asg.id}`} className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-[11px] font-mono text-[var(--ev-copper)] font-semibold">
                      ASSIGNMENT · {asg.subjectCode} · Due {asg.dueDate}
                    </div>
                    <div className="text-sm font-semibold text-[var(--ev-charcoal)] truncate">{asg.title}</div>
                    <div className="text-xs text-[var(--ev-muted)] line-clamp-1">{asg.description}</div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setConfirmAction({ kind: 'redact-assignment', item: asg })}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold border border-[var(--ev-copper)]/40 text-[var(--ev-copper)] cursor-pointer"
                    >
                      <EyeOff className="w-3 h-3" aria-hidden="true" />
                      <span>Redact</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmAction({ kind: 'delete-assignment', item: asg })}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold bg-[var(--ev-copper)] text-[#FAF8F3] cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" aria-hidden="true" />
                      <span>Delete</span>
                    </button>
                  </div>
                </div>
              ))}

              {filteredContent.announcements.map((ann) => (
                <div key={`n-${ann.id}`} className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-[11px] font-mono text-[var(--ev-copper)] font-semibold">
                      NOTICE · {ann.priority} · {ann.subjectCode}
                    </div>
                    <div className="text-sm font-semibold text-[var(--ev-charcoal)] truncate">{ann.title}</div>
                    <div className="text-xs text-[var(--ev-muted)] line-clamp-1">{ann.content}</div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setConfirmAction({ kind: 'redact-announcement', item: ann })}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold border border-[var(--ev-copper)]/40 text-[var(--ev-copper)] cursor-pointer"
                    >
                      <EyeOff className="w-3 h-3" aria-hidden="true" />
                      <span>Redact</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmAction({ kind: 'delete-announcement', item: ann })}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold bg-[var(--ev-copper)] text-[#FAF8F3] cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" aria-hidden="true" />
                      <span>Delete</span>
                    </button>
                  </div>
                </div>
              ))}

              {filteredContent.tests.map((test) => (
                <div key={`t-${test.id}`} className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-[11px] font-mono text-[var(--ev-forest)] font-semibold">
                      PRACTICE TEST · {test.subjectCode} · {test.questions.length} questions
                    </div>
                    <div className="text-sm font-semibold text-[var(--ev-charcoal)] truncate">{test.title}</div>
                    <div className="text-xs text-[var(--ev-muted)] line-clamp-1">{test.description}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setConfirmAction({ kind: 'delete-test', item: test })}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold bg-[var(--ev-copper)] text-[#FAF8F3] cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3 h-3" aria-hidden="true" />
                    <span>Delete</span>
                  </button>
                </div>
              ))}

              {filteredContent.resources.length +
                filteredContent.assignments.length +
                filteredContent.announcements.length +
                filteredContent.tests.length ===
                0 && (
                <div className="px-5 py-8 text-center text-xs text-[var(--ev-muted)]">
                  No matching content found.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 4. AI MODELS */}
      {tab === 'ai' && (
        <form onSubmit={(e) => void handleSaveAiSettings(e)} className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 bg-[var(--ev-surface)] border border-[var(--ev-hairline)] p-6 space-y-6">
            <div className="flex items-center justify-between gap-4 border-b border-[var(--ev-hairline)] pb-4">
              <div>
                <h2 className="font-display text-lg font-bold text-[var(--ev-charcoal)]">
                  Active AI Models
                </h2>
                <p className="text-xs text-[var(--ev-muted)]">
                  Changes sync in real time to both the AI Study Assistant page and quick chat drawer.
                </p>
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  checked={aiEnabled}
                  onChange={(e) => setAiEnabled(e.target.checked)}
                />
                <span>{aiEnabled ? 'AI Enabled' : 'AI Paused'}</span>
              </label>
            </div>

            <div className="space-y-2.5">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ev-muted)]">
                Standard Model
              </div>
              <div className="grid grid-cols-1 gap-2">
                {DEFAULT_MODEL_OPTIONS.map((opt) => (
                  <label
                    key={opt.id}
                    className={`p-3.5 border flex items-start gap-3 cursor-pointer transition-colors ${
                      defaultAiModel === opt.id
                        ? 'bg-[#151A17] text-[#F5F2EA] border-[#151A17]'
                        : 'bg-[var(--ev-surface-elevated)] border-[var(--ev-hairline-strong)] hover:border-[var(--ev-forest)]'
                    }`}
                  >
                    <input
                      type="radio"
                      name="default-ai-model"
                      checked={defaultAiModel === opt.id}
                      onChange={() => setDefaultAiModel(opt.id)}
                      className="mt-1"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold">{opt.label}</span>
                        <span
                          className={`text-[11px] font-mono ${
                            defaultAiModel === opt.id ? 'text-[#D4F35E]' : 'text-[var(--ev-muted)]'
                          }`}
                        >
                          {opt.id}
                        </span>
                      </div>
                      <p
                        className={`text-xs mt-0.5 ${
                          defaultAiModel === opt.id ? 'text-[#F5F2EA]/75' : 'text-[var(--ev-muted)]'
                        }`}
                      >
                        {opt.description}
                      </p>
                    </div>
                  </label>
                ))}
              </div>
            </div>

            <div className="space-y-2.5">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ev-muted)]">
                Fast Mode Model
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {FAST_MODEL_OPTIONS.map((opt) => (
                  <label
                    key={opt.id}
                    className={`p-3.5 border flex items-start gap-2.5 cursor-pointer transition-colors ${
                      fastAiModel === opt.id
                        ? 'bg-[var(--ev-forest)] text-[#FAF8F3] border-[var(--ev-forest)]'
                        : 'bg-[var(--ev-surface-elevated)] border-[var(--ev-hairline-strong)]'
                    }`}
                  >
                    <input
                      type="radio"
                      name="fast-ai-model"
                      checked={fastAiModel === opt.id}
                      onChange={() => setFastAiModel(opt.id)}
                      className="mt-1"
                    />
                    <div>
                      <div className="text-xs font-bold">{opt.label}</div>
                      <div
                        className={`text-[11px] mt-0.5 ${
                          fastAiModel === opt.id ? 'text-[#FAF8F3]/80' : 'text-[var(--ev-muted)]'
                        }`}
                      >
                        {opt.description}
                      </div>
                    </div>
                  </label>
                ))}
              </div>
            </div>

            <button
              type="submit"
              disabled={busy}
              className="px-6 py-3 bg-[#151A17] text-[#D4F35E] text-xs font-semibold hover:bg-[#232b26] disabled:opacity-50 cursor-pointer"
            >
              {busy ? 'Saving…' : 'Save AI Model Settings'}
            </button>
          </div>

          <div className="lg:col-span-5 bg-[var(--ev-surface)] border border-[var(--ev-hairline)] p-6 space-y-4">
            <div className="border-b border-[var(--ev-hairline)] pb-3">
              <h2 className="font-display text-base font-bold text-[var(--ev-charcoal)]">
                Suggested Starter Prompts ({promptDrafts.length}/12)
              </h2>
              <p className="text-xs text-[var(--ev-muted)] mt-0.5">
                Shown as quick-start buttons in the AI Assistant and chat drawer.
              </p>
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={newPromptText}
                onChange={(e) => setNewPromptText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddPrompt();
                  }
                }}
                placeholder="Add a syllabus starter prompt..."
                className="flex-1 px-3 py-2 bg-[var(--ev-surface-elevated)] border border-[var(--ev-hairline-strong)] text-xs"
              />
              <button
                type="button"
                onClick={handleAddPrompt}
                className="inline-flex items-center gap-1 px-3 py-2 bg-[var(--ev-forest)] text-[#FAF8F3] text-xs font-semibold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Add</span>
              </button>
            </div>

            <div className="space-y-2">
              {promptDrafts.map((prompt, idx) => (
                <div
                  key={`${idx}-${prompt.slice(0, 12)}`}
                  className="p-3 bg-[var(--ev-surface-elevated)] border border-[var(--ev-hairline)] flex items-start justify-between gap-3 text-xs"
                >
                  <span className="leading-snug text-[var(--ev-charcoal)]">{prompt}</span>
                  <button
                    type="button"
                    onClick={() => setPromptDrafts((prev) => prev.filter((_, i) => i !== idx))}
                    aria-label="Remove prompt"
                    className="text-[var(--ev-muted)] hover:text-[var(--ev-copper)] cursor-pointer shrink-0"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </form>
      )}

      {/* 5. SITE SETTINGS */}
      {tab === 'settings' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={(e) => void handleSaveSiteSettings(e)}
            className="lg:col-span-8 bg-[var(--ev-surface)] border border-[var(--ev-hairline)] p-6 space-y-4"
          >
            <div className="border-b border-[var(--ev-hairline)] pb-3">
              <h2 className="font-display text-lg font-bold text-[var(--ev-charcoal)]">
                Global Site Configuration
              </h2>
              <p className="text-xs text-[var(--ev-muted)]">
                Updates branding, college name, academic cycle, and course metadata site-wide immediately.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {(
                [
                  ['productName', 'Product Name'],
                  ['subtitle', 'Tagline / Subtitle'],
                  ['institution', 'Institution'],
                  ['department', 'Department'],
                  ['academicYear', 'Academic Year'],
                  ['cohort', 'Cohort'],
                  ['courseTitle', 'Course Title'],
                  ['courseCode', 'Course Code'],
                  ['guide', 'Faculty Guide / Coordinator'],
                ] as Array<[keyof ProjectContext, string]>
              ).map(([key, label]) => (
                <div key={key} className={key === 'institution' || key === 'subtitle' ? 'sm:col-span-2' : ''}>
                  <label htmlFor={`site-${key}`} className="block text-[11px] font-semibold uppercase tracking-wider mb-1">
                    {label}
                  </label>
                  <input
                    id={`site-${key}`}
                    type="text"
                    required
                    value={siteForm[key]}
                    onChange={(e) => setSiteForm((prev) => ({ ...prev, [key]: e.target.value }))}
                    className="w-full px-3 py-2.5 bg-[var(--ev-surface-elevated)] border border-[var(--ev-hairline-strong)] text-xs"
                  />
                </div>
              ))}
            </div>

            <button
              type="submit"
              disabled={busy}
              className="px-6 py-3 bg-[#151A17] text-[#D4F35E] text-xs font-semibold hover:bg-[#232b26] disabled:opacity-50 cursor-pointer"
            >
              {busy ? 'Saving…' : 'Save Site Configuration'}
            </button>
          </form>

          <div className="lg:col-span-4 bg-[var(--ev-surface)] border border-[var(--ev-hairline)] p-6 space-y-4">
            <div className="flex items-center gap-2 border-b border-[var(--ev-hairline)] pb-3">
              <Database className="w-5 h-5 text-[var(--ev-copper)]" aria-hidden="true" />
              <h2 className="font-display text-base font-bold text-[var(--ev-charcoal)]">
                Baseline Catalog Sync
              </h2>
            </div>
            <p className="text-xs text-[var(--ev-muted)] leading-relaxed">
              Current status:{' '}
              <strong className="text-[var(--ev-charcoal)]">
                {catalogSeeded ? 'Synced in Firestore' : 'Not yet synced'}
              </strong>
              . Re-syncing restores missing default subjects, notes, labs, assignments, and sample tests without
              removing your faculty allowlist.
            </p>
            <button
              type="button"
              disabled={seeding}
              onClick={() => void handleSeedCatalog()}
              className="w-full px-4 py-2.5 bg-[var(--ev-forest)] text-[#FAF8F3] text-xs font-semibold hover:opacity-95 disabled:opacity-50 cursor-pointer"
            >
              {seeding ? 'Syncing…' : 'Sync / Restore Sample Catalog'}
            </button>
          </div>
        </div>
      )}

      {/* Confirmation Dialog */}
      {confirmAction && confirmDialogCopy && (
        <div
          className="fixed inset-0 z-50 bg-[#151A17]/75 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-confirm-title"
        >
          <div className="bg-[var(--ev-surface-elevated)] border border-[var(--ev-hairline-strong)] max-w-md w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-[var(--ev-copper)] shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-1">
                <h3 id="admin-confirm-title" className="font-display text-lg font-bold text-[var(--ev-charcoal)]">
                  {confirmDialogCopy.title}
                </h3>
                <p className="text-xs text-[var(--ev-muted)] leading-relaxed">{confirmDialogCopy.body}</p>
              </div>
            </div>
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => setConfirmAction(null)}
                className="px-4 py-2 text-xs font-semibold border border-[var(--ev-hairline-strong)] text-[var(--ev-charcoal)] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void executeConfirmAction()}
                className="px-4 py-2 text-xs font-semibold bg-[var(--ev-copper)] text-[#FAF8F3] disabled:opacity-50 cursor-pointer"
              >
                {busy ? 'Working…' : confirmDialogCopy.cta}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
