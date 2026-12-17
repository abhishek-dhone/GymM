import React from 'react';
import './StateViews.css';

// Catches a crash inside any child component, so one bug doesn't leave the
// user with a blank white page.
// (Error boundaries must be class components: React has no hook for this yet.)
class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, info) {
    // In a real product you'd send this to an error tracker (Sentry, etc.)
    console.error('UI crashed:', error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="state-view state-error" role="alert">
          <div className="state-icon" aria-hidden="true">💥</div>
          <p>Something went wrong while showing this page.</p>
          <button type="button" className="state-retry" onClick={() => window.location.assign('/')}>
            Go to home page
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export default ErrorBoundary;
