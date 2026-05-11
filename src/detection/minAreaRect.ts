import type { Point, Quad } from '../types';
import { convexHull } from './hull';

/**
 * Rotating-calipers minimum-area enclosing rectangle.
 * Given a set of points (typically a convex hull), returns the 4 corners of the
 * smallest-area rotated rectangle that contains all points.
 *
 * The 4 corners come back in convex order; the caller is expected to feed them
 * to `sortQuadCorners` to get a canonical TL/TR/BR/BL ordering.
 */
export function minAreaRect(points: Point[]): Quad {
  const hull = convexHull(points);
  const n = hull.length;
  if (n < 2) {
    // Degenerate: return a tiny square around the single point.
    const p = hull[0] ?? { x: 0, y: 0 };
    return [
      { x: p.x, y: p.y },
      { x: p.x + 1, y: p.y },
      { x: p.x + 1, y: p.y + 1 },
      { x: p.x, y: p.y + 1 },
    ];
  }
  if (n === 2) {
    const a = hull[0];
    const b = hull[1];
    return [a, b, b, a];
  }

  let bestArea = Infinity;
  let bestQuad: Quad | null = null;

  for (let i = 0; i < n; i++) {
    const a = hull[i];
    const b = hull[(i + 1) % n];
    const ex = b.x - a.x;
    const ey = b.y - a.y;
    const eLen = Math.hypot(ex, ey) || 1;
    const ux = ex / eLen;
    const uy = ey / eLen;
    // Perpendicular (right-hand normal in y-down screen).
    const vx = -uy;
    const vy = ux;

    let minU = Infinity;
    let maxU = -Infinity;
    let minV = Infinity;
    let maxV = -Infinity;
    for (const p of hull) {
      const dx = p.x - a.x;
      const dy = p.y - a.y;
      const u = dx * ux + dy * uy;
      const v = dx * vx + dy * vy;
      if (u < minU) minU = u;
      if (u > maxU) maxU = u;
      if (v < minV) minV = v;
      if (v > maxV) maxV = v;
    }
    const w = maxU - minU;
    const h = maxV - minV;
    const area = w * h;
    if (area < bestArea) {
      bestArea = area;
      // Map (u,v) corners back to image coordinates.
      const corner = (u: number, v: number): Point => ({
        x: a.x + u * ux + v * vx,
        y: a.y + u * uy + v * vy,
      });
      bestQuad = [
        corner(minU, minV),
        corner(maxU, minV),
        corner(maxU, maxV),
        corner(minU, maxV),
      ];
    }
  }

  // Fallback (shouldn't trigger).
  if (!bestQuad) {
    const a = hull[0];
    bestQuad = [a, a, a, a];
  }
  return bestQuad;
}
