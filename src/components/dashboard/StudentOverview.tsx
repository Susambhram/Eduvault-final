import React from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Bookmark,
  BookOpen,
  Bot,
  Calendar,
  ClipboardList,
  Code2,
  LineChart,
  Megaphone,
} from 'lucide-react';
import { useEduVault } from '../../context/EduVaultContext';
import { triggerResourceDownload } from './ResourcePreviewModal';

export const StudentOverview: React.FC = () => {
  const {
    appData,
    auth,
    allResources,
    recentResourceIds,
    bookmarks,
    assignments,
    announcements,
    testAttempts,
    setActivePage,
    setPreviewResource,
    markResourceAccessed,
    toggleBookmark,
    addToast,
  } = useEduVault();
  const { projectContext: PROJECT_CONTEXT } = appData;

  const recentResources = recentResourceIds
    .map((id) => allResources.find((r) => r.id === id))
    .filter((r): r is NonNullable<typeof r> => Boolean(r));

  const bookmarkedResources = allResources.filter((r) => bookmarks.includes(r.id));
  const pendingAssignments = assignments.filter((a) => a.status !== 'Completed');
  const latestAttempt = testAttempts[0];

  const averageAccuracy =
    testAttempts.length > 0
      ? Math.round(
          testAttempts.reduce((sum, a) => sum + a.percentage, 0) / testAttempts.length,
        )
      : null;

  return (
    <div className="space-y-10">
      {/* Academic Command Introduction */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="dark-surface lg:col-span-8 bg-[#151A17] text-[#F5F2EA] p-7 sm:p-9 flex flex-col justify-between gap-8 arch-grid-dark">
          <div className="space-y-3">
            <div className="text-xs font-semibold uppercase tracking-[0.16em] text-[#D4F35E]">
              {PROJECT_CONTEXT.institution} · {PROJECT_CONTEXT.cohort}
            </div>
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-balance">
              Welcome back, {auth.displayName || auth.identifier}.
            </h1>
            <p className="text-sm sm:text-base text-[#F5F2EA]/78 max-w-2xl leading-relaxed">
              Your shared Firestore index holds{' '}
              <span className="text-[#D4F35E] font-mono tabular-nums">{allResources.length}</span>{' '}
              study resources,{' '}
              <span className="text-[#D4F35E] font-mono tabular-nums">
                {pendingAssignments.length}
              </span>{' '}
              pending assignments, and{' '}
              <span className="text-[#D4F35E] font-mono tabular-nums">
                {announcements.length}
              </span>{' '}
              departmental notices.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2">
            {[
              { label: 'Study Library', page: 'resources' as const, icon: BookOpen },
              { label: 'Lab Programs', page: 'labs' as const, icon: Code2 },
              { label: 'AI Assistant', page: 'assistant' as const, icon: Bot },
              { label: 'Practice Tests', page: 'tests' as const, icon: ClipboardList },
            ].map((action) => {
              const Icon = action.icon;
              return (
                <button
                  key={action.page}
                  type="button"
                  onClick={() => setActivePage(action.page)}
                  className="flex items-center justify-between gap-2 px-3.5 py-3 bg-[#1E2621] border border-[#F5F2EA]/14 hover:border-[#D4F35E] text-xs font-semibold text-[#F5F2EA] transition-colors cursor-pointer ev-tactile-btn"
                >
                  <span className="flex items-center gap-2 truncate">
                    <Icon className="w-4 h-4 text-[#D4F35E] shrink-0" aria-hidden="true" />
                    <span className="truncate">{action.label}</span>
                  </span>
                  <ArrowUpRight className="w-3.5 h-3.5 text-[#F5F2EA]/50 shrink-0" aria-hidden="true" />
                </button>
              );
            })}
          </div>
        </div>

        {/* Assessment Summary */}
        <div className="lg:col-span-4 bg-[var(--ev-surface)] border border-[var(--ev-hairline)] p-7 flex flex-col justify-between gap-6">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-[var(--ev-forest)]">
                Recorded Assessment Summary
              </span>
              <LineChart className="w-4 h-4 text-[var(--ev-forest)]" aria-hidden="true" />
            </div>

            {latestAttempt ? (
              <div className="space-y-4">
                <div className="flex items-baseline gap-3">
                  <span className="font-display text-4xl font-bold text-[var(--ev-charcoal)] tabular-nums">
                    {averageAccuracy}%
                  </span>
                  <span className="text-xs text-[var(--ev-muted)] tabular-nums">
                    Mean score across {testAttempts.length} attempt
                    {testAttempts.length === 1 ? '' : 's'}
                  </span>
                </div>
                <div className="text-xs border-t border-[var(--ev-hairline)] pt-3 space-y-1">
                  <div className="font-semibold text-[var(--ev-charcoal)]">Latest: {latestAttempt.testTitle}</div>
                  <div className="tabular-nums text-[var(--ev-muted)]">
                    Scored {latestAttempt.score}/{latestAttempt.totalQuestions} ({latestAttempt.percentage}%)
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-2 py-2">
                <div className="font-display text-xl font-bold text-[var(--ev-charcoal)]">
                  No practice tests recorded yet
                </div>
                <p className="text-xs text-[var(--ev-muted)] leading-relaxed">
                  Complete a timed subject test to sync topic-wise performance analytics across devices.
                </p>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => setActivePage(latestAttempt ? 'progress' : 'tests')}
            className="w-full inline-flex items-center justify-between px-4 py-3 bg-[#151A17] text-[#D4F35E] text-xs font-semibold hover:bg-[#232b26] transition-colors cursor-pointer ev-tactile-btn"
          >
            <span>{latestAttempt ? 'View My Progress Analytics' : 'Start First Practice Test'}</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </section>

      {/* Main Content Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 space-y-8">
          <section className="space-y-4">
            <div className="flex items-baseline justify-between border-b border-[var(--ev-hairline)] pb-3">
              <div>
                <h2 className="font-display text-xl font-bold text-[var(--ev-charcoal)]">
                  Continue Studying
                </h2>
                <p className="text-xs text-[var(--ev-muted)]">
                  Recently opened lecture notes, exam papers, and lab programs
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActivePage('resources')}
                className="text-xs font-semibold text-[var(--ev-forest)] hover:underline cursor-pointer"
              >
                Browse all ({allResources.length}) →
              </button>
            </div>

            {recentResources.length === 0 ? (
              <div className="p-6 bg-[var(--ev-surface)] border border-[var(--ev-hairline)] text-sm text-[var(--ev-muted)]">
                Open any resource in the library to keep it pinned here across web and Android.
              </div>
            ) : (
              <div className="divide-y divide-[var(--ev-hairline)] border border-[var(--ev-hairline)] bg-[var(--ev-surface-elevated)]">
                {recentResources.slice(0, 4).map((res) => (
                  <div
                    key={res.id}
                    className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-[var(--ev-surface)] transition-colors"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="text-xs font-mono text-[var(--ev-forest)]">
                        {res.subjectCode} · {res.category} · {res.fileType}
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          markResourceAccessed(res.id);
                          setPreviewResource(res);
                        }}
                        className="font-display text-base font-bold text-[var(--ev-charcoal)] hover:text-[var(--ev-forest)] text-left cursor-pointer block truncate max-w-full"
                      >
                        {res.title}
                      </button>
                      <div className="text-xs text-[var(--ev-muted)]">
                        {res.branch} · {res.semester} · {res.fileSizeLabel}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          markResourceAccessed(res.id);
                          setPreviewResource(res);
                        }}
                        className="px-3 py-1.5 text-xs font-semibold bg-[#151A17] text-[#F5F2EA] hover:bg-[var(--ev-forest)] transition-colors cursor-pointer"
                      >
                        Preview
                      </button>
                      <button
                        type="button"
                        onClick={() => void triggerResourceDownload(res, addToast)}
                        className="px-3 py-1.5 text-xs font-semibold border border-[var(--ev-hairline-strong)] text-[var(--ev-charcoal)] hover:border-[var(--ev-forest)] transition-colors cursor-pointer"
                      >
                        Download PDF
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="space-y-4">
            <div className="flex items-baseline justify-between border-b border-[var(--ev-hairline)] pb-3">
              <h2 className="font-display text-xl font-bold text-[var(--ev-charcoal)]">
                Bookmarked Materials ({bookmarkedResources.length})
              </h2>
            </div>

            {bookmarkedResources.length === 0 ? (
              <p className="text-sm text-[var(--ev-muted)]">
                Bookmark high-priority notes or previous papers inside the Study Library.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {bookmarkedResources.slice(0, 4).map((res) => (
                  <div
                    key={res.id}
                    className="p-4 bg-[var(--ev-surface)] border border-[var(--ev-hairline)] flex flex-col justify-between gap-3 ev-card-lift"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-xs text-[var(--ev-muted)]">
                        <span className="font-mono text-[var(--ev-forest)]">{res.subjectCode}</span>
                        <button
                          type="button"
                          onClick={() => toggleBookmark(res.id)}
                          aria-label={`Remove bookmark for ${res.title}`}
                          className="text-[var(--ev-charcoal)] hover:text-[var(--ev-copper)] cursor-pointer"
                        >
                          <Bookmark className="w-4 h-4 fill-current" />
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          markResourceAccessed(res.id);
                          setPreviewResource(res);
                        }}
                        className="font-medium text-sm text-[var(--ev-charcoal)] hover:underline text-left cursor-pointer line-clamp-2"
                      >
                        {res.title}
                      </button>
                    </div>
                    <div className="text-xs text-[var(--ev-muted)]">
                      {res.category} · {res.fileType}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        <div className="lg:col-span-5 space-y-8">
          <section className="space-y-4">
            <div className="flex items-baseline justify-between border-b border-[var(--ev-hairline)] pb-3">
              <div className="flex items-center gap-2">
                <Calendar className="w-4 h-4 text-[var(--ev-copper)]" aria-hidden="true" />
                <h2 className="font-display text-xl font-bold text-[var(--ev-charcoal)]">
                  Upcoming Deadlines
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setActivePage('assignments')}
                className="text-xs font-semibold text-[var(--ev-forest)] hover:underline cursor-pointer"
              >
                All assignments →
              </button>
            </div>

            <div className="divide-y divide-[var(--ev-hairline)] border border-[var(--ev-hairline)] bg-[var(--ev-surface-elevated)]">
              {assignments.length === 0 ? (
                <div className="p-5 text-xs text-[var(--ev-muted)]">
                  No assignments posted yet. You are all caught up.
                </div>
              ) : (
                assignments.slice(0, 4).map((asg) => (
                  <div key={asg.id} className="p-4 space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-mono text-[var(--ev-forest)] font-semibold">
                        {asg.subjectCode} · Due {asg.dueDate}
                      </span>
                      <span
                        className={`font-semibold ${
                          asg.status === 'Completed'
                            ? 'text-[var(--ev-forest)]'
                            : asg.status === 'In Progress'
                              ? 'text-[var(--ev-copper)]'
                              : 'text-[var(--ev-muted)]'
                        }`}
                      >
                        {asg.status}
                      </span>
                    </div>
                    <div className="font-medium text-sm text-[var(--ev-charcoal)]">{asg.title}</div>
                  </div>
                ))
              )}
            </div>
          </section>

          <section className="space-y-4">
            <div className="flex items-baseline justify-between border-b border-[var(--ev-hairline)] pb-3">
              <div className="flex items-center gap-2">
                <Megaphone className="w-4 h-4 text-[var(--ev-forest)]" aria-hidden="true" />
                <h2 className="font-display text-xl font-bold text-[var(--ev-charcoal)]">
                  Recent Announcements
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setActivePage('announcements')}
                className="text-xs font-semibold text-[var(--ev-forest)] hover:underline cursor-pointer"
              >
                Timeline →
              </button>
            </div>

            <div className="space-y-3">
              {announcements.length === 0 ? (
                <div className="p-5 bg-[var(--ev-surface)] border border-[var(--ev-hairline)] text-xs text-[var(--ev-muted)]">
                  No recent announcements posted by faculty yet.
                </div>
              ) : (
                announcements.slice(0, 3).map((ann) => (
                  <div
                    key={ann.id}
                    className="p-4 bg-[var(--ev-surface)] border border-[var(--ev-hairline)] space-y-1.5"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[var(--ev-copper)]">
                        {ann.priority} · {ann.subjectCode}
                      </span>
                      <span className="font-mono tabular-nums text-[var(--ev-muted)]">
                        {ann.publishedAt}
                      </span>
                    </div>
                    <h3 className="font-display text-sm font-bold text-[var(--ev-charcoal)]">{ann.title}</h3>
                    <p className="text-xs text-[var(--ev-muted)] line-clamp-2">{ann.content}</p>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
