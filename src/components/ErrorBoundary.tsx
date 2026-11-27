import { Component, type ErrorInfo, type ReactNode } from 'react';
import { Icon, Logo } from './ui';

interface ErrorBoundaryState {
  failed: boolean;
}

export class ErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { failed: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    // Keep diagnostics local; this app never sends health data anywhere.
    console.error('SokeriPlate UI error', error, info.componentStack);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="boot">
        <div className="boot-card">
          <Logo />
          <h1>This screen hit a problem</h1>
          <p>
            Your records are still in this browser’s local database. Reload the app; if the problem repeats,
            open Settings and make a backup before clearing anything.
          </p>
          <div className="boot-actions">
            <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>
              <Icon name="arrow" size={15} />
              Reload app
            </button>
            <button
              type="button"
              className="btn btn-quiet"
              onClick={() => {
                window.location.href = import.meta.env.BASE_URL;
              }}
            >
              Back to landing page
            </button>
          </div>
        </div>
      </div>
    );
  }
}
