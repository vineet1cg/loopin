import { api, setApiClientConfig, setTokenRefreshHandler } from '../lib/api';

describe('mobile api client 401 refresh-and-retry', () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
    setTokenRefreshHandler(null);
    setApiClientConfig('https://loopin-api.onrender.com', null);
  });

  test('automatically refreshes token once on 401 and retries original request', async () => {
    setApiClientConfig('https://loopin-api.onrender.com', 'expired-token');

    const refreshHandler = jest.fn(async () => {
      setApiClientConfig('https://loopin-api.onrender.com', 'fresh-token');
      return 'fresh-token';
    });
    setTokenRefreshHandler(refreshHandler);

    const fetchMock = jest
      .fn()
      .mockResolvedValueOnce({
        ok: false,
        status: 401,
        text: async () => JSON.stringify({ error: 'Expired' }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        text: async () =>
          JSON.stringify({
            user: { id: 'u1', name: 'Alice', email: 'alice@example.com' },
          }),
      });

    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const res = await api.me();
    expect(res.user.email).toBe('alice@example.com');
    expect(refreshHandler).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[1][1].headers.Authorization).toBe('Bearer fresh-token');
  });

  test('concurrent 401 responses share a single-flight refresh call', async () => {
    setApiClientConfig('https://loopin-api.onrender.com', 'expired-token');

    const refreshHandler = jest.fn(async () => {
      await new Promise((r) => setTimeout(r, 20));
      setApiClientConfig('https://loopin-api.onrender.com', 'fresh-token-2');
      return 'fresh-token-2';
    });
    setTokenRefreshHandler(refreshHandler);

    const fetchMock = jest.fn(async (_url: string, init?: RequestInit) => {
      const headers = (init?.headers || {}) as Record<string, string>;
      if (headers.Authorization === 'Bearer expired-token') {
        return {
          ok: false,
          status: 401,
          text: async () => JSON.stringify({ error: 'Expired' }),
        };
      }
      return {
        ok: true,
        status: 200,
        text: async () =>
          JSON.stringify({
            user: { id: 'u1', name: 'Alice', email: 'alice@example.com' },
          }),
      };
    });

    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const [r1, r2] = await Promise.all([api.me(), api.me()]);
    expect(r1.user.email).toBe('alice@example.com');
    expect(r2.user.email).toBe('alice@example.com');
    expect(refreshHandler).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });
});
