import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { api, type Me } from './api';

type AuthState = {
  me: Me | null;
  loading: boolean;
  setMe: (me: Me | null) => void;
  can: (permission: string) => boolean;
  features: Record<string, boolean>;
  signUrl: string;
};

const AuthContext = createContext<AuthState>(null as unknown as AuthState);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [me, setMe] = useState<Me | null>(null);
  const [loading, setLoading] = useState(true);
  const [cfg, setCfg] = useState({ signUrl: '', features: {} as Record<string, boolean> });

  useEffect(() => {
    Promise.allSettled([api<Me>('/api/auth/me'), api('/api/config')]).then(([meRes, cfgRes]) => {
      if (meRes.status === 'fulfilled') setMe(meRes.value);
      if (cfgRes.status === 'fulfilled') setCfg(cfgRes.value);
      setLoading(false);
    });
    const onUnauthorized = () => setMe(null);
    window.addEventListener('barkleys:unauthorized', onUnauthorized);
    return () => window.removeEventListener('barkleys:unauthorized', onUnauthorized);
  }, []);

  // Feature switches can change while the app runs (Akademie unlocks them), refresh on login.
  useEffect(() => {
    if (me) api('/api/config').then(setCfg).catch(() => {});
  }, [me]);

  const can = useCallback((p: string) => !!me?.permissions.includes(p), [me]);
  return (
    <AuthContext.Provider value={{ me, loading, setMe, can, features: cfg.features, signUrl: cfg.signUrl }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);

type Toast = { id: number; text: string; kind: 'success' | 'error' };
const ToastContext = createContext<(text: string, kind?: Toast['kind']) => void>(() => {});

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useRef(1);
  const push = useCallback((text: string, kind: Toast['kind'] = 'success') => {
    const id = nextId.current++;
    setToasts((t) => [...t, { id, text, kind }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 6000);
  }, []);
  return (
    <ToastContext.Provider value={push}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast toast-${t.kind}`}>{t.text}</div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);
