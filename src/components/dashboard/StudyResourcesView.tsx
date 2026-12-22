import React, { useMemo, useState } from 'react';
import {
  ArrowUpDown,
  Bookmark,
  Download,
  Eye,
  LayoutGrid,
  List,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import { useEduVault } from '../../context/EduVaultContext';
import { triggerResourceDownload } from './ResourcePreviewModal';

export const StudyResourcesView: React.FC = () => {
  const {
    appData,
    allResources,
    bookmarks,
    toggleBookmark,
    setPreviewResource,
    markResourceAccessed,
    settings,
    addToast,
  } = useEduVault();
  const {
    branches: BRANCHES,
    resourceCategories: RESOURCE_CATEGORIES,
    semesters: SEMESTERS,
    subjects: SUBJECTS,
    academicYears,
  } = appData;

  const [search, setSearch] = useState('');
  const [branch, setBranch] = useState<string>('All');
  const [academicYear, setAcademicYear] = useState<string>('All');
  const [semester, setSemester] = useState<string>('All');
  const [subjectCode, setSubjectCode] = useState<string>('All');
  const [category, setCategory] = useState<string>('All');
  const [sortBy, setSortBy] = useState<'recent' | 'title' | 'subject'>('recent');
  const [viewMode, setViewMode] = useState<'list' | 'grid'>(settings.defaultResourceView);

  const filteredResources = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = allResources.filter((r) => {
      if (branch !== 'All' && r.branch !== branch) return false;
      if (academicYear !== 'All' && r.academicYear !== academicYear) return false;
      if (semester !== 'All' && r.semester !== semester) return false;
      if (subjectCode !== 'All' && r.subjectCode !== subjectCode) return false;
      if (category !== 'All' && r.category !== category) return false;
      if (!q) return true;
      return (
        r.title.toLowerCase().includes(q) ||
        r.subjectCode.toLowerCase().includes(q) ||
        r.subjectName.toLowerCase().includes(q) ||
        r.description.toLowerCase().includes(q)
      );
    });

    if (sortBy === 'title') {
      return [...list].sort((a, b) => a.title.localeCompare(b.title));
    }
    if (sortBy === 'subject') {
      return [...list].sort((a, b) => a.subjectCode.localeCompare(b.subjectCode));
    }
    return [...list].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }, [allResources, search, branch, academicYear, semester, subjectCode, category, sortBy]);

  const resetFilters = () => {
    setSearch('');
    setBranch('All');
    setAcademicYear('All');
    setSemester('All');
    setSubjectCode('All');
    setCategory('All');
  };

  return (
    <div className="space-y-7">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[var(--ev-hairline)] pb-5">
        <div className="space-y-1.5">
          <div className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--ev-forest)]">
            Academic Library · Live Firestore Sync
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[var(--ev-charcoal)]">
            Study Resources
          </h1>
          <p className="text-sm text-[var(--ev-muted)]">
            Browse shared notes, papers, lab listings, and faculty uploads across branches.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 self-start md:self-auto">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-[var(--ev-surface)] border border-[var(--ev-hairline)] text-xs">
            <ArrowUpDown className="w-3.5 h-3.5 text-[var(--ev-muted)]" aria-hidden="true" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'recent' | 'title' | 'subject')}
              aria-label="Sort resources"
              className="bg-transparent text-xs font-medium text-[var(--ev-charcoal)] focus:outline-none cursor-pointer"
            >
              <option value="recent">Newest First</option>
              <option value="title">Title A–Z</option>
              <option value="subject">Subject Code</option>
            </select>
          </div>

          <div className="inline-flex p-0.5 bg-[var(--ev-surface)] border border-[var(--ev-hairline)]">
            <button
              type="button"
              onClick={() => setViewMode('list')}
              aria-label="List view"
              aria-pressed={viewMode === 'list'}
              className={`px-3 py-1.5 inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer ${
                viewMode === 'list' ? 'bg-[#151A17] text-[#D4F35E]' : 'text-[var(--ev-muted)]'
              }`}
            >
              <List className="w-3.5 h-3.5" aria-hidden="true" />
              <span>List</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              aria-label="Grid view"
              aria-pressed={viewMode === 'grid'}
              className={`px-3 py-1.5 inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer ${
                viewMode === 'grid' ? 'bg-[#151A17] text-[#D4F35E]' : 'text-[var(--ev-muted)]'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Grid</span>
            </button>
          </div>
        </div>
      </div>

      {/* Filters */}
      <section
        aria-label="Resource filters"
        className="bg-[var(--ev-surface)] border border-[var(--ev-hairline)] p-4 sm:p-5 space-y-4"
      >
        <div className="flex flex-col lg:flex-row gap-3">
          <div className="relative flex-1">
            <Search
              className="w-4 h-4 text-[var(--ev-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={`Search title, subject code${SUBJECTS[0] ? ` (e.g. ${SUBJECTS[0].code})` : ''}, or topic...`}
              aria-label="Search study resources"
              className="w-full pl-10 pr-4 py-2.5 bg-[var(--ev-surface-elevated)] border border-[var(--ev-hairline)] text-sm text-[var(--ev-charcoal)] placeholder:text-[var(--ev-muted)]"
            />
          </div>
          <button
            type="button"
            onClick={resetFilters}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold border border-[var(--ev-hairline-strong)] bg-[var(--ev-surface-elevated)] text-[var(--ev-charcoal)] hover:border-[var(--ev-forest)] cursor-pointer whitespace-nowrap"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Reset Filters</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div>
            <label htmlFor="filter-branch" className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--ev-muted)] mb-1">
              Branch
            </label>
            <select
              id="filter-branch"
              value={branch}
              onChange={(e) => setBranch(e.target.value)}
              className="w-full px-3 py-2 bg-[var(--ev-surface-elevated)] border border-[var(--ev-hairline)] text-xs font-medium text-[var(--ev-charcoal)]"
            >
              <option value="All">All Branches</option>
              {BRANCHES.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="filter-year" className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--ev-muted)] mb-1">
              Academic Year
            </label>
            <select
              id="filter-year"
              value={academicYear}
              onChange={(e) => setAcademicYear(e.target.value)}
              className="w-full px-3 py-2 bg-[var(--ev-surface-elevated)] border border-[var(--ev-hairline)] text-xs font-medium text-[var(--ev-charcoal)]"
            >
              <option value="All">All Years</option>
              {academicYears.map((year) => (
                <option key={year} value={year}>
                  {year.replace('-', '–')}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="filter-sem" className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--ev-muted)] mb-1">
              Semester
            </label>
            <select
              id="filter-sem"
              value={semester}
              onChange={(e) => setSemester(e.target.value)}
              className="w-full px-3 py-2 bg-[var(--ev-surface-elevated)] border border-[var(--ev-hairline)] text-xs font-medium text-[var(--ev-charcoal)]"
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
            <label htmlFor="filter-subject" className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--ev-muted)] mb-1">
              Subject
            </label>
            <select
              id="filter-subject"
              value={subjectCode}
              onChange={(e) => setSubjectCode(e.target.value)}
              className="w-full px-3 py-2 bg-[var(--ev-surface-elevated)] border border-[var(--ev-hairline)] text-xs font-medium text-[var(--ev-charcoal)]"
            >
              <option value="All">All Subjects</option>
              {SUBJECTS.map((sub) => (
                <option key={sub.code} value={sub.code}>
                  {sub.code} — {sub.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="filter-category" className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--ev-muted)] mb-1">
              Category
            </label>
            <select
              id="filter-category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full px-3 py-2 bg-[var(--ev-surface-elevated)] border border-[var(--ev-hairline)] text-xs font-medium text-[var(--ev-charcoal)]"
            >
              <option value="All">All Categories</option>
              {RESOURCE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      <div className="flex items-center justify-between text-xs text-[var(--ev-muted)]">
        <span className="tabular-nums">
          Showing <strong className="text-[var(--ev-charcoal)]">{filteredResources.length}</strong> of{' '}
          {allResources.length} resources
        </span>
        <span>Click any document title to inspect or download</span>
      </div>

      {filteredResources.length === 0 ? (
        <div className="p-10 bg-[var(--ev-surface)] border border-[var(--ev-hairline)] text-center space-y-3">
          <h2 className="font-display text-xl font-bold text-[var(--ev-charcoal)]">
            No matching resources
          </h2>
          <p className="text-sm text-[var(--ev-muted)]">
            Try clearing one or more filters or searching with another keyword.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="px-4 py-2 text-xs font-semibold bg-[#151A17] text-[#D4F35E] cursor-pointer"
          >
            Show All Resources
          </button>
        </div>
      ) : viewMode === 'list' ? (
        <div className="border border-[var(--ev-hairline)] bg-[var(--ev-surface-elevated)] divide-y divide-[var(--ev-hairline)]">
          {filteredResources.map((res) => {
            const bookmarked = bookmarks.includes(res.id);
            return (
              <div
                key={res.id}
                className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-[var(--ev-surface)] transition-colors"
              >
                <div className="space-y-1.5 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[var(--ev-muted)]">
                    <span className="font-mono font-semibold text-[var(--ev-forest)]">
                      {res.subjectCode}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{res.subjectName}</span>
                    <span aria-hidden="true">·</span>
                    <span>{res.category}</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {res.branch} · {res.semester} · {res.academicYear}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      markResourceAccessed(res.id);
                      setPreviewResource(res);
                    }}
                    className="font-display text-base sm:text-lg font-bold text-[var(--ev-charcoal)] hover:text-[var(--ev-forest)] text-left cursor-pointer"
                  >
                    {res.title}
                  </button>

                  <p className="text-xs text-[var(--ev-muted)] line-clamp-1">{res.description}</p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <span className="font-mono text-xs text-[var(--ev-muted)] mr-2 tabular-nums">
                    {res.fileType} · {res.fileSizeLabel}
                  </span>

                  <button
                    type="button"
                    onClick={() => toggleBookmark(res.id)}
                    aria-label={bookmarked ? `Remove bookmark for ${res.title}` : `Bookmark ${res.title}`}
                    className={`w-9 h-9 inline-flex items-center justify-center border transition-colors cursor-pointer ${
                      bookmarked
                        ? 'bg-[#151A17] text-[#D4F35E] border-[#151A17]'
                        : 'border-[var(--ev-hairline-strong)] text-[var(--ev-charcoal)]'
                    }`}
                  >
                    <Bookmark className={`w-4 h-4 ${bookmarked ? 'fill-current' : ''}`} />
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      markResourceAccessed(res.id);
                      setPreviewResource(res);
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#151A17] text-[#F5F2EA] hover:bg-[var(--ev-forest)] transition-colors cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Preview</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      markResourceAccessed(res.id);
                      void triggerResourceDownload(res, addToast);
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold border border-[var(--ev-hairline-strong)] text-[var(--ev-charcoal)] hover:border-[var(--ev-forest)] transition-colors cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Download PDF</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filteredResources.map((res) => {
            const bookmarked = bookmarks.includes(res.id);
            return (
              <article
                key={res.id}
                className="bg-[var(--ev-surface)] border border-[var(--ev-hairline)] p-5 flex flex-col justify-between gap-5 ev-card-lift"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono font-semibold text-[var(--ev-forest)]">
                      {res.subjectCode} · {res.category}
                    </span>
                    <button
                      type="button"
                      onClick={() => toggleBookmark(res.id)}
                      aria-label={bookmarked ? 'Remove bookmark' : 'Bookmark'}
                      className="text-[var(--ev-charcoal)] hover:text-[var(--ev-copper)] cursor-pointer"
                    >
                      <Bookmark className={`w-4 h-4 ${bookmarked ? 'fill-current' : ''}`} />
                    </button>
                  </div>

                  <h2 className="font-display text-lg font-bold text-[var(--ev-charcoal)] leading-snug">
                    {res.title}
                  </h2>

                  <p className="text-xs text-[var(--ev-muted)] line-clamp-3">{res.description}</p>
                </div>

                <div className="pt-4 border-t border-[var(--ev-hairline)] space-y-3">
                  <div className="text-[11px] text-[var(--ev-muted)] tabular-nums">
                    {res.branch} · {res.semester} · {res.fileType} ({res.fileSizeLabel})
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        markResourceAccessed(res.id);
                        setPreviewResource(res);
                      }}
                      className="py-2 px-3 text-xs font-semibold bg-[#151A17] text-[#F5F2EA] hover:bg-[var(--ev-forest)] cursor-pointer"
                    >
                      Preview
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        markResourceAccessed(res.id);
                        void triggerResourceDownload(res, addToast);
                      }}
                      className="py-2 px-3 text-xs font-semibold border border-[var(--ev-hairline-strong)] text-[var(--ev-charcoal)] hover:border-[var(--ev-forest)] cursor-pointer"
                    >
                      Download PDF
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
