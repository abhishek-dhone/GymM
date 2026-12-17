import React, { createContext, useState, useEffect, useContext, useCallback, useMemo } from 'react';
import toast from 'react-hot-toast';
import api, { setAccessToken, refreshSession, setAuthFailureHandler } from '../api/api';

const AuthContext = createContext();

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

// A harmless flag (not a token!) that says "this browser has logged in before".
// Without it, every anonymous visitor would trigger a pointless refresh call
// that fails with 401 on each page load.
const SESSION_HINT = 'gymm_session';
const hasHint = () => {
  try {
    return localStorage.getItem(SESSION_HINT) === '1';
  } catch (e) {
    return false;
  }
};
const setHint = (on) => {
  try {
    if (on) localStorage.setItem(SESSION_HINT, '1');
    else localStorage.removeItem(SESSION_HINT);
  } catch (e) {
    // storage blocked (private mode): the app still works, just without the hint
  }
};

const toUser = (data) => ({
  _id: data._id,
  name: data.name,
  email: data.email,
  role: data.role,
  phone: data.phone,
  membershipStatus: data.membershipStatus
});

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true); // true until we know if a session exists

  const clearSession = useCallback(() => {
    setAccessToken(null);
    setHint(false);
    setUser(null);
  }, []);

  // The API layer calls this when a refresh fails or the token is unusable.
  useEffect(() => {
    setAuthFailureHandler(() => {
      clearSession();
      toast.error('Your session has expired. Please log in again.', { id: 'session-expired' });
    });
    return () => setAuthFailureHandler(null);
  }, [clearSession]);

  // On page load: if the browser has a refresh cookie, trade it for a fresh access token.
  useEffect(() => {
    let cancelled = false;

    if (!hasHint()) {
      setLoading(false);
      return undefined;
    }

    refreshSession()
      .then((data) => {
        if (!cancelled) setUser(toUser(data));
      })
      .catch(() => {
        if (!cancelled) clearSession();
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [clearSession]);

  const startSession = (data) => {
    setAccessToken(data.token);
    setHint(true);
    const nextUser = toUser(data);
    setUser(nextUser);
    return nextUser;
  };

  const login = async (email, password) => {
    const { data } = await api.post('/auth/login', { email, password });
    return startSession(data);
  };

  const register = async (userData) => {
    const { data } = await api.post('/auth/register', userData);
    return startSession(data);
  };

  const logout = async () => {
    try {
      await api.post('/auth/logout'); // revokes the refresh token on the server
    } catch (error) {
      // even if the network call fails, log out locally
    } finally {
      clearSession();
    }
  };

  const updateUser = (updates) => setUser((prev) => (prev ? { ...prev, ...updates } : prev));

  const value = useMemo(
    () => ({
      user,
      loading,
      login,
      register,
      logout,
      updateUser,
      isAuthenticated: !!user,
      isAdmin: user?.role === 'admin',
      isMember: user?.role === 'member'
    }),
    // login/register/logout only use stable setters, so they don't need to be dependencies
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [user, loading]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
