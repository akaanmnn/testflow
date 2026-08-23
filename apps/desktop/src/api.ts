/**
 * Backend API istemcisi. Sunucu adresi çalışma zamanında belirlenir (Madde 1):
 * config.json → geliştirmede VITE_API_URL/localhost → yoksa kurulum ekranı.
 */
let base: string | null = null;

let token: string | null = localStorage.getItem('testflow.token');

/** Uygulama açılışında bir kez çağrılır; adres bulunduysa true döner. */
export function initApiBase(configUrl: string | null): boolean {
  if (configUrl) {
    base = stripSlash(configUrl);
    return true;
  }
  const buildTime = import.meta.env.VITE_API_URL as string | undefined;
  if (buildTime) {
    base = stripSlash(buildTime);
    return true;
  }
  if (import.meta.env.DEV) {
    base = 'http://localhost:3000'; // geliştirme kolaylığı
    return true;
  }
  return false; // paketli sürüm + config yok → kurulum ekranı
}

export function setApiBase(url: string) {
  base = stripSlash(url);
}

export function apiBase(): string {
  if (!base) throw new Error('Sunucu adresi henüz ayarlanmadı.');
  return base;
}

function stripSlash(u: string): string {
  return u.replace(/\/+$/, '');
}

export function setToken(t: string | null) {
  token = t;
  if (t) localStorage.setItem('testflow.token', t);
  else localStorage.removeItem('testflow.token');
}
export function hasToken() {
  return Boolean(token);
}
export function getToken(): string | null {
  return token;
}

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const res = await fetch(`${apiBase()}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!res.ok) {
    let message = 'Bir şeyler ters gitti. Lütfen tekrar deneyin.';
    try {
      const data = await res.json();
      message = Array.isArray(data.message) ? data.message[0] : (data.message ?? message);
    } catch {
      /* gövde yoksa varsayılan mesaj */
    }
    throw new ApiError(res.status, message);
  }
  return (await res.json()) as T;
}

export const api = {
  get: <T>(path: string) => request<T>('GET', path),
  post: <T>(path: string, body?: unknown) => request<T>('POST', path, body),
  patch: <T>(path: string, body?: unknown) => request<T>('PATCH', path, body),
  delete: <T>(path: string) => request<T>('DELETE', path),
};

/** Sunucu adresi doğrulama: /health'e erişilebiliyor mu? */
export async function probeServer(url: string): Promise<boolean> {
  try {
    const res = await fetch(`${stripSlash(url)}/health`, { signal: AbortSignal.timeout(5000) });
    if (!res.ok) return false;
    const body = (await res.json()) as { status?: string };
    return body.status === 'ok';
  } catch {
    return false;
  }
}
