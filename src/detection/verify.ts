import type { MarkerType, Quad } from '../types';
import { applyH, computeHomography, squareCorners } from './homography';

/**
 * After we have a 4-corner candidate quad, verify whether the image inside
 * it actually matches one of the two markers. We sample the *grayscale*
 * source image at known relative positions inside the quad (computed via
 * a forward homography from the canonical 100×100 marker space).
 *
 * For Marker 1 (140×140 outer, 120×120 inner, 20×20 inset square at TL):
 *   Canonical-space ratios:
 *     border thickness  ≈ 10/140 ≈ 0.071
 *     inset position    ≈ (10+20)/140 .. (10+40)/140  = 0.214 .. 0.357
 *
 * For Marker 2 (160×160 with 2 adjacent solid sides + 2 adjacent dashed):
 *   We sample 24 points along each side at ~0.04 inset depth and classify
 *   the side as solid / dashed / none from dark density + transitions.
 */

export type Verdict =
  | { valid: true; type: 'marker1'; tlIndex: number; confidence: number }
  | { valid: true; type: 'marker2'; tlIndex: number; confidence: number }
  | { valid: false; reason: string };

const DARK_THRESHOLD = 110; // 0..255; below = dark pixel.

/** Sample one pixel from gray buffer using the homography src→dst. */
function sampleAt(
  Hsrc: Float64Array,
  gray: Uint8Array,
  width: number,
  height: number,
  u: number,
  v: number,
): number {
  const p = applyH(Hsrc, u, v);
  const x = Math.round(p.x);
  const y = Math.round(p.y);
  if (x < 0 || y < 0 || x >= width || y >= height) return 255;
  return gray[y * width + x];
}

/** Mean dark-density (0..1) over a small grid of samples in normalised box. */
function regionDarkness(
  Hsrc: Float64Array,
  gray: Uint8Array,
  width: number,
  height: number,
  u0: number,
  v0: number,
  u1: number,
  v1: number,
  steps = 5,
): number {
  let dark = 0;
  let total = 0;
  for (let i = 0; i < steps; i++) {
    for (let j = 0; j < steps; j++) {
      const u = u0 + ((u1 - u0) * (i + 0.5)) / steps;
      const v = v0 + ((v1 - v0) * (j + 0.5)) / steps;
      const px = sampleAt(Hsrc, gray, width, height, u, v);
      if (px < DARK_THRESHOLD) dark++;
      total++;
    }
  }
  return dark / total;
}

/** Sample N points along one side (close to the edge) and report density / transitions. */
function sideStats(
  Hsrc: Float64Array,
  gray: Uint8Array,
  width: number,
  height: number,
  side: 'top' | 'right' | 'bottom' | 'left',
  N = 24,
): { density: number; transitions: number } {
  // 4% inset depth so we are squarely on the marker frame, not in the border seam.
  const depth = 4;
  let darkCount = 0;
  let transitions = 0;
  let prevDark = -1;
  for (let i = 0; i < N; i++) {
    const t = (i + 0.5) / N; // 0..1 along the side
    let u = 0;
    let v = 0;
    if (side === 'top') {
      u = 100 * t;
      v = depth;
    } else if (side === 'bottom') {
      u = 100 * t;
      v = 100 - depth;
    } else if (side === 'left') {
      u = depth;
      v = 100 * t;
    } else {
      u = 100 - depth;
      v = 100 * t;
    }
    const px = sampleAt(Hsrc, gray, width, height, u, v);
    const isDark = px < DARK_THRESHOLD ? 1 : 0;
    if (isDark) darkCount++;
    if (prevDark !== -1 && prevDark !== isDark) transitions++;
    prevDark = isDark;
  }
  return { density: darkCount / N, transitions };
}

type SideKind = 'solid' | 'dashed' | 'none' | 'unclear';

function classifySide(s: { density: number; transitions: number }): SideKind {
  if (s.density >= 0.85 && s.transitions <= 4) return 'solid';
  if (s.density >= 0.30 && s.density <= 0.70 && s.transitions >= 6) return 'dashed';
  if (s.density < 0.15) return 'none';
  return 'unclear';
}

/**
 * Try a given quad with a given starting corner ("which input corner is TL?").
 * Returns either a valid verdict or a reason for rejection.
 */
function verifyAtRotation(
  src: Uint8Array,
  width: number,
  height: number,
  quad: Quad,
  tlIndex: number,
): Verdict {
  // Build src points list rotated so that quad[tlIndex] becomes our TL.
  const ord: Quad = [
    quad[tlIndex % 4],
    quad[(tlIndex + 1) % 4],
    quad[(tlIndex + 2) % 4],
    quad[(tlIndex + 3) % 4],
  ];

  // Forward homography from canonical 100×100 marker space → image space.
  const dstForward = squareCorners(100);
  let Hsrc: Float64Array;
  try {
    Hsrc = computeHomography(dstForward, ord);
  } catch {
    return { valid: false, reason: 'singular homography' };
  }

  // ---- Marker 1 hypothesis ----
  // Outer ring all dark (border thickness ~7%):
  const ringDarkness = (() => {
    const samples: number[] = [];
    samples.push(regionDarkness(Hsrc, src, width, height, 0, 0, 100, 7, 6));
    samples.push(regionDarkness(Hsrc, src, width, height, 0, 93, 100, 100, 6));
    samples.push(regionDarkness(Hsrc, src, width, height, 0, 0, 7, 100, 6));
    samples.push(regionDarkness(Hsrc, src, width, height, 93, 0, 100, 100, 6));
    return samples.reduce((a, b) => a + b, 0) / samples.length;
  })();

  // Top-left inset square area (from observed test images: 10% to 25%):
  const insetDarkness = regionDarkness(Hsrc, src, width, height, 12, 12, 23, 23);

  // Other inner quadrants should be predominantly light:
  const innerTRLight = 1 - regionDarkness(Hsrc, src, width, height, 60, 15, 90, 40);
  const innerBRLight = 1 - regionDarkness(Hsrc, src, width, height, 60, 60, 90, 90);
  const innerBLLight = 1 - regionDarkness(Hsrc, src, width, height, 15, 60, 40, 90);

  // The space immediately right and below the small inset must also be light
  // to ensure the square is not just a huge block.
  const insetRightLight = 1 - regionDarkness(Hsrc, src, width, height, 28, 12, 45, 25);
  const insetBottomLight = 1 - regionDarkness(Hsrc, src, width, height, 12, 28, 25, 45);

  const m1Score =
    (ringDarkness > 0.85 ? 1 : 0) +
    (insetDarkness > 0.6 ? 1 : 0) +
    (innerTRLight > 0.7 ? 1 : 0) +
    (innerBRLight > 0.7 ? 1 : 0) +
    (innerBLLight > 0.7 ? 1 : 0) +
    (insetRightLight > 0.7 ? 1 : 0) +
    (insetBottomLight > 0.7 ? 1 : 0);

  // We added two more criteria, so max score is 7. We should require at least 6.
  // CRITICAL: It MUST have the inset and the outer ring.
  const isValid = m1Score >= 6 && insetDarkness > 0.6 && ringDarkness > 0.8;

  // Debugging logs:
  // console.log(`Debug Marker1 [rot=${tlIndex}]: ring=${ringDarkness.toFixed(3)}, inset=${insetDarkness.toFixed(3)}, TR=${innerTRLight.toFixed(3)}, BR=${innerBRLight.toFixed(3)}, BL=${innerBLLight.toFixed(3)}, score=${m1Score}`);

  if (isValid) {
    // High-confidence Marker 1 with this corner as TL.
    return {
      valid: true,
      type: 'marker1',
      tlIndex,
      confidence:
        0.5 * ringDarkness + 0.3 * insetDarkness + 0.2 * (innerTRLight + innerBRLight + innerBLLight) / 3,
    };
  }

  // ---- Marker 2 hypothesis ----
  const top = classifySide(sideStats(Hsrc, src, width, height, 'top'));
  const bottom = classifySide(sideStats(Hsrc, src, width, height, 'bottom'));
  const left = classifySide(sideStats(Hsrc, src, width, height, 'left'));
  const right = classifySide(sideStats(Hsrc, src, width, height, 'right'));

  const sides: Record<'top' | 'right' | 'bottom' | 'left', SideKind> = {
    top,
    right,
    bottom,
    left,
  };
  const solid = (Object.keys(sides) as Array<'top' | 'right' | 'bottom' | 'left'>).filter(
    (k) => sides[k] === 'solid',
  );
  const dashed = (Object.keys(sides) as Array<'top' | 'right' | 'bottom' | 'left'>).filter(
    (k) => sides[k] === 'dashed',
  );
  if (solid.length === 2 && dashed.length === 2) {
    // We require the 2 solids to be adjacent (i.e. share a corner) AND for
    // this rotation the canonical Marker 2 has SOLID = bottom + left.
    const isCanonical =
      solid.includes('bottom') && solid.includes('left') && dashed.includes('top') && dashed.includes('right');
    if (isCanonical) {
      return {
        valid: true,
        type: 'marker2',
        tlIndex,
        confidence: 0.9,
      };
    }
  }
  return {
    valid: false,
    reason: `rotation ${tlIndex}: m1Score=${m1Score} sides=${top}/${right}/${bottom}/${left}`,
  };
}

/**
 * Try all 4 cyclic rotations of `quad` and return the highest-confidence
 * verdict. Returns `valid: false` if nothing matches either marker.
 */
export function verifyQuad(
  src: Uint8Array,
  width: number,
  height: number,
  quad: Quad,
  preferred?: MarkerType,
): Verdict {
  let best: Verdict = { valid: false, reason: 'no rotation matched' };
  let bestConfidence = -1;
  for (let i = 0; i < 4; i++) {
    const v = verifyAtRotation(src, width, height, quad, i);
    if (v.valid) {
      const conf = v.confidence;
      if (preferred && v.type === preferred) {
        // Prefer the requested marker type at equal confidence.
        if (conf >= bestConfidence) {
          best = v;
          bestConfidence = conf;
        }
      } else if (conf > bestConfidence) {
        best = v;
        bestConfidence = conf;
      }
    }
  }
  return best;
}
