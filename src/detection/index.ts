import type { MarkerType, Quad } from '../types';
import { rgbaToGray, downsampleGray } from './grayscale';
import { adaptiveThresholdMean, otsu } from './threshold';
import { connectedComponents } from './connectedComponents';
import { extractBoundary } from './boundary';
import { minAreaRect } from './minAreaRect';
import {
  isConvexQuad,
  quadArea,
  rotateQuad,
  sortQuadCorners,
  squareness,
} from './geometry';
import { warpQuadToSquare } from './warp';
import { verifyQuad } from './verify';

export type DetectionResult = {
  markerType: MarkerType;
  /** Detected quad in *full source-image* coordinates, canonical TL/TR/BR/BL. */
  quad: Quad;
  /** Confidence 0..1. */
  confidence: number;
  /** Warped 300×300 RGBA buffer of the marker. */
  rgba: Uint8ClampedArray;
  /** Latency report for the various stages (ms). */
  timings: {
    binarize: number;
    components: number;
    geometry: number;
    verify: number;
    warp: number;
    total: number;
  };
};

export type DetectOptions = {
  /** Force-look for this marker type. Verifier still rejects mismatches. */
  preferred?: MarkerType;
  /** Output square size; defaults to 300 (the assignment requirement). */
  outputSize?: number;
  /**
   * Detection-stage downsample factor — the candidate-finding pipeline runs
   * on a smaller copy for speed, the final warp uses the full-resolution
   * source. Must be a positive integer; 4 is a good default for ~3000px input.
   */
  detectScale?: number;
  /** Minimum area (full-resolution px²) to consider a quad. */
  minArea?: number;
  /** Maximum area (full-resolution px²) — rejects huge full-frame blobs. */
  maxArea?: number;
};

/**
 * Run the full detection pipeline on a single RGBA frame.
 * Returns the best-matching marker (if any) plus the warped 300×300 output.
 */
export function detectMarker(
  rgba: Uint8Array | Uint8ClampedArray,
  width: number,
  height: number,
  options: DetectOptions = {},
): DetectionResult | null {
  const t0 = nowMs();
  const outSize = options.outputSize ?? 300;
  const minArea = options.minArea ?? Math.max(2500, (width * height) * 0.005);
  const maxArea = options.maxArea ?? width * height * 0.7;
  const scale = options.detectScale ?? Math.max(1, Math.floor(Math.min(width, height) / 600));

  // Stage 1 — grayscale + downsample for fast detection.
  const grayFull = rgbaToGray(rgba, width, height);
  const ds = downsampleGray(grayFull, width, height, scale);
  const dsW = ds.width;
  const dsH = ds.height;

  // Stage 2 — adaptive threshold (handles uneven lighting).
  const tBinStart = nowMs();
  const block = Math.max(15, Math.floor(Math.min(dsW, dsH) / 16) | 1); // odd
  let binary = adaptiveThresholdMean(ds.data, dsW, dsH, block, 7);
  // Fall back to Otsu if the adaptive result is degenerate (all 0 or all 1).
  let darkRatio = 0;
  for (let i = 0; i < binary.length; i++) darkRatio += binary[i];
  darkRatio /= binary.length;
  if (darkRatio < 0.005 || darkRatio > 0.95) {
    binary = otsu(ds.data, dsW, dsH).binary;
  }
  const tBinEnd = nowMs();

  // Stage 3 — connected components.
  const tCcStart = nowMs();
  const cc = connectedComponents(binary, dsW, dsH);
  const tCcEnd = nowMs();

  // Stage 4 — for each candidate component, derive a min-area rect quad and
  // try to verify it. We sort by area descending so the marker frame
  // (typically the largest dark blob) is tried first.
  const tGeoStart = nowMs();
  const minAreaDS = (minArea / (scale * scale)) * 0.6;
  const maxAreaDS = (maxArea / (scale * scale)) * 1.5;
  const candidates = cc.components
    .filter((c) => {
      if (c.area < minAreaDS || c.area > maxAreaDS) return false;
      const w = c.maxX - c.minX + 1;
      const h = c.maxY - c.minY + 1;
      const ar = w / h;
      return ar > 0.55 && ar < 1.8 && w > 18 && h > 18;
    })
    .sort((a, b) => b.area - a.area)
    .slice(0, 8); // cap work
  const tGeoEnd = nowMs();

  if (candidates.length === 0) return null;

  let best: DetectionResult | null = null;

  for (const comp of candidates) {
    const tVerifyStart = nowMs();
    const boundary = extractBoundary(cc.labels, dsW, dsH, comp.label);
    if (boundary.length < 12) continue;
    let quadDS: Quad;
    try {
      quadDS = sortQuadCorners(minAreaRect(boundary));
    } catch {
      continue;
    }
    if (!isConvexQuad(quadDS)) continue;
    if (squareness(quadDS) < 0.55) continue;

    // Project quad back to full-resolution image space.
    const quadFull: Quad = [
      { x: quadDS[0].x * scale, y: quadDS[0].y * scale },
      { x: quadDS[1].x * scale, y: quadDS[1].y * scale },
      { x: quadDS[2].x * scale, y: quadDS[2].y * scale },
      { x: quadDS[3].x * scale, y: quadDS[3].y * scale },
    ];
    const areaFull = quadArea(quadFull);
    if (areaFull < minArea || areaFull > maxArea) continue;

    // Verification runs on the FULL-resolution gray image so corner-pattern
    // sampling is at the highest fidelity available.
    const verdict = verifyQuad(grayFull, width, height, quadFull, options.preferred);
    const tVerifyEnd = nowMs();

    if (!verdict.valid) continue;

    // Apply orientation correction by rotating canonical quad so verdict's
    // tlIndex corner becomes index 0.
    const oriented = rotateQuad(quadFull, verdict.tlIndex);

    // Stage 5 — warp full-resolution source into 300×300 RGBA output.
    const tWarpStart = nowMs();
    const out = warpQuadToSquare(rgba, width, height, oriented, outSize);
    const tWarpEnd = nowMs();

    const candidate: DetectionResult = {
      markerType: verdict.type,
      quad: oriented,
      confidence: verdict.confidence,
      rgba: out,
      timings: {
        binarize: tBinEnd - tBinStart,
        components: tCcEnd - tCcStart,
        geometry: tGeoEnd - tGeoStart,
        verify: tVerifyEnd - tVerifyStart,
        warp: tWarpEnd - tWarpStart,
        total: nowMs() - t0,
      },
    };

    if (!best || candidate.confidence > best.confidence) best = candidate;
    // Early-exit: a high-confidence detection is good enough; no need to
    // chew through smaller candidates.
    if (candidate.confidence > 0.85) break;
  }

  return best;
}

function nowMs(): number {
  // performance.now() is missing in some RN runtimes — Date.now() is good
  // enough at our timing granularity.
  return Date.now();
}
