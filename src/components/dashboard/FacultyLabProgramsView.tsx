import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Code2,
  Eye,
  Play,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useEduVault } from '../../context/EduVaultContext';
import {
  AcademicYear,
  BranchName,
  CompilerLanguage,
  ResourceItem,
  SemesterName,
} from '../../types/eduvault';
import { CodeCompilerPanel } from './CodeCompilerPanel';

const DEFAULT_TEMPLATES: Record<CompilerLanguage, string> = {
  c: `#include <stdio.h>

int main(void) {
    printf("Hello from EduVault Lab!\\n");
    return 0;
}
`,
  cpp: `#include <iostream>
using namespace std;

int main() {
    cout << "Hello from EduVault C++ Lab!" << endl;
    return 0;
}
`,
  python: `def main():
    print("Hello from EduVault Python Lab!")

if __name__ == "__main__":
    main()
`,
};

function normalizeLang(raw?: string): CompilerLanguage {
  if (raw === 'cpp' || raw === 'c++') return 'cpp';
  if (raw === 'python' || raw === 'py') return 'python';
  return 'c';
}

export const FacultyLabProgramsView: React.FC = () => {
  const {
    appData,
    auth,
    allResources,
    addLocalResource,
    updateLocalResource,
    deleteResource,
    setPreviewResource,
    setChatDrawerOpen,
  } = useEduVault();
  const { branches: BRANCHES, semesters: SEMESTERS, subjects: SUBJECTS, academicYears } = appData;

  const labPrograms = useMemo(
    () => allResources.filter((r) => r.category === 'Laboratory Programs'),
    [allResources],
  );

  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [branch, setBranch] = useState<BranchName>(BRANCHES[0] || 'Computer Science');
  const [year, setYear] = useState<AcademicYear>(academicYears[0] || '2025-26');
  const [semester, setSemester] = useState<SemesterName>(SEMESTERS[0] || 'Semester 1');
  const [subjectCode, setSubjectCode] = useState(SUBJECTS[0]?.code ?? '');
  const [language, setLanguage] = useState<CompilerLanguage>('c');
  const [description, setDescription] = useState('');
  const [vivaNotes, setVivaNotes] = useState('');
  const [codeSnippet, setCodeSnippet] = useState(DEFAULT_TEMPLATES.c);
  const [searchQuery, setSearchQuery] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<ResourceItem | null>(null);

  const showToast = (type: 'ok' | 'err', text: string) => {
    setFeedback({ type, text });
    window.setTimeout(() => setFeedback(null), 4500);
  };

  const resetForm = (nextLang: CompilerLanguage = 'c') => {
    setEditingId(null);
    setTitle('');
    setBranch(BRANCHES[0] || 'Computer Science');
    setYear(academicYears[0] || '2025-26');
    setSemester(SEMESTERS[0] || 'Semester 1');
    setSubjectCode(SUBJECTS[0]?.code ?? '');
    setLanguage(nextLang);
    setDescription('');
    setVivaNotes('');
    setCodeSnippet(DEFAULT_TEMPLATES[nextLang]);
  };

  const handleLanguageChange = (nextLang: CompilerLanguage) => {
    const isDefault = Object.values(DEFAULT_TEMPLATES).some((tpl) => tpl.trim() === codeSnippet.trim());
    setLanguage(nextLang);
    if (!editingId && isDefault) {
      setCodeSnippet(DEFAULT_TEMPLATES[nextLang]);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (title.trim().length < 2) {
      showToast('err', 'Please enter a lab program title of at least 2 characters.');
      return;
    }
    if (!codeSnippet.trim()) {
      showToast('err', 'Please provide source code for the lab program.');
      return;
    }

    const subInfo = SUBJECTS.find((s) => s.code === subjectCode) || SUBJECTS[0];
    if (!subInfo) {
      showToast('err', 'Please ask the admin to add at least one syllabus subject before publishing.');
      return;
    }
    const fileTypeLabel =
      language === 'cpp' ? 'C++ Source' : language === 'python' ? 'Python Source' : 'C Source';
    const approxKb = `${Math.max(1, Math.ceil(codeSnippet.length / 1024))} KB`;

    try {
      if (editingId) {
        await updateLocalResource(editingId, {
          title: title.trim(),
          branch,
          academicYear: year,
          semester,
          subjectCode: subInfo.code,
          subjectName: subInfo.name,
          fileType: fileTypeLabel,
          fileSizeLabel: approxKb,
          description: description.trim() || `${subInfo.name} laboratory exercise.`,
          previewContent: vivaNotes.trim() || description.trim() || title.trim(),
          codeSnippet,
          codeLanguage: language,
        });
        resetForm();
        showToast('ok', 'Lab program updated and synced across Web & Android.');
        return;
      }

      await addLocalResource({
        title: title.trim(),
        branch,
        academicYear: year,
        semester,
        subjectCode: subInfo.code,
        subjectName: subInfo.name,
        category: 'Laboratory Programs',
        fileType: fileTypeLabel,
        fileSizeLabel: approxKb,
        uploadedBy: auth.displayName || 'Faculty Author',
        description: description.trim() || `${subInfo.name} laboratory program listing.`,
        previewContent: vivaNotes.trim() || description.trim() || title.trim(),
        codeSnippet,
        codeLanguage: language,
        isDemoSample: false,
      });
      resetForm();
      showToast('ok', 'Lab program published to Cloud Firestore.');
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Unable to save lab program.');
    }
  };

  const handleEdit = (item: ResourceItem) => {
    const lang = normalizeLang(item.codeLanguage);
    setEditingId(item.id);
    setTitle(item.title);
    setBranch(item.branch);
    setYear(item.academicYear);
    setSemester(item.semester);
    setSubjectCode(item.subjectCode);
    setLanguage(lang);
    setDescription(item.description);
    setVivaNotes(item.previewContent);
    setCodeSnippet(item.codeSnippet || item.previewContent || DEFAULT_TEMPLATES[lang]);
  };

  const handleConfirmDelete = async () => {
    if (!confirmDelete) return;
    try {
      await deleteResource(confirmDelete);
      if (editingId === confirmDelete.id) {
        resetForm();
      }
      showToast('ok', 'Lab program deleted.');
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Unable to delete lab program.');
    } finally {
      setConfirmDelete(null);
    }
  };

  const filteredPrograms = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return labPrograms;
    return labPrograms.filter(
      (r) =>
        r.title.toLowerCase().includes(q) ||
        r.subjectCode.toLowerCase().includes(q) ||
        r.subjectName.toLowerCase().includes(q) ||
        r.semester.toLowerCase().includes(q),
    );
  }, [labPrograms, searchQuery]);

  return (
    <div className="space-y-8">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-[var(--ev-hairline)] pb-5">
        <div className="space-y-1.5">
          <div className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--ev-copper)]">
            Faculty Curriculum Authoring
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[var(--ev-charcoal)]">
            Add &amp; Manage Lab Programs
          </h1>
          <p className="text-sm text-[var(--ev-muted)]">
            Write, compile, test, and publish laboratory source programs directly to Firestore.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setChatDrawerOpen(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold bg-[var(--ev-forest)] text-[#FAF8F3] hover:opacity-95 transition-colors cursor-pointer self-start lg:self-auto whitespace-nowrap"
        >
          <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Draft Lab with Gemini</span>
        </button>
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

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="lg:col-span-7 bg-[var(--ev-surface)] border border-[var(--ev-hairline)] p-6 space-y-5"
        >
          <div className="flex items-center justify-between border-b border-[var(--ev-hairline)] pb-3">
            <h2 className="font-display text-lg font-bold text-[var(--ev-charcoal)] flex items-center gap-2">
              <Code2 className="w-4 h-4 text-[var(--ev-forest)]" aria-hidden="true" />
              <span>{editingId ? 'Edit Lab Program' : 'New Lab Program'}</span>
            </h2>
            {editingId && (
              <button
                type="button"
                onClick={() => resetForm()}
                className="text-xs font-semibold text-[var(--ev-copper)] hover:underline cursor-pointer"
              >
                Cancel Edit
              </button>
            )}
          </div>

          <div className="space-y-1">
            <label htmlFor="lab-title" className="block text-[11px] font-semibold uppercase tracking-wider">
              Lab Program Title
            </label>
            <input
              id="lab-title"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Lab 08: Recursive Factorial & Fibonacci Sequence"
              className="w-full px-3.5 py-2.5 bg-[var(--ev-surface-elevated)] border border-[var(--ev-hairline-strong)] text-sm text-[var(--ev-charcoal)]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label htmlFor="lab-sub" className="block text-[11px] font-semibold uppercase tracking-wider mb-1">
                Subject
              </label>
              <select
                id="lab-sub"
                value={subjectCode}
                onChange={(e) => setSubjectCode(e.target.value)}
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
              <label htmlFor="lab-branch" className="block text-[11px] font-semibold uppercase tracking-wider mb-1">
                Branch
              </label>
              <select
                id="lab-branch"
                value={branch}
                onChange={(e) => setBranch(e.target.value as BranchName)}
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
              <label htmlFor="lab-sem" className="block text-[11px] font-semibold uppercase tracking-wider mb-1">
                Semester
              </label>
              <select
                id="lab-sem"
                value={semester}
                onChange={(e) => setSemester(e.target.value as SemesterName)}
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
              <label htmlFor="lab-year" className="block text-[11px] font-semibold uppercase tracking-wider mb-1">
                Academic Year
              </label>
              <select
                id="lab-year"
                value={year}
                onChange={(e) => setYear(e.target.value as AcademicYear)}
                className="w-full px-3 py-2 bg-[var(--ev-surface-elevated)] border border-[var(--ev-hairline-strong)] text-xs"
              >
                {academicYears.map((academicYear) => (
                  <option key={academicYear} value={academicYear}>
                    {academicYear.replace('-', '–')}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="lab-desc" className="block text-[11px] font-semibold uppercase tracking-wider mb-1">
                Aim / Problem Statement
              </label>
              <textarea
                id="lab-desc"
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="State objective, constraints, and sample behavior..."
                className="w-full px-3 py-2 bg-[var(--ev-surface-elevated)] border border-[var(--ev-hairline-strong)] text-xs"
              />
            </div>
            <div>
              <label htmlFor="lab-viva" className="block text-[11px] font-semibold uppercase tracking-wider mb-1">
                Viva &amp; Algorithm Notes (Optional)
              </label>
              <textarea
                id="lab-viva"
                rows={2}
                value={vivaNotes}
                onChange={(e) => setVivaNotes(e.target.value)}
                placeholder="Time complexity, invariants, or viva prompts..."
                className="w-full px-3 py-2 bg-[var(--ev-surface-elevated)] border border-[var(--ev-hairline-strong)] text-xs"
              />
            </div>
          </div>

          <div className="bg-[#151A17] text-[#F5F2EA] p-4 border border-[#151A17] space-y-2">
            <div className="flex items-center justify-between text-xs text-[#D4F35E] font-mono">
              <span>Source Code &amp; Verification Compiler</span>
              <span className="text-[#F5F2EA]/60">Test before publishing</span>
            </div>
            <CodeCompilerPanel
              code={codeSnippet}
              onChangeCode={setCodeSnippet}
              language={language}
              onChangeLanguage={handleLanguageChange}
              rows={13}
            />
          </div>

          <button
            type="submit"
            className="w-full py-3 px-5 bg-[#151A17] text-[#D4F35E] text-xs font-semibold hover:bg-[#232b26] transition-colors cursor-pointer"
          >
            {editingId ? 'Save Lab Program Changes' : 'Publish Lab Program'}
          </button>
        </form>

        <div className="lg:col-span-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="font-display text-xl font-bold text-[var(--ev-charcoal)]">
              Published Lab Programs ({labPrograms.length})
            </h2>
            <div className="relative">
              <Search
                className="w-3.5 h-3.5 text-[var(--ev-muted)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter lab programs..."
                aria-label="Filter published lab programs"
                className="pl-8 pr-3 py-1.5 bg-[var(--ev-surface)] border border-[var(--ev-hairline-strong)] text-xs text-[var(--ev-charcoal)] w-48"
              />
            </div>
          </div>

          {filteredPrograms.length === 0 ? (
            <div className="p-6 bg-[var(--ev-surface)] border border-[var(--ev-hairline)] text-sm text-[var(--ev-muted)]">
              No matching lab programs found.
            </div>
          ) : (
            <div className="border border-[var(--ev-hairline)] bg-[var(--ev-surface-elevated)] divide-y divide-[var(--ev-hairline)]">
              {filteredPrograms.map((item) => (
                <div key={item.id} className="p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <div className="text-[11px] font-mono text-[var(--ev-forest)]">
                        {item.subjectCode} · {item.semester} · {item.fileType}
                      </div>
                      <div className="font-display text-sm font-bold text-[var(--ev-charcoal)]">
                        {item.title}
                      </div>
                      <p className="text-xs text-[var(--ev-muted)] line-clamp-2">{item.description}</p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => handleEdit(item)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold bg-[#151A17] text-[#D4F35E] hover:bg-[#232b26] cursor-pointer"
                    >
                      <Play className="w-3 h-3" aria-hidden="true" />
                      <span>Load / Edit</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewResource(item)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium border border-[var(--ev-hairline-strong)] text-[var(--ev-charcoal)] cursor-pointer"
                    >
                      <Eye className="w-3 h-3" aria-hidden="true" />
                      <span>Preview</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(item)}
                      aria-label={`Delete ${item.title}`}
                      className="p-1.5 border border-[var(--ev-copper)]/40 text-[var(--ev-copper)] hover:bg-[var(--ev-copper)] hover:text-[#FAF8F3] cursor-pointer ml-auto"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {confirmDelete && (
        <div
          className="fixed inset-0 z-50 bg-[#151A17]/75 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Confirm deletion"
        >
          <div className="bg-[var(--ev-surface-elevated)] text-[var(--ev-charcoal)] border border-[var(--ev-hairline-strong)] max-w-md w-full p-6 space-y-5 shadow-xl">
            <div className="space-y-1.5">
              <div className="text-xs font-semibold uppercase tracking-wider text-[var(--ev-copper)]">
                Confirm Removal
              </div>
              <h3 className="font-display text-xl font-bold">Delete “{confirmDelete.title}”?</h3>
              <p className="text-xs text-[var(--ev-muted)] leading-relaxed">
                This removes the lab program permanently from Cloud Firestore.
              </p>
            </div>
            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                className="px-4 py-2 text-xs font-semibold border border-[var(--ev-hairline-strong)] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmDelete()}
                className="px-4 py-2 text-xs font-semibold bg-[var(--ev-copper)] text-[#FAF8F3] cursor-pointer"
              >
                Delete Lab Program
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
