'use strict';

// Pure compound interest calculation engine (no DOM, no network, no storage).
const COMPOUND_LIMITS = Object.freeze({
  principal: { min: 0, max: 100000000 },
  monthly: { min: 0, max: 10000000 },
  rate: { min: 0, max: 30 },
  years: { min: 1, max: 60 },
  inflation: { min: 0, max: 15 },
  frequencies: Object.freeze([12, 4, 1]),
  timings: Object.freeze(['end', 'start']),
  modes: Object.freeze(['nominal', 'real']),
  currencies: Object.freeze({
    USD: { symbol: '$', code: 'USD', label: 'USD ($)' },
    TWD: { symbol: 'NT$', code: 'TWD', label: 'TWD (NT$)' },
    JPY: { symbol: '¥', code: 'JPY', label: 'JPY (¥)' },
    EUR: { symbol: '€', code: 'EUR', label: 'EUR (€)' },
    GBP: { symbol: '£', code: 'GBP', label: 'GBP (£)' },
    CNY: { symbol: 'CN¥', code: 'CNY', label: 'CNY (CN¥)' },
    KRW: { symbol: '₩', code: 'KRW', label: 'KRW (₩)' }
  }),
  maxSnapshots: 20
});

function defaultCurrencyForLang(lang) {
  if (lang === 'zh-TW') return 'TWD';
  if (lang === 'ja') return 'JPY';
  if (lang === 'ko') return 'KRW';
  if (lang === 'zh-CN') return 'CNY';
  if (lang === 'de' || lang === 'fr' || lang === 'es' || lang === 'it' || lang === 'pt') return 'EUR';
  return 'USD';
}

function createDefaultState(lang) {
  const cur = defaultCurrencyForLang(lang);
  const scale = cur === 'TWD' ? 30 : cur === 'JPY' ? 100 : cur === 'KRW' ? 1000 : cur === 'CNY' ? 5 : 1;
  return {
    schemaVersion: 1,
    years: 20,
    inflation: 2.5,
    mode: 'nominal',
    currency: cur,
    compare: true,
    activePlan: 'a',
    planA: {
      principal: 10000 * scale,
      monthly: 500 * scale,
      rate: 7,
      frequency: 12,
      timing: 'end'
    },
    planB: {
      principal: 10000 * scale,
      monthly: 500 * scale,
      rate: 9,
      frequency: 12,
      timing: 'end'
    }
  };
}

function createPresetState(presetKey, baseState) {
  const cur = baseState?.currency && Object.hasOwn(COMPOUND_LIMITS.currencies, baseState.currency)
    ? baseState.currency : 'USD';
  const scale = cur === 'TWD' ? 30 : cur === 'JPY' ? 100 : cur === 'KRW' ? 1000 : cur === 'CNY' ? 5 : 1;
  if (presetKey === 'retirement') {
    return {
      schemaVersion: 1,
      years: 30,
      inflation: 2.5,
      mode: 'real',
      currency: cur,
      compare: true,
      activePlan: baseState?.activePlan === 'b' ? 'b' : 'a',
      planA: { principal: 20000 * scale, monthly: 600 * scale, rate: 6.5, frequency: 12, timing: 'end' },
      planB: { principal: 20000 * scale, monthly: 900 * scale, rate: 6.5, frequency: 12, timing: 'end' }
    };
  }
  if (presetKey === 'home') {
    return {
      schemaVersion: 1,
      years: 8,
      inflation: 2.0,
      mode: 'nominal',
      currency: cur,
      compare: true,
      activePlan: baseState?.activePlan === 'b' ? 'b' : 'a',
      planA: { principal: 15000 * scale, monthly: 1200 * scale, rate: 3.5, frequency: 12, timing: 'end' },
      planB: { principal: 15000 * scale, monthly: 1200 * scale, rate: 6.0, frequency: 12, timing: 'end' }
    };
  }
  if (presetKey === 'inflation') {
    return {
      schemaVersion: 1,
      years: 25,
      inflation: 4.5,
      mode: 'real',
      currency: cur,
      compare: true,
      activePlan: baseState?.activePlan === 'b' ? 'b' : 'a',
      planA: { principal: 10000 * scale, monthly: 500 * scale, rate: 4.5, frequency: 12, timing: 'end' },
      planB: { principal: 10000 * scale, monthly: 500 * scale, rate: 8.0, frequency: 12, timing: 'end' }
    };
  }
  return createDefaultState();
}

function clampNumber(value, min, max, fallback) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function sanitizePlan(raw, fallback) {
  const input = raw && typeof raw === 'object' ? raw : {};
  const freq = Number(input.frequency);
  return {
    principal: Math.round(clampNumber(input.principal, COMPOUND_LIMITS.principal.min, COMPOUND_LIMITS.principal.max, fallback.principal)),
    monthly: Math.round(clampNumber(input.monthly, COMPOUND_LIMITS.monthly.min, COMPOUND_LIMITS.monthly.max, fallback.monthly)),
    rate: Math.round(clampNumber(input.rate, COMPOUND_LIMITS.rate.min, COMPOUND_LIMITS.rate.max, fallback.rate) * 100) / 100,
    frequency: COMPOUND_LIMITS.frequencies.includes(freq) ? freq : fallback.frequency,
    timing: COMPOUND_LIMITS.timings.includes(input.timing) ? input.timing : fallback.timing
  };
}

function sanitizeState(raw, fallback) {
  const base = fallback || createDefaultState('en');
  if (!raw || typeof raw !== 'object') return JSON.parse(JSON.stringify(base));
  const cur = typeof raw.currency === 'string' && Object.hasOwn(COMPOUND_LIMITS.currencies, raw.currency)
    ? raw.currency : base.currency;
  return {
    schemaVersion: 1,
    years: Math.round(clampNumber(raw.years, COMPOUND_LIMITS.years.min, COMPOUND_LIMITS.years.max, base.years)),
    inflation: Math.round(clampNumber(raw.inflation, COMPOUND_LIMITS.inflation.min, COMPOUND_LIMITS.inflation.max, base.inflation) * 100) / 100,
    mode: COMPOUND_LIMITS.modes.includes(raw.mode) ? raw.mode : base.mode,
    currency: cur,
    compare: typeof raw.compare === 'boolean' ? raw.compare : base.compare,
    activePlan: raw.activePlan === 'b' ? 'b' : 'a',
    planA: sanitizePlan(raw.planA, base.planA),
    planB: sanitizePlan(raw.planB, base.planB)
  };
}

function sanitizeSnapshotList(raw) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const id = typeof item.id === 'string' && /^[\w-]{1,40}$/.test(item.id)
      ? item.id : 's-' + Math.random().toString(36).slice(2, 10);
    const name = typeof item.name === 'string' ? item.name.trim().slice(0, 60) : '';
    if (!name) continue;
    const savedAt = typeof item.savedAt === 'string' && !Number.isNaN(Date.parse(item.savedAt))
      ? item.savedAt : new Date().toISOString();
    out.push({
      id,
      name,
      savedAt,
      state: sanitizeState(item.state)
    });
    if (out.length >= COMPOUND_LIMITS.maxSnapshots) break;
  }
  return out;
}

// Computes exact monthly cash-flow simulation matching equivalent monthly rate for the selected compounding frequency.
function simulatePlan(plan, years, inflationPct) {
  const safeYears = Math.round(clampNumber(years, 1, 60, 20));
  const principal = Math.max(0, Number(plan.principal) || 0);
  const monthly = Math.max(0, Number(plan.monthly) || 0);
  const rate = Math.max(0, Number(plan.rate) || 0) / 100;
  const freq = COMPOUND_LIMITS.frequencies.includes(Number(plan.frequency)) ? Number(plan.frequency) : 12;
  const inf = Math.max(0, Number(inflationPct) || 0) / 100;
  const atStart = plan.timing === 'start';

  // Equivalent monthly rate so nominal APR compounded `freq` times/year matches Investor.gov annual balances.
  const monthlyRate = rate === 0 ? 0 : Math.pow(1 + rate / freq, freq / 12) - 1;

  let balance = principal;
  let contributed = principal;
  const points = [{
    year: 0,
    nominalBalance: balance,
    realBalance: balance,
    nominalPrincipal: contributed,
    realPrincipal: contributed,
    nominalInterest: 0,
    realInterest: 0,
    yearlyContribution: 0,
    yearlyInterestNominal: 0,
    inflationFactor: 1
  }];

  for (let y = 1; y <= safeYears; y++) {
    const startBalance = balance;
    const startContrib = contributed;
    for (let m = 1; m <= 12; m++) {
      if (atStart) {
        balance += monthly;
        contributed += monthly;
        balance *= (1 + monthlyRate);
      } else {
        balance *= (1 + monthlyRate);
        balance += monthly;
        contributed += monthly;
      }
    }
    const factor = Math.pow(1 + inf, y);
    const realBalance = balance / factor;
    const realPrincipal = contributed / factor;
    points.push({
      year: y,
      nominalBalance: balance,
      realBalance,
      nominalPrincipal: contributed,
      realPrincipal,
      nominalInterest: Math.max(0, balance - contributed),
      realInterest: realBalance - realPrincipal,
      yearlyContribution: contributed - startContrib,
      yearlyInterestNominal: Math.max(0, balance - startBalance - (contributed - startContrib)),
      inflationFactor: factor
    });
  }

  return points;
}

function encodeStateHash(state) {
  const s = sanitizeState(state);
  const p = new URLSearchParams();
  p.set('y', String(s.years));
  p.set('i', String(s.inflation));
  p.set('m', s.mode === 'real' ? 'r' : 'n');
  p.set('c', s.currency);
  p.set('cmp', s.compare ? '1' : '0');
  p.set('ap', String(s.planA.principal));
  p.set('am', String(s.planA.monthly));
  p.set('ar', String(s.planA.rate));
  p.set('af', String(s.planA.frequency));
  p.set('at', s.planA.timing === 'start' ? 's' : 'e');
  p.set('bp', String(s.planB.principal));
  p.set('bm', String(s.planB.monthly));
  p.set('br', String(s.planB.rate));
  p.set('bf', String(s.planB.frequency));
  p.set('bt', s.planB.timing === 'start' ? 's' : 'e');
  return '#' + p.toString();
}

function decodeStateHash(hashStr, fallback) {
  if (!hashStr || typeof hashStr !== 'string') return null;
  const raw = hashStr.startsWith('#') ? hashStr.slice(1) : hashStr;
  if (!raw || !raw.includes('=')) return null;
  const p = new URLSearchParams(raw);
  const knownKeys = ['y', 'i', 'm', 'c', 'cmp', 'ap', 'am', 'ar', 'af', 'at', 'bp', 'bm', 'br', 'bf', 'bt'];
  if (!knownKeys.some(k => p.has(k))) return null;
  const base = sanitizeState(fallback);
  const next = {
    schemaVersion: 1,
    years: p.has('y') ? p.get('y') : base.years,
    inflation: p.has('i') ? p.get('i') : base.inflation,
    mode: p.get('m') === 'r' ? 'real' : p.get('m') === 'n' ? 'nominal' : base.mode,
    currency: p.has('c') ? p.get('c') : base.currency,
    compare: p.has('cmp') ? p.get('cmp') === '1' : base.compare,
    activePlan: base.activePlan,
    planA: {
      principal: p.has('ap') ? p.get('ap') : base.planA.principal,
      monthly: p.has('am') ? p.get('am') : base.planA.monthly,
      rate: p.has('ar') ? p.get('ar') : base.planA.rate,
      frequency: p.has('af') ? p.get('af') : base.planA.frequency,
      timing: p.get('at') === 's' ? 'start' : p.get('at') === 'e' ? 'end' : base.planA.timing
    },
    planB: {
      principal: p.has('bp') ? p.get('bp') : base.planB.principal,
      monthly: p.has('bm') ? p.get('bm') : base.planB.monthly,
      rate: p.has('br') ? p.get('br') : base.planB.rate,
      frequency: p.has('bf') ? p.get('bf') : base.planB.frequency,
      timing: p.get('bt') === 's' ? 'start' : p.get('bt') === 'e' ? 'end' : base.planB.timing
    }
  };
  return sanitizeState(next, base);
}

function buildCsvRows(seriesA, seriesB, compare, labels) {
  const esc = v => {
    const str = String(v ?? '');
    return /[",\n\r]/.test(str) ? '"' + str.replaceAll('"', '""') + '"' : str;
  };
  const header = [
    labels.year,
    labels.principalA,
    labels.nominalA,
    labels.realA,
    labels.gainA
  ];
  if (compare) {
    header.push(labels.nominalB, labels.realB, labels.diffReal);
  }
  const lines = [header.map(esc).join(',')];
  for (let i = 0; i < seriesA.length; i++) {
    const a = seriesA[i];
    const row = [
      a.year,
      Math.round(a.nominalPrincipal),
      Math.round(a.nominalBalance),
      Math.round(a.realBalance),
      Math.round(a.nominalInterest)
    ];
    if (compare && seriesB[i]) {
      const b = seriesB[i];
      row.push(Math.round(b.nominalBalance), Math.round(b.realBalance), Math.round(b.realBalance - a.realBalance));
    }
    lines.push(row.map(esc).join(','));
  }
  return '\uFEFF' + lines.join('\r\n') + '\r\n';
}

function buildBackupPayload(state, snapshots, release) {
  return {
    app: 'compound-lab',
    schemaVersion: 1,
    release: String(release || 'v001'),
    exportedAt: new Date().toISOString(),
    current: sanitizeState(state),
    snapshots: sanitizeSnapshotList(snapshots)
  };
}

function parseBackupPayload(text, fallbackState) {
  let parsed;
  try {
    parsed = JSON.parse(String(text || ''));
  } catch {
    return { ok: false, error: 'invalidJson' };
  }
  if (!parsed || typeof parsed !== 'object') return { ok: false, error: 'invalidFormat' };
  if (parsed.app && parsed.app !== 'compound-lab') return { ok: false, error: 'wrongApp' };
  if (!parsed.current && !Array.isArray(parsed.snapshots)) return { ok: false, error: 'invalidFormat' };
  return {
    ok: true,
    current: parsed.current ? sanitizeState(parsed.current, fallbackState) : sanitizeState(fallbackState),
    snapshots: Array.isArray(parsed.snapshots) ? sanitizeSnapshotList(parsed.snapshots) : []
  };
}

function formatMoney(value, currencyCode, compact = false) {
  const meta = COMPOUND_LIMITS.currencies[currencyCode] || COMPOUND_LIMITS.currencies.USD;
  const n = Number(value) || 0;
  const sign = n < 0 ? '−' : '';
  const abs = Math.abs(n);
  if (compact) {
    if (abs >= 1e9) return sign + meta.symbol + (abs / 1e9).toFixed(abs >= 1e10 ? 1 : 2).replace(/\.0+$/, '') + 'B';
    if (abs >= 1e6) return sign + meta.symbol + (abs / 1e6).toFixed(abs >= 1e7 ? 1 : 2).replace(/\.0+$/, '') + 'M';
    if (abs >= 1e3) return sign + meta.symbol + (abs / 1e3).toFixed(abs >= 1e5 ? 0 : 1).replace(/\.0$/, '') + 'K';
    return sign + meta.symbol + Math.round(abs).toLocaleString('en-US');
  }
  return sign + meta.symbol + Math.round(abs).toLocaleString('en-US');
}

function niceAxisMax(maxVal) {
  if (!Number.isFinite(maxVal) || maxVal <= 0) return 1000;
  const rough = maxVal * 1.08;
  const pow = Math.pow(10, Math.floor(Math.log10(rough)));
  const frac = rough / pow;
  let nice = 10;
  if (frac <= 1.2) nice = 1.2;
  else if (frac <= 1.6) nice = 1.6;
  else if (frac <= 2) nice = 2;
  else if (frac <= 2.4) nice = 2.4;
  else if (frac <= 3.2) nice = 3.2;
  else if (frac <= 4) nice = 4;
  else if (frac <= 6) nice = 6;
  else if (frac <= 8) nice = 8;
  return nice * pow;
}

if (typeof module !== 'undefined') {
  module.exports = {
    COMPOUND_LIMITS,
    defaultCurrencyForLang,
    createDefaultState,
    createPresetState,
    sanitizeState,
    sanitizeSnapshotList,
    simulatePlan,
    encodeStateHash,
    decodeStateHash,
    buildCsvRows,
    buildBackupPayload,
    parseBackupPayload,
    formatMoney,
    niceAxisMax
  };
}
