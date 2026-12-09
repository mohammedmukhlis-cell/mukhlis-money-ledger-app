import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, error: null };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Ledger UI boundary caught error:', error, info);
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <div className="min-h-screen bg-[#F7F7F5] dark:bg-[#09090B] flex items-center justify-center p-6">
        <div className="fintech-card p-6 max-w-sm w-full">
          <div className="w-10 h-10 rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400 flex items-center justify-center mb-4">
            <AlertTriangle size={20} />
          </div>
          <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100 mb-1">
            Something went wrong
          </h2>
          <p className="text-sm text-zinc-600 dark:text-zinc-400 mb-4 leading-relaxed">
            Your local ledger data is safe in storage. Reload the interface to continue.
          </p>
          {this.state.error && (
            <pre className="text-[11px] font-mono bg-zinc-100 dark:bg-zinc-900 text-rose-600 dark:text-rose-400 p-3 rounded-xl overflow-auto max-h-28 mb-4">
              {this.state.error.message}
            </pre>
          )}
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="w-full py-2.5 px-4 rounded-xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-sm font-semibold flex items-center justify-center gap-2 active:scale-[0.98] transition-transform"
          >
            <RotateCcw size={15} />
            Reload App
          </button>
        </div>
      </div>
    );
  }
}
