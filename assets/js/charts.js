/**
 * High-DPI Canvas Charts v9 - Plus Jakarta Sans + IBM Plex Sans Arabic
 */

import { escapeHtml, formatMoney } from './data-adapter.js';

function getThemeColors() {
  const styles = getComputedStyle(document.documentElement);
  return {
    primary: styles.getPropertyValue('--color-primary').trim() || '#10b981',
    primaryBright: styles.getPropertyValue('--color-primary-bright').trim() || '#34d399',
    secondary: styles.getPropertyValue('--color-secondary').trim() || '#60a5fa',
    copper: styles.getPropertyValue('--color-copper').trim() || '#eab308',
    text: styles.getPropertyValue('--text-primary').trim() || '#f7f8fa',
    muted: styles.getPropertyValue('--text-muted').trim() || '#667085',
    grid: styles.getPropertyValue('--border-core').trim() || 'rgba(255,255,255,0.07)',
    core: styles.getPropertyValue('--bg-core').trim() || '#0c0e13',
  };
}

function setupCanvas(canvas, minW = 160, minH = 140) {
  if (!canvas || !canvas.parentElement) return null;
  const rect = canvas.parentElement.getBoundingClientRect();
  if (rect.width === 0 || rect.height === 0) return null;
  const width = Math.max(minW, Math.floor(rect.width));
  const height = Math.max(minH, Math.floor(rect.height));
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

export function drawHeroDeckChart(canvas, convertedSeries) {
  const setup = setupCanvas(canvas, 220, 130);
  if (!setup || !convertedSeries?.length) return;
  const { ctx, width, height } = setup;
  const colors = getThemeColors();
  const slice = convertedSeries.slice(-6);

  const pad = { top: 14, right: 16, bottom: 24, left: 16 };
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
  for (let i = 0; i <= 2; i += 1) {
    const y = pad.top + (plotH / 2) * i;
    ctx.beginPath();
    ctx.moveTo(pad.left, y);
    ctx.lineTo(width - pad.right, y);
    ctx.stroke();
  }

  const grad = ctx.createLinearGradient(0, pad.top, 0, height - pad.bottom);
  grad.addColorStop(0, 'rgba(16, 185, 129, 0.34)');
  grad.addColorStop(1, 'rgba(16, 185, 129, 0.0)');

  ctx.beginPath();
  ctx.moveTo(pts[0].x, height - pad.bottom);
  for (let i = 0; i < pts.length; i += 1) {
    if (i === 0) ctx.lineTo(pts[i].x, pts[i].y);
    else {
      const mx = (pts[i - 1].x + pts[i].x) / 2;
      ctx.bezierCurveTo(mx, pts[i - 1].y, mx, pts[i].y, pts[i].x, pts[i].y);
    }
  }
  ctx.lineTo(pts[pts.length - 1].x, height - pad.bottom);
  ctx.closePath();
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.beginPath();
  for (let i = 0; i < pts.length; i += 1) {
    if (i === 0) ctx.moveTo(pts[i].x, pts[i].y);
    else {
      const mx = (pts[i - 1].x + pts[i].x) / 2;
      ctx.bezierCurveTo(mx, pts[i - 1].y, mx, pts[i].y, pts[i].x, pts[i].y);
    }
  }
  ctx.strokeStyle = colors.primaryBright;
  ctx.lineWidth = 2.4;
  ctx.stroke();

  ctx.font = '600 10px "IBM Plex Sans Arabic", sans-serif';
  ctx.textAlign = 'center';
  pts.forEach((p) => {
    ctx.beginPath();
    ctx.arc(p.x, p.y, 3.6, 0, Math.PI * 2);
    ctx.fillStyle = colors.core;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = colors.primaryBright;
    ctx.stroke();
    ctx.fillStyle = colors.muted;
    ctx.fillText(p.label, p.x, height - 6);
  });
}

export function drawTrendChart(canvas, tooltipEl, series, displayCurrency, currenciesMap) {
  const setup = setupCanvas(canvas, 240, 180);
  if (!setup) return;
  const { ctx, width, height } = setup;
  const colors = getThemeColors();

  if (!series.length) {
    ctx.fillStyle = colors.muted;
    ctx.font = '700 14px "IBM Plex Sans Arabic", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('لا توجد بيانات مطابقة للفلاتر الحالية', width / 2, height / 2);
    return;
  }

  const pad = { top: 24, right: 16, bottom: 34, left: 66 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;
  const maxVal = Math.max(...series.map((d) => Math.max(d.convRevenue, d.convSpend)), 1) * 1.15;
  const maxRoas = Math.max(...series.map((d) => (d.convSpend > 0 ? d.convRevenue / d.convSpend : 0)), 1) * 1.25;

  ctx.font = '600 10px "Plus Jakarta Sans", "IBM Plex Sans Arabic", sans-serif';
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
  const barW = Math.min(18, Math.max(4, groupW * 0.25));
  const labelStep = groupW < 42 ? 2 : 1;
  const hitZones = [];

  series.forEach((d, idx) => {
    const cx = pad.left + idx * groupW + groupW / 2;
    const spendH = Math.max(2, (d.convSpend / maxVal) * plotH);
    const revH = Math.max(2, (d.convRevenue / maxVal) * plotH);

    ctx.fillStyle = colors.secondary;
    ctx.beginPath();
    ctx.roundRect(cx - barW - 1.5, pad.top + plotH - spendH, barW, spendH, [4, 4, 0, 0]);
    ctx.fill();

    ctx.fillStyle = colors.primary;
    ctx.beginPath();
    ctx.roundRect(cx + 1.5, pad.top + plotH - revH, barW, revH, [4, 4, 0, 0]);
    ctx.fill();

    if (idx % labelStep === 0 || idx === series.length - 1) {
      ctx.fillStyle = colors.muted;
      ctx.font = '600 10px "IBM Plex Sans Arabic", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(d.month, cx, height - 10);
    }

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
  ctx.strokeStyle = colors.copper;
  ctx.lineWidth = 2.4;
  ctx.stroke();

  series.forEach((d, idx) => {
    const cx = pad.left + idx * groupW + groupW / 2;
    const roas = d.convSpend > 0 ? d.convRevenue / d.convSpend : 0;
    const ry = pad.top + plotH - (roas / maxRoas) * plotH;
    ctx.beginPath();
    ctx.arc(cx, ry, 3.6, 0, Math.PI * 2);
    ctx.fillStyle = colors.copper;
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
        ? `<div style="color:var(--color-copper);font-size:0.72rem;margin-top:2px;">الأصل: ${formatMoney(d.spend, d.currency, currenciesMap)}</div>`
        : '';
      tooltipEl.innerHTML = `
        <div style="font-weight:800;margin-bottom:4px;">${escapeHtml(d.month)}</div>
        <div>الإنفاق: <span class="egp-val">${formatMoney(d.convSpend, displayCurrency, currenciesMap)}</span></div>
        <div>المبيعات: <span class="egp-val" style="color:var(--color-primary-bright)">${formatMoney(d.convRevenue, displayCurrency, currenciesMap)}</span></div>
        <div>العائد: <span class="num" style="color:var(--color-copper)">${roas}x ROAS</span></div>
        ${origNote}
      `;
      tooltipEl.style.left = `${Math.min(Math.max(8, width - 178), Math.max(8, mx - 75))}px`;
      tooltipEl.style.top = `${Math.max(8, my - 98)}px`;
      tooltipEl.classList.add('is-visible');
    };
    canvas.onmouseleave = () => tooltipEl.classList.remove('is-visible');
  }
}

export function drawPlatformChart(canvas, legendEl, tooltipEl, platformTotals, displayCurrency, currenciesMap) {
  const setup = setupCanvas(canvas, 160, 160);
  if (!setup) return;
  const { ctx, width, height } = setup;
  const colors = getThemeColors();

  const entries = platformTotals.filter((item) => item.revenue > 0);
  const grandTotal = entries.reduce((sum, item) => sum + item.revenue, 0);

  if (!entries.length || grandTotal === 0) {
    ctx.fillStyle = colors.muted;
    ctx.font = '700 13px "IBM Plex Sans Arabic", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('لا توجد بيانات', width / 2, height / 2);
    if (legendEl) legendEl.innerHTML = '';
    return;
  }

  const palette = {
    meta: '#10b981',
    tiktok: '#60a5fa',
    google: '#94a3b8',
    snapchat: '#eab308',
  };

  const cx = width / 2;
  const cy = height / 2;
  const outerR = Math.min(width, height) * 0.45;
  const innerR = outerR * 0.64;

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
  ctx.font = '700 11px "IBM Plex Sans Arabic", sans-serif';
  ctx.fillText('الإيرادات', cx, cy - 8);
  ctx.fillStyle = colors.text;
  ctx.font = '800 12px "Plus Jakarta Sans", "IBM Plex Sans Arabic", sans-serif';
  ctx.fillText(compactMoneyAxis(grandTotal, displayCurrency, currenciesMap), cx, cy + 12);

  if (legendEl) {
    legendEl.innerHTML = entries
      .map((item) => {
        const pct = ((item.revenue / grandTotal) * 100).toFixed(1);
        const color = palette[item.platform] || colors.secondary;
        return `
          <div class="donut-legend-row">
            <span style="display:inline-flex;align-items:center;gap:0.4rem;font-weight:800;">
              <span class="legend-swatch" style="background:${color}"></span>
              <span class="ltr-val">${escapeHtml(item.label)}</span>
            </span>
            <span style="text-align:left;">
              <strong class="egp-val" style="display:block;font-size:0.78rem;">${formatMoney(item.revenue, displayCurrency, currenciesMap)}</strong>
              <span class="num" style="font-size:0.7rem;color:var(--text-muted);">${pct}%</span>
            </span>
          </div>
        `;
      })
      .join('');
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
        <div style="font-weight:800;margin-bottom:4px;">${escapeHtml(hit.label)}</div>
        <div>الإيرادات: <span class="egp-val">${formatMoney(hit.revenue, displayCurrency, currenciesMap)}</span></div>
        <div>الإنفاق: <span class="egp-val">${formatMoney(hit.spend, displayCurrency, currenciesMap)}</span></div>
        <div>العائد: <span class="num" style="color:var(--color-primary-bright)">${roas}x</span></div>
      `;
      tooltipEl.style.left = `${Math.min(Math.max(4, width - 165), Math.max(4, mx - 60))}px`;
      tooltipEl.style.top = `${Math.max(4, my - 78)}px`;
      tooltipEl.classList.add('is-visible');
    };
    canvas.onmouseleave = () => tooltipEl.classList.remove('is-visible');
  }
}

export function drawWeeklyCaseChart(canvas, weeklyTrend = [], origCurrency, displayMode, currenciesMap, convertFn) {
  const setup = setupCanvas(canvas, 220, 175);
  if (!setup || !weeklyTrend.length) return;
  const { ctx, width, height } = setup;
  const colors = getThemeColors();
  const targetCur = displayMode === 'ORIGINAL' ? origCurrency : displayMode;

  const converted = weeklyTrend.map((w) => ({
    ...w,
    cSpend: convertFn(w.spend, origCurrency, targetCur, currenciesMap),
    cRev: convertFn(w.revenue, origCurrency, targetCur, currenciesMap),
  }));

  const pad = { top: 22, right: 16, bottom: 30, left: 62 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;
  const maxRev = Math.max(...converted.map((w) => w.cRev), 1) * 1.15;

  ctx.font = '600 10px "Plus Jakarta Sans", "IBM Plex Sans Arabic", sans-serif';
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
    const revH = Math.max(2, (w.cRev / maxRev) * plotH);
    const spendH = Math.max(2, (w.cSpend / maxRev) * plotH);

    ctx.fillStyle = colors.primary;
    ctx.beginPath();
    ctx.roundRect(cx - barW / 2, pad.top + plotH - revH, barW, revH, [4, 4, 0, 0]);
    ctx.fill();

    ctx.fillStyle = colors.secondary;
    ctx.beginPath();
    ctx.roundRect(cx - barW / 2, pad.top + plotH - spendH, barW, spendH, [2, 2, 0, 0]);
    ctx.fill();

    ctx.fillStyle = colors.text;
    ctx.font = '700 11px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${w.roas}x`, cx, pad.top + plotH - revH - 6);

    ctx.fillStyle = colors.muted;
    ctx.font = '600 11px "IBM Plex Sans Arabic", sans-serif';
    ctx.fillText(w.label, cx, height - 8);
  });
}
