export const theme = {
  colors: {
    bg: '#0B0E14',
    surface: '#141923',
    surfaceElev: '#1B2230',
    border: '#262E3D',
    text: '#E6EAF2',
    textMuted: '#8A95A8',
    accent: '#5AE0A0',
    accentDark: '#1E5A3F',
    danger: '#FF5A6F',
    warn: '#FFC857',
    overlay: 'rgba(0,0,0,0.55)',
  },
  radius: { sm: 8, md: 12, lg: 18, pill: 999 },
  spacing: (n: number) => n * 4,
  font: {
    h1: { fontSize: 26, fontWeight: '700' as const },
    h2: { fontSize: 20, fontWeight: '600' as const },
    body: { fontSize: 15, fontWeight: '400' as const },
    mono: { fontFamily: 'monospace', fontSize: 13 },
  },
};
