# Dokumen Serah Terima (Handoff) — Brawl Amped: 3D Arena

**Dari:** Antigravity Agent (Remote Cloud VM)  
**Kepada:** Codex (di MacBook milik user)  
**Tanggal:** 26 Desember 2026  
**Repositori GitHub:** `https://github.com/brianpb9/getamped-mobile-3d` (branch `main`)  
**Live Production (Google Cloud Run):** `https://getamped-mobile-3d-816019241839.asia-southeast1.run.app` (revision `getamped-mobile-3d-00014-r7j`, Ready=True)

---

## 1. Visi Proyek & Konteks User

- **Judul Game:** **Brawl Amped: 3D Arena**
- **Konsep:** Game fighting arena 3D mobile-first yang menggabungkan keseruan **GetAmped** (karakter chibi, item/botol arena, ring-out, jurus aksesoris) dan **Brawlhalla** (kombo snappy, triple jump, recovery, ground pound, chase dodge, gravity cancel, damage-color knockback, homepage 3-kolom horizontal).
- **Target:** Rilis komersial **Google Play Store** (target 1 juta download). Semua **24 skin** dan **16 jurus** saat ini sengaja **di-unlock gratis** (free beta).
- **Alur UI (terinspirasi proses `mahjongkuy.id`, bukan gameplay mahjong):**
  1. Dashboard / Homepage 3-kolom horizontal (gaya Brawlhalla, mobile landscape 16:9 & portrait).
  2. Pilih Karakter (4 Style, 24 Skin, 16 Jurus, Trail, Title) di Avatar Studio 3D.
  3. Waiting Room (isi bot otomatis, quick switcher skin/jurus, chat, WebRTC voice call, voice notes).
  4. Pilih Arena (6 arena 3D).
  5. Loading → Battle → Layar Hasil (Reward + Ranked Elo MMR) → Rematch / Ganti Karakter.
- **Preferensi User (penting untuk Codex):**
  - User berbahasa Indonesia, suka komunikasi langsung, to the point, dan **sangat tegas soal kejujuran skor** (jangan melebih-lebihkan skor atau mengklaim 10/10 kalau masih ada celah nyata).
  - User mengutamakan **kualitas visual 3D, efek skill anime (Kamehameha, Chidori, Rasengan, Kage Bunshin, dll.), suara/SFX di setiap jurus, dan respons kontrol instan (zero delay)** di layar horizontal HP (`844×390`) maupun portrait (`390×844`).
  - Semua karakter/skill terinspirasi pop-culture anime/superhero tapi tidak copy-paste nama/hak cipta secara mentah.

---

## 2. Status Saat Ini & Penilaian Jujur (**9.4 / 10**)

| Aspek | Skor | Ringkasan Kondisi Terkini |
|---|---|---|
| **UI, Homepage & HUD** | **9.8** | Homepage 3-kolom horizontal (Nano Banana 2 art), chip & leaderboard Ranked MMR (`TOP MMR` vs `TOP SKOR`), lencana tier SVG (Bronze–Legend), Battle HUD v2 (potret lawan + fallback emblem, hati nyawa, HP%, radial cooldown tombol skill, ikon `AMBIL` + semua senjata punya SVG fallback, popup aman dari timer/pinggir layar, layar hasil 2-kolom landscape). |
| **Art 2D** | **9.7** | 24 potret skin `.webp`, 32 ikon combat/skill/item `.webp`, 6 preview arena, logo, background homepage/lobby, 2 banner patch, PWA icons, plus aset Play Store (`store/feature_graphic_1024x500.png` & `store/icon_512.png`). |
| **Combat & Game Feel** | **9.7** | Zero-delay inputs, hit/jump/roll cancels, triple jump, aerial recovery, ground pound, chase dodge, gravity cancel, True Combo vs String, damage-color knockback, KO Blast Beam, **AMP Overdrive combo-breaker burst**, Dramatic Finish slow-mo, Sudden Death overtime, Pro AI v2, dan **Practice Lab** interaktif (`∞ MP`, mode dummy `DIAM/GUARD/LAWAN`, ganti 16 jurus live, reset AMP 100%). |
| **Visual 3D & Animasi** | **9.5** | Karakter chibi Blender 4.0 bertulang asli (**19 bones, 14 keyframed animations**, `fighter_skinned.glb`), semua 10 headgear & rambut di-resculpt 360° tanpa botak/clipping (`headgear.glb`), anime cel-shading (`MeshToonMaterial` + Fresnel rim light + inverted-hull outline + contact shadows), kamera framing dinamis (karakter 28–30% tinggi layar), Lobby 3D Hero Showcase podium, dan **semua 6 arena 3D** sudah di-upgrade dengan landmark Blender & animasi lingkungan. |
| **VFX Skill** | **9.6** | Library VFX shader ter-pool (`src/vfx_skills.js`, 0 alokasi per-frame) untuk semua 16 jurus + hit sparks per senjata + impact frame + directional camera shake + KO slow-mo + Overdrive burst. |
| **Audio** | **8.8** | 16 teriakan suara jurus + 16 SFX 3-lapis jurus + 10 SFX item + 14 announcer + 5 BGM mastered `-16 LUFS` (`bgm_lobby`, `bgm_battle`, `bgm_battle2`, `bgm_battle3`, `bgm_climax`), iOS silent-WAV unlocker. **Batas jujur:** suara vokal masih sintesis `espeak-ng`, belum dubber manusia asli / neural TTS premium. |
| **Multiplayer & Netcode** | **9.1** | WebSocket rooms, anti-cheat & state/hit validation, rate limiting, client-side interpolation buffer (100–250ms), prediction/reconciliation (`p_correct`), 20s disconnect grace & session resume, Ranked Elo MMR, WebRTC voice call + voice notes, `/health` & `/api/health`. **Batas jujur:** penyimpanan profil & MMR masih file JSON di `/tmp` (hilang saat container Cloud Run cold-restart). |
| **Siap Play Store** | **9.0** | PWA manifest + SW, `capacitor.config.json` + auto API origin di `store.js` & `multiplayer.js`, `twa-manifest.json`, `public/.well-known/assetlinks.json`, `privacy.html` & `terms.html` (ID+EN), panduan lengkap & teks listing di `docs/PLAYSTORE.md`, feature graphic & icon 512px. **Batas jujur:** belum di-compile jadi `.aab` dan belum pakai SHA-256 Play Console & email kontak asli. |

---

## 3. Setup & Perintah Penting di MacBook

### Prasyarat Lokal
- **Node.js 22+** (`npm install`, `npm run dev`, `npm run build`, `npm start`)
- **Opsional — jika mau rebuild aset 3D GLB:** Blender 4.0+ CLI (`blender -b -P scripts/...`)
- **Opsional — jika mau rebuild aset Audio MP3:** Python 3 + `numpy` + `scipy` + `ffmpeg` + `espeak-ng`
- **Opsional — jika mau build APK/AAB Play Store:** Android Studio / JDK 17 + Capacitor CLI (`npx cap add android`) atau Bubblewrap CLI (`@bubblewrap/cli`)

### Perintah Harian
```bash
# Clone / update repo di MacBook
git clone https://github.com/brianpb9/getamped-mobile-3d.git
cd getamped-mobile-3d
npm install

# Cek sintaks seluruh JS
node --check server.mjs && for f in src/*.js; do node --check "$f" || exit 1; done

# Jalankan dev mode (Vite frontend)
npm run dev

# Build produksi & jalankan full server (static dist/ + WebSocket + API)
npm run build
PORT=8080 node server.mjs
# Akses http://localhost:8080 dan cek http://localhost:8080/health
```

### Rebuild Aset Blender & Audio (Opsional)
```bash
# 1. Skinned chibi fighter (19 bones, 14 animations -> public/models/fighter_skinned.glb)
blender -b -P scripts/build_skinned_fighter.py
node scripts/inspect_skinned_glb.mjs

# 2. Headgear & Arena Props (-> public/models/headgear.glb & arena_props.glb)
blender -b -P scripts/build_hero_assets_glb.py
# Hanya rebuild arena_props.glb tanpa menyentuh headgear.glb:
blender -b -P scripts/build_hero_assets_glb.py -- --arena-only

# 3. Modular chibi & weapons legacy/fallback (-> public/models/chibi_fighter.glb & weapons.glb)
blender -b -P scripts/build_fighter_glb.py

# 4. Studio Audio (announcer & BGM) + Skill/Item Audio
python3 scripts/build_studio_audio.py
python3 scripts/build_skill_audio.py          # opsional: --only voices|sfx|items|announcer|bgm
```

### Deploy Produksi (Google Cloud Run — Starter Tier)
> **PENTING:** Selalu jalankan `npm run build && npm prune --omit=dev` sebelum deploy Cloud Run agar `dist/` fresh dan upload ramping.
```bash
npm install --no-audit --no-fund
npm run build
npm prune --omit=dev

CLOUDSDK_CORE_INTERACTIVE_UX_STYLE=OFF gcloud alpha run deploy getamped-mobile-3d \
  --project="upbeat-renderer-t4flp" \
  --billing-project="upbeat-renderer-t4flp" \
  --source . --no-build --base-image=nodejs22 --run-upload \
  --region=asia-southeast1 --allow-unauthenticated \
  --labels=managed-by=antigravity --max=1 --no-cpu-boost --quiet
```
- **Vercel:** `vercel.json` sudah siap dengan header cache immutable (`/art`, `/assets`, `/models`, `/audio`, `/icons`). Jika frontend di-host di Vercel, `src/multiplayer.js` dan `src/store.js` otomatis mengarahkan WebSocket & `/api/*` ke backend Cloud Run.

---

## 4. Arsitektur & Inventaris Lengkap Seluruh File

### A. Root Configuration & Entry Files
| File | Baris | Fungsi |
|---|---:|---|
| `index.html` | 857 | Shell HTML: Canvas WebGL + 2D HUD Canvas, Brawlhalla 3-kolom homepage, modal 5-step flow (Avatar Studio, Waiting Room, Arena Pick, Leaderboard Ranked/Skor, Profile, Settings, Daily Rewards, Store, Combo Guide), touch HUD (`#touchHud`, tombol PUNCH/SMASH/JUMP/ROLL/SKILL/AMP), overlay hasil (`#resultOverlay`), esports banner, tutorial HUD, link Privacy & Terms. |
| `server.mjs` | 2,811 | Server Node.js HTTP + WebSocket (`ws`). Melayani `dist/`, MIME types lengkap (`.glb`, `.mp3`, `.webp`, `.webmanifest`, `.json`), cache immutable, routing `/privacy` & `/terms`, `/.well-known/`, `/health` & `/api/health` (plus `/healthz`), `/api/leaderboard` (`?sort=mmr`), `/api/profile` (cloud sync + recovery code `AMP-XXX`), WebSocket room manager, 20 bot, quick-match, WebRTC signaling + voice notes, **anti-cheat & state/hit validation**, rate limiting, 20s disconnect grace + session resume, dan **Ranked Elo MMR engine** (`/tmp/brawl_amped_mmr.json` & `/tmp/brawl_amped_profiles.json`). |
| `package.json` | 18 | Dependencies: `three@^0.182.0`, `ws@^8.23.4`; devDependencies: `vite@^6.0.0`. |
| `vite.config.js` | 25 | Konfigurasi Vite build dengan `manualChunks` (`vendor-three`, `engine-3d`, `engine-audio`). |
| `capacitor.config.json` | 36 | Konfigurasi Capacitor Android (`appId: id.brawlamped.arena`, `appName: Brawl Amped`, `webDir: dist`, landscape, HTTPS scheme). |
| `twa-manifest.json` | 42 | Manifest Bubblewrap Trusted Web Activity mengarah ke Cloud Run (`fullscreen`, `landscape`, start URL `/?source=twa`). |
| `vercel.json` | 59 | Konfigurasi rewrite SPA & header cache untuk deploy opsional ke Vercel. |
| `.firebaserc` / `.gcloudignore` / `.gitignore` | — | Metadata deploy GCP/Firebase & ignore git. |
| `docs/PLAYSTORE.md` | — | Panduan step-by-step build APK/AAB (TWA & Capacitor), keystore/SHA-256, checklist Play Console, dan copywriting Store Listing lengkap (ID + EN). |

### B. Source Code Frontend (`src/` — 15 file, ~39.700 baris)
| File | Baris | Tanggung Jawab Utama |
|---|---:|---|
| `src/main.js` | 4,298 | Game loop utama, input zero-delay (virtual joystick + touch + keyboard), fisika 3D, combat engine (light/heavy/aerial/smash/grab/guard/cancel/True Combo vs String), implementasi semua **16 jurus** termasuk 2 shadow clone otonom, **AMP Overdrive Awakening** (combo-breaker + aura 8 detik), **Interactive Practice Lab** (`#practiceLabBar`), **Dynamic Battle Framing Camera** (`updateBattleFramingCamera` dengan safe window HUD landscape & portrait), Dramatic Finish slow-mo, Sudden Death overtime, Pro AI v2, 2D HUD overlay & clamped combat popups, integrasi `vfx_skills.js`, `audio.js`, `multiplayer.js`, dan `ui.js`. |
| `src/scene3d.js` | 8,029 | Engine Three.js: renderer, PMREM `RoomEnvironment`, cel-shading 4-band (`MeshToonMaterial` + outlines), loader non-blocking untuk seluruh GLB (`fighter_skinned.glb`, `headgear.glb`, `weapons.glb`, `arena_props.glb`, `chibi_fighter.glb`, plus `custom_skins.json` Opsi 2), integrasi rig skinned ke bone anchors (`head`, `chest`, `lowerarm_L`), animasi lobby hero showcase podium, contact drop shadows, ground cracks, afterimages, GC hex platform, victory confetti, item hologram pedestals, dan update loop arena (flame torches, petals, lava, orbital rings, lighthouse beam). |
| `src/skinned.js` | 518 | Runtime karakter skinned (`/models/fighter_skinned.glb`): `loadSkinnedFighter()`, `createSkinnedInstance()` via `SkeletonUtils.clone`, recolor 5 slot material (`Skin`, `Body`, `Accent`, `Hair`, `Eyes`), `createSkinnedOutlineMaterial()` (inverted hull + `polygonOffset`), `applyAnimeRimToToon()` Fresnel rim light, bone anchors, `AnimationMixer` crossfade, dan `fighterAnimState()` mapper. |
| `src/arenas.js` | 2,371 | Definisi geometri & dekorasi 6 arena (`colosseum`, `dojo`, `rooftop`, `magma`, `station`, `harbor`), `buildArenaDecor()`, `buildBlenderStageProps()`, instanced particles (kelopak sakura, bara magma, bokeh neon, dust motes), kualitas adaptif (`opts.isFast`). |
| `src/textures.js` | 1,776 | Generator tekstur prosedural ber-cache (lantai travertine Colosseum, tatami Dojo, wet-roof roughness Rooftop, sci-fi holographic floor grid Station, glowing lava veins Magma, ocean waves Harbor, billboard cyberpunk, light beams, lobby energy ring). |
| `src/skins.js` | 2,133 | Roster **24 skin** (`ANIME_SKINS`, `ANIME_SKIN_MAP`) — semuanya unlocked, plus builder headgear/cape/aura 3D dengan flag `userData.keepWithBlenderHeadgear = true` untuk aksesoris non-rambut (ikat kepala, blindfold, pita, mata solar). |
| `src/accessories.js` | 589 | Definisi **16 jurus/aksesoris** (`ACCESSORIES`): `blaze`, `katana`, `cannon`, `wings`, `frost`, `giant`, `shadow`, `dragon`, `chidori`, `rasengan`, `bunshin`, `repulsor`, `batarang`, `heatvision`, `scythe`, `boots`. |
| `src/items.js` | 1,658 | Definisi **10 item arena** (`ITEM_MAP`: `bottle`, `emptyBottle`, `bat`, `hammer`, `pistol`, `bomb`, `iceOrb`, `rocket`, `shield`, `mjolnir`), model 3D item + swap `weapons.glb`. |
| `src/vfx_skills.js` | 1,523 | Library VFX shader ter-pool (`VfxSkills`): 2 instanced particle draw calls + 107 mesh pool (1 additive shader multi-mode), 0 alokasi per-frame. Menangani semua 16 jurus, `ampOverdriveBurst()`, `ampOverdriveAura()`, hit sparks per jenis senjata, tiered camera shake, impact frames, speed lines, dan KO slow-mo. |
| `src/audio.js` | 4,595 | `AudioEngine` + `haptics`: warm mastering chain, iOS silent-WAV unlocker & `audioSession = 'playback'`, lazy decode MP3 setelah gestur pertama, `skillVoice(id)`, `skillSfx(id)`, `skillAudio(id)`, `itemSfx(type)`, `announce(key)`, rotasi acak 3 BGM battle (`battle`/`battle2`/`battle3`) + `lobby` + `climax`, fallback synthesizer penuh. |
| `src/ui.js` | 3,141 | Controller seluruh UI: homepage 3-kolom, 5-step modal flow, Avatar Studio, Waiting Room (chat, voice notes, WebRTC voice call, seat MMR pill), Leaderboard (`TOP MMR` vs `TOP SKOR`), Profile + Cloud Recovery Code, `mmr_update` banner di Result Overlay, Tutorial 30 detik, PWA install prompt, dan **Battle HUD v2** (`drawFighterHudCards`, `getHudPortrait`, `preloadHudPortraits`). |
| `src/style.css` | 5,123 | Seluruh styling responsif landscape `844×390` & portrait `390×844`, homepage 3-kolom, modal flow, Battle HUD v2 (radial skill cooldown `--skill-cd`, touch targets ≥48px), Result Overlay 2-kolom landscape. |
| `src/store.js` | 2,622 | Penyimpanan profil localStorage (`brawlkuy_profile_v1`), unlock-all migration, Ranked MMR tiers (`MMR_TIERS`, `getMmrTierInfo`, `applyMmrSnapshot`), sinkronisasi `/api/profile` & `/api/leaderboard`, auto routing origin ke Cloud Run untuk build **Capacitor APK** & **Vercel**. |
| `src/multiplayer.js` | 1,310 | WebSocket client (`mp`): auto-reconnect & **session resume** (via `sessionStorage`), ping/RTT clock sync tiap 2.5s + ping badge, **client-side interpolation buffer** untuk lawan, sequence tracking + `p_correct` reconciliation, `reportMatchResult()`, WebRTC voice signaling, auto Cloud Run WS origin untuk Capacitor/Vercel. |
| `src/icons.js` | 829 | Mapping seluruh ikon combat & senjata (`COMBAT_ICONS`, `getPunchIconSvg`, `getSkillIconSvg`), wrapper `.tac-art-wrap` dengan **inline SVG fallback** untuk setiap tombol (termasuk `pickup`/`AMBIL` & `iceOrb`), preloader ikon, dan **SVG Rank Tier Crests** (`Bronze` s/d `Legend`). |

### C. Generator Scripts (`scripts/` — 6 file)
| File | Baris | Output & Fungsi |
|---|---:|---|
| `scripts/build_skinned_fighter.py` | 1,035 | Blender 4.0: membuat mesh chibi smooth (5 slot material), 19-bone armature, auto-weights + rigid head/fist/boot pass, ground-contact pass, dan 14 keyframed actions (`idle`, `run`, `jump`, `fall`, `punch1`, `punch2`, `punch3`, `kick`, `smash`, `hurt`, `dodge`, `guard`, `victory`, `ko`) → `public/models/fighter_skinned.glb` (482 KB). |
| `scripts/build_hero_assets_glb.py` | 2,017 | Blender 4.0: membangun 10 headgear + `ValkyrieWings` dengan BVH clearance check otomatis (`>= +0.84u` di luar skull) → `public/models/headgear.glb` (664 KB), serta 10 landmark arena (`ColosseumPillar`, `ToriiGate`, `StoneLantern`, `CyberBillboard`, `MagmaTurbine`, `SciFiPylon`, `BasaltSpire`, `HarborLighthouse`, `HarborCrane`, dll.) → `public/models/arena_props.glb` (402 KB). Mendukung flag `--arena-only`. |
| `scripts/build_fighter_glb.py` | 1,802 | Blender 4.0: membangun modular rig fallback + 4 torso archetypes (`public/models/chibi_fighter.glb`, 344 KB) dan 8 senjata 3D (`public/models/weapons.glb`, 178 KB). |
| `scripts/inspect_skinned_glb.mjs` | 44 | Script Node + `GLTFLoader` untuk inspeksi bone, mesh, animasi, dan ukuran `fighter_skinned.glb`. |
| `scripts/build_studio_audio.py` | 1,122 | Python/scipy/ffmpeg/espeak-ng: generator awal 14 announcer + 3 BGM utama (`bgm_lobby`, `bgm_battle`, `bgm_climax`), mastering `-16.4 LUFS`. |
| `scripts/build_skill_audio.py` | 1,286 | Python/scipy/ffmpeg/espeak-ng: generator 16 voice shouts + 16 SFX 3-lapis jurus (`public/audio/skills/`), 10 SFX item (`public/audio/items/`), upgrade 14 announcer (`public/audio/announcer/`), dan 2 BGM battle baru (`bgm_battle2.mp3`, `bgm_battle3.mp3`), semua terukur `-16` s/d `-17.2 LUFS`. |

### D. Static Assets (`public/` & `store/`)
- **`public/models/` (2.1 MB total):**
  - `fighter_skinned.glb` (482 KB) — karakter skinned utama (19 bones, 14 animasi)
  - `headgear.glb` (664 KB) — 10 headgear + sayap Valkyrie bebas clipping
  - `arena_props.glb` (402 KB) — 10 landmark arena 3D
  - `chibi_fighter.glb` (344 KB) — fallback modular + 4 torso archetype
  - `weapons.glb` (178 KB) — 8 senjata arena Blender
  - `custom_skins.json` (170 B) — manifest drop-in Opsi 2 untuk karakter `.glb` kustom (saat ini `{ "skins": {} }`)
- **`public/art/`:**
  - `logo.webp`, `home_sky_bg.webp`, `dashboard_bg.webp`, `waiting_bg.webp`, `patch_action.webp`, `patch_legends.webp`
  - `arenas/` (6 file): `colosseum`, `dojo`, `harbor`, `magma`, `rooftop`, `station` (`.webp`)
  - `skins/` (24 file): `amber`, `cobalt`, `crimson`, `cursedeyes`, `cyberpunk`, `emerald`, `goldking`, `ironmech`, `kitsuneblade`, `lightningclan`, `nightbat`, `onepunch`, `pirate`, `reaper`, `saiyan`, `sakura`, `scythelord`, `shinobi`, `slayer`, `solarknight`, `spiderred`, `surveyblade`, `valkyrie`, `vikingking` (`.webp`)
  - `icons/` (32 file): 16 `skill_*.webp` + `punch`, `smash`, `jump`, `roll`, `grab`, `pickup`, `bottle`, `bottle_throw`, `bat`, `hammer`, `pistol`, `bomb`, `rocket`, `shield`, `mjolnir` (`.webp`)
- **`public/audio/`:**
  - `announcer/` (14 `.mp3`): `ready`, `fight`, `ko`, `ringout`, `double_ko`, `triple_ko`, `unstoppable`, `dramatic_finish`, `victory`, `first_strike`, `sudden_death`, `time_up`, `chidori`, `rasengan`
  - `skills/` (32 `.mp3`): `<skillId>_voice.mp3` & `<skillId>_sfx.mp3` untuk seluruh 16 jurus
  - `items/` (10 `.mp3`): `bat`, `bomb`, `bottle`, `emptyBottle`, `hammer`, `iceOrb`, `mjolnir`, `pistol`, `rocket`, `shield`
  - 5 BGM `.mp3`: `bgm_lobby`, `bgm_battle`, `bgm_battle2`, `bgm_battle3`, `bgm_climax`
- **`public/icons/` & PWA/Legal:**
  - `icon-192.png`, `icon-512.png`, `apple-touch-icon.png`, `manifest.json`, `sw.js`
  - `privacy.html`, `terms.html` (Indonesia + English), `.well-known/assetlinks.json` (template SHA-256)
- **`store/` (Aset Google Play Console):**
  - `feature_graphic_1024x500.png` (1024×500)
  - `icon_512.png` (512×512)

---

## 5. Daftar Hal Penting & Jebakan Teknis (Jangan Sampai Regresi!)

1. **Urutan anak `headGroup` di `src/scene3d.js` adalah KONTRAK KETAT:**
   - Indeks `0..3` wajib selalu `[headSphere, earL, earR, faceDecal]`. `_applyBlenderHeadgearToRig()` menyembunyikan anak indeks `4+` KECUALI yang bertanda `userData.keepWithBlenderHeadgear = true`. Jangan ubah indeks `0..3`, dan selalu tandai aksesoris non-rambut (headband, pita, blindfold, goggles) dengan `keepWithBlenderHeadgear = true`.
2. **Skinned Head & Headgear Clearance:**
   - `fighter_skinned.glb` punya ukuran kepala referensi `~10.51 × 10.15 × 9.68`. Jika menambah headgear baru di `build_hero_assets_glb.py`, wajib pakai `add_conformed_head_shell()` dan pastikan clearance `>= +0.8u` di seluruh permukaan (termasuk tengkuk belakang) agar tidak z-fighting/botak saat kamera zoom dekat (28–30% tinggi layar).
3. **Cloud Run memblokir path berakhiran `z`:**
   - `/healthz` mengembalikan 404 di frontend Google Cloud Run. Selalu pakai `/health` atau `/api/health` untuk monitoring & healthcheck.
4. **iOS Safari / WebView Audio Unlock:**
   - Jangan ubah alur post-gesture `AudioContext` init, `navigator.audioSession.type = 'playback'`, dan silent-WAV unlocker di `src/audio.js` — itu yang memperbaiki bug audio bisu di iPhone/iOS.
5. **Dual-Call Throttle Audio Skill:**
   - `main.js` memanggil fungsi `playChidori()`/`special(aid)` sekaligus `AudioEngine.skillVoice?.(aid)`/`skillSfx?.(aid)` secara defensif. `audio.js` sudah mengatur cooldown `0.28s` (voice) & `0.07s` (SFX) supaya tidak dobel. Jangan hapus throttle ini.
6. **Zero-Delay Combat:**
   - `EffectComposer` sengaja dimatikan (`useComposer = false`) di mode FAST/HIGH agar input tidak delay dan FPS stabil di HP. Semua VFX skill ada di `src/vfx_skills.js` dengan object pooling tanpa alokasi per-frame.
7. **Service Worker Cache:**
   - Jika suatu saat mengubah aset statis secara besar-besaran, bump versi cache di `public/sw.js` agar perangkat yang sudah install PWA mengambil aset terbaru.

---

## 6. Roadmap Selanjutnya untuk Codex di MacBook (Menuju 10.0 / 10 Komersial)

Urutan prioritas paling berdampak untuk dikerjakan Codex bersama user di MacBook:

1. **Upgrade Suara Vokal (Audio 8.8 → 10.0):**
   - Ganti 16 file `public/audio/skills/*_voice.mp3` dan 14 file `public/audio/announcer/*.mp3` dengan rekaman voice actor manusia atau neural TTS anime berkualitas tinggi (misal ElevenLabs / Fish Audio / Kokoro / rekaman mic), lalu normalisasi ke `-16 LUFS` (format drop-in, tidak perlu ubah kode JS).
2. **Database Permanen & Autentikasi (Multiplayer/Cloud 9.1 → 10.0):**
   - Ganti penyimpanan file `/tmp/brawl_amped_profiles.json` dan `/tmp/brawl_amped_mmr.json` di `server.mjs` dengan **Firestore / Supabase / Postgres** agar profil, coin, dan Ranked Elo MMR tidak pernah reset saat container Cloud Run scale-to-zero.
   - Tambahkan **Firebase Auth / Google Play Games Sign-In** untuk login satu klik & cloud save lintas HP.
3. **Build & Testing `.aab` / `.apk` di Android Nyata (Play Store 9.0 → 10.0):**
   - Ganti email placeholder `support@brawlamped.id` di `public/privacy.html` & `public/terms.html` dengan email support asli user.
   - Jalankan workflow Capacitor (`npx cap add android && npx cap sync android`) atau Bubblewrap TWA sesuai `docs/PLAYSTORE.md`.
   - Masukkan SHA-256 Play App Signing & Upload Key asli ke `public/.well-known/assetlinks.json`, deploy ulang, lalu uji di HP Android fisik (cek FPS, sentuhan multi-touch joystick + tombol skill, audio, dan WebRTC mic permission).
4. **Opsional — Skin 3D Karakter Kustom (Opsi 2 `custom_skins.json`):**
   - Engine di `src/scene3d.js` sudah mendukung drop-in `.glb` humanoid rig kustom per skin via `public/models/custom_skins.json` (misal hasil Meshy/Tripo3D + Mixamo). Kalau ada skin unggulan yang mau dibuat siluet 3D-nya benar-benar unik (misal Mecha/Valkyrie/Reaper), cukup taruh `.glb` di `public/models/custom/` dan daftarkan di `custom_skins.json`.
5. **Monetisasi & Retensi Play Store (jika siap scale ke 1M download):**
   - Google Play Billing / AdMob rewarded ads (misal 2× koin harian), Season Pass, dan sistem Friend Invite link (`?room=XXXX`).

---

## 7. Prompt Pembuka Siap Pakai untuk Codex di MacBook

User bisa langsung paste kalimat ini ke Codex setelah buka repo di MacBook:

> Baca `HANDOFF.md` di root repo ini sampai selesai. Kita melanjutkan pengembangan **Brawl Amped: 3D Arena** dari commit terbaru di `main`. Setelah baca `HANDOFF.md`, konfirmasi kamu paham arsitektur, file-file, dan pantangan regresinya, lalu bantu aku jalankan secara lokal di MacBook dan kita lanjut eksekusi roadmap menuju rilis Google Play Store 10/10.
