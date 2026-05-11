/**
 * RGBA Uint8 (4-byte) buffer → grayscale Uint8 buffer using ITU-R BT.601 luminance.
 * Output is `width * height` bytes long.
 */
export function rgbaToGray(
  rgba: Uint8Array | Uint8ClampedArray,
  width: number,
  height: number,
): Uint8Array {
  const n = width * height;
  const out = new Uint8Array(n);
  let j = 0;
  for (let i = 0; i < n; i++) {
    const r = rgba[j];
    const g = rgba[j + 1];
    const b = rgba[j + 2];
    // 0.299 R + 0.587 G + 0.114 B, fixed-point friendly.
    out[i] = (r * 77 + g * 150 + b * 29) >>> 8;
    j += 4;
  }
  return out;
}

/**
 * Downsample a grayscale buffer by an integer factor using box filter.
 * Returns { data, width, height } at the new size.
 */
export function downsampleGray(
  src: Uint8Array,
  srcW: number,
  srcH: number,
  factor: number,
): { data: Uint8Array; width: number; height: number } {
  if (factor <= 1) return { data: src, width: srcW, height: srcH };
  const dstW = Math.floor(srcW / factor);
  const dstH = Math.floor(srcH / factor);
  const out = new Uint8Array(dstW * dstH);
  for (let y = 0; y < dstH; y++) {
    for (let x = 0; x < dstW; x++) {
      let acc = 0;
      const x0 = x * factor;
      const y0 = y * factor;
      for (let dy = 0; dy < factor; dy++) {
        const row = (y0 + dy) * srcW + x0;
        for (let dx = 0; dx < factor; dx++) {
          acc += src[row + dx];
        }
      }
      out[y * dstW + x] = acc / (factor * factor);
    }
  }
  return { data: out, width: dstW, height: dstH };
}
