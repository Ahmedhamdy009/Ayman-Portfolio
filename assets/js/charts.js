/**
 * High-DPI Canvas Charts v10
 * Interactive Hero Crosshair, Dynamic RTL Label Measurement,
 * Platform Filter Donut, and Side-by-Side Weekly Performance Bars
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
  const meta = currenciesMap?.[currencyCode];
  const sym = meta?.symbol || currencyCode;
  let numStr = '';
  if (val >= 1_000_000) numStr = `${(val / 1_000_000).toFixed(1)}M`;
  else if (val >= 1_000) numStr = `${Math.round(val / 1_000)}K`;
  else numStr = `${Math.round(val)}`;
  return meta?.position === 'before' ? `${sym}${numStr}` : `${numStr} ${sym}`;
}

export function drawHeroDeckChart(
  canvas,
  convertedSeries,
  tooltipEl = null,
  displayCurrency = 'EGP',
  currenciesMap = {},
) {
  const setup = setupCanvas(canvas, 220, 130);
  if (!setup || !convertedSeries?.length) return;
  const { ctx, width, height } = setup;
  const colors = getThemeColors();
  const slice = convertedSeries.slice(-6);

  const pad = { top: 14, right: 18, bottom: 24, left: 18 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;
  const maxRev = Math.max(...slice.map((d) => Math.max(d.convRevenue, d.convSpend)), 1) * 1.12;

  const pts = slice.map((d, idx) => ({
    x: pad.left + (idx / Math.max(1, slice.length - 1)) * plotW,
    y: pad.top + plotH - (d.convRevenue / maxRev) * plotH,
    spendY: pad.top + plotH - (d.convSpend / maxRev) * plotH,
    label: d.month,
    data: d,
  }));

  function renderFrame(activeIdx = -1) {
    ctx.clearRect(0, 0, width, height);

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

    // Dashed spend reference curve
    ctx.save();
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    for (let i = 0; i < pts.length; i += 1) {
      if (i === 0) ctx.moveTo(pts[i].x, pts[i].spendY);
      else {
        const mx = (pts[i - 1].x + pts[i].x) / 2;
        ctx.bezierCurveTo(mx, pts[i - 1].spendY, mx, pts[i].spendY, pts[i].x, pts[i].spendY);
      }
    }
    ctx.strokeStyle = colors.secondary;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();

    // Revenue smooth curve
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

    if (activeIdx >= 0 && pts[activeIdx]) {
      const ap = pts[activeIdx];
      ctx.save();
      ctx.setLineDash([3, 3]);
      ctx.strokeStyle = colors.copper;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(ap.x, pad.top);
      ctx.lineTo(ap.x, height - pad.bottom);
      ctx.stroke();
      ctx.restore();
    }

    ctx.direction = 'rtl';
    ctx.font = '600 10px "IBM Plex Sans Arabic", sans-serif';
    ctx.textAlign = 'center';
    pts.forEach((p, idx) => {
      const isHot = idx === activeIdx;
      ctx.beginPath();
      ctx.arc(p.x, p.y, isHot ? 5.2 : 3.5, 0, Math.PI * 2);
      ctx.fillStyle = isHot ? colors.copper : colors.core;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = isHot ? colors.text : colors.primaryBright;
      ctx.stroke();
      ctx.fillStyle = isHot ? colors.text : colors.muted;
      ctx.fillText(p.label, p.x, height - 6);
    });
  }

  renderFrame(-1);

  if (tooltipEl) {
    const handleMove = (clientX) => {
      const rect = canvas.getBoundingClientRect();
      const mx = clientX - rect.left;
      let nearest = 0;
      let minDist = Infinity;
      pts.forEach((p, idx) => {
        const dist = Math.abs(mx - p.x);
        if (dist < minDist) {
          minDist = dist;
          nearest = idx;
        }
      });
      const hit = pts[nearest];
      if (!hit) return;
      renderFrame(nearest);
      const d = hit.data;
      const roas = d.convSpend > 0 ? (d.convRevenue / d.convSpend).toFixed(2) : '0.00';
      tooltipEl.innerHTML = `
        <div style="font-weight:800;margin-bottom:2px;">${escapeHtml(d.month)}</div>
        <div>المبيعات: <span class="egp-val" style="color:var(--color-primary-bright)">${formatMoney(d.convRevenue, displayCurrency, currenciesMap)}</span></div>
        <div>الإنفاق: <span class="egp-val">${formatMoney(d.convSpend, displayCurrency, currenciesMap)}</span> • <span class="num" style="color:var(--color-copper)">${roas}x</span></div>
      `;
      tooltipEl.style.left = `${Math.min(Math.max(6, width - 190), Math.max(6, hit.x - 85))}px`;
      tooltipEl.style.top = `${Math.max(4, hit.y - 68)}px`;
      tooltipEl.classList.add('is-visible');
    };

    canvas.onmousemove = (e) => handleMove(e.clientX);
    canvas.ontouchmove = (e) => {
      if (e.touches?.[0]) handleMove(e.touches[0].clientX);
    };
    canvas.onmouseleave = () => {
      renderFrame(-1);
      tooltipEl.classList.remove('is-visible');
    };
    canvas.ontouchend = () => {
      renderFrame(-1);
      tooltipEl.classList.remove('is-visible');
    };
  }
}

export function drawTrendChart(canvas, tooltipEl, series, displayCurrency, currenciesMap) {
  const setup = setupCanvas(canvas, 240, 180);
  if (!setup) return;
  const { ctx, width, height } = setup;
  const colors = getThemeColors();

  if (!series.length) {
    ctx.direction = 'rtl';
    ctx.fillStyle = colors.muted;
    ctx.font = '700 14px "IBM Plex Sans Arabic", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('لا توجد بيانات مطابقة للفلاتر الحالية', width / 2, height / 2);
    return;
  }

  const maxVal = Math.max(...series.map((d) => Math.max(d.convRevenue, d.convSpend)), 1) * 1.15;
  const maxRoas = Math.max(...series.map((d) => (d.convSpend > 0 ? d.convRevenue / d.convSpend : 0)), 1) * 1.25;

  // Measure widest Y-axis label dynamically so currencies never clip
  ctx.direction = 'ltr';
  ctx.font = '600 10px "Plus Jakarta Sans", "IBM Plex Sans Arabic", sans-serif';
  const yLabels = [];
  let maxLabelW = 46;
  for (let i = 0; i <= 4; i += 1) {
    const label = compactMoneyAxis((maxVal * i) / 4, displayCurrency, currenciesMap);
    yLabels.push(label);
    maxLabelW = Math.max(maxLabelW, ctx.measureText(label).width);
  }

  const pad = { top: 24, right: 16, bottom: 34, left: Math.ceil(maxLabelW) + 16 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  ctx.textAlign = 'right';
  for (let i = 0; i <= 4; i += 1) {
    const ratio = i / 4;
    const y = pad.top + plotH - ratio * plotH;
    ctx.save();
    if (i > 0) ctx.setLineDash([4, 4]);
    ctx.strokeStyle = colors.grid;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(pad.left, y);
    ctx.lineTo(width - pad.right, y);
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = colors.muted;
    ctx.fillText(yLabels[i], pad.left - 8, y + 4);
  }

  const groupW = plotW / series.length;
  const barW = Math.min(18, Math.max(4, groupW * 0.25));
  const labelStep = groupW < 42 ? 2 : 1;
  const hitZones = [];

  ctx.direction = 'rtl';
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
    const handlePointer = (clientX, clientY) => {
      const rect = canvas.getBoundingClientRect();
      const mx = clientX - rect.left;
      const my = clientY - rect.top;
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
    canvas.onmousemove = (e) => handlePointer(e.clientX, e.clientY);
    canvas.ontouchmove = (e) => {
      if (e.touches?.[0]) handlePointer(e.touches[0].clientX, e.touches[0].clientY);
    };
    canvas.onmouseleave = () => tooltipEl.classList.remove('is-visible');
    canvas.ontouchend = () => tooltipEl.classList.remove('is-visible');
  }
}

export function drawPlatformChart(
  canvas,
  legendEl,
  tooltipEl,
  platformTotals,
  displayCurrency,
  currenciesMap,
  activePlatform = 'all',
) {
  const setup = setupCanvas(canvas, 160, 160);
  if (!setup) return;
  const { ctx, width, height } = setup;
  const colors = getThemeColors();

  const entries = platformTotals.filter((item) => item.revenue > 0);
  const grandTotal = entries.reduce((sum, item) => sum + item.revenue, 0);

  if (!entries.length || grandTotal === 0) {
    ctx.direction = 'rtl';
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
  const outerR = Math.min(width, height) * 0.44;
  const innerR = outerR * 0.64;

  let startAngle = -Math.PI / 2;
  const arcs = [];

  entries.forEach((item) => {
    const sliceAngle = (item.revenue / grandTotal) * Math.PI * 2;
    const endAngle = startAngle + sliceAngle;
    const fill = palette[item.platform] || colors.secondary;
    const isDimmed = activePlatform !== 'all' && item.platform !== activePlatform;
    const radiusBoost = activePlatform === item.platform ? 4 : 0;

    ctx.save();
    ctx.globalAlpha = isDimmed ? 0.35 : 1;
    ctx.beginPath();
    ctx.arc(cx, cy, outerR + radiusBoost, startAngle, endAngle);
    ctx.arc(cx, cy, innerR, endAngle, startAngle, true);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = colors.core;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.restore();

    arcs.push({ ...item, startAngle, endAngle, fill });
    startAngle = endAngle;
  });

  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.fillStyle = colors.muted;
  ctx.font = '700 11px "IBM Plex Sans Arabic", sans-serif';
  ctx.fillText('الإيرادات', cx, cy - 8);
  ctx.direction = 'ltr';
  ctx.fillStyle = colors.text;
  ctx.font = '800 12px "Plus Jakarta Sans", "IBM Plex Sans Arabic", sans-serif';
  ctx.fillText(compactMoneyAxis(grandTotal, displayCurrency, currenciesMap), cx, cy + 12);

  if (legendEl) {
    legendEl.innerHTML = entries
      .map((item) => {
        const pct = ((item.revenue / grandTotal) * 100).toFixed(1);
        const color = palette[item.platform] || colors.secondary;
        const isActive = activePlatform === item.platform;
        return `
          <button type="button" class="donut-legend-row${isActive ? ' is-active' : ''}" data-filter-platform="${escapeHtml(item.platform)}" title="اضغط للتصفية حسب ${escapeHtml(item.label)}">
            <span style="display:inline-flex;align-items:center;gap:0.4rem;font-weight:800;">
              <span class="legend-swatch" style="background:${color}"></span>
              <span class="ltr-val">${escapeHtml(item.label)}</span>
            </span>
            <span style="text-align:left;">
              <strong class="egp-val" style="display:block;font-size:0.78rem;">${formatMoney(item.revenue, displayCurrency, currenciesMap)}</strong>
              <span class="num" style="font-size:0.7rem;color:var(--text-muted);">${pct}%</span>
            </span>
          </button>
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
      if (dist < innerR || dist > outerR + 6) {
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

  const maxRev = Math.max(...converted.map((w) => Math.max(w.cRev, w.cSpend)), 1) * 1.18;

  ctx.direction = 'ltr';
  ctx.font = '600 10px "Plus Jakarta Sans", "IBM Plex Sans Arabic", sans-serif';
  const yLabels = [];
  let maxLabelW = 46;
  for (let i = 0; i <= 3; i += 1) {
    const label = compactMoneyAxis((maxRev * i) / 3, targetCur, currenciesMap);
    yLabels.push(label);
    maxLabelW = Math.max(maxLabelW, ctx.measureText(label).width);
  }

  const pad = { top: 26, right: 16, bottom: 30, left: Math.ceil(maxLabelW) + 14 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  ctx.textAlign = 'right';
  for (let i = 0; i <= 3; i += 1) {
    const ratio = i / 3;
    const y = pad.top + plotH - ratio * plotH;
    ctx.save();
    if (i > 0) ctx.setLineDash([4, 4]);
    ctx.strokeStyle = colors.grid;
    ctx.beginPath();
    ctx.moveTo(pad.left, y);
    ctx.lineTo(width - pad.right, y);
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = colors.muted;
    ctx.fillText(yLabels[i], pad.left - 8, y + 4);
  }

  // Inline compact legend at top right
  ctx.direction = 'rtl';
  ctx.font = '700 10px "IBM Plex Sans Arabic", sans-serif';
  ctx.fillStyle = colors.primary;
  ctx.fillRect(width - pad.right - 92, 6, 8, 8);
  ctx.fillStyle = colors.muted;
  ctx.textAlign = 'right';
  ctx.fillText('المبيعات', width - pad.right - 96, 13);

  ctx.fillStyle = colors.secondary;
  ctx.fillRect(width - pad.right - 146, 6, 8, 8);
  ctx.fillStyle = colors.muted;
  ctx.fillText('الإنفاق', width - pad.right - 150, 13);

  const stepW = plotW / converted.length;
  const pairBarW = Math.min(20, Math.max(7, stepW * 0.24));

  converted.forEach((w, idx) => {
    const cx = pad.left + idx * stepW + stepW / 2;
    const revH = Math.max(3, (w.cRev / maxRev) * plotH);
    const spendH = Math.max(3, (w.cSpend / maxRev) * plotH);

    // Side-by-side Spend (left) & Revenue (right)
    ctx.fillStyle = colors.secondary;
    ctx.beginPath();
    ctx.roundRect(cx - pairBarW - 2, pad.top + plotH - spendH, pairBarW, spendH, [4, 4, 0, 0]);
    ctx.fill();

    ctx.fillStyle = colors.primary;
    ctx.beginPath();
    ctx.roundRect(cx + 2, pad.top + plotH - revH, pairBarW, revH, [4, 4, 0, 0]);
    ctx.fill();

    ctx.direction = 'ltr';
    ctx.fillStyle = colors.copper;
    ctx.font = '800 10px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${w.roas}x`, cx, pad.top + plotH - revH - 6);

    ctx.direction = 'rtl';
    ctx.fillStyle = colors.muted;
    ctx.font = '600 10px "IBM Plex Sans Arabic", sans-serif';
    ctx.fillText(w.label, cx, height - 8);
  });
}
