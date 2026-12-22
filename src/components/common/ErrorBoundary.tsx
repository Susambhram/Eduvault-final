import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let message = error.message || 'An unexpected application error occurred.';
    try {
      const parsed = JSON.parse(message) as { error?: string; operationType?: string; path?: string };
      if (parsed?.error) {
        message = `${parsed.error}${parsed.path ? ` (${parsed.operationType ?? 'op'} on ${parsed.path})` : ''}`;
      }
    } catch {
      // Plain error message
    }
    return { hasError: true, message };
  }

  override render() {
    if (this.state.hasError) {
      return (
        <main className="min-h-screen flex items-center justify-center bg-[var(--ev-ivory)] text-[var(--ev-charcoal)] px-6">
          <div className="max-w-lg w-full border border-[var(--ev-hairline-strong)] bg-[var(--ev-surface)] p-8 space-y-5">
            <div className="flex items-center gap-3 text-[var(--ev-copper)]">
              <AlertTriangle className="w-6 h-6 shrink-0" aria-hidden="true" />
              <h1 className="font-display text-xl font-bold text-[var(--ev-charcoal)]">
                Workspace Recovery Needed
              </h1>
            </div>
            <p className="text-sm text-[var(--ev-muted)] leading-relaxed break-words">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="ev-tactile-btn inline-flex items-center gap-2 px-5 py-2.5 bg-[var(--ev-graphite)] text-[var(--ev-lime)] text-xs font-semibold cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" aria-hidden="true" />
              <span>Reload EduVault</span>
            </button>
          </div>
        </main>
      );
    }

    return this.props.children;
  }
}
