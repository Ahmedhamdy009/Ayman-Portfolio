/**
 * Optional Google Sheets -> data/campaigns.json Sync Script
 * Usage:
 *   node scripts/sync-sheets.mjs "https://docs.google.com/spreadsheets/d/.../pub?output=csv"
 * Or set dataSource.googleSheetCsvUrl inside data/site-config.json and run:
 *   node scripts/sync-sheets.mjs
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const CONFIG_PATH = path.join(ROOT, 'data', 'site-config.json');
const CAMPAIGNS_PATH = path.join(ROOT, 'data', 'campaigns.json');

function parseCsv(text) {
  const lines = text.trim().split(/\r?\n/).filter(Boolean);
  if (lines.length < 2) return [];
  const split = (line) => {
    const out = [];
    let cur = '';
    let quoted = false;
    for (let i = 0; i < line.length; i += 1) {
      const c = line[i];
      if (c === '"' && line[i + 1] === '"') {
        cur += '"';
        i += 1;
      } else if (c === '"') {
        quoted = !quoted;
      } else if (c === ',' && !quoted) {
        out.push(cur.trim());
        cur = '';
      } else {
        cur += c;
      }
    }
    out.push(cur.trim());
    return out;
  };
  const headers = split(lines[0]);
  return lines.slice(1).map((line) => {
    const vals = split(line);
    const obj = {};
    headers.forEach((h, i) => {
      obj[h] = vals[i] ?? '';
    });
    return obj;
  });
}

async function run() {
  const config = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
  const csvUrl = process.argv[2] || config?.dataSource?.googleSheetCsvUrl;

  if (!csvUrl) {
    console.error('Error: Provide a published Google Sheets CSV URL as argument or in data/site-config.json');
    process.exit(1);
  }

  const res = await fetch(csvUrl);
  if (!res.ok) {
    throw new Error(`Failed to fetch CSV: HTTP ${res.status}`);
  }
  const csvText = await res.text();
  const rows = parseCsv(csvText);

  const series = rows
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

  if (!series.length) {
    throw new Error('No valid rows found. Required CSV columns: month, platform, niche, spend, revenue, clicks, impressions, conversions');
  }

  const campaigns = JSON.parse(fs.readFileSync(CAMPAIGNS_PATH, 'utf8'));
  campaigns.monthlySeries = series;
  campaigns.lastUpdated = new Date().toISOString().slice(0, 10);

  fs.writeFileSync(CAMPAIGNS_PATH, `${JSON.stringify(campaigns, null, 2)}\n`, 'utf8');
  console.log(`Synced ${series.length} rows into data/campaigns.json`);
}

run().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
