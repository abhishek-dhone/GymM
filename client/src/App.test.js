import React from 'react';
import { render, screen } from '@testing-library/react';
import App from './App';

// The app starts as a logged-out visitor (no "gymm_session" hint), so no API call is made.

beforeEach(() => {
  localStorage.clear();
});

test('the home page renders for a visitor', async () => {
  window.history.pushState({}, '', '/');
  render(<App />);
  expect(await screen.findByRole('heading', { name: /transform your body/i })).toBeInTheDocument();
  expect(screen.getAllByText('Login').length).toBeGreaterThan(0);
});

test('an unknown URL shows the 404 page', async () => {
  window.history.pushState({}, '', '/this-page-does-not-exist');
  render(<App />);
  expect(await screen.findByText(/page not found/i)).toBeInTheDocument();
});

test('a guest opening an admin page is sent to the login form (which has no role selector)', async () => {
  window.history.pushState({}, '', '/admin/dashboard');
  render(<App />);
  expect(await screen.findByText(/welcome back/i)).toBeInTheDocument();
  expect(screen.queryByLabelText(/admin/i)).not.toBeInTheDocument();
});
