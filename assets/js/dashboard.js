import {
  formatCompactNumber,
  formatCurrency,
  formatPercent,
  formatRoas,
} from './data-adapter.js';
import {
  drawHeroSparkChart,
  drawPlatformChart,
  drawTrendChart,
} from './charts.js';

const PLATFORM_NAMES = {
  meta: 'Meta Ads',
  tiktok: 'TikTok Ads',
  google: 'Google Ads',
  snapchat: 'Snapchat Ads',
};

export function initDashboard(siteData) {
  const { campaigns, config } = siteData;
  const currency = config?.brand?.currencySymbol || '$';
  const state = {
    platform: 'all',
    niche: 'all',
  };

  const heroCanvas = document.getElementById('hero-spark-canvas');
  const trendCanvas = document.getElementById('trend-chart-canvas');
  const trendTooltip = document.getElementById('trend-chart-tooltip');
  const platformCanvas = document.getElementById('platform-chart-canvas');
  const platformTooltip = document.getElementById('platform-chart-tooltip');
  const kpiGrid = document.getElementById('dashboard-kpi-grid');
  const funnelContainer = document.getElementById('dashboard-funnel-steps');
  const sourceStatus = document.getElementById('data-source-status');

  if (sourceStatus && campaigns.sourceLabel) {
    sourceStatus.innerHTML = `<span class="status-dot" aria-hidden="true"></span><span>مصدر البيانات: ${campaigns.sourceLabel}</span>`;
  }

  function getFilteredSeries() {
    return (campaigns.monthlySeries || []).filter((item) => {
      const matchPlatform = state.platform === 'all' || item.platform === state.platform;
      const matchNiche = state.niche === 'all' || item.niche === state.niche;
      return matchPlatform && matchNiche;
    });
  }

  function render() {
    const filtered = getFilteredSeries();

    const totals = filtered.reduce(
      (acc, row) => {
        acc.spend += row.spend;
        acc.revenue += row.revenue;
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

    if (kpiGrid) {
      const kpis = [
        { label: 'إجمالي الإنفاق', value: formatCurrency(totals.spend, currency), sub: 'Ad Spend' },
        { label: 'الإيرادات المحققة', value: formatCurrency(totals.revenue, currency), sub: 'Attributed Revenue' },
        { label: 'العائد على الإنفاق', value: formatRoas(roas), sub: 'Blended ROAS' },
        { label: 'نسبة النقر CTR', value: formatPercent(ctr), sub: `${formatCompactNumber(totals.clicks)} نقرة` },
        { label: 'متوسط تكلفة النقرة', value: `${currency}${cpc.toFixed(2)}`, sub: 'Avg. CPC' },
        { label: 'تكلفة التحويل CPA', value: `${currency}${cpa.toFixed(2)}`, sub: `${formatCompactNumber(totals.conversions)} تحويل` },
      ];

      kpiGrid.innerHTML = kpis
        .map(
          (k) => `
          <div class="kpi-card">
            <span class="kpi-title"><span>${k.label}</span></span>
            <strong class="kpi-number num">${k.value}</strong>
            <span class="kpi-sub">${k.sub}</span>
          </div>`,
        )
        .join('');
    }

    if (funnelContainer) {
      const engagedClicks = Math.round(totals.conversions * 2.45);
      const funnelData = [
        { title: 'مرات الظهور', val: formatCompactNumber(totals.impressions), sub: '100% وصول إعلاني', pct: 100 },
        { title: 'النقرات المؤهلة', val: formatCompactNumber(totals.clicks), sub: `CTR ${formatPercent(ctr)}`, pct: Math.min(100, Math.max(18, ctr * 14)) },
        { title: 'إضافة للسلة / تفاعل', val: formatCompactNumber(engagedClicks), sub: 'نية شرائية متقدمة', pct: Math.min(100, Math.max(12, cvr * 9)) },
        { title: 'الطلبات / العملاء', val: formatCompactNumber(totals.conversions), sub: `CVR ${formatPercent(cvr)}`, pct: Math.min(100, Math.max(8, cvr * 6)) },
      ];

      funnelContainer.innerHTML = funnelData
        .map(
          (step) => `
          <div class="funnel-step">
            <span style="font-size:0.8rem;color:var(--text-muted);">${step.title}</span>
            <div style="font-size:1.3rem;font-weight:800;margin-top:0.2rem;" class="num">${step.val}</div>
            <span style="font-size:0.78rem;color:var(--color-primary);font-weight:700;">${step.sub}</span>
            <div class="funnel-bar-track">
              <div class="funnel-bar-fill" style="width:${step.pct}%"></div>
            </div>
          </div>`,
        )
        .join('');
    }

    // Group platform breakdown based on active niche filter
    const nicheMatched = (campaigns.monthlySeries || []).filter(
      (item) => state.niche === 'all' || item.niche === state.niche,
    );
    const platformMap = Object.keys(PLATFORM_NAMES).map((key) => {
      const rows = nicheMatched.filter((r) => r.platform === key);
      return {
        platform: key,
        label: PLATFORM_NAMES[key],
        spend: rows.reduce((s, r) => s + r.spend, 0),
        revenue: rows.reduce((s, r) => s + r.revenue, 0),
      };
    });

    drawHeroSparkChart(heroCanvas, campaigns.monthlySeries || []);
    drawTrendChart(trendCanvas, trendTooltip, filtered, currency);
    drawPlatformChart(platformCanvas, platformTooltip, platformMap, currency);
  }

  // Bind Filter Events
  const pillsContainer = document.getElementById('platform-filter-pills');
  if (pillsContainer) {
    pillsContainer.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-platform]');
      if (!btn) return;
      state.platform = btn.dataset.platform;
      pillsContainer.querySelectorAll('.filter-pill').forEach((el) => {
        el.classList.toggle('is-active', el === btn);
      });
      render();
    });
  }

  const nicheSelect = document.getElementById('niche-filter-select');
  if (nicheSelect) {
    nicheSelect.addEventListener('change', (e) => {
      state.niche = e.target.value;
      render();
    });
  }

  // Re-render smoothly on theme switch or viewport resize
  window.addEventListener('themechange', render);
  window.addEventListener('resize', render);

  render();
}
