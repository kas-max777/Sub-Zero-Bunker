import { Component, ErrorInfo, ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

class ErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error?.message || 'Unbekannter Startfehler' };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Sub-Zero Bunker crash:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: '#0c1018',
            color: '#f8fafc',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '24px',
            textAlign: 'center',
            fontFamily: 'system-ui, sans-serif',
          }}
        >
          <h1 style={{ fontSize: '22px', fontWeight: 700, marginBottom: '8px' }}>
            Startfehler in Sub-Zero Bunker
          </h1>
          <p style={{ fontSize: '13px', color: '#94a3b8', maxWidth: '360px', marginBottom: '18px' }}>
            {this.state.message}
          </p>
          <button
            onClick={() => {
              try {
                window.localStorage.removeItem('subzero_bunker_save_v4');
              } catch {
                // ignore
              }
              window.location.reload();
            }}
            style={{
              background: '#0284c7',
              color: '#fff',
              border: 'none',
              borderRadius: '10px',
              padding: '12px 20px',
              fontSize: '14px',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            Neu laden
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

(window as unknown as { __BUNKER_READY?: boolean }).__BUNKER_READY = true;

const rootEl = document.getElementById('root');
if (rootEl) {
  createRoot(rootEl).render(
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  );
}
