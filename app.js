'use strict';

const el = id => document.getElementById(id);
const LANG_KEY = 'compound-lab.language';
const STATE_KEY = 'compound-lab.state.v1';
const SNAP_KEY = 'compound-lab.snapshots.v1';

// Global safety net so unexpected errors never leave a silent blank screen.
function showErrorBanner() {
  const b = el('errorBanner');
  if (b) b.hidden = false;
}
window.addEventListener('error', showErrorBanner);
window.addEventListener('unhandledrejection', showErrorBanner);
function isDirtyForUpdate() {
  return Boolean(el('snapshotName')?.value.trim());
}

const language = el('language');
const dialog = document.querySelector('dialog');
const toast = el('toast');
const toastText = el('toastText');
const toastUndo = el('toastUndo');

let toastTimer = 0;
let pendingUndo = null;
function hideToast() {
  clearTimeout(toastTimer);
  pendingUndo = null;
  if (toastUndo) toastUndo.hidden = true;
  if (!toast) return;
  toast.classList.remove('show', 'interactive');
  if (typeof toast.hidePopover === 'function') {
    try { if (toast.matches(':popover-open')) toast.hidePopover(); } catch {}
  }
}
function showToast(message, durationMs = 1900, undoFn = null) {
  if (!toast || !toastText) return;
  clearTimeout(toastTimer);
  pendingUndo = typeof undoFn === 'function' ? undoFn : null;
  toastText.textContent = String(message ?? '');
  if (toastUndo) toastUndo.hidden = !pendingUndo;
  toast.classList.toggle('interactive', Boolean(pendingUndo));
  if (typeof toast.showPopover === 'function') {
    try { if (toast.matches(':popover-open')) toast.hidePopover(); } catch {}
    try { toast.showPopover(); } catch {}
  }
  toast.classList.add('show');
  toastTimer = setTimeout(hideToast, pendingUndo ? Math.max(durationMs, 4200) : durationMs);
}
if (toastUndo) {
  toastUndo.onclick = () => {
    const fn = pendingUndo;
    hideToast();
    if (fn) {
      fn();
      showToast(t().restored, 1600);
    }
  };
}

// Language resolution (query ?lang= -> stored choice -> browser primary -> en)
let choice = matchLanguage(new URLSearchParams(location.search).get('lang'));
try { choice ||= matchLanguage(localStorage.getItem(LANG_KEY)); } catch {}
function currentLang() {
  return choice || detectLanguage(navigator.languages, navigator.language);
}
function t() {
  return messages[currentLang()] || messages.en;
}

el('version').textContent = RELEASE + ' · Beta';
language.add(new Option('', 'auto'));
for (const [code, text] of Object.entries(messages)) language.add(new Option(text.name, code));

// Currency selector options
const currencySelect = el('currencySelect');
for (const [code, meta] of Object.entries(COMPOUND_LIMITS.currencies)) {
  currencySelect.add(new Option(meta.label, code));
}

// Safe load/save helpers using direct get/set/remove calls for archive isolation.
function loadState() {
  const fallback = createDefaultState(currentLang());
  let base = fallback;
  try {
    const raw = localStorage.getItem(STATE_KEY);
    if (raw) base = sanitizeState(JSON.parse(raw), fallback);
  } catch {
    base = fallback;
  }
  const fromHash = decodeStateHash(location.hash, base);
  return fromHash || base;
}
function persistState() {
  try {
    localStorage.setItem(STATE_KEY, JSON.stringify(state));
  } catch {}
}
function loadSnapshots() {
  try {
    const raw = localStorage.getItem(SNAP_KEY);
    return raw ? sanitizeSnapshotList(JSON.parse(raw)) : [];
  } catch {
    return [];
  }
}
function persistSnapshots() {
  try {
    localStorage.setItem(SNAP_KEY, JSON.stringify(snapshots));
  } catch {}
}

let state = loadState();
let snapshots = loadSnapshots();
let lastSeriesA = [];
let lastSeriesB = [];
let activePreset = '';

const chart = window.createCompoundChart(el('chartWrap'), el('chartTooltip'));

function sliderBoundsForCurrency(cur) {
  const scale = cur === 'TWD' ? 30 : cur === 'JPY' ? 100 : cur === 'KRW' ? 1000 : cur === 'CNY' ? 5 : 1;
  return {
    principalMax: 200000 * scale,
    principalStep: 500 * scale,
    monthlyMax: 5000 * scale,
    monthlyStep: 50 * scale
  };
}

function activePlanObj() {
  return state.activePlan === 'b' ? state.planB : state.planA;
}

function syncControlsFromState() {
  const plan = activePlanObj();
  const bounds = sliderBoundsForCurrency(state.currency);
  const sym = (COMPOUND_LIMITS.currencies[state.currency] || COMPOUND_LIMITS.currencies.USD).symbol;

  for (const node of document.querySelectorAll('[data-cur-prefix]')) node.textContent = sym;

  el('modeNominal').setAttribute('aria-pressed', String(state.mode === 'nominal'));
  el('modeReal').setAttribute('aria-pressed', String(state.mode === 'real'));

  el('tabPlanA').setAttribute('aria-selected', String(state.activePlan === 'a'));
  el('tabPlanB').setAttribute('aria-selected', String(state.activePlan === 'b'));
  el('compareToggle').checked = state.compare;
  el('planCopyRow').hidden = state.activePlan !== 'b';
  document.querySelector('.controls-card')?.classList.toggle('editing-b', state.activePlan === 'b');

  const pRange = el('principalRange');
  pRange.max = String(bounds.principalMax);
  pRange.step = String(bounds.principalStep);
  pRange.value = String(Math.min(plan.principal, bounds.principalMax));
  el('principalInput').value = String(plan.principal);

  const mRange = el('monthlyRange');
  mRange.max = String(bounds.monthlyMax);
  mRange.step = String(bounds.monthlyStep);
  mRange.value = String(Math.min(plan.monthly, bounds.monthlyMax));
  el('monthlyInput').value = String(plan.monthly);

  el('rateInput').value = String(plan.rate);
  el('rateRange').value = String(Math.min(plan.rate, 15));

  el('yearsInput').value = String(state.years);
  el('yearsRange').value = String(Math.min(state.years, 50));

  el('inflationInput').value = String(state.inflation);
  el('inflationRange').value = String(Math.min(state.inflation, 10));

  currencySelect.value = state.currency;
  el('frequencySelect').value = String(plan.frequency);
  el('timingSelect').value = plan.timing;

  for (const [key, id] of [['retirement', 'presetRetirement'], ['home', 'presetHome'], ['inflation', 'presetInflation']]) {
    el(id).classList.toggle('active', activePreset === key);
  }
}

function renderSchedule() {
  const tbody = el('scheduleBody');
  const isReal = state.mode === 'real';
  const showB = state.compare;
  el('thPlanB').hidden = !showB;
  el('thDiff').hidden = !showB;
  const frag = document.createDocumentFragment();
  for (let i = 0; i < lastSeriesA.length; i++) {
    const a = lastSeriesA[i];
    const b = lastSeriesB[i];
    const tr = document.createElement('tr');
    const cYear = document.createElement('td');
    cYear.dir = 'ltr';
    cYear.textContent = String(a.year);
    const cPrin = document.createElement('td');
    cPrin.dir = 'ltr';
    cPrin.textContent = formatMoney(isReal ? a.realPrincipal : a.nominalPrincipal, state.currency);
    const cA = document.createElement('td');
    cA.dir = 'ltr';
    cA.textContent = formatMoney(isReal ? a.realBalance : a.nominalBalance, state.currency);
    tr.append(cYear, cPrin, cA);
    if (showB && b) {
      const valA = isReal ? a.realBalance : a.nominalBalance;
      const valB = isReal ? b.realBalance : b.nominalBalance;
      const diff = valB - valA;
      const cB = document.createElement('td');
      cB.dir = 'ltr';
      cB.textContent = formatMoney(valB, state.currency);
      const cD = document.createElement('td');
      cD.dir = 'ltr';
      if (diff > 0) cD.className = 'col-diff-pos';
      cD.textContent = (diff >= 0 ? '+' : '') + formatMoney(diff, state.currency);
      tr.append(cB, cD);
    }
    frag.append(tr);
  }
  tbody.replaceChildren(frag);
}

function renderSnapshots() {
  const dict = t();
  const list = el('snapshotList');
  el('savedCount').textContent = String(snapshots.length);
  el('snapshotEmpty').hidden = snapshots.length > 0;
  list.replaceChildren();
  for (const item of snapshots) {
    const li = document.createElement('li');
    li.className = 'snapshot-item';
    const meta = document.createElement('div');
    meta.className = 'snapshot-meta';
    const nameEl = document.createElement('strong');
    nameEl.textContent = item.name;
    const sub = document.createElement('small');
    sub.dir = 'ltr';
    sub.textContent = `${item.state.years}${dict.yrShort} · A ${item.state.planA.rate}%` +
      (item.state.compare ? ` vs B ${item.state.planB.rate}%` : '') +
      ` · ${item.state.inflation}% inf`;
    meta.append(nameEl, sub);

    const actions = document.createElement('div');
    actions.className = 'snapshot-actions';
    const loadBtn = document.createElement('button');
    loadBtn.type = 'button';
    loadBtn.className = 'btn-mini';
    loadBtn.textContent = dict.loadBtn;
    loadBtn.onclick = () => {
      state = sanitizeState(item.state);
      activePreset = '';
      persistState();
      syncControlsFromState();
      renderAll();
      showToast(dict.loadedOk);
    };
    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'btn-mini';
    delBtn.textContent = dict.deleteBtn;
    delBtn.onclick = () => {
      const prev = snapshots.slice();
      snapshots = snapshots.filter(s => s.id !== item.id);
      persistSnapshots();
      renderSnapshots();
      showToast(dict.deletedUndo, 4500, () => {
        snapshots = prev;
        persistSnapshots();
        renderSnapshots();
      });
    };
    actions.append(loadBtn, delBtn);
    li.append(meta, actions);
    list.append(li);
  }
}

function renderAll() {
  const dict = t();
  lastSeriesA = simulatePlan(state.planA, state.years, state.inflation);
  lastSeriesB = simulatePlan(state.planB, state.years, state.inflation);
  const endA = lastSeriesA[lastSeriesA.length - 1];
  const endB = lastSeriesB[lastSeriesB.length - 1];
  const isReal = state.mode === 'real';

  const primaryVal = isReal ? endA.realBalance : endA.nominalBalance;
  const altVal = isReal ? endA.nominalBalance : endA.realBalance;
  const prinVal = isReal ? endA.realPrincipal : endA.nominalPrincipal;
  const gainVal = primaryVal - prinVal;

  el('kpiPrimary').textContent = formatMoney(primaryVal, state.currency);
  el('kpiAlt').textContent = (isReal ? dict.altNominalPrefix : dict.altRealPrefix) +
    formatMoney(altVal, state.currency);
  el('kpiPrincipal').textContent = formatMoney(prinVal, state.currency);
  el('kpiGain').textContent = formatMoney(gainVal, state.currency);

  const diffEl = el('diffMetric');
  diffEl.hidden = !state.compare;
  el('legB').hidden = !state.compare;
  el('legNomRef').hidden = !isReal;
  if (state.compare) {
    const valB = isReal ? endB.realBalance : endB.nominalBalance;
    const diff = valB - primaryVal;
    el('kpiDiff').textContent = (diff >= 0 ? '+' : '') + formatMoney(diff, state.currency);
  }

  const totalPos = Math.max(1, Math.max(0, prinVal) + Math.max(0, gainVal));
  const pPct = Math.round((Math.max(0, prinVal) / totalPos) * 100);
  const gPct = 100 - pPct;
  el('barPrincipal').style.width = pPct + '%';
  el('barGain').style.width = gPct + '%';
  el('pctPrincipal').textContent = pPct + '%';
  el('pctGain').textContent = gPct + '%';

  chart.render({
    seriesA: lastSeriesA,
    seriesB: lastSeriesB,
    compare: state.compare,
    mode: state.mode,
    currency: state.currency,
    labels: {
      chartAria: dict.chartAria,
      yrShort: dict.yrShort,
      yearLabel: dict.yearLabel,
      planA: dict.planA,
      planB: dict.planB,
      principal: dict.principalShort,
      nominalRef: dict.nominalRef,
      diff: dict.planDiff
    }
  });

  renderSchedule();
}

function translate() {
  const code = currentLang();
  const dict = messages[code];
  document.documentElement.lang = code;
  document.documentElement.dir = code === 'ar' ? 'rtl' : 'ltr';
  document.title = dict.pageTitle;
  language.options[0].textContent = dict.auto;
  language.value = choice || 'auto';
  for (const id of ['language', 'help', 'close']) el(id).setAttribute('aria-label', dict[id]);
  for (const node of document.querySelectorAll('[data-text]')) {
    const key = node.dataset.text;
    if (dict[key] !== undefined) node.textContent = dict[key];
  }
  for (const node of document.querySelectorAll('[data-placeholder]')) {
    const key = node.dataset.placeholder;
    if (dict[key] !== undefined) node.setAttribute('placeholder', dict[key]);
  }
  const fb = el('feedback');
  if (fb) {
    const ver = typeof RELEASE === 'string' ? RELEASE : '';
    const params = new URLSearchParams({ app: 'compound-lab', v: ver, lang: code });
    fb.setAttribute('href', 'https://peterkuo.github.io/webApps/feedback/?' + params.toString());
  }
  const more = el('moreApps');
  if (more) more.setAttribute('aria-label', dict.moreApps);
  renderAll();
  renderSnapshots();
}

language.onchange = () => {
  choice = matchLanguage(language.value);
  try {
    if (choice) localStorage.setItem(LANG_KEY, choice);
    else localStorage.removeItem(LANG_KEY);
  } catch {}
  if (location.protocol !== 'file:') {
    const url = new URL(location.href);
    url.searchParams.delete('lang');
    history.replaceState(null, '', url);
  }
  translate();
};
window.addEventListener('languagechange', () => { if (!choice) translate(); });

// Input update helpers
function updateActivePlan(patch) {
  const target = activePlanObj();
  Object.assign(target, patch);
  state = sanitizeState(state);
  activePreset = '';
  persistState();
  syncControlsFromState();
  renderAll();
}
function updateGlobal(patch) {
  Object.assign(state, patch);
  state = sanitizeState(state);
  activePreset = '';
  persistState();
  syncControlsFromState();
  renderAll();
}

function bindNumberAndRange(inputId, rangeId, onVal) {
  const numEl = el(inputId);
  const rangeEl = el(rangeId);
  numEl.addEventListener('input', () => {
    const v = Number(numEl.value);
    if (!Number.isFinite(v)) return;
    activePreset = '';
    onVal(v);
    rangeEl.value = String(Math.min(Math.max(v, Number(rangeEl.min)), Number(rangeEl.max)));
    persistState();
    renderAll();
  });
  numEl.addEventListener('blur', () => syncControlsFromState());
  rangeEl.addEventListener('input', () => {
    const v = Number(rangeEl.value);
    activePreset = '';
    onVal(v);
    numEl.value = String(v);
    persistState();
    renderAll();
  });
}

bindNumberAndRange('principalInput', 'principalRange', v => { activePlanObj().principal = Math.max(0, v); state = sanitizeState(state); });
bindNumberAndRange('monthlyInput', 'monthlyRange', v => { activePlanObj().monthly = Math.max(0, v); state = sanitizeState(state); });
bindNumberAndRange('rateInput', 'rateRange', v => { activePlanObj().rate = Math.max(0, v); state = sanitizeState(state); });
bindNumberAndRange('yearsInput', 'yearsRange', v => { state.years = Math.round(Math.max(1, v)); state = sanitizeState(state); });
bindNumberAndRange('inflationInput', 'inflationRange', v => { state.inflation = Math.max(0, v); state = sanitizeState(state); });

el('modeNominal').onclick = () => { state.mode = 'nominal'; persistState(); syncControlsFromState(); renderAll(); };
el('modeReal').onclick = () => { state.mode = 'real'; persistState(); syncControlsFromState(); renderAll(); };

el('tabPlanA').onclick = () => { state.activePlan = 'a'; persistState(); syncControlsFromState(); };
el('tabPlanB').onclick = () => {
  state.activePlan = 'b';
  if (!state.compare) state.compare = true;
  persistState();
  syncControlsFromState();
  renderAll();
};
el('compareToggle').onchange = e => {
  state.compare = Boolean(e.target.checked);
  if (!state.compare && state.activePlan === 'b') state.activePlan = 'a';
  persistState();
  syncControlsFromState();
  renderAll();
};
el('copyAToB').onclick = () => {
  state.planB = Object.assign({}, state.planA);
  state.compare = true;
  persistState();
  syncControlsFromState();
  renderAll();
  showToast(t().copiedPlanA);
};

currencySelect.onchange = e => updateGlobal({ currency: e.target.value });
el('frequencySelect').onchange = e => updateActivePlan({ frequency: Number(e.target.value) });
el('timingSelect').onchange = e => updateActivePlan({ timing: e.target.value });

for (const [key, id] of [['retirement', 'presetRetirement'], ['home', 'presetHome'], ['inflation', 'presetInflation']]) {
  el(id).onclick = () => {
    state = createPresetState(key, state);
    activePreset = key;
    persistState();
    syncControlsFromState();
    renderAll();
  };
}

el('resetBtn').onclick = () => {
  const prev = JSON.parse(JSON.stringify(state));
  state = createDefaultState(currentLang());
  activePreset = '';
  persistState();
  syncControlsFromState();
  renderAll();
  showToast(t().resetDone, 4500, () => {
    state = prev;
    persistState();
    syncControlsFromState();
    renderAll();
  });
};

// Share (R053 + R102: readable summary + parameterized URL)
function buildShareUrl() {
  const hash = encodeStateHash(state);
  if (location.protocol === 'file:') return 'https://peterkuo.github.io/compound-lab/' + hash;
  return location.origin + location.pathname + hash;
}
function buildShareText() {
  const dict = t();
  const isReal = state.mode === 'real';
  const endA = lastSeriesA[lastSeriesA.length - 1];
  const endB = lastSeriesB[lastSeriesB.length - 1];
  const valA = isReal ? endA.realBalance : endA.nominalBalance;
  const prinA = isReal ? endA.realPrincipal : endA.nominalPrincipal;
  const gainA = valA - prinA;
  let line = dict.shareSummaryLine
    .replace('{years}', String(state.years))
    .replace('{mode}', isReal ? dict.modeReal : dict.modeNominal)
    .replace('{inf}', String(state.inflation))
    .replace('{valA}', formatMoney(valA, state.currency))
    .replace('{prinA}', formatMoney(prinA, state.currency))
    .replace('{gainA}', formatMoney(gainA, state.currency));
  if (state.compare && endB) {
    const valB = isReal ? endB.realBalance : endB.nominalBalance;
    const diff = valB - valA;
    line += '\n' + dict.shareCompareLine
      .replace('{valB}', formatMoney(valB, state.currency))
      .replace('{diff}', (diff >= 0 ? '+' : '') + formatMoney(diff, state.currency));
  }
  return line + '\n' + buildShareUrl();
}
el('shareBtn').onclick = async () => {
  const dict = t();
  const payload = buildShareText();
  if (navigator.share) {
    try {
      await navigator.share({ title: dict.appTitle, text: payload });
      showToast(dict.sharedPlan);
      return;
    } catch (err) {
      if (err && err.name === 'AbortError') return;
    }
  }
  try {
    await navigator.clipboard.writeText(payload);
    showToast(dict.copiedShare);
  } catch {
    const ta = document.createElement('textarea');
    ta.value = payload;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.append(ta);
    ta.select();
    try { document.execCommand('copy'); } catch {}
    ta.remove();
    showToast(dict.copiedShare);
  }
};

// File download helper
function triggerDownload(filename, content, mime) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.setAttribute('href', url);
  a.setAttribute('download', filename);
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// Export CSV
el('exportCsv').onclick = e => {
  e.preventDefault();
  e.stopPropagation();
  const dict = t();
  const csv = buildCsvRows(lastSeriesA, lastSeriesB, state.compare, {
    year: dict.colYear,
    principalA: dict.totalPrincipal,
    nominalA: `${dict.planA} (${dict.modeNominal})`,
    realA: `${dict.planA} (${dict.modeReal})`,
    gainA: dict.totalGain,
    nominalB: `${dict.planB} (${dict.modeNominal})`,
    realB: `${dict.planB} (${dict.modeReal})`,
    diffReal: `${dict.colDiff} (${dict.modeReal})`
  });
  triggerDownload('compound-lab-schedule.csv', csv, 'text/csv;charset=utf-8');
  showToast(dict.exportDone);
};

// Saved scenarios CRUD + JSON backup/restore
el('saveSnapshot').onclick = () => {
  const dict = t();
  const input = el('snapshotName');
  const name = input.value.trim();
  if (!name) {
    input.focus();
    showToast(dict.nameRequired);
    return;
  }
  const entry = {
    id: 's-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 5),
    name: name.slice(0, 40),
    savedAt: new Date().toISOString(),
    state: sanitizeState(state)
  };
  snapshots = [entry, ...snapshots].slice(0, COMPOUND_LIMITS.maxSnapshots);
  persistSnapshots();
  input.value = '';
  renderSnapshots();
  showToast(dict.savedOk);
};

el('exportJson').onclick = () => {
  const payload = buildBackupPayload(state, snapshots, typeof RELEASE === 'string' ? RELEASE : 'v001');
  triggerDownload('compound-lab-backup.json', JSON.stringify(payload, null, 2) + '\n', 'application/json');
  showToast(t().exportDone);
};

const importFileInput = el('importJsonFile');
el('importJsonBtn').onclick = () => importFileInput.click();
importFileInput.onchange = async () => {
  const dict = t();
  const file = importFileInput.files?.[0];
  importFileInput.value = '';
  if (!file) return;
  try {
    const text = await file.text();
    const res = parseBackupPayload(text, state);
    if (!res.ok) {
      showToast(dict.importFailed);
      return;
    }
    state = res.current;
    if (res.snapshots.length) {
      const seen = new Set(res.snapshots.map(s => s.id));
      snapshots = [...res.snapshots, ...snapshots.filter(s => !seen.has(s.id))].slice(0, COMPOUND_LIMITS.maxSnapshots);
      persistSnapshots();
    }
    activePreset = '';
    persistState();
    syncControlsFromState();
    renderAll();
    renderSnapshots();
    showToast(dict.importDone);
  } catch {
    showToast(dict.importFailed);
  }
};

// Help dialog & keyboard shortcuts
el('help').onclick = () => dialog.showModal();
el('errorReload').onclick = () => {
  const banner = el('errorBanner');
  if (banner) banner.hidden = true;
  state = createDefaultState(currentLang());
  activePreset = '';
  persistState();
  syncControlsFromState();
  renderAll();
  showToast(t().resetDone);
};
document.addEventListener('keydown', e => {
  if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
  const tag = (e.target?.tagName || '').toLowerCase();
  if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
  if (e.key === '?') {
    e.preventDefault();
    if (!dialog.open) dialog.showModal();
  }
});

// Responsive chart resize & same-page hash deep link updates
let resizeTimer = 0;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => chart.rerender(), 90);
});
window.addEventListener('hashchange', () => {
  const fromHash = decodeStateHash(location.hash, state);
  if (!fromHash) return;
  state = fromHash;
  activePreset = '';
  persistState();
  syncControlsFromState();
  renderAll();
});

syncControlsFromState();
translate();

;(() => {
  const b = typeof document !== 'undefined' && document.getElementById('helpShareApp');
  if (!b || b.dataset.boundShareApp) return;
  b.dataset.boundShareApp = '1';
  b.addEventListener('click', async () => {
    const u = (location.protocol === 'http:' || location.protocol === 'https:') ? (location.origin + location.pathname) : location.href;
    const title = document.title || '';
    try {
      if (navigator.share) { await navigator.share({ title, url: u }); return; }
    } catch (e) { if (e && e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(u); } catch { window.prompt('URL', u); }
  });
})();
