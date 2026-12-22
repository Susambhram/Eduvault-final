import React, { useState } from 'react';
import { CheckCircle2, ChevronDown, ChevronUp, Info } from 'lucide-react';
import { useEduVault } from '../../context/EduVaultContext';

const FAQS = [
  {
    q: 'How are academic materials organized and synced in EduVault?',
    a: 'Notes, previous papers, lab programs, and reference documents are indexed by branch, academic year, semester, subject, and category inside Cloud Firestore, while binary files reside in Firebase Storage so both the Website and native Android app update in real time.',
  },
  {
    q: 'Which file formats can faculty upload and preview?',
    a: 'Faculty can upload PDF, DOC/DOCX, PPT/PPTX, XLSX/CSV, ODT, RTF, TXT, code files, PNG, and JPG files up to 25 MB. All uploaded formats preview directly inside EduVault, and every Download PDF action exports only PDF files.',
  },
  {
    q: 'How does the AI Study Assistant & Faculty Copilot work?',
    a: 'EduVault proxies chat requests securely through /api/chat to Gemini, enriched with live RRCE subject and catalog context. Your study conversations persist per account in Cloud Firestore.',
  },
  {
    q: 'How are Admin, Faculty, and Student workspaces separated?',
    a: 'Each account sees only its own role options and is enforced server-side by Cloud Firestore Security Rules: the sole Super Admin accesses only the Admin Control Portal, approved faculty access only the Faculty Console and Lab Programs Editor, and students access only the Student learning workspace.',
  },
];

export const HelpView: React.FC = () => {
  const { appData } = useEduVault();
  const { projectContext: PROJECT_CONTEXT } = appData;
  const [openIdx, setOpenIdx] = useState<number | null>(0);
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const handleSupportSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim() || !message.trim()) return;
    setSubmitted(true);
    setSubject('');
    setMessage('');
  };

  return (
    <div className="space-y-8 max-w-4xl">
      <div className="space-y-1.5 border-b border-[var(--ev-hairline)] pb-5">
        <div className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--ev-forest)]">
          Documentation &amp; Guidance
        </div>
        <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[var(--ev-charcoal)]">
          Help &amp; Support
        </h1>
        <p className="text-sm text-[var(--ev-muted)]">
          Platform architecture overview, Firebase sync notes, and support guidance for{' '}
          {PROJECT_CONTEXT.institution}.
        </p>
      </div>

      <section className="space-y-3" aria-label="Frequently Asked Questions">
        <h2 className="font-display text-xl font-bold text-[var(--ev-charcoal)]">
          Frequently Asked Questions
        </h2>
        <div className="border border-[var(--ev-hairline)] divide-y divide-[var(--ev-hairline)] bg-[var(--ev-surface-elevated)]">
          {FAQS.map((item, idx) => {
            const isOpen = openIdx === idx;
            return (
              <div key={item.q}>
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpenIdx(isOpen ? null : idx)}
                  className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left hover:bg-[var(--ev-surface)] transition-colors cursor-pointer"
                >
                  <span className="font-display text-sm sm:text-base font-bold text-[var(--ev-charcoal)]">
                    {item.q}
                  </span>
                  {isOpen ? (
                    <ChevronUp className="w-4 h-4 text-[var(--ev-forest)] shrink-0" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-[var(--ev-muted)] shrink-0" aria-hidden="true" />
                  )}
                </button>
                {isOpen && (
                  <div className="px-5 pb-4 text-sm text-[var(--ev-muted)] leading-relaxed">
                    {item.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      <section className="bg-[var(--ev-surface)] border border-[var(--ev-hairline)] p-6 space-y-5">
        <div className="space-y-1">
          <h2 className="font-display text-xl font-bold text-[var(--ev-charcoal)]">
            Academic Coordinator Inquiry
          </h2>
          <div className="flex items-start gap-2 text-xs text-[var(--ev-muted)]">
            <Info className="w-4 h-4 text-[var(--ev-forest)] shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              Use this form to prepare a formatted request for coordinator {PROJECT_CONTEXT.guide}.
            </span>
          </div>
        </div>

        {submitted && (
          <div
            role="status"
            className="flex items-center gap-2 p-3.5 bg-[var(--ev-forest)] text-[#FAF8F3] text-xs font-medium"
          >
            <CheckCircle2 className="w-4 h-4 text-[#D4F35E] shrink-0" aria-hidden="true" />
            <span>
              Inquiry logged for your current session. Contact {PROJECT_CONTEXT.guide} directly for urgent
              department changes.
            </span>
          </div>
        )}

        <form onSubmit={handleSupportSubmit} className="space-y-4">
          <div className="space-y-1">
            <label htmlFor="help-subject" className="block text-xs font-semibold uppercase tracking-wider text-[var(--ev-charcoal)]">
              Subject / Issue Topic
            </label>
            <input
              id="help-subject"
              type="text"
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder={`e.g. Missing ${appData.subjects[0]?.code ?? 'course'} study notes`}
              className="w-full px-3.5 py-2.5 bg-[var(--ev-surface-elevated)] border border-[var(--ev-hairline-strong)] text-sm text-[var(--ev-charcoal)]"
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="help-message" className="block text-xs font-semibold uppercase tracking-wider text-[var(--ev-charcoal)]">
              Details
            </label>
            <textarea
              id="help-message"
              rows={4}
              required
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Describe the resource, subject code, or workspace question..."
              className="w-full px-3.5 py-2.5 bg-[var(--ev-surface-elevated)] border border-[var(--ev-hairline-strong)] text-sm text-[var(--ev-charcoal)]"
            />
          </div>
          <button
            type="submit"
            className="px-5 py-2.5 text-xs font-semibold bg-[#151A17] text-[#D4F35E] hover:bg-[#232b26] cursor-pointer"
          >
            Submit Inquiry
          </button>
        </form>
      </section>
    </div>
  );
};
