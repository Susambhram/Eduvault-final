import JSZip from 'jszip';
import mammoth from 'mammoth';
import * as XLSX from 'xlsx';
import { ResourceItem } from '../types/eduvault';

export function isSafeHttpUrl(raw?: string | null): boolean {
  if (!raw) return false;
  try {
    const parsed = new URL(raw, window.location.origin);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function isFirebaseStorageUrl(raw?: string | null): boolean {
  if (!raw) return false;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    return (
      host === 'firebasestorage.googleapis.com' ||
      host === 'storage.googleapis.com' ||
      host.endsWith('.firebasestorage.app')
    );
  } catch {
    return false;
  }
}

export function getProxyUrl(rawUrl: string): string {
  return `/api/file-proxy?url=${encodeURIComponent(rawUrl)}`;
}

export function inferFileExtension(res: ResourceItem): string {
  const fromOriginal = res.originalFilename?.match(/\.([a-z0-9]+)$/i)?.[1]?.toLowerCase();
  if (fromOriginal) return fromOriginal;

  const ft = (res.fileType || '').trim().toLowerCase();
  if (ft && /^[a-z0-9]+$/.test(ft)) return ft;
  if (ft.includes('pdf')) return 'pdf';
  if (ft.includes('c++') || ft.includes('cpp')) return 'cpp';
  if (ft.includes('python')) return 'py';
  if (ft.includes('c source')) return 'c';

  const mime = (res.mimeType || '').toLowerCase();
  if (mime === 'application/pdf') return 'pdf';
  if (mime.includes('wordprocessingml')) return 'docx';
  if (mime === 'application/msword') return 'doc';
  if (mime.includes('presentationml')) return 'pptx';
  if (mime === 'application/vnd.ms-powerpoint') return 'ppt';
  if (mime.includes('spreadsheetml')) return 'xlsx';
  if (mime === 'application/vnd.ms-excel') return 'xls';
  if (mime === 'text/csv') return 'csv';
  if (mime === 'image/png') return 'png';
  if (mime === 'image/jpeg') return 'jpg';
  if (mime === 'image/webp') return 'webp';
  if (mime === 'image/gif') return 'gif';
  if (mime === 'text/plain') return 'txt';
  if (mime === 'text/markdown') return 'md';

  if (res.downloadUrl && isSafeHttpUrl(res.downloadUrl)) {
    try {
      const pathMatch = new URL(res.downloadUrl).pathname.match(/\.([a-z0-9]+)$/i);
      if (pathMatch) return pathMatch[1].toLowerCase();
    } catch {
      // Ignore malformed URL
    }
  }
  return '';
}

export type PreviewCategory =
  | 'pdf'
  | 'image'
  | 'docx'
  | 'pptx'
  | 'spreadsheet'
  | 'odt'
  | 'rtf'
  | 'legacy-office'
  | 'code'
  | 'text';

export function classifyResourcePreview(res: ResourceItem): PreviewCategory {
  const ext = inferFileExtension(res);
  const mime = (res.mimeType || '').toLowerCase();

  if (isSafeHttpUrl(res.previewPdfUrl) || ext === 'pdf' || mime === 'application/pdf') {
    return 'pdf';
  }
  if (
    ['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp'].includes(ext) ||
    (mime.startsWith('image/') && !mime.includes('svg'))
  ) {
    return 'image';
  }
  if (ext === 'docx' || mime.includes('wordprocessingml')) return 'docx';
  if (ext === 'pptx' || mime.includes('presentationml')) return 'pptx';
  if (['xlsx', 'xls', 'csv'].includes(ext) || mime.includes('spreadsheetml') || mime === 'text/csv') {
    return 'spreadsheet';
  }
  if (ext === 'odt') return 'odt';
  if (ext === 'rtf' || mime === 'application/rtf' || mime === 'text/rtf') return 'rtf';
  if (['doc', 'ppt'].includes(ext) || mime === 'application/msword' || mime === 'application/vnd.ms-powerpoint') {
    return 'legacy-office';
  }
  if (
    res.codeSnippet ||
    ['c', 'cpp', 'h', 'hpp', 'py', 'js', 'jsx', 'ts', 'tsx', 'java', 'json', 'xml', 'sql', 'css', 'html', 'sh'].includes(ext)
  ) {
    return 'code';
  }
  return 'text';
}

export async function fetchResourceBytes(rawUrl: string): Promise<{ bytes: ArrayBuffer; contentType: string }> {
  if (!isSafeHttpUrl(rawUrl)) {
    throw new Error('Invalid resource URL.');
  }

  // Try direct fetch first for speed; automatically fall back to SSRF-safe same-origin proxy on CORS failure
  try {
    const direct = await fetch(rawUrl);
    if (direct.ok) {
      return {
        bytes: await direct.arrayBuffer(),
        contentType: direct.headers.get('content-type') || 'application/octet-stream',
      };
    }
  } catch {
    // Fall through to proxy when allowed
  }

  if (isFirebaseStorageUrl(rawUrl)) {
    const proxied = await fetch(getProxyUrl(rawUrl));
    if (!proxied.ok) {
      throw new Error(`Could not load uploaded file (HTTP ${proxied.status}).`);
    }
    return {
      bytes: await proxied.arrayBuffer(),
      contentType: proxied.headers.get('content-type') || 'application/octet-stream',
    };
  }

  throw new Error('Could not fetch the uploaded document.');
}

export interface SafeDocBlock {
  type: 'heading' | 'paragraph' | 'list' | 'table';
  level?: number;
  text?: string;
  ordered?: boolean;
  items?: string[];
  rows?: string[][];
}

export async function parseDocxContent(bytes: ArrayBuffer): Promise<{ blocks: SafeDocBlock[]; plainText: string }> {
  const [htmlRes, textRes] = await Promise.all([
    mammoth.convertToHtml({ arrayBuffer: bytes }),
    mammoth.extractRawText({ arrayBuffer: bytes }),
  ]);

  const parser = new DOMParser();
  const doc = parser.parseFromString(htmlRes.value || '', 'text/html');
  const blocks: SafeDocBlock[] = [];

  for (const el of Array.from(doc.body.children)) {
    const tag = el.tagName.toLowerCase();
    if (/^h[1-6]$/.test(tag)) {
      const text = (el.textContent || '').trim();
      if (text) blocks.push({ type: 'heading', level: Number(tag[1]), text });
    } else if (tag === 'p' || tag === 'blockquote') {
      const text = (el.textContent || '').trim();
      if (text) blocks.push({ type: 'paragraph', text });
    } else if (tag === 'ul' || tag === 'ol') {
      const items = Array.from(el.querySelectorAll(':scope > li'))
        .map((li) => (li.textContent || '').trim())
        .filter(Boolean);
      if (items.length > 0) blocks.push({ type: 'list', ordered: tag === 'ol', items });
    } else if (tag === 'table') {
      const rows = Array.from(el.querySelectorAll('tr')).map((tr) =>
        Array.from(tr.querySelectorAll('th, td')).map((cell) => (cell.textContent || '').trim()),
      );
      if (rows.length > 0) blocks.push({ type: 'table', rows });
    } else {
      const text = (el.textContent || '').trim();
      if (text) blocks.push({ type: 'paragraph', text });
    }
  }

  return {
    blocks,
    plainText: (textRes.value || '').trim(),
  };
}

export interface PptxSlide {
  index: number;
  title: string;
  paragraphs: string[];
}

export async function parsePptxSlides(bytes: ArrayBuffer): Promise<PptxSlide[]> {
  const zip = await JSZip.loadAsync(bytes);
  const slideEntries = Object.keys(zip.files)
    .filter((name) => /^ppt\/slides\/slide\d+\.xml$/i.test(name))
    .sort((a, b) => {
      const numA = Number(a.match(/slide(\d+)\.xml/i)?.[1] || 0);
      const numB = Number(b.match(/slide(\d+)\.xml/i)?.[1] || 0);
      return numA - numB;
    });

  const parser = new DOMParser();
  const slides: PptxSlide[] = [];

  for (let i = 0; i < slideEntries.length; i++) {
    const xml = await zip.files[slideEntries[i]].async('string');
    const doc = parser.parseFromString(xml, 'application/xml');
    const pNodes = Array.from(doc.getElementsByTagName('a:p'));
    const lines = pNodes
      .map((p) => {
        const texts = Array.from(p.getElementsByTagName('a:t')).map((t) => t.textContent || '');
        return texts.join('').trim();
      })
      .filter(Boolean);

    slides.push({
      index: i + 1,
      title: lines[0] || `Slide ${i + 1}`,
      paragraphs: lines.slice(1),
    });
  }

  return slides;
}

export interface ParsedSheet {
  name: string;
  rows: string[][];
  truncated: boolean;
}

export function parseSpreadsheet(bytes: ArrayBuffer, maxRows = 200, maxCols = 24): ParsedSheet[] {
  const workbook = XLSX.read(bytes, { type: 'array' });
  return workbook.SheetNames.map((name) => {
    const sheet = workbook.Sheets[name];
    const rawRows = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: '' });
    const truncated = rawRows.length > maxRows;
    const rows = rawRows.slice(0, maxRows).map((row) =>
      (Array.isArray(row) ? row : []).slice(0, maxCols).map((cell) => String(cell ?? '')),
    );
    return { name, rows, truncated };
  });
}

export async function parseOdtParagraphs(bytes: ArrayBuffer): Promise<string[]> {
  const zip = await JSZip.loadAsync(bytes);
  const contentFile = zip.files['content.xml'];
  if (!contentFile) return [];
  const xml = await contentFile.async('string');
  const parser = new DOMParser();
  const doc = parser.parseFromString(xml, 'application/xml');
  const nodes = Array.from(doc.querySelectorAll('h, p'));
  const lines = nodes
    .filter((n) => n.localName === 'h' || n.localName === 'p')
    .map((n) => (n.textContent || '').trim())
    .filter(Boolean);
  return lines;
}

export function parseRtfToText(rawRtf: string): string {
  // Basic safe RTF-to-plain-text extractor
  return rawRtf
    .replace(/\{\\(?:fonttbl|colortbl|stylesheet|info|pict|header|footer|object)[^{}]*(?:\{[^{}]*\}[^{}]*)*\}/gi, '')
    .replace(/\\par[d]?/g, '\n')
    .replace(/\\line/g, '\n')
    .replace(/\\tab/g, '    ')
    .replace(/\\'([0-9a-f]{2})/gi, (_m, hex: string) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/\\[a-z]+-?\d* ?/gi, '')
    .replace(/[{}]/g, '')
    .replace(/\r\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}
