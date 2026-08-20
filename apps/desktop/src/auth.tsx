import { createContext, ReactNode, useContext, useEffect, useState } from 'react';
import { api, ApiError, hasToken, setToken } from './api';
import { Button, Field } from './ui';

export interface Me {
  id: string;
  email: string;
  role: 'admin' | 'member';
  workspaceId: string;
}

interface AuthState {
  me: Me | null;
  loading: boolean;
  refresh: () => Promise<void>;
  logout: () => void;
}

const Ctx = createContext<AuthState>({ me: null, loading: true, refresh: async () => {}, logout: () => {} });
export const useAuth = () => useContext(Ctx);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [me, setMe] = useState<Me | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = async () => {
    if (!hasToken()) {
      setMe(null);
      setLoading(false);
      return;
    }
    try {
      setMe(await api.get<Me>('/auth/me'));
    } catch {
      setToken(null);
      setMe(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => void refresh(), []);

  const logout = () => {
    setToken(null);
    setMe(null);
  };

  return <Ctx.Provider value={{ me, loading, refresh, logout }}>{children}</Ctx.Provider>;
}

/** Davet bağlantısından token ayıkla — kullanıcı linki olduğu gibi yapıştırabilir. */
function parseInviteToken(raw: string): string {
  const t = raw.trim();
  const m = t.match(/\/invite\/([A-Za-z0-9_-]+)/);
  return m ? m[1] : t;
}

export function AuthScreen() {
  const { refresh } = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [workspaceName, setWorkspaceName] = useState('');
  const [invite, setInvite] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setError('');
    setBusy(true);
    try {
      const inviteToken = parseInviteToken(invite);
      const body =
        mode === 'login'
          ? await api.post<{ accessToken: string }>('/auth/login', { email, password })
          : await api.post<{ accessToken: string }>('/auth/register', {
              email,
              password,
              name: name || undefined,
              ...(inviteToken
                ? { inviteToken }
                : { workspaceName: workspaceName || undefined }),
            });
      setToken(body.accessToken);
      await refresh();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Sunucuya ulaşılamadı. Bağlantınızı kontrol edin.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-wrap">
      <div className="auth-card">
        <div className="auth-brand">
          Test<span>Flow</span>
        </div>
        <p className="sub">Testlerinizi tıklayarak kaydedin — kod yazmadan.</p>
        <div className="tabs">
          <button className={mode === 'login' ? 'on' : ''} onClick={() => setMode('login')}>
            Giriş yap
          </button>
          <button className={mode === 'register' ? 'on' : ''} onClick={() => setMode('register')}>
            Hesap oluştur
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          <Field label="E-posta">
            <input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoFocus />
          </Field>
          <Field label="Şifre" hint={mode === 'register' ? 'En az 8 karakter.' : undefined}>
            <input className="input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </Field>
          {mode === 'register' && (
            <>
              <Field label="Adınız (isteğe bağlı)">
                <input className="input" type="text" value={name} onChange={(e) => setName(e.target.value)} />
              </Field>
              <Field label="Davet bağlantınız var mı? (isteğe bağlı)" hint="E-postanıza gelen bağlantıyı buraya yapıştırın; ekibinize otomatik katılırsınız.">
                <input className="input" type="text" value={invite} onChange={(e) => setInvite(e.target.value)} placeholder="https://.../invite/..." />
              </Field>
              {!invite.trim() && (
                <Field label="Ekip adı (isteğe bağlı)" hint="Yeni bir çalışma alanı oluşturulur, siz yöneticisi olursunuz.">
                  <input className="input" type="text" value={workspaceName} onChange={(e) => setWorkspaceName(e.target.value)} placeholder="Örn. Acme QA" />
                </Field>
              )}
            </>
          )}
          {error && <p className="error">{error}</p>}
          <div style={{ marginTop: 18 }}>
            <Button type="submit" disabled={busy}>
              {mode === 'login' ? 'Giriş yap' : 'Hesap oluştur'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
