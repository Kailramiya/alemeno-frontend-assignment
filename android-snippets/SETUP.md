# Android-side setup checklist

After you run `npx @react-native-community/cli init AlemenoMarker --version 0.74.5`
and copy this project's `src/`, root files, and `package.json` over the freshly
generated ones, do the following Android-side tweaks before the first
`npm run android`.

## 1. AndroidManifest.xml

Paste the contents of `AndroidManifest.permissions.xml` (in this folder) into
`android/app/src/main/AndroidManifest.xml`, just above the `<application>` tag.

## 2. minSdkVersion ≥ 26

`react-native-vision-camera` v4 requires Android API 26+. Open
`android/build.gradle` and bump if necessary:

```gradle
buildscript {
    ext {
        buildToolsVersion = "34.0.0"
        minSdkVersion = 26              // <-- ensure ≥ 26
        compileSdkVersion = 34
        targetSdkVersion = 34
        ndkVersion = "26.1.10909125"
        kotlinVersion = "1.9.24"        // vision-camera prefers Kotlin 1.9+
    }
    ...
}
```

## 3. ProGuard / R8 (release builds only)

If you build a release APK, add these keep-rules to
`android/app/proguard-rules.pro`:

```
-keep class com.mrousavy.camera.** { *; }
-keep class com.facebook.jni.** { *; }
```

## 4. Build & run

From the project root:

```bash
npm install
npm run android        # debug build, installs onto a connected device/emulator
```

Once you are happy, build a release APK with:

```bash
cd android
./gradlew assembleRelease
# APK lands at android/app/build/outputs/apk/release/app-release.apk
```

(For a signed release you'll want to follow the standard RN signing flow with
`gradlew bundleRelease` or set up a keystore — see
https://reactnative.dev/docs/signed-apk-android.)
