import type { UserDTO } from '@loopin/shared';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const API_URL_STORAGE_KEY = 'loopin_api_base_url';
const ACCESS_TOKEN_KEY = 'loopin_access_token';
const REFRESH_TOKEN_KEY = 'loopin_refresh_token';
const CACHED_USER_KEY = 'loopin_cached_user';

const FALLBACK_DEV_URL =
  Platform.OS === 'android' ? 'http://10.0.2.2:4000' : 'http://localhost:4000';

export const DEFAULT_API_BASE_URL = (
  process.env.EXPO_PUBLIC_API_URL ||
  (__DEV__ ? FALLBACK_DEV_URL : 'https://loopin-api.onrender.com')
).replace(/\/+$/, '');

export function normalizeBaseUrl(raw: string): string {
  const trimmed = raw.trim().replace(/\/+$/, '');
  if (!trimmed) return DEFAULT_API_BASE_URL;
  if (!/^https?:\/\//i.test(trimmed)) {
    return `https://${trimmed}`;
  }
  return trimmed;
}

export async function loadSavedApiUrl(): Promise<string> {
  try {
    const saved = await SecureStore.getItemAsync(API_URL_STORAGE_KEY);
    return saved ? normalizeBaseUrl(saved) : DEFAULT_API_BASE_URL;
  } catch {
    return DEFAULT_API_BASE_URL;
  }
}

export async function saveApiUrl(url: string): Promise<string> {
  const normalized = normalizeBaseUrl(url);
  try {
    await SecureStore.setItemAsync(API_URL_STORAGE_KEY, normalized);
  } catch {
    // Ignore storage failures in test/web environments
  }
  return normalized;
}

export async function resetSavedApiUrl(): Promise<string> {
  try {
    await SecureStore.deleteItemAsync(API_URL_STORAGE_KEY);
  } catch {
    // Ignore
  }
  return DEFAULT_API_BASE_URL;
}

export async function loadSavedTokens(): Promise<{
  accessToken: string | null;
  refreshToken: string | null;
}> {
  try {
    const [accessToken, refreshToken] = await Promise.all([
      SecureStore.getItemAsync(ACCESS_TOKEN_KEY),
      SecureStore.getItemAsync(REFRESH_TOKEN_KEY),
    ]);
    return { accessToken, refreshToken };
  } catch {
    return { accessToken: null, refreshToken: null };
  }
}

export async function saveTokens(
  tokens: { accessToken: string; refreshToken: string } | null
): Promise<void> {
  try {
    if (tokens) {
      await Promise.all([
        SecureStore.setItemAsync(ACCESS_TOKEN_KEY, tokens.accessToken),
        SecureStore.setItemAsync(REFRESH_TOKEN_KEY, tokens.refreshToken),
      ]);
    } else {
      await Promise.all([
        SecureStore.deleteItemAsync(ACCESS_TOKEN_KEY),
        SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY),
      ]);
    }
  } catch {
    // Ignore
  }
}

export async function loadSavedUser(): Promise<UserDTO | null> {
  try {
    const raw = await SecureStore.getItemAsync(CACHED_USER_KEY);
    return raw ? (JSON.parse(raw) as UserDTO) : null;
  } catch {
    return null;
  }
}

export async function saveUser(user: UserDTO | null): Promise<void> {
  try {
    if (user) {
      await SecureStore.setItemAsync(CACHED_USER_KEY, JSON.stringify(user));
    } else {
      await SecureStore.deleteItemAsync(CACHED_USER_KEY);
    }
  } catch {
    // Ignore
  }
}

export function resolveMediaUrl(baseUrl: string, pathOrUrl: string | null): string | null {
  if (!pathOrUrl) return null;
  if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl;
  const cleanBase = baseUrl.replace(/\/+$/, '');
  const cleanPath = pathOrUrl.startsWith('/') ? pathOrUrl : `/${pathOrUrl}`;
  return `${cleanBase}${cleanPath}`;
}
