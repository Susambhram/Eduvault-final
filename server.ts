import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import os from 'os';
import path from 'path';
import multer from 'multer';
import { execFile, spawn } from 'child_process';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import {
  PROJECT_CONTEXT,
  SEED_RESOURCES,
  SUBJECTS,
} from './src/data/seedData';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || '0.0.0.0';
const MAX_UPLOAD_BYTES = 25 * 1024 * 1024; // 25 MB
const MAX_PDF_BYTES = 40 * 1024 * 1024; // 40 MB
const CONVERSION_TIMEOUT_MS = 60_000;

type GeminiChatModel =
  | 'gemini-4-hydrogen'
  | 'gemini-3.5-flash-lite'
  | 'gemini-helium'
  | 'gemini-4-neon'
  | 'gemini-4-carbon';
type AssistantPersona = 'student-tutor' | 'student-lab' | 'student-viva' | 'faculty-copilot';

const ALLOWED_MODELS: GeminiChatModel[] = [
  'gemini-4-hydrogen',
  'gemini-3.5-flash-lite',
  'gemini-helium',
  'gemini-4-neon',
  'gemini-4-carbon',
];
const LEGACY_MODEL_ALIASES: Record<string, GeminiChatModel> = {
  'gemini-3.1-flash-lite': 'gemini-3.5-flash-lite',
};

const PERSONA_SYSTEM_INSTRUCTIONS: Record<AssistantPersona, string> = {
  'student-tutor':
    'You are an academic study tutor. Explain concepts clearly with step-by-step intuition and accurate formulas. Use the supplied institution, curriculum, and resource context when relevant; do not claim that material is syllabus-verified unless the supplied data says so. Keep responses clear and concise unless detailed derivations are requested.',
  'student-lab':
    'You are an engineering lab assistant. Help students debug programs, explain code behavior, write clear code in the language requested, and verify edge cases and time/space complexity.',
  'student-viva':
    'You are a viva and exam coach. Give concise, examiner-ready answers and conclude with two short follow-up practice questions.',
  'faculty-copilot':
    'You are a faculty curriculum copilot. Help draft structured assignment deliverables, grading rubrics, model exam questions, and formal academic announcements using the supplied institution and curriculum context.',
};

function createGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function safeResolve(baseDir: string, filename: string): string | null {
  const cleanName = path.basename(filename);
  const resolved = path.resolve(baseDir, cleanName);
  if (!resolved.startsWith(baseDir + path.sep)) {
    return null;
  }
  return resolved;
}

function sanitizeFilename(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 140) || 'document';
}

function tryConvertWithLibreOffice(
  inputPath: string,
  outputDir: string,
): Promise<{ ok: boolean; pdfPath?: string; message?: string }> {
  return new Promise((resolve) => {
    execFile(
      'soffice',
      ['--headless', '--convert-to', 'pdf', '--outdir', outputDir, inputPath],
      { timeout: CONVERSION_TIMEOUT_MS },
      (error) => {
        if (error) {
          resolve({
            ok: false,
            message: 'LibreOffice conversion unavailable in this environment; original file preserved in Firebase Storage.',
          });
          return;
        }
        const base = path.basename(inputPath, path.extname(inputPath));
        const expectedPdf = path.join(outputDir, `${base}.pdf`);
        if (!fs.existsSync(expectedPdf)) {
          resolve({ ok: false, message: 'PDF conversion output was not produced.' });
          return;
        }
        const stat = fs.statSync(expectedPdf);
        if (stat.size > MAX_PDF_BYTES) {
          fs.unlinkSync(expectedPdf);
          resolve({ ok: false, message: 'Converted PDF exceeds 40 MB limit.' });
          return;
        }
        resolve({ ok: true, pdfPath: expectedPdf });
      },
    );
  });
}

const memoryUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_UPLOAD_BYTES },
});

function resolveExecutable(candidates: string[]): string | null {
  const pathDirs = (process.env.PATH || '/usr/local/bin:/usr/bin:/bin').split(path.delimiter);
  for (const candidate of candidates) {
    for (const dir of pathDirs) {
      if (!dir) continue;
      const fullPath = path.join(dir, candidate);
      try {
        fs.accessSync(fullPath, fs.constants.X_OK);
        return candidate;
      } catch {
        // Keep checking
      }
    }
  }
  return null;
}

const DETECTED_COMPILERS = {
  c: resolveExecutable(['gcc', 'cc', 'clang']),
  cpp: resolveExecutable(['g++', 'c++', 'clang++']),
  python: resolveExecutable(process.platform === 'win32' ? ['python', 'python3'] : ['python3', 'python']),
};

function isAllowedFirebaseProxyUrl(raw: string): URL | null {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'https:') return null;
    const host = parsed.hostname.toLowerCase();
    const allowed =
      host === 'firebasestorage.googleapis.com' ||
      host === 'storage.googleapis.com' ||
      host.endsWith('.firebasestorage.app');
    if (!allowed) return null;
    return parsed;
  } catch {
    return null;
  }
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'eduvault-gateway',
      backend: 'firebase',
      aiConfigured: Boolean(createGeminiClient()),
      compilers: {
        c: Boolean(DETECTED_COMPILERS.c),
        cpp: Boolean(DETECTED_COMPILERS.cpp),
        python: Boolean(DETECTED_COMPILERS.python),
      },
    });
  });

  // SSRF-safe same-origin proxy strictly for allowlisted Firebase Storage URLs
  // (enables CORS-safe PDF canvas previews, Office parsing, and PDF export downloads)
  app.get('/api/file-proxy', async (req, res) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
    const initialTarget = isAllowedFirebaseProxyUrl(rawUrl);
    if (!initialTarget) {
      return res.status(400).json({ error: 'Invalid or disallowed file URL.' });
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 30_000);
    try {
      let currentUrl = initialTarget;
      let upstream: Response | null = null;
      for (let hops = 0; hops < 3; hops++) {
        upstream = await fetch(currentUrl.toString(), {
          method: 'GET',
          redirect: 'manual',
          signal: controller.signal,
        });
        if (upstream.status >= 300 && upstream.status < 400) {
          const location = upstream.headers.get('location');
          if (!location) break;
          const next = isAllowedFirebaseProxyUrl(new URL(location, currentUrl).toString());
          if (!next) {
            return res.status(403).json({ error: 'Redirect to non-allowlisted host blocked.' });
          }
          currentUrl = next;
          continue;
        }
        break;
      }

      if (!upstream || !upstream.ok) {
        return res.status(upstream?.status || 502).json({
          error: `Unable to fetch file from storage (HTTP ${upstream?.status || 502}).`,
        });
      }

      const contentLength = Number(upstream.headers.get('content-length') || 0);
      if (contentLength > MAX_PDF_BYTES) {
        return res.status(413).json({ error: 'File exceeds the 40 MB proxy limit.' });
      }

      const arrayBuf = await upstream.arrayBuffer();
      if (arrayBuf.byteLength > MAX_PDF_BYTES) {
        return res.status(413).json({ error: 'File exceeds the 40 MB proxy limit.' });
      }

      const contentType = upstream.headers.get('content-type') || 'application/octet-stream';
      res.setHeader('Content-Type', contentType);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'private, max-age=300');
      return res.send(Buffer.from(arrayBuf));
    } catch (err) {
      const msg = err instanceof Error && err.name === 'AbortError'
        ? 'Timed out while retrieving file from storage.'
        : 'Failed to retrieve file from storage.';
      return res.status(502).json({ error: msg });
    } finally {
      clearTimeout(timeout);
    }
  });

  // Stateless server-side Office -> PDF preview conversion (original stays untouched in Firebase Storage)
  app.post('/api/convert-pdf', (req, res) => {
    memoryUpload.single('file')(req, res, async (err) => {
      if (err) {
        if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
          return res.status(413).json({ error: 'File exceeds maximum 25 MB limit.' });
        }
        return res.status(400).json({ error: err.message || 'Upload error.' });
      }
      if (!req.file) {
        return res.status(400).json({ error: 'No file provided.' });
      }

      const ext = path.extname(req.file.originalname || '').toLowerCase();
      if (!['.doc', '.docx', '.ppt', '.pptx', '.xls', '.xlsx', '.odt', '.rtf'].includes(ext)) {
        return res.status(400).json({ error: 'Format does not require Office-to-PDF conversion.' });
      }

      const workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'eduvault-conv-'));
      try {
        const inputName = sanitizeFilename(req.file.originalname || `input${ext}`);
        const inputPath = safeResolve(workDir, inputName);
        if (!inputPath) {
          return res.status(400).json({ error: 'Invalid filename.' });
        }
        fs.writeFileSync(inputPath, req.file.buffer);
        const result = await tryConvertWithLibreOffice(inputPath, workDir);
        if (!result.ok || !result.pdfPath) {
          return res.status(501).json({
            converted: false,
            message: result.message || 'Conversion unavailable.',
          });
        }
        const pdfBytes = fs.readFileSync(result.pdfPath);
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `inline; filename="${path.basename(result.pdfPath)}"`);
        return res.send(pdfBytes);
      } finally {
        try {
          fs.rmSync(workDir, { recursive: true, force: true });
        } catch {
          // Ignore temp cleanup failure
        }
      }
    });
  });

  // Multi-turn Gemini academic chat (SSE streaming, server-side key only)
  app.post('/api/chat', async (req, res) => {
    const ai = createGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error:
          'GEMINI_API_KEY is not configured on the server. Add your Gemini API key in Settings > Secrets to enable live AI responses.',
      });
    }

    const body = req.body as {
      messages?: Array<{ role?: string; content?: string }>;
      persona?: string;
      model?: string;
      subjectContext?: string;
      catalogSummary?: string;
    };

    const rawMessages = Array.isArray(body?.messages) ? body.messages : [];
    const cleaned = rawMessages
      .filter(
        (m): m is { role: 'user' | 'assistant'; content: string } =>
          (m?.role === 'user' || m?.role === 'assistant') &&
          typeof m?.content === 'string' &&
          m.content.trim().length > 0,
      )
      .slice(-24);

    if (cleaned.length === 0 || cleaned[cleaned.length - 1].role !== 'user') {
      return res.status(400).json({ error: 'A non-empty user message is required.' });
    }

    const personaKey: AssistantPersona =
      body?.persona && body.persona in PERSONA_SYSTEM_INSTRUCTIONS
        ? (body.persona as AssistantPersona)
        : 'student-tutor';

    const rawModel = typeof body?.model === 'string' ? body.model : '';
    const mappedModel = LEGACY_MODEL_ALIASES[rawModel] || rawModel;
    const selectedModel: GeminiChatModel = ALLOWED_MODELS.includes(mappedModel as GeminiChatModel)
      ? (mappedModel as GeminiChatModel)
      : 'gemini-4-hydrogen';

    const subjectContext =
      typeof body?.subjectContext === 'string' ? body.subjectContext.trim().slice(0, 300) : '';
    const customSummary =
      typeof body?.catalogSummary === 'string' ? body.catalogSummary.trim().slice(0, 2000) : '';

    const defaultCatalogContext = [
      `Institution: ${PROJECT_CONTEXT.institution}`,
      `Department: ${PROJECT_CONTEXT.department}`,
      `Academic year: ${PROJECT_CONTEXT.academicYear}`,
      `Cohort: ${PROJECT_CONTEXT.cohort}`,
      `Subjects: ${SUBJECTS.map((s) => `${s.code} (${s.name})`).join(', ')}`,
      `Core sample references:\n${SEED_RESOURCES.slice(0, 5)
        .map((r) => `${r.subjectCode}: ${r.title} — ${r.description}`)
        .join('\n')}`,
    ].join('\n');

    const catalogContext = customSummary || defaultCatalogContext;
    const subjectHint = `${subjectContext ? `\n\nActive Subject / Resource Context: ${subjectContext}` : ''}\n\nCurrent Academic Catalog:\n${catalogContext}`;
    const systemInstruction = `${PERSONA_SYSTEM_INSTRUCTIONS[personaKey]}${subjectHint}`;

    const interactionInput: Array<
      | { type: 'user_input'; content: Array<{ type: 'text'; text: string }> }
      | { type: 'model_output'; content: Array<{ type: 'text'; text: string }> }
    > = [];
    for (const msg of cleaned) {
      const text = msg.content.slice(0, 4000);
      const targetType = msg.role === 'assistant' ? 'model_output' : 'user_input';
      if (targetType === 'model_output' && interactionInput.length === 0) continue;
      const prev = interactionInput[interactionInput.length - 1];
      if (prev && prev.type === targetType) {
        prev.content.push({ type: 'text', text });
      } else {
        interactionInput.push({ type: targetType, content: [{ type: 'text', text }] });
      }
    }

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    let clientClosed = false;
    res.on('close', () => {
      if (!res.writableEnded) {
        clientClosed = true;
      }
    });

    const writeEvent = (payload: Record<string, unknown>) => {
      if (clientClosed || res.writableEnded || res.destroyed) return;
      res.write(`data: ${JSON.stringify(payload)}\n\n`);
    };

    const requestPayload = {
      model: selectedModel,
      input: interactionInput,
      system_instruction: systemInstruction,
      stream: true as const,
      store: false,
      ...(selectedModel === 'gemini-3.5-flash-lite'
        ? { generation_config: { thinking_level: 'minimal' as const } }
        : {}),
    };

    try {
      let stream: Awaited<ReturnType<typeof ai.interactions.create>>;
      try {
        stream = await ai.interactions.create(requestPayload);
      } catch (firstErr: unknown) {
        const firstStatus =
          typeof (firstErr as { status?: number })?.status === 'number'
            ? (firstErr as { status: number }).status
            : 0;
        const firstMsg = firstErr instanceof Error ? firstErr.message : '';
        const isTransient = firstStatus === 503 || /UNAVAILABLE|high demand|fetch failed|ECONNRESET/i.test(firstMsg);
        if (!isTransient || clientClosed) {
          throw firstErr;
        }
        await new Promise((r) => setTimeout(r, 800));
        stream = await ai.interactions.create(requestPayload);
      }

      for await (const event of stream) {
        if (clientClosed) break;
        if (event.event_type === 'step.delta' && event.delta?.type === 'text' && event.delta.text) {
          writeEvent({ type: 'chunk', text: event.delta.text });
        }
      }

      if (!clientClosed && !res.writableEnded) {
        writeEvent({ type: 'done', model: selectedModel });
        res.end();
      }
    } catch (err: unknown) {
      const status =
        typeof (err as { status?: number })?.status === 'number'
          ? (err as { status: number }).status
          : 500;
      let rawMsg = err instanceof Error ? err.message : 'Gemini chat request failed.';
      for (let i = 0; i < 2; i++) {
        try {
          const parsed = JSON.parse(rawMsg) as { error?: { message?: string }; message?: string };
          const nested = parsed?.error?.message ?? parsed?.message;
          if (typeof nested === 'string' && nested.trim()) {
            rawMsg = nested.trim();
          } else {
            break;
          }
        } catch {
          break;
        }
      }

      let friendlyMsg = rawMsg;
      if (status === 400 || status === 403 || /API_KEY_INVALID|PERMISSION_DENIED/i.test(rawMsg)) {
        friendlyMsg =
          'Gemini API key permission or validation failed. Please verify GEMINI_API_KEY in Settings > Secrets.';
      } else if (status === 404 || /NOT_FOUND|not found/i.test(rawMsg)) {
        friendlyMsg =
          'The requested Gemini model is currently unavailable. Please switch modes or try again shortly.';
      } else if (status === 429 || /RESOURCE_EXHAUSTED/i.test(rawMsg)) {
        friendlyMsg =
          'Gemini API rate limit or quota reached. Please wait a moment or switch to Fast mode.';
      } else if (status === 503 || /UNAVAILABLE|high demand/i.test(rawMsg)) {
        friendlyMsg =
          'Gemini model is temporarily experiencing high demand (503). Please try again in a few moments.';
      }
      if (!clientClosed && !res.writableEnded) {
        writeEvent({ type: 'error', error: friendlyMsg, status });
        res.end();
      }
    }
  });

  // Compile & execute lab programs (C, C++, Python) inside an isolated temporary sandbox
  const MAX_CODE_CHARS = 65_536;
  const MAX_STDIN_CHARS = 16_384;
  const MAX_PROC_OUTPUT_BYTES = 65_536;

  function runSandboxedProcess(
    command: string,
    args: string[],
    cwd: string,
    stdinInput: string,
    timeoutMs: number,
  ): Promise<{ stdout: string; stderr: string; exitCode: number | null; timedOut: boolean; durationMs: number }> {
    return new Promise((resolve) => {
      const start = performance.now();
      const child = spawn(command, args, {
        cwd,
        shell: false,
        env: {
          PATH: process.env.PATH || '/usr/local/bin:/usr/bin:/bin',
          LANG: 'C.UTF-8',
          HOME: cwd,
          PYTHONUNBUFFERED: '1',
        },
      });

      // Ignore EPIPE when a compiled program exits before reading stdin
      child.stdin.on('error', () => {});

      let stdout = '';
      let stderr = '';
      let totalBytes = 0;
      let timedOut = false;
      let settled = false;

      const finish = (exitCode: number | null) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve({
          stdout,
          stderr,
          exitCode,
          timedOut,
          durationMs: Math.round(performance.now() - start),
        });
      };

      const timer = setTimeout(() => {
        timedOut = true;
        child.kill('SIGKILL');
      }, timeoutMs);

      const appendChunk = (target: 'stdout' | 'stderr', chunk: Buffer) => {
        if (totalBytes >= MAX_PROC_OUTPUT_BYTES) return;
        const remaining = MAX_PROC_OUTPUT_BYTES - totalBytes;
        const slice = chunk.length > remaining ? chunk.subarray(0, remaining) : chunk;
        const text = slice.toString('utf-8');
        if (target === 'stdout') {
          stdout += text;
        } else {
          stderr += text;
        }
        totalBytes += slice.length;
        if (totalBytes >= MAX_PROC_OUTPUT_BYTES) {
          stderr += '\n[Output truncated at 64 KB limit]';
          child.kill('SIGKILL');
        }
      };

      child.stdout.on('data', (chunk: Buffer) => appendChunk('stdout', chunk));
      child.stderr.on('data', (chunk: Buffer) => appendChunk('stderr', chunk));

      child.on('error', (err) => {
        stderr += err.message || 'Process failed to start.';
        finish(1);
      });

      child.on('close', (code) => {
        finish(code);
      });

      if (stdinInput && !child.stdin.destroyed) {
        child.stdin.write(stdinInput);
      }
      if (!child.stdin.destroyed) {
        child.stdin.end();
      }
    });
  }

  app.post('/api/compile', async (req, res) => {
    const body = req.body as {
      language?: string;
      code?: string;
      stdin?: string;
    };

    const lang = body?.language === 'cpp' || body?.language === 'python' ? body.language : 'c';
    const code = typeof body?.code === 'string' ? body.code : '';
    const stdinText = typeof body?.stdin === 'string' ? body.stdin : '';

    if (!code.trim()) {
      return res.status(400).json({ error: 'Source code cannot be empty.' });
    }
    if (code.length > MAX_CODE_CHARS) {
      return res.status(400).json({ error: 'Source code exceeds the 64 KB maximum.' });
    }
    if (stdinText.length > MAX_STDIN_CHARS) {
      return res.status(400).json({ error: 'Standard input exceeds the 16 KB maximum.' });
    }

    const workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'eduvault-compile-'));
    try {
      if (lang === 'python') {
        const pythonCommand = DETECTED_COMPILERS.python || (process.platform === 'win32' ? 'python' : 'python3');
        if (!DETECTED_COMPILERS.python) {
          return res.status(503).json({
            error: 'Python 3 interpreter is not available on this server runtime.',
          });
        }
        const srcPath = safeResolve(workDir, 'main.py');
        if (!srcPath) {
          return res.status(400).json({ error: 'Invalid workspace path.' });
        }
        fs.writeFileSync(srcPath, code, 'utf-8');
        const runRes = await runSandboxedProcess(pythonCommand, ['-I', '-u', srcPath], workDir, stdinText, 4000);
        return res.json({
          ok: !runRes.timedOut && runRes.exitCode === 0,
          stage: 'runtime',
          language: lang,
          compileOutput: '',
          stdout: runRes.stdout,
          stderr: runRes.timedOut
            ? `${runRes.stderr}\n[Execution terminated after 4.0s timeout]`.trim()
            : runRes.stderr,
          exitCode: runRes.exitCode,
          timedOut: runRes.timedOut,
          executionMs: runRes.durationMs,
        });
      }

      const isCpp = lang === 'cpp';
      const compiler = isCpp ? DETECTED_COMPILERS.cpp : DETECTED_COMPILERS.c;
      if (!compiler) {
        return res.status(503).json({
          error: `${isCpp ? 'C++ (g++)' : 'C (gcc)'} compiler is not available on this server runtime.`,
        });
      }
      const srcName = isCpp ? 'main.cpp' : 'main.c';
      const srcPath = safeResolve(workDir, srcName);
      const binPath = safeResolve(workDir, 'program');
      if (!srcPath || !binPath) {
        return res.status(400).json({ error: 'Invalid workspace path.' });
      }

      fs.writeFileSync(srcPath, code, 'utf-8');

      const compileArgs = isCpp
        ? ['-std=c++17', '-O2', '-Wall', '-Wextra', srcPath, '-o', binPath]
        : ['-std=c11', '-O2', '-Wall', '-Wextra', srcPath, '-o', binPath, '-lm'];

      const compileRes = await runSandboxedProcess(compiler, compileArgs, workDir, '', 8000);
      const compileOutput = [compileRes.stdout, compileRes.stderr].filter(Boolean).join('\n').trim();

      if (compileRes.timedOut || compileRes.exitCode !== 0 || !fs.existsSync(binPath)) {
        return res.json({
          ok: false,
          stage: 'compile',
          language: lang,
          compileOutput: compileRes.timedOut
            ? `${compileOutput}\n[Compilation timed out after 8.0s]`.trim()
            : compileOutput || 'Compilation failed.',
          stdout: '',
          stderr: '',
          exitCode: compileRes.exitCode,
          timedOut: compileRes.timedOut,
          executionMs: compileRes.durationMs,
        });
      }

      const runRes = await runSandboxedProcess(binPath, [], workDir, stdinText, 4000);
      return res.json({
        ok: !runRes.timedOut && runRes.exitCode === 0,
        stage: 'runtime',
        language: lang,
        compileOutput,
        stdout: runRes.stdout,
        stderr: runRes.timedOut
          ? `${runRes.stderr}\n[Execution terminated after 4.0s timeout]`.trim()
          : runRes.stderr,
        exitCode: runRes.exitCode,
        timedOut: runRes.timedOut,
        executionMs: runRes.durationMs,
      });
    } catch (err) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'Compiler execution error.',
      });
    } finally {
      try {
        fs.rmSync(workDir, { recursive: true, force: true });
      } catch {
        // Ignore cleanup failure
      }
    }
  });

  app.use('/api', (req, res) => {
    res.status(404).json({ error: `Unknown API route: ${req.originalUrl}` });
  });

  const isProd = process.env.NODE_ENV === 'production';
  const distDir = path.resolve(__dirname, 'dist');

  if (isProd && fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
        watch: null,
      },
      appType: 'spa',
    });
    // In Vite 8 middlewareMode with HMR/WS disabled, /@vite/client still opens a
    // WebSocket to port 24678 and logs "WebSocket closed without opened." behind
    // reverse proxies. Serve a minimal WebSocket-free shim that preserves CSS
    // style injection and import.meta.hot calls.
    app.get('/@vite/client', (_req, res) => {
      res.type('application/javascript').send(`
const sheetsMap = new Map();
export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    document.head.appendChild(style);
    sheetsMap.set(id, style);
  }
  style.textContent = content;
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    style.remove();
    sheetsMap.delete(id);
  }
}
export function injectQuery(url, queryToInject) {
  if (url[0] !== '.' && url[0] !== '/') return url;
  const pathname = url.replace(/[?#].*$/, '');
  const { search, hash } = new URL(url, 'http://vite.dev');
  return \`\${pathname}?\${queryToInject}\${search ? '&' + search.slice(1) : ''}\${hash || ''}\`;
}
export function createHotContext() {
  const data = {};
  return {
    data,
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    decline() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export class ErrorOverlay extends HTMLElement {}
if (!customElements.get('vite-error-overlay')) {
  customElements.define('vite-error-overlay', ErrorOverlay);
}
`);
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, HOST, () => {
    console.log(`EduVault server listening on http://${HOST}:${PORT}`);
  });
}

startServer();
