import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { TRANSLATIONS } from '../i18n/translations';
import { useAuth } from './AuthContext';
import { api } from '../lib/api';

const LanguageContext = createContext(null);

export const LanguageProvider = ({ children }) => {
  const { user, isAuthenticated, updateLocalUser } = useAuth();
  const [lang, setLangState] = useState(() => {
    try {
      return localStorage.getItem('civicshield_lang') || 'en';
    } catch {
      return 'en';
    }
  });

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  useEffect(() => {
    if (user?.preferredLanguage && ['en', 'hi'].includes(user.preferredLanguage)) {
      setLangState(user.preferredLanguage);
      try {
        localStorage.setItem('civicshield_lang', user.preferredLanguage);
      } catch {
        // ignore storage errors
      }
    }
  }, [user?.preferredLanguage]);

  const setLanguage = useCallback(
    async (next) => {
      if (!TRANSLATIONS[next]) return;
      setLangState(next);
      document.documentElement.lang = next;
      try {
        localStorage.setItem('civicshield_lang', next);
      } catch {
        // ignore storage errors
      }
      if (isAuthenticated) {
        try {
          const { data } = await api.patch('/auth/profile', { preferredLanguage: next });
          updateLocalUser(data.user);
        } catch {
          // keep local selection if offline
        }
      }
    },
    [isAuthenticated, updateLocalUser]
  );

  const t = useCallback(
    (path, fallback) => {
      const parts = path.split('.');
      let cur = TRANSLATIONS[lang] || TRANSLATIONS.en;
      for (const p of parts) {
        cur = cur?.[p];
      }
      if (typeof cur === 'string') return cur;
      let enCur = TRANSLATIONS.en;
      for (const p of parts) enCur = enCur?.[p];
      return typeof enCur === 'string' ? enCur : fallback || path;
    },
    [lang]
  );

  return (
    <LanguageContext.Provider value={{ lang, setLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
};

export const useLanguage = () => useContext(LanguageContext);
