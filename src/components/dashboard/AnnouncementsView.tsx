import React, { useMemo, useState } from 'react';
import { AlertTriangle, Bell, Check, Info } from 'lucide-react';
import { useEduVault } from '../../context/EduVaultContext';
import { AnnouncementPriority } from '../../types/eduvault';

export const AnnouncementsView: React.FC = () => {
  const { announcements, markAnnouncementRead, markAllAnnouncementsRead } = useEduVault();
  const [priorityFilter, setPriorityFilter] = useState<'All' | AnnouncementPriority>('All');

  const filtered = useMemo(() => {
    return announcements.filter((a) =>
      priorityFilter === 'All' ? true : a.priority === priorityFilter,
    );
  }, [announcements, priorityFilter]);

  const priorityIndicator = (priority: AnnouncementPriority) => {
    if (priority === 'Urgent') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--ev-copper)]">
          <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Urgent Notice</span>
        </span>
      );
    }
    if (priority === 'Important') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--ev-forest)]">
          <Bell className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Important</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--ev-muted)]">
        <Info className="w-3.5 h-3.5" aria-hidden="true" />
        <span>General</span>
      </span>
    );
  };

  return (
    <div className="space-y-7">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[var(--ev-hairline)] pb-5">
        <div className="space-y-1.5">
          <div className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--ev-forest)]">
            Department &amp; Faculty Notices
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[var(--ev-charcoal)]">
            Announcements
          </h1>
          <p className="text-sm text-[var(--ev-muted)]">
            Real-time academic notices, assessment schedules, and lab circulars.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex p-1 bg-[var(--ev-surface)] border border-[var(--ev-hairline)]">
            {(['All', 'Urgent', 'Important', 'General'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setPriorityFilter(tab)}
                className={`px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  priorityFilter === tab ? 'bg-[#151A17] text-[#D4F35E]' : 'text-[var(--ev-muted)]'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={markAllAnnouncementsRead}
            className="px-3.5 py-2 text-xs font-semibold border border-[var(--ev-hairline-strong)] text-[var(--ev-charcoal)] hover:border-[var(--ev-forest)] cursor-pointer"
          >
            Mark All Read
          </button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="p-8 bg-[var(--ev-surface)] border border-[var(--ev-hairline)] text-sm text-[var(--ev-muted)]">
          No announcements under the selected priority filter.
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((ann) => (
            <article
              key={ann.id}
              className={`p-6 border transition-colors ${
                ann.isRead
                  ? 'bg-[var(--ev-surface-elevated)] border-[var(--ev-hairline)]'
                  : 'bg-[var(--ev-surface)] border-[var(--ev-hairline-strong)]'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-3 mb-2">
                <div className="flex flex-wrap items-center gap-3">
                  {priorityIndicator(ann.priority)}
                  <span className="text-[var(--ev-muted)]">·</span>
                  <span className="font-mono text-xs font-semibold text-[var(--ev-charcoal)]">
                    {ann.subjectCode} · {ann.subjectName}
                  </span>
                </div>

                <div className="flex items-center gap-3 text-xs text-[var(--ev-muted)]">
                  <span className="font-mono tabular-nums">{ann.publishedAt}</span>
                  {!ann.isRead && (
                    <button
                      type="button"
                      onClick={() => markAnnouncementRead(ann.id)}
                      className="inline-flex items-center gap-1 text-[var(--ev-forest)] font-semibold hover:underline cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Mark read</span>
                    </button>
                  )}
                </div>
              </div>

              <h2 className="font-display text-lg sm:text-xl font-bold text-[var(--ev-charcoal)]">
                {ann.title}
              </h2>
              <p className="text-sm text-[var(--ev-muted)] mt-2 leading-relaxed">{ann.content}</p>
              <div className="mt-3 text-xs text-[var(--ev-muted)]">Posted by {ann.author}</div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
};
