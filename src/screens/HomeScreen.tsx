import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  Linking,
  Alert,
  Platform,
} from 'react-native';
import { Camera } from 'react-native-vision-camera';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../App';
import PrimaryButton from '../components/PrimaryButton';
import MarkerSpec from '../components/MarkerSpec';
import { theme } from '../theme';
import { TARGET_COUNT, useMarkerStore } from '../store/markerStore';

type Props = NativeStackScreenProps<RootStackParamList, 'Home'>;

export default function HomeScreen({ navigation }: Props) {
  const [permission, setPermission] = useState<'granted' | 'denied' | 'unknown'>('unknown');
  const startScan = useMarkerStore((s) => s.startScan);

  useEffect(() => {
    (async () => {
      const status = await Camera.getCameraPermissionStatus();
      if (status === 'granted') setPermission('granted');
      else {
        const next = await Camera.requestCameraPermission();
        setPermission(next === 'granted' ? 'granted' : 'denied');
      }
    })();
  }, []);

  const begin = (markerType: 'marker1' | 'marker2') => {
    if (permission !== 'granted') {
      Alert.alert(
        'Camera permission required',
        'The app needs camera access to scan markers.',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Open settings', onPress: () => Linking.openSettings() },
        ],
      );
      return;
    }
    startScan(markerType);
    navigation.navigate('Scan', { markerType });
  };

  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
      <Text style={styles.h1}>Custom Marker Scanner</Text>
      <Text style={styles.lead}>
        Point the camera at one of the two reference markers below. The app will
        capture <Text style={styles.bold}>{TARGET_COUNT}</Text> distinct frames,
        extract each marker, correct its orientation, and display the cropped
        300×300 results.
      </Text>

      <View style={styles.cardRow}>
        <MarkerCard kind="marker1" onPress={() => begin('marker1')} />
        <MarkerCard kind="marker2" onPress={() => begin('marker2')} />
      </View>

      <View style={styles.notice}>
        <Text style={styles.noticeTitle}>Tips for a clean scan</Text>
        <Bullet text="Print the marker on white paper, ~5–10 cm wide." />
        <Bullet text="Make sure the entire marker is in the frame." />
        <Bullet text="Hold the phone roughly parallel to the paper, 15–30 cm away." />
        <Bullet text="Avoid harsh glare; ambient room light works best." />
        <Bullet text="Move the phone slightly between frames so each capture is unique." />
      </View>

      <Text style={styles.permissionLine}>
        Camera permission:{' '}
        <Text
          style={{
            color:
              permission === 'granted'
                ? theme.colors.accent
                : permission === 'denied'
                ? theme.colors.danger
                : theme.colors.textMuted,
          }}
        >
          {permission}
        </Text>
      </Text>

      <Text style={styles.platform}>
        Platform: {Platform.OS} · target output 300×300 · capture target {TARGET_COUNT}
      </Text>
    </ScrollView>
  );
}

function MarkerCard({
  kind,
  onPress,
}: {
  kind: 'marker1' | 'marker2';
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      android_ripple={{ color: 'rgba(255,255,255,0.05)' }}
      style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
    >
      <View style={styles.cardSpec}>
        <MarkerSpec kind={kind} size={110} />
      </View>
      <Text style={styles.cardTitle}>{kind === 'marker1' ? 'Marker 1' : 'Marker 2'}</Text>
      <Text style={styles.cardSub}>
        {kind === 'marker1'
          ? '140×140 frame · 20×20 inset square'
          : '160×160 · L-shape solid + L-shape dashed'}
      </Text>
      <View style={styles.cardCta}>
        <PrimaryButton title="Scan this marker" onPress={onPress} />
      </View>
    </Pressable>
  );
}

function Bullet({ text }: { text: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-start', marginVertical: 3 }}>
      <Text style={{ color: theme.colors.accent, marginRight: 8 }}>•</Text>
      <Text style={{ color: theme.colors.textMuted, flex: 1, fontSize: 13 }}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: theme.colors.bg },
  content: { padding: 20, paddingBottom: 40 },
  h1: { ...theme.font.h1, color: theme.colors.text, marginBottom: 8 },
  lead: { color: theme.colors.textMuted, lineHeight: 21, marginBottom: 20 },
  bold: { color: theme.colors.text, fontWeight: '700' },
  cardRow: { gap: 16, marginBottom: 24 },
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.lg,
    padding: 18,
    borderWidth: 1,
    borderColor: theme.colors.border,
    alignItems: 'center',
  },
  cardPressed: { opacity: 0.9, transform: [{ scale: 0.997 }] },
  cardSpec: {
    width: '100%',
    height: 160,
    backgroundColor: '#FFFFFF',
    borderRadius: theme.radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  cardTitle: { ...theme.font.h2, color: theme.colors.text },
  cardSub: { color: theme.colors.textMuted, marginBottom: 14, textAlign: 'center' },
  cardCta: { width: '100%' },
  notice: {
    marginTop: 12,
    padding: 16,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.surfaceElev,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  noticeTitle: { color: theme.colors.text, fontWeight: '700', marginBottom: 6, fontSize: 15 },
  permissionLine: { color: theme.colors.textMuted, marginTop: 18, fontSize: 12 },
  platform: { color: theme.colors.textMuted, fontSize: 11, marginTop: 4 },
});
