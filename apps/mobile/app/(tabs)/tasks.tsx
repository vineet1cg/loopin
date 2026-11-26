import type { TaskDTO, TaskStatus } from '@loopin/shared';
import { useFocusEffect } from 'expo-router';
import React, { useCallback, useState } from 'react';
import {
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { TaskCard } from '../../src/components/chat/TaskCard';
import { Card, Chip } from '../../src/components/ui/AppleComponents';
import { api } from '../../src/lib/api';
import { Colors, Spacing } from '../../src/theme/tokens';

const FILTERS: Array<{ label: string; value?: TaskStatus }> = [
  { label: 'All', value: undefined },
  { label: 'Open', value: 'OPEN' },
  { label: 'In progress', value: 'IN_PROGRESS' },
  { label: 'Done', value: 'DONE' },
];

export default function TasksScreen() {
  const [tasks, setTasks] = useState<TaskDTO[]>([]);
  const [filter, setFilter] = useState<TaskStatus | undefined>(undefined);
  const [refreshing, setRefreshing] = useState(false);

  const loadTasks = useCallback(async () => {
    try {
      const res = await api.listAllTasks(filter);
      setTasks(res.tasks);
    } catch {
      // Ignore offline fetch failure
    }
  }, [filter]);

  useFocusEffect(
    useCallback(() => {
      void loadTasks();
    }, [loadTasks])
  );

  const handleCycleStatus = async (taskId: string, nextStatus: TaskStatus) => {
    setTasks((prev) =>
      prev.map((t) => (t.id === taskId ? { ...t, status: nextStatus } : t))
    );
    try {
      const res = await api.updateTask(taskId, { status: nextStatus });
      setTasks((prev) => prev.map((t) => (t.id === taskId ? res.task : t)));
    } catch {
      void loadTasks();
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadTasks();
    setRefreshing(false);
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.title}>Tasks</Text>
        <Text style={styles.subtitle}>
          Action items turned from messages across your chats.
        </Text>
      </View>

      <View style={styles.filterRow}>
        {FILTERS.map((f) => (
          <Chip
            key={f.label}
            label={f.label}
            selected={filter === f.value}
            onPress={() => setFilter(f.value)}
          />
        ))}
      </View>

      <FlatList
        data={tasks}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={Colors.primary}
          />
        }
        ListEmptyComponent={
          <Card>
            <Text style={styles.emptyText}>
              No tasks match this filter. Long-press any chat message to create one.
            </Text>
          </Card>
        }
        renderItem={({ item }) => (
          <TaskCard task={item} fullWidth onCycleStatus={handleCycleStatus} />
        )}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  header: {
    paddingHorizontal: Spacing.gutter,
    paddingTop: 12,
    paddingBottom: 12,
    gap: 4,
  },
  title: {
    fontSize: 33,
    fontWeight: '600',
    color: Colors.text,
  },
  subtitle: {
    fontSize: 14,
    color: Colors.muted,
  },
  filterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingHorizontal: Spacing.gutter,
    paddingBottom: 14,
  },
  listContent: {
    paddingHorizontal: Spacing.gutter,
    paddingBottom: 28,
    gap: 12,
  },
  cardWrap: {
    alignItems: 'center',
  },
  emptyText: {
    color: Colors.muted,
    fontSize: 14,
    lineHeight: 20,
  },
});
