import RNFS from 'react-native-fs';
import * as jpeg from 'jpeg-js';
import { decode as b64Decode, encode as b64Encode } from 'base-64';

/**
 * Decode a JPEG file at `path` (file:// or absolute) into RGBA pixels.
 * Returns null if read or decode fails.
 *
 * Important: jpeg-js needs a Buffer; we polyfilled global.Buffer in index.js.
 */
export async function readJpegAsRGBA(
  path: string,
): Promise<{ data: Uint8ClampedArray; width: number; height: number } | null> {
  try {
    const stripped = path.replace(/^file:\/\//, '');
    const base64 = await RNFS.readFile(stripped, 'base64');
    const bin = base64ToUint8(base64);
    // useTArray: true -> output is Uint8Array; we widen to Uint8ClampedArray.
    const decoded = jpeg.decode(bin, { useTArray: true });
    return {
      data: new Uint8ClampedArray(decoded.data.buffer, decoded.data.byteOffset, decoded.data.byteLength),
      width: decoded.width,
      height: decoded.height,
    };
  } catch (e) {
    return null;
  }
}

/**
 * Encode an RGBA buffer as JPEG and return a data:URI suitable for
 * <Image source={{ uri }}/>. Quality 0..100.
 */
export function rgbaToJpegDataUri(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  quality = 85,
): string {
  const data = new Uint8Array(rgba.buffer, rgba.byteOffset, rgba.byteLength);
  const out = jpeg.encode({ data, width, height }, quality);
  const b64 = uint8ToBase64(out.data);
  return `data:image/jpeg;base64,${b64}`;
}

/* ----- base-64 helpers (RN doesn't ship atob/btoa with Uint8 plumbing) ----- */

function base64ToUint8(b64: string): Uint8Array {
  const raw = b64Decode(b64);
  const len = raw.length;
  const out = new Uint8Array(len);
  for (let i = 0; i < len; i++) out[i] = raw.charCodeAt(i);
  return out;
}

function uint8ToBase64(u8: Uint8Array): string {
  let bin = '';
  const chunk = 0x8000;
  for (let i = 0; i < u8.length; i += chunk) {
    bin += String.fromCharCode.apply(null, Array.from(u8.subarray(i, i + chunk)));
  }
  return b64Encode(bin);
}
