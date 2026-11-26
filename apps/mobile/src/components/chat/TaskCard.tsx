import { Ionicons } from '@expo/vector-icons';
import type { TaskDTO, TaskStatus } from '@loopin/shared';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Colors, Radii } from '../../theme/tokens';

const STATUS_META: Record<
  TaskStatus,
  { label: string; color: string; bg: string; next: TaskStatus }
> = {
  OPEN: {
    label: 'Open',
    color: Colors.muted,
    bg: Colors.surfaceSubtle,
    next: 'IN_PROGRESS',
  },
  IN_PROGRESS: {
    label: 'In progress',
    color: Colors.primary,
    bg: Colors.primarySoft,
    next: 'DONE',
  },
  DONE: {
    label: 'Done',
    color: Colors.success,
    bg: Colors.successSoft,
    next: 'OPEN',
  },
};

export function TaskCard({
  task,
  onCycleStatus,
  fullWidth = false,
}: {
  task: TaskDTO;
  onCycleStatus: (taskId: string, nextStatus: TaskStatus) => void;
  fullWidth?: boolean;
}) {
  const meta = STATUS_META[task.status];

  return (
    <View style={[styles.card, fullWidth && styles.cardFullWidth]}>
      <View style={styles.topRow}>
        <View style={styles.labelRow}>
          <Ionicons name="checkbox-outline" size={16} color={Colors.primary} />
          <Text style={styles.overline}>Action task</Text>
        </View>

        <Pressable
          onPress={() => onCycleStatus(task.id, meta.next)}
          style={({ pressed }) => [
            styles.statusPill,
            { backgroundColor: meta.bg },
            pressed && { opacity: 0.75 },
          ]}
        >
          <Text style={[styles.statusText, { color: meta.color }]}>{meta.label}</Text>
        </Pressable>
      </View>

      <Text
        style={[
          styles.title,
          task.status === 'DONE' && styles.titleDone,
        ]}
      >
        {task.title}
      </Text>

      {task.description ? (
        <Text style={styles.desc} numberOfLines={2}>
          {task.description}
        </Text>
      ) : null}

      <View style={styles.metaRow}>
        <Text style={styles.metaText}>
          {task.assignee ? `Assigned to ${task.assignee.name}` : 'Unassigned'}
        </Text>
        <Text style={styles.tapHint}>Tap status to update</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.surface,
    borderColor: Colors.border,
    borderWidth: 1,
    borderRadius: Radii.md,
    padding: 16,
    width: 280,
  },
  cardFullWidth: {
    width: '100%',
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  overline: {
    color: Colors.primary,
    fontSize: 12,
    fontWeight: '600',
  },
  statusPill: {
    borderRadius: Radii.full,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
  },
  title: {
    color: Colors.text,
    fontSize: 15,
    fontWeight: '600',
    lineHeight: 21,
  },
  titleDone: {
    textDecorationLine: 'line-through',
    color: Colors.muted,
  },
  desc: {
    color: Colors.muted,
    fontSize: 13,
    marginTop: 4,
    lineHeight: 18,
  },
  metaRow: {
    marginTop: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  metaText: {
    color: Colors.muted,
    fontSize: 12,
  },
  tapHint: {
    color: Colors.secondary,
    fontSize: 11,
    fontWeight: '500',
  },
});
