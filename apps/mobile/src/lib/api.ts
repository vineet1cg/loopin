import type {
  AuthResponseDTO,
  CatchUpSummaryDTO,
  ConversationSummaryDTO,
  CreateConversationInput,
  CreateTaskInput,
  MessageDTO,
  PollDTO,
  ReactionSummaryDTO,
  SendMessageInput,
  TaskDTO,
  UpdateProfileInput,
  UpdateTaskInput,
  UserDTO,
} from '@loopin/shared';
import { DEFAULT_API_BASE_URL } from './config';

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

let activeBaseUrl = DEFAULT_API_BASE_URL;
let activeAccessToken: string | null = null;
let refreshHandler: (() => Promise<string | null>) | null = null;
let inflightRefresh: Promise<string | null> | null = null;

export function setApiClientConfig(baseUrl: string, accessToken: string | null): void {
  activeBaseUrl = baseUrl.replace(/\/+$/, '');
  activeAccessToken = accessToken;
}

export function setTokenRefreshHandler(
  handler: (() => Promise<string | null>) | null
): void {
  refreshHandler = handler;
}

export function getApiBaseUrl(): string {
  return activeBaseUrl;
}

async function rawFetch(
  base: string,
  path: string,
  options: RequestInit,
  token: string | null
): Promise<Response> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...(options.body && !(options.body instanceof FormData)
      ? { 'Content-Type': 'application/json' }
      : {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...((options.headers as Record<string, string>) || {}),
  };

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);

  try {
    return await fetch(`${base}${path}`, {
      ...options,
      headers,
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timeout);
  }
}

const NO_REFRESH_PATHS = new Set([
  '/api/v1/auth/login',
  '/api/v1/auth/register',
  '/api/v1/auth/refresh',
  '/api/v1/auth/logout',
]);

async function request<T>(
  path: string,
  options: RequestInit = {},
  overrideBaseUrl?: string
): Promise<T> {
  const base = (overrideBaseUrl || activeBaseUrl).replace(/\/+$/, '');

  try {
    let res = await rawFetch(base, path, options, activeAccessToken);

    if (
      res.status === 401 &&
      !overrideBaseUrl &&
      refreshHandler &&
      !NO_REFRESH_PATHS.has(path)
    ) {
      if (!inflightRefresh) {
        inflightRefresh = refreshHandler().finally(() => {
          inflightRefresh = null;
        });
      }
      const nextToken = await inflightRefresh;
      if (nextToken) {
        res = await rawFetch(base, path, options, nextToken);
      }
    }

    const text = await res.text();
    let json: Record<string, unknown> = {};
    if (text) {
      try {
        json = JSON.parse(text) as Record<string, unknown>;
      } catch {
        json = { error: text };
      }
    }

    if (!res.ok) {
      const errMsg =
        typeof json.error === 'string'
          ? json.error
          : `Request failed with status ${res.status}`;
      throw new ApiError(res.status, errMsg);
    }

    return json as T;
  } catch (err) {
    if (err instanceof ApiError) throw err;
    if (err instanceof Error && err.name === 'AbortError') {
      throw new ApiError(408, 'Server request timed out. Check your connection.');
    }
    throw new ApiError(
      0,
      err instanceof Error ? err.message : 'Unable to reach server'
    );
  }
}

export const api = {
  checkHealth: (overrideUrl?: string) =>
    request<{ ok: boolean; status: string; db: string }>(
      '/health',
      { method: 'GET' },
      overrideUrl
    ),

  register: (payload: { name: string; email: string; password: string }) =>
    request<AuthResponseDTO>('/api/v1/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  login: (payload: { email: string; password: string }) =>
    request<AuthResponseDTO>('/api/v1/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  refresh: (refreshToken: string) =>
    request<AuthResponseDTO>('/api/v1/auth/refresh', {
      method: 'POST',
      body: JSON.stringify({ refreshToken }),
    }),

  logout: (refreshToken?: string | null) =>
    request<{ ok: boolean }>('/api/v1/auth/logout', {
      method: 'POST',
      body: JSON.stringify(refreshToken ? { refreshToken } : {}),
    }),

  logoutAll: () =>
    request<{ ok: boolean }>('/api/v1/auth/logout-all', {
      method: 'POST',
    }),

  changePassword: (payload: { currentPassword: string; newPassword: string }) =>
    request<AuthResponseDTO>('/api/v1/auth/change-password', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  me: () => request<{ user: UserDTO }>('/api/v1/auth/me'),

  updateMe: (payload: UpdateProfileInput) =>
    request<{ user: UserDTO }>('/api/v1/auth/me', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  searchUsers: (q = '') =>
    request<{ users: UserDTO[] }>(`/api/v1/users?q=${encodeURIComponent(q)}`),

  listConversations: () =>
    request<{ conversations: ConversationSummaryDTO[] }>('/api/v1/conversations'),

  createConversation: (payload: CreateConversationInput) =>
    request<{ conversation: ConversationSummaryDTO; existing: boolean }>(
      '/api/v1/conversations',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),

  getConversation: (id: string) =>
    request<{ conversation: ConversationSummaryDTO }>(`/api/v1/conversations/${id}`),

  listMessages: (conversationId: string, params?: { cursor?: string; q?: string }) => {
    const sp = new URLSearchParams();
    sp.set('limit', '40');
    if (params?.cursor) sp.set('cursor', params.cursor);
    if (params?.q) sp.set('q', params.q);
    return request<{ messages: MessageDTO[]; nextCursor: string | null }>(
      `/api/v1/conversations/${conversationId}/messages?${sp.toString()}`
    );
  },

  sendMessage: (conversationId: string, payload: SendMessageInput) =>
    request<{ message: MessageDTO }>(
      `/api/v1/conversations/${conversationId}/messages`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),

  markRead: (conversationId: string) =>
    request<{ lastReadAt: string }>(`/api/v1/conversations/${conversationId}/read`, {
      method: 'POST',
    }),

  editMessage: (messageId: string, body: string) =>
    request<{ message: MessageDTO }>(`/api/v1/messages/${messageId}`, {
      method: 'PATCH',
      body: JSON.stringify({ body }),
    }),

  deleteMessage: (messageId: string) =>
    request<{ message: MessageDTO }>(`/api/v1/messages/${messageId}`, {
      method: 'DELETE',
    }),

  toggleReaction: (messageId: string, emoji: string) =>
    request<{ reactions: ReactionSummaryDTO[]; message: MessageDTO }>(
      `/api/v1/messages/${messageId}/reactions`,
      {
        method: 'POST',
        body: JSON.stringify({ emoji }),
      }
    ),

  votePoll: (conversationId: string, messageId: string, optionId: string) =>
    request<{ poll: PollDTO }>(
      `/api/v1/conversations/${conversationId}/polls/${messageId}/vote`,
      {
        method: 'POST',
        body: JSON.stringify({ optionId }),
      }
    ),

  listConversationTasks: (conversationId: string) =>
    request<{ tasks: TaskDTO[] }>(`/api/v1/conversations/${conversationId}/tasks`),

  createTask: (conversationId: string, payload: CreateTaskInput) =>
    request<{ task: TaskDTO; message: MessageDTO }>(
      `/api/v1/conversations/${conversationId}/tasks`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),

  listAllTasks: (status?: string) =>
    request<{ tasks: TaskDTO[] }>(
      `/api/v1/tasks${status ? `?status=${encodeURIComponent(status)}` : ''}`
    ),

  updateTask: (taskId: string, payload: UpdateTaskInput) =>
    request<{ task: TaskDTO }>(`/api/v1/tasks/${taskId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  getCatchUp: (conversationId: string) =>
    request<{ catchup: CatchUpSummaryDTO }>(
      `/api/v1/conversations/${conversationId}/catchup`
    ),

  uploadFile: async (file: { uri: string; name: string; type: string }) => {
    const form = new FormData();
    form.append('file', {
      uri: file.uri,
      name: file.name,
      type: file.type,
    } as unknown as Blob);

    return request<{
      url: string;
      filename: string;
      mimeType: string;
      sizeBytes: number;
    }>('/api/v1/uploads', {
      method: 'POST',
      body: form,
    });
  },
};
