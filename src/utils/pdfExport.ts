import { jsPDF } from 'jspdf';
import { ResourceItem } from '../types/eduvault';
import {
  classifyResourcePreview,
  fetchResourceBytes,
  inferFileExtension,
  isSafeHttpUrl,
  parseDocxContent,
  parseOdtParagraphs,
  parsePptxSlides,
  parseRtfToText,
  parseSpreadsheet,
} from './documentPreview';

function buildSafePdfFilename(res: ResourceItem): string {
  const baseFromOriginal = res.originalFilename
    ? res.originalFilename.replace(/\.[^.]+$/, '')
    : res.title;
  const slug = baseFromOriginal
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 96);
  return `${slug || 'eduvault_document'}.pdf`;
}

function downloadBlobAsPdf(blob: Blob, filename: string) {
  const pdfBlob = blob.type === 'application/pdf' ? blob : new Blob([blob], { type: 'application/pdf' });
  const blobUrl = URL.createObjectURL(pdfBlob);
  const a = document.createElement('a');
  a.href = blobUrl;
  a.download = filename.toLowerCase().endsWith('.pdf') ? filename : `${filename}.pdf`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(blobUrl), 1500);
}

function addDocumentHeader(pdf: jsPDF, res: ResourceItem, subtitleNote?: string): number {
  const pageWidth = pdf.internal.pageSize.getWidth();
  const margin = 14;
  pdf.setFillColor(21, 26, 23);
  pdf.rect(0, 0, pageWidth, 24, 'F');

  pdf.setTextColor(212, 243, 94);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(9);
  pdf.text(`EDUVAULT · ${res.subjectCode} · ${res.category.toUpperCase()}`, margin, 10);

  pdf.setTextColor(245, 242, 234);
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8);
  pdf.text(
    `${res.branch} | ${res.semester} | ${res.academicYear}${subtitleNote ? ` | ${subtitleNote}` : ''}`,
    margin,
    18,
  );

  let y = 34;
  pdf.setTextColor(21, 26, 23);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(14);
  const titleLines = pdf.splitTextToSize(res.title, pageWidth - margin * 2);
  pdf.text(titleLines, margin, y);
  y += titleLines.length * 6.5 + 2;

  if (res.description) {
    pdf.setTextColor(80, 88, 82);
    pdf.setFont('helvetica', 'italic');
    pdf.setFontSize(9.5);
    const descLines = pdf.splitTextToSize(res.description, pageWidth - margin * 2);
    pdf.text(descLines, margin, y);
    y += descLines.length * 4.5 + 4;
  }

  pdf.setDrawColor(210, 208, 200);
  pdf.line(margin, y, pageWidth - margin, y);
  return y + 7;
}

function addPageFooters(pdf: jsPDF) {
  const totalPages = pdf.getNumberOfPages();
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  for (let i = 1; i <= totalPages; i++) {
    pdf.setPage(i);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8);
    pdf.setTextColor(120, 125, 120);
    pdf.text(`Page ${i} of ${totalPages}`, pageWidth - 14, pageHeight - 8, { align: 'right' });
    pdf.text('Generated as PDF by EduVault', 14, pageHeight - 8);
  }
}

function appendWrappedText(
  pdf: jsPDF,
  text: string,
  startY: number,
  options?: { font?: 'helvetica' | 'courier'; fontSize?: number; lineHeight?: number },
): number {
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const margin = 14;
  const font = options?.font ?? 'helvetica';
  const fontSize = options?.fontSize ?? 10;
  const lineHeight = options?.lineHeight ?? 4.8;

  pdf.setFont(font, 'normal');
  pdf.setFontSize(fontSize);
  pdf.setTextColor(28, 32, 30);

  let y = startY;
  const rawParagraphs = text.replace(/\r\n/g, '\n').split('\n');
  for (const para of rawParagraphs) {
    const lines = para.length === 0 ? [''] : (pdf.splitTextToSize(para, pageWidth - margin * 2) as string[]);
    for (const line of lines) {
      if (y > pageHeight - 16) {
        pdf.addPage();
        y = 18;
      }
      if (line) pdf.text(line, margin, y);
      y += lineHeight;
    }
  }
  return y;
}

async function imageBytesToDataUrl(
  bytes: ArrayBuffer,
  contentType: string,
): Promise<{ dataUrl: string; width: number; height: number }> {
  const blob = new Blob([bytes], { type: contentType || 'image/png' });
  const objUrl = URL.createObjectURL(blob);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Image decoding failed.'));
      el.src = objUrl;
    });
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth || img.width;
    canvas.height = img.naturalHeight || img.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable.');
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0);
    return {
      dataUrl: canvas.toDataURL('image/jpeg', 0.92),
      width: canvas.width,
      height: canvas.height,
    };
  } finally {
    URL.revokeObjectURL(objUrl);
  }
}

export async function exportResourceAsPdf(
  res: ResourceItem,
  onFeedback?: (type: 'info' | 'success' | 'error', text: string) => void,
): Promise<void> {
  const filename = buildSafePdfFilename(res);
  const category = classifyResourcePreview(res);

  // 1. If resource already has a PDF (native PDF or server-converted preview PDF), download that PDF directly
  const directPdfUrl = isSafeHttpUrl(res.previewPdfUrl)
    ? res.previewPdfUrl!
    : (inferFileExtension(res) === 'pdf' || res.mimeType === 'application/pdf') && isSafeHttpUrl(res.downloadUrl)
      ? res.downloadUrl!
      : null;

  if (directPdfUrl) {
    try {
      onFeedback?.('info', `Preparing PDF: ${filename}…`);
      const { bytes } = await fetchResourceBytes(directPdfUrl);
      downloadBlobAsPdf(new Blob([bytes], { type: 'application/pdf' }), filename);
      onFeedback?.('success', `Downloaded ${filename}`);
      return;
    } catch (err) {
      onFeedback?.(
        'error',
        err instanceof Error ? `Could not download PDF: ${err.message}` : 'Could not download PDF.',
      );
      return;
    }
  }

  // 2. Otherwise convert/render the document content cleanly into a downloadable PDF
  onFeedback?.('info', `Converting ${res.fileType || 'document'} to PDF…`);
  try {
    const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();
    const margin = 14;

    if (category === 'image' && res.downloadUrl && isSafeHttpUrl(res.downloadUrl)) {
      const { bytes, contentType } = await fetchResourceBytes(res.downloadUrl);
      const { dataUrl, width, height } = await imageBytesToDataUrl(bytes, contentType);
      const y = addDocumentHeader(pdf, res, `Exported from ${res.fileType || 'Image'}`);
      const availW = pageWidth - margin * 2;
      const availH = pageHeight - y - 18;
      const ratio = Math.min(availW / width, availH / height);
      const drawW = Math.max(10, width * ratio);
      const drawH = Math.max(10, height * ratio);
      const drawX = margin + (availW - drawW) / 2;
      pdf.addImage(dataUrl, 'JPEG', drawX, y, drawW, drawH);
      addPageFooters(pdf);
      downloadBlobAsPdf(pdf.output('blob'), filename);
      onFeedback?.('success', `Downloaded ${filename}`);
      return;
    }

    if (category === 'docx' && res.downloadUrl && isSafeHttpUrl(res.downloadUrl)) {
      const { bytes } = await fetchResourceBytes(res.downloadUrl);
      const parsed = await parseDocxContent(bytes);
      const y = addDocumentHeader(pdf, res, 'Exported from DOCX');
      appendWrappedText(pdf, parsed.plainText || res.previewContent || res.description, y);
      addPageFooters(pdf);
      downloadBlobAsPdf(pdf.output('blob'), filename);
      onFeedback?.('success', `Downloaded ${filename}`);
      return;
    }

    if (category === 'pptx' && res.downloadUrl && isSafeHttpUrl(res.downloadUrl)) {
      const { bytes } = await fetchResourceBytes(res.downloadUrl);
      const slides = await parsePptxSlides(bytes);
      let y = addDocumentHeader(pdf, res, `Exported from PPTX (${slides.length} slides)`);
      for (const slide of slides) {
        if (y > pageHeight - 36) {
          pdf.addPage();
          y = 18;
        }
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(11);
        pdf.setTextColor(31, 61, 46);
        const headingLines = pdf.splitTextToSize(`Slide ${slide.index}: ${slide.title}`, pageWidth - margin * 2);
        pdf.text(headingLines, margin, y);
        y += headingLines.length * 5.2 + 1.5;
        y = appendWrappedText(
          pdf,
          slide.paragraphs.length > 0 ? slide.paragraphs.map((p) => `• ${p}`).join('\n') : '(No body text)',
          y,
          { fontSize: 9.5, lineHeight: 4.5 },
        );
        y += 4;
      }
      addPageFooters(pdf);
      downloadBlobAsPdf(pdf.output('blob'), filename);
      onFeedback?.('success', `Downloaded ${filename}`);
      return;
    }

    if (category === 'spreadsheet' && res.downloadUrl && isSafeHttpUrl(res.downloadUrl)) {
      const { bytes } = await fetchResourceBytes(res.downloadUrl);
      const sheets = parseSpreadsheet(bytes, 300, 16);
      let y = addDocumentHeader(pdf, res, `Exported from ${res.fileType || 'Spreadsheet'}`);
      for (const sheet of sheets) {
        if (y > pageHeight - 30) {
          pdf.addPage();
          y = 18;
        }
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(11);
        pdf.setTextColor(31, 61, 46);
        pdf.text(`Sheet: ${sheet.name}`, margin, y);
        y += 6;
        const bodyText = sheet.rows.map((r) => r.join('  |  ')).join('\n');
        y = appendWrappedText(pdf, bodyText || '(Empty sheet)', y, {
          font: 'courier',
          fontSize: 7.5,
          lineHeight: 3.8,
        });
        y += 5;
      }
      addPageFooters(pdf);
      downloadBlobAsPdf(pdf.output('blob'), filename);
      onFeedback?.('success', `Downloaded ${filename}`);
      return;
    }

    if (category === 'odt' && res.downloadUrl && isSafeHttpUrl(res.downloadUrl)) {
      const { bytes } = await fetchResourceBytes(res.downloadUrl);
      const lines = await parseOdtParagraphs(bytes);
      const y = addDocumentHeader(pdf, res, 'Exported from ODT');
      appendWrappedText(pdf, lines.join('\n\n') || res.previewContent, y);
      addPageFooters(pdf);
      downloadBlobAsPdf(pdf.output('blob'), filename);
      onFeedback?.('success', `Downloaded ${filename}`);
      return;
    }

    if (category === 'rtf' && res.downloadUrl && isSafeHttpUrl(res.downloadUrl)) {
      const { bytes } = await fetchResourceBytes(res.downloadUrl);
      const raw = new TextDecoder().decode(bytes);
      const y = addDocumentHeader(pdf, res, 'Exported from RTF');
      appendWrappedText(pdf, parseRtfToText(raw) || res.previewContent, y);
      addPageFooters(pdf);
      downloadBlobAsPdf(pdf.output('blob'), filename);
      onFeedback?.('success', `Downloaded ${filename}`);
      return;
    }

    // Text / Code / Lab listings / Legacy Office summaries / Inline catalog excerpts
    let content = res.codeSnippet || res.previewContent || res.description;
    if (!res.codeSnippet && res.downloadUrl && isSafeHttpUrl(res.downloadUrl) && category !== 'legacy-office') {
      try {
        const { bytes } = await fetchResourceBytes(res.downloadUrl);
        const decoded = new TextDecoder().decode(bytes).trim();
        if (decoded) content = decoded;
      } catch {
        // Keep inline preview content
      }
    }

    const isCode = category === 'code';
    const y = addDocumentHeader(
      pdf,
      res,
      isCode
        ? `Source Listing (${res.codeLanguage || inferFileExtension(res) || 'code'})`
        : category === 'legacy-office'
          ? `PDF Summary (${res.fileType || 'Office'})`
          : 'PDF Document',
    );
    appendWrappedText(pdf, content || 'No document text available.', y, {
      font: isCode ? 'courier' : 'helvetica',
      fontSize: isCode ? 8.5 : 10,
      lineHeight: isCode ? 4.1 : 4.8,
    });
    addPageFooters(pdf);
    downloadBlobAsPdf(pdf.output('blob'), filename);
    onFeedback?.('success', `Downloaded ${filename}`);
  } catch (err) {
    onFeedback?.(
      'error',
      err instanceof Error ? `PDF export failed: ${err.message}` : 'Unable to generate PDF download.',
    );
  }
}
