import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { theme } from '../theme';

type Props = {
  collected: number;
  target: number;
  lastLatencyMs?: number | null;
};

export default function ScanProgress({ collected, target, lastLatencyMs }: Props) {
  const pct = Math.min(1, collected / target);
  return (
    <View style={styles.wrap}>
      <View style={styles.headerRow}>
        <Text style={styles.label}>
          Captured <Text style={styles.value}>{collected}</Text> of {target}
        </Text>
        {lastLatencyMs != null ? (
          <Text style={styles.latency}>{lastLatencyMs} ms</Text>
        ) : null}
      </View>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${pct * 100}%` }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: theme.colors.overlay,
    borderRadius: theme.radius.md,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  label: { color: theme.colors.text, fontWeight: '600', fontSize: 14 },
  value: { color: theme.colors.accent },
  latency: { color: theme.colors.textMuted, fontSize: 12, fontFamily: 'monospace' },
  track: {
    height: 6,
    borderRadius: 3,
    backgroundColor: theme.colors.surface,
    overflow: 'hidden',
  },
  fill: { height: '100%', backgroundColor: theme.colors.accent },
});
