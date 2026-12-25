# Brawl Amped — Google Play Store Packaging Guide

Two supported packaging routes:

| Route | What ships | Best for |
|---|---|---|
| **A. Trusted Web Activity (Bubblewrap)** — *recommended* | Thin Android shell that opens the live Cloud Run site fullscreen in Chrome | Always up to date (no store update for web changes), smallest APK, multiplayer works out of the box |
| **B. Capacitor** | `dist/` bundled inside the APK (WebView), talks to Cloud Run for WS/API | Offline single-player, more native control |

App identity (both routes):

- **Package / appId:** `id.brawlamped.arena`
- **App name:** `Brawl Amped` (store title: *Brawl Amped: 3D Arena*)
- **Orientation:** landscape
- **Live URL:** https://getamped-mobile-3d-816019241839.asia-southeast1.run.app
- **Privacy policy:** https://getamped-mobile-3d-816019241839.asia-southeast1.run.app/privacy.html
- **Terms:** https://getamped-mobile-3d-816019241839.asia-southeast1.run.app/terms.html

---

## 0. Prerequisites

```bash
# Node 18+ (22 recommended), JDK 17, Android SDK (Bubblewrap can download both for you)
node -v
java -version          # must be 17
npm i -g @bubblewrap/cli   # Route A
```

A Google Play Console developer account (one-time USD 25) is required.

> Before packaging, deploy the current web build so `/manifest.json`, `/icons/icon-512.png`,
> `/privacy.html` and `/.well-known/assetlinks.json` are live on Cloud Run.
> Check: `curl -s https://getamped-mobile-3d-816019241839.asia-southeast1.run.app/health`
> (note: use `/health` — Cloud Run reserves `/healthz`).

---

## Route A — Trusted Web Activity with Bubblewrap (recommended)

### A1. Generate the Android project

The repo already contains [`twa-manifest.json`](../twa-manifest.json). From a clean folder:

```bash
mkdir -p android-twa && cd android-twa
cp ../twa-manifest.json .
bubblewrap init --manifest https://getamped-mobile-3d-816019241839.asia-southeast1.run.app/manifest.json
# When prompted, keep: packageId id.brawlamped.arena, orientation landscape, display fullscreen.
# Let it create a NEW signing key -> ./android.keystore, alias "brawlamped". BACK IT UP + remember the passwords.
```

(If you prefer to reuse the checked-in config exactly: `bubblewrap update` after copying `twa-manifest.json`.)

### A2. Build the AAB + APK

```bash
bubblewrap build
# Outputs:
#   app-release-bundle.aab   -> upload to Play Console
#   app-release-signed.apk   -> sideload test: adb install app-release-signed.apk
```

Bump versions for every new upload: edit `appVersionCode` (+1) and `appVersionName` in `twa-manifest.json`, then `bubblewrap update && bubblewrap build`.

### A3. Digital Asset Links (removes the browser URL bar)

1. Get the **upload key** fingerprint:
   ```bash
   keytool -list -v -keystore android.keystore -alias brawlamped | grep SHA256
   ```
2. After the first upload, open Play Console → *Test and release → Setup → App signing* and copy the
   **App signing key certificate SHA-256** (Google re-signs your app with this key).
3. Put **both** fingerprints into [`public/.well-known/assetlinks.json`](../public/.well-known/assetlinks.json)
   (replace the two `REPLACE_WITH_...` values, format `AA:BB:...`).
4. `npm run build` and redeploy Cloud Run. Verify:
   ```bash
   curl -i https://getamped-mobile-3d-816019241839.asia-southeast1.run.app/.well-known/assetlinks.json
   # expect HTTP 200 + Content-Type: application/json
   ```
   Google's checker: https://developers.google.com/digital-asset-links/tools/generator

If the URL bar still shows in the app, the fingerprints don't match the key that signed the installed build.

---

## Route B — Capacitor (bundled web assets)

The repo contains [`capacitor.config.json`](../capacitor.config.json) (`webDir: dist`, landscape).

```bash
npm i -D @capacitor/cli
npm i @capacitor/core @capacitor/android @capacitor/splash-screen @capacitor/screen-orientation
npm run build                 # produces dist/
npx cap add android           # first time only, creates ./android
npx cap sync android
```

Lock landscape in `android/app/src/main/AndroidManifest.xml` on the main `<activity>`:

```xml
android:screenOrientation="sensorLandscape"
android:configChanges="orientation|keyboardHidden|keyboard|screenSize|locale|smallestScreenSize|screenLayout|uiMode"
```

Add the microphone permission (voice chat) next to `INTERNET`:

```xml
<uses-permission android:name="android.permission.RECORD_AUDIO" />
<uses-permission android:name="android.permission.MODIFY_AUDIO_SETTINGS" />
```

> The bundled app runs from `https://localhost`, so online features must point to Cloud Run.
> `src/multiplayer.js` automatically uses the Cloud Run WSS URL when `window.Capacitor.isNativePlatform()`
> is true. Leaderboard/profile `fetch` calls in `src/store.js` must also use the absolute Cloud Run origin
> in the native shell (CORS is already `*` on `/api/*`).

Build a signed release:

```bash
cd android
keytool -genkeypair -v -keystore brawlamped-upload.jks -alias brawlamped -keyalg RSA -keysize 2048 -validity 10000
# configure signingConfigs.release in app/build.gradle (storeFile, storePassword, keyAlias, keyPassword)
./gradlew bundleRelease     # -> app/build/outputs/bundle/release/app-release.aab
./gradlew assembleRelease   # -> app/build/outputs/apk/release/app-release.apk
```

Or open in Android Studio: `npx cap open android` → *Build → Generate Signed Bundle / APK*.

---

## Play Console checklist

1. **Create app** → name *Brawl Amped: 3D Arena*, default language *Indonesian (id-ID)*, Game, Free.
2. **App content**
   - Privacy policy URL: `/privacy.html` (full URL above)
   - Ads: **No ads**
   - App access: all features available without login
   - Content rating (IARC questionnaire): cartoon/fantasy violence, user-to-user chat & voice → expect *PEGI 7–12 / Teen*
   - Target audience: 13+ (do **not** select under-13 groups — the game has open chat/voice)
   - Data safety: collects *App activity (in-game stats)*, *App info & performance*, optional *Audio (voice, not stored)*; data **not shared**, encrypted in transit (HTTPS/WSS), deletion on request
3. **Store listing** — text below, plus graphics:
   - App icon 512×512 PNG (use `public/icons/icon-512.png`)
   - Feature graphic 1024×500 PNG/JPG
   - ≥ 2 phone screenshots (landscape 1920×1080 recommended), optional 7"/10" tablet screenshots
4. **Testing → Internal testing** → upload the `.aab`, add testers, roll out; then Closed testing (new personal accounts need 12+ testers for 14 days before Production) → Production.
5. Update `assetlinks.json` with the Play App Signing SHA-256 (Route A) and redeploy.

---

## Store listing text

### Title (≤ 30 chars)
- **ID:** `Brawl Amped: 3D Arena`
- **EN:** `Brawl Amped: 3D Arena`

### Short description (≤ 80 chars)
- **ID:** `Brawler arena 3D online! 24 skin gratis, 16 jurus, ranked MMR & voice chat.`
- **EN:** `Online 3D arena brawler! 24 free skins, 16 skills, ranked MMR & voice chat.`

### Full description — Bahasa Indonesia

```
Brawl Amped: 3D Arena adalah game fighting arena 3D yang seru dan cepat — terinspirasi GetAmped dan Brawlhalla, dibuat khusus untuk HP!

🔥 FITUR UTAMA
• Pertarungan 3D real-time: combo ringan & berat, smash bertenaga, guard, roll, dan grab-suplex
• Ring-out! Hajar lawan sampai terlempar keluar arena — makin tinggi damage, makin jauh terpental
• 24 skin karakter GRATIS & 16 jurus spesial bertema pop-culture
• 4 gaya bertarung: Fighter, Spy, Esper, dan Armor — masing-masing punya kekuatan unik
• 6 arena 3D: Colosseum, Rooftop, Magma, Dojo, Harbor, dan Station
• Sudden Death dramatis dan slow-motion KO!

🌐 MULTIPLAYER ONLINE
• Quick Match 1 tap — langsung ketemu lawan atau ditemani bot
• Buat room privat dan undang teman pakai kode
• Mode FFA, 1v1, dan 2v2
• Ranked MMR (Elo) dan papan peringkat global
• Voice call & voice note di dalam room
• Netcode tangguh: interpolasi halus, indikator ping, dan auto-reconnect

🎮 RAMAH HP
• Kontrol sentuh joystick + tombol yang responsif
• Getaran (haptic), grafis bisa diatur, ringan dimainkan
• Main offline melawan bot dengan 3 tingkat kesulitan

Gratis dimainkan, tanpa iklan. Ajak temanmu dan buktikan siapa raja arena!
```

### Full description — English

```
Brawl Amped: 3D Arena is a fast, fun 3D arena fighting game — inspired by GetAmped and Brawlhalla and built for mobile!

🔥 FEATURES
• Real-time 3D combat: light & heavy combos, charged smashes, guard, roll, and grab-suplex
• Ring-outs! Launch opponents off the stage — the more damage, the farther they fly
• 24 FREE character skins & 16 pop-culture inspired special skills
• 4 fighting styles: Fighter, Spy, Esper and Armor — each with unique strengths
• 6 3D arenas: Colosseum, Rooftop, Magma, Dojo, Harbor and Station
• Dramatic Sudden Death and slow-motion KOs!

🌐 ONLINE MULTIPLAYER
• One-tap Quick Match — instantly find opponents or fill with bots
• Create private rooms and invite friends with a code
• FFA, 1v1 and 2v2 modes
• Ranked MMR (Elo) and a global leaderboard
• In-room voice call & voice notes
• Robust netcode: smooth interpolation, live ping indicator and auto-reconnect

🎮 MOBILE FRIENDLY
• Responsive touch joystick + buttons
• Haptics, adjustable graphics, lightweight
• Play offline against bots with 3 difficulty levels

Free to play, no ads. Bring your friends and prove who rules the arena!
```

### Category & tags
- Category: **Game → Action** (alt: Arcade)
- Tags: Brawler, Fighting, Multiplayer, Arena, Casual PvP
- Contact email: set a real support address (the legal pages use the placeholder `support@brawlamped.id`)
