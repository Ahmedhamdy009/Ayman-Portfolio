/**
 * Unified Data Adapter & Multi-Currency Engine
 * - Preserves each campaign's original currency & price
 * - Converts seamlessly to EGP (or any configured currency) via site-config.json
 * - Supports: local_json | google_sheet_csv | wp_rest
 */

const BASE_PATH = new URL('../../', import.meta.url).href;

async function fetchJson(relativePath) {
  const url = new URL(relativePath, BASE_PATH).href;
  const res = await fetch(url, { cache: 'no-store' });
  if (!res.ok) throw new Error(`Failed to load ${relativePath} (${res.status})`);
  return res.json();
}

function parseCsvRows(csvText) {
  const lines = csvText.trim().split(/\r?\n/).filter(Boolean);
  if (lines.length < 2) return [];
  const splitLine = (line) => {
    const cells = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i += 1) {
      const ch = line[i];
      if (ch === '"' && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = !inQuotes;
      } else if (ch === ',' && !inQuotes) {
        cells.push(current.trim());
        current = '';
      } else {
        current += ch;
      }
    }
    cells.push(current.trim());
    return cells;
  };

  const headers = splitLine(lines[0]).map((h) => h.trim());
  return lines.slice(1).map((line) => {
    const values = splitLine(line);
    const row = {};
    headers.forEach((h, idx) => {
      row[h] = values[idx] ?? '';
    });
    return row;
  });
}

async function fetchGoogleSheetOverrides(csvUrl, fallbackCampaigns) {
  const res = await fetch(csvUrl, { cache: 'no-store' });
  if (!res.ok) throw new Error(`Google Sheet CSV error (${res.status})`);
  const rows = parseCsvRows(await res.text());
  const mappedSeries = rows
    .filter((r) => r.month && r.spend && r.revenue)
    .map((r) => ({
      month: r.month,
      platform: (r.platform || 'meta').toLowerCase(),
      niche: (r.niche || 'ecommerce').toLowerCase(),
      currency: (r.currency || 'EGP').toUpperCase(),
      spend: Number(r.spend) || 0,
      revenue: Number(r.revenue) || 0,
      clicks: Number(r.clicks) || 0,
      impressions: Number(r.impressions) || 0,
      conversions: Number(r.conversions) || 0,
    }));

  if (!mappedSeries.length) return fallbackCampaigns;
  return {
    ...fallbackCampaigns,
    monthlySeries: mappedSeries,
    sourceLabel: 'Google Sheets (Live CSV)',
  };
}

export async function loadSiteData() {
  const [config, profile, campaigns, testimonials] = await Promise.all([
    fetchJson('data/site-config.json'),
    fetchJson('data/profile.json'),
    fetchJson('data/campaigns.json'),
    fetchJson('data/testimonials.json'),
  ]);

  let resolvedCampaigns = {
    ...campaigns,
    sourceLabel: 'ملفات JSON خارجية (Local Data)',
  };

  const mode = config?.dataSource?.mode || 'local_json';
  const sheetUrl = config?.dataSource?.googleSheetCsvUrl?.trim();

  if (mode === 'google_sheet_csv' && sheetUrl) {
    try {
      resolvedCampaigns = await fetchGoogleSheetOverrides(sheetUrl, resolvedCampaigns);
    } catch (err) {
      console.warn('Google Sheet fallback:', err);
      resolvedCampaigns.sourceLabel = 'ملفات JSON محلية (احتياطي بعد تعذر Google Sheets)';
    }
  } else if (mode === 'wp_rest' && config?.dataSource?.wpRestBaseUrl) {
    resolvedCampaigns.sourceLabel = 'WordPress REST API Ready';
  }

  return { config, profile, campaigns: resolvedCampaigns, testimonials };
}

/* ==========================================================================
   Multi-Currency Conversion & Formatting
   ========================================================================== */

export function getCurrencyMeta(code, currenciesMap) {
  const upper = (code || 'EGP').toUpperCase();
  return (
    currenciesMap?.[upper] || {
      code: upper,
      symbol: upper,
      name: upper,
      rateToEgp: 1,
      position: 'after',
    }
  );
}

export function convertAmount(amount, fromCode, toCode, currenciesMap) {
  const num = Number(amount) || 0;
  const from = getCurrencyMeta(fromCode, currenciesMap);
  const to = getCurrencyMeta(toCode === 'ORIGINAL' ? fromCode : toCode, currenciesMap);
  const inEgp = num * (Number(from.rateToEgp) || 1);
  return inEgp / (Number(to.rateToEgp) || 1);
}

export function formatMoney(amount, currencyCode, currenciesMap, decimals = 0) {
  const meta = getCurrencyMeta(currencyCode, currenciesMap);
  const num = Number(amount) || 0;
  const formatted = num.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
  return meta.position === 'before'
    ? `${meta.symbol}${formatted}`
    : `${formatted} ${meta.symbol}`;
}

/**
 * Formats an amount in the active display currency AND preserves its original
 * currency/price tag whenever the campaign was entered in another currency.
 */
export function formatDualMoney(amount, originalCode, displayMode, currenciesMap, decimals = 0) {
  const orig = (originalCode || 'EGP').toUpperCase();
  if (displayMode === 'ORIGINAL') {
    const primary = formatMoney(amount, orig, currenciesMap, decimals);
    const egpVal = convertAmount(amount, orig, 'EGP', currenciesMap);
    const secondary = orig !== 'EGP' ? `≈ ${formatMoney(egpVal, 'EGP', currenciesMap, decimals)}` : '';
    return { primary, secondary, convertedValue: amount };
  }

  const converted = convertAmount(amount, orig, displayMode, currenciesMap);
  const primary = formatMoney(converted, displayMode, currenciesMap, decimals);
  const secondary = orig !== displayMode ? `الأصل: ${formatMoney(amount, orig, currenciesMap, decimals)}` : '';
  return { primary, secondary, convertedValue: converted };
}

export function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function formatCompactNumber(amount) {
  const num = Number(amount) || 0;
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(2)}M`;
  if (num >= 1_000) return `${(num / 1_000).toFixed(1)}K`;
  return Math.round(num).toLocaleString('en-US');
}

export function formatRoas(value) {
  return `${(Number(value) || 0).toFixed(2)}x`;
}

export function formatPercent(value) {
  return `${(Number(value) || 0).toFixed(2)}%`;
}

let toastTimer = null;
export function showToast(message) {
  if (typeof document === 'undefined' || !message) return;
  let toast = document.getElementById('app-toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'app-toast';
    toast.className = 'app-toast';
    toast.setAttribute('role', 'status');
    toast.setAttribute('aria-live', 'polite');
    document.body.appendChild(toast);
  }
  toast.textContent = message;
  toast.classList.add('is-visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.classList.remove('is-visible');
  }, 2800);
}

export async function copyToClipboard(text, successMessage = 'تم النسخ بنجاح') {
  if (typeof navigator === 'undefined' && typeof document === 'undefined') return false;
  try {
    if (navigator?.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      showToast(successMessage);
      return true;
    }
  } catch {
    // Fallback below
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
    showToast(successMessage);
    return true;
  } catch {
    return false;
  }
}
