export type MessageType = 'TEXT' | 'IMAGE' | 'AUDIO' | 'POLL' | 'TASK';
export type ConversationType = 'DIRECT' | 'GROUP';
export type MemberRole = 'ADMIN' | 'MEMBER';
export type TaskStatus = 'OPEN' | 'IN_PROGRESS' | 'DONE';

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface UpdateProfileInput {
  name?: string;
  bio?: string;
  avatarUrl?: string | null;
}

export interface CreateConversationInput {
  type: ConversationType;
  title?: string;
  description?: string;
  memberIds: string[];
}

export interface CreatePollPayload {
  question: string;
  options: string[];
  allowsMultiple?: boolean;
}

export interface SendMessageInput {
  clientTempId?: string;
  type?: MessageType;
  body?: string;
  mediaUrl?: string | null;
  mediaMimeType?: string | null;
  mediaDurationMs?: number | null;
  replyToId?: string | null;
  poll?: CreatePollPayload;
}

export interface CreateTaskInput {
  title: string;
  description?: string | null;
  assigneeId?: string | null;
  dueAt?: string | null;
  sourceMessageId?: string | null;
}

export interface UpdateTaskInput {
  title?: string;
  description?: string | null;
  status?: TaskStatus;
  assigneeId?: string | null;
  dueAt?: string | null;
}

export interface UserDTO {
  id: string;
  name: string;
  email: string;
  avatarColor: string;
  avatarUrl: string | null;
  bio: string | null;
  lastSeenAt: string;
  isOnline?: boolean;
}

export interface ConversationMemberDTO {
  userId: string;
  role: MemberRole;
  lastReadAt: string;
  user: UserDTO;
}

export interface ReactionSummaryDTO {
  emoji: string;
  count: number;
  userIds: string[];
  reactedByMe: boolean;
}

export interface PollOptionDTO {
  id: string;
  label: string;
  position: number;
  voteCount: number;
  percentage: number;
  votedByMe: boolean;
  voterIds: string[];
  voterNames: string[];
}

export interface PollDTO {
  id: string;
  question: string;
  allowsMultiple: boolean;
  totalVotes: number;
  closedAt: string | null;
  options: PollOptionDTO[];
}

export interface TaskDTO {
  id: string;
  conversationId: string;
  sourceMessageId: string | null;
  messageId: string | null;
  title: string;
  description: string | null;
  status: TaskStatus;
  createdById: string;
  assigneeId: string | null;
  assignee: UserDTO | null;
  dueAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ReplyPreviewDTO {
  id: string;
  senderId: string;
  senderName: string;
  type: MessageType;
  body: string;
  deletedAt: string | null;
}

export interface MessageDTO {
  id: string;
  conversationId: string;
  senderId: string;
  sender: UserDTO;
  clientTempId: string | null;
  type: MessageType;
  body: string;
  mediaUrl: string | null;
  mediaMimeType: string | null;
  mediaDurationMs: number | null;
  replyToId: string | null;
  replyTo: ReplyPreviewDTO | null;
  reactions: ReactionSummaryDTO[];
  poll: PollDTO | null;
  task: TaskDTO | null;
  editedAt: string | null;
  deletedAt: string | null;
  createdAt: string;
  /** Client-only optimistic delivery state */
  localStatus?: 'PENDING' | 'SENT' | 'READ' | 'FAILED';
}

export interface ConversationSummaryDTO {
  id: string;
  type: ConversationType;
  title: string | null;
  description: string | null;
  createdById: string;
  createdAt: string;
  updatedAt: string;
  members: ConversationMemberDTO[];
  lastMessage: MessageDTO | null;
  unreadCount: number;
}

export interface CatchUpHighlightDTO {
  messageId: string;
  senderName: string;
  body: string;
  createdAt: string;
  reason: 'DECISION' | 'QUESTION' | 'MENTION_OR_KEY';
}

export interface CatchUpPollSummaryDTO {
  pollId: string;
  messageId: string;
  question: string;
  totalVotes: number;
  leadingOption: string | null;
  leadingVotes: number;
}

export interface CatchUpSummaryDTO {
  conversationId: string;
  conversationTitle: string;
  unreadCount: number;
  sinceAt: string;
  generatedAt: string;
  highlights: CatchUpHighlightDTO[];
  activePolls: CatchUpPollSummaryDTO[];
  openTasks: TaskDTO[];
}

export interface AuthResponseDTO {
  accessToken: string;
  refreshToken: string;
  user: UserDTO;
}
