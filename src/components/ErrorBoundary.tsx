import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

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
    return {
      hasError: true,
      message: error.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error) {
    console.error('Cherry ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      let friendly = this.state.message;
      try {
        const parsed = JSON.parse(this.state.message);
        if (parsed?.error) {
          friendly = `${parsed.operationType ?? 'Database'} error on ${parsed.path ?? 'resource'}: ${parsed.error}`;
        }
      } catch {
        // non-JSON message
      }

      return (
        <div className="min-h-screen bg-[#FFF8FB] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-[#EFE0E7] rounded-3xl p-6 text-center space-y-4 shadow-lg">
            <div className="w-12 h-12 rounded-2xl bg-rose-50 text-[#D91F55] flex items-center justify-center mx-auto">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h1 className="font-display text-2xl font-semibold text-[#25131F]">
              Something interrupted your session
            </h1>
            <p className="text-xs text-[#6B5362] break-words leading-relaxed">
              {friendly}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="h-11 px-5 rounded-xl bg-[#F42E85] hover:bg-[#D91F55] text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
              Reload cherry
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
