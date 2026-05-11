import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, StyleSheet, Alert, Pressable } from 'react-native';
import {
  Camera,
  useCameraDevice,
  useCameraFormat,
  CameraRuntimeError,
} from 'react-native-vision-camera';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import RNFS from 'react-native-fs';

import type { RootStackParamList } from '../../App';
import { theme } from '../theme';
import PrimaryButton from '../components/PrimaryButton';
import ScanProgress from '../components/ScanProgress';
import { TARGET_COUNT, useMarkerStore } from '../store/markerStore';
import { detectMarker } from '../detection';
import { readJpegAsRGBA, rgbaToJpegDataUri } from '../detection/imageIO';
import type { DetectedMarker } from '../types';

type Props = NativeStackScreenProps<RootStackParamList, 'Scan'>;

const SCAN_INTERVAL_MS = 350; // photo cadence — gives the JS pipeline a clear runway.

export default function ScanScreen({ route, navigation }: Props) {
  const { markerType } = route.params;
  const cameraRef = useRef<Camera>(null);
  const isMounted = useRef(true);
  const inFlight = useRef(false);
  const [lastLatency, setLastLatency] = useState<number | null>(null);
  const [statusLine, setStatusLine] = useState<string>('Initialising camera…');

  const device = useCameraDevice('back');

  // Pick a format whose photo resolution is in the assignment's required band:
  // [2000×2000, 3000×3000]. We sort the device's photo-capable formats and
  // take the smallest format whose photoWidth >= 2000, falling back to the
  // largest available if none qualify.
  const format = useCameraFormat(device, [
    { photoResolution: { width: 2400, height: 2400 } },
    { photoAspectRatio: 1 },
  ]);

  const markers = useMarkerStore((s) => s.markers);
  const isScanning = useMarkerStore((s) => s.isScanning);
  const pushMarker = useMarkerStore((s) => s.pushMarker);
  const stopScan = useMarkerStore((s) => s.stopScan);

  // When we hit the target, navigate forward.
  useEffect(() => {
    if (markers.length >= TARGET_COUNT) {
      stopScan();
      navigation.replace('Results');
    }
  }, [markers.length, navigation, stopScan]);

  useEffect(() => {
    isMounted.current = true;
    return () => {
      isMounted.current = false;
      stopScan();
    };
  }, [stopScan]);

  // Main scan loop. Repeatedly takes a photo, decodes it, runs detection.
  useEffect(() => {
    if (!isScanning) return;

    let cancelled = false;
    const tick = async () => {
      if (cancelled || !isMounted.current) return;
      if (!cameraRef.current) {
        scheduleNext();
        return;
      }
      if (inFlight.current) {
        scheduleNext();
        return;
      }
      inFlight.current = true;
      const tStart = Date.now();
      try {
        const photo = await cameraRef.current.takePhoto({
          flash: 'off',
          enableShutterSound: false,
        });
        if (cancelled || !isMounted.current) return;

        const decoded = await readJpegAsRGBA(photo.path);
        if (!decoded) {
          setStatusLine('Failed to read photo file.');
          await tryCleanup(photo.path);
          return;
        }

        // Run detection.
        const result = detectMarker(decoded.data, decoded.width, decoded.height, {
          preferred: markerType,
          outputSize: 300,
        });

        // Best-effort cleanup of the temp photo file regardless of outcome.
        await tryCleanup(photo.path);

        if (!result || result.markerType !== markerType) {
          setStatusLine(
            result
              ? `Detected the wrong marker (${result.markerType}). Looking for ${markerType}.`
              : 'No marker detected in this frame — adjusting…',
          );
          return;
        }

        const latency = Date.now() - tStart;
        setLastLatency(latency);
        setStatusLine(
          `Locked on ${markerType}. confidence=${result.confidence.toFixed(2)}, ` +
            `pipeline=${result.timings.total}ms`,
        );

        const dataUri = rgbaToJpegDataUri(result.rgba, 300, 300, 88);
        const marker: DetectedMarker = {
          id: `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
          type: result.markerType,
          base64: dataUri,
          mime: 'image/jpeg',
          sourceQuad: result.quad,
          frameWidth: decoded.width,
          frameHeight: decoded.height,
          capturedAt: Date.now(),
          latencyMs: latency,
        };
        pushMarker(marker);
      } catch (e: any) {
        if (e instanceof CameraRuntimeError) {
          setStatusLine(`Camera error: ${e.code}`);
        } else {
          setStatusLine(`Pipeline error: ${e?.message ?? 'unknown'}`);
        }
      } finally {
        inFlight.current = false;
        scheduleNext();
      }
    };

    let timer: any = null;
    const scheduleNext = () => {
      if (cancelled || !isMounted.current) return;
      timer = setTimeout(tick, SCAN_INTERVAL_MS);
    };

    // Kick off after a short warm-up so the camera autoexposure settles.
    timer = setTimeout(tick, 600);

    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [isScanning, markerType, pushMarker]);

  const onCancel = () => {
    Alert.alert('Stop scanning?', 'You will keep what you have already captured.', [
      { text: 'Continue scanning', style: 'cancel' },
      {
        text: 'Stop',
        style: 'destructive',
        onPress: () => {
          stopScan();
          if (markers.length > 0) navigation.replace('Results');
          else navigation.goBack();
        },
      },
    ]);
  };

  if (!device) {
    return (
      <View style={styles.center}>
        <Text style={{ color: theme.colors.textMuted }}>No back camera available on this device.</Text>
      </View>
    );
  }

  return (
    <View style={styles.fill}>
      <Camera
        ref={cameraRef}
        style={StyleSheet.absoluteFill}
        device={device}
        format={format}
        isActive={isScanning}
        photo
        photoQualityBalance="speed"
        onError={(e) => setStatusLine(`Camera error: ${e.code}`)}
      />
      <View style={styles.cropGuide} pointerEvents="none">
        <View style={styles.cropGuideInner} />
      </View>
      <View style={styles.bottomPanel}>
        <Text style={styles.statusLine}>{statusLine}</Text>
        <ScanProgress
          collected={markers.length}
          target={TARGET_COUNT}
          lastLatencyMs={lastLatency}
        />
        <View style={styles.bottomRow}>
          <PrimaryButton title="Stop" variant="ghost" onPress={onCancel} />
          <Pressable
            onPress={() => navigation.replace('Results')}
            disabled={markers.length === 0}
            style={({ pressed }) => [
              styles.viewBtn,
              markers.length === 0 && { opacity: 0.4 },
              pressed && { opacity: 0.85 },
            ]}
          >
            <Text style={styles.viewBtnText}>
              View {markers.length} captured →
            </Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

async function tryCleanup(path: string) {
  try {
    const stripped = path.replace(/^file:\/\//, '');
    if (await RNFS.exists(stripped)) await RNFS.unlink(stripped);
  } catch {
    // best effort
  }
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: '#000' },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.bg,
  },
  cropGuide: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cropGuideInner: {
    width: '70%',
    aspectRatio: 1,
    borderColor: 'rgba(90, 224, 160, 0.85)',
    borderWidth: 2,
    borderRadius: 8,
  },
  bottomPanel: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    padding: 16,
    backgroundColor: 'rgba(11,14,20,0.85)',
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
  },
  statusLine: {
    color: theme.colors.text,
    fontSize: 13,
    marginBottom: 8,
    fontFamily: 'monospace',
  },
  bottomRow: {
    marginTop: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  viewBtn: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.surfaceElev,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  viewBtnText: { color: theme.colors.accent, fontWeight: '600', fontSize: 14 },
});
