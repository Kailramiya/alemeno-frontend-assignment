/**
 * Otsu's method: pick a single global threshold that maximises between-class variance.
 * Returns the threshold byte value (0..255) and the binary buffer (1 = foreground/dark).
 */
export function otsu(gray: Uint8Array, width: number, height: number): {
  threshold: number;
  binary: Uint8Array;
} {
  const hist = new Int32Array(256);
  const n = width * height;
  for (let i = 0; i < n; i++) hist[gray[i]]++;

  let total = n;
  let sum = 0;
  for (let t = 0; t < 256; t++) sum += t * hist[t];

  let sumB = 0;
  let wB = 0;
  let maxVar = -1;
  let threshold = 127;
  for (let t = 0; t < 256; t++) {
    wB += hist[t];
    if (wB === 0) continue;
    const wF = total - wB;
    if (wF === 0) break;
    sumB += t * hist[t];
    const mB = sumB / wB;
    const mF = (sum - sumB) / wF;
    const v = wB * wF * (mB - mF) * (mB - mF);
    if (v > maxVar) {
      maxVar = v;
      threshold = t;
    }
  }

  const binary = new Uint8Array(n);
  // 1 = foreground (dark) since marker is black on white.
  for (let i = 0; i < n; i++) binary[i] = gray[i] < threshold ? 1 : 0;
  return { threshold, binary };
}

/**
 * Mean-of-window adaptive threshold. Useful when global lighting is uneven.
 * blockSize must be odd (e.g. 31). C subtracted from local mean (e.g. 7).
 *
 * For speed we use an integral image so each pixel costs O(1).
 */
export function adaptiveThresholdMean(
  gray: Uint8Array,
  width: number,
  height: number,
  blockSize: number,
  C: number,
): Uint8Array {
  const n = width * height;
  const half = (blockSize - 1) >> 1;
  // Build integral image (extra row/col of zeros for clean indexing).
  const iw = width + 1;
  const ih = height + 1;
  const integral = new Float64Array(iw * ih);
  for (let y = 0; y < height; y++) {
    let rowSum = 0;
    for (let x = 0; x < width; x++) {
      rowSum += gray[y * width + x];
      integral[(y + 1) * iw + (x + 1)] = integral[y * iw + (x + 1)] + rowSum;
    }
  }
  const out = new Uint8Array(n);
  for (let y = 0; y < height; y++) {
    const y0 = Math.max(0, y - half);
    const y1 = Math.min(height - 1, y + half);
    for (let x = 0; x < width; x++) {
      const x0 = Math.max(0, x - half);
      const x1 = Math.min(width - 1, x + half);
      const a = integral[y0 * iw + x0];
      const b = integral[y0 * iw + (x1 + 1)];
      const c = integral[(y1 + 1) * iw + x0];
      const d = integral[(y1 + 1) * iw + (x1 + 1)];
      const area = (x1 - x0 + 1) * (y1 - y0 + 1);
      const mean = (d - b - c + a) / area;
      out[y * width + x] = gray[y * width + x] < mean - C ? 1 : 0;
    }
  }
  return out;
}
