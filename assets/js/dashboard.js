import {
  convertAmount,
  copyToClipboard,
  escapeHtml,
  formatCompactNumber,
  formatDualMoney,
  formatMoney,
  formatPercent,
  formatRoas,
} from './data-adapter.js';
import {
  drawHeroDeckChart,
  drawPlatformChart,
  drawTrendChart,
} from './charts.js';

const PLATFORM_NAMES = {
  meta: 'Meta Ads',
  tiktok: 'TikTok Ads',
  google: 'Google Ads',
  snapchat: 'Snapchat Ads',
};

export function initDashboard(siteData, getDisplayCurrency) {
  const { campaigns, config } = siteData;
  const currenciesMap = config?.currency?.currencies || {};
  const state = {
    platform: 'all',
    niche: 'all',
    period: 'all',
    activeTab: 'overview',
    sortKey: 'roas',
    sortDir: 'desc',
  };

  const heroCanvas = document.getElementById('hero-deck-canvas');
  const heroTooltip = document.getElementById('hero-deck-tooltip');
  const trendCanvas = document.getElementById('trend-chart-canvas');
  const trendTooltip = document.getElementById('trend-chart-tooltip');
  const platformCanvas = document.getElementById('platform-chart-canvas');
  const platformLegend = document.getElementById('platform-donut-legend');
  const platformTooltip = document.getElementById('platform-chart-tooltip');
  const kpiGrid = document.getElementById('dashboard-kpi-grid');
  const funnelContainer = document.getElementById('dashboard-funnel-steps');
  const tableBodyEl = document.getElementById('ads-manager-tbody');
  const usdRateInput = document.getElementById('live-usd-rate');
  const fxLabel = document.getElementById('live-fx-label');
  const platformSelectEl = document.getElementById('platform-filter-select');
  const copyReportBtn = document.getElementById('copy-report-btn');

  const tabPanels = {
    overview: document.getElementById('tab-panel-overview'),
    table: document.getElementById('tab-panel-table'),
    funnel: document.getElementById('tab-panel-funnel'),
  };

  function getActiveEditableCurrency() {
    const mode = getDisplayCurrency();
    if (mode !== 'EGP' && mode !== 'ORIGINAL' && currenciesMap[mode]) {
      return mode;
    }
    return currenciesMap.USD ? 'USD' : Object.keys(currenciesMap).find((k) => k !== 'EGP') || 'USD';
  }

  function syncFxInput() {
    if (!usdRateInput) return;
    const fxCode = getActiveEditableCurrency();
    const meta = currenciesMap[fxCode];
    if (!meta) return;
    usdRateInput.value = meta.rateToEgp;
    if (fxLabel) {
      fxLabel.textContent = `1 ${meta.symbol} =`;
    }
  }

  if (usdRateInput) {
    syncFxInput();
    usdRateInput.addEventListener('input', () => {
      const fxCode = getActiveEditableCurrency();
      const val = Number(usdRateInput.value);
      if (currenciesMap[fxCode] && val >= 1 && val <= 500) {
        currenciesMap[fxCode].rateToEgp = val;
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

  let latestPayload = null;
  let latestSummaryText = '';

  function redrawCharts(payload) {
    if (!payload) return;
    drawHeroDeckChart(heroCanvas, payload.allConverted, heroTooltip, payload.totalCur, currenciesMap);
    if (state.activeTab === 'overview') {
      drawTrendChart(trendCanvas, trendTooltip, payload.series, payload.totalCur, currenciesMap);
      drawPlatformChart(
        platformCanvas,
        platformLegend,
        platformTooltip,
        payload.platformMap,
        payload.totalCur,
        currenciesMap,
        state.platform,
      );
    }
  }

  function render() {
    const displayMode = getDisplayCurrency();
    const totalCur = resolveTotalCurrency(displayMode);
    syncFxInput();

    const periodRows = applyPeriodSlice(campaigns.monthlySeries || []);
    const rawSeries = periodRows.filter((item) => {
      const matchPlatform = state.platform === 'all' || item.platform === state.platform;
      const matchNiche = state.niche === 'all' || item.niche === state.niche;
      return matchPlatform && matchNiche;
    });

    const series = convertSeries(rawSeries, totalCur);
    const allConverted = convertSeries(campaigns.monthlySeries || [], totalCur);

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

    // Update Hero Command Deck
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

    latestSummaryText = [
      `ملخص نتائج الحملات — ${config?.brand?.name || 'أيمن'}`,
      `المنصة: ${PLATFORM_NAMES[state.platform] || 'كل المنصات'} | العملة: ${totalCur}`,
      `• إجمالي الإنفاق: ${formatMoney(totals.spend, totalCur, currenciesMap)}`,
      `• المبيعات المحققة: ${formatMoney(totals.revenue, totalCur, currenciesMap)}`,
      `• العائد على الإنفاق (ROAS): ${formatRoas(roas)}`,
      `• متوسط تكلفة التحويل (CPA): ${formatMoney(cpa, totalCur, currenciesMap, 1)}`,
      `• إجمالي التحويلات المؤكدة: ${Math.round(totals.conversions).toLocaleString('en-US')}`,
    ].join('\n');

    if (kpiGrid) {
      const kpis = [
        {
          label: 'الإنفاق الموحد',
          value: formatMoney(totals.spend, totalCur, currenciesMap),
          sub: `${series.length} فترات • ${currenciesMap[totalCur]?.code || totalCur}`,
        },
        {
          label: 'المبيعات المحققة',
          value: formatMoney(totals.revenue, totalCur, currenciesMap),
          sub: `${formatCompactNumber(totals.conversions)} تحويل مؤكد`,
        },
        {
          label: 'العائد الإجمالي (ROAS)',
          value: formatRoas(roas),
          sub: `CTR ${formatPercent(ctr)}`,
        },
        {
          label: 'تكلفة النتيجة (CPA)',
          value: formatMoney(cpa, totalCur, currenciesMap, 1),
          sub: `CPC ${formatMoney(cpc, totalCur, currenciesMap, 2)}`,
        },
      ];

      kpiGrid.innerHTML = kpis
        .map(
          (k) => `
          <div class="kpi-card">
            <span class="kpi-title">${k.label}</span>
            <strong class="kpi-number egp-val">${k.value}</strong>
            <span class="kpi-sub">${k.sub}</span>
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

    Object.entries(tabPanels).forEach(([key, panel]) => {
      panel?.classList.toggle('is-active', key === state.activeTab);
    });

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

    latestPayload = { allConverted, series, platformMap, totalCur };
    requestAnimationFrame(() => redrawCharts(latestPayload));
  }

  platformSelectEl?.addEventListener('change', (e) => {
    state.platform = e.target.value;
    render();
  });

  // Click a platform slice legend to toggle filtering directly
  platformLegend?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-filter-platform]');
    if (!btn) return;
    const plat = btn.dataset.filterPlatform;
    state.platform = state.platform === plat ? 'all' : plat;
    if (platformSelectEl) platformSelectEl.value = state.platform;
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
    const btn = e.target.closest('[data-tab]');
    if (!btn) return;
    state.activeTab = btn.dataset.tab;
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

  copyReportBtn?.addEventListener('click', () => {
    if (latestSummaryText) {
      copyToClipboard(latestSummaryText, '✓ تم نسخ ملخص الأرقام جاهزاً للمشاركة');
    }
  });

  if ('ResizeObserver' in window) {
    const ro = new ResizeObserver(() => redrawCharts(latestPayload));
    if (heroCanvas?.parentElement) ro.observe(heroCanvas.parentElement);
    if (trendCanvas?.parentElement) ro.observe(trendCanvas.parentElement);
    if (platformCanvas?.parentElement) ro.observe(platformCanvas.parentElement);
  }

  document.fonts?.ready?.then(() => redrawCharts(latestPayload));
  window.addEventListener('currencychange', render);
  window.addEventListener('themechange', render);

  render();
}
