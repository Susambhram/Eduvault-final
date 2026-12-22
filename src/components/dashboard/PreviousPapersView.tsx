import React, { useMemo, useState } from 'react';
import { Bookmark, Download, Eye, FileSpreadsheet } from 'lucide-react';
import { useEduVault } from '../../context/EduVaultContext';
import { triggerResourceDownload } from './ResourcePreviewModal';

export const PreviousPapersView: React.FC = () => {
  const {
    appData,
    allResources,
    bookmarks,
    toggleBookmark,
    setPreviewResource,
    markResourceAccessed,
    addToast,
  } = useEduVault();
  const { semesters: SEMESTERS, subjects: SUBJECTS } = appData;

  const [paperType, setPaperType] = useState<'All' | 'Previous Papers' | 'Model Papers'>('All');
  const [semester, setSemester] = useState<string>('All');
  const [subjectCode, setSubjectCode] = useState<string>('All');

  const papers = useMemo(() => {
    return allResources.filter((r) => {
      const isPaper = r.category === 'Previous Papers' || r.category === 'Model Papers';
      if (!isPaper) return false;
      if (paperType !== 'All' && r.category !== paperType) return false;
      if (semester !== 'All' && r.semester !== semester) return false;
      if (subjectCode !== 'All' && r.subjectCode !== subjectCode) return false;
      return true;
    });
  }, [allResources, paperType, semester, subjectCode]);

  return (
    <div className="space-y-7">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[var(--ev-hairline)] pb-5">
        <div className="space-y-1.5">
          <div className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--ev-copper)]">
            Examination Archive
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[var(--ev-charcoal)]">
            Previous &amp; Model Question Papers
          </h1>
          <p className="text-sm text-[var(--ev-muted)]">
            Paper index organized by subject code, semester, and examination classification.
          </p>
        </div>

        <div className="inline-flex p-1 bg-[var(--ev-surface)] border border-[var(--ev-hairline)] self-start">
          {(['All', 'Previous Papers', 'Model Papers'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setPaperType(tab)}
              className={`px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                paperType === tab ? 'bg-[#151A17] text-[#D4F35E]' : 'text-[var(--ev-muted)] hover:text-[var(--ev-charcoal)]'
              }`}
            >
              {tab === 'All' ? 'All Papers' : tab}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-xl">
        <div>
          <label htmlFor="paper-sem" className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--ev-muted)] mb-1">
            Semester
          </label>
          <select
            id="paper-sem"
            value={semester}
            onChange={(e) => setSemester(e.target.value)}
            className="w-full px-3 py-2.5 bg-[var(--ev-surface)] border border-[var(--ev-hairline)] text-xs font-medium text-[var(--ev-charcoal)]"
          >
            <option value="All">All Semesters</option>
            {SEMESTERS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="paper-sub" className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--ev-muted)] mb-1">
            Subject
          </label>
          <select
            id="paper-sub"
            value={subjectCode}
            onChange={(e) => setSubjectCode(e.target.value)}
            className="w-full px-3 py-2.5 bg-[var(--ev-surface)] border border-[var(--ev-hairline)] text-xs font-medium text-[var(--ev-charcoal)]"
          >
            <option value="All">All Subjects</option>
            {SUBJECTS.map((s) => (
              <option key={s.code} value={s.code}>
                {s.code} — {s.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {papers.length === 0 ? (
        <div className="p-8 bg-[var(--ev-surface)] border border-[var(--ev-hairline)] text-sm text-[var(--ev-muted)]">
          No previous or model papers match the selected subject and semester filters.
        </div>
      ) : (
        <div className="border border-[var(--ev-hairline)] bg-[var(--ev-surface-elevated)] overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#151A17] text-[#F5F2EA] text-[11px] uppercase tracking-wider">
                <th className="py-3.5 px-4 font-semibold">Subject</th>
                <th className="py-3.5 px-4 font-semibold">Paper Title</th>
                <th className="py-3.5 px-4 font-semibold">Classification</th>
                <th className="py-3.5 px-4 font-semibold">Semester / Year</th>
                <th className="py-3.5 px-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--ev-hairline)] text-sm">
              {papers.map((paper) => {
                const bookmarked = bookmarks.includes(paper.id);
                return (
                  <tr key={paper.id} className="hover:bg-[var(--ev-surface)] transition-colors">
                    <td className="py-4 px-4 align-top whitespace-nowrap">
                      <div className="font-mono text-xs font-semibold text-[var(--ev-forest)]">
                        {paper.subjectCode}
                      </div>
                      <div className="text-xs text-[var(--ev-muted)]">{paper.subjectName}</div>
                    </td>
                    <td className="py-4 px-4 align-top">
                      <button
                        type="button"
                        onClick={() => {
                          markResourceAccessed(paper.id);
                          setPreviewResource(paper);
                        }}
                        className="font-display font-bold text-[var(--ev-charcoal)] hover:text-[var(--ev-forest)] text-left cursor-pointer flex items-start gap-2"
                      >
                        <FileSpreadsheet className="w-4 h-4 text-[var(--ev-copper)] shrink-0 mt-1" aria-hidden="true" />
                        <span>{paper.title}</span>
                      </button>
                      <p className="text-xs text-[var(--ev-muted)] mt-1 max-w-lg">{paper.description}</p>
                    </td>
                    <td className="py-4 px-4 align-top whitespace-nowrap text-xs font-medium text-[var(--ev-charcoal)]">
                      {paper.category}
                    </td>
                    <td className="py-4 px-4 align-top whitespace-nowrap text-xs text-[var(--ev-muted)] tabular-nums">
                      {paper.semester} · {paper.academicYear}
                    </td>
                    <td className="py-4 px-4 align-top whitespace-nowrap text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => toggleBookmark(paper.id)}
                          aria-label={bookmarked ? 'Remove bookmark' : 'Bookmark paper'}
                          className={`p-2 border cursor-pointer ${
                            bookmarked
                              ? 'bg-[#151A17] text-[#D4F35E] border-[#151A17]'
                              : 'border-[var(--ev-hairline-strong)] text-[var(--ev-charcoal)]'
                          }`}
                        >
                          <Bookmark className={`w-3.5 h-3.5 ${bookmarked ? 'fill-current' : ''}`} />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            markResourceAccessed(paper.id);
                            setPreviewResource(paper);
                          }}
                          className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold bg-[#151A17] text-[#F5F2EA] hover:bg-[var(--ev-forest)] cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Preview</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            markResourceAccessed(paper.id);
                            void triggerResourceDownload(paper, addToast);
                          }}
                          className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold border border-[var(--ev-hairline-strong)] text-[var(--ev-charcoal)] hover:border-[var(--ev-forest)] cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>PDF</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
