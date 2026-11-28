import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User as FirebaseUser,
} from 'firebase/auth';
import { DEFAULT_BRAND_CONFIG, type BrandConfig } from '../config/brand.ts';
import { auth, googleAuthProvider } from '../lib/firebase.ts';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoUrl: string | null;
  role: string;
  authProvider: string;
}

export interface UserPreferences {
  theme: 'dark' | 'light';
  responseStyle: 'concise' | 'balanced' | 'detailed';
  sendOnEnter: boolean;
  streamResponses: boolean;
  customInstructions: string;
}

export interface UserQuota {
  dailyMessagesUsed: number;
  dailyMessageLimit: number;
  maxInputChars: number;
}

interface AuthContextValue {
  user: UserProfile | null;
  preferences: UserPreferences;
  quota: UserQuota;
  brand: BrandConfig;
  loading: boolean;
  theme: 'dark' | 'light';
  setTheme: (theme: 'dark' | 'light') => void;
  getAuthToken: () => Promise<string | null>;
  loginWithGoogle: () => Promise<void>;
  loginWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (
    displayName: string,
    email: string,
    password: string
  ) => Promise<void>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  refreshBrand: () => Promise<void>;
  updatePreferencesLocal: (prefs: UserPreferences) => void;
  updateUserLocal: (user: UserProfile) => void;
}

const DEFAULT_PREFERENCES: UserPreferences = {
  theme: 'dark',
  responseStyle: 'balanced',
  sendOnEnter: true,
  streamResponses: true,
  customInstructions: '',
};

const DEFAULT_QUOTA: UserQuota = {
  dailyMessagesUsed: 0,
  dailyMessageLimit: 100,
  maxInputChars: 8000,
};

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [preferences, setPreferences] =
    useState<UserPreferences>(DEFAULT_PREFERENCES);
  const [quota, setQuota] = useState<UserQuota>(DEFAULT_QUOTA);
  const [brand, setBrand] = useState<BrandConfig>(DEFAULT_BRAND_CONFIG);
  const [loading, setLoading] = useState(true);
  const [theme, setThemeState] = useState<'dark' | 'light'>('dark');

  // Keep custom email/password session token strictly in memory
  const customTokenRef = useRef<string | null>(null);
  const firebaseUserRef = useRef<FirebaseUser | null>(null);

  const applyThemeClass = useCallback((nextTheme: 'dark' | 'light') => {
    setThemeState(nextTheme);
    if (nextTheme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, []);

  const refreshBrand = useCallback(async () => {
    try {
      const res = await fetch('/api/public/brand');
      if (res.ok) {
        const data = (await res.json()) as BrandConfig;
        setBrand(data);
        document.title = `${data.brandName} AI — Meet Your New AI Assistant`;
      }
    } catch {
      // Keep default brand config if transient fetch fails
    }
  }, []);

  const getAuthToken = useCallback(async (): Promise<string | null> => {
    if (customTokenRef.current) {
      return customTokenRef.current;
    }
    if (firebaseUserRef.current) {
      return firebaseUserRef.current.getIdToken();
    }
    return null;
  }, []);

  const fetchServerProfile = useCallback(
    async (token: string) => {
      const res = await fetch('/api/auth/me', {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      if (!res.ok) {
        throw new Error('Failed to fetch user session');
      }
      const data = await res.json();
      setUser(data.user);
      if (data.preferences) {
        const prefs: UserPreferences = {
          theme: data.preferences.theme === 'light' ? 'light' : 'dark',
          responseStyle: data.preferences.responseStyle || 'balanced',
          sendOnEnter: Boolean(data.preferences.sendOnEnter),
          streamResponses: Boolean(data.preferences.streamResponses),
          customInstructions: data.preferences.customInstructions || '',
        };
        setPreferences(prefs);
        applyThemeClass(prefs.theme);
      }
      if (data.quota) {
        setQuota(data.quota);
      }
    },
    [applyThemeClass]
  );

  const refreshProfile = useCallback(async () => {
    const token = await getAuthToken();
    if (token) {
      await fetchServerProfile(token);
    }
  }, [fetchServerProfile, getAuthToken]);

  useEffect(() => {
    applyThemeClass('dark');
    void refreshBrand();
  }, [applyThemeClass, refreshBrand]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      firebaseUserRef.current = fbUser;
      if (fbUser) {
        customTokenRef.current = null;
        try {
          const token = await fbUser.getIdToken();
          await fetchServerProfile(token);
        } catch (err) {
          console.error('Error syncing Firebase user profile:', err);
          setUser(null);
        }
      } else if (!customTokenRef.current) {
        setUser(null);
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, [fetchServerProfile]);

  const setTheme = useCallback(
    (nextTheme: 'dark' | 'light') => {
      applyThemeClass(nextTheme);
      setPreferences((prev) => ({ ...prev, theme: nextTheme }));
      void (async () => {
        const token = await getAuthToken();
        if (!token) return;
        await fetch('/api/preferences', {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ theme: nextTheme }),
        }).catch(() => undefined);
      })();
    },
    [applyThemeClass, getAuthToken]
  );

  const loginWithGoogle = useCallback(async () => {
    customTokenRef.current = null;
    const result = await signInWithPopup(auth, googleAuthProvider);
    firebaseUserRef.current = result.user;
    const token = await result.user.getIdToken();
    await fetchServerProfile(token);
  }, [fetchServerProfile]);

  const loginWithEmail = useCallback(
    async (email: string, password: string) => {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Unable to sign in.');
      }
      customTokenRef.current = data.token;
      await fetchServerProfile(data.token);
    },
    [fetchServerProfile]
  );

  const registerWithEmail = useCallback(
    async (displayName: string, email: string, password: string) => {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ displayName, email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Unable to create account.');
      }
      customTokenRef.current = data.token;
      await fetchServerProfile(data.token);
    },
    [fetchServerProfile]
  );

  const logout = useCallback(async () => {
    customTokenRef.current = null;
    if (firebaseUserRef.current) {
      await signOut(auth);
      firebaseUserRef.current = null;
    }
    setUser(null);
    setPreferences(DEFAULT_PREFERENCES);
    setQuota(DEFAULT_QUOTA);
  }, []);

  const updatePreferencesLocal = useCallback(
    (prefs: UserPreferences) => {
      setPreferences(prefs);
      applyThemeClass(prefs.theme);
    },
    [applyThemeClass]
  );

  const updateUserLocal = useCallback((nextUser: UserProfile) => {
    setUser(nextUser);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        preferences,
        quota,
        brand,
        loading,
        theme,
        setTheme,
        getAuthToken,
        loginWithGoogle,
        loginWithEmail,
        registerWithEmail,
        logout,
        refreshProfile,
        refreshBrand,
        updatePreferencesLocal,
        updateUserLocal,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
