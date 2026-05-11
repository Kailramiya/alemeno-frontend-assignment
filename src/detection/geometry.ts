import type { Point, Quad } from '../types';

export const dist = (a: Point, b: Point): number => {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.sqrt(dx * dx + dy * dy);
};

export const sub = (a: Point, b: Point): Point => ({ x: a.x - b.x, y: a.y - b.y });

export const cross2 = (a: Point, b: Point): number => a.x * b.y - a.y * b.x;

export const centroid = (pts: Point[]): Point => {
  let sx = 0;
  let sy = 0;
  for (const p of pts) {
    sx += p.x;
    sy += p.y;
  }
  const n = Math.max(1, pts.length);
  return { x: sx / n, y: sy / n };
};

/**
 * Sort 4 points into canonical order: top-left, top-right, bottom-right, bottom-left.
 * Robust to any input order and any rotation (assigns purely from angle around centroid).
 */
export const sortQuadCorners = (pts: Point[]): Quad => {
  if (pts.length !== 4) throw new Error('sortQuadCorners expects 4 points');
  const c = centroid(pts);

  // Sort by angle around centroid, starting from -π (≈ left of centre)
  // and going counter-clockwise. We then map slot 0..3 to TL,BL,BR,TR.
  const ranked = pts
    .map((p) => ({ p, angle: Math.atan2(p.y - c.y, p.x - c.x) }))
    .sort((a, b) => a.angle - b.angle);

  // After sort: angles increase from -π to π. In screen-space (y-down)
  // -π corresponds to "left" of centroid. Going counter-clockwise visually:
  //   above-left -> below-left -> below-right -> above-right (in y-down screen).
  // We want TL, TR, BR, BL.
  // The point with smallest (x+y) sum is the TL.
  let tlIdx = 0;
  let bestSum = Infinity;
  for (let i = 0; i < 4; i++) {
    const s = pts[i].x + pts[i].y;
    if (s < bestSum) {
      bestSum = s;
      tlIdx = i;
    }
  }
  // Diagonal opposite is BR (largest x+y).
  let brIdx = 0;
  let worstSum = -Infinity;
  for (let i = 0; i < 4; i++) {
    const s = pts[i].x + pts[i].y;
    if (s > worstSum) {
      worstSum = s;
      brIdx = i;
    }
  }
  // Of the remaining two, smallest (y - x) is TR (top-right), other is BL.
  const remaining = [0, 1, 2, 3].filter((i) => i !== tlIdx && i !== brIdx);
  let trIdx = remaining[0];
  let blIdx = remaining[1];
  if (pts[remaining[0]].y - pts[remaining[0]].x > pts[remaining[1]].y - pts[remaining[1]].x) {
    trIdx = remaining[1];
    blIdx = remaining[0];
  }
  return [pts[tlIdx], pts[trIdx], pts[brIdx], pts[blIdx]];
};

/**
 * Returns true if 4 points form a convex polygon (any winding).
 * Used to reject self-intersecting "bowtie" quads.
 */
export const isConvexQuad = (q: Point[]): boolean => {
  if (q.length !== 4) return false;
  let sign = 0;
  for (let i = 0; i < 4; i++) {
    const a = q[i];
    const b = q[(i + 1) % 4];
    const c = q[(i + 2) % 4];
    const cross = (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x);
    if (cross !== 0) {
      const s = cross > 0 ? 1 : -1;
      if (sign === 0) sign = s;
      else if (sign !== s) return false;
    }
  }
  return true;
};

/** Square-ness score: 1.0 means perfect square, 0 means very elongated. */
export const squareness = (q: Quad): number => {
  const sides = [
    dist(q[0], q[1]),
    dist(q[1], q[2]),
    dist(q[2], q[3]),
    dist(q[3], q[0]),
  ];
  const minS = Math.min(...sides);
  const maxS = Math.max(...sides);
  return maxS === 0 ? 0 : minS / maxS;
};

/** Quad area via shoelace. */
export const quadArea = (q: Quad): number => {
  let s = 0;
  for (let i = 0; i < 4; i++) {
    const a = q[i];
    const b = q[(i + 1) % 4];
    s += a.x * b.y - b.x * a.y;
  }
  return Math.abs(s) * 0.5;
};

/** Cyclic-shift the canonical-ordered quad so that startIndex becomes index 0. */
export const rotateQuad = (q: Quad, startIndex: number): Quad => {
  const k = ((startIndex % 4) + 4) % 4;
  return [q[k], q[(k + 1) % 4], q[(k + 2) % 4], q[(k + 3) % 4]];
};
