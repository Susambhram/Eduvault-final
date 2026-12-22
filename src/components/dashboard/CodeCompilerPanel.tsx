import React, { useId, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Play,
  RotateCcw,
  Terminal,
} from 'lucide-react';
import { CompileRunResponse, runLabProgram } from '../../services/codeCompiler';
import { CompilerLanguage } from '../../types/eduvault';

interface CodeCompilerPanelProps {
  code: string;
  onChangeCode: (next: string) => void;
  language: CompilerLanguage;
  onChangeLanguage: (next: CompilerLanguage) => void;
  originalCode?: string;
  rows?: number;
}

const STARTER_TEMPLATES: Record<CompilerLanguage, string> = {
  c: `#include <stdio.h>

int main(void) {
    printf("Hello from EduVault C Compiler!\\n");
    return 0;
}
`,
  cpp: `#include <iostream>

int main() {
    std::cout << "Hello from EduVault C++ Compiler!" << std::endl;
    return 0;
}
`,
  python: `print("Hello from EduVault Python 3 Compiler!")
`,
};

export const CodeCompilerPanel: React.FC<CodeCompilerPanelProps> = ({
  code,
  onChangeCode,
  language,
  onChangeLanguage,
  originalCode,
  rows = 16,
}) => {
  const langSelectId = useId();
  const stdinId = useId();
  const [stdinText, setStdinText] = useState('');
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<CompileRunResponse | null>(null);
  const [runError, setRunError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const isModified = typeof originalCode === 'string' && code !== originalCode;

  const loadTemplate = (lang: CompilerLanguage) => {
    onChangeLanguage(lang);
    onChangeCode(STARTER_TEMPLATES[lang]);
    setRunError(null);
  };

  const handleRun = async () => {
    if (!code.trim() || running) return;
    setRunning(true);
    setRunError(null);
    try {
      const res = await runLabProgram({ language, code, stdin: stdinText });
      setResult(res);
    } catch (err) {
      setRunError(err instanceof Error ? err.message : 'Unable to execute program.');
      setResult(null);
    } finally {
      setRunning(false);
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard blocked
    }
  };

  const handleEditorKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      handleRun();
      return;
    }
    if (e.key === 'Tab') {
      e.preventDefault();
      const target = e.currentTarget;
      const start = target.selectionStart;
      const end = target.selectionEnd;
      const next = code.slice(0, start) + '    ' + code.slice(end);
      onChangeCode(next);
      requestAnimationFrame(() => {
        target.selectionStart = target.selectionEnd = start + 4;
      });
    }
  };

  return (
    <div className="space-y-3">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-[#101412] border border-[#F3F0E6]/12 px-3.5 py-2.5">
        <div className="flex items-center gap-2">
          <label htmlFor={langSelectId} className="sr-only">
            Compiler Language
          </label>
          <select
            id={langSelectId}
            value={language}
            onChange={(e) => onChangeLanguage(e.target.value as CompilerLanguage)}
            className="px-2.5 py-1.5 bg-[#171C19] border border-[#F3F0E6]/18 text-xs font-mono text-[#D7F36B]"
          >
            <option value="c">C (GCC -std=c11)</option>
            <option value="cpp">C++ (G++ -std=c++17)</option>
            <option value="python">Python 3</option>
          </select>

          {isModified && originalCode !== undefined && (
            <button
              type="button"
              onClick={() => onChangeCode(originalCode)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs border border-[#F3F0E6]/20 text-[#F3F0E6]/80 hover:border-[#D7F36B] hover:text-[#D7F36B] cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" aria-hidden="true" />
              <span>Reset</span>
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[#F3F0E6]/20 text-[#F3F0E6] hover:border-[#D7F36B] cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-[#D7F36B]" aria-hidden="true" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Copy</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleRun}
            disabled={running || !code.trim()}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold bg-[#D7F36B] text-[#171C19] hover:bg-[#e5fb91] disabled:opacity-50 cursor-pointer"
          >
            <Play className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{running ? 'Compiling...' : 'Compile & Run'}</span>
          </button>
        </div>
      </div>

      {/* Quick Starter Templates when editor is empty */}
      {!code.trim() && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 bg-[#101412] border border-[#D7F36B]/30 text-xs">
          <span className="text-[#F3F0E6]/75">
            Editor is empty. Load a starter template to compile and test:
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => loadTemplate('c')}
              className="px-2.5 py-1 border border-[#D7F36B]/50 text-[#D7F36B] hover:bg-[#D7F36B] hover:text-[#171C19] font-mono cursor-pointer"
            >
              Load C
            </button>
            <button
              type="button"
              onClick={() => loadTemplate('cpp')}
              className="px-2.5 py-1 border border-[#D7F36B]/50 text-[#D7F36B] hover:bg-[#D7F36B] hover:text-[#171C19] font-mono cursor-pointer"
            >
              Load C++
            </button>
            <button
              type="button"
              onClick={() => loadTemplate('python')}
              className="px-2.5 py-1 border border-[#D7F36B]/50 text-[#D7F36B] hover:bg-[#D7F36B] hover:text-[#171C19] font-mono cursor-pointer"
            >
              Load Python
            </button>
          </div>
        </div>
      )}

      {/* Editable Source Code Area */}
      <textarea
        value={code}
        onChange={(e) => onChangeCode(e.target.value)}
        onKeyDown={handleEditorKeyDown}
        rows={rows}
        spellCheck={false}
        placeholder="Write your C, C++, or Python program here..."
        aria-label="Laboratory source code editor"
        className="w-full bg-[#101412] border border-[#F3F0E6]/12 p-4 text-xs sm:text-[13px] font-mono text-[#F3F0E6] leading-relaxed placeholder:text-[#F3F0E6]/35 focus:border-[#D7F36B] focus:outline-none resize-y"
      />

      {/* Standard Input */}
      <div className="space-y-1">
        <label
          htmlFor={stdinId}
          className="block text-[11px] font-mono uppercase tracking-wider text-[#F3F0E6]/65"
        >
          Standard Input (stdin — optional)
        </label>
        <textarea
          id={stdinId}
          rows={2}
          value={stdinText}
          onChange={(e) => setStdinText(e.target.value)}
          placeholder="Enter test input lines for scanf / cin / input()..."
          className="w-full bg-[#101412] border border-[#F3F0E6]/12 px-3 py-2 text-xs font-mono text-[#F3F0E6] placeholder:text-[#F3F0E6]/35 focus:border-[#D7F36B] focus:outline-none"
        />
      </div>

      {/* Output Console */}
      <div className="bg-[#101412] border border-[#F3F0E6]/14">
        <div className="px-3.5 py-2 border-b border-[#F3F0E6]/10 flex items-center justify-between text-[11px]">
          <span className="inline-flex items-center gap-1.5 font-mono text-[#F3F0E6]/75">
            <Terminal className="w-3.5 h-3.5 text-[#D7F36B]" aria-hidden="true" />
            <span>Execution Output</span>
          </span>

          {result && (
            <div className="flex items-center gap-3 font-mono tabular-nums">
              {result.ok ? (
                <span className="inline-flex items-center gap-1 text-[#D7F36B]">
                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Exited 0 · {result.executionMs} ms</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-[#C47C51]">
                  <AlertCircle className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>
                    {result.stage === 'compile'
                      ? 'Compile Error'
                      : result.timedOut
                        ? 'Timed Out (4s limit)'
                        : `Exited ${result.exitCode ?? 1}`}
                    {' · '}
                    {result.executionMs} ms
                  </span>
                </span>
              )}
              <button
                type="button"
                onClick={() => {
                  setResult(null);
                  setRunError(null);
                }}
                className="text-[#F3F0E6]/55 hover:text-[#F3F0E6] cursor-pointer"
              >
                Clear
              </button>
            </div>
          )}
        </div>

        <div className="p-3.5 text-xs font-mono space-y-2 max-h-60 overflow-y-auto">
          {runError ? (
            <div className="text-[#C47C51] whitespace-pre-wrap">{runError}</div>
          ) : !result ? (
            <div className="text-[#F3F0E6]/45">
              Press Compile & Run (or Ctrl+Enter) to execute with live GCC / G++ / Python.
            </div>
          ) : (
            <>
              {result.compileOutput && (
                <div className="space-y-1">
                  <div className="text-[10px] uppercase tracking-wider text-[#C47C51]">
                    Compiler Diagnostics
                  </div>
                  <pre className="whitespace-pre-wrap text-[#F3F0E6]/85 bg-[#171C19] p-2.5 border border-[#C47C51]/35">
                    {result.compileOutput}
                  </pre>
                </div>
              )}
              {result.stdout && (
                <pre className="whitespace-pre-wrap text-[#D7F36B] leading-relaxed">
                  {result.stdout}
                </pre>
              )}
              {result.stderr && (
                <pre className="whitespace-pre-wrap text-[#C47C51] leading-relaxed">
                  {result.stderr}
                </pre>
              )}
              {!result.compileOutput && !result.stdout && !result.stderr && (
                <div className="text-[#F3F0E6]/50">(Program exited with no output)</div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
