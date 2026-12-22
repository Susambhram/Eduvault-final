import { CompilerLanguage } from '../types/eduvault';

export interface CompileRunResponse {
  ok: boolean;
  stage: 'compile' | 'runtime';
  language: CompilerLanguage;
  compileOutput: string;
  stdout: string;
  stderr: string;
  exitCode: number | null;
  timedOut: boolean;
  executionMs: number;
}

export async function runLabProgram(params: {
  language: CompilerLanguage;
  code: string;
  stdin?: string;
}): Promise<CompileRunResponse> {
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 16_000);

  let res: Response;
  try {
    res = await fetch('/api/compile', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        language: params.language,
        code: params.code,
        stdin: params.stdin ?? '',
      }),
      signal: controller.signal,
    });
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error('Compiler request timed out. Please retry with shorter code or input.');
    }
    throw new Error('Could not reach the compiler service. Check your connection and try again.');
  } finally {
    window.clearTimeout(timeoutId);
  }

  const contentType = res.headers.get('content-type') || '';
  const rawText = await res.text();
  let data: Partial<CompileRunResponse> & { error?: string } = {};

  if (rawText) {
    try {
      data = JSON.parse(rawText) as Partial<CompileRunResponse> & { error?: string };
    } catch {
      if (contentType.includes('text/html')) {
        throw new Error(
          'Compiler backend endpoint (/api/compile) is unavailable on this host. Ensure the full-stack server is running.',
        );
      }
      throw new Error(
        res.ok
          ? 'Compiler service returned an unexpected response format.'
          : `Compiler service returned HTTP ${res.status}. Please try again.`,
      );
    }
  }
  if (!res.ok) {
    throw new Error(data?.error || `Compiler service returned HTTP ${res.status}.`);
  }
  return data as CompileRunResponse;
}
