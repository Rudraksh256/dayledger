import React from 'react';
import { PixelMascot } from './ui/PixelMascot';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error?.message || 'Unexpected error' };
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <div
        className="min-h-screen flex items-center justify-center p-4"
        style={{ backgroundColor: 'var(--bg-app)', color: 'var(--text-primary)' }}
      >
        <div
          className="w-full max-w-md rounded-xl p-6 text-center space-y-4"
          style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-strong)' }}
        >
          <PixelMascot size={48} variant="ledger" />
          <div className="meta-label !text-[10px]">Recovery</div>
          <h1 className="text-lg font-semibold">Something went wrong</h1>
          <div
            className="rounded-lg p-3 text-xs font-mono text-left break-words"
            style={{ backgroundColor: 'var(--bg-app)', color: 'var(--text-secondary)', border: '1px solid var(--border-subtle)' }}
          >
            {this.state.message}
          </div>
          <div className="flex justify-center gap-2">
            <button
              onClick={() => this.setState({ hasError: false, message: '' })}
              className="btn-primary"
            >
              Reset View
            </button>
            <button onClick={() => window.location.reload()} className="btn-secondary">
              Reload Window
            </button>
          </div>
        </div>
      </div>
    );
  }
}
