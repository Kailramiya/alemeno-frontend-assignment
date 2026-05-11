import type { Point } from '../types';

/**
 * Walk the label image and collect every pixel whose label matches `target`
 * AND has at least one non-target 4-neighbour. This gives the boundary of
 * the component, which is the only set we need for the convex-hull /
 * minimum-area-rectangle pass.
 *
 * For a typical marker (~600×600 inside a 1080p photo) this returns ~2k
 * points — small enough that the hull pass is essentially free.
 */
export function extractBoundary(
  labels: Int32Array,
  width: number,
  height: number,
  target: number,
): Point[] {
  const out: Point[] = [];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      if (labels[idx] !== target) continue;
      const isBorder =
        x === 0 ||
        y === 0 ||
        x === width - 1 ||
        y === height - 1 ||
        labels[idx - 1] !== target ||
        labels[idx + 1] !== target ||
        labels[idx - width] !== target ||
        labels[idx + width] !== target;
      if (isBorder) out.push({ x, y });
    }
  }
  return out;
}
