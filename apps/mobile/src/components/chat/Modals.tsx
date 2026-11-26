import { Ionicons } from '@expo/vector-icons';
import type { ConversationMemberDTO, TaskDTO, TaskStatus } from '@loopin/shared';
import React, { useEffect, useState } from 'react';
import {
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { Colors, Radii, Spacing } from '../../theme/tokens';
import {
  AppleInput,
  Card,
  Chip,
  PrimaryButton,
  SecondaryButton,
} from '../ui/AppleComponents';
import { TaskCard } from './TaskCard';

export function CreatePollModal({
  visible,
  onClose,
  onSubmit,
}: {
  visible: boolean;
  onClose: () => void;
  onSubmit: (payload: {
    question: string;
    options: string[];
    allowsMultiple: boolean;
  }) => Promise<void>;
}) {
  const [question, setQuestion] = useState('');
  const [options, setOptions] = useState(['', '']);
  const [allowsMultiple, setAllowsMultiple] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (visible) {
      setQuestion('');
      setOptions(['', '']);
      setAllowsMultiple(false);
      setError('');
    }
  }, [visible]);

  const handleSubmit = async () => {
    const cleanOptions = options.map((o) => o.trim()).filter(Boolean);
    if (question.trim().length < 2) {
      setError('Enter a poll question');
      return;
    }
    if (cleanOptions.length < 2) {
      setError('Provide at least two non-empty options');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      await onSubmit({
        question: question.trim(),
        options: cleanOptions,
        allowsMultiple,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create poll');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={styles.modalContainer}>
        <View style={styles.modalHeader}>
          <Text style={styles.modalTitle}>Create poll</Text>
          <Pressable onPress={onClose} hitSlop={12}>
            <Ionicons name="close" size={24} color={Colors.text} />
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={styles.modalBody}>
          {error ? <Text style={styles.errorText}>{error}</Text> : null}

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Question</Text>
            <AppleInput
              placeholder="Ask your group a question..."
              value={question}
              onChangeText={setQuestion}
            />
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Options</Text>
            {options.map((opt, idx) => (
              <View key={idx} style={styles.optionInputRow}>
                <AppleInput
                  style={{ flex: 1 }}
                  placeholder={`Option ${idx + 1}`}
                  value={opt}
                  onChangeText={(txt) => {
                    const next = [...options];
                    next[idx] = txt;
                    setOptions(next);
                  }}
                />
                {options.length > 2 ? (
                  <Pressable
                    onPress={() => setOptions(options.filter((_, i) => i !== idx))}
                    hitSlop={8}
                  >
                    <Ionicons name="remove-circle-outline" size={22} color={Colors.error} />
                  </Pressable>
                ) : null}
              </View>
            ))}

            {options.length < 8 ? (
              <SecondaryButton
                title="Add option"
                onPress={() => setOptions([...options, ''])}
              />
            ) : null}
          </View>

          <View style={styles.switchRow}>
            <Text style={styles.label}>Allow multiple answers</Text>
            <Switch
              value={allowsMultiple}
              onValueChange={setAllowsMultiple}
              trackColor={{ false: Colors.border, true: Colors.primary }}
            />
          </View>
        </ScrollView>

        <View style={styles.modalFooter}>
          <PrimaryButton title="Send poll" loading={submitting} onPress={handleSubmit} />
        </View>
      </View>
    </Modal>
  );
}

export function CreateTaskModal({
  visible,
  initialTitle,
  members,
  onClose,
  onSubmit,
}: {
  visible: boolean;
  initialTitle?: string;
  members: ConversationMemberDTO[];
  onClose: () => void;
  onSubmit: (payload: {
    title: string;
    description?: string;
    assigneeId?: string | null;
  }) => Promise<void>;
}) {
  const [title, setTitle] = useState(initialTitle || '');
  const [description, setDescription] = useState('');
  const [assigneeId, setAssigneeId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (visible) {
      setTitle(initialTitle || '');
      setDescription('');
      setAssigneeId(null);
      setError('');
    }
  }, [visible, initialTitle]);

  const handleSubmit = async () => {
    if (title.trim().length < 2) {
      setError('Task title must be at least 2 characters');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      await onSubmit({
        title: title.trim(),
        description: description.trim() || undefined,
        assigneeId,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create task');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={styles.modalContainer}>
        <View style={styles.modalHeader}>
          <Text style={styles.modalTitle}>New task</Text>
          <Pressable onPress={onClose} hitSlop={12}>
            <Ionicons name="close" size={24} color={Colors.text} />
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={styles.modalBody}>
          {error ? <Text style={styles.errorText}>{error}</Text> : null}

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Title</Text>
            <AppleInput
              placeholder="What needs to get done?"
              value={title}
              onChangeText={setTitle}
            />
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Notes (optional)</Text>
            <AppleInput
              placeholder="Context or acceptance details"
              value={description}
              onChangeText={setDescription}
              multiline
              style={{ minHeight: 80, textAlignVertical: 'top' }}
            />
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Assign to</Text>
            <View style={styles.chipWrap}>
              <Chip
                label="Unassigned"
                selected={assigneeId === null}
                onPress={() => setAssigneeId(null)}
              />
              {members.map((m) => (
                <Chip
                  key={m.userId}
                  label={m.user.name}
                  selected={assigneeId === m.userId}
                  onPress={() => setAssigneeId(m.userId)}
                />
              ))}
            </View>
          </View>
        </ScrollView>

        <View style={styles.modalFooter}>
          <PrimaryButton title="Create task" loading={submitting} onPress={handleSubmit} />
        </View>
      </View>
    </Modal>
  );
}

export function ConversationTasksModal({
  visible,
  tasks,
  onClose,
  onCycleStatus,
  onNewTask,
}: {
  visible: boolean;
  tasks: TaskDTO[];
  onClose: () => void;
  onCycleStatus: (taskId: string, nextStatus: TaskStatus) => void;
  onNewTask: () => void;
}) {
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={styles.modalContainer}>
        <View style={styles.modalHeader}>
          <Text style={styles.modalTitle}>Chat tasks</Text>
          <Pressable onPress={onClose} hitSlop={12}>
            <Ionicons name="close" size={24} color={Colors.text} />
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={styles.modalBody}>
          {tasks.length === 0 ? (
            <Card>
              <Text style={styles.emptyMsg}>
                No tasks in this conversation yet. Long-press any message to turn it into a task.
              </Text>
            </Card>
          ) : (
            tasks.map((t) => (
              <TaskCard
                key={t.id}
                task={t}
                fullWidth
                onCycleStatus={onCycleStatus}
              />
            ))
          )}
        </ScrollView>

        <View style={styles.modalFooter}>
          <PrimaryButton title="Add task" onPress={onNewTask} />
        </View>
      </View>
    </Modal>
  );
}

export function ImagePreviewModal({
  uri,
  onClose,
}: {
  uri: string | null;
  onClose: () => void;
}) {
  return (
    <Modal visible={Boolean(uri)} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.imageOverlay}>
        <Pressable style={styles.imageCloseBtn} onPress={onClose}>
          <Ionicons name="close" size={28} color="#FFFFFF" />
        </Pressable>
        {uri ? (
          <Image source={{ uri }} style={styles.fullImage} resizeMode="contain" />
        ) : null}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalContainer: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.gutter,
    paddingTop: 24,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  modalTitle: {
    fontSize: 22,
    fontWeight: '600',
    color: Colors.text,
  },
  modalBody: {
    padding: Spacing.gutter,
    gap: 18,
  },
  modalFooter: {
    padding: Spacing.gutter,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  fieldGroup: {
    gap: 8,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.text,
  },
  optionInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  errorText: {
    color: Colors.error,
    fontSize: 14,
  },
  emptyMsg: {
    color: Colors.muted,
    fontSize: 15,
    lineHeight: 21,
  },
  imageOverlay: {
    flex: 1,
    backgroundColor: 'rgba(29,29,31,0.95)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  imageCloseBtn: {
    position: 'absolute',
    top: 52,
    right: 20,
    zIndex: 10,
    padding: 8,
  },
  fullImage: {
    width: '94%',
    height: '80%',
  },
});
