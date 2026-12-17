import React from 'react';
import './StateViews.css';

// Small building blocks so every page shows loading / error / empty states the same way.

export const LoadingState = ({ text = 'Loading...' }) => (
  <div className="state-view" role="status" aria-live="polite">
    <div className="state-spinner" aria-hidden="true" />
    <p>{text}</p>
  </div>
);

export const ErrorState = ({ message = 'Something went wrong.', onRetry }) => (
  <div className="state-view state-error" role="alert">
    <div className="state-icon" aria-hidden="true">⚠️</div>
    <p>{message}</p>
    {onRetry && (
      <button type="button" className="state-retry" onClick={onRetry}>
        Try again
      </button>
    )}
  </div>
);

export const EmptyState = ({ icon = '📭', text = 'Nothing here yet.' }) => (
  <div className="state-view state-empty">
    <div className="state-icon" aria-hidden="true">{icon}</div>
    <p>{text}</p>
  </div>
);
