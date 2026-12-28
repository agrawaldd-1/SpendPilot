import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { api } from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [workspace, setWorkspace] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadSession = useCallback(async () => {
    const token = localStorage.getItem('spendpilot_token');
    if (!token) {
      setLoading(false);
      return;
    }
    try {
      const res = await api.get('/auth/me');
      setUser(res.data.data.user);
      setWorkspace(res.data.data.workspace);
    } catch (err) {
      if (err?.response?.status === 401 || err?.response?.status === 403) {
        localStorage.removeItem('spendpilot_token');
        setUser(null);
        setWorkspace(null);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSession();
  }, [loadSession]);

  useEffect(() => {
    const handleExpired = () => {
      setUser(null);
      setWorkspace(null);
      toast.error('Your session expired. Please sign in again.');
    };
    window.addEventListener('spendpilot:session-expired', handleExpired);
    return () => window.removeEventListener('spendpilot:session-expired', handleExpired);
  }, []);

  const login = async (email, password) => {
    const res = await api.post('/auth/login', { email, password });
    const { token, user: loggedUser, workspace: ws } = res.data.data;
    localStorage.setItem('spendpilot_token', token);
    setUser(loggedUser);
    setWorkspace(ws);
    return loggedUser;
  };

  const register = async ({ businessName, ownerName, email, password }) => {
    const res = await api.post('/auth/register', {
      businessName,
      ownerName,
      email,
      password,
    });
    const { token, user: newUser, workspace: ws } = res.data.data;
    localStorage.setItem('spendpilot_token', token);
    setUser(newUser);
    setWorkspace(ws);
    return newUser;
  };

  const logout = async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // ignore logout network errors
    } finally {
      localStorage.removeItem('spendpilot_token');
      setUser(null);
      setWorkspace(null);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        workspace,
        loading,
        isAuthenticated: Boolean(user),
        isAdmin: user?.role === 'ADMIN',
        login,
        register,
        logout,
        refreshSession: loadSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
