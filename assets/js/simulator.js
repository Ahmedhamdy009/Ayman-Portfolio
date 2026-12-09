/**
 * Egyptian Market Break-Even ROAS & COD Profit Simulator + Live Health Gauge
 * Connected directly to Contact Form for instant consultation pre-fill
 */

import { formatMoney } from './data-adapter.js';

export function initProfitSimulator(siteData) {
  const priceEl = document.getElementById('sim-aov');
  const marginEl = document.getElementById('sim-margin');
  const codEl = document.getElementById('sim-cod');
  const budgetEl = document.getElementById('sim-budget');
  const roasEl = document.getElementById('sim-target-roas');
  const applyBtn = document.getElementById('sim-apply-to-contact');

  if (!priceEl || !marginEl || !codEl || !budgetEl || !roasEl) return;

  const currenciesMap = siteData.config?.currency?.currencies || {};
  let latestSummary = '';

  function compute() {
    const aov = Number(priceEl.value);
    const marginPct = Number(marginEl.value);
    const deliveryPct = Number(codEl.value);
    const budget = Number(budgetEl.value);
    const targetRoas = Number(roasEl.value);

    document.getElementById('sim-aov-val').textContent = `${aov.toLocaleString('en-US')} ج.م`;
    document.getElementById('sim-margin-val').textContent = `${marginPct}%`;
    document.getElementById('sim-cod-val').textContent = `${deliveryPct}%`;
    document.getElementById('sim-budget-val').textContent = `${budget.toLocaleString('en-US')} ج.م`;
    document.getElementById('sim-target-roas-val').textContent = `${targetRoas.toFixed(1)}x`;

    const effectiveMargin = (marginPct / 100) * (deliveryPct / 100);
    const breakEvenRoas = effectiveMargin > 0 ? 1 / effectiveMargin : 99;
    const maxCpa = aov * effectiveMargin;

    const grossSales = budget * targetRoas;
    const deliveredSales = grossSales * (deliveryPct / 100);
    const expectedOrders = aov > 0 ? Math.round(deliveredSales / aov) : 0;
    const grossProfitBeforeAds = deliveredSales * (marginPct / 100);
    const netProfit = grossProfitBeforeAds - budget;

    document.getElementById('sim-res-breakeven').textContent = `${breakEvenRoas.toFixed(2)}x`;
    document.getElementById('sim-res-maxcpa').textContent = formatMoney(maxCpa, 'EGP', currenciesMap);
    document.getElementById('sim-res-orders').textContent = `${expectedOrders.toLocaleString('en-US')} أوردر مُسلّم`;
    document.getElementById('sim-res-sales').textContent = formatMoney(deliveredSales, 'EGP', currenciesMap);

    const netEl = document.getElementById('sim-res-netprofit');
    netEl.textContent = formatMoney(netProfit, 'EGP', currenciesMap);
    netEl.style.color = netProfit >= 0 ? 'var(--color-primary-bright)' : 'var(--color-danger)';

    const ratio = breakEvenRoas > 0 ? targetRoas / breakEvenRoas : 1;
    const markerPct = Math.min(96, Math.max(4, ((ratio - 0.5) / 1.5) * 100));
    const marker = document.getElementById('sim-health-marker');
    const healthLabel = document.getElementById('sim-health-status');
    if (marker) marker.style.left = `${markerPct}%`;
    if (healthLabel) {
      if (ratio < 1) {
        healthLabel.textContent = 'منطقة خسارة — العائد أقل من نقطة التعادل';
        healthLabel.style.color = 'var(--color-danger)';
      } else if (ratio < 1.25) {
        healthLabel.textContent = 'هامش أمان ضيق — قريب من التعادل';
        healthLabel.style.color = 'var(--color-copper)';
      } else {
        healthLabel.textContent = 'منطقة نمو ربحي آمن للتوسع في الميزانية';
        healthLabel.style.color = 'var(--color-primary-bright)';
      }
    }

    latestSummary = `تقدير الحاسبة: متوسط سعر الأوردر ${aov} ج.م، هامش الربح ${marginPct}%، نسبة التسليم ${deliveryPct}%، الميزانية ${budget.toLocaleString('en-US')} ج.م، العائد المستهدف ${targetRoas.toFixed(1)}x (صافي ربح متوقع ${formatMoney(netProfit, 'EGP', currenciesMap)}).`;
  }

  [priceEl, marginEl, codEl, budgetEl, roasEl].forEach((input) => {
    input.addEventListener('input', compute);
  });

  if (applyBtn) {
    applyBtn.addEventListener('click', () => {
      const goalField = document.getElementById('lead-goal');
      const budgetSelect = document.getElementById('lead-budget');
      const budgetVal = Number(budgetEl.value);
      if (budgetSelect) {
        if (budgetVal <= 50000) budgetSelect.selectedIndex = 0;
        else if (budgetVal <= 150000) budgetSelect.selectedIndex = 1;
        else budgetSelect.selectedIndex = 2;
      }
      if (goalField) goalField.value = latestSummary;
      document.getElementById('contact')?.scrollIntoView({ behavior: 'smooth' });
      document.getElementById('lead-name')?.focus();
    });
  }

  compute();
}
