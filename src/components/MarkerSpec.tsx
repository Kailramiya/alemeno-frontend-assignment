import React from 'react';
import { View, StyleSheet, Text } from 'react-native';
import { theme } from '../theme';

type Props = { kind: 'marker1' | 'marker2'; size?: number };

/**
 * Pure-JSX rendition of the marker spec — used on the Home screen so the
 * user can clearly see what the app is looking for before they start scanning.
 */
export default function MarkerSpec({ kind, size = 120 }: Props) {
  if (kind === 'marker1') {
    const border = size * (10 / 140);
    const inset = size * (20 / 140);
    return (
      <View style={[styles.frame, { width: size, height: size, borderWidth: border }]}>
        <View
          style={{
            position: 'absolute',
            top: border + size * (20 / 140),
            left: border + size * (20 / 140),
            width: inset,
            height: inset,
            backgroundColor: '#000',
          }}
        />
      </View>
    );
  }
  // Marker 2 — solid bottom + left, dashed top + right.
  const stroke = size * (8 / 160);
  const dotSize = stroke * 0.95;
  const dotsCount = 8;
  const gap = (size - dotsCount * dotSize) / (dotsCount + 1);

  const dots = Array.from({ length: dotsCount }, (_, i) => i);

  return (
    <View style={[styles.m2Wrap, { width: size, height: size }]}>
      <View style={[styles.m2Solid, { left: 0, top: 0, width: stroke, height: size }]} />
      <View
        style={[styles.m2Solid, { left: 0, bottom: 0, width: size, height: stroke }]}
      />
      {dots.map((i) => (
        <View
          key={`top-${i}`}
          style={[
            styles.m2Dot,
            {
              width: dotSize,
              height: dotSize,
              left: gap + i * (dotSize + gap),
              top: 0,
            },
          ]}
        />
      ))}
      {dots.map((i) => (
        <View
          key={`right-${i}`}
          style={[
            styles.m2Dot,
            {
              width: dotSize,
              height: dotSize,
              right: 0,
              top: gap + i * (dotSize + gap),
            },
          ]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    backgroundColor: theme.colors.text,
    borderColor: '#000',
  },
  m2Wrap: { position: 'relative' },
  m2Solid: { position: 'absolute', backgroundColor: '#000' },
  m2Dot: { position: 'absolute', backgroundColor: '#000' },
});
