import React, { useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  Dimensions,
  Pressable,
  Share,
} from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../App';
import { theme } from '../theme';
import MarkerThumbnail from '../components/MarkerThumbnail';
import PrimaryButton from '../components/PrimaryButton';
import { useMarkerStore } from '../store/markerStore';

type Props = NativeStackScreenProps<RootStackParamList, 'Results'>;

const SCREEN_W = Dimensions.get('window').width;

export default function ResultsScreen({ navigation }: Props) {
  const markers = useMarkerStore((s) => s.markers);
  const reset = useMarkerStore((s) => s.reset);
  const activeType = useMarkerStore((s) => s.activeMarkerType);

  const stats = useMemo(() => {
    if (markers.length === 0) {
      return { count: 0, avg: 0, min: 0, max: 0 };
    }
    const lats = markers.map((m) => m.latencyMs);
    return {
      count: markers.length,
      avg: Math.round(lats.reduce((a, b) => a + b, 0) / lats.length),
      min: Math.min(...lats),
      max: Math.max(...lats),
    };
  }, [markers]);

  const cols = SCREEN_W < 380 ? 2 : 3;
  const cellSize = Math.floor((SCREEN_W - 16 - cols * 16) / cols);

  const onAgain = () => {
    reset();
    navigation.popToTop();
  };

  const onShareSummary = async () => {
    try {
      await Share.share({
        message:
          `Alemeno marker scan results\n` +
          `Marker type: ${activeType}\n` +
          `Captured: ${stats.count} markers (each 300×300 px)\n` +
          `Latency: avg ${stats.avg} ms · min ${stats.min} ms · max ${stats.max} ms`,
      });
    } catch {
      // user cancelled
    }
  };

  return (
    <View style={styles.fill}>
      <View style={styles.statsBar}>
        <Stat label="Captured" value={`${stats.count}`} />
        <Stat label="Avg latency" value={`${stats.avg} ms`} />
        <Stat label="Min" value={`${stats.min} ms`} />
        <Stat label="Max" value={`${stats.max} ms`} />
      </View>

      {markers.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>No markers captured yet.</Text>
          <Text style={styles.emptySub}>
            Head back to the start to scan again.
          </Text>
          <View style={{ height: 16 }} />
          <PrimaryButton title="Back to scanner" onPress={onAgain} />
        </View>
      ) : (
        <FlatList
          contentContainerStyle={styles.grid}
          data={markers}
          keyExtractor={(m) => m.id}
          numColumns={cols}
          renderItem={({ item, index }) => (
            <MarkerThumbnail marker={item} index={index} size={cellSize - 16} />
          )}
        />
      )}

      <View style={styles.footer}>
        <Pressable onPress={onShareSummary} style={styles.shareBtn}>
          <Text style={styles.shareBtnText}>Share summary</Text>
        </Pressable>
        <PrimaryButton title="Scan again" onPress={onAgain} />
      </View>
    </View>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.statCol}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: theme.colors.bg },
  statsBar: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: 14,
    paddingHorizontal: 12,
    backgroundColor: theme.colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  statCol: { alignItems: 'center' },
  statValue: { color: theme.colors.text, fontWeight: '700', fontSize: 17 },
  statLabel: { color: theme.colors.textMuted, fontSize: 11, marginTop: 2 },
  grid: { padding: 8, paddingBottom: 24 },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  emptyTitle: { color: theme.colors.text, fontWeight: '700', fontSize: 18, marginBottom: 4 },
  emptySub: { color: theme.colors.textMuted, textAlign: 'center' },
  footer: {
    flexDirection: 'row',
    gap: 12,
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  shareBtn: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: theme.radius.pill,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  shareBtnText: { color: theme.colors.text, fontWeight: '600' },
});
