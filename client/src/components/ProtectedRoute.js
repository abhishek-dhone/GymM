import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { LoadingState } from './StateViews';

// Wrap a page with <ProtectedRoute requireAdmin> to keep guests and wrong roles out.
// This is only for navigation/UX. The REAL security check is on the server.
const ProtectedRoute = ({ children, requireAdmin = false, requireMember = false }) => {
  const { isAuthenticated, isAdmin, isMember, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <LoadingState text="Checking your session..." />;
  }

  if (!isAuthenticated) {
    // remember where they wanted to go, so login can send them back
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  // logged in, but the wrong kind of account: send them to THEIR dashboard
  if (requireAdmin && !isAdmin) {
    return <Navigate to={isMember ? '/member/dashboard' : '/'} replace />;
  }
  if (requireMember && !isMember) {
    return <Navigate to={isAdmin ? '/admin/dashboard' : '/'} replace />;
  }

  return children;
};

export default ProtectedRoute;
