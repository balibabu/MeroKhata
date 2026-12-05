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
| Storage | `react-native-keychain` for the app-lock PIN and the Gemini API key (Android Keystore) |
| AI | Ask AI: Gemini `generateContent` over REST with function calling, two read-only tools over Firestore, model picked and probed per key |
| Android | `com.balibabu.merokhata`, Kotlin 2.4, AGP 9.2, Gradle 9.4 |

## Project layout

```
App.tsx                  providers (theme, auth, workspaces, ai settings, lock, sheets, toast) + root navigator
src/
  theme/                 color tokens (light/dark), typography, ThemeProvider
  components/            reusable UI kit (Button, Card, Input, Segment, Chip, Sheet, Toast, ...)
  icons/                 SVG icon paths
  models/                Entry, Workspace, UserProfile, Period, Totals types
  data/                  category catalog, currencies, workspace emojis
  lib/                   dates, money formatting, Firebase access, error mapping, useToday
  utils/                 date ranges, period buckets and totals key ranges, dashboard aggregation (entries or totals), entry insights for Ask AI, grouping, filtering, answer text parsing
  services/              auth, Firestore (users, workspaces, entries, entry queries, entry pages, day/month totals, account), Keychain
  services/ai/           Gemini REST client (errors, transport, response parsing), model ranking and probing (models.ts), date ranges, tools, prompt, agent loop, Keystore credential
  state/                 AuthProvider, WorkspacesProvider, useEntryPages, AppLockProvider, PreferencesProvider, AiSettingsProvider
  features/              auth, workspace, dashboard (usePeriodSummary), entries (list, filters, entry form, date filter), settings, ask (Ask AI screen), lock, shell (tabs, sheets)
  navigation/            root navigator, param lists, navigation ref
android/                 native project (package com.balibabu.merokhata, google-services.json)
firestore.rules          security rules (deploy with `bun run deploy:rules`)
scripts/                 test-firestore-rules.ts: behaviour tests for the rules (run with `bun run test:rules`)
.firebaserc              default Firebase project (merokhata-e8429)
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

The project `merokhata-e8429` is fully wired:

1. The Firestore database `(default)` exists (production mode) and the rules in [firestore.rules](firestore.rules) are deployed.
2. Email/Password sign-in is enabled (`Authentication → Sign-in method`). A test account exists: `test@gmail.com` / `tester12345`.
3. `android/app/google-services.json` is wired to the Android package `com.balibabu.merokhata`.
4. The Firebase CLI on this machine is logged in (credentials in `~/.config/configstore/firebase-tools.json`) and `.firebaserc` selects the project, so deploys need no extra flags.

### Changing the security rules

Edit `firestore.rules`, prove the behaviour against the real rules engine, then deploy:

```sh
bun run test:rules      # 76 allow/deny cases run through the Firebase Rules API (compiles + evaluates)
bun run deploy:rules    # bunx firebase-tools deploy --only firestore:rules,indexes
```

`test:rules` refreshes the CLI access token itself; set `FIREBASE_ACCESS_TOKEN` to use a different token. On a headless machine, log in with `bunx firebase-tools login --no-localhost`, open the printed URL, then finish with `bunx firebase-tools login <code>`.

### What the rules enforce

- Users can read and write only their own `users/{uid}` document.
- A workspace is readable by its members and by invitees (`memberUids` / `invitedEmails`); only the owner may delete it or manage invites and members.
- Creating a workspace requires the creator to be the sole member and owner, with no invitees.
- Joining (adding yourself) requires your email to be in `invitedEmails`; leaving (removing yourself) is not allowed for the owner; members never gain rights over other members; `members` keys and `memberUids` must stay in sync and the owner cannot change.
- Entries are readable and writable only by workspace members, must have a positive numeric `amount`, a `type` of `income` or `expense`, string `category` and `note`, a timestamp `date`, and `createdBy` must be the writer on create and can never change afterwards.
- The day and month totals under a workspace (`days/{YYYY-MM-DD}`, `months/{YYYY-MM}`) are readable and writable only by members, may only contain numeric `income`, `expense`, `entries`, `version` and a `categories` map limited to the expense category keys, their ids must be calendar keys, and only the owner may delete them (as part of deleting the workspace).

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
bun run test:rules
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

Release APKs are signed with all three schemes (v1 JAR, v2, v3) from the one release key, carry all four ABIs (`arm64-v8a`, `armeabi-v7a`, `x86`, `x86_64`) and are 16 KB page aligned, so the same file installs on any phone running Android 7.0 or newer.

### Installing the release APK on a phone

The signature is verified with `apksigner`, so an install failure on a specific phone is always one of these:

| Symptom | Cause | Fix |
| --- | --- | --- |
| "App not installed" / `INSTALL_FAILED_UPDATE_INCOMPATIBLE` | A build signed with another key is already installed (the debug APK is debug-signed) | Uninstall `com.balibabu.merokhata` on that phone, then install again |
| "App not installed" / `INSTALL_FAILED_OLDER_SDK` | Phone runs Android below 7.0 | Not supported; `minSdk` is 24 |
| "Blocked by Play Protect" / "Unknown app" | Play Protect warns about self-signed apps | Open the warning, choose "Install anyway"; on Xiaomi/Oppo/vivo also allow "Install unknown apps" for the file manager you used |
| "There was a problem parsing the package" | The file was truncated in transit (chat apps, email) | Copy the file over USB or re-download; compare the SHA-256 with `sha256sum app-release.apk` |
| `INSTALL_FAILED_INSUFFICIENT_STORAGE` | Less free space than the ~92 MB APK plus extraction | Free up space |

`adb install -r app-release.apk` prints the exact `INSTALL_FAILED_*` reason, which is the fastest way to tell which case applies.

## Edge-to-edge and system bars

`targetSdk` is 36, so Android 15+ forces the app to draw behind a transparent status bar and navigation bar and stops resizing the window for the keyboard. React Native turns its edge-to-edge flag on automatically only where the OS enforces it; below Android 15 the window keeps opaque system bars and still resizes for the keyboard, which is what `adjustResize` depends on. The rules for all UI code:

- Screens use `Screen` (or `useSafeAreaInsets()` directly): top padding `insets.top`, bottom padding `insets.bottom` (both are 0 below Android 15).
- The tab bar and toast are positioned `insets.bottom` above the screen edge.
- Every bottom sheet goes through `Sheet`/`ConfirmSheet`. Both set `topInset` to the status-bar height and pad content by `useSheetBottomPadding()` (`insets.bottom`, dropped while the keyboard is shown). From Android 15 the window no longer resizes for the keyboard, so gorhom runs in `adjustPan` + `interactive` mode there and lifts the sheet itself from React Native's keyboard events; below Android 15 the manifest's `adjustResize` still resizes the window, so gorhom stays in `adjustResize` mode and lets the window do it (lifting it too would raise the sheet twice).
- All sheet content lives inside the container gorhom measures: dynamic sizing gives the content container a fixed `height` with `overflow: hidden`, so anything rendered as a sibling of the `BottomSheetScrollView`/`BottomSheetView` (including the header) would be invisible to that measurement and clip the bottom of the form. `Sheet` therefore renders its header as the first child of the measured container, and `ConfirmSheet` uses `BottomSheetView` rather than a plain `View`.
- Every text field in a sheet must be a `BottomSheetTextInput`. gorhom only lifts a sheet above the keyboard after one of its own inputs reports focus; a plain `TextInput` leaves the keyboard event pending and the sheet stays under the keyboard on Android 15+. `Sheet` and `ConfirmSheet` wrap their content in `SheetInputProvider`, so an `Input` rendered inside them automatically uses the sheet input (the `sheet` prop is only needed for an `Input` rendered elsewhere but presented inside a sheet).
- `KeyboardAvoidingView` inside a `Modal` (the lock screen) uses `behavior={KEYBOARD_AVOID_BEHAVIOR}`: `padding` from Android 15, where the Modal window no longer resizes, and nothing below, where it does.

## Sheets

- **Stacking.** Every sheet and the confirm dialog uses `stackBehavior="push"`, so a sheet opened from another sheet (date picker over the entry form, delete confirmation over the entry actions, password prompt over the workspace menu) slides in above it and the sheet below stays mounted and keeps its state. gorhom 5.2's default `switch` behaviour minimizes the lower sheet, but its modal marks a minimized sheet as dismissed (the `onChange(-1)` that precedes `onClose` overwrites the `MINIMIZING` status) and unmounts it, which closed the entry form as soon as the date picker opened.
- **Horizontal scrolling inside a sheet.** The sheet's content pan gesture starts only on vertical movement (`activeOffsetY={[-10, 10]}`) and fails once the finger moves sideways (`failOffsetX={[-10, 10]}`), so horizontal rows like the category chips keep their swipes instead of the gesture claiming them and cancelling the native scroller. Any new horizontal list inside a sheet inherits this from `Sheet`.
- **Date picker.** `pickDate` hides the keyboard before presenting the picker, and the picker sets `keyboardBehavior="extend"` so it always opens at its natural height over the form.
- **Header.** Sheets close through a cross button (`IconButton`) in the header; `dismissible={false}` hides it for sheets that require an explicit choice.
- **Android back button.** gorhom 5.2 does not handle the hardware back press at all: with a form open, the press went straight to React Navigation's container handler, which has nothing to go back to on the main screen, so the app merely moved to the background and the form was still open when the user returned. `SheetRegistryProvider` therefore keeps the stack of presented sheets (`present` pushes, `dismiss` and every `onDismiss` remove) and registers one `BackHandler` that dismisses the top sheet and consumes the press, so the date picker closes before the entry form under it and the confirm dialog before the sheet it was opened from. `BackHandler` calls the most recently registered listener first, and because child effects run before their parents' the registry's listener (an ancestor of the navigator) is always registered after React Navigation's, so it is always asked first. The confirm dialog registers under the name `confirm` like any other sheet, which is why `ConfirmProvider` must be mounted inside `SheetRegistryProvider` (as it is in `App.tsx`).

- **Date filter.** The gear at the right end of the entries search box opens `DateFilterSheet` with a From and a To row; each row uses the date picker stacked on top and applies straight away, a bound picked after the other swaps the two, and Clear drops both. One-sided ranges are allowed ("Since 1 Oct", "Until 31 Oct"); the active range is repeated under the search box with its own Clear button.

## Data model

```
users/{uid}                          displayName, email, theme, dashboardPeriod, lastWorkspaceId, createdAt
workspaces/{id}                      name, emoji, currency, ownerId,
                                     members{uid: {displayName, role, joinedAt}}, memberUids[],
                                     invitedEmails[], stats{income, expense, balance, entries}
workspaces/{id}/entries/{entryId}    type, amount, category, note, date, createdBy, createdAt, updatedAt
workspaces/{id}/days/{YYYY-MM-DD}    income, expense, entries, categories{Food: 120, …}, version
workspaces/{id}/months/{YYYY-MM}     income, expense, entries, categories{…}, version
```

`stats` on the workspace document is maintained with atomic increments on every entry write so the workspace list can show balances without reading all entries. The day and month totals are maintained the same way: every entry batch also merges `increment()` deltas into the entry's day and month document (two per edit when the date changes), so the dashboard never has to read the entries themselves. The category deltas go out as a nested map (`categories: { Food: increment(120) }`), never as dotted keys: the Android SDK's `update()` splits a key like `categories.Food` into a field path, but `set()` — with or without `merge` — keeps every key literal, so a dotted key is stored as a top-level field literally named `categories.Food`, which the rules reject and, because a batch is atomic, takes the whole entry down with it ("Entry not saved. Missing or insufficient permissions."). A totals document only counts as **built** once it carries the current `version`: writes never set it, `buildTotals` does. Unbuilt documents are rebuilt from the entries of that day or month in a transaction (which re-reads the document under the transaction lock, so an entry written concurrently either lands before the rebuild reads the entries or makes the commit retry), lazily, the first time a dashboard period needs them. Version 2 rebuilds every document once per phone: documents built while a phone still ran a build without totals maintenance (entries from such a build arrive without day or month deltas) could be stale, and the rebuild repairs them. Members are invited by email; the invitee accepts from the Workspace tab. Every workspace card shows the member count as before ("Only you", "3 members", "· invited") plus a small crown next to the name when the signed-in user owns it, so owned and shared workspaces can be told apart without opening the menu. Every card also has a ⋮ button that opens its menu: rename (owner), members, and delete (owner) or leave. Deleting asks for the account password, re-authenticates with Firebase and only then deletes the entries and totals in batches followed by the workspace document; a wrong password keeps the prompt open with an inline error.

## Active workspace

The last opened workspace is remembered in the profile (`users/{uid}.lastWorkspaceId`), so it survives restarts and follows the account to another phone. `WorkspacesProvider` resolves it in order: the workspace picked in this session, the remembered id, and only then the first workspace of the list. The profile arrives through its own listener, and because child effects run before their parents' the workspaces subscription is attached first and its cached snapshot lands first; the old code fell back to the first workspace and immediately wrote that fallback to the profile, overwriting the remembered id before it had even arrived. Two rules prevent that: the first-workspace fallback is only taken once the profile has been delivered (or has failed, so a broken profile never blocks the app), and nothing is recorded until then. While the active workspace is still being resolved the screens show a spinner (`resolving`) instead of flashing the first workspace's numbers, which also avoids subscribing to the wrong workspace's entry pages. A remembered id that no longer resolves (the user left or the workspace was deleted) falls through to the first workspace and is corrected in the profile; a pick made before the profile has arrived is kept in session state and recorded as soon as it lands.

## Reads

Firestore bills one read per document the **server** sends: a listener's first snapshot, then only the documents that change, and a listener that reconnects within 30 minutes resumes for free while one that reconnects later is billed its whole result set again. Reads therefore have to scale with what is on screen, not with how many entries a workspace has:

- **Entries tab.** `useEntryPages` keeps one live listener per page of 50 entries (`orderBy('date', 'desc')`, each later page `startAt` the previous page's last document, one extra document so the overlap is visible). Scrolling near the end attaches the next page; every page stays live, so edits by other members show up wherever they are. The pages are merged by id and sorted in memory. When newer entries push the tail of a page past the anchor of the next page, a small inclusive `startAt … endAt` listener fills the gap between the two documents. Searching or filtering runs over the loaded pages and keeps loading more until the whole history has been scanned or nothing more exists, so a search still finds entries from years ago at the cost of reading them once (from the cache whenever they have been synced before). A date range is not filtered in memory: `dateRangeConstraints` adds `where('date', '>=', from)` / `where('date', '<', day after to)` to every page query (the same single-field index on `date`), so the range pages through its own history from the first document and `useEntryPages` restarts when the range changes.
- **Dashboard.** `usePeriodSummary` reads totals documents instead of entries: the days of the week or month so far (at most 31 small documents), and for Year and All the whole months plus the days of the current month (so future-dated entries are excluded exactly as before). The summary is computed by `summarizeTotals`. Unbuilt totals are rebuilt in the background; while any are missing the period falls back to the old path (a date-bounded entries listener answered from the offline cache) after a short grace period when online, immediately when offline. Writes never mark a document as built, so the first entry of a day after an upgrade triggers one rebuild instead of trusting a partial total.
- **Writes** cost one document per entry plus the workspace stats and the day and month totals (two to four documents per batch). The rules `get()` the workspace once per totals document, which counts as a read.

The first dashboard visit after upgrading reads each period's entries once to build its totals (about the same as a single load under the old model); after that a cold start costs at most 31 reads for the Month view, 12 plus the current month for Year, and 50 for the first page of entries, whatever the history size.

## Offline

Firestore persistence is on (the Android default), so everything the app has loaded once is available without a network. Three things used to get in the way of that:

- **Reads never wait for a token.** The workspaces subscription and the entry pages attach straight from the cached sign-in. The Firestore SDK resolves its own auth token only when it opens a network stream, and a cached listener does not need one, so a subscription must not be gated on `getIdToken()`: after the one-hour token expires, that call needs the network, and gating on it turned "offline" into "Could not load workspaces" after a few retries. The profile check reads the cache first (`getDocFromCache`) and only asks the server when the profile has never been cached; the live profile arrives through `observeUserProfile` immediately, before that check finishes. Persistent cache index auto-creation is enabled in `src/lib/firebase.ts`, so queries that have never run online can also be answered from the cache. Totals documents are cached like everything else, so a dashboard whose totals are built works offline; rebuilding them needs a transaction, which the SDK only runs online, so the dashboard falls back to the entries in the cache while a document is unbuilt and offline.
- **Writes resolve when Firestore accepts them locally, not when the backend acknowledges.** In the Android SDK a write task settles only on the server's acknowledgement (and `waitForPendingWrites()` logs that it "will not complete until the network is enabled" when offline), so awaiting it left every sheet spinning forever without a network. Every user-facing write therefore goes through `trackWrite(label, write)` in `src/services/firestore/writes.ts`: the service returns at once, the listeners show the change immediately (Firestore applies it to the local cache before sending it), the write is counted as pending until it is acknowledged, and a server rejection (rules, invalid data) removes the change again and raises a toast "<Label> not saved. <reason>". Account and workspace deletion are the exception: they re-authenticate first, so they are online operations, and they still await every acknowledgement (`removeMemberWrite`/`removeInviteWrite`) so the pending writes are not orphaned when the account disappears. Transactions (`acceptInvite`) go straight to the backend and cannot run offline.
- **The state is visible.** `SyncBanner` at the top of each tab shows "Offline. Changes stay on this phone and sync when you are back online." when `@react-native-community/netinfo` reports no connection (or a connection without internet), and "Syncing N change(s)…" while writes are in flight; writes left over from a previous session are picked up through `waitForPendingWrites()` in `SyncMonitor`. Firestore's own connectivity monitor needs `ACCESS_NETWORK_STATE`, which the manifest declares explicitly.

## Dashboard periods

The Week / Month / Year switch selects the **current calendar period**, not a rolling window. Week runs Sunday to Saturday (the same first weekday as the date picker), Month is the 1st to the end of the month and Year is January to December. Totals only count entries dated up to now, "Avg per day" divides by the days elapsed so far, and the chart buckets are the days of the week, the weeks of the month (1–7, 8–14, …) and the months of the year. All keeps every month from the earliest one (or the last 90 days without one) to now, grouped into at most eight whole-month buckets labelled by their first month.

The selected period is remembered like the theme: `PreferencesProvider` echoes the tap in session state and writes `dashboardPeriod` to the profile (`users/{uid}`), `toUserProfile` falls back to Month for an unknown value, and the dashboard reads `profile.dashboardPeriod` once the profile has arrived. Because the dashboard waits for the profile anyway (the active workspace cannot be resolved before it), the remembered period is already there the first time the switch renders, so nothing flashes Month first.

## App lock

Settings → App lock asks for a 4-digit PIN (the system numeric keyboard, masked field, entered twice) that is stored in the Android Keystore through `react-native-keychain`. When enabled, the app locks every time it goes to the background; the lock screen uses the same masked field with the system keyboard (`PinField`), auto-focused unless a biometric prompt is about to open on its own. If the device has biometrics, an optional fingerprint/face unlock stores a second Keychain entry protected by the biometric key.

The lock is considered enabled as soon as a PIN entry exists (checked without touching the Keystore), so a Keystore read error can never silently disable it. If the saved PIN cannot be read, the lock screen says so instead of reporting a wrong PIN, and "Forgot PIN? Sign in again" re-authenticates with the Firebase account password, clears the lock and opens the Set PIN sheet. Listener failures from Firestore (for example a transient `permission-denied` while the auth token refreshes) are retried with backoff and also expose a "Try again" button.

## Ask AI (Gemini)

Settings → Ask AI stays off until a Gemini API key is saved. Turning the switch on opens a sheet that asks for a free Google AI Studio key (with a link to create one); "Verify and turn on" lists the key's models, ranks them, sends a one-word probe to the best candidates until one actually answers, and stores the key together with the resulting model order in the Android Keystore (`react-native-keychain`, device-bound, cleared when the switch is turned off after a confirmation). Only then does the sparkle button appear in the dashboard header, opening the Ask AI screen as a modal. Nothing AI-related ships in the APK: no key and no model id.

The model order is kept because free keys are capacity-constrained: when this was built, `gemini-3.8-flash` and its siblings answered 503 "high demand" while `gemini-3.5-flash-lite` worked, which is also what Google's own 404 message recommends. `pickModels` ranks stable flash-lite models first, then the `-latest` aliases, then plain flash, and skips everything that is not a chat model (TTS, image, robotics, embeddings, Gemma, …). The agent tries the models in order and only falls back on `unavailable` and `model_unavailable`; a rate limit or a bad key is reported, never retried.

The assistant is a function-calling loop in `src/services/ai/agent.ts`. The model receives a system instruction (today's date in Asia/Katmandu, the user's workspaces with ids, roles, member first names, currency and lifetime totals, and the rules below) plus two read-only tools, and the app executes the tool calls itself: the model never touches Firestore, so the security rules apply unchanged and a member cannot ask about a workspace they are not in.

- `summarize_entries(workspaceId, from, to)` reads the entries of the range in one query (the newest 2000, flagged when truncated) and returns totals, counts, average daily expense, breakdowns by category, member, month, day (up to 62 days) and weekday, and the five largest expenses, all computed by `summarizeRange` in `src/utils/entryInsights.ts`.
- `query_entries(workspaceId, from?, to?, type?, category?, text?, limit?)` lists up to 50 entries newest first with type, category and free-text filters applied in memory (`selectEntries`), and reports the true match count.

Every number in an answer therefore comes from code, never from the model's arithmetic; the rules in the prompt forbid estimating and ask for short plain-text answers in the user's language. Each tool call shows as a step while it runs ("Summarizing home · 2026-12-01 to 2026-12-03"). The loop stops after five tool rounds, sends the last six question and answer pairs as history, and renders only `**bold**` and bullet lines (`parseAnswer`).

Two details come from the live API rather than the docs. Model parts are echoed back verbatim, including the `thoughtSignature` the models attach to function calls: rebuilding a part from name and args is rejected with HTTP 400 ("Function call is missing a thought_signature"). And dates coming from the model are parsed strictly (`YYYY-MM-DD`, `YYYY-MM`, `YYYY`); anything else becomes an error result that the model explains.

Errors map to one sentence each: invalid key, model unavailable, rate limited (the free tier), Google unavailable, no network, timeout (45 s), stopped, blocked and empty. The screen offers "Try again" (re-asks the same question) and "Stop" (aborts the request). Ask AI needs a connection, so the composer is disabled offline and the sync banner says why.

Cost and privacy: a question costs two to four `generateContent` requests plus one Firestore read of the entries in range, usually served from the offline cache. The key is sent only to `generativelanguage.googleapis.com`. Tool results carry member display names, amounts, dates and notes, never uids or emails, and on the free tier Google may use the data it receives to improve its products, which the key sheet states. Verified live with English and Nepali questions; the unit tests (`gemini`, `agent`, `aiTools`, `entryInsights`, `aiRanges`, `askConversation`, `aiSettings`, `aiKeySheet`, `aiCredential`, `answerText`) script the model, the Keystore and the fetch transport.
