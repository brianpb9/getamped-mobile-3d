import {
  ProfileStore, ALL_TITLE_IDS,
  TRAILS, SHOP_CATEGORIES, SHOP_CATALOG,
  loadProfile, setNickname, buyShopItem, equipItem, claimQuest,
  getRankInfo, getMmrTierInfo, getLevelInfo, getLeaderboard, isOwned,
  getSettings, updateSettings, getAchievements, claimAchievement,
  hasClaimableRewards, fetchGlobalLeaderboard, applyMmrSnapshot
} from './store.js';
import { getSkillIconUrl, getArenaArtUrl, getSkinArtUrl, getRankTierBadgeSvg, PATCH_ACTION_URL, PATCH_LEGENDS_URL, UI_ICONS } from './icons.js';
import { haptics } from './audio.js';
import { mp } from './multiplayer.js';

const BGM_TRACK_META = Object.freeze({
  shonen: { id: 'shonen', label: 'Shonen Rock', short: 'Shonen' },
  cyber:  { id: 'cyber',  label: 'Hyper Cyber', short: 'Cyber' },
  arcade: { id: 'arcade', label: 'Classic Arcade', short: 'Arcade' }
});
const BGM_TRACK_ORDER = ['shonen', 'cyber', 'arcade'];

function escHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function initBrawlKuyUI(ctx) {
  const { STYLES, ACCESSORIES, PALETTES, STAGES, Config, Game, AudioEngine, scene3d, buildLobbyPreview, startMatch, startOnlineMatch, returnToLobby, togglePause } = ctx;

  let activeShopCat = 'featured';
  let activeStudioTab = 'style';
  let activeCharTab = 'style';
  let activeRankSort = 'mmr';
  let ranksFetchSeq = 0;
  let latestMatchMmr = null;
  let waitTimerSec = 0;
  let waitInterval = null;
  let toastTimer = null;

  const $ = (id) => document.getElementById(id);

  function showToast(msg) {
    const el = $('toastBar');
    if (!el) return;
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add('hidden'), 2600);
  }

  function openModal(id) {
    ['charSelectModal', 'waitingModal', 'arenaSelectModal', 'openRoomsModal', 'friendsModal', 'matchSettingsModal', 'shopModal', 'profileModal', 'ranksModal', 'dailyModal', 'comboModal', 'settingsModal'].forEach((m) => {
      if (m !== id) $(m)?.classList.add('hidden');
    });
    $(id)?.classList.remove('hidden');
  }

  function closeModal(id) {
    $(id)?.classList.add('hidden');
  }

  function syncHapticsAndTrackUI(s = getSettings()) {
    const hapOn = s.hapticsEnabled !== false;
    const trk = BGM_TRACK_META[s.bgmTrack] || BGM_TRACK_META.shonen;
    $('dashHapticsBtn')?.classList.toggle('active-util', hapOn);
    if ($('btnHapticsBattle')) {
      $('btnHapticsBattle').textContent = hapOn ? 'VIB' : 'NO VIB';
      $('btnHapticsBattle').classList.toggle('active-util', hapOn);
    }
    if ($('btnWaitBgmTrack')) {
      $('btnWaitBgmTrack').innerHTML = `${UI_ICONS.music || ''} BGM: ${trk.short}`;
    }
  }

  function applySettings(s = getSettings()) {
    AudioEngine.setBgmVolume?.(s.bgmVol);
    AudioEngine.setSfxVolume?.(s.sfxVol);
    const hapOn = s.hapticsEnabled !== false;
    haptics?.setEnabled?.(hapOn);
    AudioEngine.setHapticsEnabled?.(hapOn);
    const trackId = BGM_TRACK_META[s.bgmTrack] ? s.bgmTrack : 'shonen';
    AudioEngine.setBgmTrack?.(trackId);
    document.body.classList.toggle('hud-sm', s.hudScale === 'sm');
    document.body.classList.toggle('hud-lg', s.hudScale === 'lg');
    Config.camShake = s.camShake !== false;
    Config.gfxQuality = s.gfxQuality || 'high';
    scene3d.setQuality?.(Config.gfxQuality);
    syncHapticsAndTrackUI(s);
  }
  applySettings();

  // Tactile arcade physical button press + shockwave ripple ring + crisp mobile haptic tap
  document.querySelectorAll('.touch-act-btn, .tac-btn').forEach((btn) => {
    const onDown = () => {
      btn.classList.add('is-tactile-press');
      haptics?.tap?.();
      const rip = document.createElement('span');
      rip.className = 'tac-ripple';
      btn.appendChild(rip);
      setTimeout(() => rip.remove(), 360);
    };
    const onUp = () => btn.classList.remove('is-tactile-press');
    btn.addEventListener('pointerdown', onDown, { passive: true });
    btn.addEventListener('pointerup', onUp, { passive: true });
    btn.addEventListener('pointercancel', onUp, { passive: true });
    btn.addEventListener('pointerleave', onUp, { passive: true });
  });

  function syncProfileToConfig() {
    const p = loadProfile();
    Config.style = p.equipped.style || 'fighter';
    Config.accessory = p.equipped.accessory || 'blaze';
    Config.palette = p.equipped.palette || 'crimson';
    Config.trail = p.equipped.trail || 'gold';
    Config.title = p.equipped.title || 'Rookie Brawler';
    Config.nickname = p.nickname || 'Fighter';
    return p;
  }

  function getLoadout() {
    const p = loadProfile();
    return {
      style: p.equipped.style,
      accessory: p.equipped.accessory,
      palette: p.equipped.palette,
      trail: p.equipped.trail,
      title: p.equipped.title
    };
  }

  function syncRoomProfile() {
    if (!mp.inRoom) return;
    const loadout = getLoadout();
    if (typeof mp.updateProfile === 'function') {
      mp.updateProfile({ name: Config.nickname, loadout });
    } else {
      mp.updateLoadout(Config.nickname, loadout);
    }
  }

  function refreshDashboard() {
    const p = syncProfileToConfig();
    const rk = getRankInfo(p.rankPoints);
    const mmrInfo = getMmrTierInfo(p.mmr);
    const lv = getLevelInfo(p.xp);
    if ($('dashCoins')) $('dashCoins').textContent = p.coins.toLocaleString('id-ID');
    if ($('dashGems')) $('dashGems').textContent = p.gems.toLocaleString('id-ID');
    if ($('shopCoins')) $('shopCoins').textContent = p.coins.toLocaleString('id-ID');
    if ($('shopGems')) $('shopGems').textContent = p.gems.toLocaleString('id-ID');
    if ($('dashNick')) $('dashNick').textContent = p.nickname || 'Fighter';

    // Top-left Ranked MMR chip
    const mmrChip = $('dashMmrChip');
    if (mmrChip) {
      mmrChip.dataset.tier = mmrInfo.id;
      mmrChip.title = `Ranked ${mmrInfo.name} (${mmrInfo.mmr} MMR • Peak ${p.mmrPeak || mmrInfo.mmr}) • ${rk.name} (${p.rankPoints} RP)`;
    }
    if ($('dashMmrIcon')) $('dashMmrIcon').innerHTML = getRankTierBadgeSvg(mmrInfo.name, 16);
    if ($('dashMmrTier')) {
      $('dashMmrTier').textContent = mmrInfo.name.toUpperCase();
      $('dashMmrTier').style.color = mmrInfo.color;
    }
    if ($('dashMmrVal')) $('dashMmrVal').textContent = `${mmrInfo.mmr} MMR`;
    if ($('dashMmrLv')) $('dashMmrLv').textContent = `Lv.${lv.level}`;

    // Top-right compact Ranked MMR pill
    if ($('dashRankBadge')) {
      $('dashRankBadge').innerHTML = `${getRankTierBadgeSvg(mmrInfo.name, 13)}<span>${mmrInfo.mmr}</span>`;
      $('dashRankBadge').style.color = mmrInfo.color;
      $('dashRankBadge').title = `Ranked ${mmrInfo.name} (${mmrInfo.mmr} MMR) • Lv.${lv.level}`;
    }

    const st = STYLES[Config.style] || STYLES.fighter;
    const ac = ACCESSORIES[Config.accessory] || ACCESSORIES.blaze;
    const pal = PALETTES.find((x) => x.id === Config.palette) || PALETTES[0];
    const skinUrl = getSkinArtUrl(pal.id);
    if ($('heroSkinPortrait')) $('heroSkinPortrait').src = skinUrl;
    if ($('dashAvatarImg')) $('dashAvatarImg').src = skinUrl;
    if ($('heroSkillBadge')) $('heroSkillBadge').src = getSkillIconUrl(ac.id);
    if ($('heroSkinName')) $('heroSkinName').textContent = (pal.name || 'Fighter').toUpperCase();
    if ($('heroFighterTag')) $('heroFighterTag').textContent = `${st.name} • ${ac.short}`;

    const modeLabels = { ffa: '4P FFA', '1v1': '1v1', '2v2': '2v2' };
    const stg = STAGES[Config.stage] || STAGES.colosseum;
    if ($('dashModeSummary')) $('dashModeSummary').textContent = `${modeLabels[Config.mode] || '4P FFA'} · ${stg.short}`;

    $('dailyDot')?.classList.toggle('hidden', !hasClaimableRewards(p));

    if (Game.phase === 'lobby') buildLobbyPreview();
  }

  // Populate all 6 arenas dynamically into Waiting Room & Create Friend Room selects
  const stageOptsHtml = Object.values(STAGES).map((st) => `<option value="${st.id}">${st.name} (${st.badge || st.short})</option>`).join('');
  if ($('waitStageSelect')) $('waitStageSelect').innerHTML = stageOptsHtml;
  if ($('createStageSel')) $('createStageSel').innerHTML = stageOptsHtml;

  // =========================================================================
  // MATCH SETTINGS MODAL (Mode / 6 Arenas / AI Difficulty)
  // =========================================================================
  function renderMatchSettings() {
    const modes = [{ id: 'ffa', l: '4P FFA', s: 'Bebas' }, { id: '1v1', l: '1 vs 1', s: 'Duel' }, { id: '2v2', l: '2 vs 2', s: 'Tim' }];
    $('modeBtns').innerHTML = modes.map((m) => `<button type="button" data-mode="${m.id}" class="pill-choice ${Config.mode === m.id ? 'active' : ''}"><span>${m.l}</span><span class="pill-sub">${m.s}</span></button>`).join('');
    $('stageBtns').innerHTML = Object.values(STAGES).map((st) => `<button type="button" data-stage="${st.id}" class="pill-choice ${Config.stage === st.id ? 'active' : ''}"><span><span class="swatch-inline" style="background:${st.previewColor || st.trim};"></span>${st.short}</span><span class="pill-sub">${st.badge || 'Arena'}</span></button>`).join('');
    const diffs = [{ id: 'easy', l: 'Easy', s: 'Santai' }, { id: 'normal', l: 'Normal', s: 'Seru' }, { id: 'hard', l: 'Hard', s: 'Pro' }];
    $('diffBtns').innerHTML = diffs.map((d) => `<button type="button" data-diff="${d.id}" class="pill-choice ${Config.difficulty === d.id ? 'active' : ''}"><span>${d.l}</span><span class="pill-sub">AI ${d.s}</span></button>`).join('');

    document.querySelectorAll('#modeBtns button').forEach((b) => { b.onclick = () => { AudioEngine.uiClick?.(); Config.mode = b.dataset.mode; renderMatchSettings(); refreshDashboard(); }; });
    document.querySelectorAll('#stageBtns button').forEach((b) => { b.onclick = () => { AudioEngine.uiClick?.(); Config.stage = b.dataset.stage; renderMatchSettings(); refreshDashboard(); }; });
    document.querySelectorAll('#diffBtns button').forEach((b) => { b.onclick = () => { AudioEngine.uiClick?.(); Config.difficulty = b.dataset.diff; renderMatchSettings(); }; });
  }

  // =========================================================================
  // AVATAR STUDIO DRAWER (Live 3D Preview Above!)
  // =========================================================================
  function openAvatarStudio(initialTab = null) {
    if (typeof initialTab === 'string' && initialTab) {
      activeStudioTab = initialTab;
      document.querySelectorAll('.s-tab').forEach((x) => {
        x.classList.toggle('active', x.dataset.stab === activeStudioTab);
      });
    }
    $('dashboardOverlay').classList.add('hidden');
    $('avatarStudioLayer').classList.remove('hidden');
    const p = loadProfile();
    $('studioNickInput').value = p.nickname;
    renderStudioTab();
  }

  function closeAvatarStudio() {
    $('avatarStudioLayer').classList.add('hidden');
    $('dashboardOverlay').classList.remove('hidden');
    refreshDashboard();
  }

  function renderStudioTab() {
    const p = loadProfile();
    const st = STYLES[p.equipped.style] || STYLES.fighter;
    $('studioStatWrap').classList.toggle('hidden', activeStudioTab !== 'style');
    $('statStr').style.width = st.stats.str + '%';
    $('statTec').style.width = st.stats.tec + '%';
    $('statSpd').style.width = st.stats.spd + '%';
    $('statJmp').style.width = st.stats.jmp + '%';
    $('statDef').style.width = st.stats.def + '%';

    const wrap = $('studioContent');
    wrap.classList.toggle('skin-portrait-grid', activeStudioTab === 'skin');
    if (activeStudioTab === 'style') {
      wrap.innerHTML = Object.values(STYLES).map((s) => `
        <button type="button" data-eq-kind="style" data-eq-id="${s.id}" class="pill-choice ${p.equipped.style === s.id ? 'active' : ''}">
          <span>${s.name}</span><span class="pill-sub">${s.tag}</span>
        </button>`).join('');
    } else if (activeStudioTab === 'skin') {
      wrap.innerHTML = PALETTES.map((pal) => {
        const active = p.equipped.palette === pal.id;
        return `<button type="button" data-eq-kind="palette" data-eq-id="${pal.id}" class="skin-portrait-card ${active ? 'active' : ''}">
          <img src="${getSkinArtUrl(pal.id)}" alt="${escHtml(pal.name)}" class="skin-portrait-img" loading="lazy" />
          <div class="skin-portrait-overlay">
            <span class="skin-portrait-name">${escHtml(pal.name)}</span>
            <span class="skin-portrait-sub">${active ? 'Dipakai ✓' : (pal.rarity || 'Gratis')}</span>
          </div>
          ${active ? '<span class="skin-portrait-check">✓</span>' : ''}
        </button>`;
      }).join('');
    } else if (activeStudioTab === 'acc') {
      wrap.innerHTML = Object.values(ACCESSORIES).map((a) => {
        const active = p.equipped.accessory === a.id;
        return `<button type="button" data-eq-kind="accessory" data-eq-id="${a.id}" class="pill-choice acc-art-card ${active ? 'active' : ''}">
          <img src="${getSkillIconUrl(a.id)}" class="acc-art-thumb" alt="" />
          <span class="acc-art-copy">
            <span class="acc-art-title">${a.short}</span>
            <span class="acc-art-sub">${active ? a.specialName + ' ✓' : a.specialName}</span>
          </span>
        </button>`;
      }).join('');
    } else if (activeStudioTab === 'trail') {
      wrap.innerHTML = Object.values(TRAILS).map((tr) => {
        const active = p.equipped.trail === tr.id;
        return `<button type="button" data-eq-kind="trail" data-eq-id="${tr.id}" class="pill-choice ${active ? 'active' : ''}">
          <span><span class="swatch-inline" style="background:${tr.color};"></span>${tr.name}</span>
          <span class="pill-sub">${active ? 'Aktif ✓' : `Gratis • ${tr.rarity}`}</span>
        </button>`;
      }).join('');
    } else {
      wrap.innerHTML = ALL_TITLE_IDS.map((t) => {
        const active = p.equipped.title === t;
        return `<button type="button" data-eq-kind="title" data-eq-id="${t}" class="pill-choice ${active ? 'active' : ''}">
          <span>${t}</span>
          <span class="pill-sub">${active ? 'Dipakai ✓' : 'Gratis • Unlocked'}</span>
        </button>`;
      }).join('');
    }

    wrap.querySelectorAll('button').forEach((btn) => {
      btn.onclick = () => {
        const res = equipItem(btn.dataset.eqKind, btn.dataset.eqId);
        if (res.ok) {
          AudioEngine.uiClick?.();
          refreshDashboard();
          renderStudioTab();
          scene3d.triggerLobbyPose?.();
          syncRoomProfile();
        }
      };
    });
  }

  // =========================================================================
  // SHOP MODAL (All 24 Skins & 16 Jurus — Free Beta Unlocked!)
  // =========================================================================
  function openShop() {
    refreshDashboard();
    renderShop();
    openModal('shopModal');
  }

  function renderShop() {
    const p = loadProfile();
    $('shopCoins').textContent = p.coins.toLocaleString('id-ID');
    $('shopGems').textContent = p.gems.toLocaleString('id-ID');

    $('shopCatTabs').innerHTML = SHOP_CATEGORIES.map((c) => `
      <button type="button" data-scat="${c.id}" class="shop-cat-pill ${activeShopCat === c.id ? 'active' : ''}">${c.label}</button>
    `).join('');
    $('shopCatTabs').querySelectorAll('button').forEach((b) => {
      b.onclick = () => { AudioEngine.uiClick?.(); activeShopCat = b.dataset.scat; renderShop(); };
    });

    const items = SHOP_CATALOG[activeShopCat] || SHOP_CATALOG.featured;
    $('shopGrid').innerHTML = items.map((it) => {
      const isIap = it.currency === 'idr' || it.currency === 'iap' || it.iap;
      const isFreeUnlocked = !isIap && (it.unlockedByDefault || it.price === 0 || (it.grantKind && it.grantId && isOwned(it.grantKind, it.grantId, p)));
      const owned = !isIap && (isFreeUnlocked || (it.grantKind && it.grantId ? isOwned(it.grantKind, it.grantId, p) : false));
      const equipped = owned && it.grantKind && it.grantId && p.equipped[it.grantKind] === it.grantId;
      const rarCls = it.rarity === 'Legendary' ? 'rarity-legendary' : (it.rarity === 'Epic' ? 'rarity-epic' : '');
      const previewBg = it.preview?.trim
        ? `linear-gradient(135deg, ${it.preview.main || it.previewColor || '#334155'} 55%, ${it.preview.trim} 100%)`
        : (it.previewColor || it.color || '#334155');
      const isAccArt = it.grantKind === 'accessory' && it.grantId;
      const isSkinArt = it.grantKind === 'palette' && it.grantId;
      const orbInner = isAccArt
        ? `<img src="${getSkillIconUrl(it.grantId)}" alt="" />`
        : (isSkinArt
          ? `<img src="${getSkinArtUrl(it.grantId)}" alt="" />`
          : `<span style="font-size:12px;font-weight:900;color:#fff;text-shadow:0 1px 4px rgba(0,0,0,0.8);">${(it.name || 'S').slice(0, 2).toUpperCase()}</span>`);
      const priceTxt = isIap
        ? (it.priceLabel || it.iapPrice || `Rp ${(it.price || 0).toLocaleString('id-ID')}`)
        : (it.price === 0 ? 'GRATIS' : `${it.currency === 'gems' ? 'G' : 'C'} ${it.price}`);
      const btnCls = isIap ? 'iap' : (equipped ? 'equipped' : (owned ? 'owned' : ''));
      const btnLbl = isIap ? `${priceTxt} (Segera)` : (equipped ? 'Dipakai ✓' : (owned ? 'Pakai Gratis' : `Beli • ${priceTxt}`));
      return `
        <div class="shop-card">
          <div>
            <div class="shop-card-top">
              <div class="shop-preview-orb" style="background:${previewBg};">${orbInner}</div>
              <div style="display:flex;flex-direction:column;align-items:flex-end;gap:3px;">
                <span class="rarity-tag ${rarCls}">${it.rarity || 'Rare'}</span>
                ${!isIap ? '<span class="free-beta-pill">FREE</span>' : ''}
              </div>
            </div>
            <div class="shop-name" style="margin-top:6px;">${it.name}</div>
            <div class="shop-desc">${it.desc || ''}</div>
          </div>
          <button type="button" class="shop-buy-btn ${btnCls}" data-shop-id="${it.id}" data-owned="${owned}" data-gkind="${it.grantKind || ''}" data-gid="${it.grantId || ''}">${btnLbl}</button>
        </div>`;
    }).join('');

    $('shopGrid').querySelectorAll('button').forEach((btn) => {
      btn.onclick = () => {
        const owned = btn.dataset.owned === 'true';
        if (owned && btn.dataset.gkind && btn.dataset.gid) {
          const eq = equipItem(btn.dataset.gkind, btn.dataset.gid);
          AudioEngine.uiClick?.();
          refreshDashboard();
          renderShop();
          scene3d.triggerLobbyPose?.();
          syncRoomProfile();
          showToast(eq.ok ? 'Item dipakai di karakter 3D!' : 'Item sudah terbuka gratis!');
          return;
        }
        const res = buyShopItem(btn.dataset.shopId);
        if (res.ok) {
          if (res.item?.grantKind && res.item?.grantId) equipItem(res.item.grantKind, res.item.grantId);
          AudioEngine.uiBuy?.() || AudioEngine.pickup();
          refreshDashboard();
          renderShop();
          scene3d.triggerLobbyPose?.('victory');
          syncRoomProfile();
          showToast(res.message || 'Berhasil dibuka!');
        } else {
          showToast(res.message || 'Semua item sudah terbuka gratis!');
        }
      };
    });
  }

  // =========================================================================
  // PROFILE, LIVE GLOBAL RANKS, DAILY & ACHIEVEMENTS, SETTINGS MODALS
  // =========================================================================
  function renderCloudRecoveryStatus(code, state = 'syncing') {
    const codeEl = $('profRecoveryCode');
    const stEl = $('profCloudStatus');
    if (codeEl) {
      codeEl.textContent = code || (state === 'offline' ? 'OFFLINE' : 'SYNC...');
    }
    if (stEl) {
      stEl.classList.remove('is-synced', 'is-offline');
      if (state === 'synced') {
        stEl.textContent = 'TERSIMPAN';
        stEl.classList.add('is-synced');
      } else if (state === 'offline') {
        stEl.textContent = code ? 'LOKAL' : 'OFFLINE';
        stEl.classList.add('is-offline');
      } else {
        stEl.textContent = 'SYNC...';
      }
    }
  }

  function syncCloudRecoveryUI(profile = null, opts = {}) {
    const p = profile || ProfileStore.loadProfile();
    renderCloudRecoveryStatus(p.recoveryCode || '', p.recoveryCode ? 'synced' : 'syncing');
    if (typeof ProfileStore.syncProfileToCloud !== 'function') return Promise.resolve(null);
    return ProfileStore.syncProfileToCloud(p, opts).then((res) => {
      if (res?.ok && res?.recoveryCode) {
        renderCloudRecoveryStatus(res.recoveryCode, 'synced');
      } else {
        const latest = ProfileStore.loadProfile();
        renderCloudRecoveryStatus(res?.recoveryCode || latest.recoveryCode || '', 'offline');
      }
      if (res?.ok && res?.profile) {
        refreshDashboard();
        if (!$('profileModal')?.classList.contains('hidden')) {
          renderProfileContent(res.profile);
        }
      }
      return res;
    }).catch(() => {
      const latest = ProfileStore.loadProfile();
      renderCloudRecoveryStatus(latest.recoveryCode || '', 'offline');
      return null;
    });
  }

  function renderProfileContent(p = loadProfile()) {
    const rk = getRankInfo(p.rankPoints);
    const mmrInfo = getMmrTierInfo(p.mmr);
    const lv = getLevelInfo(p.xp);
    const peakMmr = Math.max(mmrInfo.mmr, p.mmrPeak || mmrInfo.mmr);
    const rankedG = p.rankedMatches || 0;
    const rankedW = p.rankedWins || 0;
    $('profileBody').innerHTML = `
      <div class="prof-card">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
          <div>
            <div style="font-size:18px;font-weight:900;color:#fff;">${escHtml(p.nickname)}</div>
            <div style="font-size:11px;color:#f5d89a;font-weight:700;">${escHtml(p.equipped.title)} • Level ${lv.level}</div>
            <div style="font-size:10px;color:#94a3b8;font-family:monospace;margin-top:2px;">ID: ${escHtml(p.id)}</div>
          </div>
          <div class="prof-mmr-badge" data-tier="${mmrInfo.id}">
            ${getRankTierBadgeSvg(mmrInfo.name, 30)}
            <div class="prof-mmr-meta">
              <div class="prof-mmr-tier" style="color:${mmrInfo.color};">${mmrInfo.name.toUpperCase()}</div>
              <div class="prof-mmr-num">${mmrInfo.mmr} MMR</div>
            </div>
          </div>
        </div>
        <div class="prof-ranked-strip">
          <div class="prof-ranked-item"><span>Peak MMR</span><b>${peakMmr}</b></div>
          <div class="prof-ranked-item"><span>Ranked W/G</span><b>${rankedW}/${rankedG}</b></div>
          <div class="prof-ranked-item"><span>Skor Arena</span><b style="color:${rk.color};">${p.rankPoints} RP</b></div>
        </div>
        <div class="stat-track" style="margin-top:8px;height:6px;"><div class="stat-fill" style="width:${mmrInfo.progressPct}%;background:linear-gradient(90deg,${mmrInfo.color},#fde047);"></div></div>
        <div style="display:flex;justify-content:space-between;font-size:10px;color:#94a3b8;margin-top:3px;">
          <span>${mmrInfo.nextTier ? `${mmrInfo.mmrToNext} MMR ke ${mmrInfo.nextTier}` : 'Tier Ranked Tertinggi!'}</span>
          <span>XP: ${lv.currentLevelXp}/${lv.nextLevelXp} (Lv.${lv.level + 1})</span>
        </div>
        <div class="prof-stats-grid">
          <div class="pstat"><div class="pstat-val">${p.stats.matches}</div><div class="pstat-lbl">Match</div></div>
          <div class="pstat"><div class="pstat-val">${p.stats.wins}</div><div class="pstat-lbl">Menang</div></div>
          <div class="pstat"><div class="pstat-val">${p.stats.kos}</div><div class="pstat-lbl">Total KO</div></div>
          <div class="pstat"><div class="pstat-val">${p.stats.ringOuts}</div><div class="pstat-lbl">Ring-Out</div></div>
        </div>
      </div>
      <div class="choice-grid-2" style="margin-bottom:10px;">
        <button id="profEditBtn" type="button" class="mini-gold-btn" style="height:40px;">Avatar Studio</button>
        <button id="profCopyIdBtn" type="button" class="sec-btn" style="height:40px;">Copy ID</button>
      </div>
      <div class="sec-lbl">Riwayat Match Terakhir</div>
      ${p.history.length === 0 ? '<div class="empty-state">Belum ada riwayat match. Ayo tarung dulu!</div>' : p.history.slice(0, 5).map((h) => `
        <div class="quest-row">
          <div>
            <div style="font-size:12px;font-weight:800;color:${h.won ? '#4ade80' : '#f87171'};">${h.won ? 'MENANG' : 'SELESAI'} • ${h.mode.toUpperCase()}</div>
            <div style="font-size:10px;color:#94a3b8;">${escHtml(h.stage)} • KO: ${h.kos} • RO: ${h.ringOuts}</div>
          </div>
          <div style="font-size:12px;font-weight:900;color:#fde047;">+${h.coinsEarned} C</div>
        </div>`).join('')}
    `;
    $('profEditBtn').onclick = () => { closeModal('profileModal'); openAvatarStudio(); };
    $('profCopyIdBtn').onclick = () => {
      navigator.clipboard?.writeText(p.id).catch(() => {});
      showToast(`ID ${p.id} disalin!`);
    };
  }

  function openProfile() {
    const p = loadProfile();
    renderProfileContent(p);
    syncCloudRecoveryUI(p, { immediate: true });
    openModal('profileModal');
  }

  function syncRankSortTabsUI() {
    document.querySelectorAll('#ranksSortTabs .ranks-sort-tab').forEach((btn) => {
      const isAct = btn.dataset.rankSort === activeRankSort;
      btn.classList.toggle('active', isAct);
      btn.setAttribute('aria-selected', String(isAct));
    });
    if ($('ranksSubTitle')) {
      $('ranksSubTitle').textContent = activeRankSort === 'mmr'
        ? 'Peringkat Elo MMR Global — Menang Online untuk naik Tier!'
        : 'Peringkat Skor Arena (RP) — Kumpulkan dari setiap pertarungan!';
    }
  }

  function renderRankRows(p, lb, isLive, sortBy = activeRankSort) {
    const isMmr = sortBy === 'mmr';
    const rk = getRankInfo(p.rankPoints);
    const mmrInfo = getMmrTierInfo(p.mmr);
    const liveBadge = isLive ? '<span style="color:#4ade80;font-weight:900;">• LIVE GLOBAL</span>' : '';
    const peakMmr = Math.max(mmrInfo.mmr, p.mmrPeak || mmrInfo.mmr);

    const summaryCard = isMmr
      ? `
        <div class="prof-card rank-summary-card" style="margin-bottom:10px;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;">
            <div style="display:flex;align-items:center;gap:10px;min-width:0;">
              ${getRankTierBadgeSvg(mmrInfo.name, 32)}
              <div style="min-width:0;">
                <div style="font-size:10.5px;color:#94a3b8;">Ranked Elo Kamu ${liveBadge}</div>
                <div style="font-size:17px;font-weight:900;color:${mmrInfo.color};">${mmrInfo.name} • ${mmrInfo.mmr} MMR</div>
              </div>
            </div>
            <div style="text-align:right;flex-shrink:0;">
              <div style="font-size:11px;font-weight:800;color:#fde047;">${mmrInfo.nextTier ? `${mmrInfo.mmrToNext} MMR ke ${mmrInfo.nextTier}` : 'Tier Tertinggi!'}</div>
              <div style="font-size:9.5px;color:#94a3b8;">Peak ${peakMmr} • ${p.rankedWins || 0}W/${p.rankedMatches || 0}G</div>
            </div>
          </div>
        </div>`
      : `
        <div class="prof-card rank-summary-card" style="margin-bottom:10px;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;">
            <div style="display:flex;align-items:center;gap:10px;min-width:0;">
              ${getRankTierBadgeSvg(rk.name, 30)}
              <div style="min-width:0;">
                <div style="font-size:10.5px;color:#94a3b8;">Skor Arena Kamu ${liveBadge}</div>
                <div style="font-size:17px;font-weight:900;color:${rk.color};">${rk.name} (${p.rankPoints} RP)</div>
              </div>
            </div>
            <div style="font-size:11px;font-weight:800;color:#fde047;text-align:right;flex-shrink:0;">${rk.nextTier ? `${rk.rpToNext} RP ke ${rk.nextTier}` : 'Tier Tertinggi!'}</div>
          </div>
        </div>`;

    $('ranksBody').innerHTML = `
      ${summaryCard}
      ${lb.map((row) => {
        const ri = row.rankInfo || getRankInfo(row.rankPoints || 0);
        const mi = row.mmrInfo || getMmrTierInfo(row.mmr);
        const subMeta = isMmr
          ? `${mi.name} • ${row.rankedMatches > 0 ? `${row.rankedWins || 0}W/${row.rankedMatches}G Ranked` : `${row.wins || 0} Wins`}`
          : `${ri.name} • ${row.wins || 0} Wins • ${mi.mmr} MMR`;
        const rightScore = isMmr
          ? `<div class="rank-score-col"><b style="font-size:13px;color:${mi.color};">${mi.mmr} MMR</b><span class="rank-score-sub">${mi.name}</span></div>`
          : `<div class="rank-score-col"><b style="font-size:13px;color:#fde047;">${row.rankPoints} RP</b><span class="rank-score-sub">${ri.name}</span></div>`;
        return `
        <div class="rank-row ${row.isPlayer ? 'me' : ''}">
          <div style="display:flex;align-items:center;gap:9px;min-width:0;">
            <b style="width:26px;flex-shrink:0;color:${row.rank <= 3 ? '#fde047' : '#94a3b8'};">#${row.rank}</b>
            ${getRankTierBadgeSvg(isMmr ? mi.name : ri.name, 20)}
            <div style="min-width:0;">
              <div style="font-size:13px;font-weight:800;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escHtml(row.name || row.nickname)}${row.isPlayer ? ' (Kamu)' : ''}</div>
              <div style="font-size:10px;color:#94a3b8;">${escHtml(subMeta)}</div>
            </div>
          </div>
          ${rightScore}
        </div>`;
      }).join('')}
    `;
  }

  function loadRanksTab(sortBy = activeRankSort) {
    activeRankSort = sortBy === 'points' ? 'points' : 'mmr';
    syncRankSortTabsUI();
    const p = loadProfile();
    const seq = ++ranksFetchSeq;
    renderRankRows(p, getLeaderboard(p, { sort: activeRankSort }), false, activeRankSort);
    fetchGlobalLeaderboard(p, { sort: activeRankSort }).then((res) => {
      if (seq !== ranksFetchSeq) return;
      if (res && res.ok && Array.isArray(res.entries) && res.entries.length > 0 && !$('ranksModal').classList.contains('hidden')) {
        const latestP = loadProfile();
        renderRankRows(latestP, res.entries, !res.offline, activeRankSort);
        refreshDashboard();
      }
    }).catch(() => {});
  }

  function openRanks(initialSort = null) {
    if (initialSort === 'mmr' || initialSort === 'points') {
      activeRankSort = initialSort;
    }
    openModal('ranksModal');
    loadRanksTab(activeRankSort);
  }

  document.querySelectorAll('#ranksSortTabs .ranks-sort-tab').forEach((btn) => {
    btn.onclick = () => {
      AudioEngine.uiClick?.();
      loadRanksTab(btn.dataset.rankSort);
    };
  });

  function openDaily() {
    const p = loadProfile();
    const questsHtml = (p.daily?.quests || []).map((q) => {
      const done = q.progress >= q.target;
      const btn = q.claimed
        ? '<span style="font-size:11px;color:#4ade80;font-weight:800;">Diklaim ✓</span>'
        : (done
          ? `<button type="button" class="mini-gold-btn" data-claim="${q.id}">Klaim +${q.reward} C</button>`
          : `<span style="font-size:11px;color:#94a3b8;font-weight:700;">${q.progress}/${q.target}</span>`);
      return `
        <div class="quest-row">
          <div>
            <div style="font-size:13px;font-weight:800;color:#fff;">${q.title}</div>
            <div style="font-size:10px;color:#fde047;">Hadiah: +${q.reward} Koin</div>
          </div>
          ${btn}
        </div>`;
    }).join('');

    const achs = getAchievements(p);
    const achHtml = achs.map((a) => {
      const done = a.progress >= a.target;
      const rewardTxt = `+${a.rewardCoins} C${a.rewardGems ? ` +${a.rewardGems} G` : ''}`;
      const btn = a.claimed
        ? '<span style="font-size:11px;color:#4ade80;font-weight:800;">Diklaim ✓</span>'
        : (done
          ? `<button type="button" class="mini-gold-btn" data-ach="${a.id}">Klaim</button>`
          : `<span style="font-size:11px;color:#94a3b8;font-weight:700;">${a.progress}/${a.target}</span>`);
      return `
        <div class="quest-row">
          <div>
            <div style="font-size:13px;font-weight:800;color:#fff;">${a.title}</div>
            <div style="font-size:10px;color:#94a3b8;">${a.desc} • <span style="color:#38bdf8;">${rewardTxt}</span></div>
          </div>
          ${btn}
        </div>`;
    }).join('');

    $('dailyBody').innerHTML = `
      <div class="sec-lbl">Misi Harian</div>
      ${questsHtml}
      <div class="sec-lbl" style="margin-top:12px;">Achievements &amp; Hadiah Gems</div>
      ${achHtml}
    `;
    $('dailyBody').querySelectorAll('[data-claim]').forEach((b) => {
      b.onclick = () => {
        const res = claimQuest(b.dataset.claim);
        if (res.ok) { AudioEngine.uiBuy?.() || AudioEngine.pickup(); refreshDashboard(); openDaily(); showToast(`+${res.reward} Koin diklaim!`); }
      };
    });
    $('dailyBody').querySelectorAll('[data-ach]').forEach((b) => {
      b.onclick = () => {
        const res = claimAchievement(b.dataset.ach);
        if (res.ok) { AudioEngine.uiBuy?.() || AudioEngine.pickup(); refreshDashboard(); openDaily(); showToast(`Achievement diklaim! +${res.rewardCoins} C${res.rewardGems ? ` +${res.rewardGems} G` : ''}`); }
      };
    });
    openModal('dailyModal');
  }

  function openSettings() {
    const s = getSettings();
    const curTrack = BGM_TRACK_META[s.bgmTrack] ? s.bgmTrack : 'shonen';
    const hapOn = s.hapticsEnabled !== false;
    $('settingsBody').innerHTML = `
      <div class="settings-slider-row">
        <div class="settings-row-top">
          <span class="settings-lbl">${UI_ICONS.music || ''} Musik BGM</span>
          <span class="settings-val">${BGM_TRACK_META[curTrack].label}</span>
        </div>
        <div class="settings-pills" id="setBgmTrackPills">
          <button type="button" class="settings-pill ${curTrack === 'shonen' ? 'active' : ''}" data-bgm-track="shonen">Shonen Rock</button>
          <button type="button" class="settings-pill ${curTrack === 'cyber' ? 'active' : ''}" data-bgm-track="cyber">Hyper Cyber</button>
          <button type="button" class="settings-pill ${curTrack === 'arcade' ? 'active' : ''}" data-bgm-track="arcade">Classic Arcade</button>
        </div>
      </div>
      <div class="settings-slider-row">
        <div class="settings-row-top"><span class="settings-lbl">Volume Musik (BGM)</span><span id="valBgmVol" class="settings-val">${Math.round(s.bgmVol * 100)}%</span></div>
        <input id="setBgmVol" type="range" class="settings-range" min="0" max="100" value="${Math.round(s.bgmVol * 100)}" />
      </div>
      <div class="settings-slider-row">
        <div class="settings-row-top"><span class="settings-lbl">Volume Efek (SFX)</span><span id="valSfxVol" class="settings-val">${Math.round(s.sfxVol * 100)}%</span></div>
        <input id="setSfxVol" type="range" class="settings-range" min="0" max="100" value="${Math.round(s.sfxVol * 100)}" />
      </div>
      <div class="settings-toggle-row">
        <span class="settings-lbl">${UI_ICONS.vibrate || ''} Getaran HP (Haptics)</span>
        <button id="setHapticsBtn" type="button" class="settings-switch ${hapOn ? 'active' : ''}" aria-checked="${hapOn}"></button>
      </div>
      <div class="settings-slider-row">
        <div class="settings-row-top"><span class="settings-lbl">Ukuran Tombol HUD</span></div>
        <div class="settings-pills" id="setHudPills">
          <button type="button" class="settings-pill ${s.hudScale === 'sm' ? 'active' : ''}" data-hud="sm">Kecil</button>
          <button type="button" class="settings-pill ${s.hudScale === 'normal' ? 'active' : ''}" data-hud="normal">Normal</button>
          <button type="button" class="settings-pill ${s.hudScale === 'lg' ? 'active' : ''}" data-hud="lg">Besar</button>
        </div>
      </div>
      <div class="settings-slider-row">
        <div class="settings-row-top"><span class="settings-lbl">Kualitas Grafis 3D</span></div>
        <div class="settings-pills" id="setGfxPills">
          <button type="button" class="settings-pill ${s.gfxQuality === 'fast' ? 'active' : ''}" data-gfx="fast">FAST</button>
          <button type="button" class="settings-pill ${s.gfxQuality === 'high' ? 'active' : ''}" data-gfx="high">HIGH</button>
          <button type="button" class="settings-pill ${s.gfxQuality === 'ultra' ? 'active' : ''}" data-gfx="ultra">ULTRA</button>
        </div>
      </div>
      <div class="settings-toggle-row">
        <span class="settings-lbl">Getar Kamera (Camera Shake)</span>
        <button id="setCamShakeBtn" type="button" class="settings-switch ${s.camShake ? 'active' : ''}" aria-checked="${!!s.camShake}"></button>
      </div>
    `;
    $('setBgmTrackPills').querySelectorAll('button').forEach((b) => {
      b.onclick = () => {
        const nextTrack = ProfileStore.setBgmTrack(b.dataset.bgmTrack);
        AudioEngine.setBgmTrack?.(nextTrack);
        AudioEngine.uiClick?.();
        syncHapticsAndTrackUI(getSettings());
        openSettings();
        showToast(`Musik BGM: ${(BGM_TRACK_META[nextTrack] || BGM_TRACK_META.shonen).label}`);
      };
    });
    $('setBgmVol').oninput = (e) => {
      const v = Number(e.target.value) / 100;
      $('valBgmVol').textContent = `${e.target.value}%`;
      applySettings(updateSettings({ bgmVol: v }));
    };
    $('setSfxVol').oninput = (e) => {
      const v = Number(e.target.value) / 100;
      $('valSfxVol').textContent = `${e.target.value}%`;
      applySettings(updateSettings({ sfxVol: v }));
    };
    $('setHapticsBtn').onclick = () => {
      const next = ProfileStore.setHapticsEnabled(!ProfileStore.getHapticsEnabled());
      haptics?.setEnabled?.(next);
      AudioEngine.setHapticsEnabled?.(next);
      AudioEngine.uiClick?.();
      if (next) haptics?.tap?.();
      syncHapticsAndTrackUI(getSettings());
      openSettings();
      showToast(next ? 'Getaran HP Aktif' : 'Getaran HP Dimatikan');
    };
    $('setHudPills').querySelectorAll('button').forEach((b) => {
      b.onclick = () => {
        AudioEngine.uiClick?.();
        applySettings(updateSettings({ hudScale: b.dataset.hud }));
        openSettings();
      };
    });
    $('setGfxPills').querySelectorAll('button').forEach((b) => {
      b.onclick = () => {
        AudioEngine.uiClick?.();
        applySettings(updateSettings({ gfxQuality: b.dataset.gfx }));
        openSettings();
      };
    });
    $('setCamShakeBtn').onclick = () => {
      AudioEngine.uiClick?.();
      const cur = getSettings();
      applySettings(updateSettings({ camShake: !cur.camShake }));
      openSettings();
    };
    openModal('settingsModal');
  }

  // =========================================================================
  // 5-STEP PRO PRE-MATCH FLOW (MAHJONGKUY-INSPIRED!)
  // Step 2: Character Select -> Step 3: Social Waiting Room (+Quick Switcher / Voice / Bots)
  // -> Step 4: Visual 6-Arena Art Gallery -> Step 5: Cinematic VS Loading Screen
  // =========================================================================
  const LOCAL_BOT_PRESETS = [
    { name: 'BOT Kage',   style: 'spy',     accessory: 'chidori',    palette: 'lightningclan' },
    { name: 'BOT Luffy',  style: 'fighter', accessory: 'rasengan',   palette: 'pirate' },
    { name: 'BOT Iron',   style: 'armor',   accessory: 'repulsor',   palette: 'ironmech' },
    { name: 'BOT Knight', style: 'spy',     accessory: 'batarang',   palette: 'nightbat' },
    { name: 'BOT Solar',  style: 'esper',   accessory: 'heatvision', palette: 'solarknight' },
    { name: 'BOT Nova',   style: 'esper',   accessory: 'dragon',     palette: 'onepunch' }
  ];

  const Flow = {
    entryIntent: 'online', // 'online' | 'practice' | 'friends'
    editingFromRoom: false,
    isLocalRoom: false,
    localRoom: {
      code: 'LOCAL',
      mode: 'ffa',
      stage: 'colosseum',
      botDifficulty: 'normal',
      ready: true,
      bots: []
    },
    loadingTimer: null
  };

  function makeLocalBot(existingBots) {
    const usedNames = new Set(existingBots.map((b) => b.name));
    const pick = LOCAL_BOT_PRESETS.find((b) => !usedNames.has(b.name)) || LOCAL_BOT_PRESETS[existingBots.length % LOCAL_BOT_PRESETS.length];
    return {
      id: 'lbot_' + Math.random().toString(36).slice(2, 7),
      ...pick,
      difficulty: Flow.localRoom.botDifficulty || Config.difficulty || 'normal'
    };
  }

  // --- STEP 2: CHARACTER SELECT (ALL 24 SKINS & 16 JURUS UNLOCKED) ---
  function renderCharSelect() {
    const p = loadProfile();
    const st = STYLES[p.equipped.style] || STYLES.fighter;
    $('charStatWrap')?.classList.toggle('hidden', activeCharTab !== 'style');
    if ($('csStatStr')) $('csStatStr').style.width = st.stats.str + '%';
    if ($('csStatTec')) $('csStatTec').style.width = st.stats.tec + '%';
    if ($('csStatSpd')) $('csStatSpd').style.width = st.stats.spd + '%';
    if ($('csStatJmp')) $('csStatJmp').style.width = st.stats.jmp + '%';
    if ($('csStatDef')) $('csStatDef').style.width = st.stats.def + '%';

    document.querySelectorAll('#charSelectTabs .char-tab').forEach((t) => {
      t.classList.toggle('active', t.dataset.ctab === activeCharTab);
    });

    const wrap = $('charSelectGrid');
    if (!wrap) return;
    wrap.classList.toggle('skin-portrait-grid', activeCharTab === 'skin');
    if (activeCharTab === 'style') {
      wrap.innerHTML = Object.values(STYLES).map((s) => `
        <button type="button" data-eq-kind="style" data-eq-id="${s.id}" class="pill-choice ${p.equipped.style === s.id ? 'active' : ''}">
          <span>${s.name}</span><span class="pill-sub">${s.tag}</span>
        </button>`).join('');
    } else if (activeCharTab === 'skin') {
      wrap.innerHTML = PALETTES.map((pal) => {
        const active = p.equipped.palette === pal.id;
        return `<button type="button" data-eq-kind="palette" data-eq-id="${pal.id}" class="skin-portrait-card ${active ? 'active' : ''}">
          <img src="${getSkinArtUrl(pal.id)}" alt="${escHtml(pal.name)}" class="skin-portrait-img" loading="lazy" />
          <div class="skin-portrait-overlay">
            <span class="skin-portrait-name">${escHtml(pal.name)}</span>
            <span class="skin-portrait-sub">${active ? 'Dipakai ✓' : (pal.rarity || 'Gratis')}</span>
          </div>
          ${active ? '<span class="skin-portrait-check">✓</span>' : ''}
        </button>`;
      }).join('');
    } else {
      wrap.innerHTML = Object.values(ACCESSORIES).map((a) => {
        const active = p.equipped.accessory === a.id;
        return `<button type="button" data-eq-kind="accessory" data-eq-id="${a.id}" class="pill-choice acc-art-card ${active ? 'active' : ''}">
          <img src="${getSkillIconUrl(a.id)}" class="acc-art-thumb" alt="" />
          <span class="acc-art-copy">
            <span class="acc-art-title">${a.short}</span>
            <span class="acc-art-sub">${active ? a.specialName + ' ✓' : a.specialName}</span>
          </span>
        </button>`;
      }).join('');
    }

    wrap.querySelectorAll('button').forEach((btn) => {
      btn.onclick = () => {
        const res = equipItem(btn.dataset.eqKind, btn.dataset.eqId);
        if (res.ok) {
          AudioEngine.uiClick?.();
          refreshDashboard();
          renderCharSelect();
          scene3d.triggerLobbyPose?.();
          syncRoomProfile();
          if (Flow.editingFromRoom) renderWaitQuickSwitcher();
        }
      };
    });
  }

  function openCharSelect(intent = 'online', fromRoom = false, initialTab = null) {
    Flow.entryIntent = intent;
    Flow.editingFromRoom = fromRoom;
    if (initialTab) activeCharTab = initialTab;
    if ($('charSelectTitle')) $('charSelectTitle').textContent = fromRoom ? 'Ganti Karakter & Jurus' : '1. Pilih Karakter';
    if ($('btnCharNextRoom')) $('btnCharNextRoom').textContent = fromRoom ? 'SIMPAN & KEMBALI KE RUANG TUNGGU' : 'LANJUT KE RUANG TUNGGU →';
    renderCharSelect();
    openModal('charSelectModal');
  }

  document.querySelectorAll('#charSelectTabs .char-tab').forEach((t) => {
    t.onclick = () => { AudioEngine.uiClick?.(); activeCharTab = t.dataset.ctab; renderCharSelect(); };
  });

  // =========================================================================
  // LIVE LOBBY VOICE CALL (WebRTC MESH) + PUSH-TO-TALK VOICE NOTES
  // =========================================================================
  const RTC_CONFIG = { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] };
  const MAX_VN_DURATION_MS = 6000;
  const MAX_VN_PAYLOAD_BYTES = 215000;

  const Voice = {
    inCall: false,
    muted: false,
    speaking: false,
    localStream: null,
    vadCtx: null,
    vadAnalyser: null,
    vadData: null,
    vadTimer: null,
    lastVoiceAboveAt: 0,
    peers: new Map(),      // peerId -> { pc, audioEl, pendingIce: [] }
    peerStates: new Map(), // playerId -> { muted, speaking, name }
    recording: false,
    recorder: null,
    recStream: null,
    recOwnsStream: false,
    recChunks: [],
    recStartAt: 0,
    recTickTimer: null,
    recMaxTimer: null,
    recMimeType: 'audio/webm',
    recCancel: false,
    activeAudio: null,
    activeBubbleEl: null
  };

  function getMyLobbyId() {
    return Flow.isLocalRoom ? 'local_me' : mp.playerId;
  }

  function syncVoicePeerStatesFromArray(list) {
    Voice.peerStates.clear();
    if (!Array.isArray(list)) return;
    for (const vp of list) {
      const pid = vp?.playerId || vp?.id;
      if (!pid) continue;
      Voice.peerStates.set(pid, {
        muted: Boolean(vp.muted),
        speaking: Boolean(vp.speaking) && !vp.muted,
        name: vp.name || ''
      });
    }
  }

  function getVoiceInfoForSeat(playerId) {
    const myId = getMyLobbyId();
    if (playerId === myId && Voice.inCall) {
      return { inCall: true, muted: Voice.muted, speaking: Voice.speaking && !Voice.muted };
    }
    const remote = Voice.peerStates.get(playerId);
    if (remote) {
      return { inCall: true, muted: remote.muted, speaking: remote.speaking && !remote.muted };
    }
    return { inCall: false, muted: false, speaking: false };
  }

  function updateSeatVoiceRings() {
    const seatsWrap = $('waitSeats');
    if (!seatsWrap) return;
    seatsWrap.querySelectorAll('.seat-card[data-player-id]').forEach((card) => {
      const pid = card.dataset.playerId;
      const v = getVoiceInfoForSeat(pid);
      card.classList.toggle('is-speaking', v.inCall && v.speaking && !v.muted);
      const badge = card.querySelector('.seat-voice-badge');
      if (badge) {
        badge.classList.toggle('hidden', !v.inCall);
        badge.classList.toggle('muted', v.muted);
        badge.innerHTML = v.muted ? (UI_ICONS.micOff || '') : (UI_ICONS.mic || '');
      }
    });
  }

  function updateVoiceBarUI() {
    if ($('voiceCallIcon')) $('voiceCallIcon').innerHTML = Voice.inCall ? (UI_ICONS.mic || '') : (UI_ICONS.mic || '');
    if ($('voiceCallLabel')) $('voiceCallLabel').textContent = Voice.inCall ? 'Leave Call' : 'Voice Call';
    $('btnVoiceCall')?.classList.toggle('in-call', Voice.inCall);

    if ($('btnVoiceMute')) {
      $('btnVoiceMute').classList.toggle('hidden', !Voice.inCall);
      $('btnVoiceMute').classList.toggle('muted', Voice.muted);
    }
    if ($('voiceMuteIcon')) $('voiceMuteIcon').innerHTML = Voice.muted ? (UI_ICONS.micOff || '') : (UI_ICONS.mic || '');
    if ($('voiceMuteLabel')) $('voiceMuteLabel').textContent = Voice.muted ? 'Unmute' : 'Mute';

    if ($('voiceNoteIcon')) $('voiceNoteIcon').innerHTML = UI_ICONS.voiceNote || '';
    $('btnVoiceNote')?.classList.toggle('recording', Voice.recording);
    if (!Voice.recording && $('voiceNoteTimer')) $('voiceNoteTimer').textContent = 'VN';

    const status = $('voiceStatusPill');
    if (status) {
      if (Voice.recording) {
        status.textContent = 'Merekam VN...';
        status.classList.add('live');
      } else if (Voice.inCall) {
        const count = Math.max(1, Flow.isLocalRoom ? 1 : Voice.peerStates.size);
        status.textContent = Voice.muted ? `Muted (${count})` : (Flow.isLocalRoom ? 'Mic Aktif (Test)' : `Live (${count})`);
        status.classList.add('live');
      } else if (!Flow.isLocalRoom && Voice.peerStates.size > 0) {
        status.textContent = `${Voice.peerStates.size} di Call`;
        status.classList.add('live');
      } else {
        status.textContent = 'Voice Siap';
        status.classList.remove('live');
      }
    }
    updateSeatVoiceRings();
  }

  async function requestMicStream() {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
      throw new Error('unsupported');
    }
    try {
      return await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
      });
    } catch (_) {
      return await navigator.mediaDevices.getUserMedia({ audio: true });
    }
  }

  function startSpeakingDetector(stream) {
    stopSpeakingDetector();
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      Voice.vadCtx = new AC();
      const src = Voice.vadCtx.createMediaStreamSource(stream);
      Voice.vadAnalyser = Voice.vadCtx.createAnalyser();
      Voice.vadAnalyser.fftSize = 256;
      src.connect(Voice.vadAnalyser);
      Voice.vadData = new Uint8Array(Voice.vadAnalyser.fftSize);

      Voice.vadTimer = setInterval(() => {
        if (!Voice.inCall || !Voice.vadAnalyser || !Voice.vadData) return;
        let nextSpeaking = false;
        if (!Voice.muted) {
          Voice.vadAnalyser.getByteTimeDomainData(Voice.vadData);
          let sumSq = 0;
          for (let i = 0; i < Voice.vadData.length; i++) {
            const v = (Voice.vadData[i] - 128) / 128;
            sumSq += v * v;
          }
          const rms = Math.sqrt(sumSq / Voice.vadData.length);
          const now = Date.now();
          if (rms > 0.038) {
            Voice.lastVoiceAboveAt = now;
            nextSpeaking = true;
          } else if (now - Voice.lastVoiceAboveAt < 340) {
            nextSpeaking = true;
          }
        }
        if (nextSpeaking !== Voice.speaking) {
          Voice.speaking = nextSpeaking;
          if (!Flow.isLocalRoom && mp.inRoom) {
            mp.setVoiceState({ muted: Voice.muted, speaking: Voice.speaking });
          }
          updateSeatVoiceRings();
        }
      }, 120);
    } catch (_) {
      // Ignore VAD errors on restricted mobile browsers
    }
  }

  function stopSpeakingDetector() {
    if (Voice.vadTimer) {
      clearInterval(Voice.vadTimer);
      Voice.vadTimer = null;
    }
    if (Voice.vadCtx) {
      try { Voice.vadCtx.close().catch(() => {}); } catch (_) {}
      Voice.vadCtx = null;
    }
    Voice.vadAnalyser = null;
    Voice.vadData = null;
    Voice.speaking = false;
  }

  function closeVoicePeer(peerId) {
    const entry = Voice.peers.get(peerId);
    if (!entry) return;
    Voice.peers.delete(peerId);
    try { entry.pc.ontrack = null; entry.pc.onicecandidate = null; entry.pc.close(); } catch (_) {}
    if (entry.audioEl) {
      try { entry.audioEl.pause(); entry.audioEl.srcObject = null; entry.audioEl.remove(); } catch (_) {}
    }
  }

  function getOrCreatePeerConnection(peerId) {
    let entry = Voice.peers.get(peerId);
    if (entry && entry.pc && entry.pc.signalingState !== 'closed') return entry;
    if (entry) closeVoicePeer(peerId);

    if (typeof RTCPeerConnection === 'undefined') return null;
    const pc = new RTCPeerConnection(RTC_CONFIG);
    entry = { pc, audioEl: null, pendingIce: [] };
    Voice.peers.set(peerId, entry);

    if (Voice.localStream) {
      Voice.localStream.getTracks().forEach((track) => {
        try { pc.addTrack(track, Voice.localStream); } catch (_) {}
      });
    }

    pc.onicecandidate = (ev) => {
      if (ev.candidate && !Flow.isLocalRoom && mp.inRoom) {
        const cand = typeof ev.candidate.toJSON === 'function' ? ev.candidate.toJSON() : ev.candidate;
        mp.sendRtcSignal('rtc_ice', peerId, cand);
      }
    };

    pc.ontrack = (ev) => {
      const stream = ev.streams && ev.streams[0] ? ev.streams[0] : new MediaStream([ev.track]);
      let audioEl = entry.audioEl;
      if (!audioEl) {
        audioEl = document.createElement('audio');
        audioEl.autoplay = true;
        audioEl.playsInline = true;
        audioEl.setAttribute('playsinline', '');
        const container = $('voiceAudioContainer') || document.body;
        container.appendChild(audioEl);
        entry.audioEl = audioEl;
      }
      audioEl.srcObject = stream;
      audioEl.play?.().catch(() => {});
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
        closeVoicePeer(peerId);
      }
    };

    return entry;
  }

  async function initiateVoiceOffer(peerId) {
    if (!Voice.inCall || !Voice.localStream || !peerId || peerId === mp.playerId) return;
    try {
      const entry = getOrCreatePeerConnection(peerId);
      if (!entry) return;
      const offer = await entry.pc.createOffer({ offerToReceiveAudio: true });
      await entry.pc.setLocalDescription(offer);
      const sdp = typeof offer.toJSON === 'function' ? offer.toJSON() : { type: offer.type, sdp: offer.sdp };
      mp.sendRtcSignal('rtc_offer', peerId, sdp);
    } catch (_) {
      // Ignore transient signaling errors
    }
  }

  async function flushPendingIce(entry) {
    if (!entry || !entry.pc || !entry.pc.remoteDescription) return;
    while (entry.pendingIce.length > 0) {
      const cand = entry.pendingIce.shift();
      try {
        await entry.pc.addIceCandidate(new RTCIceCandidate(cand));
      } catch (_) {}
    }
  }

  async function handleRtcOffer(msg) {
    if (!Voice.inCall || !Voice.localStream || !msg?.fromId || !msg?.payload) return;
    try {
      const entry = getOrCreatePeerConnection(msg.fromId);
      if (!entry) return;
      if (entry.pc.signalingState !== 'stable') {
        try { await entry.pc.setLocalDescription({ type: 'rollback' }); } catch (_) {}
      }
      await entry.pc.setRemoteDescription(new RTCSessionDescription(msg.payload));
      await flushPendingIce(entry);
      const answer = await entry.pc.createAnswer();
      await entry.pc.setLocalDescription(answer);
      const sdp = typeof answer.toJSON === 'function' ? answer.toJSON() : { type: answer.type, sdp: answer.sdp };
      mp.sendRtcSignal('rtc_answer', msg.fromId, sdp);
    } catch (_) {}
  }

  async function handleRtcAnswer(msg) {
    if (!Voice.inCall || !msg?.fromId || !msg?.payload) return;
    const entry = Voice.peers.get(msg.fromId);
    if (!entry || !entry.pc) return;
    try {
      if (entry.pc.signalingState === 'have-local-offer') {
        await entry.pc.setRemoteDescription(new RTCSessionDescription(msg.payload));
        await flushPendingIce(entry);
      }
    } catch (_) {}
  }

  async function handleRtcIce(msg) {
    if (!Voice.inCall || !msg?.fromId || !msg?.payload) return;
    const entry = Voice.peers.get(msg.fromId);
    if (!entry || !entry.pc) return;
    if (!entry.pc.remoteDescription) {
      entry.pendingIce.push(msg.payload);
      return;
    }
    try {
      await entry.pc.addIceCandidate(new RTCIceCandidate(msg.payload));
    } catch (_) {}
  }

  async function joinVoiceCall() {
    if (Voice.inCall) return;
    if (typeof RTCPeerConnection === 'undefined' && !Flow.isLocalRoom) {
      showToast('Browser ini belum mendukung WebRTC Voice Call.');
      return;
    }
    try {
      const stream = await requestMicStream();
      Voice.localStream = stream;
      Voice.inCall = true;
      Voice.muted = false;
      Voice.speaking = false;
      startSpeakingDetector(stream);

      if (!Flow.isLocalRoom && mp.inRoom) {
        const existingPeers = (mp.voicePeers || []).map((p) => p.playerId || p.id).filter((id) => id && id !== mp.playerId);
        mp.joinVoiceCall({ muted: false, speaking: false });
        for (const peerId of existingPeers) {
          initiateVoiceOffer(peerId);
        }
        showToast('Terhubung ke Lobby Voice Call!');
      } else {
        showToast('Voice Call aktif (Mode Tes Mic Lokal)!');
      }
      updateVoiceBarUI();
    } catch (err) {
      const msg = err?.message === 'unsupported'
        ? 'Browser ini tidak mendukung akses mikrofon.'
        : 'Izin mikrofon ditolak — aktifkan izin mic untuk Voice Call.';
      showToast(msg);
      leaveVoiceCall(false);
    }
  }

  function leaveVoiceCall(notifyServer = true) {
    const wasInCall = Voice.inCall;
    Voice.inCall = false;
    Voice.muted = false;
    Voice.speaking = false;
    stopSpeakingDetector();

    for (const peerId of [...Voice.peers.keys()]) {
      closeVoicePeer(peerId);
    }
    if (Voice.localStream) {
      Voice.localStream.getTracks().forEach((t) => { try { t.stop(); } catch (_) {} });
      Voice.localStream = null;
    }
    const container = $('voiceAudioContainer');
    if (container) container.innerHTML = '';

    if (notifyServer && wasInCall && !Flow.isLocalRoom && mp.inRoom) {
      mp.leaveVoiceCall();
    }
    updateVoiceBarUI();
  }

  function toggleVoiceMute() {
    if (!Voice.inCall || !Voice.localStream) return;
    Voice.muted = !Voice.muted;
    Voice.localStream.getAudioTracks().forEach((t) => { t.enabled = !Voice.muted; });
    if (Voice.muted) Voice.speaking = false;
    if (!Flow.isLocalRoom && mp.inRoom) {
      mp.setVoiceState({ muted: Voice.muted, speaking: false });
    }
    AudioEngine.uiClick?.();
    updateVoiceBarUI();
  }

  function stopVoiceNotePlayback() {
    if (Voice.activeAudio) {
      try { Voice.activeAudio.pause(); Voice.activeAudio.currentTime = 0; } catch (_) {}
      Voice.activeAudio = null;
    }
    if (Voice.activeBubbleEl) {
      Voice.activeBubbleEl.classList.remove('playing');
      const btn = Voice.activeBubbleEl.querySelector('.vn-play-btn');
      if (btn) btn.innerHTML = UI_ICONS.play || '▶';
      Voice.activeBubbleEl = null;
    }
  }

  function pickVoiceNoteMime() {
    if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') return '';
    const candidates = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'];
    return candidates.find((m) => MediaRecorder.isTypeSupported(m)) || '';
  }

  function stopVoiceNoteRecording(cancel = false) {
    if (!Voice.recording) return;
    Voice.recCancel = cancel;
    clearInterval(Voice.recTickTimer);
    clearTimeout(Voice.recMaxTimer);
    Voice.recTickTimer = null;
    Voice.recMaxTimer = null;
    try {
      if (Voice.recorder && Voice.recorder.state !== 'inactive') {
        Voice.recorder.stop();
      } else {
        Voice.recording = false;
        if (Voice.recOwnsStream && Voice.recStream) {
          Voice.recStream.getTracks().forEach((t) => { try { t.stop(); } catch (_) {} });
        }
        Voice.recStream = null;
        Voice.recOwnsStream = false;
        updateVoiceBarUI();
      }
    } catch (_) {
      Voice.recording = false;
      updateVoiceBarUI();
    }
  }

  async function startVoiceNoteRecording() {
    if (Voice.recording) return;
    if (typeof MediaRecorder === 'undefined') {
      showToast('Browser ini belum mendukung rekam Voice Note.');
      return;
    }
    try {
      let stream = Voice.localStream;
      let ownsStream = false;
      if (!stream || stream.getAudioTracks().every((t) => t.readyState !== 'live')) {
        stream = await requestMicStream();
        ownsStream = true;
      }
      const mimeType = pickVoiceNoteMime();
      let recorder;
      try {
        recorder = mimeType
          ? new MediaRecorder(stream, { mimeType, audioBitsPerSecond: 24000 })
          : new MediaRecorder(stream, { audioBitsPerSecond: 24000 });
      } catch (_) {
        recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      }

      Voice.recording = true;
      Voice.recCancel = false;
      Voice.recorder = recorder;
      Voice.recStream = stream;
      Voice.recOwnsStream = ownsStream;
      Voice.recChunks = [];
      Voice.recStartAt = Date.now();
      Voice.recMimeType = recorder.mimeType || mimeType || 'audio/webm';

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) Voice.recChunks.push(ev.data);
      };

      recorder.onstop = () => {
        const elapsed = Date.now() - Voice.recStartAt;
        const canceled = Voice.recCancel;
        const chunks = Voice.recChunks.slice();
        const usedMime = (Voice.recMimeType || 'audio/webm').split(';')[0].trim() || 'audio/webm';

        clearInterval(Voice.recTickTimer);
        clearTimeout(Voice.recMaxTimer);
        Voice.recTickTimer = null;
        Voice.recMaxTimer = null;
        Voice.recording = false;
        Voice.recorder = null;
        Voice.recChunks = [];
        if (Voice.recOwnsStream && Voice.recStream) {
          Voice.recStream.getTracks().forEach((t) => { try { t.stop(); } catch (_) {} });
        }
        Voice.recStream = null;
        Voice.recOwnsStream = false;
        updateVoiceBarUI();

        if (canceled || chunks.length === 0) return;
        const durationMs = Math.max(250, Math.min(MAX_VN_DURATION_MS, elapsed));
        const blob = new Blob(chunks, { type: usedMime });
        const reader = new FileReader();
        reader.onloadend = () => {
          const dataUrl = typeof reader.result === 'string' ? reader.result : '';
          if (!dataUrl || dataUrl.length > MAX_VN_PAYLOAD_BYTES) {
            showToast('Voice Note terlalu panjang — coba rekam lebih singkat!');
            return;
          }
          if (!Flow.isLocalRoom && mp.inRoom) {
            mp.sendVoiceNote(dataUrl, usedMime, durationMs);
          } else {
            appendVoiceNote({
              fromName: Config.nickname,
              audio: dataUrl,
              mimeType: usedMime,
              durationMs,
              isMe: true
            });
          }
        };
        reader.onerror = () => showToast('Gagal memproses rekaman Voice Note.');
        reader.readAsDataURL(blob);
      };

      recorder.start(200);
      if ($('voiceNoteTimer')) $('voiceNoteTimer').textContent = '0.0s';
      Voice.recTickTimer = setInterval(() => {
        const sec = Math.min(MAX_VN_DURATION_MS / 1000, (Date.now() - Voice.recStartAt) / 1000);
        if ($('voiceNoteTimer')) $('voiceNoteTimer').textContent = `${sec.toFixed(1)}s`;
      }, 100);
      Voice.recMaxTimer = setTimeout(() => stopVoiceNoteRecording(false), MAX_VN_DURATION_MS);
      updateVoiceBarUI();
    } catch (err) {
      Voice.recording = false;
      const msg = err?.message === 'unsupported'
        ? 'Browser ini tidak mendukung akses mikrofon.'
        : 'Izin mikrofon ditolak — aktifkan mic untuk rekam Voice Note.';
      showToast(msg);
      updateVoiceBarUI();
    }
  }

  function cleanupVoiceAll(notifyServer = true) {
    stopVoiceNoteRecording(true);
    stopVoiceNotePlayback();
    leaveVoiceCall(notifyServer);
    Voice.peerStates.clear();
  }

  function appendVoiceNote({ fromName, audio, durationMs, isMe = false }) {
    const log = $('waitChatLog');
    if (!log || !audio) return;
    const secTxt = `${Math.max(0.2, (Number(durationMs) || 1000) / 1000).toFixed(1)}s`;
    const bubble = document.createElement('div');
    bubble.className = `vn-bubble${isMe ? ' me' : ''}`;
    bubble.innerHTML = `
      <button type="button" class="vn-play-btn" title="Putar Voice Note">${UI_ICONS.play || '▶'}</button>
      <div class="vn-meta">
        <span class="vn-sender">${escHtml(fromName || 'Fighter')} • Voice Note</span>
        <div class="vn-wave">${'<span class="vn-bar"></span>'.repeat(8)}</div>
      </div>
      <span class="vn-dur">${secTxt}</span>
    `;
    const playBtn = bubble.querySelector('.vn-play-btn');
    playBtn.onclick = () => {
      if (Voice.activeBubbleEl === bubble && Voice.activeAudio) {
        stopVoiceNotePlayback();
        return;
      }
      stopVoiceNotePlayback();
      try {
        const a = new Audio(audio);
        Voice.activeAudio = a;
        Voice.activeBubbleEl = bubble;
        bubble.classList.add('playing');
        playBtn.innerHTML = UI_ICONS.pause || '❚❚';
        const reset = () => {
          if (Voice.activeBubbleEl === bubble) stopVoiceNotePlayback();
        };
        a.addEventListener('ended', reset);
        a.addEventListener('error', () => { reset(); showToast('Audio Voice Note gagal diputar.'); });
        a.play().catch(() => { reset(); showToast('Tap lagi untuk memutar Voice Note.'); });
      } catch (_) {
        stopVoiceNotePlayback();
      }
    };
    log.appendChild(bubble);
    log.scrollTop = log.scrollHeight;
  }

  // --- STEP 3: MAHJONGKUY-STYLE SOCIAL WAITING ROOM ---
  function renderWaitQuickSwitcher() {
    const p = loadProfile();
    const st = STYLES[p.equipped.style] || STYLES.fighter;
    const pal = PALETTES.find((x) => x.id === p.equipped.palette) || PALETTES[0];
    const ac = ACCESSORIES[p.equipped.accessory] || ACCESSORIES.blaze;

    if ($('qsProfilIcon')) $('qsProfilIcon').innerHTML = UI_ICONS.pencil || '';
    if ($('qsStyleIcon')) $('qsStyleIcon').innerHTML = UI_ICONS.sliders || '';
    if ($('qsProfilVal')) $('qsProfilVal').textContent = p.nickname || 'Fighter';
    if ($('qsStyleVal')) $('qsStyleVal').textContent = st.name;
    if ($('qsSkinImg')) $('qsSkinImg').src = getSkinArtUrl(pal.id);
    if ($('qsSkinVal')) $('qsSkinVal').textContent = pal.name;
    if ($('qsAccImg')) $('qsAccImg').src = getSkillIconUrl(ac.id);
    if ($('qsAccVal')) $('qsAccVal').textContent = ac.short;

    if ($('waitQuickTitleSelect')) {
      $('waitQuickTitleSelect').innerHTML = ALL_TITLE_IDS.map(
        (t) => `<option value="${escHtml(t)}" ${p.equipped.title === t ? 'selected' : ''}>${escHtml(t)}</option>`
      ).join('');
    }
    syncHapticsAndTrackUI(getSettings());
  }

  function startWaitTimer() {
    clearInterval(waitInterval);
    waitTimerSec = 0;
    const updateTxt = () => {
      const m = Math.floor(waitTimerSec / 60), s = waitTimerSec % 60;
      if ($('waitTimerPill')) $('waitTimerPill').textContent = `Menunggu ${m}:${s < 10 ? '0' : ''}${s}`;
    };
    updateTxt();
    waitInterval = setInterval(() => {
      waitTimerSec++;
      updateTxt();
    }, 1000);
  }

  function stopWaitTimer() { clearInterval(waitInterval); waitInterval = null; }

  function openLocalWaitingRoom() {
    Flow.isLocalRoom = true;
    Voice.peerStates.clear();
    Flow.localRoom.mode = Config.mode || 'ffa';
    Flow.localRoom.stage = Config.stage || 'colosseum';
    Flow.localRoom.botDifficulty = Config.difficulty || 'normal';
    Flow.localRoom.ready = true;
    if (Flow.localRoom.bots.length === 0) {
      Flow.localRoom.bots = [makeLocalBot([])];
    }
    $('waitInlineProfileBar')?.classList.add('hidden');
    $('btnQuickProfil')?.classList.remove('active');
    $('waitChatLog').innerHTML = '';
    appendChat('', 'Lobi siap! Coba Ganti Cepat 24 Skin / 16 Jurus, rekam VN, atau klik "+ Pasang Bot"!', true);
    renderWaitingRoom(null);
    updateVoiceBarUI();
    startWaitTimer();
    openModal('waitingModal');
  }

  function getActiveRoomSnapshot() {
    if (!Flow.isLocalRoom && mp.room) return mp.room;
    const p = loadProfile();
    const maxP = Flow.localRoom.mode === '1v1' ? 2 : 4;
    return {
      code: 'LOCAL',
      isPublic: false,
      isLocal: true,
      hostId: 'local_me',
      mode: Flow.localRoom.mode,
      stage: Flow.localRoom.stage,
      botDifficulty: Flow.localRoom.botDifficulty,
      maxPlayers: maxP,
      players: [{ id: 'local_me', name: p.nickname || 'Fighter', ready: Flow.localRoom.ready, mmr: p.mmr, loadout: getLoadout() }],
      bots: Flow.localRoom.bots.slice(0, maxP - 1)
    };
  }

  function renderWaitingRoom(onlineRoom) {
    const room = onlineRoom || getActiveRoomSnapshot();
    if (!room) return;
    const isLocal = !!room.isLocal || Flow.isLocalRoom;
    const myId = isLocal ? 'local_me' : mp.playerId;
    const isHost = isLocal ? true : mp.isHost;
    const maxP = room.maxPlayers || (room.mode === '1v1' ? 2 : 4);
    const bots = Array.isArray(room.bots) ? room.bots : [];
    const totalSeated = room.players.length + bots.length;

    if (!isLocal && Array.isArray(room.voicePeers)) {
      syncVoicePeerStatesFromArray(room.voicePeers);
    }

    $('waitTitle').textContent = isLocal
      ? '2. Ruang Tunggu (Practice)'
      : (room.roomName ? `2. ${room.roomName}` : (room.isPublic ? '2. Ruang Tunggu Online' : '2. Room Bareng Teman'));
    $('waitCode').textContent = isLocal ? 'SOLO' : room.code;
    $('btnCopyRoom')?.classList.toggle('hidden', isLocal);
    $('waitSub').textContent = `${totalSeated}/${maxP} terisi (${room.players.length} Pemain • ${bots.length} Bot)`;
    if ($('waitModeSelect')) $('waitModeSelect').value = room.mode || 'ffa';
    if ($('waitDiffSelect')) $('waitDiffSelect').value = room.botDifficulty || Config.difficulty || 'normal';
    if ($('waitStageSelect')) $('waitStageSelect').value = room.stage || Config.stage || 'colosseum';

    $('waitHostControls')?.classList.toggle('hidden', !isHost);
    $('btnWaitFillBots')?.classList.toggle('hidden', !isHost || totalSeated >= maxP);
    if ($('btnWaitNextArena')) {
      $('btnWaitNextArena').classList.toggle('hidden', !isHost);
      $('btnWaitNextArena').textContent = totalSeated >= 2
        ? `NEXT: PILIH ARENA (${totalSeated} PETARUNG) →`
        : 'NEXT: PILIH ARENA (+ AUTO BOT) →';
    }

    const seats = [];
    // 1. Seated human players
    for (let i = 0; i < room.players.length; i++) {
      const pl = room.players[i];
      const isMe = pl.id === myId;
      const pal = PALETTES.find((x) => x.id === pl.loadout?.palette) || PALETTES[i % PALETTES.length];
      const st = STYLES[pl.loadout?.style] || STYLES.fighter;
      const ac = ACCESSORIES[pl.loadout?.accessory] || ACCESSORIES.blaze;
      const vInfo = getVoiceInfoForSeat(pl.id);
      const speakingCls = vInfo.inCall && vInfo.speaking && !vInfo.muted ? ' is-speaking' : '';
      const hasMmr = typeof pl.mmr === 'number' && Number.isFinite(pl.mmr);
      const plMmr = hasMmr ? getMmrTierInfo(pl.mmr) : null;
      const mmrPillHtml = plMmr
        ? `<span class="seat-mmr-pill" style="color:${plMmr.color};border-color:${plMmr.color}55;" title="Ranked ${plMmr.name} (${plMmr.mmr} MMR)">${getRankTierBadgeSvg(plMmr.name, 12)}<span>${plMmr.mmr}</span></span>`
        : '';
      seats.push(`
        <div class="seat-card ${pl.ready ? 'ready' : ''} ${isMe ? 'is-me' : ''}${speakingCls}" data-player-id="${escHtml(pl.id)}">
          <div class="seat-avatar" style="border-color:${pal.main};overflow:visible;">
            <img src="${getSkinArtUrl(pal.id)}" alt="${escHtml(pal.name)}" style="width:100%;height:100%;object-fit:cover;border-radius:10px;" />
            <img src="${getSkillIconUrl(ac.id)}" alt="" class="seat-skill-mini" />
            <span class="seat-voice-badge ${vInfo.inCall ? '' : 'hidden'} ${vInfo.muted ? 'muted' : ''}">${vInfo.muted ? (UI_ICONS.micOff || '') : (UI_ICONS.mic || '')}</span>
          </div>
          <div class="seat-info">
            <div class="seat-name-row">
              ${pl.id === room.hostId ? '<span class="seat-host-crown" title="Host">★</span>' : ''}
              <span class="seat-name">${escHtml(pl.name)}${isMe ? ' (Kamu)' : ''}</span>
              ${mmrPillHtml}
            </div>
            <div class="seat-meta">${st.name} • ${ac.short}${pl.ready ? ' • ✓ Siap' : ''}</div>
          </div>
          ${isMe ? `<button type="button" class="seat-edit-pencil" data-edit-char="1" title="Ganti Karakter">${UI_ICONS.pencil || '✎'}</button>` : ''}
        </div>`);
    }
    // 2. Seated Bots (with remove button for Host!)
    for (let i = 0; i < bots.length && (room.players.length + i) < maxP; i++) {
      const b = bots[i];
      const pal = PALETTES.find((x) => x.id === b.palette) || PALETTES[(i + 2) % PALETTES.length];
      const st = STYLES[b.style] || STYLES.fighter;
      const ac = ACCESSORIES[b.accessory] || ACCESSORIES.blaze;
      seats.push(`
        <div class="seat-card ready is-bot">
          <div class="seat-avatar" style="border-color:${pal.main};overflow:visible;">
            <img src="${getSkinArtUrl(pal.id)}" alt="${escHtml(pal.name)}" style="width:100%;height:100%;object-fit:cover;border-radius:10px;" />
            <img src="${getSkillIconUrl(ac.id)}" alt="" class="seat-skill-mini" />
          </div>
          <div class="seat-info">
            <div class="seat-name-row">
              <span class="seat-bot-badge">BOT</span>
              <span class="seat-name">${escHtml(b.name)}</span>
            </div>
            <div class="seat-meta">${st.name} • ${ac.short}</div>
          </div>
          ${isHost ? `<button type="button" class="seat-remove-bot" data-rm-bot="${b.id}" title="Hapus Bot">✕</button>` : ''}
        </div>`);
    }
    // 3. Empty Seats -> Clickable "+ Pasang Bot" (MahjongKuy style!)
    for (let i = totalSeated; i < maxP; i++) {
      seats.push(`
        <button type="button" class="seat-add-bot" data-add-bot="1" ${!isHost ? 'disabled' : ''}>
          <span class="seat-add-plus">+</span>
          <span>${isHost ? 'Pasang Bot' : 'Slot Kosong'}</span>
        </button>`);
    }
    $('waitSeats').innerHTML = seats.join('');

    // Wire per-seat interactions
    $('waitSeats').querySelectorAll('[data-edit-char]').forEach((b) => {
      b.onclick = () => { AudioEngine.uiClick?.(); openCharSelect(Flow.entryIntent, true); };
    });
    $('waitSeats').querySelectorAll('[data-add-bot]').forEach((b) => {
      b.onclick = () => {
        AudioEngine.uiClick?.();
        if (Flow.isLocalRoom) {
          const maxB = (Flow.localRoom.mode === '1v1' ? 2 : 4) - 1;
          if (Flow.localRoom.bots.length < maxB) {
            Flow.localRoom.bots.push(makeLocalBot(Flow.localRoom.bots));
            renderWaitingRoom(null);
          }
        } else {
          mp.addBot({ difficulty: $('waitDiffSelect')?.value || Config.difficulty });
        }
      };
    });
    $('waitSeats').querySelectorAll('[data-rm-bot]').forEach((b) => {
      b.onclick = () => {
        AudioEngine.uiClick?.();
        if (Flow.isLocalRoom) {
          Flow.localRoom.bots = Flow.localRoom.bots.filter((x) => x.id !== b.dataset.rmBot);
          renderWaitingRoom(null);
        } else {
          mp.removeBot(b.dataset.rmBot);
        }
      };
    });

    const me = isLocal ? { ready: Flow.localRoom.ready } : mp.selfPlayer;
    if (me && $('btnWaitReady')) $('btnWaitReady').textContent = me.ready ? 'Siap ✓' : 'Siap (Ready)';
    renderWaitQuickSwitcher();
    updateVoiceBarUI();
  }

  // --- STEP 4: VISUAL 6-ARENA ART GALLERY ---
  function renderArenaGallery() {
    const grid = $('arenaGalleryGrid');
    if (!grid) return;
    grid.innerHTML = Object.values(STAGES).map((st) => {
      const active = Config.stage === st.id;
      return `
        <button type="button" class="arena-art-card ${active ? 'active' : ''}" data-pick-arena="${st.id}">
          <img src="${getArenaArtUrl(st.id)}" alt="${st.name}" class="arena-art-img" />
          <div class="arena-art-overlay">
            <span class="arena-art-badge">${st.badge || st.short}</span>
            <div class="arena-art-name">${st.name}</div>
            <div class="arena-art-sub">${st.short} • Ring-Out 3D</div>
          </div>
          ${active ? '<span class="arena-art-check">✓</span>' : ''}
        </button>`;
    }).join('');
    grid.querySelectorAll('[data-pick-arena]').forEach((b) => {
      b.onclick = () => {
        AudioEngine.uiClick?.();
        Config.stage = b.dataset.pickArena;
        Flow.localRoom.stage = Config.stage;
        if (!Flow.isLocalRoom && mp.inRoom && mp.isHost) mp.updateSettings({ stage: Config.stage });
        renderArenaGallery();
        refreshDashboard();
      };
    });
  }

  function openArenaSelect() {
    renderArenaGallery();
    openModal('arenaSelectModal');
  }

  // --- STEP 5: CINEMATIC VS LOADING SCREEN -> MATCH START ---
  const LOADING_TIPS = [
    'Tips: 3× Lompat + Recovery — tekan SMASH di udara untuk naik kembali ke arena!',
    'Tips: Ground Pound — tahan analog ke bawah + SMASH di udara untuk banting musuh jatuh ke jurang!',
    'Tips: Chase Dodge — selesai mukul kena, langsung tap ROLL/GRD untuk ngebut kebal mengejar musuh & sambung TRUE COMBO!',
    'Tips: Gravity Cancel — tap ROLL/GRD diam di udara lalu tekan PUNCH/SMASH/SKILL untuk jurus darat di tengah udara!',
    'Tips: Damage Color Meter — warna bingkai Putih → Kuning → Oranye → Merah = musuh makin mudah terpental Ring-Out!',
    'Tips: Dekati musuh Guard lalu tekan SMASH untuk BANTING SUPLEX!',
    'Tips: Ambil Botol Darah dari jarak 1–2 kotak pakai PUNCH → Minum → Lempar!',
    'Tips: Tekan PUNCH → PUNCH → SMASH untuk Uppercut Launcher + Air Juggle!',
    'Tips: Tahan GRD tepat saat diserang untuk JUST GUARD & Counter Strike!',
    'Tips: Dorong musuh ke pinggir arena merah untuk RING OUT instan!'
  ];

  function launchWithLoadingScreen(roomSnap, onLaunch) {
    cleanupVoiceAll(true);
    closeModal('arenaSelectModal');
    closeModal('waitingModal');
    closeModal('charSelectModal');
    stopWaitTimer();

    const overlay = $('matchLoadingOverlay');
    if (!overlay) { onLaunch(); return; }

    const stg = STAGES[roomSnap?.stage || Config.stage] || STAGES.colosseum;
    if ($('loadingBgArt')) $('loadingBgArt').src = getArenaArtUrl(stg.id);
    const modeMap = { ffa: '4P FREE FOR ALL', '1v1': '1 VS 1 DUEL', '2v2': '2 VS 2 TEAM BATTLE' };
    if ($('loadingModeBadge')) $('loadingModeBadge').textContent = modeMap[roomSnap?.mode || Config.mode] || '4P FREE FOR ALL';
    if ($('loadingStageName')) $('loadingStageName').textContent = stg.name.toUpperCase();
    if ($('loadingTip')) $('loadingTip').textContent = LOADING_TIPS[Math.floor(Math.random() * LOADING_TIPS.length)];

    // Build VS Fighter Cards with Full Painted Nano Banana 2 Hero Portraits
    const maxP = (roomSnap?.mode || Config.mode) === '1v1' ? 2 : 4;
    const entries = [];
    (roomSnap?.players || []).forEach((pl) => {
      entries.push({
        name: pl.name || 'Fighter',
        style: pl.loadout?.style || Config.style,
        accessory: pl.loadout?.accessory || Config.accessory,
        palette: pl.loadout?.palette || Config.palette,
        isBot: false
      });
    });
    (roomSnap?.bots || []).forEach((b) => {
      entries.push({ name: b.name, style: b.style, accessory: b.accessory, palette: b.palette, isBot: true });
    });
    while (entries.length < maxP) {
      const autoB = LOCAL_BOT_PRESETS[entries.length % LOCAL_BOT_PRESETS.length];
      entries.push({ ...autoB, isBot: true });
    }

    if ($('loadingVsGrid')) {
      $('loadingVsGrid').innerHTML = entries.slice(0, maxP).map((f) => {
        const pal = PALETTES.find((x) => x.id === f.palette) || PALETTES[0];
        const st = STYLES[f.style] || STYLES.fighter;
        const ac = ACCESSORIES[f.accessory] || ACCESSORIES.blaze;
        return `
          <div class="loading-fighter-card loading-portrait-card" style="border-color:${pal.main};">
            <img src="${getSkinArtUrl(pal.id)}" class="loading-portrait-bg" alt="${escHtml(pal.name)}" />
            <div class="loading-portrait-scrim">
              <img src="${getSkillIconUrl(ac.id)}" class="loading-skill-mini" alt="" />
              <div style="min-width:0;flex:1;">
                <div class="seat-name">${escHtml(f.name)}</div>
                <div class="seat-meta">${st.name} • ${ac.short}</div>
              </div>
              <span class="loading-ready-tag">${f.isBot ? 'BOT' : 'SIAP'}</span>
            </div>
          </div>`;
      }).join('');
    }

    overlay.classList.remove('hidden');
    let pct = 0;
    let launched = false;
    const finish = () => {
      if (launched) return;
      launched = true;
      clearInterval(Flow.loadingTimer);
      overlay.classList.add('hidden');
      onLaunch();
    };
    if ($('btnSkipLoading')) $('btnSkipLoading').onclick = () => { AudioEngine.uiClick?.(); finish(); };
    if ($('loadingBarFill')) $('loadingBarFill').style.width = '12%';
    if ($('loadingPctTxt')) $('loadingPctTxt').textContent = 'Memuat Arena 3D... 12%';

    clearInterval(Flow.loadingTimer);
    Flow.loadingTimer = setInterval(() => {
      pct = Math.min(100, pct + 18);
      if ($('loadingBarFill')) $('loadingBarFill').style.width = `${pct}%`;
      if ($('loadingPctTxt')) $('loadingPctTxt').textContent = pct >= 100 ? 'SIAP BERTARUNG!' : `Memuat Arena 3D... ${pct}%`;
      if (pct >= 100) {
        clearInterval(Flow.loadingTimer);
        setTimeout(finish, 220);
      }
    }, 180);
  }

  function appendChat(name, text, sys = false) {
    const log = $('waitChatLog');
    if (!log) return;
    const row = document.createElement('div');
    row.innerHTML = sys
      ? `<span style="color:#94a3b8;font-style:italic;">${escHtml(text)}</span>`
      : `<b style="color:#fde047;">${escHtml(name)}:</b> <span>${escHtml(text)}</span>`;
    log.appendChild(row);
    log.scrollTop = log.scrollHeight;
  }

  function renderOpenRooms(rooms) {
    const list = $('openRoomsList');
    if (!rooms || rooms.length === 0) {
      list.innerHTML = '<div class="empty-state">Belum ada room publik yang terbuka.<br/>Klik <b>+ Host Arena</b> supaya pemain lain bisa gabung!</div>';
      $('openRoomsStats').textContent = '0 room aktif saat ini';
      return;
    }
    $('openRoomsStats').textContent = `${rooms.length} arena publik aktif`;
    list.innerHTML = rooms.map((r) => `
      <div class="room-list-card">
        <div>
          <div style="font-size:13px;font-weight:900;color:#fff;">${escHtml(r.hostName)}'s Arena <span style="color:#fde047;font-family:monospace;">#${escHtml(r.code)}</span></div>
          <div style="font-size:11px;color:#94a3b8;">${STAGES[r.stage]?.name || r.stage} • ${(r.mode || 'ffa').toUpperCase()} • ${r.playersCount}/${r.maxPlayers} Pemain</div>
        </div>
        <button type="button" class="mini-gold-btn" data-join-code="${escHtml(r.code)}">Gabung</button>
      </div>`).join('');
    list.querySelectorAll('[data-join-code]').forEach((b) => {
      b.onclick = () => {
        Flow.isLocalRoom = false;
        mp.joinRoom(b.dataset.joinCode, Config.nickname, getLoadout());
      };
    });
  }

  // WebSocket event listeners (Room + Chat + Live Voice Call + Voice Notes)
  mp.on('rooms_list', (msg) => renderOpenRooms(msg.rooms || []));
  mp.on('room_joined', (msg) => {
    Flow.isLocalRoom = false;
    cleanupVoiceAll(false);
    syncVoicePeerStatesFromArray(msg.room?.voicePeers || []);
    $('waitInlineProfileBar')?.classList.add('hidden');
    $('btnQuickProfil')?.classList.remove('active');
    $('waitChatLog').innerHTML = '';
    appendChat('', `Masuk room #${msg.room.code}. Bagikan link, nyalakan Voice Call, atau klik "+ Pasang Bot"!`, true);
    renderWaitingRoom(msg.room);
    startWaitTimer();
    openModal('waitingModal');
  });
  mp.on('room_update', (msg) => {
    if (msg.room && !Flow.isLocalRoom && !$('waitingModal').classList.contains('hidden')) {
      renderWaitingRoom(msg.room);
    }
  });
  mp.on('chat', (msg) => appendChat(msg.name, msg.text));
  mp.on('voice_note', (msg) => {
    if (!msg?.audio) return;
    appendVoiceNote({
      fromName: msg.fromName || 'Fighter',
      audio: msg.audio,
      mimeType: msg.mimeType,
      durationMs: msg.durationMs,
      isMe: msg.fromId === mp.playerId
    });
  });
  mp.on('voice_peer_joined', (msg) => {
    if (Array.isArray(msg?.voicePeers)) syncVoicePeerStatesFromArray(msg.voicePeers);
    updateVoiceBarUI();
    if (msg?.playerId && msg.playerId !== mp.playerId) {
      appendChat('', `${msg.name || 'Pemain'} bergabung ke Voice Call.`, true);
    }
  });
  mp.on('voice_peer_left', (msg) => {
    if (msg?.playerId) closeVoicePeer(msg.playerId);
    if (Array.isArray(msg?.voicePeers)) syncVoicePeerStatesFromArray(msg.voicePeers);
    updateVoiceBarUI();
  });
  mp.on('voice_state', (msg) => {
    if (Array.isArray(msg?.voicePeers)) {
      syncVoicePeerStatesFromArray(msg.voicePeers);
    } else if (msg?.playerId) {
      Voice.peerStates.set(msg.playerId, {
        muted: Boolean(msg.muted),
        speaking: Boolean(msg.speaking) && !msg.muted,
        name: msg.name || ''
      });
    }
    updateSeatVoiceRings();
  });
  mp.on('rtc_offer', (msg) => { handleRtcOffer(msg); });
  mp.on('rtc_answer', (msg) => { handleRtcAnswer(msg); });
  mp.on('rtc_ice', (msg) => { handleRtcIce(msg); });
  mp.on('error', (msg) => showToast(msg.message || 'Gagal memproses room'));
  mp.on('room_left', () => { cleanupVoiceAll(false); stopWaitTimer(); closeModal('waitingModal'); closeModal('arenaSelectModal'); });
  function renderResultMmrBanner(ev) {
    const banner = $('resultMmrBanner');
    if (!banner) return;
    if (!ev || !ev.mine || typeof ev.mine.mmr !== 'number') {
      banner.classList.add('hidden');
      banner.innerHTML = '';
      return;
    }
    const mine = ev.mine;
    const mmrInfo = getMmrTierInfo(mine.mmr);
    const delta = Math.round(Number(mine.mmrDelta) || 0);
    const isRated = Boolean(ev.rated);
    const deltaCls = !isRated ? 'is-neutral' : (delta > 0 ? 'is-gain' : (delta < 0 ? 'is-loss' : 'is-neutral'));
    const deltaText = !isRated
      ? `${mmrInfo.mmr} MMR`
      : `${delta >= 0 ? '+' : ''}${delta} MMR`;

    banner.className = `result-mmr-banner ${deltaCls}`;
    banner.innerHTML = `
      ${getRankTierBadgeSvg(mmrInfo.name, 20)}
      <span class="result-mmr-delta">${deltaText}</span>
      <span class="result-mmr-sep" aria-hidden="true">•</span>
      <span class="result-mmr-tier" style="color:${mmrInfo.color};">${mmrInfo.name.toUpperCase()}</span>
      <span class="result-mmr-total">(${mmrInfo.mmr}${!isRated ? ' Unrated' : ''})</span>
    `;
    banner.classList.remove('hidden');
  }

  function clearResultMmrBanner() {
    latestMatchMmr = null;
    const banner = $('resultMmrBanner');
    if (banner) {
      banner.classList.add('hidden');
      banner.innerHTML = '';
    }
  }

  mp.on('mmr_update', (msg) => {
    const p = loadProfile();
    const mine = msg?.mine
      || (Array.isArray(msg?.results)
        ? msg.results.find((r) => r && (r.playerId === mp.playerId || (r.profileId && r.profileId === p.id)))
        : null);
    if (mine && typeof mine.mmr === 'number' && Number.isFinite(mine.mmr)) {
      applyMmrSnapshot({
        mmr: mine.mmr,
        incrementRanked: Boolean(msg?.rated),
        incrementWin: Boolean(msg?.rated && mine.placement === 1)
      });
      refreshDashboard();
      latestMatchMmr = { ...msg, mine, at: Date.now() };
      const resOverlay = $('resultOverlay');
      if (resOverlay && !resOverlay.classList.contains('hidden')) {
        renderResultMmrBanner(latestMatchMmr);
      }
    }
  });

  const resultOverlayEl = $('resultOverlay');
  if (resultOverlayEl && typeof MutationObserver !== 'undefined') {
    let wasResOpen = !resultOverlayEl.classList.contains('hidden');
    new MutationObserver(() => {
      const isOpen = !resultOverlayEl.classList.contains('hidden');
      if (isOpen === wasResOpen) return;
      wasResOpen = isOpen;
      if (isOpen) {
        const freshMmr = latestMatchMmr && (Date.now() - latestMatchMmr.at < 20000)
          ? latestMatchMmr
          : null;
        if (freshMmr) {
          renderResultMmrBanner(freshMmr);
        } else {
          const banner = $('resultMmrBanner');
          if (banner) {
            banner.classList.add('hidden');
            banner.innerHTML = '';
          }
        }
      } else {
        clearResultMmrBanner();
      }
    }).observe(resultOverlayEl, { attributes: true, attributeFilter: ['class'] });
  }

  mp.on('match_start', (msg) => {
    clearResultMmrBanner();
    launchWithLoadingScreen(msg.room, () => startOnlineMatch(msg.room, msg.fillBots));
  });

  // =========================================================================
  // BUTTON WIRING (MAHJONGKUY 5-STEP FLOW + SOCIAL LOBBY + HAPTICS/BGM)
  // =========================================================================
  document.querySelectorAll('[data-close]').forEach((b) => {
    b.onclick = () => closeModal(b.dataset.close);
  });

  // 1-Tap Smart Quick-Match: join active public room OR auto-create "Arena Cepat" + starter bot (fallback to Practice if WS unreachable)
  let quickMatchInFlight = false;
  async function runSmartQuickMatch() {
    if (quickMatchInFlight) return;
    quickMatchInFlight = true;
    Flow.entryIntent = 'online';
    Flow.isLocalRoom = false;
    const playBtn = $('btnPlayOnline');
    if (playBtn) playBtn.disabled = true;
    showToast('Mencari Arena Cepat...');
    try {
      const profile = ProfileStore.loadProfile();
      await mp.quickMatch(profile, {
        stage: Config.stage,
        mode: Config.mode,
        timeoutMs: 4200
      });
    } catch (_) {
      showToast('Server sedang offline — masuk Mode Practice!');
      openLocalWaitingRoom();
    } finally {
      quickMatchInFlight = false;
      if (playBtn) playBtn.disabled = false;
    }
  }

  // Step 1: 1-Tap Smart Quick-Match (ONLINE PLAY) & Offline Practice Character Select
  $('btnPlayOnline').onclick = () => { AudioEngine.uiClick?.(); runSmartQuickMatch(); };
  $('btnPractice').onclick = () => { AudioEngine.uiClick?.(); openCharSelect('practice', false); };

  // Step 2 -> Step 3 (Waiting Room!)
  if ($('btnCharNextRoom')) {
    $('btnCharNextRoom').onclick = async () => {
      AudioEngine.uiClick?.();
      if (Flow.editingFromRoom) {
        Flow.editingFromRoom = false;
        syncRoomProfile();
        renderWaitingRoom(Flow.isLocalRoom ? null : mp.room);
        openModal('waitingModal');
        return;
      }
      if (Flow.entryIntent === 'practice') {
        openLocalWaitingRoom();
        return;
      }
      if (Flow.entryIntent === 'friends_create') {
        try {
          await mp.connect();
          mp.createRoom({
            name: Config.nickname, loadout: getLoadout(),
            stage: $('createStageSel')?.value || Config.stage,
            mode: $('createModeSel')?.value || Config.mode,
            isPublic: $('createPublicChk')?.checked ?? true
          });
        } catch (_) {
          showToast('Server sedang offline — masuk Ruang Tunggu Lokal!');
          openLocalWaitingRoom();
        }
        return;
      }
      await runSmartQuickMatch();
    };
  }

  if ($('btnMatchSettings')) $('btnMatchSettings').onclick = () => { AudioEngine.uiClick?.(); renderMatchSettings(); openModal('matchSettingsModal'); };
  const openRoomsHandler = async () => {
    AudioEngine.uiClick?.();
    openModal('openRoomsModal');
    try { await mp.connect(); mp.listRooms(); } catch (_) { renderOpenRooms([]); }
  };
  if ($('btnRooms')) $('btnRooms').onclick = openRoomsHandler;
  if ($('btnRefreshRooms')) $('btnRefreshRooms').onclick = () => mp.listRooms();
  if ($('btnHostPublicRoom')) {
    $('btnHostPublicRoom').onclick = async () => {
      AudioEngine.uiClick?.();
      try {
        await mp.connect();
        mp.createRoom({ name: Config.nickname, loadout: getLoadout(), stage: Config.stage, mode: Config.mode, isPublic: true });
      } catch (_) { openLocalWaitingRoom(); }
    };
  }
  if ($('btnFriends')) {
    $('btnFriends').onclick = () => {
      AudioEngine.uiClick?.();
      if ($('createStageSel')) $('createStageSel').value = Config.stage;
      if ($('createModeSel')) $('createModeSel').value = Config.mode;
      openModal('friendsModal');
    };
  }
  if ($('btnCreateFriendRoom')) {
    $('btnCreateFriendRoom').onclick = () => {
      AudioEngine.uiClick?.();
      openCharSelect('friends_create', false);
    };
  }
  if ($('btnJoinRoomCode')) {
    $('btnJoinRoomCode').onclick = async () => {
      const code = ($('joinCodeInput').value || '').trim().toUpperCase();
      if (code.length < 4) { showToast('Masukkan kode room yang valid'); return; }
      try { await mp.connect(); mp.joinRoom(code, Config.nickname, getLoadout()); } catch (_) { showToast('Gagal terhubung ke server'); }
    };
  }

  // Waiting room controls: Quick Switcher Strip + Inline Profile + Voice Call / VN + Bots
  if ($('btnQuickProfil')) {
    $('btnQuickProfil').onclick = () => {
      AudioEngine.uiClick?.();
      const bar = $('waitInlineProfileBar');
      if (!bar) return;
      const opening = bar.classList.contains('hidden');
      bar.classList.toggle('hidden', !opening);
      $('btnQuickProfil')?.classList.toggle('active', opening);
      if (opening) {
        const p = loadProfile();
        if ($('waitQuickNickInput')) {
          $('waitQuickNickInput').value = p.nickname || 'Fighter';
          $('waitQuickNickInput').focus();
        }
        renderWaitQuickSwitcher();
      }
    };
  }
  if ($('btnWaitQuickSaveProfile')) {
    $('btnWaitQuickSaveProfile').onclick = () => {
      AudioEngine.uiClick?.();
      const nickRes = setNickname($('waitQuickNickInput')?.value || '');
      if (!nickRes.ok) {
        showToast(nickRes.message || 'Nickname tidak boleh kosong!');
        return;
      }
      const nextTitle = $('waitQuickTitleSelect')?.value;
      if (nextTitle) equipItem('title', nextTitle);
      refreshDashboard();
      syncRoomProfile();
      $('waitInlineProfileBar')?.classList.add('hidden');
      $('btnQuickProfil')?.classList.remove('active');
      renderWaitingRoom(Flow.isLocalRoom ? null : mp.room);
      showToast('Profil diupdate di ruang tunggu!');
    };
  }
  if ($('waitQuickNickInput')) {
    $('waitQuickNickInput').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') $('btnWaitQuickSaveProfile')?.click();
    });
  }
  if ($('btnQuickStyle')) $('btnQuickStyle').onclick = () => { AudioEngine.uiClick?.(); openCharSelect(Flow.entryIntent, true, 'style'); };
  if ($('btnQuickSkin')) $('btnQuickSkin').onclick = () => { AudioEngine.uiClick?.(); openCharSelect(Flow.entryIntent, true, 'skin'); };
  if ($('btnQuickAcc')) $('btnQuickAcc').onclick = () => { AudioEngine.uiClick?.(); openCharSelect(Flow.entryIntent, true, 'acc'); };

  if ($('btnVoiceCall')) {
    $('btnVoiceCall').onclick = () => {
      AudioEngine.uiClick?.();
      if (Voice.inCall) leaveVoiceCall(true);
      else joinVoiceCall();
    };
  }
  if ($('btnVoiceMute')) $('btnVoiceMute').onclick = () => toggleVoiceMute();
  if ($('btnVoiceNote')) {
    $('btnVoiceNote').onclick = () => {
      AudioEngine.uiClick?.();
      if (Voice.recording) stopVoiceNoteRecording(false);
      else startVoiceNoteRecording();
    };
  }

  if ($('btnWaitBgmTrack')) {
    $('btnWaitBgmTrack').onclick = () => {
      const cur = ProfileStore.getBgmTrack();
      const idx = BGM_TRACK_ORDER.indexOf(cur);
      const next = ProfileStore.setBgmTrack(BGM_TRACK_ORDER[(idx + 1) % BGM_TRACK_ORDER.length]);
      AudioEngine.setBgmTrack?.(next);
      AudioEngine.uiClick?.();
      syncHapticsAndTrackUI(getSettings());
      showToast(`Musik BGM: ${(BGM_TRACK_META[next] || BGM_TRACK_META.shonen).label}`);
    };
  }

  $('btnCopyRoom').onclick = () => {
    const code = mp.room?.code || '';
    const link = `${location.origin}${location.pathname}?room=${code}`;
    navigator.clipboard?.writeText(link).catch(() => {});
    showToast(`Link room #${code} disalin!`);
  };
  if ($('btnWaitEditChar')) $('btnWaitEditChar').onclick = () => { AudioEngine.uiClick?.(); openCharSelect(Flow.entryIntent, true); };
  if ($('btnWaitFillBots')) {
    $('btnWaitFillBots').onclick = () => {
      AudioEngine.uiClick?.();
      if (Flow.isLocalRoom) {
        const maxB = (Flow.localRoom.mode === '1v1' ? 2 : 4) - 1;
        while (Flow.localRoom.bots.length < maxB) Flow.localRoom.bots.push(makeLocalBot(Flow.localRoom.bots));
        renderWaitingRoom(null);
      } else if (mp.room) {
        const cur = mp.room.players.length + (mp.room.bots?.length || 0);
        const rem = (mp.room.maxPlayers || 4) - cur;
        for (let i = 0; i < rem; i++) mp.addBot({ difficulty: $('waitDiffSelect')?.value || Config.difficulty });
      }
    };
  }
  if ($('waitModeSelect')) {
    $('waitModeSelect').onchange = (e) => {
      Config.mode = e.target.value;
      if (Flow.isLocalRoom) {
        Flow.localRoom.mode = Config.mode;
        const maxB = Config.mode === '1v1' ? 1 : 3;
        Flow.localRoom.bots = Flow.localRoom.bots.slice(0, maxB);
        renderWaitingRoom(null);
      } else mp.updateSettings({ mode: Config.mode });
    };
  }
  if ($('waitDiffSelect')) {
    $('waitDiffSelect').onchange = (e) => {
      Config.difficulty = e.target.value;
      if (Flow.isLocalRoom) {
        Flow.localRoom.botDifficulty = Config.difficulty;
        renderWaitingRoom(null);
      } else mp.setBotDiff(Config.difficulty);
    };
  }
  if ($('waitStageSelect')) $('waitStageSelect').onchange = (e) => mp.updateSettings({ stage: e.target.value });
  $('btnWaitReady').onclick = () => {
    AudioEngine.uiClick?.();
    if (Flow.isLocalRoom) { Flow.localRoom.ready = !Flow.localRoom.ready; renderWaitingRoom(null); }
    else mp.toggleReady();
  };
  if ($('btnWaitNextArena')) $('btnWaitNextArena').onclick = () => { AudioEngine.uiClick?.(); openArenaSelect(); };
  $('btnWaitStartBots').onclick = () => { AudioEngine.uiClick?.(); openArenaSelect(); };
  $('btnWaitLeave').onclick = () => {
    AudioEngine.uiClick?.();
    cleanupVoiceAll(true);
    stopWaitTimer();
    if (Flow.isLocalRoom) closeModal('waitingModal');
    else mp.leaveRoom();
  };
  $('btnSendChat').onclick = () => {
    const inp = $('waitChatInput'), txt = (inp.value || '').trim();
    if (!txt) return;
    if (Flow.isLocalRoom) appendChat(Config.nickname, txt);
    else mp.sendChat(txt);
    inp.value = '';
  };
  $('waitChatInput').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('btnSendChat').click(); });
  document.querySelectorAll('.quick-chat-chip').forEach((c) => {
    c.onclick = () => {
      if (Flow.isLocalRoom) appendChat(Config.nickname, c.dataset.msg);
      else mp.sendChat(c.dataset.msg);
    };
  });

  // Step 4 (Arena Select) -> Step 5 (Cinematic VS Loading Screen) -> Battle!
  if ($('btnArenaBackRoom')) {
    $('btnArenaBackRoom').onclick = () => {
      AudioEngine.uiClick?.();
      renderWaitingRoom(Flow.isLocalRoom ? null : mp.room);
      openModal('waitingModal');
    };
  }
  if ($('btnArenaPlayNow')) {
    $('btnArenaPlayNow').onclick = () => {
      AudioEngine.uiClick?.();
      if (Flow.isLocalRoom || !mp.inRoom) {
        const snap = getActiveRoomSnapshot();
        snap.stage = Config.stage;
        launchWithLoadingScreen(snap, () => startMatch({ bots: snap.bots, botDifficulty: snap.botDifficulty }));
      } else {
        mp.updateSettings({ stage: Config.stage });
        mp.startMatch(true);
      }
    };
  }

  // Brawlhalla Homepage Menu, Center Hero CTA, Right Utility Bar & Quick Play Card
  if ($('btnAvatar')) $('btnAvatar').onclick = () => { AudioEngine.uiClick?.(); openAvatarStudio(); };
  if ($('heroCustomizeBtn')) $('heroCustomizeBtn').onclick = () => { AudioEngine.uiClick?.(); openAvatarStudio(); };
  if ($('btnCenterHeroCta')) $('btnCenterHeroCta').onclick = () => { AudioEngine.uiClick?.(); openAvatarStudio('skin'); };
  if ($('btnStudioBack')) $('btnStudioBack').onclick = closeAvatarStudio;
  if ($('btnStudioShop')) $('btnStudioShop').onclick = () => { closeAvatarStudio(); openShop(); };
  if ($('btnSaveNick')) {
    $('btnSaveNick').onclick = () => {
      const res = setNickname($('studioNickInput').value);
      if (res.ok) { refreshDashboard(); syncRoomProfile(); showToast('Nickname disimpan!'); }
    };
  }
  document.querySelectorAll('.s-tab').forEach((t) => {
    t.onclick = () => {
      document.querySelectorAll('.s-tab').forEach((x) => x.classList.remove('active'));
      t.classList.add('active'); activeStudioTab = t.dataset.stab; renderStudioTab();
    };
  });

  if ($('btnShop')) $('btnShop').onclick = () => { AudioEngine.uiClick?.(); openShop(); };
  if ($('dashCurrencyBtn')) $('dashCurrencyBtn').onclick = () => { AudioEngine.uiClick?.(); openShop(); };
  if ($('dashAvatarBtn')) $('dashAvatarBtn').onclick = () => { AudioEngine.uiClick?.(); openProfile(); };
  if ($('dashNick')) $('dashNick').onclick = () => { AudioEngine.uiClick?.(); openProfile(); };
  if ($('dashMmrChip')) $('dashMmrChip').onclick = () => { AudioEngine.uiClick?.(); openProfile(); };
  if ($('dashRankBadge')) {
    $('dashRankBadge').style.cursor = 'pointer';
    $('dashRankBadge').onclick = () => { AudioEngine.uiClick?.(); openRanks('mmr'); };
  }
  if ($('btnLeaderboard')) $('btnLeaderboard').onclick = () => { AudioEngine.uiClick?.(); openRanks(); };
  if ($('btnDaily')) $('btnDaily').onclick = () => { AudioEngine.uiClick?.(); openDaily(); };
  if ($('btnControls')) $('btnControls').onclick = () => { AudioEngine.uiClick?.(); openModal('comboModal'); };
  if ($('btnSettings')) $('btnSettings').onclick = () => { AudioEngine.uiClick?.(); openSettings(); };
  if ($('btnQuickPlayCard')) $('btnQuickPlayCard').onclick = () => { AudioEngine.uiClick?.(); openCharSelect('online', false); };

  // Fullscreen Landscape Mode (graceful requestFullscreen + orientation.lock('landscape'))
  async function toggleFullscreenLandscape(forceEnter = false) {
    AudioEngine.uiClick?.();
    const docEl = document.documentElement;
    const isFs = Boolean(document.fullscreenElement || document.webkitFullscreenElement);
    try {
      if (isFs && !forceEnter) {
        if (document.exitFullscreen) await document.exitFullscreen();
        else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
        try { screen.orientation?.unlock?.(); } catch (_) {}
        $('btnLandscapeMode')?.classList.remove('active-util');
        showToast('Keluar dari Fullscreen');
        return;
      }
      if (!isFs) {
        if (docEl.requestFullscreen) await docEl.requestFullscreen();
        else if (docEl.webkitRequestFullscreen) docEl.webkitRequestFullscreen();
      }
      if (screen.orientation && typeof screen.orientation.lock === 'function') {
        try { await screen.orientation.lock('landscape'); } catch (_) {}
      }
      $('btnLandscapeMode')?.classList.add('active-util');
      showToast('Mode Fullscreen Landscape Aktif!');
    } catch (_) {
      showToast('Putar HP ke posisi Horizontal (Landscape) untuk layar penuh!');
    }
  }
  if ($('btnLandscapeMode')) {
    if (UI_ICONS.landscape) $('btnLandscapeMode').innerHTML = UI_ICONS.landscape;
    $('btnLandscapeMode').onclick = () => toggleFullscreenLandscape(false);
  }
  if ($('btnRotateFullscreen')) $('btnRotateFullscreen').onclick = () => toggleFullscreenLandscape(true);

  let rotateHintDismissed = false;
  const syncRotateHintVisibility = () => {
    const pill = $('rotateHintPill');
    if (!pill) return;
    const isPortrait = window.innerHeight > window.innerWidth;
    pill.classList.toggle('hidden', !isPortrait || rotateHintDismissed);
    const isFs = Boolean(document.fullscreenElement || document.webkitFullscreenElement);
    $('btnLandscapeMode')?.classList.toggle('active-util', isFs);
  };
  if ($('btnDismissRotateHint')) {
    $('btnDismissRotateHint').onclick = () => {
      AudioEngine.uiClick?.();
      rotateHintDismissed = true;
      syncRotateHintVisibility();
    };
  }
  window.addEventListener('resize', syncRotateHintVisibility, { passive: true });
  window.addEventListener('orientationchange', syncRotateHintVisibility, { passive: true });
  document.addEventListener('fullscreenchange', syncRotateHintVisibility, { passive: true });
  syncRotateHintVisibility();

  // Featured Patch / What's New Carousel (#patchBannerCard) — 2 slides + 6s auto-rotate
  const PATCH_SLIDES = [
    {
      img: PATCH_ACTION_URL,
      title: "WHAT'S NEW: BRAWLHALLA COMBOS & 16 JURUS",
      action: () => openModal('comboModal')
    },
    {
      img: PATCH_LEGENDS_URL,
      title: '24 SKINS UNLOCKED • VOICE CALL LOBBY',
      action: () => openAvatarStudio('skin')
    }
  ];
  let patchSlideIdx = 0;
  let patchAutoTimer = null;

  function renderPatchSlide(idx) {
    patchSlideIdx = ((idx % PATCH_SLIDES.length) + PATCH_SLIDES.length) % PATCH_SLIDES.length;
    const slide = PATCH_SLIDES[patchSlideIdx];
    const imgEl = $('patchBannerImg');
    if (imgEl && imgEl.getAttribute('src') !== slide.img) {
      imgEl.classList.add('is-swapping');
      imgEl.src = slide.img;
      requestAnimationFrame(() => setTimeout(() => imgEl.classList.remove('is-swapping'), 160));
    }
    if ($('patchBannerTitle')) $('patchBannerTitle').textContent = slide.title;
    $('patchDots')?.querySelectorAll('.bh-patch-dot').forEach((d, i) => {
      d.classList.toggle('active', i === patchSlideIdx);
    });
  }
  function resetPatchAutoTimer() {
    clearInterval(patchAutoTimer);
    patchAutoTimer = setInterval(() => {
      if ($('dashboardOverlay')?.classList.contains('hidden')) return;
      renderPatchSlide(patchSlideIdx + 1);
    }, 6000);
  }
  if ($('btnPatchPrev')) {
    $('btnPatchPrev').onclick = (e) => {
      e.stopPropagation();
      AudioEngine.uiClick?.();
      renderPatchSlide(patchSlideIdx - 1);
      resetPatchAutoTimer();
    };
  }
  if ($('btnPatchNext')) {
    $('btnPatchNext').onclick = (e) => {
      e.stopPropagation();
      AudioEngine.uiClick?.();
      renderPatchSlide(patchSlideIdx + 1);
      resetPatchAutoTimer();
    };
  }
  $('patchDots')?.querySelectorAll('.bh-patch-dot').forEach((dot) => {
    dot.onclick = (e) => {
      e.stopPropagation();
      AudioEngine.uiClick?.();
      renderPatchSlide(Number(dot.dataset.slide) || 0);
      resetPatchAutoTimer();
    };
  });
  if ($('patchBannerStage')) {
    $('patchBannerStage').onclick = () => {
      AudioEngine.uiClick?.();
      PATCH_SLIDES[patchSlideIdx]?.action?.();
    };
  }
  renderPatchSlide(0);
  resetPatchAutoTimer();

  // 360° Lobby Turntable Swipe & Tap Pose Interaction on 3D Hero Showcase
  const heroZone = $('dashHeroZone');
  if (heroZone) {
    heroZone.style.pointerEvents = 'auto';
    let dragActive = false, dragStartX = 0, dragLastX = 0, dragMoved = 0;
    heroZone.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button')) return;
      dragActive = true; dragStartX = e.clientX; dragLastX = e.clientX; dragMoved = 0;
      heroZone.setPointerCapture?.(e.pointerId);
    });
    heroZone.addEventListener('pointermove', (e) => {
      if (!dragActive) return;
      const dx = e.clientX - dragLastX;
      dragLastX = e.clientX;
      dragMoved += Math.abs(dx);
      if (dragMoved > 4) {
        Game.lobbyAutoSpin = false;
        Game.lobbySpin += dx * 0.014;
        scene3d.addLobbyYaw?.(dx * 0.014);
        $('lobbyDragHint')?.classList.add('fade-out');
      }
    });
    const endHeroDrag = () => {
      if (!dragActive) return;
      dragActive = false;
      if (dragMoved < 10 && Game.phase === 'lobby') {
        scene3d.triggerLobbyPose?.();
        AudioEngine.swing?.();
        $('lobbyDragHint')?.classList.add('fade-out');
      }
    };
    heroZone.addEventListener('pointerup', endHeroDrag);
    heroZone.addEventListener('pointercancel', endHeroDrag);
  }

  // Live Ping Indicator Pill
  mp.on('pong', (ev) => {
    const pill = $('dashPingPill');
    if (!pill || typeof ev?.pingMs !== 'number') return;
    pill.classList.remove('hidden');
    pill.textContent = `${Math.round(ev.pingMs)}ms`;
    pill.style.color = ev.pingMs < 90 ? '#4ade80' : (ev.pingMs < 180 ? '#facc15' : '#f87171');
  });

  // Shared Audio (BGM + SFX), Haptics & Quality toggles
  const syncTopUtil = () => {
    const q = scene3d.highQuality ? 'HD' : 'LITE';
    if ($('btnQuality')) $('btnQuality').textContent = q;
    if ($('dashQualityBtn')) $('dashQualityBtn').textContent = q;
    if ($('btnSound')) $('btnSound').textContent = AudioEngine.enabled ? 'SFX' : 'MUTE';
    if ($('btnBgmBattle')) $('btnBgmBattle').textContent = AudioEngine.bgm ? 'BGM' : 'NO BGM';
    $('dashSoundBtn')?.classList.toggle('active-util', !!AudioEngine.enabled);
    $('dashBgmBtn')?.classList.toggle('active-util', !!AudioEngine.bgm);
    syncHapticsAndTrackUI(getSettings());
  };
  const toggleHapticsQuick = () => {
    const next = ProfileStore.setHapticsEnabled(!ProfileStore.getHapticsEnabled());
    haptics?.setEnabled?.(next);
    AudioEngine.setHapticsEnabled?.(next);
    AudioEngine.uiClick?.();
    if (next) haptics?.tap?.();
    syncTopUtil();
    showToast(next ? 'Getaran HP: ON' : 'Getaran HP: OFF');
  };
  const toggleQualityQuick = () => { scene3d.setQuality(!scene3d.highQuality); AudioEngine.uiClick?.(); syncTopUtil(); };
  const toggleSoundQuick = () => { AudioEngine.toggle(); AudioEngine.uiClick?.(); syncTopUtil(); };
  if ($('dashQualityBtn')) $('dashQualityBtn').onclick = toggleQualityQuick;
  if ($('btnQuality')) $('btnQuality').onclick = toggleQualityQuick;
  if ($('dashSoundBtn')) $('dashSoundBtn').onclick = toggleSoundQuick;
  if ($('btnSound')) $('btnSound').onclick = toggleSoundQuick;
  if ($('dashBgmBtn')) $('dashBgmBtn').onclick = () => { AudioEngine.toggleBgm?.(); AudioEngine.uiClick?.(); syncTopUtil(); };
  if ($('btnBgmBattle')) $('btnBgmBattle').onclick = () => { AudioEngine.toggleBgm?.(); AudioEngine.uiClick?.(); syncTopUtil(); };
  if ($('dashHapticsBtn')) $('dashHapticsBtn').onclick = toggleHapticsQuick;
  if ($('btnHapticsBattle')) $('btnHapticsBattle').onclick = toggleHapticsQuick;

  // Pause & Result buttons
  $('btnRematch').onclick = () => {
    if (Game.isOnline && mp.inRoom) {
      if (mp.isHost) mp.startMatch(true);
      else { mp.returnWaiting(); closeModal('resultOverlay'); openModal('waitingModal'); }
    } else startMatch();
  };
  $('btnChangeFighter').onclick = () => { cleanupVoiceAll(true); if (mp.inRoom) mp.leaveRoom(); returnToLobby(); };
  $('btnLobby').onclick = () => { cleanupVoiceAll(true); if (mp.inRoom) mp.leaveRoom(); returnToLobby(); };
  $('btnPause').onclick = () => togglePause(Game.phase === 'playing');
  $('btnResume').onclick = () => togglePause(false);
  $('btnRestartPause').onclick = startMatch;
  $('btnBackLobbyPause').onclick = () => { cleanupVoiceAll(true); if (mp.inRoom) mp.leaveRoom(); returnToLobby(); };

  // =========================================================================
  // CLOUD RECOVERY CODE COPY & ACCOUNT RESTORE (#profileModal)
  // =========================================================================
  if ($('btnCopyRecovery')) {
    $('btnCopyRecovery').onclick = () => {
      AudioEngine.uiClick?.();
      const code = ($('profRecoveryCode')?.textContent || ProfileStore.loadProfile().recoveryCode || '').trim();
      if (!code || code === 'AMP-...' || code === 'SYNC...' || code === 'OFFLINE') {
        showToast('Kode recovery belum siap — coba lagi saat online!');
        return;
      }
      navigator.clipboard?.writeText(code).catch(() => {});
      showToast(`Kode Recovery ${code} disalin!`);
    };
  }
  const handleRestoreAccount = async () => {
    const inp = $('inputRestoreCode');
    const btn = $('btnRestoreAccount');
    const rawCode = (inp?.value || '').trim().toUpperCase();
    if (!rawCode) {
      showToast('Masukkan kode recovery terlebih dahulu (cth: AMP-7K2)');
      inp?.focus();
      return;
    }
    AudioEngine.uiClick?.();
    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Memulihkan...';
    }
    try {
      const res = await ProfileStore.restoreProfileByCode(rawCode);
      if (res?.ok) {
        AudioEngine.uiBuy?.() || AudioEngine.pickup?.();
        if (inp) inp.value = '';
        refreshDashboard();
        renderWaitQuickSwitcher();
        syncRoomProfile();
        openProfile();
        showToast(res.message || 'Akun berhasil dipulihkan!');
      } else {
        showToast(res?.message || 'Kode recovery tidak ditemukan.');
      }
    } catch (_) {
      showToast('Gagal menghubungi server Cloud Sync.');
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = 'Pulihkan';
      }
    }
  };
  if ($('btnRestoreAccount')) $('btnRestoreAccount').onclick = handleRestoreAccount;
  if ($('inputRestoreCode')) {
    $('inputRestoreCode').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') handleRestoreAccount();
    });
  }

  // =========================================================================
  // PWA SERVICE WORKER & PLAY STORE / INSTALL APP PROMPT (#btnInstallApp)
  // =========================================================================
  try {
    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }
  } catch (_) {}

  let deferredInstallPrompt = null;
  function syncInstallAppBtn() {
    $('btnInstallApp')?.classList.toggle('hidden', !deferredInstallPrompt);
  }
  if (typeof window !== 'undefined') {
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredInstallPrompt = e;
      syncInstallAppBtn();
    });
    window.addEventListener('appinstalled', () => {
      deferredInstallPrompt = null;
      syncInstallAppBtn();
      showToast('Brawl Amped berhasil di-install!');
    });
  }
  if ($('btnInstallApp')) {
    $('btnInstallApp').onclick = async () => {
      if (!deferredInstallPrompt) return;
      AudioEngine.uiClick?.();
      try {
        deferredInstallPrompt.prompt();
        const choice = await deferredInstallPrompt.userChoice;
        if (choice?.outcome === 'accepted') {
          showToast('Menginstall Brawl Amped...');
        }
      } catch (_) {}
      deferredInstallPrompt = null;
      syncInstallAppBtn();
    };
  }
  syncInstallAppBtn();

  // =========================================================================
  // ESPORTS BROADCAST BANNER & DRAMATIC FINISH SPEEDLINES OVERLAY
  // =========================================================================
  let bannerOutTimer = null;
  let bannerHideTimer = null;

  function triggerDramaticOverlay(active) {
    const el = $('dramaticSpeedlines');
    if (!el) return;
    if (active) {
      el.classList.remove('hidden');
      requestAnimationFrame(() => el.classList.add('active'));
    } else {
      el.classList.remove('active');
      el.classList.add('hidden');
    }
  }

  function showMatchBanner(title, sub = '', theme = 'gold', durMs = 1900) {
    const el = $('esportsBanner');
    if (!el) return;
    clearTimeout(bannerOutTimer);
    clearTimeout(bannerHideTimer);
    const validTheme = (theme === 'cyan' || theme === 'crimson' || theme === 'gold') ? theme : 'gold';
    const titleEl = $('esportsBannerTitle');
    const subEl = $('esportsBannerSub');
    if (titleEl) titleEl.textContent = String(title || '');
    if (subEl) {
      const subStr = String(sub || '').trim();
      subEl.textContent = subStr;
      subEl.classList.toggle('hidden', !subStr);
    }
    el.classList.remove('theme-gold', 'theme-cyan', 'theme-crimson', 'is-out', 'hidden');
    el.classList.add(`theme-${validTheme}`);
    // Force reflow so rapid consecutive banners smoothly replay slam-in
    void el.offsetWidth;
    const stayMs = Math.max(400, Number(durMs) || 1900);
    bannerOutTimer = setTimeout(() => {
      el.classList.add('is-out');
      bannerHideTimer = setTimeout(() => {
        el.classList.add('hidden');
        el.classList.remove('is-out');
      }, 240);
    }, stayMs);
  }

  if (typeof window !== 'undefined') {
    window.triggerDramaticOverlay = triggerDramaticOverlay;
    window.showMatchBanner = showMatchBanner;
  }

  // =========================================================================
  // 30-SECOND INTERACTIVE FIRST-TIME TUTORIAL FLOATING PILL (#tutorialHud)
  // =========================================================================
  const TUT_STEP_IDS = Object.freeze({
    jump3:  'tutStepJump3',
    combo3: 'tutStepCombo3',
    skill:  'tutStepSkill',
    tech:   'tutStepTech'
  });
  const TUT_KEYS = Object.keys(TUT_STEP_IDS);

  const tutState = {
    active: false,
    completed: false,
    forceReplay: false,
    dismissedSession: false,
    hideTimer: null,
    done: { jump3: false, combo3: false, skill: false, tech: false }
  };

  function normalizeTutEventKey(raw) {
    const s = String(raw || '').trim().toLowerCase();
    if (!s) return null;
    if (s === 'jump3' || s === 'jump2' || s === 'airjump' || s === 'doublejump' || s === 'triplejump') return 'jump3';
    if (s === 'combo3' || s === 'combo' || s === 'rush3') return 'combo3';
    if (s === 'skill' || s === 'special' || s === 'jurus') return 'skill';
    if (s === 'tech' || s === 'chase_dodge' || s === 'chasedodge' || s === 'recovery' || s === 'gravity_cancel' || s === 'gc') return 'tech';
    return TUT_STEP_IDS[s] ? s : null;
  }

  function renderTutorialHudState(justCompletedKey = null) {
    let doneCount = 0;
    for (const k of TUT_KEYS) {
      const isDone = Boolean(tutState.done[k]);
      if (isDone) doneCount += 1;
      const row = $(TUT_STEP_IDS[k]);
      if (!row) continue;
      row.classList.toggle('is-done', isDone);
      if (justCompletedKey === k) {
        row.classList.remove('just-done');
        void row.offsetWidth;
        row.classList.add('just-done');
        setTimeout(() => row.classList.remove('just-done'), 380);
      }
    }
    const pct = Math.round((doneCount / TUT_KEYS.length) * 100);
    if ($('tutProgressTxt')) $('tutProgressTxt').textContent = `${doneCount}/${TUT_KEYS.length}`;
    if ($('tutProgressFill')) $('tutProgressFill').style.width = `${pct}%`;
    $('tutorialHud')?.classList.toggle('is-complete', doneCount >= TUT_KEYS.length);
    return doneCount;
  }

  function hideTutorialHud() {
    clearTimeout(tutState.hideTimer);
    tutState.hideTimer = null;
    tutState.active = false;
    $('tutorialHud')?.classList.add('hidden');
  }

  function startTutorialHud({ force = false } = {}) {
    clearTimeout(tutState.hideTimer);
    tutState.hideTimer = null;
    if (!force) {
      const p = ProfileStore.loadProfile();
      if (p.tutorialDone || tutState.dismissedSession) {
        hideTutorialHud();
        return;
      }
    }
    tutState.active = true;
    tutState.completed = false;
    for (const k of TUT_KEYS) tutState.done[k] = false;
    renderTutorialHudState(null);
    $('tutorialHud')?.classList.remove('hidden');
  }

  if (typeof window !== 'undefined') {
    window.addEventListener('brawl:tut-event', (e) => {
      if (!tutState.active || tutState.completed) return;
      const d = e?.detail;
      const rawKey = typeof d === 'string'
        ? d
        : (d?.step || d?.type || d?.id || d?.event || d?.action || '');
      const key = normalizeTutEventKey(rawKey);
      if (!key || tutState.done[key]) return;

      tutState.done[key] = true;
      const doneCount = renderTutorialHudState(key);
      AudioEngine.pickup?.() || AudioEngine.uiClick?.();
      haptics?.tap?.();

      if (doneCount >= TUT_KEYS.length) {
        tutState.completed = true;
        tutState.forceReplay = false;
        const res = ProfileStore.markTutorialDone();
        refreshDashboard();
        AudioEngine.victory?.() || AudioEngine.uiBuy?.() || AudioEngine.pickup?.();
        const bannerFn = (typeof window !== 'undefined' && typeof window.showMatchBanner === 'function')
          ? window.showMatchBanner
          : showMatchBanner;
        bannerFn(
          'TUTORIAL MASTER!',
          res?.alreadyDone ? 'LATIHAN SEMPURNA!' : '+500 KOIN BONUS!',
          'gold'
        );
        tutState.hideTimer = setTimeout(() => hideTutorialHud(), 1600);
      }
    });
  }

  if ($('btnSkipTutorial')) {
    $('btnSkipTutorial').onclick = (e) => {
      e.stopPropagation();
      AudioEngine.uiClick?.();
      tutState.dismissedSession = true;
      tutState.forceReplay = false;
      hideTutorialHud();
      showToast('Tutorial dilewati — bisa diulang lewat Panduan Kombo');
    };
  }

  if ($('btnReplayTutorial')) {
    $('btnReplayTutorial').onclick = () => {
      AudioEngine.uiClick?.();
      closeModal('comboModal');
      tutState.forceReplay = true;
      tutState.dismissedSession = false;
      if (Game.phase === 'lobby') {
        startMatch({ botDifficulty: 'easy' });
      } else {
        startTutorialHud({ force: true });
      }
    };
  }

  // Sync Tutorial HUD & Dramatic Overlay cleanly with battle lifecycle via #touchHud visibility
  const touchHudEl = $('touchHud');
  if (touchHudEl && typeof MutationObserver !== 'undefined') {
    let wasInBattle = !touchHudEl.classList.contains('hidden');
    const syncBattleOverlayState = () => {
      const inBattle = !touchHudEl.classList.contains('hidden');
      if (inBattle === wasInBattle) return;
      wasInBattle = inBattle;
      if (inBattle) {
        if (!Game.isOnline) {
          startTutorialHud({ force: tutState.forceReplay });
        } else {
          hideTutorialHud();
        }
      } else {
        hideTutorialHud();
        triggerDramaticOverlay(false);
      }
    };
    const tutObserver = new MutationObserver(syncBattleOverlayState);
    tutObserver.observe(touchHudEl, { attributes: true, attributeFilter: ['class'] });
  }

  // Check URL ?room=CODE invite deep-link!
  const urlRoom = new URLSearchParams(location.search).get('room');
  if (urlRoom) {
    mp.connect().then(() => {
      mp.joinRoom(urlRoom.trim().toUpperCase(), Config.nickname, getLoadout());
    }).catch(() => {});
  }

  refreshDashboard();
  renderMatchSettings();
  renderWaitQuickSwitcher();
  updateVoiceBarUI();
  syncTopUtil();
  syncCloudRecoveryUI(ProfileStore.loadProfile());

  return { refreshDashboard, showToast, applySettings };
}

// =========================================================================
// IN-BATTLE HUD CARDS (drawn on #hudCanvas by main.js drawHUD())
// Painted skin portrait (+ never-blank fallback emblem), stock hearts,
// readable HP% bar with ghost damage, MP bar, low-HP pulse & hit shake.
// =========================================================================
const hudPortraitCache = new Map();
let hudCardsBottomPx = -1;

function normHudSkinId(id) {
  return String(id || 'crimson').trim().toLowerCase().replace(/^skin_/, '');
}

/**
 * Cached portrait loader for every fighter (player, bots & remote players).
 * Retries twice with a cache-buster before falling back to the drawn emblem.
 * @param {string} skinId
 */
export function getHudPortrait(skinId) {
  const id = normHudSkinId(skinId);
  let entry = hudPortraitCache.get(id);
  if (entry) return entry;
  const img = new Image();
  entry = { id, img, ok: false, failed: false, tries: 0 };
  const load = () => {
    entry.tries++;
    const url = getSkinArtUrl(id);
    img.src = entry.tries > 1 ? `${url}?r=${entry.tries}` : url;
  };
  img.decoding = 'async';
  img.onload = () => { entry.ok = img.naturalWidth > 0; entry.failed = !entry.ok; };
  img.onerror = () => {
    entry.ok = false;
    if (entry.tries < 3) setTimeout(load, 700 * entry.tries);
    else entry.failed = true;
  };
  hudPortraitCache.set(id, entry);
  load();
  return entry;
}

/** Warm the portrait cache (e.g. on the VS loading screen). */
export function preloadHudPortraits(ids) {
  for (const id of ids || []) getHudPortrait(id);
}

function hudShortName(name) {
  return String(name || '?').replace(/^(BOT|CPU|AI)\s+/i, '').trim() || '?';
}

function fitHudText(ctx, text, maxW) {
  let t = String(text || '');
  if (ctx.measureText(t).width <= maxW) return t;
  while (t.length > 1 && ctx.measureText(t + '…').width > maxW) t = t.slice(0, -1);
  return t + '…';
}

function drawHudPortrait(ctx, f, ax, ay, aw, ah, r) {
  const pal = f.palette || {};
  const entry = getHudPortrait(pal.id || 'crimson');
  ctx.save();
  ctx.beginPath(); ctx.roundRect(ax, ay, aw, ah, r); ctx.clip();
  // Fallback emblem (also the backdrop while the WebP streams in): never a blank box
  const g = ctx.createLinearGradient(ax, ay, ax + aw, ay + ah);
  g.addColorStop(0, pal.main || '#334155');
  g.addColorStop(1, pal.sub || '#0f172a');
  ctx.fillStyle = g; ctx.fillRect(ax, ay, aw, ah);
  const img = entry.img;
  if (entry.ok && img.complete && img.naturalWidth > 0) {
    const ir = img.naturalWidth / img.naturalHeight, br = aw / ah;
    let sx = 0, sy = 0, sw = img.naturalWidth, sh = img.naturalHeight;
    if (ir > br) { sw = img.naturalHeight * br; sx = (img.naturalWidth - sw) * 0.5; }
    else { sh = img.naturalWidth / br; sy = (img.naturalHeight - sh) * 0.16; }
    ctx.drawImage(img, sx, sy, sw, sh, ax, ay, aw, ah);
  } else {
    ctx.fillStyle = pal.trim || 'rgba(255,255,255,0.35)';
    ctx.globalAlpha = 0.55;
    ctx.beginPath(); ctx.moveTo(ax, ay + ah * 0.72); ctx.lineTo(ax + aw, ay + ah * 0.38); ctx.lineTo(ax + aw, ay + ah * 0.52); ctx.lineTo(ax, ay + ah * 0.86); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 ${Math.round(ah * 0.56)}px system-ui, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(0,0,0,0.75)'; ctx.shadowBlur = 4;
    ctx.fillText(hudShortName(f.name).charAt(0).toUpperCase(), ax + aw * 0.5, ay + ah * 0.52);
  }
  if (f.eliminated) {
    ctx.fillStyle = 'rgba(2,6,15,0.62)'; ctx.fillRect(ax, ay, aw, ah);
    ctx.fillStyle = '#f87171'; ctx.font = `900 ${Math.round(ah * 0.38)}px system-ui, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.shadowBlur = 0;
    ctx.fillText('KO', ax + aw * 0.5, ay + ah * 0.52);
  }
  ctx.restore();
}

function heartPath(ctx, cx, cy, s) {
  ctx.beginPath();
  ctx.moveTo(cx, cy + s * 0.42);
  ctx.bezierCurveTo(cx - s * 0.62, cy - s * 0.02, cx - s * 0.36, cy - s * 0.58, cx, cy - s * 0.2);
  ctx.bezierCurveTo(cx + s * 0.36, cy - s * 0.58, cx + s * 0.62, cy - s * 0.02, cx, cy + s * 0.42);
  ctx.closePath();
}

/** Returns the drawn width. Hearts right-aligned at `right`. */
function drawStocks(ctx, f, right, cy, s, time) {
  const lives = Math.max(0, f.lives | 0);
  const maxLives = Math.max(lives, f.maxLives | 0, 3);
  const step = s + 2;
  if (maxLives > 5) {
    ctx.font = `900 ${Math.round(s * 1.05)}px system-ui, sans-serif`;
    ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    const label = `×${lives}`;
    ctx.fillStyle = '#fecdd3'; ctx.fillText(label, right, cy + 0.5);
    const tw = ctx.measureText(label).width;
    heartPath(ctx, right - tw - s * 0.6, cy, s);
    ctx.fillStyle = '#f43f5e'; ctx.fill();
    return tw + s * 1.3;
  }
  for (let i = 0; i < maxLives; i++) {
    const cx = right - s * 0.5 - (maxLives - 1 - i) * step;
    const alive = i < lives;
    const last = alive && lives === 1 && !f.eliminated;
    const sc = last ? s * (1 + 0.14 * Math.sin(time * 10)) : s;
    heartPath(ctx, cx, cy, sc);
    if (alive) {
      ctx.fillStyle = last ? '#fb7185' : '#f43f5e'; ctx.fill();
      ctx.strokeStyle = 'rgba(15,23,42,0.9)'; ctx.lineWidth = 1; ctx.stroke();
    } else {
      ctx.strokeStyle = 'rgba(226,232,240,0.32)'; ctx.lineWidth = 1.1; ctx.stroke();
    }
  }
  return maxLives * step;
}

function drawLowHpVignette(ctx, f, time, W, H) {
  if (!f || f.eliminated || f.state === 'dead') return;
  const hr = Math.max(0, f.hp / Math.max(1, f.maxHp));
  if (hr > 0.3) return;
  const sev = 1 - hr / 0.3; // 0..1
  const pulse = 0.5 + 0.5 * Math.sin(time * (6 + sev * 6));
  const a = (0.16 + sev * 0.2) * (0.55 + 0.45 * pulse);
  ctx.save();
  const vg = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.36, W / 2, H / 2, Math.max(W, H) * 0.7);
  vg.addColorStop(0, 'rgba(220,38,38,0)');
  vg.addColorStop(1, `rgba(220,38,38,${a.toFixed(3)})`);
  ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
  ctx.restore();
}

/**
 * Draws all fighter status cards.
 * @param {CanvasRenderingContext2D} ctx
 * @param {{fighters:any[], rects:{x:number,y:number,w:number,h:number}[], time:number, compact:boolean,
 *   narrow:boolean, getTier:(f:any)=>any, canvasW:number, canvasH:number}} o
 */
export function drawFighterHudCards(ctx, o) {
  const { fighters, rects, time = 0, compact = false, getTier, canvasW = 0, canvasH = 0 } = o;
  if (!fighters || !rects) return;
  drawLowHpVignette(ctx, fighters.find((f) => f.isPlayer), time, canvasW, canvasH);

  let bottom = 0;
  for (let i = 0; i < fighters.length; i++) {
    const f = fighters[i], rect = rects[i];
    if (!f || !rect) continue;
    const { y, w, h } = rect;
    bottom = Math.max(bottom, y + h);
    const tier = f.damageTier || (getTier ? getTier(f) : { color: '#f8fafc', tier: 'white' });
    const hr = Math.max(0, Math.min(1, f.hp / Math.max(1, f.maxHp)));
    const ghostR = Math.max(hr, Math.min(1, (f.hpGhost ?? f.hp) / Math.max(1, f.maxHp)));
    const low = !f.eliminated && hr <= 0.3;
    const pulse = 0.5 + 0.5 * Math.sin(time * (hr <= 0.15 ? 14 : 9));
    // Fresh-damage shake (decays as the ghost bar catches up)
    const dmgGap = ghostR - hr;
    const shake = dmgGap > 0.01 && !f.eliminated ? Math.min(2.6, dmgGap * 40) * Math.sin(time * 85 + i) : 0;
    const x = rect.x + shake;
    const r = compact ? 9 : 11;

    ctx.save();
    ctx.globalAlpha = f.eliminated ? 0.5 : 1;

    // Card body
    const bg = ctx.createLinearGradient(x, y, x, y + h);
    bg.addColorStop(0, 'rgba(22,32,54,0.92)');
    bg.addColorStop(1, 'rgba(8,13,26,0.9)');
    ctx.fillStyle = bg;
    if (low) { ctx.shadowColor = 'rgba(239,68,68,0.9)'; ctx.shadowBlur = 6 + pulse * 10; }
    else if (f.ampedTimer > 0) { ctx.shadowColor = 'rgba(253,224,71,0.85)'; ctx.shadowBlur = 10; }
    ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = f.ampedTimer > 0 ? '#fde047'
      : low ? `rgba(248,113,113,${(0.55 + 0.45 * pulse).toFixed(2)})`
      : f.isPlayer ? '#facc15' : 'rgba(255,255,255,0.2)';
    ctx.lineWidth = (f.isPlayer || low || f.ampedTimer > 0) ? 2 : 1;
    ctx.stroke();
    // Palette accent strip on the inner top edge
    ctx.save();
    ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.clip();
    ctx.fillStyle = f.palette?.main || '#64748b';
    ctx.globalAlpha *= 0.85; ctx.fillRect(x, y, w, 2);
    if (f.flashTimer > 0 && !f.eliminated) {
      ctx.globalAlpha = Math.min(0.35, f.flashTimer * 3);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(x, y, w, h);
    }
    ctx.restore();

    // Portrait
    const pad = compact ? 4 : 5;
    const ah = h - pad * 2, aw = ah;
    const ax = x + pad, ay = y + pad;
    drawHudPortrait(ctx, f, ax, ay, aw, ah, compact ? 7 : 8);
    ctx.save();
    ctx.strokeStyle = tier.color; ctx.lineWidth = tier.pulse ? 2 + pulse : 1.8;
    if (tier.smoke) { ctx.shadowColor = tier.color; ctx.shadowBlur = tier.pulse ? 5 + pulse * 7 : 5; }
    ctx.beginPath(); ctx.roundRect(ax, ay, aw, ah, compact ? 7 : 8); ctx.stroke();
    ctx.restore();

    // Text + bars column
    const bx = ax + aw + (compact ? 6 : 7);
    const bw = Math.max(30, x + w - bx - (compact ? 6 : 7));
    const nameY = y + h * 0.3;
    const hpY = y + h * 0.42, hpH = Math.max(10, Math.round(h * 0.24));
    const mpY = hpY + hpH + 3.5, mpH = Math.max(3.5, h * 0.085);

    const heartS = compact ? 7.5 : 8.5;
    const stocksW = drawStocks(ctx, f, x + w - (compact ? 6 : 7), nameY - 0.5, heartS, time);
    ctx.fillStyle = f.isPlayer ? '#fde68a' : '#ffffff';
    ctx.font = `800 ${compact ? 10 : 11}px system-ui, sans-serif`;
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(fitHudText(ctx, f.name, bw - stocksW - 6), bx, nameY);

    // HP bar
    const br = hpH * 0.45;
    ctx.save();
    ctx.beginPath(); ctx.roundRect(bx, hpY, bw, hpH, br); ctx.clip();
    ctx.fillStyle = 'rgba(2,6,15,0.78)'; ctx.fillRect(bx, hpY, bw, hpH);
    ctx.fillStyle = 'rgba(254,240,138,0.92)'; ctx.fillRect(bx, hpY, bw * ghostR, hpH);
    const hpCol = hr > 0.75 ? '#22c55e' : hr > 0.5 ? '#facc15' : hr > 0.3 ? '#fb923c' : '#ef4444';
    const hg = ctx.createLinearGradient(0, hpY, 0, hpY + hpH);
    hg.addColorStop(0, '#ffffff'); hg.addColorStop(0.18, hpCol); hg.addColorStop(1, hpCol);
    ctx.fillStyle = hg;
    if (low) ctx.globalAlpha *= 0.7 + 0.3 * pulse;
    ctx.fillRect(bx, hpY, bw * hr, hpH);
    ctx.globalAlpha = f.eliminated ? 0.5 : 1;
    ctx.fillStyle = 'rgba(2,6,15,0.55)';
    for (let t = 1; t < 4; t++) ctx.fillRect(Math.round(bx + bw * t * 0.25), hpY, 1, hpH);
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(bx, hpY + hpH - 2, bw * hr, 2);
    ctx.restore();
    ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.roundRect(bx, hpY, bw, hpH, br); ctx.stroke();
    // HP% readout inside the bar
    const pct = f.eliminated ? 'KO' : `${Math.ceil(hr * 100)}%`;
    ctx.font = `900 ${Math.max(9, Math.round(hpH * 0.82))}px system-ui, sans-serif`;
    ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 2.6; ctx.strokeStyle = 'rgba(2,6,15,0.92)'; ctx.lineJoin = 'round';
    ctx.strokeText(pct, bx + bw - 3, hpY + hpH * 0.54);
    ctx.fillStyle = low ? '#fecaca' : '#ffffff';
    ctx.fillText(pct, bx + bw - 3, hpY + hpH * 0.54);

    // MP / skill energy bar
    const mpR = Math.max(0, Math.min(1, f.mp / Math.max(1, f.maxMp)));
    const canSkill = f.accessory && f.mp >= f.accessory.mpCost;
    ctx.fillStyle = 'rgba(2,6,15,0.72)';
    ctx.beginPath(); ctx.roundRect(bx, mpY, bw, mpH, mpH / 2); ctx.fill();
    if (mpR > 0) {
      ctx.fillStyle = canSkill ? '#38bdf8' : '#64748b';
      ctx.beginPath(); ctx.roundRect(bx, mpY, Math.max(mpH, bw * mpR), mpH, mpH / 2); ctx.fill();
    }
    ctx.restore();
  }

  // Expose the card stack's bottom edge so DOM widgets (combo meter) never overlap it
  const b = Math.round(bottom);
  if (b !== hudCardsBottomPx && typeof document !== 'undefined') {
    hudCardsBottomPx = b;
    document.documentElement.style.setProperty('--hud-cards-bottom', `${b}px`);
  }
}

// Per-hit "bump" on the combo counter without touching main.js combat code
if (typeof document !== 'undefined') {
  const bindComboBump = () => {
    const el = document.getElementById('comboHitCount');
    const widget = document.getElementById('comboRankWidget');
    if (!el || !widget || typeof MutationObserver === 'undefined') return;
    let lastText = el.textContent;
    new MutationObserver(() => {
      const t = el.textContent;
      if (t === lastText) return;
      lastText = t;
      widget.classList.remove('hit-bump');
      void widget.offsetWidth;
      widget.classList.add('hit-bump');
    }).observe(el, { childList: true, characterData: true, subtree: true });
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bindComboBump, { once: true });
  else bindComboBump();
}
