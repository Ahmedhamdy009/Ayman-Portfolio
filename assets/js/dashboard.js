import {
  convertAmount,
  escapeHtml,
  formatCompactNumber,
  formatDualMoney,
  formatMoney,
  formatPercent,
  formatRoas,
} from './data-adapter.js';
import {
  drawPlatformChart,
  drawTrendChart,
} from './charts.js';

const PLATFORM_NAMES = {
  meta: 'Meta Ads',
  tiktok: 'TikTok Ads',
  google: 'Google Ads',
  snapchat: 'Snapchat Ads',
};

function buildSparklineSvg(values = [], strokeColor = 'var(--color-primary)') {
  if (!values.length) return '';
  const ptsSource = values.length === 1 ? [values[0], values[0]] : values;
  const min = Math.min(...ptsSource);
  const max = Math.max(...ptsSource);
  const range = max - min || 1;
  const w = 72;
  const h = 22;

  const coords = ptsSource.map((v, i) => {
    const x = (i / (ptsSource.length - 1)) * w;
    const y = h - 3 - ((v - min) / range) * (h - 6);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });

  return `
    <svg class="kpi-spark-svg" viewBox="0 0 ${w} ${h}" aria-hidden="true">
      <polyline fill="none" stroke="${strokeColor}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" points="${coords.join(' ')}" />
    </svg>
  `;
}

export function initDashboard(siteData, getDisplayCurrency) {
  const { campaigns, config } = siteData;
  const currenciesMap = config?.currency?.currencies || {};
  const state = {
    platform: 'all',
    niche: 'all',
    viewMode: 'charts',
  };

  const trendCanvas = document.getElementById('trend-chart-canvas');
  const trendTooltip = document.getElementById('trend-chart-tooltip');
  const platformCanvas = document.getElementById('platform-chart-canvas');
  const platformTooltip = document.getElementById('platform-chart-tooltip');
  const kpiGrid = document.getElementById('dashboard-kpi-grid');
  const chartsViewEl = document.getElementById('dashboard-charts-view');
  const tableViewEl = document.getElementById('dashboard-table-view');
  const tableBodyEl = document.getElementById('ads-manager-tbody');

  function resolveTotalCurrency(mode) {
    return mode === 'ORIGINAL' ? (config?.currency?.primary || 'EGP') : mode;
  }

  function convertSeries(rows, targetCur) {
    return rows.map((row) => ({
      ...row,
      convSpend: convertAmount(row.spend, row.currency || 'EGP', targetCur, currenciesMap),
      convRevenue: convertAmount(row.revenue, row.currency || 'EGP', targetCur, currenciesMap),
    }));
  }

  function render() {
    const displayMode = getDisplayCurrency();
    const totalCur = resolveTotalCurrency(displayMode);

    const rawSeries = (campaigns.monthlySeries || []).filter((item) => {
      const matchPlatform = state.platform === 'all' || item.platform === state.platform;
      const matchNiche = state.niche === 'all' || item.niche === state.niche;
      return matchPlatform && matchNiche;
    });

    const series = convertSeries(rawSeries, totalCur);

    const totals = series.reduce(
      (acc, row) => {
        acc.spend += row.convSpend;
        acc.revenue += row.convRevenue;
        acc.clicks += row.clicks;
        acc.impressions += row.impressions;
        acc.conversions += row.conversions;
        return acc;
      },
      { spend: 0, revenue: 0, clicks: 0, impressions: 0, conversions: 0 },
    );

    const roas = totals.spend > 0 ? totals.revenue / totals.spend : 0;
    const ctr = totals.impressions > 0 ? (totals.clicks / totals.impressions) * 100 : 0;
    const cpa = totals.conversions > 0 ? totals.spend / totals.conversions : 0;

    if (kpiGrid) {
      const spendSpark = series.map((s) => s.convSpend);
      const revSpark = series.map((s) => s.convRevenue);
      const roasSpark = series.map((s) => (s.convSpend > 0 ? s.convRevenue / s.convSpend : 0));
      const cpaSpark = series.map((s) => (s.conversions > 0 ? s.convSpend / s.conversions : 0));

      const kpis = [
        {
          label: 'الإنفاق الإعلاني الموحد',
          value: formatMoney(totals.spend, totalCur, currenciesMap),
          chip: currenciesMap[totalCur]?.code || totalCur,
          sub: `${series.length} فترات نشطة`,
          spark: buildSparklineSvg(spendSpark, 'var(--color-secondary)'),
        },
        {
          label: 'المبيعات / العائد المحقق',
          value: formatMoney(totals.revenue, totalCur, currenciesMap),
          chip: '+تحصيل مؤكد',
          sub: `${formatCompactNumber(totals.conversions)} أوردر/عميل`,
          spark: buildSparklineSvg(revSpark, 'var(--color-primary)'),
        },
        {
          label: 'متوسط العائد (ROAS)',
          value: formatRoas(roas),
          chip: 'عائد صافي',
          sub: 'متوسط كافة القنوات',
          spark: buildSparklineSvg(roasSpark, 'var(--color-copper)'),
        },
        {
          label: 'متوسط تكلفة النتيجة (CPA)',
          value: formatMoney(cpa, totalCur, currenciesMap, 1),
          chip: `CTR ${formatPercent(ctr)}`,
          sub: `${formatCompactNumber(totals.clicks)} نقرة مؤهلة`,
          spark: buildSparklineSvg(cpaSpark, 'var(--color-primary)'),
        },
      ];

      kpiGrid.innerHTML = kpis
        .map(
          (k) => `
          <div class="kpi-card spotlight-card">
            <div class="kpi-head-row">
              <span class="kpi-title">${k.label}</span>
              <span class="kpi-delta-chip">${k.chip}</span>
            </div>
            <strong class="kpi-number egp-val">${k.value}</strong>
            <div class="kpi-spark-row">
              <span class="kpi-sub">${k.sub}</span>
              ${k.spark}
            </div>
          </div>`,
        )
        .join('');
    }

    if (tableBodyEl) {
      const matchedCases = (campaigns.caseStudies || []).filter((c) => {
        const matchPlat = state.platform === 'all' || (c.platforms || []).includes(state.platform);
        const matchNiche = state.niche === 'all' || c.niche === state.niche;
        return matchPlat && matchNiche;
      });

      tableBodyEl.innerHTML = matchedCases
        .map((c) => {
          const origCur = c.currency || 'EGP';
          const spendDual = formatDualMoney(c.spend, origCur, displayMode, currenciesMap);
          const revDual = formatDualMoney(c.revenue, origCur, displayMode, currenciesMap);
          const cpaDual = formatDualMoney(c.cpa, origCur, displayMode, currenciesMap, 1);

          return `
            <tr data-open-drawer="${escapeHtml(c.id)}" title="اضغط لفتح الفحص التفصيلي للحملة">
              <td>
                <div style="font-weight:800;">${escapeHtml(c.title)}</div>
                <div style="font-size:0.74rem;color:var(--text-muted);">${escapeHtml(c.clientType)}</div>
              </td>
              <td><span class="delivery-pill"><span class="delivery-dot"></span>${escapeHtml(c.status || 'Active')}</span></td>
              <td class="ltr-val" style="font-weight:700;">${escapeHtml((c.platformLabels || []).join(' + '))}</td>
              <td>
                <div class="egp-val" style="font-weight:800;">${spendDual.primary}</div>
                ${spendDual.secondary ? `<div style="font-size:0.72rem;color:var(--color-copper);font-weight:700;">${spendDual.secondary}</div>` : ''}
              </td>
              <td>
                <div class="egp-val" style="font-weight:800;color:var(--color-primary);">${revDual.primary}</div>
                ${revDual.secondary ? `<div style="font-size:0.72rem;color:var(--color-copper);font-weight:700;">${revDual.secondary}</div>` : ''}
              </td>
              <td class="num">${c.ctr}%</td>
              <td class="egp-val">${cpaDual.primary}</td>
              <td><span class="badge badge-roas num">${formatRoas(c.roas)}</span></td>
            </tr>`;
        })
        .join('');
    }

    if (chartsViewEl && tableViewEl) {
      chartsViewEl.style.display = state.viewMode === 'charts' ? 'grid' : 'none';
      tableViewEl.style.display = state.viewMode === 'table' ? 'block' : 'none';
    }

    const nicheMatched = convertSeries(
      (campaigns.monthlySeries || []).filter((item) => state.niche === 'all' || item.niche === state.niche),
      totalCur,
    );
    const platformMap = Object.keys(PLATFORM_NAMES).map((key) => {
      const rows = nicheMatched.filter((r) => r.platform === key);
      return {
        platform: key,
        label: PLATFORM_NAMES[key],
        spend: rows.reduce((s, r) => s + r.convSpend, 0),
        revenue: rows.reduce((s, r) => s + r.convRevenue, 0),
      };
    });

    if (state.viewMode === 'charts') {
      drawTrendChart(trendCanvas, trendTooltip, series, totalCur, currenciesMap);
      drawPlatformChart(platformCanvas, platformTooltip, platformMap, totalCur, currenciesMap);
    }
  }

  document.getElementById('platform-filter-pills')?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-platform]');
    if (!btn) return;
    state.platform = btn.dataset.platform;
    document.querySelectorAll('#platform-filter-pills .platform-pill-btn').forEach((el) => {
      el.classList.toggle('is-active', el === btn);
    });
    render();
  });

  document.getElementById('niche-filter-select')?.addEventListener('change', (e) => {
    state.niche = e.target.value;
    render();
  });

  document.getElementById('dashboard-view-switch')?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-view]');
    if (!btn) return;
    state.viewMode = btn.dataset.view;
    document.querySelectorAll('#dashboard-view-switch .view-mode-btn').forEach((el) => {
      el.classList.toggle('is-active', el === btn);
    });
    render();
  });

  window.addEventListener('currencychange', render);
  window.addEventListener('themechange', render);
  window.addEventListener('resize', render);

  render();
}
