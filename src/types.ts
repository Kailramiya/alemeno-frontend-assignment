/** A 2D point in image / marker space. */
export type Point = { x: number; y: number };

/** Four corners in canonical order: top-left, top-right, bottom-right, bottom-left. */
export type Quad = [Point, Point, Point, Point];

export type MarkerType = 'marker1' | 'marker2';

/** A successfully detected and extracted marker. */
export type DetectedMarker = {
  /** Unique id (uuid-ish, generated client-side). */
  id: string;
  /** Which of the two markers this is. */
  type: MarkerType;
  /** Base-64 encoded JPEG/PNG of the warped 300x300 marker (data-uri compatible). */
  base64: string;
  /** Image MIME type, e.g. 'image/jpeg' or 'image/png'. */
  mime: 'image/jpeg' | 'image/png';
  /** Detected quad in source frame, used for debug overlay. */
  sourceQuad: Quad;
  /** Source frame width / height. */
  frameWidth: number;
  frameHeight: number;
  /** ms since epoch the marker was captured at. */
  capturedAt: number;
  /** Detection latency in ms (frame in → result). */
  latencyMs: number;
};

/** Status of an ongoing scan session. */
export type ScanStatus =
  | { phase: 'idle' }
  | { phase: 'scanning'; collected: number; target: number }
  | { phase: 'done'; collected: number };
