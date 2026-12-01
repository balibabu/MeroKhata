# MeroKhata

MeroKhata ("my ledger") is an Android expense tracker built with React Native 0.88, TypeScript and Bun, backed by Firebase Authentication and Cloud Firestore. Sign in with email, create workspaces for yourself or your household, and track income and expenses with a live dashboard, searchable entries and an optional PIN / biometric app lock.

## Tech stack

| Layer | Choice |
| --- | --- |
| Runtime | React Native 0.88 (new architecture, Hermes), React 19, TypeScript 6 |
| Package manager | Bun (lockfile: `bun.lock`) |
| Backend | Firebase Auth (email + password), Cloud Firestore (real-time listeners, offline cache) |
| Navigation | React Navigation 7 (native stack + bottom tabs with a custom floating tab bar) |
| UI | Custom design system in `src/theme` + `src/components`, Bricolage Grotesque font, `react-native-svg` charts, `@gorhom/bottom-sheet` |
| Storage | `react-native-keychain` for the app-lock PIN (Android Keystore) |
| Android | `com.balibabu.merokhata`, Kotlin 2.4, AGP 9.2, Gradle 9.4 |

## Project layout

```
App.tsx                  providers (theme, auth, workspaces, lock, sheets, toast) + root navigator
src/
  theme/                 color tokens (light/dark), typography, ThemeProvider
  components/            reusable UI kit (Button, Card, Input, Segment, Chip, Sheet, Toast, ...)
  icons/                 SVG icon paths
  models/                Entry, Workspace, UserProfile, Period types
  data/                  category catalog, currencies, workspace emojis
  lib/                   dates, money formatting, Firebase access, error mapping
  utils/                 period buckets, dashboard aggregation, grouping, filtering
  services/              auth, Firestore (users, workspaces, entries, account), Keychain
  state/                 AuthProvider, WorkspacesProvider, AppLockProvider, PreferencesProvider
  features/              auth, workspace, dashboard, entries, settings, lock, shell (tabs, sheets)
  navigation/            root navigator, param lists, navigation ref
android/                 native project (package com.balibabu.merokhata, google-services.json)
firestore.rules          security rules (deploy with Firebase CLI)
```

## Environment

The Android toolchain on this machine lives in the home directory (no root required):

| Tool | Location |
| --- | --- |
| Bun 1.4 | `~/.nvm/versions/node/v24.21.0/bin/bun` |
| JDK 17 (Temurin) | `~/opt/jdk-17` |
| Android SDK (platform 37, build-tools 37.0.0, NDK 27.1, CMake 3.22) | `~/Android/Sdk` |

`~/.bashrc` exports `JAVA_HOME`, `ANDROID_HOME` and adds `platform-tools` / `cmdline-tools` to `PATH`. Open a new terminal (or `source ~/.bashrc`) before building. `android/local.properties` points Gradle at the SDK.

## Firebase setup

1. In the [Firebase Console](https://console.firebase.google.com/project/merokhata-e8429), open **Build → Firestore Database → Create database** (any region, production mode).
2. Deploy the security rules (one time, requires `firebase login`):
   ```sh
   bunx firebase login
   bunx firebase use merokhata-e8429
   bunx firebase deploy --only firestore:rules,indexes
   ```
   Until the rules are deployed the app cannot read or write data.
3. Email/Password sign-in is already enabled in the project (`Authentication → Sign-in method`).
4. `android/app/google-services.json` is wired to the Android package `com.balibabu.merokhata`.

## Development

```sh
bun install
bun start
```

In a second terminal:

```sh
bun run android
```

### Quality checks

```sh
bun run lint
bunx tsc --noEmit
bun run test
```

## Building installable artifacts

### Debug APK (all ABIs)

```sh
cd android && ./gradlew assembleDebug
```

Output: `android/app/build/outputs/apk/debug/app-debug.apk`

### Signed release AAB (Google Play)

```sh
cd android && ./gradlew bundleRelease
```

Output: `android/app/build/outputs/bundle/release/app-release.aab`

### Signed release APK

```sh
cd android && ./gradlew assembleRelease
```

Output: `android/app/build/outputs/apk/release/app-release.apk`

### Release signing

The release keystore was generated at `~/.keystores/merokhata-release.keystore` (alias `merokhata`). Its credentials live in `~/.gradle/gradle.properties`:

```
MEROKHATA_RELEASE_STORE_FILE=/home/nanobotuser/.keystores/merokhata-release.keystore
MEROKHATA_RELEASE_KEY_ALIAS=merokhata
MEROKHATA_RELEASE_STORE_PASSWORD=...
MEROKHATA_RELEASE_KEY_PASSWORD=...
```

Back the keystore and these values up somewhere safe: every Play Store upload must be signed with the same key. If the properties are missing, release builds fall back to the debug keystore.

## Data model

```
users/{uid}                          displayName, email, theme, lastWorkspaceId, createdAt
workspaces/{id}                      name, emoji, currency, ownerId,
                                     members{uid: {displayName, role, joinedAt}}, memberUids[],
                                     invitedEmails[], stats{income, expense, balance, entries}
workspaces/{id}/entries/{entryId}    type, amount, category, note, date, createdBy, createdAt, updatedAt
```

`stats` on the workspace document is maintained with atomic increments on every entry write so the workspace list can show balances without reading all entries. Members are invited by email; the invitee accepts from the Workspace tab.

## App lock

Settings → App lock asks for a 4-digit PIN that is stored in the Android Keystore through `react-native-keychain`. When enabled, the app locks every time it goes to the background. If the device has biometrics, an optional fingerprint/face unlock stores a second Keychain entry protected by the biometric key.
