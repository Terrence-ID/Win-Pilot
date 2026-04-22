import { Component } from 'react';

/**
 * Error boundary. A white-screen-of-death usually means a render-time error
 * that tore React off the tree before it could show anything. Wrapping App in
 * this boundary replaces the white screen with the actual error + stack, so
 * the page is always diagnosable without needing DevTools open.
 */
export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    // eslint-disable-next-line no-console
    console.error('App crashed:', error, info);
  }

  render() {
    if (this.state.error) {
      const e = this.state.error;
      return (
        <div style={styles.wrap}>
          <div style={styles.card}>
            <div style={styles.label}>Design Validator — Runtime Error</div>
            <h1 style={styles.title}>Something broke while loading the app.</h1>
            <pre style={styles.pre}>
              {e.name || 'Error'}: {e.message || String(e)}
              {'\n\n'}
              {e.stack || '(no stack trace available)'}
            </pre>
            <p style={styles.hint}>
              Open your browser's DevTools console for more detail. You can also
              click Reset below to reload the app.
            </p>
            <button style={styles.btn} onClick={() => window.location.reload()}>
              Reload
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const styles = {
  wrap: {
    minHeight: '100vh',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '2rem',
    background: '#05120d',
    color: '#f5f2e8',
    fontFamily: 'system-ui, sans-serif',
  },
  card: {
    maxWidth: '780px',
    width: '100%',
    padding: '2rem',
    borderRadius: '12px',
    border: '1px solid rgba(212,174,55,0.25)',
    background: 'rgba(13,44,30,0.7)',
  },
  label: {
    fontSize: '10px',
    letterSpacing: '0.18em',
    textTransform: 'uppercase',
    color: '#d4ae37',
    marginBottom: '0.5rem',
  },
  title: {
    fontSize: '24px',
    margin: '0 0 1rem 0',
    fontWeight: 500,
  },
  pre: {
    background: '#05120d',
    border: '1px solid #123d29',
    borderRadius: '8px',
    padding: '1rem',
    fontSize: '12px',
    lineHeight: 1.5,
    overflowX: 'auto',
    whiteSpace: 'pre-wrap',
    wordBreak: 'break-word',
    color: '#f87171',
  },
  hint: {
    fontSize: '13px',
    color: '#a39c82',
    marginTop: '1rem',
  },
  btn: {
    marginTop: '1rem',
    background: '#d4ae37',
    color: '#05120d',
    border: 'none',
    padding: '0.6rem 1.2rem',
    borderRadius: '6px',
    fontWeight: 600,
    cursor: 'pointer',
  },
};
