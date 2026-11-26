import type { UserDTO } from '@loopin/shared';
import NetInfo from '@react-native-community/netinfo';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { api, ApiError, setApiClientConfig, setTokenRefreshHandler } from '../lib/api';
import {
  loadSavedApiUrl,
  loadSavedTokens,
  loadSavedUser,
  resetSavedApiUrl,
  saveApiUrl,
  saveTokens,
  saveUser,
} from '../lib/config';
import { connectSocket, disconnectSocket, LoopInSocket } from '../lib/socket';
import {
  initOfflineStore,
  listOutboxMessages,
  removeOutboxMessage,
} from '../lib/sqlite';

interface AuthContextValue {
  user: UserDTO | null;
  token: string | null;
  apiBaseUrl: string;
  isLoading: boolean;
  isOnline: boolean;
  isSocketConnected: boolean;
  socket: LoopInSocket | null;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  logout: () => Promise<void>;
  logoutAll: () => Promise<void>;
  setApiUrl: (url: string) => Promise<string>;
  resetApiUrl: () => Promise<string>;
  refreshProfile: () => Promise<void>;
  flushOutbox: () => Promise<number>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserDTO | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [apiBaseUrl, setApiBaseUrl] = useState<string>('');
  const [isLoading, setIsLoading] = useState(true);
  const [isOnline, setIsOnline] = useState(true);
  const [isSocketConnected, setIsSocketConnected] = useState(false);

  const socketRef = useRef<LoopInSocket | null>(null);
  const accessTokenRef = useRef<string | null>(null);
  const refreshTokenRef = useRef<string | null>(null);
  const apiBaseUrlRef = useRef<string>('');
  const userRef = useRef<UserDTO | null>(null);
  const flushingRef = useRef(false);
  const performTokenRefreshRef = useRef<() => Promise<string | null>>(async () => null);

  const flushOutbox = useCallback(async (overrideToken?: string | null): Promise<number> => {
    const activeTok = overrideToken ?? accessTokenRef.current;
    if (flushingRef.current || !activeTok) return 0;
    flushingRef.current = true;
    let flushedCount = 0;

    try {
      const pending = await listOutboxMessages();
      for (const item of pending) {
        try {
          await api.sendMessage(item.conversationId, item.payload);
          await removeOutboxMessage(item.clientTempId);
          flushedCount += 1;
        } catch (err) {
          // Drop permanent client validation/permission failures so they don't block the queue
          if (
            err instanceof ApiError &&
            err.status >= 400 &&
            err.status < 500 &&
            err.status !== 401 &&
            err.status !== 408 &&
            err.status !== 429
          ) {
            await removeOutboxMessage(item.clientTempId);
            continue;
          }
          break;
        }
      }
    } finally {
      flushingRef.current = false;
    }
    return flushedCount;
  }, []);

  const setupAuthenticatedSession = useCallback(
    (
      nextBaseUrl: string,
      nextAccessToken: string,
      nextRefreshToken: string,
      nextUser: UserDTO
    ) => {
      apiBaseUrlRef.current = nextBaseUrl;
      accessTokenRef.current = nextAccessToken;
      refreshTokenRef.current = nextRefreshToken;
      userRef.current = nextUser;

      setApiClientConfig(nextBaseUrl, nextAccessToken);
      setToken(nextAccessToken);
      setUser(nextUser);
      void saveUser(nextUser);

      const sock = connectSocket(nextBaseUrl, nextAccessToken);
      socketRef.current = sock;

      sock.on('connect', () => {
        setIsSocketConnected(true);
        void flushOutbox(nextAccessToken);
      });
      sock.on('disconnect', () => {
        setIsSocketConnected(false);
      });
      sock.on('connect_error', (err) => {
        setIsSocketConnected(false);
        if (
          err?.message &&
          /token|auth/i.test(err.message) &&
          refreshTokenRef.current
        ) {
          void performTokenRefreshRef.current();
        }
      });
    },
    [flushOutbox]
  );

  const clearSession = useCallback(async () => {
    disconnectSocket();
    socketRef.current = null;
    accessTokenRef.current = null;
    refreshTokenRef.current = null;
    userRef.current = null;
    setIsSocketConnected(false);
    setUser(null);
    setToken(null);
    setApiClientConfig(apiBaseUrlRef.current, null);
    await Promise.all([saveTokens(null), saveUser(null)]);
  }, []);

  const performTokenRefresh = useCallback(async (): Promise<string | null> => {
    const rt = refreshTokenRef.current;
    if (!rt) return null;

    try {
      const res = await api.refresh(rt);
      await saveTokens({
        accessToken: res.accessToken,
        refreshToken: res.refreshToken,
      });
      setupAuthenticatedSession(
        apiBaseUrlRef.current,
        res.accessToken,
        res.refreshToken,
        res.user
      );
      return res.accessToken;
    } catch (err) {
      // Only wipe credentials if the server explicitly rejected the refresh token (401/403)
      if (err instanceof ApiError && (err.status === 401 || err.status === 403 || err.status === 400)) {
        await clearSession();
      }
      return null;
    }
  }, [clearSession, setupAuthenticatedSession]);

  performTokenRefreshRef.current = performTokenRefresh;

  useEffect(() => {
    setTokenRefreshHandler(performTokenRefresh);
    return () => setTokenRefreshHandler(null);
  }, [performTokenRefresh]);

  useEffect(() => {
    let mounted = true;

    const bootstrap = async () => {
      await initOfflineStore();
      const [savedUrl, savedTokens, savedUser] = await Promise.all([
        loadSavedApiUrl(),
        loadSavedTokens(),
        loadSavedUser(),
      ]);

      if (!mounted) return;
      apiBaseUrlRef.current = savedUrl;
      accessTokenRef.current = savedTokens.accessToken;
      refreshTokenRef.current = savedTokens.refreshToken;
      setApiBaseUrl(savedUrl);
      setApiClientConfig(savedUrl, savedTokens.accessToken);

      if (savedTokens.accessToken && savedTokens.refreshToken) {
        try {
          const res = await api.me();
          if (!mounted) return;
          // Use the latest ref values in case api.me() triggered a 401 token refresh
          setupAuthenticatedSession(
            savedUrl,
            accessTokenRef.current || savedTokens.accessToken,
            refreshTokenRef.current || savedTokens.refreshToken,
            res.user
          );
        } catch (err) {
          if (!mounted) return;
          const isOfflineOrTimeout =
            err instanceof ApiError && (err.status === 0 || err.status === 408);
          if (isOfflineOrTimeout && savedUser) {
            setupAuthenticatedSession(
              savedUrl,
              savedTokens.accessToken,
              savedTokens.refreshToken,
              savedUser
            );
          } else if (!refreshTokenRef.current) {
            await clearSession();
          }
        }
      } else if (savedTokens.refreshToken) {
        await performTokenRefresh();
      }

      if (mounted) {
        setIsLoading(false);
      }
    };

    void bootstrap();

    const unsubscribeNet = NetInfo.addEventListener((state) => {
      const connected = Boolean(state.isConnected && state.isInternetReachable !== false);
      setIsOnline(connected);
      if (connected) {
        void flushOutbox();
      }
    });

    return () => {
      mounted = false;
      unsubscribeNet();
      disconnectSocket();
    };
  }, [clearSession, flushOutbox, performTokenRefresh, setupAuthenticatedSession]);

  const login = useCallback(
    async (email: string, password: string) => {
      const res = await api.login({ email, password });
      await saveTokens({
        accessToken: res.accessToken,
        refreshToken: res.refreshToken,
      });
      setupAuthenticatedSession(
        apiBaseUrlRef.current,
        res.accessToken,
        res.refreshToken,
        res.user
      );
    },
    [setupAuthenticatedSession]
  );

  const register = useCallback(
    async (name: string, email: string, password: string) => {
      const res = await api.register({ name, email, password });
      await saveTokens({
        accessToken: res.accessToken,
        refreshToken: res.refreshToken,
      });
      setupAuthenticatedSession(
        apiBaseUrlRef.current,
        res.accessToken,
        res.refreshToken,
        res.user
      );
    },
    [setupAuthenticatedSession]
  );

  const changePassword = useCallback(
    async (currentPassword: string, newPassword: string) => {
      const res = await api.changePassword({ currentPassword, newPassword });
      await saveTokens({
        accessToken: res.accessToken,
        refreshToken: res.refreshToken,
      });
      setupAuthenticatedSession(
        apiBaseUrlRef.current,
        res.accessToken,
        res.refreshToken,
        res.user
      );
    },
    [setupAuthenticatedSession]
  );

  const logout = useCallback(async () => {
    const rt = refreshTokenRef.current;
    try {
      await api.logout(rt);
    } catch {
      // Clear local session even if offline
    }
    await clearSession();
  }, [clearSession]);

  const logoutAll = useCallback(async () => {
    try {
      await api.logoutAll();
    } catch {
      // Ignore network errors
    }
    await clearSession();
  }, [clearSession]);

  const setApiUrl = useCallback(
    async (url: string) => {
      const normalized = await saveApiUrl(url);
      apiBaseUrlRef.current = normalized;
      setApiBaseUrl(normalized);
      setApiClientConfig(normalized, accessTokenRef.current);
      if (accessTokenRef.current && refreshTokenRef.current && userRef.current) {
        setupAuthenticatedSession(
          normalized,
          accessTokenRef.current,
          refreshTokenRef.current,
          userRef.current
        );
      }
      return normalized;
    },
    [setupAuthenticatedSession]
  );

  const resetApiUrl = useCallback(async () => {
    const defaultUrl = await resetSavedApiUrl();
    apiBaseUrlRef.current = defaultUrl;
    setApiBaseUrl(defaultUrl);
    setApiClientConfig(defaultUrl, accessTokenRef.current);
    if (accessTokenRef.current && refreshTokenRef.current && userRef.current) {
      setupAuthenticatedSession(
        defaultUrl,
        accessTokenRef.current,
        refreshTokenRef.current,
        userRef.current
      );
    }
    return defaultUrl;
  }, [setupAuthenticatedSession]);

  const refreshProfile = useCallback(async () => {
    const res = await api.me();
    userRef.current = res.user;
    setUser(res.user);
    await saveUser(res.user);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        apiBaseUrl,
        isLoading,
        isOnline,
        isSocketConnected,
        socket: socketRef.current,
        login,
        register,
        changePassword,
        logout,
        logoutAll,
        setApiUrl,
        resetApiUrl,
        refreshProfile,
        flushOutbox,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
