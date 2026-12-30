import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Unexpected rendering error.',
    };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo) {
    // Error is displayed directly to the user in the fallback UI.
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="flex h-screen w-screen flex-col items-center justify-center bg-[#070B12] px-6 text-center text-slate-100">
        <div className="max-w-md border border-slate-700 bg-[#0F172A] p-6">
          <h1 className="font-display text-lg font-semibold text-slate-100">
            IRIDE Lab Display Error
          </h1>
          <p className="mt-2 font-mono-tabular text-xs leading-relaxed text-amber-300">
            {this.state.message}
          </p>
          <p className="mt-2 text-xs text-slate-400">
            Reload the page to retry, or open the static project overview page.
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <button
              onClick={() => window.location.reload()}
              className="bg-cyan-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-cyan-400"
            >
              Reload App
            </button>
            <a
              href={`${import.meta.env.BASE_URL}overview.html`}
              className="border border-slate-700 bg-[#162033] px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-slate-500"
            >
              Open Overview Page
            </a>
          </div>
        </div>
      </div>
    );
  }
}
