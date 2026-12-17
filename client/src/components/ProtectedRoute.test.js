import React from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import ProtectedRoute from './ProtectedRoute';
import { useAuth } from '../context/AuthContext';

jest.mock('../context/AuthContext');

const setAuth = (overrides) =>
  useAuth.mockReturnValue({
    isAuthenticated: false,
    isAdmin: false,
    isMember: false,
    loading: false,
    ...overrides
  });

const renderAt = (path, guardProps) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/login" element={<div>LOGIN PAGE</div>} />
        <Route path="/admin/dashboard" element={<div>ADMIN DASHBOARD</div>} />
        <Route path="/member/dashboard" element={<div>MEMBER DASHBOARD</div>} />
        <Route path="/" element={<div>HOME</div>} />
        <Route
          path="/secret"
          element={
            <ProtectedRoute {...guardProps}>
              <div>SECRET CONTENT</div>
            </ProtectedRoute>
          }
        />
      </Routes>
    </MemoryRouter>
  );

test('shows a loading state while the session is being checked', () => {
  setAuth({ loading: true });
  renderAt('/secret', {});
  expect(screen.getByRole('status')).toBeInTheDocument();
  expect(screen.queryByText('SECRET CONTENT')).not.toBeInTheDocument();
});

test('a guest is redirected to the login page', () => {
  setAuth({});
  renderAt('/secret', {});
  expect(screen.getByText('LOGIN PAGE')).toBeInTheDocument();
});

test('a member opening an admin page is sent to the member dashboard', () => {
  setAuth({ isAuthenticated: true, isMember: true });
  renderAt('/secret', { requireAdmin: true });
  expect(screen.getByText('MEMBER DASHBOARD')).toBeInTheDocument();
});

test('an admin opening a member page is sent to the admin dashboard', () => {
  setAuth({ isAuthenticated: true, isAdmin: true });
  renderAt('/secret', { requireMember: true });
  expect(screen.getByText('ADMIN DASHBOARD')).toBeInTheDocument();
});

test('the right role sees the page', () => {
  setAuth({ isAuthenticated: true, isAdmin: true });
  renderAt('/secret', { requireAdmin: true });
  expect(screen.getByText('SECRET CONTENT')).toBeInTheDocument();
});
