import { Ionicons } from '@expo/vector-icons';
import type { CatchUpSummaryDTO } from '@loopin/shared';
import React from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Colors, Radii, Spacing } from '../../theme/tokens';
import { Card, PrimaryButton } from '../ui/AppleComponents';

const REASON_LABELS: Record<string, string> = {
  DECISION: 'Decision / Plan',
  QUESTION: 'Question',
  MENTION_OR_KEY: 'Key update',
};

export function CatchUpModal({
  visible,
  loading,
  summary,
  onClose,
}: {
  visible: boolean;
  loading: boolean;
  summary: CatchUpSummaryDTO | null;
  onClose: () => void;
}) {
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={styles.container}>
        <View style={styles.header}>
          <View>
            <Text style={styles.title}>Catch up</Text>
            <Text style={styles.subtitle}>
              {summary
                ? `${summary.conversationTitle} • ${summary.unreadCount} unread`
                : 'Summarizing recent activity'}
            </Text>
          </View>
          <Pressable onPress={onClose} hitSlop={12}>
            <Ionicons name="close" size={24} color={Colors.text} />
          </Pressable>
        </View>

        {loading ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator color={Colors.primary} size="large" />
            <Text style={styles.loadingText}>Analyzing decisions, polls, and tasks...</Text>
          </View>
        ) : summary ? (
          <ScrollView contentContainerStyle={styles.scroll}>
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Key highlights</Text>
              {summary.highlights.length === 0 ? (
                <Card>
                  <Text style={styles.emptyText}>
                    No key decisions or unanswered questions found in recent messages.
                  </Text>
                </Card>
              ) : (
                summary.highlights.map((h) => (
                  <Card key={h.messageId} style={styles.itemCard}>
                    <View style={styles.badgeRow}>
                      <Text style={styles.reasonBadge}>
                        {REASON_LABELS[h.reason] || 'Highlight'}
                      </Text>
                      <Text style={styles.authorText}>{h.senderName}</Text>
                    </View>
                    <Text style={styles.itemBody}>{h.body}</Text>
                  </Card>
                ))
              )}
            </View>

            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Active polls</Text>
              {summary.activePolls.length === 0 ? (
                <Card>
                  <Text style={styles.emptyText}>No active polls in this chat.</Text>
                </Card>
              ) : (
                summary.activePolls.map((p) => (
                  <Card key={p.pollId} style={styles.itemCard}>
                    <Text style={styles.itemTitle}>{p.question}</Text>
                    <Text style={styles.itemMeta}>
                      {p.totalVotes} {p.totalVotes === 1 ? 'vote' : 'votes'}
                      {p.leadingOption
                        ? ` • Leading: ${p.leadingOption} (${p.leadingVotes})`
                        : ' • No votes yet'}
                    </Text>
                  </Card>
                ))
              )}
            </View>

            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Open tasks</Text>
              {summary.openTasks.length === 0 ? (
                <Card>
                  <Text style={styles.emptyText}>All tasks are completed.</Text>
                </Card>
              ) : (
                summary.openTasks.map((t) => (
                  <Card key={t.id} style={styles.itemCard}>
                    <View style={styles.taskRow}>
                      <Text style={styles.itemTitle}>{t.title}</Text>
                      <Text style={styles.taskStatus}>
                        {t.status === 'IN_PROGRESS' ? 'In progress' : 'Open'}
                      </Text>
                    </View>
                    <Text style={styles.itemMeta}>
                      {t.assignee ? `Assigned to ${t.assignee.name}` : 'Unassigned'}
                    </Text>
                  </Card>
                ))
              )}
            </View>
          </ScrollView>
        ) : null}

        <View style={styles.footer}>
          <PrimaryButton title="Done" onPress={onClose} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.gutter,
    paddingTop: 24,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  title: {
    fontSize: 24,
    fontWeight: '600',
    color: Colors.text,
  },
  subtitle: {
    fontSize: 14,
    color: Colors.muted,
    marginTop: 2,
  },
  loadingBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  loadingText: {
    color: Colors.muted,
    fontSize: 15,
  },
  scroll: {
    padding: Spacing.gutter,
    gap: 24,
  },
  section: {
    gap: 10,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.text,
  },
  itemCard: {
    gap: 6,
  },
  badgeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  reasonBadge: {
    color: Colors.primary,
    fontSize: 12,
    fontWeight: '600',
  },
  authorText: {
    color: Colors.muted,
    fontSize: 12,
  },
  itemBody: {
    color: Colors.text,
    fontSize: 15,
    lineHeight: 21,
  },
  itemTitle: {
    color: Colors.text,
    fontSize: 15,
    fontWeight: '600',
    flex: 1,
  },
  itemMeta: {
    color: Colors.muted,
    fontSize: 13,
  },
  taskRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  taskStatus: {
    color: Colors.primary,
    fontSize: 12,
    fontWeight: '600',
  },
  emptyText: {
    color: Colors.muted,
    fontSize: 14,
  },
  footer: {
    padding: Spacing.gutter,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
});
