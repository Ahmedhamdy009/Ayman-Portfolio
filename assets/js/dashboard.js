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

function buildSparklineSvg(values = [], strokeColor = 'var(--color-primary-bright)') {
  if (!values.length) return '';
  const ptsSource = values.length === 1 ? [values[0], values[0]] : values;
  const min = Math.min(...ptsSource);
  const max = Math.max(...ptsSource);
  const range = max - min || 1;
  const w = 60;
  const h = 20;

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
    period: 'all',
    viewMode: 'charts',
    sortKey: 'roas',
    sortDir: 'desc',
  };

  const trendCanvas = document.getElementById('trend-chart-canvas');
  const trendTooltip = document.getElementById('trend-chart-tooltip');
  const platformCanvas = document.getElementById('platform-chart-canvas');
  const platformLegend = document.getElementById('platform-donut-legend');
  const platformTooltip = document.getElementById('platform-chart-tooltip');
  const kpiGrid = document.getElementById('dashboard-kpi-grid');
  const funnelContainer = document.getElementById('dashboard-funnel-steps');
  const chartsViewEl = document.getElementById('dashboard-charts-view');
  const tableViewEl = document.getElementById('dashboard-table-view');
  const tableBodyEl = document.getElementById('ads-manager-tbody');
  const usdRateInput = document.getElementById('live-usd-rate');

  if (usdRateInput && currenciesMap.USD) {
    usdRateInput.value = currenciesMap.USD.rateToEgp;
    usdRateInput.addEventListener('input', () => {
      const val = Number(usdRateInput.value);
      if (val >= 10 && val <= 200) {
        currenciesMap.USD.rateToEgp = val;
        window.dispatchEvent(new CustomEvent('currencychange', { detail: { currency: getDisplayCurrency() } }));
      }
    });
  }

  function resolveTotalCurrency(mode) {
    return mode === 'ORIGINAL' ? (config?.currency?.primary || 'EGP') : mode;
  }

  function applyPeriodSlice(rows) {
    if (state.period === 'last6') return rows.slice(-6);
    if (state.period === 'q4') return rows.slice(-3);
    return rows;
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

    const periodRows = applyPeriodSlice(campaigns.monthlySeries || []);
    const rawSeries = periodRows.filter((item) => {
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
    const cpc = totals.clicks > 0 ? totals.spend / totals.clicks : 0;
    const cpa = totals.conversions > 0 ? totals.spend / totals.conversions : 0;
    const cvr = totals.clicks > 0 ? (totals.conversions / totals.clicks) * 100 : 0;

    // Update Hero Live Telemetry Widget (Always last 6 months)
    const allConverted = convertSeries(campaigns.monthlySeries || [], totalCur);
    const l6 = allConverted.slice(-6);
    const l6Spend = l6.reduce((s, r) => s + r.convSpend, 0);
    const l6Rev = l6.reduce((s, r) => s + r.convRevenue, 0);
    const l6Roas = l6Spend > 0 ? l6Rev / l6Spend : 0;

    const hSpend = document.getElementById('hero-live-spend');
    const hRev = document.getElementById('hero-live-rev');
    const hRoas = document.getElementById('hero-live-roas');
    if (hSpend) hSpend.textContent = formatMoney(l6Spend, totalCur, currenciesMap);
    if (hRev) hRev.textContent = formatMoney(l6Rev, totalCur, currenciesMap);
    if (hRoas) hRoas.textContent = formatRoas(l6Roas);

    if (kpiGrid) {
      const spendSpark = series.map((s) => s.convSpend);
      const revSpark = series.map((s) => s.convRevenue);
      const roasSpark = series.map((s) => (s.convSpend > 0 ? s.convRevenue / s.convSpend : 0));
      const cpaSpark = series.map((s) => (s.conversions > 0 ? s.convSpend / s.conversions : 0));
      const ctrSpark = series.map((s) => (s.impressions > 0 ? (s.clicks / s.impressions) * 100 : 0));
      const convSpark = series.map((s) => s.conversions);

      const kpis = [
        {
          label: 'الإنفاق الموحد',
          value: formatMoney(totals.spend, totalCur, currenciesMap),
          chip: currenciesMap[totalCur]?.code || totalCur,
          sub: 'Ad Spend',
          spark: buildSparklineSvg(spendSpark, 'var(--color-secondary)'),
        },
        {
          label: 'المبيعات المحققة',
          value: formatMoney(totals.revenue, totalCur, currenciesMap),
          chip: '+تحصيل',
          sub: 'Revenue',
          spark: buildSparklineSvg(revSpark, 'var(--color-primary-bright)'),
        },
        {
          label: 'العائد ROAS',
          value: formatRoas(roas),
          chip: 'Blended',
          sub: 'متوسط القنوات',
          spark: buildSparklineSvg(roasSpark, 'var(--color-copper)'),
        },
        {
          label: 'تكلفة النتيجة CPA',
          value: formatMoney(cpa, totalCur, currenciesMap, 1),
          chip: 'محسّن',
          sub: 'Cost / Action',
          spark: buildSparklineSvg(cpaSpark, 'var(--color-primary-bright)'),
        },
        {
          label: 'نسبة النقر CTR',
          value: formatPercent(ctr),
          chip: 'Click Rate',
          sub: `CPC ${formatMoney(cpc, totalCur, currenciesMap, 2)}`,
          spark: buildSparklineSvg(ctrSpark, 'var(--color-secondary)'),
        },
        {
          label: 'التحويلات المؤكدة',
          value: formatCompactNumber(totals.conversions),
          chip: `CVR ${formatPercent(cvr)}`,
          sub: 'Orders / Leads',
          spark: buildSparklineSvg(convSpark, 'var(--color-primary-bright)'),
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

    if (funnelContainer) {
      const engaged = Math.round(totals.conversions * 2.4);
      const funnelData = [
        { title: 'مرات الظهور', val: formatCompactNumber(totals.impressions), sub: '100% وصول إعلاني', pct: 100 },
        { title: 'النقرات المؤهلة', val: formatCompactNumber(totals.clicks), sub: `CTR ${formatPercent(ctr)}`, pct: Math.min(100, Math.max(18, ctr * 14)) },
        { title: 'إضافة للسلة / تفاعل', val: formatCompactNumber(engaged), sub: 'نية شرائية قوية', pct: Math.min(100, Math.max(14, cvr * 8)) },
        { title: 'الأوردرات / العملاء', val: formatCompactNumber(totals.conversions), sub: `CVR ${formatPercent(cvr)}`, pct: Math.min(100, Math.max(8, cvr * 5.5)) },
      ];

      funnelContainer.innerHTML = funnelData
        .map(
          (step) => `
          <div class="funnel-step">
            <span style="font-size:0.78rem;color:var(--text-muted);">${step.title}</span>
            <div style="font-size:1.25rem;font-weight:900;margin-top:0.2rem;" class="num">${step.val}</div>
            <span style="font-size:0.76rem;color:var(--color-primary-bright);font-weight:700;">${step.sub}</span>
            <div class="funnel-bar-track">
              <div class="funnel-bar-fill" style="width:${step.pct}%"></div>
            </div>
          </div>`,
        )
        .join('');
    }

    if (tableBodyEl) {
      const matchedCases = (campaigns.caseStudies || [])
        .filter((c) => {
          const matchPlat = state.platform === 'all' || (c.platforms || []).includes(state.platform);
          const matchNiche = state.niche === 'all' || c.niche === state.niche;
          return matchPlat && matchNiche;
        })
        .sort((a, b) => {
          const factor = state.sortDir === 'asc' ? 1 : -1;
          if (state.sortKey === 'roas' || state.sortKey === 'ctr') {
            return (a[state.sortKey] - b[state.sortKey]) * factor;
          }
          const va = convertAmount(a[state.sortKey], a.currency || 'EGP', totalCur, currenciesMap);
          const vb = convertAmount(b[state.sortKey], b.currency || 'EGP', totalCur, currenciesMap);
          return (va - vb) * factor;
        });

      tableBodyEl.innerHTML = matchedCases
        .map((c) => {
          const origCur = c.currency || 'EGP';
          const spendDual = formatDualMoney(c.spend, origCur, displayMode, currenciesMap);
          const revDual = formatDualMoney(c.revenue, origCur, displayMode, currenciesMap);
          const cpaDual = formatDualMoney(c.cpa, origCur, displayMode, currenciesMap, 1);

          return `
            <tr data-open-drawer="${escapeHtml(c.id)}">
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
                <div class="egp-val" style="font-weight:800;color:var(--color-primary-bright);">${revDual.primary}</div>
                ${revDual.secondary ? `<div style="font-size:0.72rem;color:var(--color-copper);font-weight:700;">${revDual.secondary}</div>` : ''}
              </td>
              <td class="num">${c.ctr}%</td>
              <td class="egp-val">${cpaDual.primary}</td>
              <td><span class="badge badge-roas num">${formatRoas(c.roas)}</span></td>
              <td><button type="button" class="btn btn-secondary btn-sm" data-open-drawer="${escapeHtml(c.id)}">فحص</button></td>
            </tr>`;
        })
        .join('');
    }

    if (chartsViewEl && tableViewEl) {
      chartsViewEl.style.display = state.viewMode === 'charts' ? 'grid' : 'none';
      tableViewEl.style.display = state.viewMode === 'table' ? 'block' : 'none';
    }

    const nicheMatched = convertSeries(
      periodRows.filter((item) => state.niche === 'all' || item.niche === state.niche),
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
      drawPlatformChart(platformCanvas, platformLegend, platformTooltip, platformMap, totalCur, currenciesMap);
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

  document.getElementById('period-filter-select')?.addEventListener('change', (e) => {
    state.period = e.target.value;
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

  document.querySelectorAll('.sort-th-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.dataset.sort;
      if (state.sortKey === key) {
        state.sortDir = state.sortDir === 'desc' ? 'asc' : 'desc';
      } else {
        state.sortKey = key;
        state.sortDir = 'desc';
      }
      document.querySelectorAll('.sort-th-btn').forEach((b) => b.classList.remove('is-sorted'));
      btn.classList.add('is-sorted');
      render();
    });
  });

  window.addEventListener('currencychange', render);
  window.addEventListener('themechange', render);
  window.addEventListener('resize', render);

  render();
}
