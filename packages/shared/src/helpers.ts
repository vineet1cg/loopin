import type {
  CatchUpHighlightDTO,
  CatchUpPollSummaryDTO,
  CatchUpSummaryDTO,
  PollDTO,
  PollOptionDTO,
  ReactionSummaryDTO,
  TaskDTO,
} from './types';

export interface RawPollOption {
  id: string;
  label: string;
  position: number;
}

export interface RawPollVote {
  optionId: string;
  userId: string;
  userName?: string;
}

export function computePollDTO(
  poll: {
    id: string;
    question: string;
    allowsMultiple: boolean;
    closedAt: string | Date | null;
    options: RawPollOption[];
    votes: RawPollVote[];
  },
  currentUserId: string
): PollDTO {
  const uniqueVoters = new Set(poll.votes.map((v) => v.userId));
  const totalVotes = poll.votes.length;

  const sortedOptions = [...poll.options].sort((a, b) => a.position - b.position);
  const options: PollOptionDTO[] = sortedOptions.map((opt) => {
    const optVotes = poll.votes.filter((v) => v.optionId === opt.id);
    const voteCount = optVotes.length;
    const denominator = totalVotes > 0 ? totalVotes : 1;
    return {
      id: opt.id,
      label: opt.label,
      position: opt.position,
      voteCount,
      percentage: totalVotes === 0 ? 0 : Math.round((voteCount / denominator) * 100),
      votedByMe: optVotes.some((v) => v.userId === currentUserId),
      voterIds: optVotes.map((v) => v.userId),
      voterNames: optVotes
        .map((v) => v.userName)
        .filter((name): name is string => Boolean(name)),
    };
  });

  return {
    id: poll.id,
    question: poll.question,
    allowsMultiple: poll.allowsMultiple,
    totalVotes: uniqueVoters.size > 0 ? totalVotes : 0,
    closedAt: poll.closedAt ? new Date(poll.closedAt).toISOString() : null,
    options,
  };
}

export function groupReactions(
  reactions: Array<{ emoji: string; userId: string }>,
  currentUserId: string
): ReactionSummaryDTO[] {
  const map = new Map<string, Set<string>>();
  for (const r of reactions) {
    let set = map.get(r.emoji);
    if (!set) {
      set = new Set<string>();
      map.set(r.emoji, set);
    }
    set.add(r.userId);
  }

  return Array.from(map.entries()).map(([emoji, userSet]) => ({
    emoji,
    count: userSet.size,
    userIds: Array.from(userSet),
    reactedByMe: userSet.has(currentUserId),
  }));
}

const DECISION_KEYWORDS = [
  'decided',
  'confirmed',
  'final',
  'locked',
  'booked',
  'agreed',
  'meet at',
  'deadline',
  'tomorrow',
  'done',
  'let’s go',
  "let's go",
  'ready',
  'plan:',
];

export function buildCatchUpSummary(params: {
  conversationId: string;
  conversationTitle: string;
  sinceAt: string;
  unreadMessages: Array<{
    id: string;
    senderName: string;
    type: string;
    body: string;
    createdAt: string;
  }>;
  polls: Array<{
    pollId: string;
    messageId: string;
    question: string;
    options: Array<{ label: string; voteCount: number }>;
    totalVotes: number;
  }>;
  openTasks: TaskDTO[];
  generatedAt?: string;
}): CatchUpSummaryDTO {
  const highlights: CatchUpHighlightDTO[] = [];

  for (const msg of params.unreadMessages) {
    if (msg.type !== 'TEXT') continue;
    const trimmed = msg.body.trim();
    if (!trimmed) continue;

    const lower = trimmed.toLowerCase();
    let reason: CatchUpHighlightDTO['reason'] | null = null;

    if (DECISION_KEYWORDS.some((kw) => lower.includes(kw))) {
      reason = 'DECISION';
    } else if (trimmed.includes('?')) {
      reason = 'QUESTION';
    } else if (trimmed.includes('@') || trimmed.length >= 40) {
      reason = 'MENTION_OR_KEY';
    }

    if (reason) {
      highlights.push({
        messageId: msg.id,
        senderName: msg.senderName,
        body: trimmed.length > 160 ? `${trimmed.slice(0, 157)}...` : trimmed,
        createdAt: msg.createdAt,
        reason,
      });
    }
  }

  // Keep up to 6 most recent highlights
  const recentHighlights = highlights.slice(-6);

  const activePolls: CatchUpPollSummaryDTO[] = params.polls.map((poll) => {
    const sorted = [...poll.options].sort((a, b) => b.voteCount - a.voteCount);
    const top = sorted[0];
    return {
      pollId: poll.pollId,
      messageId: poll.messageId,
      question: poll.question,
      totalVotes: poll.totalVotes,
      leadingOption: top && top.voteCount > 0 ? top.label : null,
      leadingVotes: top ? top.voteCount : 0,
    };
  });

  return {
    conversationId: params.conversationId,
    conversationTitle: params.conversationTitle,
    unreadCount: params.unreadMessages.length,
    sinceAt: params.sinceAt,
    generatedAt: params.generatedAt ?? new Date().toISOString(),
    highlights: recentHighlights,
    activePolls,
    openTasks: params.openTasks,
  };
}
