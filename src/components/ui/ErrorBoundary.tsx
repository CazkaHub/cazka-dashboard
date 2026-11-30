import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { logDiagnostic } from '@/utils/errorLogger';

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error): void {
    logDiagnostic({
      level: 'error',
      category: 'runtime',
      code: error.name || 'ERR_UI_RUNTIME',
      message: error.message || 'Unhandled UI runtime error',
    });
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="relative flex min-h-screen w-full items-center justify-center overflow-hidden bg-[#16202C] p-6">
          {/* Top-Left Orange Diagonal Beams (stretching across 3/4 width) */}
          <div
            className="pointer-events-none absolute -top-24 left-0 h-[62%] w-[25%] opacity-90"
            style={{
              backgroundImage: 'linear-gradient(225deg, #FF6B00 18%, rgba(255, 107, 0, 0) 62%)',
            }}
          />
          <div
            className="pointer-events-none absolute -top-36 left-[25%] h-[62%] w-[25%] opacity-90"
            style={{
              backgroundImage: 'linear-gradient(225deg, #FF6B00 18%, rgba(255, 107, 0, 0) 62%)',
            }}
          />
          <div
            className="pointer-events-none absolute -top-48 left-[50%] h-[62%] w-[25%] opacity-90"
            style={{
              backgroundImage: 'linear-gradient(225deg, #FF6B00 18%, rgba(255, 107, 0, 0) 62%)',
            }}
          />

          {/* Bottom-Right Blue Diagonal Beams (stretching across 3/4 width, overlapping) */}
          <div
            className="pointer-events-none absolute -bottom-24 right-0 h-[62%] w-[25%] opacity-90"
            style={{
              backgroundImage: 'linear-gradient(45deg, #08AED6 18%, rgba(8, 174, 214, 0) 62%)',
            }}
          />
          <div
            className="pointer-events-none absolute -bottom-36 right-[25%] h-[62%] w-[25%] opacity-90"
            style={{
              backgroundImage: 'linear-gradient(45deg, #08AED6 18%, rgba(8, 174, 214, 0) 62%)',
            }}
          />
          <div
            className="pointer-events-none absolute -bottom-48 right-[50%] h-[62%] w-[25%] opacity-90"
            style={{
              backgroundImage: 'linear-gradient(45deg, #08AED6 18%, rgba(8, 174, 214, 0) 62%)',
            }}
          />

          {/* Centered Popup Card */}
          <div className="cazka-modal-enter relative z-10 w-full max-w-md overflow-hidden rounded-[16px] border border-white/15 bg-white shadow-[0_24px_60px_rgba(0,0,0,0.45)]">
            <div className="px-7 pt-7 pb-6 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#FF170F]/10">
                <AlertTriangle className="h-6 w-6 text-[#FF170F]" />
              </div>
              <h1 className="mt-4 text-[18px] font-bold text-[#16202C]">Something went wrong</h1>
              <p className="mt-2 text-[14px] font-medium leading-relaxed text-[#334155]">
                An unexpected error occurred. Please reload the page to continue.
              </p>
            </div>
            <div className="flex justify-center border-t border-[#16202C]/10 bg-[#F4F5F7] px-7 py-4">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="inline-flex items-center gap-2 rounded-[10px] bg-[#FF6B00] px-5 py-2.5 text-sm font-semibold text-white transition-colors duration-200 hover:bg-[#e86100] cursor-pointer"
              >
                <RefreshCw className="h-4 w-4" />
                Reload Page
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
