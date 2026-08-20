/** Backend API istemcisi. Oturum token'ı bellekte + localStorage'da tutulur. */
const BASE = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';

let token: string | null = localStorage.getItem('testflow.token');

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
export function apiBase(): string {
  return BASE;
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
  const res = await fetch(`${BASE}${path}`, {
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
