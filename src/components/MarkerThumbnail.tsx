import React from 'react';
import { View, Image, Text, StyleSheet } from 'react-native';
import type { DetectedMarker } from '../types';
import { theme } from '../theme';

type Props = {
  marker: DetectedMarker;
  index: number;
  size?: number;
};

export default function MarkerThumbnail({ marker, index, size = 150 }: Props) {
  return (
    <View style={[styles.card, { width: size + 16 }]}>
      <Image
        source={{ uri: marker.base64 }}
        style={{ width: size, height: size, borderRadius: theme.radius.sm }}
        resizeMode="cover"
      />
      <View style={styles.meta}>
        <Text style={styles.idx}>#{String(index + 1).padStart(2, '0')}</Text>
        <Text style={styles.latency}>{marker.latencyMs} ms</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: theme.colors.surface,
    padding: 8,
    margin: 4,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  meta: {
    marginTop: 6,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  idx: { color: theme.colors.text, fontWeight: '600', fontSize: 12 },
  latency: { color: theme.colors.textMuted, fontSize: 11 },
});
