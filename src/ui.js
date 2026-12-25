import {
  TRAILS, SHOP_CATEGORIES, SHOP_CATALOG,
  loadProfile, setNickname, buyShopItem, equipItem, claimQuest,
  getRankInfo, getLevelInfo, getLeaderboard, isOwned,
  getSettings, updateSettings, getAchievements, claimAchievement,
  hasClaimableRewards, fetchGlobalLeaderboard
} from './store.js';
import { mp } from './multiplayer.js';

export function initBrawlKuyUI(ctx) {
  const { STYLES, ACCESSORIES, PALETTES, STAGES, Config, Game, AudioEngine, scene3d, buildLobbyPreview, startMatch, startOnlineMatch, returnToLobby, togglePause } = ctx;

  let activeShopCat = 'featured';
  let activeStudioTab = 'style';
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
    ['waitingModal', 'openRoomsModal', 'friendsModal', 'matchSettingsModal', 'shopModal', 'profileModal', 'ranksModal', 'dailyModal', 'comboModal', 'settingsModal'].forEach((m) => {
      if (m !== id) $(m)?.classList.add('hidden');
    });
    $(id)?.classList.remove('hidden');
  }

  function closeModal(id) {
    $(id)?.classList.add('hidden');
  }

  function applySettings(s = getSettings()) {
    AudioEngine.setBgmVolume?.(s.bgmVol);
    AudioEngine.setSfxVolume?.(s.sfxVol);
    document.body.classList.toggle('hud-sm', s.hudScale === 'sm');
    document.body.classList.toggle('hud-lg', s.hudScale === 'lg');
    Config.camShake = s.camShake !== false;
    Config.gfxQuality = s.gfxQuality || 'high';
    scene3d.setQuality?.(s.gfxQuality !== 'fast');
  }
  applySettings();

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

  function refreshDashboard() {
    const p = syncProfileToConfig();
    if ($('dashCoins')) $('dashCoins').textContent = p.coins.toLocaleString('id-ID');
    if ($('dashGems')) $('dashGems').textContent = p.gems.toLocaleString('id-ID');
    if ($('shopCoins')) $('shopCoins').textContent = p.coins.toLocaleString('id-ID');
    if ($('shopGems')) $('shopGems').textContent = p.gems.toLocaleString('id-ID');

    const st = STYLES[Config.style] || STYLES.fighter;
    const ac = ACCESSORIES[Config.accessory] || ACCESSORIES.blaze;
    if ($('heroFighterTag')) $('heroFighterTag').textContent = `${p.nickname} • ${st.name} • ${ac.short}`;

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
  function openAvatarStudio() {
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
    if (activeStudioTab === 'style') {
      wrap.innerHTML = Object.values(STYLES).map((s) => `
        <button type="button" data-eq-kind="style" data-eq-id="${s.id}" class="pill-choice ${p.equipped.style === s.id ? 'active' : ''}">
          <span>${s.name}</span><span class="pill-sub">${s.tag}</span>
        </button>`).join('');
    } else if (activeStudioTab === 'skin') {
      wrap.innerHTML = PALETTES.map((pal) => {
        const owned = isOwned('palette', pal.id, p);
        const active = p.equipped.palette === pal.id;
        return `<button type="button" data-eq-kind="palette" data-eq-id="${pal.id}" data-locked="${!owned}" class="pill-choice ${active ? 'active' : ''} ${!owned ? 'locked' : ''}">
          <span><span class="swatch-inline" style="background:${pal.main};"></span>${pal.name}</span>
          <span class="pill-sub">${active ? 'Dipakai ✓' : (owned ? 'Milikmu' : '🔒 Beli di Shop')}</span>
        </button>`;
      }).join('');
    } else if (activeStudioTab === 'acc') {
      wrap.innerHTML = Object.values(ACCESSORIES).map((a) => {
        const owned = isOwned('accessory', a.id, p);
        const active = p.equipped.accessory === a.id;
        return `<button type="button" data-eq-kind="accessory" data-eq-id="${a.id}" data-locked="${!owned}" class="pill-choice ${active ? 'active' : ''} ${!owned ? 'locked' : ''}">
          <span><span class="swatch-inline" style="background:${a.color};"></span>${a.name}</span>
          <span class="pill-sub">${active ? a.specialName + ' ✓' : (owned ? a.specialName : '🔒 Beli di Shop')}</span>
        </button>`;
      }).join('');
    } else if (activeStudioTab === 'trail') {
      wrap.innerHTML = Object.values(TRAILS).map((tr) => {
        const owned = isOwned('trail', tr.id, p);
        const active = p.equipped.trail === tr.id;
        return `<button type="button" data-eq-kind="trail" data-eq-id="${tr.id}" data-locked="${!owned}" class="pill-choice ${active ? 'active' : ''} ${!owned ? 'locked' : ''}">
          <span><span class="swatch-inline" style="background:${tr.color};"></span>${tr.name}</span>
          <span class="pill-sub">${active ? 'Aktif ✓' : (owned ? tr.rarity : '🔒 Beli di Shop')}</span>
        </button>`;
      }).join('');
    } else {
      const titles = ['Rookie Brawler', 'Ring-Out King', 'Combo Master', 'Arena Legend'];
      wrap.innerHTML = titles.map((t) => {
        const owned = isOwned('title', t, p);
        const active = p.equipped.title === t;
        return `<button type="button" data-eq-kind="title" data-eq-id="${t}" data-locked="${!owned}" class="pill-choice ${active ? 'active' : ''} ${!owned ? 'locked' : ''}">
          <span>${t}</span>
          <span class="pill-sub">${active ? 'Dipakai ✓' : (owned ? 'Milikmu' : '🔒 Beli di Shop')}</span>
        </button>`;
      }).join('');
    }

    wrap.querySelectorAll('button').forEach((btn) => {
      btn.onclick = () => {
        if (btn.dataset.locked === 'true') {
          activeShopCat = activeStudioTab === 'skin' ? 'skins' : (activeStudioTab === 'acc' ? 'accessories' : (activeStudioTab === 'trail' ? 'trails' : 'titles'));
          openShop();
          return;
        }
        const res = equipItem(btn.dataset.eqKind, btn.dataset.eqId);
        if (res.ok) {
          refreshDashboard();
          renderStudioTab();
          if (mp.inRoom) mp.updateLoadout(Config.nickname, getLoadout());
        }
      };
    });
  }

  // =========================================================================
  // SHOP MODAL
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
      <button type="button" data-scat="${c.id}" class="shop-cat-pill ${activeShopCat === c.id ? 'active' : ''}">${c.icon || ''} ${c.label}</button>
    `).join('');
    $('shopCatTabs').querySelectorAll('button').forEach((b) => {
      b.onclick = () => { activeShopCat = b.dataset.scat; renderShop(); };
    });

    const items = SHOP_CATALOG[activeShopCat] || SHOP_CATALOG.featured;
    $('shopGrid').innerHTML = items.map((it) => {
      const isIap = it.currency === 'idr' || it.iap;
      const owned = !isIap && it.grantKind && it.grantId ? isOwned(it.grantKind, it.grantId, p) : false;
      const equipped = owned && p.equipped[it.grantKind] === it.grantId;
      const rarCls = it.rarity === 'Legendary' ? 'rarity-legendary' : (it.rarity === 'Epic' ? 'rarity-epic' : '');
      const previewBg = it.previewColor || it.color || '#334155';
      const priceTxt = isIap
        ? (it.priceLabel || `Rp ${(it.price || 0).toLocaleString('id-ID')}`)
        : (it.price === 0 ? 'GRATIS' : `${it.currency === 'gems' ? '💎' : '🪙'} ${it.price}`);
      const btnCls = isIap ? 'iap' : (equipped ? 'equipped' : (owned ? 'owned' : ''));
      const btnLbl = isIap ? `${priceTxt} (Segera)` : (equipped ? 'Dipakai ✓' : (owned ? 'Pakai' : `Beli • ${priceTxt}`));
      return `
        <div class="shop-card">
          <div>
            <div class="shop-card-top">
              <div class="shop-preview-orb" style="background:${previewBg};">${it.icon || '✨'}</div>
              <span class="rarity-tag ${rarCls}">${it.rarity || 'Rare'}</span>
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
          equipItem(btn.dataset.gkind, btn.dataset.gid);
          AudioEngine.uiClick?.();
          refreshDashboard();
          renderShop();
          scene3d.triggerLobbyPose?.();
          showToast('Item dipakai di karakter 3D!');
          return;
        }
        const res = buyShopItem(btn.dataset.shopId);
        if (res.ok) {
          if (res.item?.grantKind && res.item?.grantId) equipItem(res.item.grantKind, res.item.grantId);
          AudioEngine.uiBuy?.() || AudioEngine.pickup();
          refreshDashboard();
          renderShop();
          scene3d.triggerLobbyPose?.('victory');
          showToast(res.message || 'Berhasil dibeli!');
        } else {
          showToast(res.message || 'Belum bisa dibeli');
        }
      };
    });
  }

  // =========================================================================
  // PROFILE, LIVE GLOBAL RANKS, DAILY & ACHIEVEMENTS, SETTINGS MODALS
  // =========================================================================
  function openProfile() {
    const p = loadProfile();
    const rk = getRankInfo(p.rankPoints);
    const lv = getLevelInfo(p.xp);
    $('profileBody').innerHTML = `
      <div class="prof-card">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
          <div>
            <div style="font-size:18px;font-weight:900;color:#fff;">${p.nickname}</div>
            <div style="font-size:11px;color:#f5d89a;font-weight:700;">${p.equipped.title} • Level ${lv.level}</div>
            <div style="font-size:10px;color:#94a3b8;font-family:monospace;margin-top:2px;">ID: ${p.id}</div>
          </div>
          <div style="text-align:right;">
            <div style="font-size:14px;font-weight:900;color:${rk.color};">${rk.icon} ${rk.name}</div>
            <div style="font-size:10px;color:#94a3b8;">${p.rankPoints} RP</div>
          </div>
        </div>
        <div class="stat-track" style="margin-top:10px;height:7px;"><div class="stat-fill" style="width:${lv.progressPct}%;background:linear-gradient(90deg,#38bdf8,#facc15);"></div></div>
        <div style="font-size:10px;color:#94a3b8;margin-top:3px;">XP: ${lv.currentLevelXp} / ${lv.nextLevelXp} menuju Level ${lv.level + 1}</div>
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
            <div style="font-size:10px;color:#94a3b8;">${h.stage} • KO: ${h.kos} • RO: ${h.ringOuts}</div>
          </div>
          <div style="font-size:12px;font-weight:900;color:#fde047;">+${h.coinsEarned} C</div>
        </div>`).join('')}
    `;
    $('profEditBtn').onclick = () => { closeModal('profileModal'); openAvatarStudio(); };
    $('profCopyIdBtn').onclick = () => {
      navigator.clipboard?.writeText(p.id).catch(() => {});
      showToast(`ID ${p.id} disalin!`);
    };
    openModal('profileModal');
  }

  function renderRankRows(p, lb, isLive) {
    const rk = getRankInfo(p.rankPoints);
    $('ranksBody').innerHTML = `
      <div class="prof-card" style="margin-bottom:10px;">
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <div>
            <div style="font-size:11px;color:#94a3b8;">Rank Kamu Saat Ini ${isLive ? '<span style="color:#4ade80;font-weight:900;">• LIVE GLOBAL</span>' : ''}</div>
            <div style="font-size:18px;font-weight:900;color:${rk.color};">${rk.name} (${p.rankPoints} RP)</div>
          </div>
          <div style="font-size:11px;color:#fde047;text-align:right;">${rk.nextTier ? `${rk.rpToNext} RP ke ${rk.nextTier}` : 'Tier Tertinggi!'}</div>
        </div>
      </div>
      ${lb.map((row) => {
        const ri = row.rankInfo || getRankInfo(row.rankPoints || 0);
        return `
        <div class="rank-row ${row.isPlayer ? 'me' : ''}">
          <div style="display:flex;align-items:center;gap:10px;">
            <b style="width:26px;color:${row.rank <= 3 ? '#fde047' : '#94a3b8'};">#${row.rank}</b>
            <div>
              <div style="font-size:13px;font-weight:800;color:#fff;">${row.name || row.nickname}${row.isPlayer ? ' (Kamu)' : ''}</div>
              <div style="font-size:10px;color:#94a3b8;">${ri.name} • ${row.wins || 0} Wins</div>
            </div>
          </div>
          <b style="font-size:13px;color:#fde047;">${row.rankPoints} RP</b>
        </div>`;
      }).join('')}
    `;
  }

  function openRanks() {
    const p = loadProfile();
    renderRankRows(p, getLeaderboard(p), false);
    openModal('ranksModal');
    fetchGlobalLeaderboard(p).then((res) => {
      if (res && res.ok && Array.isArray(res.entries) && res.entries.length > 0 && !$('ranksModal').classList.contains('hidden')) {
        renderRankRows(p, res.entries, !res.offline);
      }
    }).catch(() => {});
  }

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
    $('settingsBody').innerHTML = `
      <div class="settings-slider-row">
        <div class="settings-row-top"><span class="settings-lbl">Volume Musik (BGM)</span><span id="valBgmVol" class="settings-val">${Math.round(s.bgmVol * 100)}%</span></div>
        <input id="setBgmVol" type="range" class="settings-range" min="0" max="100" value="${Math.round(s.bgmVol * 100)}" />
      </div>
      <div class="settings-slider-row">
        <div class="settings-row-top"><span class="settings-lbl">Volume Efek (SFX)</span><span id="valSfxVol" class="settings-val">${Math.round(s.sfxVol * 100)}%</span></div>
        <input id="setSfxVol" type="range" class="settings-range" min="0" max="100" value="${Math.round(s.sfxVol * 100)}" />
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
        <button id="setCamShakeBtn" type="button" class="settings-switch ${s.camShake ? 'active' : ''}"></button>
      </div>
    `;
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
  // MULTIPLAYER WAITING ROOM & OPEN ARENAS (REAL WEBSOCKET!)
  // =========================================================================
  function startWaitTimer() {
    clearInterval(waitInterval);
    waitTimerSec = 0;
    waitInterval = setInterval(() => {
      waitTimerSec++;
      const m = Math.floor(waitTimerSec / 60), s = waitTimerSec % 60;
      const room = mp.room;
      if (room && $('waitSub')) {
        $('waitSub').textContent = `${room.players.length}/${room.maxPlayers} pemain • Menunggu ${m}:${s < 10 ? '0' : ''}${s}`;
      }
    }, 1000);
  }

  function stopWaitTimer() { clearInterval(waitInterval); waitInterval = null; }

  function renderWaitingRoom(room) {
    if (!room) return;
    $('waitTitle').textContent = room.isPublic ? 'Ruang Tunggu Online' : 'Room Bareng Teman';
    $('waitCode').textContent = room.code;
    $('waitSub').textContent = `${room.players.length}/${room.maxPlayers} pemain • ${STAGES[room.stage]?.name || room.stage}`;
    $('waitStageSelect').value = room.stage || 'colosseum';
    $('waitModeSelect').value = room.mode || 'ffa';
    const isHost = mp.isHost;
    $('waitHostControls').classList.toggle('hidden', !isHost);
    $('btnWaitStartBots').classList.toggle('hidden', !isHost);
    $('btnWaitStartBots').textContent = room.players.length > 1
      ? `MULAI TARUNG (${room.players.length}P + BOT)`
      : 'MULAI SEKARANG (+ BOT)';

    const seats = [];
    for (let i = 0; i < (room.maxPlayers || 4); i++) {
      const pl = room.players[i];
      if (pl) {
        const pal = PALETTES.find((x) => x.id === pl.loadout?.palette) || PALETTES[i % PALETTES.length];
        const st = STYLES[pl.loadout?.style] || STYLES.fighter;
        const ac = ACCESSORIES[pl.loadout?.accessory] || ACCESSORIES.blaze;
        seats.push(`
          <div class="seat-card ${pl.ready ? 'ready' : ''}">
            <div class="seat-dot" style="background:${pal.main};"></div>
            <div style="min-width:0;flex:1;">
              <div class="seat-name">${pl.id === room.hostId ? '👑 ' : ''}${pl.name}${pl.id === mp.playerId ? ' (Kamu)' : ''}</div>
              <div class="seat-meta">${st.name} • ${ac.short} ${pl.ready ? '• ✓ Siap' : ''}</div>
            </div>
          </div>`);
      } else {
        seats.push('<div class="seat-card empty">Slot Kosong (atau Bot)</div>');
      }
    }
    $('waitSeats').innerHTML = seats.join('');

    const me = mp.selfPlayer;
    if (me) $('btnWaitReady').textContent = me.ready ? 'Batal Siap ✓' : 'Siap (Ready)';
  }

  function appendChat(name, text, sys = false) {
    const log = $('waitChatLog');
    if (!log) return;
    const row = document.createElement('div');
    row.innerHTML = sys
      ? `<span style="color:#94a3b8;font-style:italic;">${text}</span>`
      : `<b style="color:#fde047;">${name}:</b> <span>${text.replace(/</g, '&lt;')}</span>`;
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
          <div style="font-size:13px;font-weight:900;color:#fff;">${r.hostName}'s Arena <span style="color:#fde047;font-family:monospace;">#${r.code}</span></div>
          <div style="font-size:11px;color:#94a3b8;">${STAGES[r.stage]?.name || r.stage} • ${(r.mode || 'ffa').toUpperCase()} • ${r.playersCount}/${r.maxPlayers} Pemain</div>
        </div>
        <button type="button" class="mini-gold-btn" data-join-code="${r.code}">Gabung</button>
      </div>`).join('');
    list.querySelectorAll('[data-join-code]').forEach((b) => {
      b.onclick = () => {
        mp.joinRoom(b.dataset.joinCode, Config.nickname, getLoadout());
      };
    });
  }

  // WebSocket event listeners
  mp.on('rooms_list', (msg) => renderOpenRooms(msg.rooms || []));
  mp.on('room_joined', (msg) => {
    $('waitChatLog').innerHTML = '';
    appendChat('', `Masuk room #${msg.room.code}. Bagikan link untuk ajak teman!`, true);
    renderWaitingRoom(msg.room);
    startWaitTimer();
    openModal('waitingModal');
  });
  mp.on('room_update', (msg) => {
    if (msg.room && !$('waitingModal').classList.contains('hidden')) renderWaitingRoom(msg.room);
  });
  mp.on('chat', (msg) => appendChat(msg.name, msg.text));
  mp.on('error', (msg) => showToast(msg.message || 'Gagal memproses room'));
  mp.on('room_left', () => { stopWaitTimer(); closeModal('waitingModal'); });
  mp.on('match_start', (msg) => {
    stopWaitTimer();
    closeModal('waitingModal');
    startOnlineMatch(msg.room, msg.fillBots);
  });

  // =========================================================================
  // BUTTON WIRING
  // =========================================================================
  document.querySelectorAll('[data-close]').forEach((b) => {
    b.onclick = () => closeModal(b.dataset.close);
  });

  $('btnPlayOnline').onclick = async () => {
    try {
      await mp.connect();
      mp.quickMatch({ name: Config.nickname, loadout: getLoadout(), stage: Config.stage, mode: Config.mode });
    } catch (_) {
      showToast('Server online offline — mulai Practice vs Bots!');
      startMatch();
    }
  };
  $('btnMatchSettings').onclick = () => { renderMatchSettings(); openModal('matchSettingsModal'); };
  $('btnOpenArenas').onclick = async () => {
    openModal('openRoomsModal');
    try { await mp.connect(); mp.listRooms(); } catch (_) { renderOpenRooms([]); }
  };
  $('navRooms').onclick = $('btnOpenArenas').onclick;
  $('btnRefreshRooms').onclick = () => mp.listRooms();
  $('btnHostPublicRoom').onclick = async () => {
    try {
      await mp.connect();
      mp.createRoom({ name: Config.nickname, loadout: getLoadout(), stage: Config.stage, mode: Config.mode, isPublic: true });
    } catch (_) { showToast('Gagal terhubung ke server'); }
  };
  $('btnPlayFriends').onclick = () => {
    $('createStageSel').value = Config.stage;
    $('createModeSel').value = Config.mode;
    openModal('friendsModal');
  };
  $('btnCreateFriendRoom').onclick = async () => {
    try {
      await mp.connect();
      mp.createRoom({
        name: Config.nickname, loadout: getLoadout(),
        stage: $('createStageSel').value, mode: $('createModeSel').value,
        isPublic: $('createPublicChk').checked
      });
    } catch (_) { showToast('Gagal terhubung ke server'); }
  };
  $('btnJoinRoomCode').onclick = async () => {
    const code = ($('joinCodeInput').value || '').trim().toUpperCase();
    if (code.length < 4) { showToast('Masukkan kode room yang valid'); return; }
    try { await mp.connect(); mp.joinRoom(code, Config.nickname, getLoadout()); } catch (_) { showToast('Gagal terhubung ke server'); }
  };

  // Waiting room controls
  $('btnCopyRoom').onclick = () => {
    const code = mp.room?.code || '';
    const link = `${location.origin}${location.pathname}?room=${code}`;
    navigator.clipboard?.writeText(link).catch(() => {});
    showToast(`Link room #${code} disalin!`);
  };
  $('waitStageSelect').onchange = (e) => mp.updateSettings({ stage: e.target.value });
  $('waitModeSelect').onchange = (e) => mp.updateSettings({ mode: e.target.value });
  $('btnWaitReady').onclick = () => mp.toggleReady();
  $('btnWaitStartBots').onclick = () => mp.startMatch(true);
  $('btnWaitLeave').onclick = () => mp.leaveRoom();
  $('btnSendChat').onclick = () => {
    const inp = $('waitChatInput'), txt = (inp.value || '').trim();
    if (!txt) return;
    mp.sendChat(txt); inp.value = '';
  };
  $('waitChatInput').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('btnSendChat').click(); });
  document.querySelectorAll('.quick-chat-chip').forEach((c) => {
    c.onclick = () => mp.sendChat(c.dataset.msg);
  });

  // Quick strip & bottom nav
  $('btnPractice').onclick = () => startMatch();
  $('btnAvatarStudio').onclick = openAvatarStudio;
  $('heroCustomizeBtn').onclick = openAvatarStudio;
  $('btnStudioBack').onclick = closeAvatarStudio;
  $('btnStudioShop').onclick = () => { closeAvatarStudio(); openShop(); };
  $('btnSaveNick').onclick = () => {
    const res = setNickname($('studioNickInput').value);
    if (res.ok) { refreshDashboard(); showToast('Nickname disimpan!'); }
  };
  document.querySelectorAll('.s-tab').forEach((t) => {
    t.onclick = () => {
      document.querySelectorAll('.s-tab').forEach((x) => x.classList.remove('active'));
      t.classList.add('active'); activeStudioTab = t.dataset.stab; renderStudioTab();
    };
  });

  $('navShop').onclick = openShop;
  $('dashCurrencyBtn').onclick = openShop;
  $('navProfile').onclick = openProfile;
  $('navRanks').onclick = openRanks;
  $('btnDaily').onclick = openDaily;
  $('navCombo').onclick = () => openModal('comboModal');
  if ($('dashSettingsBtn')) $('dashSettingsBtn').onclick = () => { AudioEngine.uiClick?.(); openSettings(); };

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

  // Shared Audio (BGM + SFX) & Quality toggles
  const syncTopUtil = () => {
    const q = scene3d.highQuality ? 'HD' : 'LITE';
    if ($('btnQuality')) $('btnQuality').textContent = q;
    if ($('dashQualityBtn')) $('dashQualityBtn').textContent = q;
    if ($('btnSound')) $('btnSound').textContent = AudioEngine.enabled ? 'SFX' : 'MUTE';
    if ($('btnBgmBattle')) $('btnBgmBattle').textContent = AudioEngine.bgm ? 'BGM' : 'NO BGM';
    $('dashSoundBtn')?.classList.toggle('active-util', !!AudioEngine.enabled);
    $('dashBgmBtn')?.classList.toggle('active-util', !!AudioEngine.bgm);
  };
  $('dashQualityBtn').onclick = () => { scene3d.setQuality(!scene3d.highQuality); AudioEngine.uiClick?.(); syncTopUtil(); };
  $('btnQuality').onclick = $('dashQualityBtn').onclick;
  $('dashSoundBtn').onclick = () => { AudioEngine.toggle(); AudioEngine.uiClick?.(); syncTopUtil(); };
  $('btnSound').onclick = $('dashSoundBtn').onclick;
  if ($('dashBgmBtn')) $('dashBgmBtn').onclick = () => { AudioEngine.toggleBgm?.(); AudioEngine.uiClick?.(); syncTopUtil(); };
  if ($('btnBgmBattle')) $('btnBgmBattle').onclick = () => { AudioEngine.toggleBgm?.(); AudioEngine.uiClick?.(); syncTopUtil(); };

  // Pause & Result buttons
  $('btnRematch').onclick = () => {
    if (Game.isOnline && mp.inRoom) {
      if (mp.isHost) mp.startMatch(true);
      else { mp.returnWaiting(); closeModal('resultOverlay'); openModal('waitingModal'); }
    } else startMatch();
  };
  $('btnChangeFighter').onclick = () => { if (mp.inRoom) mp.leaveRoom(); returnToLobby(); };
  $('btnLobby').onclick = () => { if (mp.inRoom) mp.leaveRoom(); returnToLobby(); };
  $('btnPause').onclick = () => togglePause(Game.phase === 'playing');
  $('btnResume').onclick = () => togglePause(false);
  $('btnRestartPause').onclick = startMatch;
  $('btnBackLobbyPause').onclick = () => { if (mp.inRoom) mp.leaveRoom(); returnToLobby(); };

  // Check URL ?room=CODE invite deep-link!
  const urlRoom = new URLSearchParams(location.search).get('room');
  if (urlRoom) {
    mp.connect().then(() => {
      mp.joinRoom(urlRoom.trim().toUpperCase(), Config.nickname, getLoadout());
    }).catch(() => {});
  }

  refreshDashboard();
  renderMatchSettings();
  syncTopUtil();

  return { refreshDashboard, showToast, applySettings };
}
