import { escapeHtml, formatCurrency, formatRoas } from './data-adapter.js';
import { drawWeeklyCaseChart } from './charts.js';

function renderCaseCard(item, currency) {
  const platforms = (item.platformLabels || []).join(' + ');
  return `
    <article class="case-card">
      <div class="case-top">
        <span class="badge badge-niche">${escapeHtml(item.nicheLabel)}</span>
        <span class="badge badge-roas num">${formatRoas(item.roas)} ROAS</span>
      </div>

      <h3 class="case-title">${escapeHtml(item.title)}</h3>
      <p class="case-summary">${escapeHtml(item.summary)}</p>

      <div class="case-metrics-grid">
        <div class="case-metric">
          <span>الإنفاق</span>
          <strong class="num">${formatCurrency(item.spend, currency)}</strong>
        </div>
        <div class="case-metric">
          <span>المبيعات</span>
          <strong class="num">${formatCurrency(item.revenue, currency)}</strong>
        </div>
        <div class="case-metric">
          <span>CPA / CPL</span>
          <strong class="num">${currency}${Number(item.cpa).toFixed(2)}</strong>
        </div>
      </div>

      <div style="font-size:0.8rem;color:var(--text-muted);">
        المنصات: <span class="ltr-val">${escapeHtml(platforms)}</span>
      </div>

      <div class="case-footer">
        <button class="btn btn-secondary btn-sm" type="button" data-open-modal="${escapeHtml(item.id)}">
          معاينة سريعة
        </button>
        <a class="btn btn-primary btn-sm" href="case-study.html?id=${encodeURIComponent(item.id)}">
          دراسة الحالة كاملة ←
        </a>
      </div>
    </article>
  `;
}

function setupModal(cases, currency) {
  const modal = document.getElementById('case-modal');
  const closeBtn = document.getElementById('modal-close-btn');
  const modalTitle = document.getElementById('modal-case-title');
  const modalBadges = document.getElementById('modal-case-badges');
  const modalBody = document.getElementById('modal-case-body');

  if (!modal) return;

  const closeModal = () => modal.classList.remove('is-open');
  closeBtn?.addEventListener('click', closeModal);
  modal.addEventListener('click', (e) => {
    if (e.target === modal) closeModal();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && modal.classList.contains('is-open')) closeModal();
  });

  document.addEventListener('click', (e) => {
    const trigger = e.target.closest('[data-open-modal]');
    if (!trigger) return;
    const item = cases.find((c) => c.id === trigger.dataset.openModal);
    if (!item) return;

    modalTitle.textContent = item.title;
    modalBadges.innerHTML = `
      <span class="badge badge-niche">${escapeHtml(item.nicheLabel)}</span>
      <span class="badge badge-platform ltr-val">${escapeHtml((item.platformLabels || []).join(' • '))}</span>
      <span class="badge badge-roas num">${formatRoas(item.roas)} ROAS</span>
    `;

    const rowsHtml = (item.beforeAfter || [])
      .map(
        (row) => `
        <tr>
          <td>${escapeHtml(row.metric)}</td>
          <td class="num">${escapeHtml(row.before)}</td>
          <td class="num" style="font-weight:800;">${escapeHtml(row.after)}</td>
          <td class="num delta-positive">${escapeHtml(row.delta)}</td>
        </tr>`,
      )
      .join('');

    modalBody.innerHTML = `
      <p style="color:var(--text-secondary);margin-top:0;"><strong>التحدي:</strong> ${escapeHtml(item.challenge)}</p>
      <p style="color:var(--text-secondary);"><strong>الاستراتيجية:</strong> ${escapeHtml(item.strategy)}</p>
      <table class="before-after-table" style="margin-block:1rem;">
        <thead>
          <tr><th>المؤشر</th><th>قبل</th><th>بعد</th><th>التحسن</th></tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>
      <div style="display:flex;justify-content:flex-end;gap:0.75rem;">
        <a class="btn btn-primary" href="case-study.html?id=${encodeURIComponent(item.id)}">فتح الصفحة الكاملة للدراسة</a>
      </div>
    `;

    modal.classList.add('is-open');
  });
}

export function initFeaturedCases(siteData) {
  const grid = document.getElementById('featured-cases-grid');
  if (!grid) return;
  const currency = siteData.config?.brand?.currencySymbol || '$';
  const cases = siteData.campaigns?.caseStudies || [];
  const featured = cases.filter((c) => c.featured).slice(0, 6);

  grid.innerHTML = featured.map((c) => renderCaseCard(c, currency)).join('');
  setupModal(cases, currency);
}

export function initPortfolioArchive(siteData) {
  const grid = document.getElementById('portfolio-cases-grid');
  const summaryBar = document.getElementById('portfolio-summary-bar');
  if (!grid) return;

  const currency = siteData.config?.brand?.currencySymbol || '$';
  const cases = siteData.campaigns?.caseStudies || [];

  const searchInput = document.getElementById('portfolio-search');
  const platformSelect = document.getElementById('portfolio-platform');
  const nicheSelect = document.getElementById('portfolio-niche');
  const sortSelect = document.getElementById('portfolio-sort');

  function render() {
    const q = (searchInput?.value || '').trim().toLowerCase();
    const plat = platformSelect?.value || 'all';
    const niche = nicheSelect?.value || 'all';
    const sortBy = sortSelect?.value || 'roas';

    const filtered = cases
      .filter((c) => {
        const matchQ =
          !q ||
          c.title.toLowerCase().includes(q) ||
          c.summary.toLowerCase().includes(q) ||
          c.clientType.toLowerCase().includes(q);
        const matchPlat = plat === 'all' || (c.platforms || []).includes(plat);
        const matchNiche = niche === 'all' || c.niche === niche;
        return matchQ && matchPlat && matchNiche;
      })
      .sort((a, b) => (b[sortBy] || 0) - (a[sortBy] || 0));

    const sumSpend = filtered.reduce((s, c) => s + c.spend, 0);
    const sumRev = filtered.reduce((s, c) => s + c.revenue, 0);
    const avgRoas = sumSpend > 0 ? sumRev / sumSpend : 0;

    if (summaryBar) {
      summaryBar.innerHTML = `
        <span>عدد المشاريع المطابقة: <strong class="num">${filtered.length}</strong></span>
        <span>إجمالي الإنفاق: <strong class="num">${formatCurrency(sumSpend, currency)}</strong></span>
        <span>إجمالي المبيعات: <strong class="num">${formatCurrency(sumRev, currency)}</strong></span>
        <span>متوسط العائد: <strong class="num" style="color:var(--color-primary)">${formatRoas(avgRoas)}</strong></span>
      `;
    }

    if (!filtered.length) {
      grid.innerHTML = `<div class="detail-card" style="grid-column:1/-1;text-align:center;">لا توجد مشاريع مطابقة لخيارات البحث الحالية.</div>`;
      return;
    }

    grid.innerHTML = filtered.map((c) => renderCaseCard(c, currency)).join('');
  }

  [searchInput, platformSelect, nicheSelect, sortSelect].forEach((el) => {
    el?.addEventListener('input', render);
    el?.addEventListener('change', render);
  });

  setupModal(cases, currency);
  render();
}

export function initSingleCaseStudy(siteData) {
  const root = document.getElementById('case-study-root');
  if (!root) return;

  const currency = siteData.config?.brand?.currencySymbol || '$';
  const cases = siteData.campaigns?.caseStudies || [];
  const params = new URLSearchParams(window.location.search);
  const id = params.get('id');
  const item = cases.find((c) => c.id === id) || cases[0];

  if (!item) {
    root.innerHTML = '<div class="detail-card">لم يتم العثور على دراسة الحالة المطلوبة.</div>';
    return;
  }

  document.title = `${item.title} | دراسة حالة`;

  const insightsHtml = (item.creativeInsights || [])
    .map((point) => `<li>${escapeHtml(point)}</li>`)
    .join('');

  const beforeAfterHtml = (item.beforeAfter || [])
    .map(
      (row) => `
      <tr>
        <td>${escapeHtml(row.metric)}</td>
        <td class="num">${escapeHtml(row.before)}</td>
        <td class="num" style="font-weight:800;">${escapeHtml(row.after)}</td>
        <td class="num delta-positive">${escapeHtml(row.delta)}</td>
      </tr>`,
    )
    .join('');

  root.innerHTML = `
    <div class="case-hero-card">
      <div style="display:flex;gap:0.6rem;flex-wrap:wrap;margin-bottom:1rem;">
        <span class="badge badge-niche">${escapeHtml(item.nicheLabel)}</span>
        <span class="badge badge-platform ltr-val">${escapeHtml((item.platformLabels || []).join(' • '))}</span>
        <span class="badge badge-platform">المدة: ${escapeHtml(item.duration)}</span>
        <span class="badge badge-roas num">${formatRoas(item.roas)} ROAS</span>
      </div>
      <h1 class="section-title" style="margin-bottom:0.5rem;">${escapeHtml(item.title)}</h1>
      <p class="section-subtitle" style="margin-bottom:1.5rem;">${escapeHtml(item.clientType)}</p>

      <div class="kpi-grid" style="margin-bottom:0;">
        <div class="kpi-card"><span class="kpi-title">الإنفاق</span><strong class="kpi-number num">${formatCurrency(item.spend, currency)}</strong></div>
        <div class="kpi-card"><span class="kpi-title">المبيعات</span><strong class="kpi-number num">${formatCurrency(item.revenue, currency)}</strong></div>
        <div class="kpi-card"><span class="kpi-title">العائد ROAS</span><strong class="kpi-number num" style="color:var(--color-primary)">${formatRoas(item.roas)}</strong></div>
        <div class="kpi-card"><span class="kpi-title">نسبة النقر CTR</span><strong class="kpi-number num">${item.ctr}%</strong></div>
        <div class="kpi-card"><span class="kpi-title">تكلفة النقرة CPC</span><strong class="kpi-number num">${currency}${item.cpc}</strong></div>
        <div class="kpi-card"><span class="kpi-title">تكلفة التحويل CPA</span><strong class="kpi-number num">${currency}${item.cpa}</strong></div>
      </div>
    </div>

    <div class="case-detail-grid">
      <div>
        <div class="detail-card">
          <h2>التحدي قبل استلام الحساب</h2>
          <p style="color:var(--text-secondary);">${escapeHtml(item.challenge)}</p>
        </div>

        <div class="detail-card">
          <h2>الاستراتيجية وهيكل الحملات</h2>
          <p style="color:var(--text-secondary);">${escapeHtml(item.strategy)}</p>
        </div>

        <div class="detail-card">
          <h2>أهم التحسينات الإبداعية والتقنية</h2>
          <ul class="service-list">${insightsHtml}</ul>
        </div>
      </div>

      <div>
        <div class="detail-card">
          <h3>مقارنة الأداء: قبل vs. بعد</h3>
          <table class="before-after-table">
            <thead>
              <tr><th>المؤشر</th><th>قبل</th><th>بعد</th><th>التغيير</th></tr>
            </thead>
            <tbody>${beforeAfterHtml}</tbody>
          </table>
        </div>

        <div class="detail-card">
          <h3>تطور العائد أسبوعاً بأسبوع</h3>
          <div class="chart-canvas-wrap" style="height:240px;">
            <canvas id="case-weekly-canvas"></canvas>
          </div>
        </div>
      </div>
    </div>
  `;

  const weeklyCanvas = document.getElementById('case-weekly-canvas');
  const redraw = () => drawWeeklyCaseChart(weeklyCanvas, item.weeklyTrend || [], currency);
  redraw();
  window.addEventListener('themechange', redraw);
  window.addEventListener('resize', redraw);
}
