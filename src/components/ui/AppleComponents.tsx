import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  View,
  ViewStyle,
} from 'react-native';
import { Colors, Radii, Typography } from '../../theme/tokens';

export function PrimaryButton({
  title,
  onPress,
  loading = false,
  disabled = false,
  style,
  testID,
}: {
  title: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  style?: ViewStyle;
  testID?: string;
}) {
  const isDisabled = disabled || loading;
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      disabled={isDisabled}
      style={({ pressed }) => [
        styles.primaryBtn,
        isDisabled && styles.disabledBtn,
        pressed && !isDisabled && styles.pressed,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={Colors.neutral} size="small" />
      ) : (
        <Text style={styles.primaryBtnText}>{title}</Text>
      )}
    </Pressable>
  );
}

export function SecondaryButton({
  title,
  onPress,
  disabled = false,
  style,
  destructive = false,
  testID,
}: {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  style?: ViewStyle;
  destructive?: boolean;
  testID?: string;
}) {
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.secondaryBtn,
        destructive && styles.destructiveSecondaryBtn,
        disabled && styles.disabledBtn,
        pressed && !disabled && styles.pressed,
        style,
      ]}
    >
      <Text
        style={[
          styles.secondaryBtnText,
          destructive && { color: Colors.error },
        ]}
      >
        {title}
      </Text>
    </Pressable>
  );
}

export function LinkButton({
  title,
  onPress,
  destructive = false,
}: {
  title: string;
  onPress: () => void;
  destructive?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.linkBtn, pressed && styles.pressed]}
    >
      <Text
        style={[
          styles.linkBtnText,
          destructive && { color: Colors.error },
        ]}
      >
        {title}
      </Text>
    </Pressable>
  );
}

export function Card({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: ViewStyle;
}) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function AppleInput(props: TextInputProps) {
  return (
    <TextInput
      placeholderTextColor={Colors.muted}
      {...props}
      style={[styles.input, props.style]}
    />
  );
}

export function Chip({
  label,
  selected = false,
  onPress,
}: {
  label: string;
  selected?: boolean;
  onPress?: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      style={({ pressed }) => [
        styles.chip,
        selected && styles.chipSelected,
        pressed && styles.pressed,
      ]}
    >
      <Text style={[styles.chipText, selected && styles.chipTextSelected]}>
        {label}
      </Text>
    </Pressable>
  );
}

export function Avatar({
  name,
  color = Colors.primary,
  size = 44,
  isOnline,
}: {
  name: string;
  color?: string;
  size?: number;
  isOnline?: boolean;
}) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');

  return (
    <View style={{ width: size, height: size, position: 'relative' }}>
      <View
        style={{
          width: size,
          height: size,
          borderRadius: Radii.full,
          backgroundColor: color,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Text
          style={{
            color: Colors.neutral,
            fontWeight: '600',
            fontSize: Math.round(size * 0.38),
          }}
        >
          {initials || '?'}
        </Text>
      </View>
      {isOnline ? (
        <View
          style={{
            position: 'absolute',
            right: 0,
            bottom: 0,
            width: Math.max(10, Math.round(size * 0.27)),
            height: Math.max(10, Math.round(size * 0.27)),
            borderRadius: Radii.full,
            backgroundColor: Colors.success,
            borderWidth: 2,
            borderColor: Colors.neutral,
          }}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  primaryBtn: {
    backgroundColor: Colors.primary,
    borderRadius: Radii.full,
    height: 44,
    paddingHorizontal: 21,
    paddingVertical: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: {
    color: Colors.neutral,
    fontFamily: Typography.labelLg.fontFamily,
    fontSize: Typography.labelLg.fontSize,
    fontWeight: '500',
  },
  secondaryBtn: {
    backgroundColor: 'transparent',
    borderColor: Colors.secondary,
    borderWidth: 1,
    borderRadius: Radii.full,
    height: 44,
    paddingHorizontal: 21,
    paddingVertical: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  destructiveSecondaryBtn: {
    borderColor: Colors.error,
  },
  secondaryBtnText: {
    color: Colors.secondary,
    fontFamily: Typography.labelLg.fontFamily,
    fontSize: Typography.labelLg.fontSize,
    fontWeight: '500',
  },
  linkBtn: {
    paddingVertical: 0,
    paddingHorizontal: 0,
  },
  linkBtnText: {
    color: Colors.secondary,
    fontFamily: Typography.labelLg.fontFamily,
    fontSize: Typography.labelLg.fontSize,
    fontWeight: '400',
  },
  disabledBtn: {
    opacity: 0.5,
  },
  pressed: {
    opacity: 0.78,
  },
  card: {
    backgroundColor: Colors.surface,
    borderColor: Colors.border,
    borderWidth: 1,
    borderRadius: Radii.md,
    padding: 16,
  },
  input: {
    backgroundColor: Colors.surface,
    color: Colors.onSurface,
    borderColor: Colors.border,
    borderWidth: 1,
    borderRadius: Radii.sm,
    padding: 12,
    fontSize: 16,
  },
  chip: {
    backgroundColor: Colors.surface,
    borderColor: Colors.border,
    borderWidth: 1,
    borderRadius: Radii.full,
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  chipSelected: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  chipText: {
    color: Colors.onSurface,
    fontSize: 13,
    fontWeight: '500',
  },
  chipTextSelected: {
    color: Colors.neutral,
  },
});
