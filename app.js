/**
 * Watch Actions Configuration
 * Customize action IDs, labels, and tile artwork paths below.
 */
const WATCH_ACTIONS = [
  { id: 'Forager',   label: 'Forager',   img: 'img/actions/WatchAction_Forage.png' },
  { id: 'Travel',    label: 'Travel',    img: 'img/actions/WatchAction_Travel.png' },
  { id: 'Rest',      label: 'Rest',      img: 'img/actions/WatchAction_Rest.png' },
  { id: 'Pilot',     label: 'Pilot',     img: 'img/actions/WatchAction_DriveTower.png' },
  { id: 'Navigator', label: 'Navigator', img: 'img/actions/WatchAction_Navigate.png' },
  { id: 'Sentinel',  label: 'Sentinel',  img: 'img/actions/WatchAction_Sentinel.png' },
  { id: 'Scout',     label: 'Scout',     img: 'img/actions/WatchAction_Scout.png' },
  { id: 'TendPack',  label: 'Tend Pack', img: 'img/actions/WatchAction_TendPack.png' },
  { id: 'Track',     label: 'Track',     img: 'img/actions/WatchAction_Track.png' }
];

const SHIFTS = [
  { label: '1st', hours: '00:00-04:00' },
  { label: '2nd', hours: '04:00-08:00' },
  { label: '3rd', hours: '08:00-12:00' },
  { label: '4th', hours: '12:00-16:00' },
  { label: '5th', hours: '16:00-20:00' },
  { label: '6th', hours: '20:00-24:00' }
];

const DEFAULT_SHIFTS = ['Forager', 'Forager', 'Travel', 'Travel', 'Rest', 'Rest'];
const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const TOKEN_STORAGE_KEY = 'hexcrawl_watch_edit_token';
const LOCAL_STATE_KEY = 'hexcrawl_watch_state';

function getFallbackPortrait(name, role = 'PC') {
  const clean = (name || '?').trim();
  const initial = clean.length <= 4 ? clean.toUpperCase() : clean.charAt(0).toUpperCase();
  const fontSize = initial.length > 2 ? 32 : 46;
  const bg = role === 'NPC' ? '#25313a' : '#3a291a';
  const fg = role === 'NPC' ? '#9fd3e8' : '#f3c669';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100">
    <rect width="100" height="100" fill="${bg}"/>
    <circle cx="50" cy="50" r="44" fill="none" stroke="${fg}" stroke-opacity="0.35" stroke-width="2"/>
    <text x="50" y="61" font-family="Georgia,serif" font-weight="bold" font-size="${fontSize}" fill="${fg}" text-anchor="middle">${initial}</text>
  </svg>`;
  return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
}

let state = {
  partyPoolRations: 20,
  activeDate: '2026-01-20',
  roster: [],
  days: {}
};

let activeTileTarget = null;
let saveTimer = null;

function getEditToken() {
  return localStorage.getItem(TOKEN_STORAGE_KEY) || '';
}

function setEditToken(token) {
  const clean = (token || '').trim();
  if (clean) {
    localStorage.setItem(TOKEN_STORAGE_KEY, clean);
  } else {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
  }
  updateTokenButtonLabel();
}

function updateTokenButtonLabel() {
  const btn = document.getElementById('btnSetToken');
  if (!btn) return;
  btn.textContent = getEditToken() ? '🔓 Token Set' : '🔑 Edit Token';
}

function promptForEditToken() {
  const entered = window.prompt(
    'Enter campaign edit token (leave blank to clear / view-only):',
    getEditToken()
  );
  if (entered === null) return;
  setEditToken(entered);
  if (entered.trim()) {
    saveCampaignState();
  } else {
    setStatus('Read-Only (No Token)');
  }
}

document.addEventListener('DOMContentLoaded', async () => {
  try {
    updateTokenButtonLabel();
    await loadCampaignState();
    normalizeState();
    ensureDayExists(state.activeDate);
    buildPickerOptions();
    bindEvents();
    renderAll();
  } catch (err) {
    console.error('Startup error:', err);
    setStatus('Error — check Console');
  }
});

function normalizeState() {
  if (!state || typeof state !== 'object') {
    state = { partyPoolRations: 20, activeDate: '2026-01-20', roster: [], days: {} };
  }
  if (!Array.isArray(state.roster)) {
    state.roster = [];
  }
  state.roster = state.roster.filter(c => c && typeof c === 'object');
  if (!state.days || typeof state.days !== 'object' || Array.isArray(state.days)) {
    state.days = {};
  }
  if (!state.activeDate || typeof state.activeDate !== 'string') {
    state.activeDate = '2026-01-20';
  }
  if (typeof state.partyPoolRations !== 'number' || Number.isNaN(state.partyPoolRations)) {
    state.partyPoolRations = 20;
  }
}

async function loadCampaignState() {
  try {
    const res = await fetch('api.php?action=load', { cache: 'no-store' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json();
    if (data && Array.isArray(data.roster) && data.roster.length > 0) {
      state = data;
      setStatus(getEditToken() ? 'Loaded from server' : 'Loaded (Read-Only)');
      return;
    }
  } catch (err) {
    console.warn('Server load unavailable, checking localStorage fallback:', err);
    try {
      const local = localStorage.getItem(LOCAL_STATE_KEY);
      if (local) {
        const parsed = JSON.parse(local);
        if (parsed && Array.isArray(parsed.roster) && parsed.roster.length > 0) {
          state = parsed;
          setStatus('Loaded (Local Backup)');
          return;
        }
      }
    } catch (e) {
      console.warn('Local backup parse error:', e);
    }
  }

  // Generic default party roster (uses auto-generated monogram portraits)
  state.roster = [
    { id: 'c1', name: 'PC 1', role: 'PC', class: 'Fighter', species: 'Human', level: 3, portrait: '', rations: 7 },
    { id: 'c2', name: 'PC 2', role: 'PC', class: 'Rogue', species: 'Elf', level: 3, portrait: '', rations: 7 },
    { id: 'c3', name: 'PC 3', role: 'PC', class: 'Cleric', species: 'Dwarf', level: 3, portrait: '', rations: 7 },
    { id: 'c4', name: 'PC 4', role: 'PC', class: 'Wizard', species: 'Gnome', level: 3, portrait: '', rations: 7 },
    { id: 'c5', name: 'NPC 1', role: 'NPC', class: 'Guide', species: 'Halfling', level: 2, portrait: '', rations: 0 }
  ];
  ensureDayExists(state.activeDate);
  saveCampaignState();
}

function saveCampaignState() {
  setStatus('Saving...');
  try {
    localStorage.setItem(LOCAL_STATE_KEY, JSON.stringify(state));
  } catch (e) {
    console.warn('localStorage write failed:', e);
  }

  clearTimeout(saveTimer);
  saveTimer = setTimeout(async () => {
    const token = getEditToken();
    if (!token) {
      setStatus('Saved Locally (No Token)');
      return;
    }

    try {
      const res = await fetch('api.php?action=save', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Campaign-Token': token
        },
        body: JSON.stringify(state)
      });

      if (res.status === 401 || res.status === 503) {
        setStatus('Auth Failed (Check Token)');
        return;
      }
      if (!res.ok) throw new Error('Save failed');
      setStatus('Saved');
    } catch (err) {
      setStatus('Saved Locally (Offline)');
    }
  }, 250);
}

function setStatus(text) {
  const el = document.getElementById('saveStatus');
  if (el) el.textContent = text;
}

function ensureDayExists(dateStr) {
  normalizeState();
  if (!state.days[dateStr] || typeof state.days[dateStr] !== 'object' || Array.isArray(state.days[dateStr])) {
    state.days[dateStr] = { notes: '', shifts: {} };
  }
  if (!state.days[dateStr].shifts || typeof state.days[dateStr].shifts !== 'object' || Array.isArray(state.days[dateStr].shifts)) {
    state.days[dateStr].shifts = {};
  }
  state.roster.forEach((char, idx) => {
    if (!char.id) char.id = 'char_' + idx;
    if (!Array.isArray(state.days[dateStr].shifts[char.id]) || state.days[dateStr].shifts[char.id].length !== 6) {
      state.days[dateStr].shifts[char.id] = [...DEFAULT_SHIFTS];
    }
  });
}

function renderAll() {
  ensureDayExists(state.activeDate);

  const grid = document.getElementById('trackerGrid');
  if (!grid) return;

  const colCount = state.roster.length;
  grid.style.gridTemplateColumns = `var(--gutter-width) repeat(${Math.max(1, colCount)}, var(--col-width))`;
  grid.innerHTML = '';

  const countBadge = document.getElementById('rosterCountBadge');
  if (countBadge) {
    const pcCount = state.roster.filter(c => (c.role || 'PC') === 'PC').length;
    const npcCount = state.roster.length - pcCount;
    countBadge.textContent = `Roster: ${state.roster.length} (${pcCount} PC / ${npcCount} NPC)`;
  }

  const dayRecord = state.days[state.activeDate];

  grid.appendChild(createDateWidget());

  state.roster.forEach(char => {
    const charShifts = Array.isArray(dayRecord.shifts[char.id]) ? dayRecord.shifts[char.id] : [...DEFAULT_SHIFTS];
    const restCount = charShifts.filter(s => s === 'Rest').length;

    const cell = document.createElement('div');
    cell.className = 'char-header' + (restCount < 2 ? ' rest-warning' : '');
    cell.title = `Click to edit ${char.name || 'Member'} (${restCount} Rest shifts)`;
    cell.onclick = () => openMemberModal(char.id);

    const fallback = getFallbackPortrait(char.name, char.role || 'PC');
    const imgSrc = char.portrait ? char.portrait : fallback;
    const metaLine = [char.species, char.level ? `Lvl ${char.level}` : ''].filter(Boolean).join(' / ');

    cell.innerHTML = `
      <div class="char-name">${escapeHtml(char.name || 'Unnamed')}</div>
      <div class="token-ring">
        <img src="${escapeHtml(imgSrc)}" alt="${escapeHtml(char.name || 'Member')}" onerror="this.src='${fallback}'" />
        <span class="role-pip">${escapeHtml(char.role || 'PC')}</span>
      </div>
      <div class="char-sub">${escapeHtml(char.class || '')}</div>
      <div class="char-meta">${escapeHtml(metaLine)}</div>
    `;
    grid.appendChild(cell);
  });

  const divider = document.createElement('div');
  divider.className = 'grid-subbanner';
  divider.innerHTML = `
    <span class="banner-line"></span>
    <span class="title">Standing Watch Actions</span>
    <span class="banner-line"></span>
  `;
  grid.appendChild(divider);

  SHIFTS.forEach((shiftInfo, shiftIdx) => {
    const rowLabel = document.createElement('div');
    rowLabel.className = 'shift-label';
    rowLabel.innerHTML = `<span>${shiftInfo.label}</span><span class="shift-hours">${shiftInfo.hours}</span>`;
    grid.appendChild(rowLabel);

    state.roster.forEach(char => {
      const charShifts = Array.isArray(dayRecord.shifts[char.id]) ? dayRecord.shifts[char.id] : [...DEFAULT_SHIFTS];
      const actionId = charShifts[shiftIdx] || 'Rest';
      const actionObj = WATCH_ACTIONS.find(a => a.id === actionId) || WATCH_ACTIONS[0];

      const tile = document.createElement('div');
      tile.className = 'shift-tile';
      tile.style.backgroundImage = `url('${actionObj.img}')`;
      tile.title = `${char.name || 'Member'} - ${shiftInfo.label} Watch (${shiftInfo.hours}): ${actionObj.label}\nClick to pick | Right-click to cycle`;

      tile.innerHTML = `<span class="shift-tile-label">${escapeHtml(actionObj.label)}</span>`;

      tile.onclick = (e) => {
        e.stopPropagation();
        openActionPicker(e.currentTarget, char.id, shiftIdx);
      };

      tile.oncontextmenu = (e) => {
        e.preventDefault();
        cycleShiftAction(char.id, shiftIdx);
      };

      grid.appendChild(tile);
    });
  });

  const rationsLabel = document.createElement('div');
  rationsLabel.className = 'rations-row-label';
  rationsLabel.textContent = 'Rations';
  grid.appendChild(rationsLabel);

  state.roster.forEach(char => {
    const rCell = document.createElement('div');
    rCell.className = 'ration-cell';
    const isEmpty = (char.rations || 0) <= 0;

    rCell.innerHTML = `
      <button type="button" class="ration-btn" aria-label="Decrease ${escapeHtml(char.name || 'Member')} rations">-</button>
      <span class="ration-count ${isEmpty ? 'empty' : ''}">${char.rations ?? 0}</span>
      <button type="button" class="ration-btn" aria-label="Increase ${escapeHtml(char.name || 'Member')} rations">+</button>
    `;

    const [btnMinus, , btnPlus] = rCell.children;
    btnMinus.onclick = () => {
      char.rations = Math.max(0, (char.rations || 0) - 1);
      saveCampaignState();
      renderAll();
    };
    btnPlus.onclick = () => {
      char.rations = (char.rations || 0) + 1;
      saveCampaignState();
      renderAll();
    };

    grid.appendChild(rCell);
  });

  const poolEl = document.getElementById('partyPoolCount');
  if (poolEl) poolEl.textContent = state.partyPoolRations;

  const notesEl = document.getElementById('dayNotes');
  if (notesEl) notesEl.value = dayRecord.notes || '';

  requestAnimationFrame(updateScrollAffordance);
}

function updateScrollAffordance() {
  const area = document.querySelector('.tracker-scroll-area');
  const btnLeft = document.getElementById('btnScrollLeft');
  const btnRight = document.getElementById('btnScrollRight');
  if (!area || !btnLeft || !btnRight) return;

  const hasOverflow = area.scrollWidth > area.clientWidth + 4;
  btnLeft.disabled = !hasOverflow || area.scrollLeft <= 2;
  btnRight.disabled = !hasOverflow || area.scrollLeft + area.clientWidth >= area.scrollWidth - 2;
  btnRight.classList.toggle('btn-primary', hasOverflow && !btnRight.disabled);
}

function createDateWidget() {
  const widget = document.createElement('div');
  widget.className = 'date-widget';

  const parts = (state.activeDate || '2026-01-20').split('-');
  const monthIdx = Math.max(0, Math.min(11, (parseInt(parts[1], 10) || 1) - 1));
  const dayNum = parseInt(parts[2], 10) || 1;

  widget.innerHTML = `
    <div class="date-nav">
      <button type="button" id="btnPrevDay" title="Previous Day">&lt;</button>
      <input type="date" id="datePickerInput" class="date-iso-input" value="${state.activeDate}" />
      <button type="button" id="btnNextDay" title="Next Day">&gt;</button>
    </div>
    <div class="date-month">${MONTHS_SHORT[monthIdx]}</div>
    <div class="date-day">${dayNum}</div>
  `;

  widget.querySelector('#btnPrevDay').onclick = () => shiftCalendarDay(-1);
  widget.querySelector('#btnNextDay').onclick = () => shiftCalendarDay(1);
  widget.querySelector('#datePickerInput').onchange = (e) => {
    if (e.target.value) {
      state.activeDate = e.target.value;
      ensureDayExists(state.activeDate);
      saveCampaignState();
      renderAll();
    }
  };

  return widget;
}

function shiftCalendarDay(delta) {
  const [y, m, d] = state.activeDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + delta));
  const nextIso = dt.toISOString().slice(0, 10);
  state.activeDate = nextIso;
  ensureDayExists(nextIso);
  saveCampaignState();
  renderAll();
}

function buildPickerOptions() {
  const container = document.getElementById('actionPickerOptions');
  if (!container) return;
  container.innerHTML = '';
  WATCH_ACTIONS.forEach(action => {
    const btn = document.createElement('div');
    btn.className = 'picker-option';
    btn.style.backgroundImage = `url('${action.img}')`;
    btn.innerHTML = `<span>${escapeHtml(action.label)}</span>`;
    btn.onclick = () => {
      if (activeTileTarget) {
        const { charId, shiftIdx } = activeTileTarget;
        ensureDayExists(state.activeDate);
        state.days[state.activeDate].shifts[charId][shiftIdx] = action.id;
        closeActionPicker();
        saveCampaignState();
        renderAll();
      }
    };
    container.appendChild(btn);
  });
}

function openActionPicker(anchorEl, charId, shiftIdx) {
  activeTileTarget = { charId, shiftIdx };
  const picker = document.getElementById('actionPicker');
  picker.classList.remove('hidden');

  const rect = anchorEl.getBoundingClientRect();
  const pickerWidth = 276;
  let left = rect.left;
  if (left + pickerWidth > window.innerWidth - 12) {
    left = window.innerWidth - pickerWidth - 12;
  }
  let top = rect.bottom + 4;
  if (top + 180 > window.innerHeight) {
    top = Math.max(10, rect.top - 175);
  }

  picker.style.left = `${left}px`;
  picker.style.top = `${top}px`;
}

function closeActionPicker() {
  document.getElementById('actionPicker').classList.add('hidden');
  activeTileTarget = null;
}

function cycleShiftAction(charId, shiftIdx) {
  ensureDayExists(state.activeDate);
  const currentId = state.days[state.activeDate].shifts[charId][shiftIdx];
  const idx = WATCH_ACTIONS.findIndex(a => a.id === currentId);
  const nextAction = WATCH_ACTIONS[(idx + 1) % WATCH_ACTIONS.length];
  state.days[state.activeDate].shifts[charId][shiftIdx] = nextAction.id;
  saveCampaignState();
  renderAll();
}

function openMemberModal(charId = null) {
  const modal = document.getElementById('memberModal');
  const isNew = !charId;
  document.getElementById('modalTitle').textContent = isNew ? 'Add PC / NPC' : 'Edit Party Member';
  document.getElementById('memberPortraitFile').value = '';

  if (isNew) {
    document.getElementById('memberId').value = '';
    document.getElementById('memberName').value = '';
    document.getElementById('memberRole').value = 'PC';
    document.getElementById('memberClass').value = '';
    document.getElementById('memberSpecies').value = '';
    document.getElementById('memberLevel').value = 1;
    document.getElementById('memberRations').value = 7;
    document.getElementById('memberPortraitPath').value = '';
    document.getElementById('btnDeleteMember').classList.add('hidden');
    document.getElementById('btnMoveLeft').classList.add('hidden');
    document.getElementById('btnMoveRight').classList.add('hidden');
  } else {
    const char = state.roster.find(c => c.id === charId);
    if (!char) return;
    document.getElementById('memberId').value = char.id;
    document.getElementById('memberName').value = char.name;
    document.getElementById('memberRole').value = char.role || 'PC';
    document.getElementById('memberClass').value = char.class || '';
    document.getElementById('memberSpecies').value = char.species || '';
    document.getElementById('memberLevel').value = char.level || 1;
    document.getElementById('memberRations').value = char.rations ?? 0;
    document.getElementById('memberPortraitPath').value = char.portrait || '';
    document.getElementById('btnDeleteMember').classList.remove('hidden');
    document.getElementById('btnMoveLeft').classList.remove('hidden');
    document.getElementById('btnMoveRight').classList.remove('hidden');
  }

  modal.classList.remove('hidden');
}

function closeMemberModal() {
  document.getElementById('memberModal').classList.add('hidden');
}

async function handleMemberSave(e) {
  e.preventDefault();
  const existingId = document.getElementById('memberId').value;
  let portraitPath = document.getElementById('memberPortraitPath').value.trim();

  const fileInput = document.getElementById('memberPortraitFile');
  if (fileInput.files && fileInput.files[0]) {
    portraitPath = await uploadOrReadPortrait(fileInput.files[0]);
  }

  const charData = {
    id: existingId || 'char_' + Date.now(),
    name: document.getElementById('memberName').value.trim(),
    role: document.getElementById('memberRole').value,
    class: document.getElementById('memberClass').value.trim(),
    species: document.getElementById('memberSpecies').value.trim(),
    level: parseInt(document.getElementById('memberLevel').value, 10) || 1,
    rations: parseInt(document.getElementById('memberRations').value, 10) || 0,
    portrait: portraitPath
  };

  if (existingId) {
    const idx = state.roster.findIndex(c => c.id === existingId);
    if (idx !== -1) state.roster[idx] = charData;
  } else {
    state.roster.push(charData);
    ensureDayExists(state.activeDate);
  }

  closeMemberModal();
  saveCampaignState();
  renderAll();
}

async function uploadOrReadPortrait(file) {
  const token = getEditToken();
  if (token) {
    try {
      const formData = new FormData();
      formData.append('portrait', file);
      const res = await fetch('api.php?action=upload', {
        method: 'POST',
        headers: { 'X-Campaign-Token': token },
        body: formData
      });
      if (res.status === 401) {
        alert('Invalid edit token — portrait saved locally in browser instead.');
      } else if (res.ok) {
        const json = await res.json();
        if (json.path) return json.path;
      }
    } catch (err) {
      console.warn('Server upload failed, falling back to local DataURL:', err);
    }
  }

  return await new Promise(resolve => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.readAsDataURL(file);
  });
}

function bindEvents() {
  document.addEventListener('click', (e) => {
    const picker = document.getElementById('actionPicker');
    if (!picker.classList.contains('hidden') && !picker.contains(e.target)) {
      closeActionPicker();
    }
  });

  const btnHelp = document.getElementById('btnHelp');
  const helpModal = document.getElementById('helpModal');
  const btnCloseHelp = document.getElementById('btnCloseHelp');
  if (btnHelp && helpModal) {
    btnHelp.onclick = () => helpModal.classList.remove('hidden');
  }
  if (btnCloseHelp && helpModal) {
    btnCloseHelp.onclick = () => helpModal.classList.add('hidden');
  }
  if (helpModal) {
    helpModal.onclick = (e) => {
      if (e.target === helpModal) helpModal.classList.add('hidden');
    };
  }

  const btnToken = document.getElementById('btnSetToken');
  if (btnToken) btnToken.onclick = promptForEditToken;

  document.getElementById('btnAddMember').onclick = () => openMemberModal(null);
  document.getElementById('btnCloseModal').onclick = closeMemberModal;
  document.getElementById('memberForm').onsubmit = handleMemberSave;

  document.getElementById('btnDeleteMember').onclick = () => {
    const id = document.getElementById('memberId').value;
    if (!id || !confirm('Remove this party member from the roster?')) return;
    state.roster = state.roster.filter(c => c.id !== id);
    closeMemberModal();
    saveCampaignState();
    renderAll();
  };

  document.getElementById('btnMoveLeft').onclick = () => reorderMember(-1);
  document.getElementById('btnMoveRight').onclick = () => reorderMember(1);

  document.getElementById('btnPoolDec').onclick = () => {
    state.partyPoolRations = Math.max(0, state.partyPoolRations - 1);
    saveCampaignState();
    renderAll();
  };
  document.getElementById('btnPoolInc').onclick = () => {
    state.partyPoolRations += 1;
    saveCampaignState();
    renderAll();
  };

  document.getElementById('btnDistributeOne').onclick = () => {
    const needed = state.roster.length;
    if (state.partyPoolRations < needed) {
      alert(`Not enough rations in Party Pool (need ${needed}, have ${state.partyPoolRations}).`);
      return;
    }
    state.partyPoolRations -= needed;
    state.roster.forEach(c => { c.rations = (c.rations || 0) + 1; });
    saveCampaignState();
    renderAll();
  };

  document.getElementById('btnConsumeRations').onclick = () => {
    state.roster.forEach(c => {
      if ((c.rations || 0) > 0) {
        c.rations -= 1;
      } else if (state.partyPoolRations > 0) {
        state.partyPoolRations -= 1;
      }
    });
    saveCampaignState();
    renderAll();
  };

  document.getElementById('btnCopyPrevDay').onclick = () => {
    const [y, m, d] = state.activeDate.split('-').map(Number);
    const prevIso = new Date(Date.UTC(y, m - 1, d - 1)).toISOString().slice(0, 10);
    if (!state.days[prevIso]) {
      alert(`No saved shifts found for ${prevIso}.`);
      return;
    }
    ensureDayExists(state.activeDate);
    state.days[state.activeDate].shifts = JSON.parse(JSON.stringify(state.days[prevIso].shifts));
    ensureDayExists(state.activeDate);
    saveCampaignState();
    renderAll();
  };

  document.getElementById('dayNotes').oninput = (e) => {
    ensureDayExists(state.activeDate);
    state.days[state.activeDate].notes = e.target.value;
    saveCampaignState();
  };

  document.getElementById('btnExportJson').onclick = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `hexcrawl-watch-${state.activeDate}.json`;
    a.click();
  };

  document.getElementById('importJsonInput').onchange = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const imported = JSON.parse(reader.result);
        if (!Array.isArray(imported.roster)) throw new Error('Invalid format');
        state = imported;
        normalizeState();
        ensureDayExists(state.activeDate);
        saveCampaignState();
        renderAll();
      } catch (err) {
        alert('Invalid campaign JSON file.');
      }
    };
    reader.readAsText(file);
  };

  const scrollArea = document.querySelector('.tracker-scroll-area');
  const btnScrollLeft = document.getElementById('btnScrollLeft');
  const btnScrollRight = document.getElementById('btnScrollRight');

  const getColumnStep = () => {
    const firstTile = scrollArea?.querySelector('.shift-tile');
    if (firstTile) {
      return Math.round(firstTile.getBoundingClientRect().width + 3);
    }
    return window.innerWidth <= 640 ? 79 : 99;
  };

  if (btnScrollLeft && scrollArea) {
    btnScrollLeft.onclick = () => {
      scrollArea.scrollBy({ left: -getColumnStep(), behavior: 'auto' });
    };
  }
  if (btnScrollRight && scrollArea) {
    btnScrollRight.onclick = () => {
      scrollArea.scrollBy({ left: getColumnStep(), behavior: 'auto' });
    };
  }
  if (scrollArea) {
    scrollArea.addEventListener('scroll', updateScrollAffordance, { passive: true });
    window.addEventListener('resize', updateScrollAffordance, { passive: true });
  }
}

function reorderMember(dir) {
  const id = document.getElementById('memberId').value;
  const idx = state.roster.findIndex(c => c.id === id);
  const newIdx = idx + dir;
  if (idx < 0 || newIdx < 0 || newIdx >= state.roster.length) return;
  const [moved] = state.roster.splice(idx, 1);
  state.roster.splice(newIdx, 0, moved);
  saveCampaignState();
  renderAll();
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
