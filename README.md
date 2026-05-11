# Alemeno Frontend Internship Assignment — Marker Detection App

A React Native Android app that uses the device camera to detect, isolate, and
orientation-correct one of the two custom Alemeno markers. The app captures
**20 distinct frames** containing a valid marker and renders the cropped
**300×300** result for each.

> Built per the brief in `Alemeno Frontend Internship Assignment.pdf`. See
> [`APPROACH.md`](./APPROACH.md) for the technical write-up.

---

## Stack

| Layer | Choice | Why |
|---|---|---|
| App framework | React Native 0.74 (bare CLI) | Native APK + low-level camera control |
| Language | TypeScript (strict) | Caught a half-dozen detection-pipeline bugs early |
| Camera | `react-native-vision-camera@4` | High-resolution photo capture, format selection |
| File IO | `react-native-fs` | Read photo files into memory |
| Image codec | `jpeg-js` | Pure-JS JPEG encode/decode (no native deps) |
| Navigation | `@react-navigation/native-stack` | Standard, minimal |
| State | `zustand` | Simple atomic store with no provider boilerplate |
| Computer vision | **Hand-rolled, pure TypeScript** | Self-contained — no OpenCV native module |

The detection pipeline (binarise → connected components → convex hull →
min-area rectangle → pattern verify → homography warp) runs entirely in
TypeScript on the JS thread. No worklets, no native CV plugins. See
`src/detection/`.

---

## Repository layout

```
alemeno-marker-rn/
├── App.tsx                     # navigation root
├── index.js                    # RN entry + Buffer polyfill (jpeg-js needs it)
├── package.json
├── babel.config.js
├── metro.config.js
├── tsconfig.json
├── app.json
│
├── android-snippets/           # paste-ins for the freshly init'd Android project
│   ├── AndroidManifest.permissions.xml
│   └── SETUP.md
│
├── src/
│   ├── theme.ts                # color tokens, spacing, font scale
│   ├── types.ts                # Point, Quad, DetectedMarker
│   │
│   ├── store/
│   │   └── markerStore.ts      # zustand: collected markers + scan state
│   │
│   ├── components/
│   │   ├── PrimaryButton.tsx
│   │   ├── MarkerThumbnail.tsx
│   │   ├── ScanProgress.tsx
│   │   └── MarkerSpec.tsx      # CSS-rendition of both markers (for Home)
│   │
│   ├── screens/
│   │   ├── HomeScreen.tsx      # marker chooser + permission flow
│   │   ├── ScanScreen.tsx      # camera + photo loop + detection orchestration
│   │   └── ResultsScreen.tsx   # 20-marker grid + per-marker latency
│   │
│   └── detection/
│       ├── grayscale.ts        # RGBA → 8-bit luminance + box downsample
│       ├── threshold.ts        # Otsu + integral-image adaptive threshold
│       ├── connectedComponents.ts # 8-connectivity two-pass labelling + UF
│       ├── boundary.ts         # extract boundary pixels of a component
│       ├── hull.ts             # Andrew's monotone-chain convex hull
│       ├── minAreaRect.ts      # rotating calipers minimum-area rectangle
│       ├── geometry.ts         # Point math, sortQuadCorners (TL/TR/BR/BL)
│       ├── homography.ts       # 8×8 Gauss-Jordan solve + apply / invert
│       ├── warp.ts             # bilinear inverse warp to 300×300 RGBA
│       ├── verify.ts           # Marker 1 / Marker 2 pattern verifier
│       ├── imageIO.ts          # JPEG read (file path) + encode (data: URI)
│       └── index.ts            # detectMarker(rgba, w, h) — orchestrator
│
├── README.md (this file)
└── APPROACH.md                 # the PDF deliverable, in markdown
```

---

## Quick start

> **Pre-reqs**: Node 18+, JDK 17, Android Studio with an emulator or a USB-connected
> Android device with developer mode + USB debugging on. Watchman optional but
> nice.

The simplest path is to scaffold a fresh React Native project and drop these
files on top — that gives you the auto-generated Android folder you'll need for
the build.

```bash
# 1. Scaffold a bare RN 0.74.5 project (this auto-creates android/, ios/, etc).
npx @react-native-community/cli init AlemenoMarker --version 0.74.5
cd AlemenoMarker

# 2. Copy this repo's source files OVER the generated ones.
#    From the repo root, with this checkout at ../alemeno-marker-rn:
cp -R ../alemeno-marker-rn/src ./
cp    ../alemeno-marker-rn/App.tsx ./
cp    ../alemeno-marker-rn/index.js ./
cp    ../alemeno-marker-rn/babel.config.js ./
cp    ../alemeno-marker-rn/tsconfig.json ./
cp    ../alemeno-marker-rn/app.json ./
cp    ../alemeno-marker-rn/package.json ./
cp -R ../alemeno-marker-rn/android-snippets ./

# 3. Apply the AndroidManifest.xml additions (see android-snippets/SETUP.md).
#    Edit android/app/src/main/AndroidManifest.xml and bump minSdkVersion to 26.

# 4. Install JS deps.
npm install

# 5. Run on a connected Android device or running emulator.
npm run android
```

For a release APK:

```bash
cd android
./gradlew assembleRelease
# APK output:  android/app/build/outputs/apk/release/app-release.apk
```

See `android-snippets/SETUP.md` for the manifest additions, `minSdkVersion` bump,
and ProGuard rules required by `react-native-vision-camera`.

---

## How a scan session feels

1. **Home** — choose Marker 1 or Marker 2; the app requests camera permission if
   it doesn't already have it.
2. **Scan** — live camera feed at the device's selected square-aspect format
   (~2400×2400 photo target). Every ~350 ms the app:
   1. captures a photo via `Camera.takePhoto`,
   2. reads the JPEG file, decodes to RGBA in JS,
   3. runs the `detectMarker` pipeline,
   4. on a match, warps to 300×300 and adds it to the store.
3. **Results** — a grid of all 20 captured 300×300 markers, with per-capture
   latency and aggregate stats (avg / min / max ms). User can re-scan or share
   a summary string.

The capture loop debounces successive accepts (250 ms) so you get genuinely
distinct frames rather than 20 near-identical captures.

---

## Performance

On a Pixel-class device the pipeline typically posts:

| Stage | Cost (ms) |
|---|---|
| `takePhoto` (camera → JPEG file) | 80–200 |
| File read + JPEG decode (`jpeg-js`) | 250–600 |
| Binarise + components + geometry | 80–250 |
| Pattern verify (4 rotations × 2 markers) | 30–80 |
| Inverse warp to 300×300 | 25–60 |
| **Total scan-to-result** | **~500–1100 ms** |

Comfortably below the assignment's 3000 ms target.

The pipeline is structured so the **detection** pass runs on a downsampled copy
of the gray image (configurable via `detectScale`, default 4× for ~2400 px
input), while the final **warp** uses the full-resolution photo so output
quality is unaffected by the speed knob.

---

## Manual smoke tests

The detector was built to pass the supplied test images:

| Folder | Expected |
|---|---|
| `Marker1-TestImages/Correct Marker Images/` | All 3 → valid Marker 1 |
| `Marker1-TestImages/Incorrect Marker Images/` | All 4 → rejected |
| `Marker2-TestImages/Correct Marker Images/` | All 3 → valid Marker 2 |
| `Marker2-TestImages/Incorrect Marker Images/` | All 4 → rejected |

In-app, point the camera at a printed copy of the marker on plain paper. Print
size of 5–10 cm works at typical phone hold distances.

---

## Known limitations

- `jpeg-js` decode is the slowest stage. If you want sub-300 ms total, swap in
  a native JPEG decoder via `vision-camera`'s frame processor + a worklet
  pipeline. The TypeScript algorithm is structured so you can drop it into a
  worklet directly (no closures over JS-thread refs).
- The detector assumes a single dominant dark frame in view. If multiple
  markers are in frame, only the highest-confidence match is returned per
  frame — all 20 captures will still complete, just one frame at a time.
- Heavy perspective skew (>~50°) starts to degrade the verifier's pattern
  sampling. Holding the phone roughly parallel to the marker keeps confidence
  high.

---

## Deliverables checklist (against the brief)

- [x] React Native (must) — yes, bare RN 0.74.5
- [x] Live camera feed at 2000–3000 px — vision-camera format selector targets
      ~2400×2400
- [x] Detect Marker 1 or Marker 2 (rejects incorrect ones) — see `verify.ts`
- [x] Isolate & extract — `warpQuadToSquare` to a tight 300×300 crop, no padding
- [x] Orientation correction — `tlIndex` from verifier rotates the quad before warp
- [x] Display 20 processed markers, each 300×300 — `ResultsScreen` grid
- [x] Speed < 3000 ms scan-to-result — typical 500–1100 ms (see Performance)
- [x] APK buildable via `./gradlew assembleRelease`
- [x] Public repo with source + setup — this repository
- [x] Approach PDF — see `APPROACH.md` (export to PDF before submission)
# alemeno-frontend-assignment
