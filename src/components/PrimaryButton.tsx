import React from 'react';
import { Pressable, Text, StyleSheet, View, ActivityIndicator } from 'react-native';
import { theme } from '../theme';

type Variant = 'primary' | 'ghost' | 'danger';

type Props = {
  title: string;
  onPress: () => void;
  variant?: Variant;
  busy?: boolean;
  disabled?: boolean;
};

export default function PrimaryButton({ title, onPress, variant = 'primary', busy, disabled }: Props) {
  const isDisabled = disabled || busy;
  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      android_ripple={{ color: 'rgba(255,255,255,0.08)' }}
      style={({ pressed }) => [
        styles.base,
        styles[variant],
        isDisabled && styles.disabled,
        pressed && !isDisabled && styles.pressed,
      ]}
    >
      <View style={styles.row}>
        {busy ? (
          <ActivityIndicator size="small" color={theme.colors.bg} style={{ marginRight: 8 }} />
        ) : null}
        <Text style={[styles.text, variant === 'ghost' && styles.textGhost]}>{title}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    paddingVertical: 14,
    paddingHorizontal: 24,
    borderRadius: theme.radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 160,
  },
  primary: { backgroundColor: theme.colors.accent },
  ghost: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  danger: { backgroundColor: theme.colors.danger },
  pressed: { opacity: 0.85 },
  disabled: { opacity: 0.4 },
  row: { flexDirection: 'row', alignItems: 'center' },
  text: { color: theme.colors.bg, fontWeight: '700', fontSize: 16 },
  textGhost: { color: theme.colors.text },
});
