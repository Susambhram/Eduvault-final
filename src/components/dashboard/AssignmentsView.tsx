import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Calendar,
  CheckCircle2,
  CircleDot,
  Clock,
  Download,
  Eye,
  FileText,
  RefreshCw,
  Upload,
} from 'lucide-react';
import { useEduVault } from '../../context/EduVaultContext';
import { submissionToResourceItem } from '../../services/firebaseCatalog';
import { AssignmentItem, AssignmentStatus, AssignmentSubmission } from '../../types/eduvault';
import { exportResourceAsPdf } from '../../utils/pdfExport';

export const AssignmentsView: React.FC = () => {
  const {
    auth,
    assignments,
    assignmentSubmissions,
    updateAssignmentStatus,
    submitAssignmentPdf,
    allResources,
    setPreviewResource,
    markResourceAccessed,
    addToast,
  } = useEduVault();

  const [statusFilter, setStatusFilter] = useState<'All' | AssignmentStatus>('All');
  const [openUploadId, setOpenUploadId] = useState<string | null>(null);
  const [selectedFiles, setSelectedFiles] = useState<Record<string, File | null>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [uploadingId, setUploadingId] = useState<string | null>(null);
  const [uploadPct, setUploadPct] = useState<number>(0);
  const [uploadErrors, setUploadErrors] = useState<Record<string, string>>({});

  const submissionByAssignment = useMemo(() => {
    const map = new Map<string, AssignmentSubmission>();
    assignmentSubmissions.forEach((sub) => {
      if (sub.studentUid === auth.uid) {
        map.set(sub.assignmentId, sub);
      }
    });
    return map;
  }, [assignmentSubmissions, auth.uid]);

  const filtered = useMemo(() => {
    return assignments.filter((a) =>
      statusFilter === 'All' ? true : a.status === statusFilter,
    );
  }, [assignments, statusFilter]);

  const handleFileChange = (assignmentId: string, file: File | null) => {
    setUploadErrors((prev) => {
      const next = { ...prev };
      delete next[assignmentId];
      return next;
    });
    if (file && !file.name.toLowerCase().endsWith('.pdf')) {
      setSelectedFiles((prev) => ({ ...prev, [assignmentId]: null }));
      setUploadErrors((prev) => ({
        ...prev,
        [assignmentId]: 'Only PDF (.pdf) files are allowed for assignment submissions.',
      }));
      return;
    }
    setSelectedFiles((prev) => ({ ...prev, [assignmentId]: file }));
  };

  const handleSubmitPdf = async (asg: AssignmentItem) => {
    const file = selectedFiles[asg.id];
    if (!file) {
      setUploadErrors((prev) => ({
        ...prev,
        [asg.id]: 'Please select a PDF (.pdf) file before submitting.',
      }));
      return;
    }
    setUploadErrors((prev) => {
      const next = { ...prev };
      delete next[asg.id];
      return next;
    });
    setUploadingId(asg.id);
    setUploadPct(5);
    const result = await submitAssignmentPdf(asg, file, notes[asg.id] || '', setUploadPct);
    setUploadingId(null);

    if (!result.ok) {
      setUploadErrors((prev) => ({
        ...prev,
        [asg.id]: result.error || 'PDF submission failed. Please try again.',
      }));
      addToast('error', result.error || 'PDF submission failed.');
      return;
    }

    setSelectedFiles((prev) => ({ ...prev, [asg.id]: null }));
    setNotes((prev) => ({ ...prev, [asg.id]: '' }));
    setUploadPct(0);
    setOpenUploadId(null);
    addToast('success', 'Assignment PDF submitted to faculty for review.');
  };

  const statusBadge = (status: AssignmentStatus, sub?: AssignmentSubmission) => {
    if (sub?.status === 'Completed' || status === 'Completed') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--ev-forest)]">
          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{sub?.status === 'Completed' ? 'Completed · Verified by Faculty' : 'Completed'}</span>
        </span>
      );
    }
    if (sub?.status === 'Submitted') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--ev-copper)]">
          <Clock className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Submitted · Awaiting Review</span>
        </span>
      );
    }
    if (status === 'In Progress') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--ev-copper)]">
          <CircleDot className="w-3.5 h-3.5" aria-hidden="true" />
          <span>In Progress</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--ev-muted)]">
        <Clock className="w-3.5 h-3.5" aria-hidden="true" />
        <span>Pending</span>
      </span>
    );
  };

  return (
    <div className="space-y-7">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[var(--ev-hairline)] pb-5">
        <div className="space-y-1.5">
          <div className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--ev-forest)]">
            Coursework &amp; PDF Submissions
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[var(--ev-charcoal)]">
            Assignments
          </h1>
          <p className="text-sm text-[var(--ev-muted)]">
            Upload your completed work as a PDF (.pdf) for faculty review. Faculty verify submissions and mark them Completed.
          </p>
        </div>

        <div className="inline-flex p-1 bg-[var(--ev-surface)] border border-[var(--ev-hairline)] self-start overflow-x-auto max-w-full">
          {(['All', 'Pending', 'In Progress', 'Completed'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setStatusFilter(tab)}
              className={`px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                statusFilter === tab ? 'bg-[#151A17] text-[#D4F35E]' : 'text-[var(--ev-muted)] hover:text-[var(--ev-charcoal)]'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="p-8 bg-[var(--ev-surface)] border border-[var(--ev-hairline)] text-sm text-[var(--ev-muted)]">
          No assignments match the selected status filter.
        </div>
      ) : (
        <div className="divide-y divide-[var(--ev-hairline)] border border-[var(--ev-hairline)] bg-[var(--ev-surface-elevated)]">
          {filtered.map((asg) => {
            const linked = asg.linkedResourceId
              ? allResources.find((r) => r.id === asg.linkedResourceId)
              : undefined;
            const sub = submissionByAssignment.get(asg.id);
            const showUploadForm = !sub || openUploadId === asg.id;
            const isUploading = uploadingId === asg.id;
            const selectedFile = selectedFiles[asg.id] || null;
            const errorMsg = uploadErrors[asg.id];

            return (
              <article
                key={asg.id}
                className="p-5 sm:p-6 space-y-5 hover:bg-[var(--ev-surface)]/60 transition-colors"
              >
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                  <div className="lg:col-span-8 space-y-2">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                      <span className="font-mono font-semibold text-[var(--ev-forest)]">
                        {asg.subjectCode} · {asg.subjectName}
                      </span>
                      <span className="text-[var(--ev-muted)]">·</span>
                      <span className="text-[var(--ev-muted)]">
                        {asg.branch} · {asg.semester}
                      </span>
                      <span className="text-[var(--ev-muted)]">·</span>
                      <span className="text-[var(--ev-muted)]">Faculty: {asg.facultyName}</span>
                    </div>

                    <h2 className="font-display text-lg sm:text-xl font-bold text-[var(--ev-charcoal)]">
                      {asg.title}
                    </h2>

                    <p className="text-sm text-[var(--ev-muted)] leading-relaxed">{asg.description}</p>

                    {linked && (
                      <div className="pt-1">
                        <button
                          type="button"
                          onClick={() => {
                            markResourceAccessed(linked.id);
                            setPreviewResource(linked);
                          }}
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--ev-forest)] hover:underline cursor-pointer"
                        >
                          <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Reference Material: {linked.title}</span>
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="lg:col-span-4 flex flex-col sm:flex-row lg:flex-col items-start lg:items-end justify-between gap-3 border-t lg:border-t-0 pt-4 lg:pt-0 border-[var(--ev-hairline)]">
                    <div className="space-y-1 lg:text-right">
                      <div className="inline-flex items-center gap-1.5 text-xs font-mono text-[var(--ev-charcoal)] tabular-nums">
                        <Calendar className="w-3.5 h-3.5 text-[var(--ev-copper)]" aria-hidden="true" />
                        <span>Due {asg.dueDate}</span>
                      </div>
                      <div>{statusBadge(asg.status, sub)}</div>
                    </div>

                    {!sub && (
                      <div className="flex items-center gap-2">
                        <label htmlFor={`status-${asg.id}`} className="text-[11px] font-semibold text-[var(--ev-muted)]">
                          Progress:
                        </label>
                        <select
                          id={`status-${asg.id}`}
                          value={asg.status === 'Completed' ? 'In Progress' : asg.status}
                          onChange={(e) =>
                            updateAssignmentStatus(asg.id, e.target.value as AssignmentStatus)
                          }
                          className="px-3 py-1.5 bg-[var(--ev-surface)] border border-[var(--ev-hairline-strong)] text-xs font-semibold text-[var(--ev-charcoal)]"
                        >
                          <option value="Pending">Pending</option>
                          <option value="In Progress">In Progress</option>
                        </select>
                      </div>
                    )}
                  </div>
                </div>

                {/* Submission Record & PDF Upload Area */}
                <div className="border-t border-[var(--ev-hairline)] pt-4 space-y-3">
                  {sub && (
                    <div
                      className={`p-4 border space-y-3 ${
                        sub.status === 'Completed'
                          ? 'bg-[var(--ev-forest)]/8 border-[var(--ev-forest)]/40'
                          : 'bg-[var(--ev-surface)] border-[var(--ev-hairline-strong)]'
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-start gap-2.5 min-w-0">
                          <FileText
                            className={`w-4 h-4 shrink-0 mt-0.5 ${
                              sub.status === 'Completed' ? 'text-[var(--ev-forest)]' : 'text-[var(--ev-copper)]'
                            }`}
                            aria-hidden="true"
                          />
                          <div className="min-w-0 space-y-0.5">
                            <div className="text-xs font-semibold text-[var(--ev-charcoal)] truncate">
                              Submitted PDF: {sub.fileName}
                            </div>
                            <div className="text-[11px] font-mono text-[var(--ev-muted)]">
                              {sub.fileSizeLabel} · Sent {sub.submittedAt}
                              {sub.status === 'Completed' && sub.reviewedByName
                                ? ` · Marked Completed by ${sub.reviewedByName}`
                                : ''}
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => setPreviewResource(submissionToResourceItem(sub))}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border border-[var(--ev-hairline-strong)] bg-[var(--ev-surface-elevated)] text-[var(--ev-charcoal)] hover:border-[var(--ev-forest)] cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Preview PDF</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => void exportResourceAsPdf(submissionToResourceItem(sub), addToast)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#151A17] text-[#F5F2EA] hover:bg-[#232b26] cursor-pointer"
                          >
                            <Download className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Download PDF</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setOpenUploadId((prev) => (prev === asg.id ? null : asg.id))
                            }
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border border-[var(--ev-hairline-strong)] text-[var(--ev-muted)] hover:text-[var(--ev-charcoal)] cursor-pointer"
                          >
                            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>{openUploadId === asg.id ? 'Cancel' : 'Replace PDF'}</span>
                          </button>
                        </div>
                      </div>

                      {sub.submittedNote && (
                        <div className="text-xs text-[var(--ev-muted)]">
                          <span className="font-semibold text-[var(--ev-charcoal)]">Your note:</span>{' '}
                          {sub.submittedNote}
                        </div>
                      )}

                      {sub.facultyFeedback && (
                        <div className="p-3 bg-[var(--ev-surface-elevated)] border-l-2 border-[var(--ev-forest)] text-xs space-y-1">
                          <div className="font-semibold text-[var(--ev-forest)]">
                            Faculty Feedback{sub.reviewedByName ? ` · ${sub.reviewedByName}` : ''}
                          </div>
                          <p className="text-[var(--ev-charcoal)] leading-relaxed">{sub.facultyFeedback}</p>
                        </div>
                      )}
                    </div>
                  )}

                  {showUploadForm && (
                    <div className="p-4 bg-[var(--ev-surface)] border border-dashed border-[var(--ev-hairline-strong)] space-y-3">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                        <label
                          htmlFor={`pdf-upload-${asg.id}`}
                          className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--ev-charcoal)] cursor-pointer"
                        >
                          <Upload className="w-3.5 h-3.5 text-[var(--ev-forest)]" aria-hidden="true" />
                          <span>
                            {sub
                              ? 'Upload replacement PDF (resets review status to Submitted)'
                              : 'Submit your assignment as a PDF (.pdf · max 25 MB)'}
                          </span>
                        </label>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
                        <input
                          id={`pdf-upload-${asg.id}`}
                          type="file"
                          accept="application/pdf,.pdf"
                          disabled={isUploading}
                          onChange={(e) => handleFileChange(asg.id, e.target.files?.[0] || null)}
                          className="md:col-span-5 text-xs text-[var(--ev-muted)] file:mr-3 file:px-3 file:py-1.5 file:border-0 file:bg-[#151A17] file:text-[#F5F2EA] file:text-xs file:font-semibold file:cursor-pointer"
                        />
                        <input
                          type="text"
                          value={notes[asg.id] || ''}
                          disabled={isUploading}
                          onChange={(e) =>
                            setNotes((prev) => ({ ...prev, [asg.id]: e.target.value }))
                          }
                          maxLength={500}
                          placeholder="Optional note for faculty (e.g. USN / summary)"
                          aria-label={`Submission note for ${asg.title}`}
                          className="md:col-span-4 px-3 py-2 bg-[var(--ev-surface-elevated)] border border-[var(--ev-hairline-strong)] text-xs text-[var(--ev-charcoal)]"
                        />
                        <button
                          type="button"
                          disabled={isUploading || !selectedFile}
                          onClick={() => void handleSubmitPdf(asg)}
                          className="md:col-span-3 inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-[#151A17] text-[#D4F35E] text-xs font-semibold hover:bg-[#232b26] disabled:opacity-45 cursor-pointer"
                        >
                          <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{isUploading ? `Uploading ${uploadPct}%…` : sub ? 'Resubmit PDF' : 'Submit PDF'}</span>
                        </button>
                      </div>

                      {selectedFile && !isUploading && (
                        <div className="text-[11px] font-mono text-[var(--ev-forest)]">
                          Ready: {selectedFile.name} ({(selectedFile.size / 1024).toFixed(1)} KB)
                        </div>
                      )}

                      {isUploading && (
                        <div className="h-1.5 bg-[var(--ev-surface-elevated)] overflow-hidden">
                          <div
                            className="h-full bg-[var(--ev-forest)] transition-all duration-150"
                            style={{ width: `${uploadPct}%` }}
                          />
                        </div>
                      )}

                      {errorMsg && (
                        <div
                          role="alert"
                          className="flex items-start gap-2 text-xs text-[var(--ev-copper)] font-medium"
                        >
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                          <span>{errorMsg}</span>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
