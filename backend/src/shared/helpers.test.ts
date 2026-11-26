import {
  buildCatchUpSummary,
  computePollDTO,
  CreateConversationSchema,
  groupReactions,
  SendMessageSchema,
} from './index';

describe('LoopIn backend shared helpers & schemas', () => {
  test('computePollDTO calculates percentages and votedByMe accurately', () => {
    const dto = computePollDTO(
      {
        id: 'poll_1',
        question: 'Where should we meet?',
        allowsMultiple: false,
        closedAt: null,
        options: [
          { id: 'opt_b', label: 'Library', position: 1 },
          { id: 'opt_a', label: 'Cafe', position: 0 },
        ],
        votes: [
          { optionId: 'opt_a', userId: 'u1', userName: 'Alice' },
          { optionId: 'opt_a', userId: 'u2', userName: 'Bob' },
          { optionId: 'opt_b', userId: 'u3', userName: 'Charlie' },
        ],
      },
      'u2'
    );

    expect(dto.totalVotes).toBe(3);
    expect(dto.options[0].id).toBe('opt_a');
    expect(dto.options[0].voteCount).toBe(2);
    expect(dto.options[0].percentage).toBe(67);
    expect(dto.options[0].votedByMe).toBe(true);
    expect(dto.options[1].voteCount).toBe(1);
    expect(dto.options[1].votedByMe).toBe(false);
  });

  test('computePollDTO handles zero votes without NaN', () => {
    const dto = computePollDTO(
      {
        id: 'poll_empty',
        question: 'Empty?',
        allowsMultiple: true,
        closedAt: null,
        options: [
          { id: 'o1', label: 'Yes', position: 0 },
          { id: 'o2', label: 'No', position: 1 },
        ],
        votes: [],
      },
      'u1'
    );

    expect(dto.totalVotes).toBe(0);
    expect(dto.options[0].percentage).toBe(0);
    expect(dto.options[1].percentage).toBe(0);
  });

  test('groupReactions aggregates counts and reactedByMe', () => {
    const summary = groupReactions(
      [
        { emoji: '👍', userId: 'u1' },
        { emoji: '👍', userId: 'u2' },
        { emoji: '🔥', userId: 'u2' },
      ],
      'u2'
    );

    expect(summary).toHaveLength(2);
    expect(summary.find((r) => r.emoji === '👍')).toEqual({
      emoji: '👍',
      count: 2,
      userIds: ['u1', 'u2'],
      reactedByMe: true,
    });
  });

  test('buildCatchUpSummary extracts decisions, questions, polls, and open tasks', () => {
    const summary = buildCatchUpSummary({
      conversationId: 'conv_1',
      conversationTitle: 'Capstone Team',
      sinceAt: '2026-11-26T00:00:00.000Z',
      generatedAt: '2026-11-26T08:00:00.000Z',
      unreadMessages: [
        {
          id: 'm1',
          senderName: 'Alice',
          type: 'TEXT',
          body: 'hi',
          createdAt: '2026-11-26T01:00:00.000Z',
        },
        {
          id: 'm2',
          senderName: 'Bob',
          type: 'TEXT',
          body: 'Confirmed: demo is locked for Friday 4 PM',
          createdAt: '2026-11-26T02:00:00.000Z',
        },
        {
          id: 'm3',
          senderName: 'Charlie',
          type: 'TEXT',
          body: 'Are we deploying the API on Render today?',
          createdAt: '2026-11-26T03:00:00.000Z',
        },
      ],
      polls: [
        {
          pollId: 'p1',
          messageId: 'm4',
          question: 'Presentation order?',
          options: [
            { label: 'Architecture first', voteCount: 2 },
            { label: 'Live demo first', voteCount: 1 },
          ],
          totalVotes: 3,
        },
      ],
      openTasks: [],
    });

    expect(summary.unreadCount).toBe(3);
    expect(summary.highlights).toHaveLength(2);
    expect(summary.highlights[0].reason).toBe('DECISION');
    expect(summary.highlights[1].reason).toBe('QUESTION');
    expect(summary.activePolls[0].leadingOption).toBe('Architecture first');
  });

  test('SendMessageSchema rejects empty TEXT and requires mediaUrl for IMAGE', () => {
    expect(SendMessageSchema.safeParse({ type: 'TEXT', body: '   ' }).success).toBe(false);
    expect(SendMessageSchema.safeParse({ type: 'IMAGE', body: 'pic' }).success).toBe(false);
    expect(
      SendMessageSchema.safeParse({ type: 'IMAGE', body: '', mediaUrl: '/uploads/a.jpg' }).success
    ).toBe(true);
  });

  test('CreateConversationSchema validates GROUP title and DIRECT recipient count', () => {
    expect(
      CreateConversationSchema.safeParse({ type: 'GROUP', memberIds: ['u2'] }).success
    ).toBe(false);
    expect(
      CreateConversationSchema.safeParse({
        type: 'DIRECT',
        memberIds: ['u2', 'u3'],
      }).success
    ).toBe(false);
    expect(
      CreateConversationSchema.safeParse({
        type: 'GROUP',
        title: 'Study Group',
        memberIds: ['u2', 'u3'],
      }).success
    ).toBe(true);
  });
});
