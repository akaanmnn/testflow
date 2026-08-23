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

export function AuthScreen() {
  const { refresh } = useAuth();
  const [mode, setMode] = useState<'login' | 'register' | 'forgot'>('login');
  const [resetStage, setResetStage] = useState<'email' | 'code'>('email');
  const [code, setCode] = useState('');
  const [notice, setNotice] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [workspaceName, setWorkspaceName] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setError('');
    setNotice('');
    setBusy(true);
    try {
      if (mode === 'forgot') {
        if (resetStage === 'email') {
          await api.post('/auth/forgot-password', { email });
          setResetStage('code');
          setNotice('Bir sıfırlama kodu e-postanıza gönderildi (15 dk geçerli).');
        } else {
          await api.post('/auth/reset-password', { email, code: code.trim(), newPassword: password });
          setMode('login');
          setResetStage('email');
          setCode('');
          setPassword('');
          setNotice('Şifreniz güncellendi. Yeni şifrenizle giriş yapabilirsiniz.');
        }
        setBusy(false);
        return;
      }
      const body =
        mode === 'login'
          ? await api.post<{ accessToken: string }>('/auth/login', { email, password })
          : await api.post<{ accessToken: string }>('/auth/register', {
              email,
              password,
              name: name || undefined,
              workspaceName: workspaceName || undefined,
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
        {mode !== 'forgot' && (
          <div className="tabs">
            <button className={mode === 'login' ? 'on' : ''} onClick={() => setMode('login')}>
              Giriş yap
            </button>
            <button className={mode === 'register' ? 'on' : ''} onClick={() => setMode('register')}>
              Hesap oluştur
            </button>
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          <Field label="E-posta">
            <input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoFocus />
          </Field>
          {mode === 'forgot' && resetStage === 'code' && (
            <Field label="E-postanıza gelen 6 haneli kod">
              <input className="input" inputMode="numeric" maxLength={6} value={code} onChange={(e) => setCode(e.target.value)} />
            </Field>
          )}
          {(mode !== 'forgot' || resetStage === 'code') && (
            <Field
              label={mode === 'forgot' ? 'Yeni şifre' : 'Şifre'}
              hint={mode !== 'login' ? 'En az 8 karakter.' : undefined}
            >
              <input className="input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
            </Field>
          )}
          {mode === 'register' && (
            <>
              <Field label="Adınız (isteğe bağlı)">
                <input className="input" type="text" value={name} onChange={(e) => setName(e.target.value)} />
              </Field>
              <Field
                label="Ekip adı (isteğe bağlı)"
                hint="Ekibinizden davet aldıysanız boş bırakın — davet edilen e-postanızla kayıt olduğunuzda otomatik katılırsınız. Boş bırakır ve davetiniz yoksa kendi çalışma alanınız oluşturulur."
              >
                <input className="input" type="text" value={workspaceName} onChange={(e) => setWorkspaceName(e.target.value)} placeholder="Örn. Acme QA" />
              </Field>
            </>
          )}
          {error && <p className="error">{error}</p>}
          {notice && <p className="hint" style={{ color: 'var(--success)', marginTop: 8 }}>{notice}</p>}
          <div className="row" style={{ marginTop: 18 }}>
            <Button type="submit" disabled={busy}>
              {mode === 'login' && 'Giriş yap'}
              {mode === 'register' && 'Hesap oluştur'}
              {mode === 'forgot' && (resetStage === 'email' ? 'Kod Gönder' : 'Şifreyi Güncelle')}
            </Button>
            {mode === 'login' && (
              <Button kind="ghost" onClick={() => { setMode('forgot'); setResetStage('email'); setError(''); setNotice(''); }}>
                Şifremi unuttum
              </Button>
            )}
            {mode === 'forgot' && (
              <Button kind="ghost" onClick={() => { setMode('login'); setResetStage('email'); setError(''); setNotice(''); }}>
                Girişe dön
              </Button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
