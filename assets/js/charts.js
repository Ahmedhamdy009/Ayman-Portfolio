/**
 * Interactive High-DPI Canvas Charts (Multi-Currency & Theme-Reactive)
 */

import { formatMoney } from './data-adapter.js';

function getThemeColors() {
  const styles = getComputedStyle(document.documentElement);
  return {
    primary: styles.getPropertyValue('--color-primary').trim() || '#00e599',
    cyan: styles.getPropertyValue('--color-cyan').trim() || '#00d2ff',
    secondary: styles.getPropertyValue('--color-secondary').trim() || '#7c5cff',
    amber: styles.getPropertyValue('--color-amber').trim() || '#ffb020',
    text: styles.getPropertyValue('--text-primary').trim() || '#f8fafc',
    muted: styles.getPropertyValue('--text-muted').trim() || '#64748b',
    grid: styles.getPropertyValue('--border-subtle').trim() || 'rgba(148,163,184,0.14)',
    card: styles.getPropertyValue('--bg-card').trim() || '#101624',
  };
}

function setupCanvas(canvas) {
  if (!canvas || !canvas.parentElement) return null;
  const rect = canvas.parentElement.getBoundingClientRect();
  const width = Math.max(240, Math.floor(rect.width));
  const height = Math.max(140, Math.floor(rect.height));
  const dpr = window.devicePixelRatio || 1;
  canvas.width = width * dpr;
  canvas.height = height * dpr;
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);
  return { ctx, width, height };
}

function compactMoneyAxis(val, currencyCode, currenciesMap) {
  const sym = currenciesMap?.[currencyCode]?.symbol || currencyCode;
  if (val >= 1_000_000) return `${(val / 1_000_000).toFixed(1)}M ${sym}`;
  if (val >= 1_000) return `${Math.round(val / 1_000)}K ${sym}`;
  return `${Math.round(val)} ${sym}`;
}

export function drawHeroSparkChart(canvas, convertedSeries) {
  const setup = setupCanvas(canvas);
  if (!setup || !convertedSeries?.length) return;
  const { ctx, width, height } = setup;
  const colors = getThemeColors();
  const slice = convertedSeries.slice(-6);

  const pad = { top: 16, right: 16, bottom: 24, left: 16 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;
  const maxRev = Math.max(...slice.map((d) => d.convRevenue), 1) * 1.12;

  const pts = slice.map((d, idx) => ({
    x: pad.left + (idx / Math.max(1, slice.length - 1)) * plotW,
    y: pad.top + plotH - (d.convRevenue / maxRev) * plotH,
    label: d.month,
  }));

  ctx.strokeStyle = colors.grid;
  ctx.lineWidth = 1;
  for (let i = 0; i <= 3; i += 1) {
    const y = pad.top + (plotH / 3) * i;
    ctx.beginPath();
    ctx.moveTo(pad.left, y);
    ctx.lineTo(width - pad.right, y);
    ctx.stroke();
  }

  const grad = ctx.createLinearGradient(0, pad.top, 0, height - pad.bottom);
  grad.addColorStop(0, 'rgba(0, 229, 153, 0.36)');
  grad.addColorStop(1, 'rgba(0, 229, 153, 0.0)');

  ctx.beginPath();
  ctx.moveTo(pts[0].x, height - pad.bottom);
  pts.forEach((p) => ctx.lineTo(p.x, p.y));
  ctx.lineTo(pts[pts.length - 1].x, height - pad.bottom);
  ctx.closePath();
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.beginPath();
  pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.strokeStyle = colors.primary;
  ctx.lineWidth = 2.6;
  ctx.stroke();

  ctx.font = '600 11px Cairo, sans-serif';
  ctx.textAlign = 'center';
  pts.forEach((p) => {
    ctx.beginPath();
    ctx.arc(p.x, p.y, 3.8, 0, Math.PI * 2);
    ctx.fillStyle = colors.card;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = colors.primary;
    ctx.stroke();
    ctx.fillStyle = colors.muted;
    ctx.fillText(p.label, p.x, height - 6);
  });
}

export function drawTrendChart(canvas, tooltipEl, series, displayCurrency, currenciesMap) {
  const setup = setupCanvas(canvas);
  if (!setup) return;
  const { ctx, width, height } = setup;
  const colors = getThemeColors();

  if (!series.length) {
    ctx.fillStyle = colors.muted;
    ctx.font = '700 14px Cairo, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('لا توجد بيانات مطابقة للفلاتر الحالية', width / 2, height / 2);
    return;
  }

  const pad = { top: 24, right: 20, bottom: 34, left: 68 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;
  const maxVal = Math.max(...series.map((d) => Math.max(d.convRevenue, d.convSpend)), 1) * 1.15;
  const maxRoas = Math.max(...series.map((d) => (d.convSpend > 0 ? d.convRevenue / d.convSpend : 0)), 1) * 1.25;

  ctx.font = '600 10px Inter, Cairo, sans-serif';
  ctx.textAlign = 'right';
  for (let i = 0; i <= 4; i += 1) {
    const ratio = i / 4;
    const y = pad.top + plotH - ratio * plotH;
    ctx.strokeStyle = colors.grid;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(pad.left, y);
    ctx.lineTo(width - pad.right, y);
    ctx.stroke();

    ctx.fillStyle = colors.muted;
    ctx.fillText(compactMoneyAxis(maxVal * ratio, displayCurrency, currenciesMap), pad.left - 8, y + 4);
  }

  const groupW = plotW / series.length;
  const barW = Math.min(18, Math.max(6, groupW * 0.26));
  const hitZones = [];

  series.forEach((d, idx) => {
    const cx = pad.left + idx * groupW + groupW / 2;
    const spendH = (d.convSpend / maxVal) * plotH;
    const revH = (d.convRevenue / maxVal) * plotH;

    ctx.fillStyle = colors.secondary;
    ctx.beginPath();
    ctx.roundRect(cx - barW - 2, pad.top + plotH - spendH, barW, spendH, [4, 4, 0, 0]);
    ctx.fill();

    ctx.fillStyle = colors.primary;
    ctx.beginPath();
    ctx.roundRect(cx + 2, pad.top + plotH - revH, barW, revH, [4, 4, 0, 0]);
    ctx.fill();

    ctx.fillStyle = colors.muted;
    ctx.font = '600 11px Cairo, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(d.month, cx, height - 10);

    hitZones.push({
      xStart: pad.left + idx * groupW,
      xEnd: pad.left + (idx + 1) * groupW,
      data: d,
    });
  });

  ctx.beginPath();
  series.forEach((d, idx) => {
    const cx = pad.left + idx * groupW + groupW / 2;
    const roas = d.convSpend > 0 ? d.convRevenue / d.convSpend : 0;
    const ry = pad.top + plotH - (roas / maxRoas) * plotH;
    if (idx === 0) ctx.moveTo(cx, ry);
    else ctx.lineTo(cx, ry);
  });
  ctx.strokeStyle = colors.amber;
  ctx.lineWidth = 2.2;
  ctx.stroke();

  series.forEach((d, idx) => {
    const cx = pad.left + idx * groupW + groupW / 2;
    const roas = d.convSpend > 0 ? d.convRevenue / d.convSpend : 0;
    const ry = pad.top + plotH - (roas / maxRoas) * plotH;
    ctx.beginPath();
    ctx.arc(cx, ry, 3.6, 0, Math.PI * 2);
    ctx.fillStyle = colors.amber;
    ctx.fill();
  });

  if (tooltipEl) {
    canvas.onmousemove = (e) => {
      const rect = canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      const hit = hitZones.find((z) => mx >= z.xStart && mx <= z.xEnd);
      if (!hit) {
        tooltipEl.classList.remove('is-visible');
        return;
      }
      const d = hit.data;
      const roas = d.convSpend > 0 ? (d.convRevenue / d.convSpend).toFixed(2) : '0.00';
      const origNote = d.currency !== displayCurrency
        ? `<div style="color:var(--color-amber);font-size:0.72rem;margin-top:2px;">الأصل: ${formatMoney(d.spend, d.currency, currenciesMap)}</div>`
        : '';
      tooltipEl.innerHTML = `
        <div style="font-weight:800;margin-bottom:4px;">${d.month}</div>
        <div>الإنفاق: <span class="num">${formatMoney(d.convSpend, displayCurrency, currenciesMap)}</span></div>
        <div>الإيرادات: <span class="num" style="color:var(--color-primary)">${formatMoney(d.convRevenue, displayCurrency, currenciesMap)}</span></div>
        <div>العائد: <span class="num" style="color:var(--color-amber)">${roas}x ROAS</span></div>
        ${origNote}
      `;
      tooltipEl.style.left = `${Math.min(width - 175, Math.max(8, mx - 75))}px`;
      tooltipEl.style.top = `${Math.max(8, my - 98)}px`;
      tooltipEl.classList.add('is-visible');
    };
    canvas.onmouseleave = () => tooltipEl.classList.remove('is-visible');
  }
}

export function drawPlatformChart(canvas, tooltipEl, platformTotals, displayCurrency, currenciesMap) {
  const setup = setupCanvas(canvas);
  if (!setup) return;
  const { ctx, width, height } = setup;
  const colors = getThemeColors();

  const entries = platformTotals.filter((item) => item.revenue > 0);
  const grandTotal = entries.reduce((sum, item) => sum + item.revenue, 0);

  if (!entries.length || grandTotal === 0) {
    ctx.fillStyle = colors.muted;
    ctx.font = '700 14px Cairo, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('لا توجد إيرادات للعرض', width / 2, height / 2);
    return;
  }

  const palette = {
    meta: '#3b82f6',
    tiktok: '#00d2ff',
    google: '#00e599',
    snapchat: '#ffb020',
  };

  const cx = width < 360 ? width / 2 : width * 0.34;
  const cy = height * 0.5;
  const outerR = Math.min(width * 0.25, height * 0.38);
  const innerR = outerR * 0.62;

  let startAngle = -Math.PI / 2;
  const arcs = [];

  entries.forEach((item) => {
    const sliceAngle = (item.revenue / grandTotal) * Math.PI * 2;
    const endAngle = startAngle + sliceAngle;
    const fill = palette[item.platform] || colors.secondary;
    ctx.beginPath();
    ctx.arc(cx, cy, outerR, startAngle, endAngle);
    ctx.arc(cx, cy, innerR, endAngle, startAngle, true);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    arcs.push({ ...item, startAngle, endAngle, fill });
    startAngle = endAngle;
  });

  ctx.textAlign = 'center';
  ctx.fillStyle = colors.muted;
  ctx.font = '700 11px Cairo, sans-serif';
  ctx.fillText('إجمالي الإيرادات', cx, cy - 8);
  ctx.fillStyle = colors.text;
  ctx.font = '800 13px Inter, Cairo, sans-serif';
  ctx.fillText(compactMoneyAxis(grandTotal, displayCurrency, currenciesMap), cx, cy + 14);

  if (width >= 360) {
    const lx = width * 0.64;
    let ly = Math.max(36, cy - (entries.length * 38) / 2);
    entries.forEach((item) => {
      const pct = ((item.revenue / grandTotal) * 100).toFixed(1);
      ctx.fillStyle = palette[item.platform] || colors.secondary;
      ctx.beginPath();
      ctx.roundRect(lx, ly - 9, 10, 10, 3);
      ctx.fill();

      ctx.textAlign = 'left';
      ctx.fillStyle = colors.text;
      ctx.font = '700 12px Inter, sans-serif';
      ctx.fillText(`${item.label} (${pct}%)`, lx + 16, ly);

      ctx.fillStyle = colors.muted;
      ctx.font = '600 11px Inter, Cairo, sans-serif';
      ctx.fillText(formatMoney(item.revenue, displayCurrency, currenciesMap), lx + 16, ly + 15);
      ly += 42;
    });
  }

  if (tooltipEl) {
    canvas.onmousemove = (e) => {
      const rect = canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      const dx = mx - cx;
      const dy = my - cy;
      const dist = Math.hypot(dx, dy);
      if (dist < innerR || dist > outerR) {
        tooltipEl.classList.remove('is-visible');
        return;
      }
      let angle = Math.atan2(dy, dx);
      if (angle < -Math.PI / 2) angle += Math.PI * 2;
      const hit = arcs.find((a) => angle >= a.startAngle && angle <= a.endAngle);
      if (!hit) {
        tooltipEl.classList.remove('is-visible');
        return;
      }
      const roas = hit.spend > 0 ? (hit.revenue / hit.spend).toFixed(2) : '0.00';
      tooltipEl.innerHTML = `
        <div style="font-weight:800;margin-bottom:4px;">${hit.label}</div>
        <div>الإيرادات: <span class="num">${formatMoney(hit.revenue, displayCurrency, currenciesMap)}</span></div>
        <div>الإنفاق: <span class="num">${formatMoney(hit.spend, displayCurrency, currenciesMap)}</span></div>
        <div>العائد: <span class="num" style="color:var(--color-primary)">${roas}x</span></div>
      `;
      tooltipEl.style.left = `${Math.min(width - 170, Math.max(8, mx - 60))}px`;
      tooltipEl.style.top = `${Math.max(8, my - 82)}px`;
      tooltipEl.classList.add('is-visible');
    };
    canvas.onmouseleave = () => tooltipEl.classList.remove('is-visible');
  }
}

export function drawWeeklyCaseChart(canvas, weeklyTrend = [], origCurrency, displayMode, currenciesMap, convertFn) {
  const setup = setupCanvas(canvas);
  if (!setup || !weeklyTrend.length) return;
  const { ctx, width, height } = setup;
  const colors = getThemeColors();
  const targetCur = displayMode === 'ORIGINAL' ? origCurrency : displayMode;

  const converted = weeklyTrend.map((w) => ({
    ...w,
    cSpend: convertFn(w.spend, origCurrency, targetCur, currenciesMap),
    cRev: convertFn(w.revenue, origCurrency, targetCur, currenciesMap),
  }));

  const pad = { top: 22, right: 18, bottom: 30, left: 64 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;
  const maxRev = Math.max(...converted.map((w) => w.cRev), 1) * 1.15;

  ctx.font = '600 10px Inter, Cairo, sans-serif';
  ctx.textAlign = 'right';
  for (let i = 0; i <= 3; i += 1) {
    const ratio = i / 3;
    const y = pad.top + plotH - ratio * plotH;
    ctx.strokeStyle = colors.grid;
    ctx.beginPath();
    ctx.moveTo(pad.left, y);
    ctx.lineTo(width - pad.right, y);
    ctx.stroke();

    ctx.fillStyle = colors.muted;
    ctx.fillText(compactMoneyAxis(maxRev * ratio, targetCur, currenciesMap), pad.left - 8, y + 4);
  }

  const stepW = plotW / converted.length;
  const barW = Math.min(34, stepW * 0.45);

  converted.forEach((w, idx) => {
    const cx = pad.left + idx * stepW + stepW / 2;
    const revH = (w.cRev / maxRev) * plotH;
    const spendH = (w.cSpend / maxRev) * plotH;

    ctx.fillStyle = colors.primary;
    ctx.beginPath();
    ctx.roundRect(cx - barW / 2, pad.top + plotH - revH, barW, revH, [5, 5, 0, 0]);
    ctx.fill();

    ctx.fillStyle = colors.secondary;
    ctx.beginPath();
    ctx.roundRect(cx - barW / 2, pad.top + plotH - spendH, barW, spendH, [3, 3, 0, 0]);
    ctx.fill();

    ctx.fillStyle = colors.text;
    ctx.font = '700 11px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${w.roas}x`, cx, pad.top + plotH - revH - 6);

    ctx.fillStyle = colors.muted;
    ctx.font = '600 11px Cairo, sans-serif';
    ctx.fillText(w.label, cx, height - 8);
  });
}
