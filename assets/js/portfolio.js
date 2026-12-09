import {
  convertAmount,
  escapeHtml,
  formatDualMoney,
  formatMoney,
  formatRoas,
} from './data-adapter.js';
import { drawWeeklyCaseChart } from './charts.js';

function renderCaseCard(item, displayMode, currenciesMap) {
  const origCur = item.currency || 'EGP';
  const platforms = (item.platformLabels || []).join(' + ');

  const spendAfter = formatDualMoney(item.spend, origCur, displayMode, currenciesMap);
  const revAfter = formatDualMoney(item.revenue, origCur, displayMode, currenciesMap);
  const cpaAfter = formatDualMoney(item.cpa, origCur, displayMode, currenciesMap, 1);

  const bm = item.beforeMetrics || {};
  const spendBefore = formatDualMoney(bm.spend ?? item.spend * 0.4, origCur, displayMode, currenciesMap);
  const cpaBefore = formatDualMoney(bm.cpa ?? item.cpa * 2, origCur, displayMode, currenciesMap, 1);

  const origBadge = origCur !== 'EGP'
    ? `<span class="badge badge-currency ltr-val">عملة الحساب: ${origCur}</span>`
    : '';

  return `
    <article class="case-card" data-case-id="${escapeHtml(item.id)}">
      <div class="case-top">
        <div style="display:flex;gap:0.4rem;flex-wrap:wrap;">
          <span class="badge badge-niche">${escapeHtml(item.nicheLabel)}</span>
          ${origBadge}
        </div>
        <span class="badge badge-roas num" data-role="roas-badge">${formatRoas(item.roas)} ROAS</span>
      </div>

      <h3 class="case-title">${escapeHtml(item.title)}</h3>
      <p class="case-summary">${escapeHtml(item.summary)}</p>

      <!-- Interactive Before / After X-Ray Toggle -->
      <div class="xray-switch" role="group" aria-label="مقارنة قبل وبعد">
        <button type="button" class="xray-btn is-active" data-xray="${escapeHtml(item.id)}" data-mode="after">بعد التحسين</button>
        <button type="button" class="xray-btn" data-xray="${escapeHtml(item.id)}" data-mode="before">قبل استلام الحساب</button>
      </div>

      <div class="case-metrics-grid" data-metrics-box="${escapeHtml(item.id)}">
        <div class="case-metric">
          <span>الإنفاق</span>
          <strong class="egp-val" data-m="spend"
            data-after="${escapeHtml(spendAfter.primary)}"
            data-before="${escapeHtml(spendBefore.primary)}">${spendAfter.primary}</strong>
        </div>
        <div class="case-metric">
          <span>المبيعات/القيمة</span>
          <strong class="egp-val" data-m="rev"
            data-after="${escapeHtml(revAfter.primary)}"
            data-before="${escapeHtml(formatDualMoney(bm.revenue ?? item.revenue * 0.25, origCur, displayMode, currenciesMap).primary)}">${revAfter.primary}</strong>
        </div>
        <div class="case-metric">
          <span>تكلفة النتيجة</span>
          <strong class="egp-val" data-m="cpa"
            data-after="${escapeHtml(cpaAfter.primary)}"
            data-before="${escapeHtml(cpaBefore.primary)}">${cpaAfter.primary}</strong>
        </div>
      </div>

      ${spendAfter.secondary ? `<div class="original-price-note">${escapeHtml(spendAfter.secondary)} • الإيراد ${escapeHtml(revAfter.secondary)}</div>` : ''}

      <div style="font-size:0.78rem;color:var(--text-muted);">
        المنصات: <span class="ltr-val">${escapeHtml(platforms)}</span>
      </div>

      <div class="case-footer">
        <button class="btn btn-secondary btn-sm" type="button" data-open-modal="${escapeHtml(item.id)}">
          فحص سريع X-Ray
        </button>
        <a class="btn btn-primary btn-sm" href="case-study.html?id=${encodeURIComponent(item.id)}">
          الدراسة كاملة ←
        </a>
      </div>
    </article>
  `;
}

function bindXRaySwitches(cases) {
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-xray]');
    if (!btn) return;
    const id = btn.dataset.xray;
    const mode = btn.dataset.mode;
    const card = btn.closest('.case-card');
    if (!card) return;

    card.querySelectorAll('[data-xray]').forEach((b) => {
      b.classList.toggle('is-active', b === btn);
    });

    const box = card.querySelector(`[data-metrics-box="${id}"]`);
    box?.classList.toggle('is-before-state', mode === 'before');

    box?.querySelectorAll('[data-m]').forEach((el) => {
      el.textContent = mode === 'before' ? el.dataset.before : el.dataset.after;
    });

    const item = cases.find((c) => c.id === id);
    const badge = card.querySelector('[data-role="roas-badge"]');
    if (item && badge) {
      const r = mode === 'before' ? (item.beforeMetrics?.roas || 2.0) : item.roas;
      badge.textContent = `${formatRoas(r)} ROAS`;
      badge.style.color = mode === 'before' ? 'var(--color-danger)' : 'var(--color-primary)';
      badge.style.background = mode === 'before' ? 'var(--color-danger-soft)' : 'var(--color-primary-soft)';
    }
  });
}

function setupModal(cases, getDisplayCurrency, currenciesMap) {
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

    const displayMode = getDisplayCurrency();
    const origCur = item.currency || 'EGP';
    const spendDual = formatDualMoney(item.spend, origCur, displayMode, currenciesMap);
    const revDual = formatDualMoney(item.revenue, origCur, displayMode, currenciesMap);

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
          <td class="egp-val">${escapeHtml(row.before)}</td>
          <td class="egp-val" style="font-weight:800;">${escapeHtml(row.after)}</td>
          <td class="num delta-positive">${escapeHtml(row.delta)}</td>
        </tr>`,
      )
      .join('');

    modalBody.innerHTML = `
      <div style="display:flex;gap:1rem;flex-wrap:wrap;margin-bottom:1rem;">
        <div class="mini-kpi" style="flex:1;">
          <span class="mini-kpi-label">الإنفاق</span>
          <strong class="egp-val">${spendDual.primary}</strong>
          ${spendDual.secondary ? `<span class="mini-kpi-delta" style="color:var(--color-amber)">${spendDual.secondary}</span>` : ''}
        </div>
        <div class="mini-kpi" style="flex:1;">
          <span class="mini-kpi-label">المبيعات المحققة</span>
          <strong class="egp-val">${revDual.primary}</strong>
          ${revDual.secondary ? `<span class="mini-kpi-delta" style="color:var(--color-amber)">${revDual.secondary}</span>` : ''}
        </div>
      </div>
      <p style="color:var(--text-secondary);margin-top:0;"><strong>المشكلة في مصر:</strong> ${escapeHtml(item.challenge)}</p>
      <p style="color:var(--text-secondary);"><strong>خطة الحل:</strong> ${escapeHtml(item.strategy)}</p>
      <table class="before-after-table" style="margin-block:1rem;">
        <thead><tr><th>المؤشر</th><th>قبل</th><th>بعد</th><th>التحسن</th></tr></thead>
        <tbody>${rowsHtml}</tbody>
      </table>
      <div style="display:flex;justify-content:flex-end;">
        <a class="btn btn-primary" href="case-study.html?id=${encodeURIComponent(item.id)}">فتح دراسة الحالة كاملة</a>
      </div>
    `;

    modal.classList.add('is-open');
  });
}

export function initFeaturedCases(siteData, getDisplayCurrency) {
  const grid = document.getElementById('featured-cases-grid');
  if (!grid) return;
  const currenciesMap = siteData.config?.currency?.currencies || {};
  const cases = siteData.campaigns?.caseStudies || [];
  const featured = cases.filter((c) => c.featured).slice(0, 6);

  const render = () => {
    const displayMode = getDisplayCurrency();
    grid.innerHTML = featured.map((c) => renderCaseCard(c, displayMode, currenciesMap)).join('');
  };

  bindXRaySwitches(cases);
  setupModal(cases, getDisplayCurrency, currenciesMap);
  window.addEventListener('currencychange', render);
  render();
}

export function initPortfolioArchive(siteData, getDisplayCurrency) {
  const grid = document.getElementById('portfolio-cases-grid');
  const summaryBar = document.getElementById('portfolio-summary-bar');
  if (!grid) return;

  const currenciesMap = siteData.config?.currency?.currencies || {};
  const cases = siteData.campaigns?.caseStudies || [];
  const searchInput = document.getElementById('portfolio-search');
  const platformSelect = document.getElementById('portfolio-platform');
  const nicheSelect = document.getElementById('portfolio-niche');
  const sortSelect = document.getElementById('portfolio-sort');

  function render() {
    const displayMode = getDisplayCurrency();
    const totalCur = displayMode === 'ORIGINAL' ? (siteData.config?.currency?.primary || 'EGP') : displayMode;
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
      .sort((a, b) => {
        if (sortBy === 'roas') return b.roas - a.roas;
        const valA = convertAmount(a[sortBy], a.currency || 'EGP', totalCur, currenciesMap);
        const valB = convertAmount(b[sortBy], b.currency || 'EGP', totalCur, currenciesMap);
        return valB - valA;
      });

    const sumSpend = filtered.reduce((s, c) => s + convertAmount(c.spend, c.currency || 'EGP', totalCur, currenciesMap), 0);
    const sumRev = filtered.reduce((s, c) => s + convertAmount(c.revenue, c.currency || 'EGP', totalCur, currenciesMap), 0);
    const avgRoas = sumSpend > 0 ? sumRev / sumSpend : 0;

    if (summaryBar) {
      summaryBar.innerHTML = `
        <span>المشاريع: <strong class="num">${filtered.length}</strong></span>
        <span>الإنفاق الموحد: <strong class="egp-val">${formatMoney(sumSpend, totalCur, currenciesMap)}</strong></span>
        <span>المبيعات الموحدة: <strong class="egp-val">${formatMoney(sumRev, totalCur, currenciesMap)}</strong></span>
        <span>متوسط العائد: <strong class="num" style="color:var(--color-primary)">${formatRoas(avgRoas)}</strong></span>
      `;
    }

    if (!filtered.length) {
      grid.innerHTML = `<div class="detail-card" style="grid-column:1/-1;text-align:center;">لا توجد مشاريع مطابقة لخيارات البحث الحالية.</div>`;
      return;
    }

    grid.innerHTML = filtered.map((c) => renderCaseCard(c, displayMode, currenciesMap)).join('');
  }

  [searchInput, platformSelect, nicheSelect, sortSelect].forEach((el) => {
    el?.addEventListener('input', render);
    el?.addEventListener('change', render);
  });

  bindXRaySwitches(cases);
  setupModal(cases, getDisplayCurrency, currenciesMap);
  window.addEventListener('currencychange', render);
  render();
}

export function initSingleCaseStudy(siteData, getDisplayCurrency) {
  const root = document.getElementById('case-study-root');
  if (!root) return;

  const currenciesMap = siteData.config?.currency?.currencies || {};
  const cases = siteData.campaigns?.caseStudies || [];
  const params = new URLSearchParams(window.location.search);
  const id = params.get('id');
  const item = cases.find((c) => c.id === id) || cases[0];

  if (!item) {
    root.innerHTML = '<div class="detail-card">لم يتم العثور على دراسة الحالة المطلوبة.</div>';
    return;
  }

  document.title = `${item.title} | دراسة حالة`;

  function render() {
    const displayMode = getDisplayCurrency();
    const origCur = item.currency || 'EGP';
    const spendDual = formatDualMoney(item.spend, origCur, displayMode, currenciesMap);
    const revDual = formatDualMoney(item.revenue, origCur, displayMode, currenciesMap);
    const cpcDual = formatDualMoney(item.cpc, origCur, displayMode, currenciesMap, 2);
    const cpaDual = formatDualMoney(item.cpa, origCur, displayMode, currenciesMap, 1);

    const insightsHtml = (item.creativeInsights || []).map((p) => `<li>${escapeHtml(p)}</li>`).join('');
    const beforeAfterHtml = (item.beforeAfter || [])
      .map(
        (row) => `
        <tr>
          <td>${escapeHtml(row.metric)}</td>
          <td class="egp-val">${escapeHtml(row.before)}</td>
          <td class="egp-val" style="font-weight:800;">${escapeHtml(row.after)}</td>
          <td class="num delta-positive">${escapeHtml(row.delta)}</td>
        </tr>`,
      )
      .join('');

    root.innerHTML = `
      <div class="case-hero-card">
        <div style="display:flex;gap:0.6rem;flex-wrap:wrap;margin-bottom:1rem;">
          <span class="badge badge-niche">${escapeHtml(item.nicheLabel)}</span>
          <span class="badge badge-platform ltr-val">${escapeHtml((item.platformLabels || []).join(' • '))}</span>
          <span class="badge badge-currency ltr-val">العملة الأصلية: ${escapeHtml(origCur)}</span>
          <span class="badge badge-roas num">${formatRoas(item.roas)} ROAS</span>
        </div>
        <h1 class="section-title" style="margin-bottom:0.5rem;">${escapeHtml(item.title)}</h1>
        <p class="section-subtitle" style="margin-bottom:1.5rem;">${escapeHtml(item.clientType)}</p>

        <div class="kpi-grid" style="margin-bottom:0;">
          <div class="kpi-card">
            <span class="kpi-title">الإنفاق</span>
            <strong class="kpi-number egp-val">${spendDual.primary}</strong>
            ${spendDual.secondary ? `<span class="kpi-sub" style="color:var(--color-amber)">${spendDual.secondary}</span>` : ''}
          </div>
          <div class="kpi-card">
            <span class="kpi-title">المبيعات</span>
            <strong class="kpi-number egp-val">${revDual.primary}</strong>
            ${revDual.secondary ? `<span class="kpi-sub" style="color:var(--color-amber)">${revDual.secondary}</span>` : ''}
          </div>
          <div class="kpi-card"><span class="kpi-title">العائد ROAS</span><strong class="kpi-number num" style="color:var(--color-primary)">${formatRoas(item.roas)}</strong></div>
          <div class="kpi-card"><span class="kpi-title">نسبة النقر CTR</span><strong class="kpi-number num">${item.ctr}%</strong></div>
          <div class="kpi-card"><span class="kpi-title">تكلفة النقرة CPC</span><strong class="kpi-number egp-val">${cpcDual.primary}</strong></div>
          <div class="kpi-card"><span class="kpi-title">تكلفة التحويل CPA</span><strong class="kpi-number egp-val">${cpaDual.primary}</strong></div>
        </div>
      </div>

      <div class="case-detail-grid">
        <div>
          <div class="detail-card">
            <h2>التحدي في السوق المصري</h2>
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
              <thead><tr><th>المؤشر</th><th>قبل</th><th>بعد</th><th>التغيير</th></tr></thead>
              <tbody>${beforeAfterHtml}</tbody>
            </table>
          </div>

          <div class="detail-card">
            <h3>تطور الأداء أسبوعاً بأسبوع</h3>
            <div class="chart-canvas-wrap" style="height:240px;">
              <canvas id="case-weekly-canvas"></canvas>
            </div>
          </div>
        </div>
      </div>
    `;

    const weeklyCanvas = document.getElementById('case-weekly-canvas');
    drawWeeklyCaseChart(weeklyCanvas, item.weeklyTrend || [], origCur, displayMode, currenciesMap, convertAmount);
  }

  window.addEventListener('currencychange', render);
  window.addEventListener('themechange', render);
  window.addEventListener('resize', render);
  render();
}
