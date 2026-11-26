import { Ionicons } from '@expo/vector-icons';
import type { PollDTO } from '@loopin/shared';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Colors, Radii } from '../../theme/tokens';

export function PollCard({
  poll,
  currentUserId,
  onVote,
}: {
  poll: PollDTO;
  currentUserId: string;
  onVote: (optionId: string) => void;
}) {
  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <Ionicons name="bar-chart-outline" size={16} color={Colors.primary} />
        <Text style={styles.overline}>
          {poll.allowsMultiple ? 'Multi-choice poll' : 'Poll'}
        </Text>
      </View>

      <Text style={styles.question}>{poll.question}</Text>

      <View style={styles.optionsList}>
        {poll.options.map((opt) => {
          const votedByMe = opt.voterIds
            ? opt.voterIds.includes(currentUserId)
            : opt.votedByMe;

          return (
            <Pressable
              key={opt.id}
              onPress={() => onVote(opt.id)}
              style={({ pressed }) => [
                styles.optionRow,
                votedByMe && styles.optionRowSelected,
                pressed && { opacity: 0.8 },
              ]}
            >
              <View
                style={[
                  styles.progressFill,
                  {
                    width: `${opt.percentage}%`,
                    backgroundColor: votedByMe
                      ? Colors.primarySoft
                      : Colors.surfaceSubtle,
                  },
                ]}
              />
              <View style={styles.optionContent}>
                <View style={styles.optionLeft}>
                  <Ionicons
                    name={votedByMe ? 'checkmark-circle' : 'ellipse-outline'}
                    size={18}
                    color={votedByMe ? Colors.primary : Colors.muted}
                  />
                  <Text
                    style={[
                      styles.optionLabel,
                      votedByMe && styles.optionLabelSelected,
                    ]}
                  >
                    {opt.label}
                  </Text>
                </View>
                <Text style={styles.optionStats}>
                  {opt.voteCount} ({opt.percentage}%)
                </Text>
              </View>
            </Pressable>
          );
        })}
      </View>

      <Text style={styles.footer}>
        {poll.totalVotes} {poll.totalVotes === 1 ? 'vote' : 'votes'} • Tap an option to vote
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.surface,
    borderColor: Colors.border,
    borderWidth: 1,
    borderRadius: Radii.md,
    padding: 14,
    width: 280,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 6,
  },
  overline: {
    color: Colors.primary,
    fontSize: 12,
    fontWeight: '600',
  },
  question: {
    color: Colors.text,
    fontSize: 16,
    fontWeight: '600',
    lineHeight: 22,
    marginBottom: 12,
  },
  optionsList: {
    gap: 8,
  },
  optionRow: {
    borderColor: Colors.border,
    borderWidth: 1,
    borderRadius: Radii.sm,
    overflow: 'hidden',
    position: 'relative',
    backgroundColor: Colors.surface,
  },
  optionRowSelected: {
    borderColor: Colors.primary,
  },
  progressFill: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
  },
  optionContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    paddingHorizontal: 10,
    gap: 8,
  },
  optionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  optionLabel: {
    color: Colors.text,
    fontSize: 14,
    flex: 1,
  },
  optionLabelSelected: {
    fontWeight: '600',
    color: Colors.primary,
  },
  optionStats: {
    color: Colors.muted,
    fontSize: 12,
    fontWeight: '500',
  },
  footer: {
    color: Colors.muted,
    fontSize: 12,
    marginTop: 10,
  },
});
