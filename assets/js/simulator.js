/**
 * Egyptian Market Break-Even ROAS & COD Profit Simulator + Multi-Currency Budget Converter
 * Calculates store AOV/margin in EGP while supporting ad budgets in EGP, USD, SAR, AED, EUR, etc.
 */

import { convertAmount, escapeHtml, formatMoney, showToast } from './data-adapter.js';

export function initProfitSimulator(siteData) {
  const priceEl = document.getElementById('sim-aov');
  const marginEl = document.getElementById('sim-margin');
  const codEl = document.getElementById('sim-cod');
  const budgetEl = document.getElementById('sim-budget');
  const roasEl = document.getElementById('sim-target-roas');
  const adCurSelect = document.getElementById('sim-ad-currency');
  const applyBtn = document.getElementById('sim-apply-to-contact');

  if (!priceEl || !marginEl || !codEl || !budgetEl || !roasEl) return;

  const currenciesMap = siteData.config?.currency?.currencies || {};
  let latestSummary = '';

  if (adCurSelect) {
    adCurSelect.innerHTML = Object.values(currenciesMap)
      .map(
        (c) =>
          `<option value="${escapeHtml(c.code)}">${escapeHtml(c.code === 'EGP' ? 'ج.م (حساب مصري)' : `${c.symbol} ${c.code}`)}</option>`,
      )
      .join('');
    adCurSelect.value = 'EGP';

    adCurSelect.addEventListener('change', () => {
      const code = adCurSelect.value;
      const rate = Number(currenciesMap[code]?.rateToEgp) || 1;
      const currentEgpBudget = Number(budgetEl.value) * (Number(budgetEl.dataset.prevRate) || 1);
      if (code === 'EGP') {
        budgetEl.min = '10000';
        budgetEl.max = '500000';
        budgetEl.step = '5000';
      } else {
        const minVal = Math.max(100, Math.round(10000 / rate / 50) * 50);
        const maxVal = Math.max(2000, Math.round(500000 / rate / 100) * 100);
        budgetEl.min = String(minVal);
        budgetEl.max = String(maxVal);
        budgetEl.step = String(rate >= 30 ? 50 : 250);
      }
      const nextVal = Math.min(
        Number(budgetEl.max),
        Math.max(Number(budgetEl.min), Math.round(currentEgpBudget / rate / Number(budgetEl.step)) * Number(budgetEl.step)),
      );
      budgetEl.value = String(nextVal);
      budgetEl.dataset.prevRate = String(rate);
      compute();
    });
  }

  function compute() {
    const aov = Number(priceEl.value);
    const marginPct = Number(marginEl.value);
    const deliveryPct = Number(codEl.value);
    const rawBudget = Number(budgetEl.value);
    const targetRoas = Number(roasEl.value);
    const adCurrency = adCurSelect?.value || 'EGP';
    const budgetInEgp = convertAmount(rawBudget, adCurrency, 'EGP', currenciesMap);
    budgetEl.dataset.prevRate = String(Number(currenciesMap[adCurrency]?.rateToEgp) || 1);

    document.getElementById('sim-aov-val').textContent = `${aov.toLocaleString('en-US')} ج.م`;
    document.getElementById('sim-margin-val').textContent = `${marginPct}%`;
    document.getElementById('sim-cod-val').textContent = `${deliveryPct}%`;
    document.getElementById('sim-budget-val').textContent = adCurrency === 'EGP'
      ? `${rawBudget.toLocaleString('en-US')} ج.م`
      : `${formatMoney(rawBudget, adCurrency, currenciesMap)} (≈ ${formatMoney(budgetInEgp, 'EGP', currenciesMap)})`;
    document.getElementById('sim-target-roas-val').textContent = `${targetRoas.toFixed(1)}x`;

    const effectiveMargin = (marginPct / 100) * (deliveryPct / 100);
    const breakEvenRoas = effectiveMargin > 0 ? 1 / effectiveMargin : 99;
    const maxCpaEgp = aov * effectiveMargin;
    const maxCpaAdCur = convertAmount(maxCpaEgp, 'EGP', adCurrency, currenciesMap);

    const grossSales = budgetInEgp * targetRoas;
    const deliveredSales = grossSales * (deliveryPct / 100);
    const expectedOrders = aov > 0 ? Math.round(deliveredSales / aov) : 0;
    const grossProfitBeforeAds = deliveredSales * (marginPct / 100);
    const netProfit = grossProfitBeforeAds - budgetInEgp;

    document.getElementById('sim-res-breakeven').textContent = `${breakEvenRoas.toFixed(2)}x`;
    document.getElementById('sim-res-maxcpa').textContent = adCurrency === 'EGP'
      ? formatMoney(maxCpaEgp, 'EGP', currenciesMap)
      : `${formatMoney(maxCpaEgp, 'EGP', currenciesMap)} (${formatMoney(maxCpaAdCur, adCurrency, currenciesMap, 2)})`;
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

    const budgetDesc = adCurrency === 'EGP'
      ? formatMoney(rawBudget, 'EGP', currenciesMap)
      : `${formatMoney(rawBudget, adCurrency, currenciesMap)} (يعادل ${formatMoney(budgetInEgp, 'EGP', currenciesMap)})`;

    latestSummary = `تقدير الحاسبة: متوسط سعر الأوردر ${aov} ج.م، هامش الربح ${marginPct}%، نسبة التسليم ${deliveryPct}%، الميزانية ${budgetDesc}، العائد المستهدف ${targetRoas.toFixed(1)}x (صافي ربح متوقع ${formatMoney(netProfit, 'EGP', currenciesMap)}).`;
  }

  [priceEl, marginEl, codEl, budgetEl, roasEl].forEach((input) => {
    input.addEventListener('input', compute);
  });

  window.addEventListener('currencychange', compute);

  if (applyBtn) {
    applyBtn.addEventListener('click', () => {
      const goalField = document.getElementById('lead-goal');
      const budgetSelect = document.getElementById('lead-budget');
      const adCurrency = adCurSelect?.value || 'EGP';
      const budgetInEgp = convertAmount(Number(budgetEl.value), adCurrency, 'EGP', currenciesMap);
      if (budgetSelect) {
        if (budgetInEgp <= 50000) budgetSelect.selectedIndex = 0;
        else if (budgetInEgp <= 150000) budgetSelect.selectedIndex = 1;
        else budgetSelect.selectedIndex = 2;
      }
      if (goalField) goalField.value = latestSummary;
      showToast('✓ تم نقل أرقام الحاسبة إلى نموذج الاستشارة');
      document.getElementById('contact')?.scrollIntoView({ behavior: 'smooth' });
      document.getElementById('lead-name')?.focus();
    });
  }

  compute();
}
