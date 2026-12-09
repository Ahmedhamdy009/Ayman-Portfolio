/**
 * Egyptian Market Break-Even ROAS & COD Profit Simulator
 * Calculates Break-Even ROAS, Max Profitable CPA, Expected Delivered Orders,
 * and Net Monthly Profit in EGP after shipping/COD return rate.
 */

import { formatMoney } from './data-adapter.js';

export function initProfitSimulator(siteData) {
  const priceEl = document.getElementById('sim-aov');
  const marginEl = document.getElementById('sim-margin');
  const codEl = document.getElementById('sim-cod');
  const budgetEl = document.getElementById('sim-budget');
  const roasEl = document.getElementById('sim-target-roas');

  if (!priceEl || !marginEl || !codEl || !budgetEl || !roasEl) return;

  const currenciesMap = siteData.config?.currency?.currencies || {};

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
    netEl.style.color = netProfit >= 0 ? 'var(--color-primary)' : 'var(--color-danger)';
  }

  [priceEl, marginEl, codEl, budgetEl, roasEl].forEach((input) => {
    input.addEventListener('input', compute);
  });

  compute();
}
