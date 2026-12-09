/**
 * Zero-Dependency Interactive Canvas Charting Engine
 * High-DPI aware, Theme-reactive (Dark/Light), and Hover Tooltip enabled.
 */

function getThemeColors() {
  const styles = getComputedStyle(document.documentElement);
  return {
    primary: styles.getPropertyValue('--color-primary').trim() || '#10b981',
    secondary: styles.getPropertyValue('--color-secondary').trim() || '#6366f1',
    amber: styles.getPropertyValue('--color-amber').trim() || '#f59e0b',
    cyan: styles.getPropertyValue('--color-cyan').trim() || '#06b6d4',
    text: styles.getPropertyValue('--text-primary').trim() || '#f8fafc',
    muted: styles.getPropertyValue('--text-muted').trim() || '#64748b',
    grid: styles.getPropertyValue('--border-subtle').trim() || 'rgba(148,163,184,0.14)',
    card: styles.getPropertyValue('--bg-card').trim() || '#131c2e',
  };
}

function setupCanvas(canvas) {
  if (!canvas) return null;
  const rect = canvas.parentElement.getBoundingClientRect();
  const width = Math.max(240, Math.floor(rect.width));
  const height = Math.max(150, Math.floor(rect.height));
  const dpr = window.devicePixelRatio || 1;

  canvas.width = width * dpr;
  canvas.height = height * dpr;
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);
  return { ctx, width, height };
}

export function drawHeroSparkChart(canvas, monthlySeries) {
  const setup = setupCanvas(canvas);
  if (!setup || !monthlySeries?.length) return;
  const { ctx, width, height } = setup;
  const colors = getThemeColors();
  const slice = monthlySeries.slice(-6);

  const pad = { top: 18, right: 16, bottom: 26, left: 16 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;
  const maxRev = Math.max(...slice.map((d) => d.revenue), 1) * 1.12;

  const pts = slice.map((d, idx) => ({
    x: pad.left + (idx / Math.max(1, slice.length - 1)) * plotW,
    y: pad.top + plotH - (d.revenue / maxRev) * plotH,
    label: d.month,
    revenue: d.revenue,
  }));

  // Subtle horizontal grid lines
  ctx.strokeStyle = colors.grid;
  ctx.lineWidth = 1;
  for (let i = 0; i <= 3; i += 1) {
    const y = pad.top + (plotH / 3) * i;
    ctx.beginPath();
    ctx.moveTo(pad.left, y);
    ctx.lineTo(width - pad.right, y);
    ctx.stroke();
  }

  // Gradient fill
  const grad = ctx.createLinearGradient(0, pad.top, 0, height - pad.bottom);
  grad.addColorStop(0, 'rgba(16, 185, 129, 0.34)');
  grad.addColorStop(1, 'rgba(16, 185, 129, 0.0)');

  ctx.beginPath();
  ctx.moveTo(pts[0].x, height - pad.bottom);
  pts.forEach((p) => ctx.lineTo(p.x, p.y));
  ctx.lineTo(pts[pts.length - 1].x, height - pad.bottom);
  ctx.closePath();
  ctx.fillStyle = grad;
  ctx.fill();

  // Line stroke
  ctx.beginPath();
  pts.forEach((p, idx) => {
    if (idx === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  });
  ctx.strokeStyle = colors.primary;
  ctx.lineWidth = 2.6;
  ctx.stroke();

  // Data nodes & labels
  ctx.font = '600 11px Cairo, sans-serif';
  ctx.textAlign = 'center';
  pts.forEach((p) => {
    ctx.beginPath();
    ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
    ctx.fillStyle = colors.card;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = colors.primary;
    ctx.stroke();

    ctx.fillStyle = colors.muted;
    ctx.fillText(p.label, p.x, height - 6);
  });
}

export function drawTrendChart(canvas, tooltipEl, series, currencySymbol = '$') {
  const setup = setupCanvas(canvas);
  if (!setup) return;
  const { ctx, width, height } = setup;
  const colors = getThemeColors();

  if (!series.length) {
    ctx.fillStyle = colors.muted;
    ctx.font = '600 14px Cairo, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('لا توجد بيانات مطابقة للفلاتر الحالية', width / 2, height / 2);
    return;
  }

  const pad = { top: 24, right: 20, bottom: 34, left: 56 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;
  const maxVal = Math.max(...series.map((d) => Math.max(d.revenue, d.spend)), 1) * 1.15;
  const maxRoas = Math.max(...series.map((d) => (d.spend > 0 ? d.revenue / d.spend : 0)), 1) * 1.25;

  // Grid & Y-axis labels
  ctx.font = '500 11px Inter, sans-serif';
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

    const val = Math.round((maxVal * ratio) / 1000);
    ctx.fillStyle = colors.muted;
    ctx.fillText(`${currencySymbol}${val}K`, pad.left - 8, y + 4);
  }

  const groupW = plotW / series.length;
  const barW = Math.min(18, Math.max(6, groupW * 0.26));
  const hitZones = [];

  series.forEach((d, idx) => {
    const cx = pad.left + idx * groupW + groupW / 2;
    const spendH = (d.spend / maxVal) * plotH;
    const revH = (d.revenue / maxVal) * plotH;

    // Spend Bar
    ctx.fillStyle = colors.secondary;
    ctx.beginPath();
    ctx.roundRect(cx - barW - 2, pad.top + plotH - spendH, barW, spendH, [4, 4, 0, 0]);
    ctx.fill();

    // Revenue Bar
    ctx.fillStyle = colors.primary;
    ctx.beginPath();
    ctx.roundRect(cx + 2, pad.top + plotH - revH, barW, revH, [4, 4, 0, 0]);
    ctx.fill();

    // Month label
    ctx.fillStyle = colors.muted;
    ctx.font = '600 11px Cairo, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(d.month, cx, height - 10);

    hitZones.push({
      xStart: pad.left + idx * groupW,
      xEnd: pad.left + (idx + 1) * groupW,
      cx,
      data: d,
    });
  });

  // ROAS Overlay Line
  ctx.beginPath();
  series.forEach((d, idx) => {
    const cx = pad.left + idx * groupW + groupW / 2;
    const roas = d.spend > 0 ? d.revenue / d.spend : 0;
    const ry = pad.top + plotH - (roas / maxRoas) * plotH;
    if (idx === 0) ctx.moveTo(cx, ry);
    else ctx.lineTo(cx, ry);
  });
  ctx.strokeStyle = colors.amber;
  ctx.lineWidth = 2.2;
  ctx.stroke();

  series.forEach((d, idx) => {
    const cx = pad.left + idx * groupW + groupW / 2;
    const roas = d.spend > 0 ? d.revenue / d.spend : 0;
    const ry = pad.top + plotH - (roas / maxRoas) * plotH;
    ctx.beginPath();
    ctx.arc(cx, ry, 3.6, 0, Math.PI * 2);
    ctx.fillStyle = colors.amber;
    ctx.fill();
  });

  // Tooltip Interaction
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
      const roas = d.spend > 0 ? (d.revenue / d.spend).toFixed(2) : '0.00';
      tooltipEl.innerHTML = `
        <div style="font-weight:800;margin-bottom:4px;">${d.month}</div>
        <div>الإنفاق: <span class="num">${currencySymbol}${d.spend.toLocaleString('en-US')}</span></div>
        <div>الإيرادات: <span class="num" style="color:var(--color-primary)">${currencySymbol}${d.revenue.toLocaleString('en-US')}</span></div>
        <div>العائد: <span class="num" style="color:var(--color-amber)">${roas}x ROAS</span></div>
      `;
      tooltipEl.style.left = `${Math.min(width - 155, Math.max(8, mx - 70))}px`;
      tooltipEl.style.top = `${Math.max(8, my - 88)}px`;
      tooltipEl.classList.add('is-visible');
    };
    canvas.onmouseleave = () => tooltipEl.classList.remove('is-visible');
  }
}

export function drawPlatformChart(canvas, tooltipEl, platformTotals, currencySymbol = '$') {
  const setup = setupCanvas(canvas);
  if (!setup) return;
  const { ctx, width, height } = setup;
  const colors = getThemeColors();

  const entries = platformTotals.filter((item) => item.revenue > 0);
  const grandTotal = entries.reduce((sum, item) => sum + item.revenue, 0);

  if (!entries.length || grandTotal === 0) {
    ctx.fillStyle = colors.muted;
    ctx.font = '600 14px Cairo, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('لا توجد إيرادات للعرض', width / 2, height / 2);
    return;
  }

  const palette = {
    meta: '#3b82f6',
    tiktok: '#06b6d4',
    google: '#10b981',
    snapchat: '#f59e0b',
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

  // Center text
  ctx.textAlign = 'center';
  ctx.fillStyle = colors.muted;
  ctx.font = '600 11px Cairo, sans-serif';
  ctx.fillText('إجمالي الإيرادات', cx, cy - 8);
  ctx.fillStyle = colors.text;
  ctx.font = '800 15px Inter, sans-serif';
  ctx.fillText(`${currencySymbol}${Math.round(grandTotal / 1000)}K`, cx, cy + 14);

  // Side legend when wide enough
  if (width >= 360) {
    const lx = width * 0.64;
    let ly = Math.max(36, cy - (entries.length * 36) / 2);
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
      ctx.font = '500 11px Inter, sans-serif';
      ctx.fillText(`${currencySymbol}${Math.round(item.revenue).toLocaleString('en-US')}`, lx + 16, ly + 15);
      ly += 40;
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
        <div>الإيرادات: <span class="num">${currencySymbol}${Math.round(hit.revenue).toLocaleString('en-US')}</span></div>
        <div>الإنفاق: <span class="num">${currencySymbol}${Math.round(hit.spend).toLocaleString('en-US')}</span></div>
        <div>العائد: <span class="num" style="color:var(--color-primary)">${roas}x</span></div>
      `;
      tooltipEl.style.left = `${Math.min(width - 155, Math.max(8, mx - 60))}px`;
      tooltipEl.style.top = `${Math.max(8, my - 78)}px`;
      tooltipEl.classList.add('is-visible');
    };
    canvas.onmouseleave = () => tooltipEl.classList.remove('is-visible');
  }
}

export function drawWeeklyCaseChart(canvas, weeklyTrend = [], currencySymbol = '$') {
  const setup = setupCanvas(canvas);
  if (!setup || !weeklyTrend.length) return;
  const { ctx, width, height } = setup;
  const colors = getThemeColors();

  const pad = { top: 22, right: 18, bottom: 30, left: 52 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;
  const maxRev = Math.max(...weeklyTrend.map((w) => w.revenue), 1) * 1.15;

  ctx.font = '500 11px Inter, sans-serif';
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
    ctx.fillText(`${currencySymbol}${Math.round((maxRev * ratio) / 1000)}K`, pad.left - 8, y + 4);
  }

  const stepW = plotW / weeklyTrend.length;
  const barW = Math.min(34, stepW * 0.45);

  weeklyTrend.forEach((w, idx) => {
    const cx = pad.left + idx * stepW + stepW / 2;
    const revH = (w.revenue / maxRev) * plotH;
    const spendH = (w.spend / maxRev) * plotH;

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
