import type { Quad } from '../types';
import { applyH, computeHomography, invertH, squareCorners } from './homography';

/**
 * Inverse-warp the quad-shaped region of the source RGBA image into a square
 * `outSize × outSize` RGBA image, using bilinear interpolation.
 *
 * For each output pixel we compute the corresponding source coordinate via
 * H_inv (mapping dst → src) and sample.
 */
export function warpQuadToSquare(
  src: Uint8Array | Uint8ClampedArray,
  srcW: number,
  srcH: number,
  quad: Quad,
  outSize: number,
): Uint8ClampedArray {
  const dst = squareCorners(outSize);
  const H = computeHomography(quad, dst);
  const Hi = invertH(H);

  const out = new Uint8ClampedArray(outSize * outSize * 4);
  for (let y = 0; y < outSize; y++) {
    for (let x = 0; x < outSize; x++) {
      const s = applyH(Hi, x, y);
      const sx = s.x;
      const sy = s.y;
      const oi = (y * outSize + x) * 4;
      if (sx < 0 || sy < 0 || sx >= srcW - 1 || sy >= srcH - 1) {
        out[oi] = 0;
        out[oi + 1] = 0;
        out[oi + 2] = 0;
        out[oi + 3] = 255;
        continue;
      }
      const x0 = sx | 0;
      const y0 = sy | 0;
      const fx = sx - x0;
      const fy = sy - y0;
      const i00 = (y0 * srcW + x0) * 4;
      const i10 = i00 + 4;
      const i01 = i00 + srcW * 4;
      const i11 = i01 + 4;
      const w00 = (1 - fx) * (1 - fy);
      const w10 = fx * (1 - fy);
      const w01 = (1 - fx) * fy;
      const w11 = fx * fy;
      out[oi] = w00 * src[i00] + w10 * src[i10] + w01 * src[i01] + w11 * src[i11];
      out[oi + 1] =
        w00 * src[i00 + 1] + w10 * src[i10 + 1] + w01 * src[i01 + 1] + w11 * src[i11 + 1];
      out[oi + 2] =
        w00 * src[i00 + 2] + w10 * src[i10 + 2] + w01 * src[i01 + 2] + w11 * src[i11 + 2];
      out[oi + 3] = 255;
    }
  }
  return out;
}
