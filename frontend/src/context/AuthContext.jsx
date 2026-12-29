import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { api } from '../lib/api';

const AuthContext = createContext(null);

const ADMIN_SET = new Set(['admin', 'super_admin', 'department_admin', 'verifier']);
const VOLUNTEER_SET = new Set(['volunteer', 'responder']);

export const getUserRolesList = (user) => {
  if (!user) return [];
  if (Array.isArray(user.roles) && user.roles.length > 0) {
    return [...new Set(user.roles)];
  }
  return user.role ? [user.role] : [];
};

export const getAvailablePortals = (user) => {
  const roles = getUserRolesList(user);
  const portals = [];
  if (roles.some((r) => ADMIN_SET.has(r))) portals.push('admin');
  if (roles.some((r) => VOLUNTEER_SET.has(r))) portals.push('volunteer');
  if (roles.includes('citizen')) portals.push('citizen');
  return portals;
};

export const portalFromRole = (role) => {
  if (ADMIN_SET.has(role)) return 'admin';
  if (VOLUNTEER_SET.has(role)) return 'volunteer';
  return 'citizen';
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('civicshield_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [token, setToken] = useState(() => localStorage.getItem('civicshield_token'));
  const [loading, setLoading] = useState(Boolean(localStorage.getItem('civicshield_token')));

  const refreshMe = useCallback(async () => {
    if (!localStorage.getItem('civicshield_token')) {
      setLoading(false);
      return;
    }
    try {
      const { data } = await api.get('/auth/me');
      const nextUser = {
        ...data.user,
        roles: data.roles || data.user?.roles || [data.user?.role].filter(Boolean),
        activeRole: data.activeRole || data.user?.activeRole || data.user?.role,
      };
      setUser(nextUser);
      localStorage.setItem('civicshield_user', JSON.stringify(nextUser));
    } catch {
      localStorage.removeItem('civicshield_token');
      localStorage.removeItem('civicshield_user');
      setToken(null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshMe();
  }, [refreshMe]);

  const persistSession = (newToken, newUser) => {
    const normalized = {
      ...newUser,
      roles: getUserRolesList(newUser),
      activeRole: newUser?.activeRole || newUser?.role,
    };
    localStorage.setItem('civicshield_token', newToken);
    localStorage.setItem('civicshield_user', JSON.stringify(normalized));
    setToken(newToken);
    setUser(normalized);
    return normalized;
  };

  const login = async (email, password, requestedRole) => {
    const { data } = await api.post('/auth/login', {
      email,
      password,
      ...(requestedRole ? { requestedRole } : {}),
    });
    return persistSession(data.token, {
      ...data.user,
      roles: data.roles || data.user?.roles,
      activeRole: data.activeRole || data.user?.activeRole || data.user?.role,
    });
  };

  const register = async (payload) => {
    const { data } = await api.post('/auth/register', payload);
    return persistSession(data.token, {
      ...data.user,
      roles: data.roles || data.user?.roles,
      activeRole: data.activeRole || data.user?.activeRole || data.user?.role,
    });
  };

  const switchRole = async (targetPortal) => {
    const { data } = await api.post('/auth/switch-role', { activeRole: targetPortal });
    return persistSession(data.token, {
      ...data.user,
      roles: data.roles || data.user?.roles,
      activeRole: data.activeRole || data.user?.activeRole || targetPortal,
    });
  };

  const logout = () => {
    localStorage.removeItem('civicshield_token');
    localStorage.removeItem('civicshield_user');
    setToken(null);
    setUser(null);
  };

  const updateLocalUser = (nextUser) => {
    const normalized = {
      ...nextUser,
      roles: getUserRolesList(nextUser),
      activeRole: nextUser?.activeRole || user?.activeRole || nextUser?.role,
    };
    setUser(normalized);
    localStorage.setItem('civicshield_user', JSON.stringify(normalized));
  };

  const roles = useMemo(() => getUserRolesList(user), [user]);
  const activeRole = user?.activeRole || user?.role || 'citizen';
  const availablePortals = useMemo(() => getAvailablePortals(user), [user]);

  const hasPortalAccess = useCallback(
    (portal) => availablePortals.includes(portal),
    [availablePortals]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        roles,
        activeRole,
        availablePortals,
        hasPortalAccess,
        isAuthenticated: Boolean(user && token),
        login,
        register,
        switchRole,
        logout,
        refreshMe,
        updateLocalUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
