import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { api } from '../lib/api';

const AuthContext = createContext(null);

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
      setUser(data.user);
      localStorage.setItem('civicshield_user', JSON.stringify(data.user));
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
    localStorage.setItem('civicshield_token', newToken);
    localStorage.setItem('civicshield_user', JSON.stringify(newUser));
    setToken(newToken);
    setUser(newUser);
  };

  const login = async (email, password) => {
    const { data } = await api.post('/auth/login', { email, password });
    persistSession(data.token, data.user);
    return data.user;
  };

  const register = async (payload) => {
    const { data } = await api.post('/auth/register', payload);
    persistSession(data.token, data.user);
    return data.user;
  };

  const logout = () => {
    localStorage.removeItem('civicshield_token');
    localStorage.removeItem('civicshield_user');
    setToken(null);
    setUser(null);
  };

  const updateLocalUser = (nextUser) => {
    setUser(nextUser);
    localStorage.setItem('civicshield_user', JSON.stringify(nextUser));
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        isAuthenticated: Boolean(user && token),
        login,
        register,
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
