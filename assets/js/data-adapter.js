/**
 * Unified Data Adapter & Formatting Helpers
 * Supports:
 * 1) local_json (default external data/*.json)
 * 2) google_sheet_csv (optional published Google Sheet CSV with automatic fallback)
 * 3) wp_rest (ready for WordPress REST API migration)
 */

const BASE_PATH = (() => {
  // Works cleanly whether hosted at root or inside a subfolder / GitHub Pages / WP theme
  const scriptUrl = import.meta.url;
  return new URL('../../', scriptUrl).href;
})();

async function fetchJson(relativePath) {
  const url = new URL(relativePath, BASE_PATH).href;
  const res = await fetch(url, { cache: 'no-store' });
  if (!res.ok) {
    throw new Error(`Failed to load ${relativePath} (${res.status})`);
  }
  return res.json();
}

function parseCsvRows(csvText) {
  const lines = csvText
    .trim()
    .split(/\r?\n/)
    .filter(Boolean);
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

async function fetchGoogleSheetCampaignOverrides(csvUrl, fallbackCampaigns) {
  const res = await fetch(csvUrl, { cache: 'no-store' });
  if (!res.ok) throw new Error(`Google Sheet CSV error (${res.status})`);
  const text = await res.text();
  const rows = parseCsvRows(text);
  if (!rows.length) return fallbackCampaigns;

  // Map standardized Google Sheet rows into monthlySeries if columns match
  const mappedSeries = rows
    .filter((r) => r.month && r.spend && r.revenue)
    .map((r) => ({
      month: r.month,
      platform: (r.platform || 'meta').toLowerCase(),
      niche: (r.niche || 'ecommerce').toLowerCase(),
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
      resolvedCampaigns = await fetchGoogleSheetCampaignOverrides(sheetUrl, resolvedCampaigns);
    } catch (err) {
      console.warn('Google Sheet fallback to local JSON:', err);
      resolvedCampaigns.sourceLabel = 'ملفات JSON محلية (احتياطي بعد تعذر Google Sheets)';
    }
  } else if (mode === 'wp_rest' && config?.dataSource?.wpRestBaseUrl) {
    resolvedCampaigns.sourceLabel = 'WordPress REST API Ready';
  }

  return {
    config,
    profile,
    campaigns: resolvedCampaigns,
    testimonials,
  };
}

export function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function formatCurrency(amount, symbol = '$') {
  const num = Number(amount) || 0;
  return `${symbol}${Math.round(num).toLocaleString('en-US')}`;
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
