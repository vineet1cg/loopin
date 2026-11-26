import { fireEvent, render } from '@testing-library/react-native';
import React from 'react';
import { MessageBubble } from '../components/chat/MessageBubble';
import { PollCard } from '../components/chat/PollCard';
import { TaskCard } from '../components/chat/TaskCard';
import { normalizeBaseUrl, resolveMediaUrl } from '../lib/config';

const sampleUser = {
  id: 'u1',
  name: 'Alice Sharma',
  email: 'alice@loopin.app',
  avatarColor: '#0071E3',
  avatarUrl: null,
  bio: null,
  lastSeenAt: '2026-11-26T00:00:00.000Z',
};

describe('LoopIn mobile components & helpers', () => {
  test('PollCard renders options and triggers onVote when tapped', async () => {
    const onVote = jest.fn();
    const { getByText } = await render(
      <PollCard
        currentUserId="u1"
        onVote={onVote}
        poll={{
          id: 'p1',
          question: 'Pick a release day',
          allowsMultiple: false,
          totalVotes: 2,
          closedAt: null,
          options: [
            {
              id: 'opt_1',
              label: 'Friday',
              position: 0,
              voteCount: 2,
              percentage: 100,
              votedByMe: true,
              voterIds: ['u1', 'u2'],
              voterNames: ['Alice Sharma', 'Bob Verma'],
            },
            {
              id: 'opt_2',
              label: 'Monday',
              position: 1,
              voteCount: 0,
              percentage: 0,
              votedByMe: false,
              voterIds: [],
              voterNames: [],
            },
          ],
        }}
      />
    );

    expect(getByText('Pick a release day')).toBeTruthy();
    expect(getByText('2 (100%)')).toBeTruthy();
    fireEvent.press(getByText('Monday'));
    expect(onVote).toHaveBeenCalledWith('opt_2');
  });

  test('TaskCard cycles OPEN -> IN_PROGRESS on status tap', async () => {
    const onCycle = jest.fn();
    const { getByText } = await render(
      <TaskCard
        onCycleStatus={onCycle}
        task={{
          id: 't1',
          conversationId: 'c1',
          sourceMessageId: null,
          messageId: 'm1',
          title: 'Build Android APK via EAS',
          description: null,
          status: 'OPEN',
          createdById: 'u1',
          assigneeId: 'u1',
          assignee: sampleUser,
          dueAt: null,
          createdAt: '2026-11-26T00:00:00.000Z',
          updatedAt: '2026-11-26T00:00:00.000Z',
        }}
      />
    );

    expect(getByText('Build Android APK via EAS')).toBeTruthy();
    expect(getByText('Assigned to Alice Sharma')).toBeTruthy();
    fireEvent.press(getByText('Open'));
    expect(onCycle).toHaveBeenCalledWith('t1', 'IN_PROGRESS');
  });

  test('MessageBubble shows Pending status for offline outbox messages and toggles reactions', async () => {
    const onToggleReaction = jest.fn();
    const { getByText } = await render(
      <MessageBubble
        currentUserId="u1"
        apiBaseUrl="https://loopin-api.onrender.com"
        isGroup
        isReadByOthers={false}
        onLongPress={jest.fn()}
        onVotePoll={jest.fn()}
        onCycleTaskStatus={jest.fn()}
        onToggleReaction={onToggleReaction}
        onOpenImage={jest.fn()}
        message={{
          id: 'tmp_1',
          conversationId: 'c1',
          senderId: 'u1',
          sender: sampleUser,
          clientTempId: 'tmp_1',
          type: 'TEXT',
          body: 'Queued offline message',
          mediaUrl: null,
          mediaMimeType: null,
          mediaDurationMs: null,
          replyToId: null,
          replyTo: null,
          reactions: [{ emoji: '👍', count: 1, userIds: ['u2'], reactedByMe: false }],
          poll: null,
          task: null,
          editedAt: null,
          deletedAt: null,
          createdAt: '2026-11-26T00:00:00.000Z',
          localStatus: 'PENDING',
        }}
      />
    );

    expect(getByText('Queued offline message')).toBeTruthy();
    expect(getByText('Pending')).toBeTruthy();
    fireEvent.press(getByText('👍 1'));
    expect(onToggleReaction).toHaveBeenCalledWith('tmp_1', '👍');
  });

  test('config URL helpers normalize base URL and resolve media paths', () => {
    expect(normalizeBaseUrl('https://loopin-api.onrender.com///')).toBe(
      'https://loopin-api.onrender.com'
    );
    expect(normalizeBaseUrl('loopin-api.onrender.com')).toBe(
      'https://loopin-api.onrender.com'
    );
    expect(
      resolveMediaUrl('https://loopin-api.onrender.com/', '/uploads/pic.jpg')
    ).toBe('https://loopin-api.onrender.com/uploads/pic.jpg');
  });
});
