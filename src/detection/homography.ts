import type { Point, Quad } from '../types';

/**
 * Solve for the 3×3 homography H mapping `srcQuad → dstQuad`.
 * H is normalised so H[2][2] = 1, returned as a flat 9-element array (row-major).
 *
 * Each point pair contributes 2 equations:
 *   [x  y  1  0  0  0  -x*X  -y*X] · h = X
 *   [0  0  0  x  y  1  -x*Y  -y*Y] · h = Y
 * where (x,y) is the source point, (X,Y) is the destination, and h is the
 * 8 unknowns h11..h32 (h33 ≡ 1).
 *
 * We build the 8×8 linear system and solve with Gauss-Jordan elimination with
 * partial pivoting.
 */
export function computeHomography(src: Quad, dst: Quad): Float64Array {
  const A: number[][] = [];
  const b: number[] = [];
  for (let i = 0; i < 4; i++) {
    const x = src[i].x;
    const y = src[i].y;
    const X = dst[i].x;
    const Y = dst[i].y;
    A.push([x, y, 1, 0, 0, 0, -x * X, -y * X]);
    b.push(X);
    A.push([0, 0, 0, x, y, 1, -x * Y, -y * Y]);
    b.push(Y);
  }
  const h = solve8(A, b);
  const H = new Float64Array(9);
  for (let i = 0; i < 8; i++) H[i] = h[i];
  H[8] = 1;
  return H;
}

/** Apply a homography to a point in homogeneous coordinates. */
export function applyH(H: Float64Array, x: number, y: number): { x: number; y: number } {
  const w = H[6] * x + H[7] * y + H[8];
  return {
    x: (H[0] * x + H[1] * y + H[2]) / w,
    y: (H[3] * x + H[4] * y + H[5]) / w,
  };
}

/**
 * In-place Gauss-Jordan with partial pivoting.
 * Solves Ax = b for an 8×8 system. Returns x as a length-8 array.
 * Throws on singular system.
 */
function solve8(A: number[][], b: number[]): number[] {
  const n = 8;
  // Build augmented matrix.
  const M: number[][] = [];
  for (let i = 0; i < n; i++) M.push([...A[i], b[i]]);

  for (let i = 0; i < n; i++) {
    // Find pivot.
    let maxRow = i;
    let maxVal = Math.abs(M[i][i]);
    for (let r = i + 1; r < n; r++) {
      const v = Math.abs(M[r][i]);
      if (v > maxVal) {
        maxVal = v;
        maxRow = r;
      }
    }
    if (maxVal < 1e-12) {
      throw new Error('Homography solve: singular matrix');
    }
    if (maxRow !== i) {
      const tmp = M[i];
      M[i] = M[maxRow];
      M[maxRow] = tmp;
    }
    // Normalize pivot row.
    const pivot = M[i][i];
    for (let c = i; c <= n; c++) M[i][c] /= pivot;
    // Eliminate other rows.
    for (let r = 0; r < n; r++) {
      if (r === i) continue;
      const factor = M[r][i];
      if (factor === 0) continue;
      for (let c = i; c <= n; c++) M[r][c] -= factor * M[i][c];
    }
  }

  const x: number[] = new Array(n);
  for (let i = 0; i < n; i++) x[i] = M[i][n];
  return x;
}

/** Inverse of a 3x3 homography (for inverse warping). */
export function invertH(H: Float64Array): Float64Array {
  const a = H[0], b = H[1], c = H[2];
  const d = H[3], e = H[4], f = H[5];
  const g = H[6], h = H[7], i = H[8];
  const det =
    a * (e * i - f * h) - b * (d * i - f * g) + c * (d * h - e * g);
  if (Math.abs(det) < 1e-12) throw new Error('Homography invert: singular');
  const inv = new Float64Array(9);
  inv[0] = (e * i - f * h) / det;
  inv[1] = -(b * i - c * h) / det;
  inv[2] = (b * f - c * e) / det;
  inv[3] = -(d * i - f * g) / det;
  inv[4] = (a * i - c * g) / det;
  inv[5] = -(a * f - c * d) / det;
  inv[6] = (d * h - e * g) / det;
  inv[7] = -(a * h - b * g) / det;
  inv[8] = (a * e - b * d) / det;
  return inv;
}

/** Convenience: 4 corners of a [size × size] axis-aligned square at origin. */
export function squareCorners(size: number): Quad {
  return [
    { x: 0, y: 0 },
    { x: size - 1, y: 0 },
    { x: size - 1, y: size - 1 },
    { x: 0, y: size - 1 },
  ];
}

export function pointsForQuad(q: Quad): Point[] {
  return [q[0], q[1], q[2], q[3]];
}
