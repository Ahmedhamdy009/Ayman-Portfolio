import {
  convertAmount,
  escapeHtml,
  formatDualMoney,
  formatMoney,
  loadSiteData,
} from './data-adapter.js';
import { initDashboard } from './dashboard.js';
import {
  initFeaturedCases,
  initPortfolioArchive,
  initSingleCaseStudy,
} from './portfolio.js';
import { initProfitSimulator } from './simulator.js';

function initTheme(defaultTheme = 'dark') {
  const saved = localStorage.getItem('ayman_portfolio_theme_v6');
  const initial = saved || defaultTheme;
  const apply = (theme) => {
    document.documentElement.setAttribute('data-theme', theme);
    const icon = document.getElementById('theme-icon');
    if (icon) icon.textContent = theme === 'dark' ? '☀' : '☾';
    window.dispatchEvent(new CustomEvent('themechange', { detail: { theme } }));
  };

  apply(initial);

  document.getElementById('theme-toggle')?.addEventListener('click', () => {
    const current = document.documentElement.getAttribute('data-theme') || 'dark';
    const next = current === 'dark' ? 'light' : 'dark';
    localStorage.setItem('ayman_portfolio_theme_v6', next);
    apply(next);
  });
}

function initCurrencyController(config) {
  const select = document.getElementById('currency-display-select');
  const currenciesMap = config?.currency?.currencies || {};
  const defaultDisplay = config?.currency?.defaultDisplay || 'EGP';
  let activeDisplay = localStorage.getItem('ayman_portfolio_currency') || defaultDisplay;

  if (select) {
    const options = Object.values(currenciesMap).map(
      (c) => `<option value="${escapeHtml(c.code)}">${escapeHtml(c.code === 'EGP' ? 'ج.م (كله مصري)' : `${c.symbol} ${c.name}`)}</option>`,
    );
    options.push('<option value="ORIGINAL">العملة الأصلية لكل حملة</option>');
    select.innerHTML = options.join('');
    select.value = activeDisplay;

    select.addEventListener('change', (e) => {
      activeDisplay = e.target.value;
      localStorage.setItem('ayman_portfolio_currency', activeDisplay);
      window.dispatchEvent(new CustomEvent('currencychange', { detail: { currency: activeDisplay } }));
    });
  }

  return () => activeDisplay;
}

function initNavigation() {
  const navToggle = document.getElementById('nav-toggle');
  const navLinks = document.getElementById('nav-links');
  if (!navToggle || !navLinks) return;

  navToggle.addEventListener('click', () => {
    const open = navLinks.classList.toggle('is-open');
    navToggle.setAttribute('aria-expanded', String(open));
  });

  navLinks.addEventListener('click', (e) => {
    if (e.target.tagName === 'A') {
      navLinks.classList.remove('is-open');
      navToggle.setAttribute('aria-expanded', 'false');
    }
  });

  // Scroll-Spy for active section highlight
  const sectionLinks = [...navLinks.querySelectorAll('a[href^="#"]')];
  if (sectionLinks.length && 'IntersectionObserver' in window) {
    const map = new Map(
      sectionLinks
        .map((a) => [document.querySelector(a.getAttribute('href')), a])
        .filter(([sec]) => Boolean(sec)),
    );
    const spy = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            sectionLinks.forEach((l) => l.classList.remove('is-active'));
            map.get(entry.target)?.classList.add('is-active');
          }
        });
      },
      { rootMargin: '-35% 0px -55% 0px' },
    );
    map.forEach((_, sec) => spy.observe(sec));
  }
}

function initSpotlightTracking() {
  document.addEventListener('mousemove', (e) => {
    const card = e.target.closest('.spotlight-card');
    if (!card) return;
    const rect = card.getBoundingClientRect();
    card.style.setProperty('--spot-x', `${e.clientX - rect.left}px`);
    card.style.setProperty('--spot-y', `${e.clientY - rect.top}px`);
  });
}

function initCairoClock() {
  const el = document.getElementById('owner-cairo-time');
  if (!el) return;
  const update = () => {
    try {
      const now = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Africa/Cairo',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      }).format(new Date());
      el.textContent = `القاهرة ${now}`;
    } catch {
      el.textContent = 'القاهرة، مصر';
    }
  };
  update();
  setInterval(update, 30000);
}

function initScrollReveal() {
  const targets = document.querySelectorAll('[data-reveal]');
  if (!targets.length || !('IntersectionObserver' in window)) {
    targets.forEach((el) => el.classList.add('is-visible'));
    return;
  }
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.08 },
  );
  targets.forEach((el) => observer.observe(el));
}

function populateBrandAndFooter(siteData) {
  const { config } = siteData;
  const brand = config?.brand || {};
  const contact = config?.contact || {};

  const setText = (id, val) => {
    const el = document.getElementById(id);
    if (el && val) el.textContent = val;
  };

  setText('brand-monogram', brand.monogram);
  setText('brand-name', brand.name);
  setText('brand-role', brand.roleBadge);
  setText('footer-copyright', `© ${brand.copyrightYear || '2026'} ${brand.name || ''} — ${contact.location || ''}`);

  const footerLinks = document.getElementById('footer-links-inline');
  if (footerLinks) {
    const socials = (contact.socials || [])
      .map((s) => `<a href="${escapeHtml(s.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(s.label)}</a>`)
      .join('');
    footerLinks.innerHTML = `
      <a href="https://wa.me/${escapeHtml(contact.whatsappNumber || '')}" target="_blank" rel="noopener noreferrer" class="ltr-val">${escapeHtml(contact.whatsappDisplay || '')}</a>
      <a href="mailto:${escapeHtml(contact.email || '')}">${escapeHtml(contact.email || '')}</a>
      ${socials}
    `;
  }
}

function formatCompactMoney(amount, currencyCode, currenciesMap) {
  const meta = currenciesMap?.[currencyCode] || { symbol: currencyCode, position: 'after' };
  let txt = '';
  if (amount >= 1_000_000) txt = `${(amount / 1_000_000).toFixed(1)}M`;
  else if (amount >= 1_000) txt = `${Math.round(amount / 1_000)}K`;
  else txt = Math.round(amount).toLocaleString('en-US');
  return meta.position === 'before' ? `${meta.symbol}${txt}` : `${txt} ${meta.symbol}`;
}

function renderDynamicCurrencyText(siteData, getDisplayCurrency) {
  const { config, profile, testimonials } = siteData;
  const currenciesMap = config?.currency?.currencies || {};
  const displayMode = getDisplayCurrency();
  const targetCur = displayMode === 'ORIGINAL' ? (config?.currency?.primary || 'EGP') : displayMode;

  const trustRow = document.getElementById('hero-trust-row');
  if (trustRow) {
    trustRow.innerHTML = (profile?.hero?.trustMetrics || [])
      .map((item) => {
        let displayVal = item.value || '';
        if (item.type === 'money') {
          const converted = convertAmount(item.amount, item.currency || 'EGP', targetCur, currenciesMap);
          displayVal = `${formatCompactMoney(converted, targetCur, currenciesMap)}${item.suffix || ''}`;
        }
        return `
          <div class="hero-metric-item">
            <strong class="egp-val">${escapeHtml(displayVal)}</strong>
            <span>${escapeHtml(item.label)}</span>
          </div>`;
      })
      .join('');
  }

  const snapGrid = document.getElementById('snapshots-grid');
  if (snapGrid) {
    snapGrid.innerHTML = (testimonials?.snapshots || [])
      .map((snap) => {
        const snapCur = snap.currency || 'EGP';
        return `
        <div class="proof-card">
          <div style="display:flex;justify-content:space-between;font-size:0.78rem;color:var(--text-muted);margin-bottom:0.45rem;">
            <strong class="ltr-val" style="color:var(--text-primary);">${escapeHtml(snap.platform)}</strong>
            <span>${escapeHtml(snap.period)}</span>
          </div>
          <div style="font-size:0.82rem;color:var(--text-secondary);margin-bottom:0.6rem;">${escapeHtml(snap.accountName)}</div>
          <table class="proof-table">
            <tbody>
              ${(snap.rows || [])
                .map((r) => {
                  let valStr = r.text || '';
                  let subStr = '';
                  if (typeof r.amount === 'number') {
                    const dual = formatDualMoney(r.amount, snapCur, displayMode, currenciesMap, r.decimals || 0);
                    valStr = dual.primary;
                    subStr = dual.secondary ? ` (${dual.secondary})` : '';
                  }
                  return `
                    <tr>
                      <td class="ltr-val" style="color:var(--text-secondary);">${escapeHtml(r.label)}</td>
                      <td class="egp-val" style="color:var(--color-primary-bright);">
                        ${escapeHtml(valStr)}
                        ${subStr ? `<span style="font-size:0.7rem;color:var(--color-copper);font-weight:700;">${escapeHtml(subStr)}</span>` : ''}
                      </td>
                    </tr>`;
                })
                .join('')}
            </tbody>
          </table>
        </div>`;
      })
      .join('');
  }
}

function renderHomeSections(siteData, getDisplayCurrency) {
  const { config, profile, testimonials } = siteData;
  const setText = (id, val) => {
    const el = document.getElementById(id);
    if (el && val) el.textContent = val;
  };

  const hero = profile?.hero || {};
  setText('hero-availability', config?.brand?.availabilityText);
  setText('hero-headline-prefix', hero.headlinePrefix);
  setText('hero-headline-highlight', hero.headlineHighlight);
  setText('hero-subtitle', hero.subtitle);
  setText('hero-primary-cta', hero.primaryCta);
  setText('hero-secondary-cta', hero.secondaryCta);

  const owner = config?.owner || {};
  const photoEl = document.getElementById('owner-photo-img');
  if (photoEl && owner.photoUrl) {
    photoEl.src = owner.photoUrl;
    photoEl.alt = owner.photoAlt || config?.brand?.name || '';
  }
  setText('owner-card-name', config?.brand?.name);
  setText('owner-card-city', owner.city);
  setText('owner-card-exp', owner.experience);
  setText('owner-card-spec', owner.specialty);

  const creativeGrid = document.getElementById('creative-lab-grid');
  if (creativeGrid) {
    creativeGrid.innerHTML = (profile?.creativeLab || [])
      .map(
        (item) => `
        <article class="creative-card spotlight-card">
          <div style="display:flex;justify-content:space-between;gap:0.5rem;flex-wrap:wrap;">
            <span class="badge badge-platform ltr-val">${escapeHtml(item.platform)}</span>
            <span class="badge badge-roas">${escapeHtml(item.result)}</span>
          </div>
          <h3 style="margin:0;font-size:1.02rem;">${escapeHtml(item.angle)}</h3>
          <span style="font-size:0.78rem;color:var(--text-muted);">${escapeHtml(item.niche)}</span>
          <div class="hook-box">${escapeHtml(item.hook)}</div>
          <div class="creative-bars">
            <div class="hero-live-cell">
              <span class="mini-kpi-label">Hook Rate</span>
              <strong class="num" style="color:var(--color-primary-bright)">${escapeHtml(item.hookRate)}</strong>
            </div>
            <div class="hero-live-cell">
              <span class="mini-kpi-label">Hold Rate</span>
              <strong class="num" style="color:var(--color-secondary)">${escapeHtml(item.holdRate)}</strong>
            </div>
          </div>
        </article>`,
      )
      .join('');
  }

  const testGrid = document.getElementById('testimonials-grid');
  if (testGrid) {
    testGrid.innerHTML = (testimonials?.testimonials || [])
      .map(
        (t) => `
        <blockquote class="testimonial-card spotlight-card" style="margin:0;">
          <p style="margin:0;font-size:0.93rem;">"${escapeHtml(t.quote)}"</p>
          <footer class="testimonial-meta">
            <div>
              <strong style="display:block;font-size:0.9rem;">${escapeHtml(t.author)}</strong>
              <span style="font-size:0.78rem;color:var(--text-muted);">${escapeHtml(t.role)}</span>
            </div>
            <span class="badge badge-roas egp-val">${escapeHtml(t.resultBadge)}</span>
          </footer>
        </blockquote>`,
      )
      .join('');
  }

  renderDynamicCurrencyText(siteData, getDisplayCurrency);
  window.addEventListener('currencychange', () => renderDynamicCurrencyText(siteData, getDisplayCurrency));

  const form = document.getElementById('lead-contact-form');
  const feedback = document.getElementById('contact-form-feedback');
  if (form && feedback) {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const fd = new FormData(form);
      const waNum = config?.contact?.whatsappNumber || '';
      const message = encodeURIComponent(
        `مرحباً أيمن، أنا ${fd.get('name')}.\nرقم الواتساب: ${fd.get('phone')}\nالنشاط: ${fd.get('business')}\nالميزانية الشهرية: ${fd.get('budget')}\nالهدف: ${fd.get('goal')}`,
      );
      const waLink = waNum ? `https://wa.me/${waNum}?text=${message}` : '#contact';

      feedback.className = 'form-feedback is-success';
      feedback.innerHTML = `
        تم تجهيز رسالتك بنجاح!
        ${waNum ? `<a href="${waLink}" target="_blank" rel="noopener noreferrer" style="text-decoration:underline;margin-inline-start:0.5rem;">اضغط هنا للإرسال على واتساب مباشرة</a>` : ''}
      `;
    });
  }
}

async function bootstrap() {
  initNavigation();
  initScrollReveal();
  initSpotlightTracking();
  initCairoClock();

  try {
    const siteData = await loadSiteData();
    initTheme(siteData.config?.brand?.defaultTheme || 'dark');
    const getDisplayCurrency = initCurrencyController(siteData.config);
    populateBrandAndFooter(siteData);

    const page = document.body.dataset.page;
    if (page === 'home') {
      renderHomeSections(siteData, getDisplayCurrency);
      initDashboard(siteData, getDisplayCurrency);
      initFeaturedCases(siteData, getDisplayCurrency);
      initProfitSimulator(siteData);
    } else if (page === 'portfolio') {
      initPortfolioArchive(siteData, getDisplayCurrency);
    } else if (page === 'case-study') {
      initSingleCaseStudy(siteData, getDisplayCurrency);
    }
  } catch (err) {
    console.error('Initialization failed:', err);
    initTheme('dark');
  }
}

bootstrap();
