import React, { useEffect, useState } from 'react';
import { AlertTriangle, Check, Copy, Monitor, Moon, Sun, Trash2, UserCheck } from 'lucide-react';
import { useEduVault } from '../../context/EduVaultContext';
import { BRANCHES as FALLBACK_BRANCHES, SEMESTERS as FALLBACK_SEMESTERS } from '../../data/seedData';
import { ThemeMode } from '../../types/eduvault';

export const SettingsView: React.FC = () => {
  const { appData, auth, updateUserProfile, settings, updateSettings, clearAllLocalData, addToast } = useEduVault();
  const BRANCHES = appData.branches.length > 0 ? appData.branches : FALLBACK_BRANCHES;
  const SEMESTERS = appData.semesters.length > 0 ? appData.semesters : FALLBACK_SEMESTERS;
  const defaultBranch = BRANCHES[0] ?? '';
  const defaultSemester = SEMESTERS[0] ?? '';

  const [displayName, setDisplayName] = useState(auth.displayName);
  const [branch, setBranch] = useState(auth.branch || defaultBranch);
  const [semester, setSemester] = useState(auth.semester || defaultSemester);
  const [usn, setUsn] = useState(auth.identifier === auth.email ? '' : auth.identifier);
  const [savingProfile, setSavingProfile] = useState(false);
  const [copiedUid, setCopiedUid] = useState(false);

  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [clearedBanner, setClearedBanner] = useState(false);

  useEffect(() => {
    setDisplayName(auth.displayName);
    setBranch(auth.branch || defaultBranch);
    setSemester(auth.semester || defaultSemester);
    setUsn(auth.identifier === auth.email ? '' : auth.identifier);
  }, [auth.displayName, auth.branch, auth.semester, auth.identifier, auth.email, defaultBranch, defaultSemester]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!displayName.trim()) return;
    setSavingProfile(true);
    try {
      await updateUserProfile({
        displayName: displayName.trim(),
        branch,
        semester,
        usn: usn.trim() || undefined,
      });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleClear = async () => {
    const reset = await clearAllLocalData();
    setConfirmClearOpen(false);
    setClearedBanner(reset);
    if (reset) window.setTimeout(() => setClearedBanner(false), 3500);
  };

  const handleCopyUid = async () => {
    if (!auth.uid) return;
    try {
      await navigator.clipboard.writeText(auth.uid);
      setCopiedUid(true);
      addToast('success', 'Firebase UID copied to clipboard.');
      window.setTimeout(() => setCopiedUid(false), 1800);
    } catch {
      addToast('error', 'Clipboard access was blocked by the browser.');
    }
  };

  return (
    <div className="space-y-8 max-w-3xl">
      <div className="space-y-1.5 border-b border-[var(--ev-hairline)] pb-5">
        <div className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--ev-forest)]">
          Workspace Preferences &amp; Profile
        </div>
        <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[var(--ev-charcoal)]">
          Settings
        </h1>
        <p className="text-sm text-[var(--ev-muted)]">
          Manage your appearance theme, academic profile, and synced Cloud Firestore preferences.
        </p>
      </div>

      {clearedBanner && (
        <div
          role="status"
          className="flex items-center gap-2 p-3.5 bg-[var(--ev-forest)] text-[#FAF8F3] text-xs font-medium"
        >
          <Check className="w-4 h-4 text-[#D4F35E]" aria-hidden="true" />
          <span>Synced bookmarks, test history, and chat threads have been reset.</span>
        </div>
      )}

      {/* Academic Profile Card */}
      <form
        onSubmit={(e) => void handleSaveProfile(e)}
        className="border border-[var(--ev-hairline)] bg-[var(--ev-surface-elevated)] p-6 space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--ev-hairline)] pb-3">
          <div className="flex items-center gap-2">
            <UserCheck className="w-4 h-4 text-[var(--ev-forest)]" aria-hidden="true" />
            <h2 className="font-display text-lg font-bold text-[var(--ev-charcoal)]">
              Academic Profile
            </h2>
          </div>
          <button
            type="button"
            onClick={() => void handleCopyUid()}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-mono border border-[var(--ev-hairline)] text-[var(--ev-muted)] hover:text-[var(--ev-charcoal)] cursor-pointer"
          >
            <Copy className="w-3 h-3" aria-hidden="true" />
            <span>{copiedUid ? 'UID Copied' : `UID: ${auth.uid.slice(0, 10)}…`}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="prof-name" className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--ev-muted)] mb-1">
              Full Name
            </label>
            <input
              id="prof-name"
              type="text"
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-[var(--ev-surface)] border border-[var(--ev-hairline-strong)] text-sm text-[var(--ev-charcoal)]"
            />
          </div>
          <div>
            <label htmlFor="prof-usn" className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--ev-muted)] mb-1">
              {auth.actualRole === 'student'
                ? 'USN (Optional)'
                : auth.actualRole === 'faculty'
                  ? 'Staff ID (Optional)'
                  : 'Admin ID (Optional)'}
            </label>
            <input
              id="prof-usn"
              type="text"
              value={usn}
              onChange={(e) => setUsn(e.target.value)}
              placeholder={auth.actualRole === 'student' ? 'e.g. 1RR26CS001' : 'Optional identifier'}
              className="w-full px-3.5 py-2.5 bg-[var(--ev-surface)] border border-[var(--ev-hairline-strong)] text-sm text-[var(--ev-charcoal)]"
            />
          </div>
          {auth.actualRole !== 'admin' && (
            <div>
              <label htmlFor="prof-branch" className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--ev-muted)] mb-1">
                {auth.actualRole === 'faculty' ? 'Department' : 'Branch'}
              </label>
              <select
                id="prof-branch"
                value={branch}
                onChange={(e) => setBranch(e.target.value)}
                className="w-full px-3 py-2.5 bg-[var(--ev-surface)] border border-[var(--ev-hairline-strong)] text-xs text-[var(--ev-charcoal)]"
              >
                {BRANCHES.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </div>
          )}
          {auth.actualRole === 'student' && (
            <div>
              <label htmlFor="prof-sem" className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--ev-muted)] mb-1">
                Semester
              </label>
              <select
                id="prof-sem"
                value={semester}
                onChange={(e) => setSemester(e.target.value)}
                className="w-full px-3 py-2.5 bg-[var(--ev-surface)] border border-[var(--ev-hairline-strong)] text-xs text-[var(--ev-charcoal)]"
              >
                {SEMESTERS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between pt-2">
          <span className="text-xs text-[var(--ev-muted)] capitalize">
            Verified Role: <strong className="text-[var(--ev-charcoal)]">{auth.actualRole}</strong>
          </span>
          <button
            type="submit"
            disabled={savingProfile}
            className="px-5 py-2.5 bg-[#151A17] text-[#D4F35E] text-xs font-semibold hover:bg-[#232b26] cursor-pointer"
          >
            {savingProfile ? 'Saving…' : 'Save Academic Profile'}
          </button>
        </div>
      </form>

      {/* Display Preferences */}
      <div className="divide-y divide-[var(--ev-hairline)] border border-[var(--ev-hairline)] bg-[var(--ev-surface-elevated)]">
        {/* Theme Mode */}
        <div className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="font-display text-base font-bold text-[var(--ev-charcoal)]">
              Appearance Theme
            </div>
            <p className="text-xs text-[var(--ev-muted)]">
              Switch between warm Ivory Light, Deep Graphite Dark, or follow your OS setting.
            </p>
          </div>
          <div className="inline-flex p-1 bg-[var(--ev-surface)] border border-[var(--ev-hairline)] self-start">
            {(
              [
                { id: 'light', label: 'Light', icon: Sun },
                { id: 'dark', label: 'Dark', icon: Moon },
                { id: 'system', label: 'System', icon: Monitor },
              ] as Array<{ id: ThemeMode; label: string; icon: React.ComponentType<{ className?: string }> }>
            ).map((opt) => {
              const Icon = opt.icon;
              const active = settings.themeMode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => updateSettings({ themeMode: opt.id })}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                    active ? 'bg-[#151A17] text-[#D4F35E]' : 'text-[var(--ev-muted)]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Compact Layout */}
        <div className="p-5 sm:p-6 flex items-center justify-between gap-6">
          <div className="space-y-1">
            <div className="font-display text-base font-bold text-[var(--ev-charcoal)]">
              Compact Layout
            </div>
            <p className="text-xs text-[var(--ev-muted)]">
              Reduce vertical workspace padding for higher information density on smaller screens.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={settings.compactLayout}
            onClick={() => updateSettings({ compactLayout: !settings.compactLayout })}
            className={`px-4 py-2 text-xs font-semibold border transition-colors cursor-pointer shrink-0 ${
              settings.compactLayout
                ? 'bg-[#151A17] text-[#D4F35E] border-[#151A17]'
                : 'bg-[var(--ev-surface)] text-[var(--ev-charcoal)] border-[var(--ev-hairline-strong)]'
            }`}
          >
            {settings.compactLayout ? 'Enabled' : 'Disabled'}
          </button>
        </div>

        {/* Reduced Motion */}
        <div className="p-5 sm:p-6 flex items-center justify-between gap-6">
          <div className="space-y-1">
            <div className="font-display text-base font-bold text-[var(--ev-charcoal)]">
              Reduced Motion
            </div>
            <p className="text-xs text-[var(--ev-muted)]">
              Minimize transitions and pause continuous 3D rotation in the hero showcase.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={settings.reducedMotion}
            onClick={() => updateSettings({ reducedMotion: !settings.reducedMotion })}
            className={`px-4 py-2 text-xs font-semibold border transition-colors cursor-pointer shrink-0 ${
              settings.reducedMotion
                ? 'bg-[#151A17] text-[#D4F35E] border-[#151A17]'
                : 'bg-[var(--ev-surface)] text-[var(--ev-charcoal)] border-[var(--ev-hairline-strong)]'
            }`}
          >
            {settings.reducedMotion ? 'Enabled' : 'Disabled'}
          </button>
        </div>

        {/* Student-only Library & Progress Controls */}
        {auth.actualRole === 'student' && (
          <>
            <div className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="font-display text-base font-bold text-[var(--ev-charcoal)]">
                  Default Resource View
                </div>
                <p className="text-xs text-[var(--ev-muted)]">
                  Choose whether Study Resources opens in List Index or Visual Grid layout.
                </p>
              </div>
              <div className="inline-flex p-1 bg-[var(--ev-surface)] border border-[var(--ev-hairline)] self-start">
                <button
                  type="button"
                  onClick={() => updateSettings({ defaultResourceView: 'list' })}
                  className={`px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
                    settings.defaultResourceView === 'list'
                      ? 'bg-[#151A17] text-[#D4F35E]'
                      : 'text-[var(--ev-muted)]'
                  }`}
                >
                  List Index
                </button>
                <button
                  type="button"
                  onClick={() => updateSettings({ defaultResourceView: 'grid' })}
                  className={`px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
                    settings.defaultResourceView === 'grid'
                      ? 'bg-[#151A17] text-[#D4F35E]'
                      : 'text-[var(--ev-muted)]'
                  }`}
                >
                  Grid Cards
                </button>
              </div>
            </div>

            <div className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[var(--ev-surface)]">
              <div className="space-y-1">
                <div className="font-display text-base font-bold text-[var(--ev-charcoal)]">
                  Reset Personal Synced Progress
                </div>
                <p className="text-xs text-[var(--ev-muted)]">
                  Clears your bookmarks, practice test attempts, assignment statuses, and Gemini chat threads in
                  Cloud Firestore. Shared library files remain intact.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setConfirmClearOpen(true)}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold border border-[var(--ev-copper)] text-[var(--ev-copper)] hover:bg-[var(--ev-copper)] hover:text-[#FAF8F3] transition-colors shrink-0 self-start cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Reset Progress</span>
              </button>
            </div>
          </>
        )}
      </div>

      {confirmClearOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#151A17]/75 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="clear-data-title"
        >
          <div className="bg-[var(--ev-surface-elevated)] border border-[var(--ev-hairline-strong)] max-w-md w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-[var(--ev-copper)] shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-1">
                <h2 id="clear-data-title" className="font-display text-lg font-bold text-[var(--ev-charcoal)]">
                  Reset your synced EduVault progress?
                </h2>
                <p className="text-xs text-[var(--ev-muted)]">
                  This removes your personal bookmarks, practice test attempts, assignment statuses, and AI
                  chat history across Web and Android.
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setConfirmClearOpen(false)}
                className="px-4 py-2 text-xs font-semibold border border-[var(--ev-hairline-strong)] text-[var(--ev-charcoal)] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleClear()}
                className="px-4 py-2 text-xs font-semibold bg-[var(--ev-copper)] text-[#FAF8F3] cursor-pointer"
              >
                Reset Progress
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
