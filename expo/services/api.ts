import AsyncStorage from '@react-native-async-storage/async-storage';

const PREVIEW_URL = 'https://zonel76zu1jyigyqonsw3-web-happy-art-api.rork.live';
const PUBLISHED_URL = 'https://happy-art-pottery-studio-w0jnasy.rork.app';

export const BACKEND_URL: string =
  process.env.EXPO_PUBLIC_BACKEND_URL || (__DEV__ ? PREVIEW_URL : PUBLISHED_URL);

const TOKEN_KEY = 'happyart_admin_token';
let adminToken: string | null = null;

export async function loadStoredToken(): Promise<string | null> {
  try {
    adminToken = await AsyncStorage.getItem(TOKEN_KEY);
  } catch {
    adminToken = null;
  }
  return adminToken;
}

export async function setAdminToken(token: string | null): Promise<void> {
  adminToken = token;
  try {
    if (token) await AsyncStorage.setItem(TOKEN_KEY, token);
    else await AsyncStorage.removeItem(TOKEN_KEY);
  } catch (e) {
    console.warn('[API] Could not persist token', e);
  }
}

export function getAdminToken(): string | null {
  return adminToken;
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export async function apiFetch<T = any>(path: string, init: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = { ...(init.headers as Record<string, string> | undefined) };
  if (adminToken) headers.Authorization = `Bearer ${adminToken}`;
  if (init.body && typeof init.body === 'string' && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }
  const res = await fetch(`${BACKEND_URL}${path}`, { ...init, headers });
  let data: any = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  if (!res.ok) {
    throw new ApiError(data?.error || data?.message || `Request failed (${res.status})`, res.status);
  }
  return data as T;
}
