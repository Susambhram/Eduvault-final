import React, { useEffect, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import {
  AlertCircle,
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Layers,
  Loader2,
  Maximize2,
  Minimize2,
  Sparkles,
  Table2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { ResourceItem } from '../../types/eduvault';
import { useEduVault } from '../../context/EduVaultContext';
import {
  classifyResourcePreview,
  fetchResourceBytes,
  getProxyUrl,
  inferFileExtension,
  isFirebaseStorageUrl,
  isSafeHttpUrl,
  parseDocxContent,
  parseOdtParagraphs,
  parsePptxSlides,
  parseRtfToText,
  parseSpreadsheet,
  ParsedSheet,
  PptxSlide,
  SafeDocBlock,
} from '../../utils/documentPreview';
import { exportResourceAsPdf } from '../../utils/pdfExport';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export async function triggerResourceDownload(
  res: ResourceItem,
  onFeedback?: (type: 'info' | 'success' | 'error', text: string) => void,
) {
  await exportResourceAsPdf(res, onFeedback);
}

type DocPreviewState =
  | { kind: 'idle' }
  | { kind: 'loading'; label: string }
  | { kind: 'error'; message: string }
  | { kind: 'docx'; blocks: SafeDocBlock[]; plainText: string }
  | { kind: 'pptx'; slides: PptxSlide[] }
  | { kind: 'spreadsheet'; sheets: ParsedSheet[] }
  | { kind: 'odt'; paragraphs: string[] }
  | { kind: 'rtf'; text: string }
  | { kind: 'text'; text: string };

export const ResourcePreviewModal: React.FC = () => {
  const {
    auth,
    previewResource,
    setPreviewResource,
    bookmarks,
    toggleBookmark,
    setChatDrawerOpen,
    addToast,
  } = useEduVault();

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [pdfBlobUrl, setPdfBlobUrl] = useState<string | null>(null);
  const [numPages, setNumPages] = useState(0);
  const [pageNum, setPageNum] = useState(1);
  const [zoom, setZoom] = useState(1.0);
  const [fitWidth, setFitWidth] = useState(true);
  const [pdfLoading, setPdfLoading] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const [useIframeFallback, setUseIframeFallback] = useState(false);

  const [isFullscreen, setIsFullscreen] = useState(false);
  const [imageZoom, setImageZoom] = useState(100);
  const [imgSrc, setImgSrc] = useState<string | null>(null);
  const [imgFailed, setImgFailed] = useState(false);
  const [usedImgProxy, setUsedImgProxy] = useState(false);

  const [docState, setDocState] = useState<DocPreviewState>({ kind: 'idle' });
  const [activeSlideIdx, setActiveSlideIdx] = useState(0);
  const [showAllSlides, setShowAllSlides] = useState(false);
  const [activeSheetIdx, setActiveSheetIdx] = useState(0);
  const [legacyViewer, setLegacyViewer] = useState<'google' | 'office'>('google');

  const [copiedText, setCopiedText] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  const category = previewResource ? classifyResourcePreview(previewResource) : 'text';
  const inferredExt = previewResource ? inferFileExtension(previewResource) : '';
  const safePreviewUrl = isSafeHttpUrl(previewResource?.previewPdfUrl)
    ? previewResource!.previewPdfUrl!
    : null;
  const safeDownloadUrl = isSafeHttpUrl(previewResource?.downloadUrl)
    ? previewResource!.downloadUrl!
    : null;
  const isPdfType =
    inferredExt === 'pdf' || previewResource?.mimeType === 'application/pdf';
  const pdfSourceUrl =
    category === 'pdf'
      ? safePreviewUrl || (isPdfType && safeDownloadUrl ? safeDownloadUrl : null)
      : null;

  useEffect(() => {
    if (!previewResource) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPreviewResource(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [previewResource, setPreviewResource]);

  // Reset image / UI state when active resource changes
  useEffect(() => {
    setImageZoom(100);
    setImgFailed(false);
    setUsedImgProxy(false);
    setImgSrc(category === 'image' && safeDownloadUrl ? safeDownloadUrl : null);
    setActiveSlideIdx(0);
    setShowAllSlides(false);
    setActiveSheetIdx(0);
    setLegacyViewer('google');
    setCopiedText(false);
  }, [previewResource?.id, category, safeDownloadUrl]);

  // PDF loading via fetchResourceBytes (with same-origin SSRF-safe proxy fallback)
  useEffect(() => {
    let cancelled = false;
    let activeLoadingTask: pdfjsLib.PDFDocumentLoadingTask | null = null;
    let createdBlobUrl: string | null = null;

    setPdfDoc(null);
    setPdfBlobUrl(null);
    setNumPages(0);
    setPageNum(1);
    setZoom(1.0);
    setFitWidth(true);
    setPdfError(null);
    setUseIframeFallback(false);

    if (!pdfSourceUrl) {
      setPdfLoading(false);
      return;
    }

    setPdfLoading(true);

    const loadPdf = async () => {
      try {
        const { bytes } = await fetchResourceBytes(pdfSourceUrl);
        if (cancelled) return;

        createdBlobUrl = URL.createObjectURL(
          new Blob([bytes], { type: 'application/pdf' }),
        );
        setPdfBlobUrl(createdBlobUrl);

        activeLoadingTask = pdfjsLib.getDocument({ data: bytes.slice(0) });
        const doc = await activeLoadingTask.promise;
        if (cancelled) return;

        setPdfDoc(doc);
        setNumPages(doc.numPages);
        setPageNum(1);
        setPdfLoading(false);
      } catch (fetchErr) {
        if (cancelled) return;
        // Fallback: let pdf.js attempt streaming directly from source URL
        try {
          activeLoadingTask = pdfjsLib.getDocument({ url: pdfSourceUrl });
          const doc = await activeLoadingTask.promise;
          if (cancelled) return;
          setPdfDoc(doc);
          setNumPages(doc.numPages);
          setPageNum(1);
          setPdfLoading(false);
        } catch (err) {
          if (cancelled) return;
          const message =
            err instanceof Error
              ? err.message
              : fetchErr instanceof Error
                ? fetchErr.message
                : 'Unable to render PDF document.';
          setPdfError(message);
          setPdfLoading(false);
          if (/failed to fetch|network|cors|unexpected server response/i.test(message)) {
            setUseIframeFallback(true);
          }
        }
      }
    };

    void loadPdf();

    return () => {
      cancelled = true;
      if (activeLoadingTask) void activeLoadingTask.destroy();
      if (createdBlobUrl) URL.revokeObjectURL(createdBlobUrl);
    };
  }, [pdfSourceUrl]);

  // PDF canvas rendering
  useEffect(() => {
    if (!pdfDoc || !canvasRef.current || useIframeFallback) return;
    let renderCancelled = false;
    let activeRenderTask: pdfjsLib.RenderTask | null = null;

    const renderPage = async () => {
      try {
        const page = await pdfDoc.getPage(pageNum);
        if (renderCancelled || !canvasRef.current) return;

        const baseViewport = page.getViewport({ scale: 1 });
        let scale = zoom;
        if (fitWidth && containerRef.current) {
          const avail = Math.max(containerRef.current.clientWidth - 40, 280);
          scale = avail / baseViewport.width;
        }
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const viewport = page.getViewport({ scale });
        const canvas = canvasRef.current;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        canvas.width = Math.floor(viewport.width * dpr);
        canvas.height = Math.floor(viewport.height * dpr);
        canvas.style.width = `${Math.floor(viewport.width)}px`;
        canvas.style.height = `${Math.floor(viewport.height)}px`;

        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        activeRenderTask = page.render({ canvasContext: ctx, viewport, canvas });
        await activeRenderTask.promise;
      } catch (err) {
        const isCancelErr =
          err instanceof Error &&
          (err.name === 'RenderingCancelledException' ||
            /rendering cancelled/i.test(err.message));
        if (!renderCancelled && !isCancelErr) {
          setPdfError(err instanceof Error ? err.message : 'Page render failed.');
        }
      }
    };

    void renderPage();
    return () => {
      renderCancelled = true;
      activeRenderTask?.cancel();
    };
  }, [pdfDoc, pageNum, zoom, fitWidth, isFullscreen, useIframeFallback]);

  // Non-PDF / non-image uploaded document parsing (DOCX, PPTX, XLSX/CSV, ODT, RTF, Code, Text)
  useEffect(() => {
    if (!previewResource) {
      setDocState({ kind: 'idle' });
      return;
    }

    if (category === 'pdf' || category === 'image' || category === 'legacy-office') {
      setDocState({ kind: 'idle' });
      return;
    }

    if (category === 'code' && previewResource.codeSnippet) {
      setDocState({ kind: 'text', text: previewResource.codeSnippet });
      return;
    }

    if (!safeDownloadUrl) {
      setDocState({
        kind: 'text',
        text: previewResource.previewContent || previewResource.description || '',
      });
      return;
    }

    let cancelled = false;
    const labelMap: Record<string, string> = {
      docx: 'Loading Word document (.docx)…',
      pptx: 'Extracting presentation slides (.pptx)…',
      spreadsheet: 'Parsing spreadsheet sheets…',
      odt: 'Loading OpenDocument text (.odt)…',
      rtf: 'Reading rich text document (.rtf)…',
      code: 'Fetching source file…',
      text: 'Fetching document text…',
    };
    setDocState({ kind: 'loading', label: labelMap[category] || 'Loading document preview…' });

    const loadDoc = async () => {
      try {
        const { bytes } = await fetchResourceBytes(safeDownloadUrl);
        if (cancelled) return;

        if (category === 'docx') {
          const parsed = await parseDocxContent(bytes);
          if (cancelled) return;
          setDocState({
            kind: 'docx',
            blocks: parsed.blocks,
            plainText: parsed.plainText,
          });
          return;
        }

        if (category === 'pptx') {
          const slides = await parsePptxSlides(bytes);
          if (cancelled) return;
          setActiveSlideIdx(0);
          setDocState({ kind: 'pptx', slides });
          return;
        }

        if (category === 'spreadsheet') {
          const sheets = parseSpreadsheet(bytes);
          if (cancelled) return;
          setActiveSheetIdx(0);
          setDocState({ kind: 'spreadsheet', sheets });
          return;
        }

        if (category === 'odt') {
          const paragraphs = await parseOdtParagraphs(bytes);
          if (cancelled) return;
          setDocState({ kind: 'odt', paragraphs });
          return;
        }

        if (category === 'rtf') {
          const raw = new TextDecoder().decode(bytes);
          setDocState({ kind: 'rtf', text: parseRtfToText(raw) });
          return;
        }

        const decoded = new TextDecoder().decode(bytes);
        setDocState({ kind: 'text', text: decoded });
      } catch (err) {
        if (cancelled) return;
        setDocState({
          kind: 'error',
          message:
            err instanceof Error
              ? err.message
              : 'Could not load uploaded file preview.',
        });
      }
    };

    void loadDoc();
    return () => {
      cancelled = true;
    };
  }, [previewResource?.id, previewResource?.codeSnippet, previewResource?.previewContent, category, safeDownloadUrl]);

  if (!previewResource) return null;

  const isAdmin = auth.actualRole === 'admin';
  const isFaculty = auth.actualRole === 'faculty';
  const isStudent = !isAdmin && !isFaculty;
  const isBookmarked = bookmarks.includes(previewResource.id);

  const getCopyableText = (): string => {
    if (docState.kind === 'docx') return docState.plainText;
    if (docState.kind === 'odt') return docState.paragraphs.join('\n\n');
    if (docState.kind === 'rtf') return docState.text;
    if (docState.kind === 'text') return docState.text;
    if (docState.kind === 'pptx') {
      return docState.slides
        .map((s) => `Slide ${s.index}: ${s.title}\n${s.paragraphs.join('\n')}`)
        .join('\n\n');
    }
    return previewResource.codeSnippet || previewResource.previewContent || '';
  };

  const handleCopyText = async () => {
    const text = getCopyableText();
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedText(true);
      addToast('success', 'Copied to clipboard.');
      window.setTimeout(() => setCopiedText(false), 1800);
    } catch {
      addToast('error', 'Clipboard access was blocked by the browser.');
    }
  };

  const handleDownloadPdf = async () => {
    if (downloadingPdf) return;
    setDownloadingPdf(true);
    try {
      await triggerResourceDownload(previewResource, addToast);
    } finally {
      setDownloadingPdf(false);
    }
  };

  const handleImageError = () => {
    if (!usedImgProxy && safeDownloadUrl && isFirebaseStorageUrl(safeDownloadUrl)) {
      setUsedImgProxy(true);
      setImgSrc(getProxyUrl(safeDownloadUrl));
      return;
    }
    setImgFailed(true);
  };

  const legacyEmbedUrl = safeDownloadUrl
    ? legacyViewer === 'google'
      ? `https://docs.google.com/gview?url=${encodeURIComponent(safeDownloadUrl)}&embedded=true`
      : `https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(safeDownloadUrl)}`
    : null;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#151A17]/80 flex items-center justify-center p-2 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="preview-modal-title"
    >
      <div
        className={`bg-[var(--ev-surface-elevated)] text-[var(--ev-charcoal)] border border-[var(--ev-hairline-strong)] flex flex-col shadow-2xl ${
          isFullscreen
            ? 'w-full h-full max-w-none max-h-none'
            : 'w-full max-w-5xl max-h-[92vh]'
        }`}
      >
        {/* Header */}
        <div className="bg-[#151A17] text-[#F5F2EA] px-5 py-4 flex items-start justify-between gap-4 shrink-0">
          <div className="space-y-1 min-w-0">
            <div className="text-xs font-mono text-[#D4F35E] truncate">
              {previewResource.subjectCode} · {previewResource.subjectName} · {previewResource.category}
            </div>
            <h2 id="preview-modal-title" className="font-display text-lg sm:text-xl font-bold truncate">
              {previewResource.title}
            </h2>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setIsFullscreen((v) => !v)}
              aria-label={isFullscreen ? 'Exit fullscreen preview' : 'Expand preview'}
              className="w-9 h-9 inline-flex items-center justify-center text-[#F5F2EA]/80 hover:text-[#D4F35E] border border-[#F5F2EA]/20 cursor-pointer"
            >
              {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => setPreviewResource(null)}
              aria-label="Close resource preview"
              className="w-9 h-9 inline-flex items-center justify-center text-[#F5F2EA]/80 hover:text-[#D4F35E] border border-[#F5F2EA]/20 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Metadata Strip */}
        <div className="px-5 py-2.5 bg-[var(--ev-surface)] border-b border-[var(--ev-hairline)] flex flex-wrap items-center justify-between gap-3 text-xs text-[var(--ev-muted)] shrink-0">
          <div>
            {previewResource.branch} · {previewResource.academicYear} · {previewResource.semester} ·{' '}
            {previewResource.fileType} ({previewResource.fileSizeLabel})
          </div>
          <div>
            {previewResource.isDemoSample
              ? 'Seeded Catalog Record'
              : `Updated ${previewResource.updatedAt}`}
          </div>
        </div>

        {/* Preview Content Body */}
        <div ref={containerRef} className="p-4 sm:p-6 overflow-y-auto flex-1 space-y-4">
          <p className="text-sm text-[var(--ev-muted)] leading-relaxed">
            {previewResource.description}
          </p>

          {category === 'pdf' && pdfSourceUrl ? (
            <div className="space-y-3">
              {/* PDF Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 bg-[var(--ev-surface)] border border-[var(--ev-hairline)] text-xs">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={pageNum <= 1 || !pdfDoc}
                    onClick={() => setPageNum((p) => Math.max(1, p - 1))}
                    aria-label="Previous page"
                    className="w-8 h-8 inline-flex items-center justify-center border border-[var(--ev-hairline)] disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <span className="px-2 font-mono tabular-nums">
                    Page {pageNum} / {numPages || '—'}
                  </span>
                  <button
                    type="button"
                    disabled={!pdfDoc || pageNum >= numPages}
                    onClick={() => setPageNum((p) => Math.min(numPages, p + 1))}
                    aria-label="Next page"
                    className="w-8 h-8 inline-flex items-center justify-center border border-[var(--ev-hairline)] disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setFitWidth(false);
                      setZoom((z) => Math.max(0.6, Number((z - 0.2).toFixed(2))));
                    }}
                    aria-label="Zoom out"
                    className="w-8 h-8 inline-flex items-center justify-center border border-[var(--ev-hairline)] cursor-pointer"
                  >
                    <ZoomOut className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setFitWidth(true)}
                    className={`px-2.5 h-8 border text-[11px] font-semibold cursor-pointer ${
                      fitWidth
                        ? 'bg-[#151A17] text-[#D4F35E] border-[#151A17]'
                        : 'border-[var(--ev-hairline)]'
                    }`}
                  >
                    Fit Width
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setFitWidth(false);
                      setZoom((z) => Math.min(2.4, Number((z + 0.2).toFixed(2))));
                    }}
                    aria-label="Zoom in"
                    className="w-8 h-8 inline-flex items-center justify-center border border-[var(--ev-hairline)] cursor-pointer"
                  >
                    <ZoomIn className="w-4 h-4" />
                  </button>
                  <a
                    href={pdfBlobUrl || pdfSourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-2.5 h-8 border border-[var(--ev-hairline)] text-[var(--ev-forest)] font-semibold hover:underline"
                  >
                    <span>New Tab</span>
                    <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                  </a>
                </div>
              </div>

              {useIframeFallback ? (
                <iframe
                  src={pdfBlobUrl || pdfSourceUrl}
                  title={previewResource.title}
                  className="w-full h-[540px] border border-[var(--ev-hairline)] bg-white"
                />
              ) : pdfError ? (
                <div className="p-6 bg-[var(--ev-surface)] border border-[var(--ev-copper)] space-y-3 text-sm">
                  <div className="flex items-center gap-2 font-semibold text-[var(--ev-copper)]">
                    <AlertCircle className="w-4 h-4" aria-hidden="true" />
                    <span>PDF canvas preview could not load ({pdfError})</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setUseIframeFallback(true)}
                      className="px-3.5 py-2 text-xs font-semibold bg-[#151A17] text-[#D4F35E] cursor-pointer"
                    >
                      Try Embedded Browser Viewer
                    </button>
                    <button
                      type="button"
                      disabled={downloadingPdf}
                      onClick={() => void handleDownloadPdf()}
                      className="px-3.5 py-2 text-xs font-semibold border border-[var(--ev-hairline-strong)] cursor-pointer disabled:opacity-50"
                    >
                      Download PDF
                    </button>
                  </div>
                </div>
              ) : pdfLoading ? (
                <div className="h-72 flex items-center justify-center gap-2 bg-[var(--ev-surface)] border border-[var(--ev-hairline)] text-xs text-[var(--ev-muted)]">
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  <span>Rendering PDF pages…</span>
                </div>
              ) : (
                <div className="bg-[var(--ev-surface)] border border-[var(--ev-hairline)] p-3 overflow-auto flex justify-center">
                  <canvas
                    ref={canvasRef}
                    className={`shadow-md bg-white ${fitWidth ? 'max-w-full' : 'shrink-0'}`}
                  />
                </div>
              )}
            </div>
          ) : category === 'image' && imgSrc ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between p-2.5 bg-[var(--ev-surface)] border border-[var(--ev-hairline)] text-xs">
                <span className="font-semibold">Image Preview</span>
                <div className="flex items-center gap-2">
                  {[75, 100, 150].map((pct) => (
                    <button
                      key={pct}
                      type="button"
                      onClick={() => setImageZoom(pct)}
                      className={`px-2.5 py-1 border text-[11px] font-mono cursor-pointer ${
                        imageZoom === pct
                          ? 'bg-[#151A17] text-[#D4F35E] border-[#151A17]'
                          : 'border-[var(--ev-hairline)]'
                      }`}
                    >
                      {pct}%
                    </button>
                  ))}
                </div>
              </div>
              {imgFailed ? (
                <div className="p-6 bg-[var(--ev-surface)] border border-[var(--ev-copper)] text-sm text-[var(--ev-muted)] space-y-2">
                  <div className="font-semibold text-[var(--ev-copper)]">
                    Could not display this image inline.
                  </div>
                  <p className="text-xs">
                    Use Download PDF below to save a viewable PDF copy of this image.
                  </p>
                </div>
              ) : (
                <div className="bg-[var(--ev-surface)] border border-[var(--ev-hairline)] p-4 overflow-auto flex justify-center">
                  <img
                    src={imgSrc}
                    alt={previewResource.title}
                    onError={handleImageError}
                    style={{ width: `${imageZoom}%`, maxWidth: 'none' }}
                    className="h-auto object-contain bg-white shadow-sm"
                  />
                </div>
              )}
            </div>
          ) : category === 'legacy-office' ? (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 bg-[var(--ev-surface)] border border-[var(--ev-hairline)] text-xs">
                <span className="font-semibold text-[var(--ev-forest)]">
                  Legacy Office Preview ({previewResource.fileType})
                </span>
                {legacyEmbedUrl && (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setLegacyViewer('google')}
                      className={`px-2.5 py-1 border text-[11px] font-semibold cursor-pointer ${
                        legacyViewer === 'google'
                          ? 'bg-[#151A17] text-[#D4F35E] border-[#151A17]'
                          : 'border-[var(--ev-hairline)]'
                      }`}
                    >
                      Google Docs Viewer
                    </button>
                    <button
                      type="button"
                      onClick={() => setLegacyViewer('office')}
                      className={`px-2.5 py-1 border text-[11px] font-semibold cursor-pointer ${
                        legacyViewer === 'office'
                          ? 'bg-[#151A17] text-[#D4F35E] border-[#151A17]'
                          : 'border-[var(--ev-hairline)]'
                      }`}
                    >
                      Office Online Viewer
                    </button>
                  </div>
                )}
              </div>

              {legacyEmbedUrl ? (
                <iframe
                  key={legacyEmbedUrl}
                  src={legacyEmbedUrl}
                  title={previewResource.title}
                  className="w-full h-[540px] border border-[var(--ev-hairline)] bg-white"
                />
              ) : null}

              {previewResource.previewContent ? (
                <div className="bg-[var(--ev-surface)] border border-[var(--ev-hairline)] p-4 text-xs text-[var(--ev-muted)] leading-relaxed">
                  {previewResource.previewContent}
                </div>
              ) : null}

              <div className="text-[11px] text-[var(--ev-muted)]">
                If the embedded viewer takes a moment or is blocked by your network, click{' '}
                <strong className="text-[var(--ev-charcoal)]">Download PDF</strong> below to save a
                PDF copy.
              </div>
            </div>
          ) : docState.kind === 'loading' ? (
            <div className="h-64 flex items-center justify-center gap-2 bg-[var(--ev-surface)] border border-[var(--ev-hairline)] text-xs text-[var(--ev-muted)]">
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              <span>{docState.label}</span>
            </div>
          ) : docState.kind === 'error' ? (
            <div className="space-y-3">
              <div className="p-5 bg-[var(--ev-surface)] border border-[var(--ev-copper)] space-y-2 text-xs">
                <div className="flex items-center gap-2 font-semibold text-[var(--ev-copper)]">
                  <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Full preview could not be loaded ({docState.message})</span>
                </div>
                <p className="text-[var(--ev-muted)]">
                  Showing stored summary below. Use Download PDF to export a PDF copy.
                </p>
              </div>
              {previewResource.previewContent ? (
                <div className="bg-[var(--ev-surface)] border border-[var(--ev-hairline)] p-5">
                  <pre className="whitespace-pre-wrap font-sans text-sm text-[var(--ev-charcoal)] leading-relaxed">
                    {previewResource.previewContent}
                  </pre>
                </div>
              ) : null}
            </div>
          ) : docState.kind === 'docx' ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between p-2.5 bg-[var(--ev-surface)] border border-[var(--ev-hairline)] text-xs">
                <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--ev-forest)]">
                  <FileText className="w-4 h-4" aria-hidden="true" />
                  <span>Word Document Preview (.docx)</span>
                </span>
                <button
                  type="button"
                  onClick={() => void handleCopyText()}
                  className="inline-flex items-center gap-1 px-2.5 py-1 border border-[var(--ev-hairline)] cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{copiedText ? 'Copied' : 'Copy Text'}</span>
                </button>
              </div>

              <div className="bg-white text-[#151A17] border border-[var(--ev-hairline)] p-6 sm:p-8 space-y-4 shadow-sm max-h-[60vh] overflow-y-auto">
                {docState.blocks.length === 0 ? (
                  <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed">
                    {docState.plainText || previewResource.previewContent || 'Empty document.'}
                  </pre>
                ) : (
                  docState.blocks.map((block, idx) => {
                    if (block.type === 'heading') {
                      const cls =
                        block.level === 1
                          ? 'font-display text-2xl font-bold text-[#151A17] pt-2'
                          : block.level === 2
                            ? 'font-display text-xl font-bold text-[#1F3D2E] pt-1.5'
                            : 'font-display text-base font-bold text-[#151A17] pt-1';
                      return (
                        <div key={idx} className={cls}>
                          {block.text}
                        </div>
                      );
                    }
                    if (block.type === 'list' && block.items) {
                      const ListTag = block.ordered ? 'ol' : 'ul';
                      return (
                        <ListTag
                          key={idx}
                          className={`pl-6 space-y-1 text-sm leading-relaxed ${
                            block.ordered ? 'list-decimal' : 'list-disc'
                          }`}
                        >
                          {block.items.map((item, itemIdx) => (
                            <li key={itemIdx}>{item}</li>
                          ))}
                        </ListTag>
                      );
                    }
                    if (block.type === 'table' && block.rows) {
                      return (
                        <div key={idx} className="overflow-x-auto border border-[#D4D4CE]">
                          <table className="w-full text-xs border-collapse">
                            <tbody>
                              {block.rows.map((row, rIdx) => (
                                <tr
                                  key={rIdx}
                                  className={
                                    rIdx === 0
                                      ? 'bg-[#F3F1EA] font-semibold'
                                      : 'border-t border-[#E5E3DC]'
                                  }
                                >
                                  {row.map((cell, cIdx) => (
                                    <td
                                      key={cIdx}
                                      className="px-3 py-2 border-r border-[#E5E3DC] last:border-r-0 align-top"
                                    >
                                      {cell}
                                    </td>
                                  ))}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      );
                    }
                    return (
                      <p key={idx} className="text-sm leading-relaxed text-[#222824]">
                        {block.text}
                      </p>
                    );
                  })
                )}
              </div>
            </div>
          ) : docState.kind === 'pptx' ? (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 bg-[var(--ev-surface)] border border-[var(--ev-hairline)] text-xs">
                <div className="flex items-center gap-2">
                  <Layers className="w-4 h-4 text-[var(--ev-forest)]" aria-hidden="true" />
                  <span className="font-semibold">
                    Presentation ({docState.slides.length}{' '}
                    {docState.slides.length === 1 ? 'slide' : 'slides'})
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  {!showAllSlides && docState.slides.length > 0 && (
                    <>
                      <button
                        type="button"
                        disabled={activeSlideIdx <= 0}
                        onClick={() => setActiveSlideIdx((i) => Math.max(0, i - 1))}
                        aria-label="Previous slide"
                        className="w-8 h-8 inline-flex items-center justify-center border border-[var(--ev-hairline)] disabled:opacity-40 cursor-pointer"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <span className="px-2 font-mono tabular-nums">
                        Slide {activeSlideIdx + 1} / {docState.slides.length}
                      </span>
                      <button
                        type="button"
                        disabled={activeSlideIdx >= docState.slides.length - 1}
                        onClick={() =>
                          setActiveSlideIdx((i) => Math.min(docState.slides.length - 1, i + 1))
                        }
                        aria-label="Next slide"
                        className="w-8 h-8 inline-flex items-center justify-center border border-[var(--ev-hairline)] disabled:opacity-40 cursor-pointer"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowAllSlides((v) => !v)}
                    className={`px-2.5 h-8 border text-[11px] font-semibold cursor-pointer ${
                      showAllSlides
                        ? 'bg-[#151A17] text-[#D4F35E] border-[#151A17]'
                        : 'border-[var(--ev-hairline)]'
                    }`}
                  >
                    {showAllSlides ? 'Single Slide' : 'All Slides'}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleCopyText()}
                    className="inline-flex items-center gap-1 px-2.5 h-8 border border-[var(--ev-hairline)] cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{copiedText ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
              </div>

              {docState.slides.length === 0 ? (
                <div className="p-6 bg-[var(--ev-surface)] border border-[var(--ev-hairline)] text-sm text-[var(--ev-muted)]">
                  No readable slide text found in this presentation.
                </div>
              ) : (
                <div className="space-y-4">
                  {(showAllSlides
                    ? docState.slides
                    : [docState.slides[activeSlideIdx] || docState.slides[0]]
                  ).map((slide) => (
                    <div
                      key={slide.index}
                      className="bg-white text-[#151A17] border border-[var(--ev-hairline)] shadow-sm overflow-hidden"
                    >
                      <div className="bg-[#151A17] text-[#D4F35E] px-5 py-2.5 flex items-center justify-between text-xs font-mono">
                        <span>Slide {slide.index}</span>
                        <span className="text-[#F5F2EA]/70 truncate max-w-[75%]">
                          {previewResource.subjectCode}
                        </span>
                      </div>
                      <div className="p-6 sm:p-8 min-h-[220px] space-y-4">
                        <h3 className="font-display text-xl sm:text-2xl font-bold text-[#151A17]">
                          {slide.title}
                        </h3>
                        {slide.paragraphs.length > 0 ? (
                          <ul className="space-y-2 list-disc pl-5 text-sm text-[#2A322D] leading-relaxed">
                            {slide.paragraphs.map((p, idx) => (
                              <li key={idx}>{p}</li>
                            ))}
                          </ul>
                        ) : (
                          <p className="text-xs italic text-[#666]">
                            Visual slide (no extracted body text).
                          </p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : docState.kind === 'spreadsheet' ? (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 bg-[var(--ev-surface)] border border-[var(--ev-hairline)] text-xs">
                <div className="flex items-center gap-2">
                  <Table2 className="w-4 h-4 text-[var(--ev-forest)]" aria-hidden="true" />
                  <span className="font-semibold">
                    Spreadsheet Preview ({docState.sheets.length}{' '}
                    {docState.sheets.length === 1 ? 'sheet' : 'sheets'})
                  </span>
                </div>
                <div className="flex flex-wrap gap-1">
                  {docState.sheets.map((sheet, idx) => (
                    <button
                      key={sheet.name}
                      type="button"
                      onClick={() => setActiveSheetIdx(idx)}
                      className={`px-2.5 py-1 border text-[11px] font-semibold cursor-pointer ${
                        activeSheetIdx === idx
                          ? 'bg-[#151A17] text-[#D4F35E] border-[#151A17]'
                          : 'border-[var(--ev-hairline)]'
                      }`}
                    >
                      {sheet.name}
                    </button>
                  ))}
                </div>
              </div>

              {(() => {
                const activeSheet = docState.sheets[activeSheetIdx] || docState.sheets[0];
                if (!activeSheet || activeSheet.rows.length === 0) {
                  return (
                    <div className="p-6 bg-[var(--ev-surface)] border border-[var(--ev-hairline)] text-xs text-[var(--ev-muted)]">
                      This sheet is empty.
                    </div>
                  );
                }
                return (
                  <div className="space-y-2">
                    <div className="overflow-auto max-h-[56vh] bg-white border border-[var(--ev-hairline)]">
                      <table className="w-full text-xs text-left border-collapse">
                        <thead className="bg-[#151A17] text-[#F5F2EA] sticky top-0">
                          <tr>
                            {activeSheet.rows[0].map((cell, cIdx) => (
                              <th
                                key={cIdx}
                                className="px-3 py-2 font-mono font-semibold border-r border-[#F5F2EA]/15 whitespace-nowrap"
                              >
                                {cell || `Col ${cIdx + 1}`}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E6E4DC]">
                          {activeSheet.rows.slice(1).map((row, rIdx) => (
                            <tr key={rIdx} className={rIdx % 2 === 1 ? 'bg-[#FAF9F5]' : 'bg-white'}>
                              {row.map((cell, cIdx) => (
                                <td
                                  key={cIdx}
                                  className="px-3 py-1.5 border-r border-[#ECEAE3] text-[#1D2420] whitespace-nowrap"
                                >
                                  {cell}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    {activeSheet.truncated && (
                      <div className="text-[11px] text-[var(--ev-muted)]">
                        Showing first {activeSheet.rows.length} rows in preview.
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>
          ) : docState.kind === 'odt' ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between p-2.5 bg-[var(--ev-surface)] border border-[var(--ev-hairline)] text-xs">
                <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--ev-forest)]">
                  <FileText className="w-4 h-4" aria-hidden="true" />
                  <span>OpenDocument Preview (.odt)</span>
                </span>
                <button
                  type="button"
                  onClick={() => void handleCopyText()}
                  className="inline-flex items-center gap-1 px-2.5 py-1 border border-[var(--ev-hairline)] cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{copiedText ? 'Copied' : 'Copy Text'}</span>
                </button>
              </div>
              <div className="bg-white text-[#151A17] border border-[var(--ev-hairline)] p-6 sm:p-8 space-y-3 max-h-[60vh] overflow-y-auto">
                {docState.paragraphs.length === 0 ? (
                  <p className="text-sm text-[#666]">No readable paragraphs found.</p>
                ) : (
                  docState.paragraphs.map((p, idx) => (
                    <p key={idx} className="text-sm leading-relaxed">
                      {p}
                    </p>
                  ))
                )}
              </div>
            </div>
          ) : docState.kind === 'rtf' ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between p-2.5 bg-[var(--ev-surface)] border border-[var(--ev-hairline)] text-xs">
                <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--ev-forest)]">
                  <FileText className="w-4 h-4" aria-hidden="true" />
                  <span>Rich Text Preview (.rtf)</span>
                </span>
                <button
                  type="button"
                  onClick={() => void handleCopyText()}
                  className="inline-flex items-center gap-1 px-2.5 py-1 border border-[var(--ev-hairline)] cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{copiedText ? 'Copied' : 'Copy Text'}</span>
                </button>
              </div>
              <pre className="whitespace-pre-wrap font-sans bg-white text-[#151A17] border border-[var(--ev-hairline)] p-6 text-sm leading-relaxed max-h-[60vh] overflow-y-auto">
                {docState.text || previewResource.previewContent || 'Empty RTF document.'}
              </pre>
            </div>
          ) : category === 'code' ? (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-[var(--ev-forest)]">
                  Source Listing ({previewResource.codeLanguage || inferredExt || 'code'})
                </span>
                <button
                  type="button"
                  onClick={() => void handleCopyText()}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium border border-[var(--ev-hairline)] cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{copiedText ? 'Copied' : 'Copy Code'}</span>
                </button>
              </div>
              <pre className="bg-[#151A17] text-[#F5F2EA] p-5 text-xs sm:text-sm font-mono overflow-x-auto leading-relaxed max-h-[60vh]">
                <code>
                  {docState.kind === 'text'
                    ? docState.text
                    : previewResource.codeSnippet || previewResource.previewContent}
                </code>
              </pre>
            </div>
          ) : (
            <div className="bg-[var(--ev-surface)] border border-[var(--ev-hairline)] p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--ev-forest)]">
                  <FileText className="w-4 h-4" aria-hidden="true" />
                  <span>Document Preview</span>
                </div>
                <button
                  type="button"
                  onClick={() => void handleCopyText()}
                  className="inline-flex items-center gap-1 text-xs text-[var(--ev-muted)] hover:text-[var(--ev-charcoal)] cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>{copiedText ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
              <pre className="whitespace-pre-wrap font-sans text-sm text-[var(--ev-charcoal)] leading-relaxed max-h-[60vh] overflow-y-auto">
                {docState.kind === 'text'
                  ? docState.text || previewResource.previewContent
                  : previewResource.previewContent}
              </pre>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-3.5 bg-[var(--ev-surface)] border-t border-[var(--ev-hairline)] flex flex-wrap items-center justify-between gap-3 shrink-0">
          {previewResource.id.startsWith('sub-preview-') ? (
            <div className="text-xs text-[var(--ev-muted)]">Submitted Assignment PDF</div>
          ) : isStudent ? (
            <button
              type="button"
              onClick={() => toggleBookmark(previewResource.id)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold border transition-colors cursor-pointer ${
                isBookmarked
                  ? 'bg-[#151A17] text-[#D4F35E] border-[#151A17]'
                  : 'bg-[var(--ev-surface-elevated)] text-[var(--ev-charcoal)] border-[var(--ev-hairline-strong)]'
              }`}
            >
              <Bookmark className="w-4 h-4" aria-hidden="true" />
              <span>{isBookmarked ? 'Bookmarked' : 'Bookmark Resource'}</span>
            </button>
          ) : (
            <div className="text-xs text-[var(--ev-muted)]">
              {isAdmin ? 'Admin Moderation Preview' : 'Faculty Resource Preview'}
            </div>
          )}

          <div className="flex items-center gap-2.5">
            {!isAdmin && (
              <button
                type="button"
                onClick={() => setChatDrawerOpen(true)}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold bg-[#151A17] text-[#D4F35E] border border-[#151A17] hover:bg-[#232b26] transition-colors cursor-pointer"
              >
                <Sparkles className="w-4 h-4" aria-hidden="true" />
                <span>{isFaculty ? 'Ask Copilot' : 'Ask Gemini'}</span>
              </button>
            )}
            <button
              type="button"
              disabled={downloadingPdf}
              onClick={() => void handleDownloadPdf()}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold bg-[#D4F35E] text-[#151A17] border border-[#151A17]/15 hover:bg-[#e5fb91] transition-colors cursor-pointer ev-tactile-btn disabled:opacity-60"
            >
              {downloadingPdf ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <Download className="w-4 h-4" aria-hidden="true" />
              )}
              <span>{downloadingPdf ? 'Preparing PDF…' : 'Download PDF'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
