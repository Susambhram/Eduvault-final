import React, { useEffect, useMemo, useState } from 'react';
import { Code2, Download, Eye } from 'lucide-react';
import { useEduVault } from '../../context/EduVaultContext';
import { CompilerLanguage } from '../../types/eduvault';
import { triggerResourceDownload } from './ResourcePreviewModal';
import { CodeCompilerPanel } from './CodeCompilerPanel';

function resolveLanguage(raw?: string): CompilerLanguage {
  if (raw === 'cpp' || raw === 'c++') return 'cpp';
  if (raw === 'python' || raw === 'py') return 'python';
  return 'c';
}

export const LabProgramsView: React.FC = () => {
  const { allResources, setPreviewResource, markResourceAccessed, addToast } = useEduVault();

  const labResources = useMemo(
    () => allResources.filter((r) => r.category === 'Laboratory Programs'),
    [allResources],
  );

  const subjectCodes = useMemo(
    () => Array.from(new Set(labResources.map((r) => r.subjectCode))),
    [labResources],
  );

  const [selectedSubject, setSelectedSubject] = useState<string>('All');
  const [selectedLabId, setSelectedLabId] = useState<string | null>(labResources[0]?.id ?? null);

  const filteredLabs = useMemo(() => {
    return labResources.filter((r) =>
      selectedSubject === 'All' ? true : r.subjectCode === selectedSubject,
    );
  }, [labResources, selectedSubject]);

  const activeLab =
    filteredLabs.find((r) => r.id === selectedLabId) || filteredLabs[0] || null;

  const hasCodeListing = Boolean(activeLab?.codeSnippet) || (Boolean(activeLab) && !activeLab?.downloadUrl);
  const originalCode = activeLab
    ? activeLab.codeSnippet || (!activeLab.downloadUrl ? activeLab.previewContent || '' : '')
    : '';
  const [editorCode, setEditorCode] = useState<string>(originalCode);
  const [editorLang, setEditorLang] = useState<CompilerLanguage>(
    resolveLanguage(activeLab?.codeLanguage),
  );

  useEffect(() => {
    if (!activeLab) return;
    setEditorCode(activeLab.codeSnippet || (!activeLab.downloadUrl ? activeLab.previewContent || '' : ''));
    setEditorLang(resolveLanguage(activeLab.codeLanguage));
  }, [activeLab?.id, activeLab?.codeSnippet, activeLab?.codeLanguage, activeLab?.previewContent, activeLab?.downloadUrl]);

  return (
    <div className="space-y-7">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[var(--ev-hairline)] pb-5">
        <div className="space-y-1.5">
          <div className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--ev-forest)]">
            Practical &amp; Live Compiler Sandbox
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[var(--ev-charcoal)]">
            Laboratory Programs
          </h1>
          <p className="text-sm text-[var(--ev-muted)]">
            Inspect, edit, compile, and run syllabus laboratory programs directly in EduVault.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedSubject('All')}
              className={`px-3.5 py-2 text-xs font-semibold border cursor-pointer ${
                selectedSubject === 'All'
                  ? 'bg-[#151A17] text-[#D4F35E] border-[#151A17]'
                  : 'bg-[var(--ev-surface)] text-[var(--ev-charcoal)] border-[var(--ev-hairline)]'
              }`}
            >
              All Subjects
            </button>
            {subjectCodes.map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => setSelectedSubject(code)}
                className={`px-3.5 py-2 text-xs font-mono font-semibold border cursor-pointer ${
                  selectedSubject === code
                    ? 'bg-[#151A17] text-[#D4F35E] border-[#151A17]'
                    : 'bg-[var(--ev-surface)] text-[var(--ev-charcoal)] border-[var(--ev-hairline)]'
                }`}
              >
                {code}
              </button>
            ))}
          </div>
        </div>
      </div>

      {filteredLabs.length === 0 ? (
        <div className="p-8 bg-[var(--ev-surface)] border border-[var(--ev-hairline)] text-sm text-[var(--ev-muted)]">
          No laboratory programs available for this subject filter.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5 border border-[var(--ev-hairline)] bg-[var(--ev-surface)] divide-y divide-[var(--ev-hairline)]">
            {filteredLabs.map((lab) => {
              const isSelected = activeLab?.id === lab.id;
              return (
                <button
                  key={lab.id}
                  type="button"
                  onClick={() => {
                    setSelectedLabId(lab.id);
                    markResourceAccessed(lab.id);
                  }}
                  className={`w-full text-left p-5 transition-colors cursor-pointer ${
                    isSelected ? 'bg-[#151A17] text-[#F5F2EA]' : 'hover:bg-[var(--ev-surface-elevated)]'
                  }`}
                >
                  <div
                    className={`text-xs font-mono font-semibold ${
                      isSelected ? 'text-[#D4F35E]' : 'text-[var(--ev-forest)]'
                    }`}
                  >
                    {lab.subjectCode} · {lab.subjectName} · {lab.semester}
                  </div>
                  <div className="font-display text-base font-bold mt-1">{lab.title}</div>
                  <p
                    className={`text-xs mt-1.5 line-clamp-2 ${
                      isSelected ? 'text-[#F5F2EA]/75' : 'text-[var(--ev-muted)]'
                    }`}
                  >
                    {lab.description}
                  </p>
                </button>
              );
            })}
          </div>

          {activeLab && (
            <div className="lg:col-span-7 border border-[var(--ev-hairline-strong)] bg-[#151A17] text-[#F5F2EA]">
              <div className="px-5 py-4 border-b border-[#F5F2EA]/12 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-mono text-[#D4F35E]">
                    {activeLab.subjectCode} · {activeLab.fileType} · {activeLab.fileSizeLabel}
                  </div>
                  <h2 className="font-display text-lg font-bold mt-0.5">{activeLab.title}</h2>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPreviewResource(activeLab)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[#F5F2EA]/22 text-[#F5F2EA] hover:border-[#D4F35E] cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Modal</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void triggerResourceDownload(activeLab, addToast)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold bg-[#D4F35E] text-[#151A17] hover:bg-[#e5fb91] cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Download PDF</span>
                  </button>
                </div>
              </div>

              <div className="p-5 space-y-4">
                <p className="text-xs sm:text-sm text-[#F5F2EA]/78 leading-relaxed">
                  {activeLab.description}
                </p>

                {!hasCodeListing ? (
                  <div className="p-5 bg-[#101412] border border-[#F5F2EA]/16 space-y-3">
                    <div className="text-xs font-mono text-[#D4F35E] uppercase tracking-wider">
                      Uploaded Document Lab Manual ({activeLab.fileType})
                    </div>
                    <p className="text-xs sm:text-sm text-[#F5F2EA]/75 leading-relaxed">
                      This laboratory entry is stored as a {activeLab.fileType} document without an embedded
                      source code listing. Open the preview modal or download it as PDF, or switch
                      to the compiler sandbox below to write and test your program.
                    </p>
                  </div>
                ) : null}

                <CodeCompilerPanel
                  code={editorCode}
                  onChangeCode={setEditorCode}
                  language={editorLang}
                  onChangeLanguage={setEditorLang}
                  originalCode={originalCode}
                  rows={16}
                />

                <div className="flex items-center gap-2 text-[11px] text-[#F5F2EA]/55 pt-1">
                  <Code2 className="w-3.5 h-3.5 text-[#D4F35E]" aria-hidden="true" />
                  <span>
                    Live GCC / G++ / Python sandbox (4s execution cap). Edits in this runner are
                    temporary—use Reset to restore the published lab program.
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
