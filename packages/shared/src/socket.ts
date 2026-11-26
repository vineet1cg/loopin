import type { SendMessageInput } from './schemas';
import type {
  ConversationSummaryDTO,
  MessageDTO,
  PollDTO,
  ReactionSummaryDTO,
  TaskDTO,
} from './types';

export interface SocketAckResponse<T = unknown> {
  ok: boolean;
  data?: T;
  error?: string;
}

export interface ClientToServerEvents {
  'conversation:join': (
    payload: { conversationId: string },
    ack?: (res: SocketAckResponse) => void
  ) => void;
  'conversation:leave': (payload: { conversationId: string }) => void;
  'message:send': (
    payload: { conversationId: string } & SendMessageInput,
    ack?: (res: SocketAckResponse<MessageDTO>) => void
  ) => void;
  'message:read': (
    payload: { conversationId: string },
    ack?: (res: SocketAckResponse<{ lastReadAt: string }>) => void
  ) => void;
  'typing:start': (payload: { conversationId: string }) => void;
  'typing:stop': (payload: { conversationId: string }) => void;
}

export interface ServerToClientEvents {
  'message:new': (message: MessageDTO) => void;
  'message:updated': (message: MessageDTO) => void;
  'message:deleted': (payload: { id: string; conversationId: string; deletedAt: string }) => void;
  'message:reaction': (payload: {
    messageId: string;
    conversationId: string;
    reactions: ReactionSummaryDTO[];
  }) => void;
  'message:read': (payload: {
    conversationId: string;
    userId: string;
    lastReadAt: string;
  }) => void;
  'conversation:new': (conversation: ConversationSummaryDTO) => void;
  'card:updated': (payload: {
    conversationId: string;
    type: 'POLL' | 'TASK';
    messageId?: string | null;
    poll?: PollDTO;
    task?: TaskDTO;
  }) => void;
  'typing:update': (payload: {
    conversationId: string;
    userId: string;
    userName: string;
    isTyping: boolean;
  }) => void;
  'presence:update': (payload: {
    userId: string;
    isOnline: boolean;
    lastSeenAt: string;
  }) => void;
}
