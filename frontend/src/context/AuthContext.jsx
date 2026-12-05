import { App as AntApp } from 'antd';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, authStore, setUnauthorizedHandler } from '../services/api.js';
import { useLang } from './LanguageContext.jsx';

const AuthContext = createContext(null);

export const ROLES = { PATIENT: 'Patient', DOCTOR: 'Doctor', ADMIN: 'Administrator' };

/** Landing page of each role after sign in. */
export const homeFor = (role) =>
  role === ROLES.ADMIN ? '/admin/bookings' : role === ROLES.DOCTOR ? '/doctor/schedule' : '/doctors';

export function AuthProvider({ children }) {
  const { message } = AntApp.useApp();
  const { t } = useLang();
  const [user, setUser] = useState(() => authStore.get());

  // Any 401 UNAUTHORIZED from the API means the session is gone: drop it and go to login.
  useEffect(() => {
    setUnauthorizedHandler(() => {
      if (!authStore.get()) return;
      authStore.clear();
      setUser(null);
      message.warning(t('session.expired'));
    });
  }, [message, t]);

  const login = useCallback(async (credentials) => {
    const { token, role, name } = await api.login(credentials);
    const session = { token, role, name };
    authStore.set(session);
    setUser(session);
    return session;
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.logout();
    } catch {
      /* JWTs are stateless: clearing the local session is what matters */
    }
    authStore.clear();
    setUser(null);
  }, []);

  const value = useMemo(() => ({ user, login, logout }), [user, login, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
