import {
  convertAmount,
  escapeHtml,
  formatMoney,
  formatRoas,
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
  const saved = localStorage.getItem('ayman_portfolio_theme');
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
    localStorage.setItem('ayman_portfolio_theme', next);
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
    { threshold: 0.1 },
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
  setText('footer-monogram', brand.monogram);
  setText('brand-name', brand.name);
  setText('brand-role', brand.roleBadge);
  setText('footer-brand-name', brand.fullName);
  setText('footer-location', contact.location);
  setText('footer-copyright', `© ${brand.copyrightYear || '2026'} ${brand.name || ''} — جميع الحقوق محفوظة.`);

  const socialsList = document.getElementById('footer-socials-list');
  if (socialsList) {
    const socialsHtml = (contact.socials || [])
      .map(
        (s) =>
          `<li><a href="${escapeHtml(s.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(s.label)}</a></li>`,
      )
      .join('');
    socialsList.innerHTML = `
      <li><a href="mailto:${escapeHtml(contact.email || '')}">${escapeHtml(contact.email || '')}</a></li>
      <li><a href="https://wa.me/${escapeHtml(contact.whatsappNumber || '')}" target="_blank" rel="noopener noreferrer" class="ltr-val">${escapeHtml(contact.whatsappDisplay || '')}</a></li>
      ${socialsHtml}
    `;
  }

  const floatingWa = document.getElementById('floating-wa-link');
  if (floatingWa && contact.whatsappNumber) {
    floatingWa.href = `https://wa.me/${contact.whatsappNumber}`;
    floatingWa.target = '_blank';
    floatingWa.rel = 'noopener noreferrer';
  }
}

function renderHomeSections(siteData) {
  const { config, profile, testimonials } = siteData;
  const currenciesMap = config?.currency?.currencies || {};

  const setText = (id, val) => {
    const el = document.getElementById(id);
    if (el && val) el.textContent = val;
  };

  // Telemetry Ticker
  const tickerTrack = document.getElementById('telemetry-ticker-track');
  if (tickerTrack && profile?.telemetryTicker?.length) {
    const items = [...profile.telemetryTicker, ...profile.telemetryTicker]
      .map(
        (t) => `
        <span class="telemetry-item">
          <span class="telemetry-tag ltr-val">${escapeHtml(t.tag)}</span>
          <span>${escapeHtml(t.text)}</span>
        </span>`,
      )
      .join('');
    tickerTrack.innerHTML = items;
  }

  // Hero
  const hero = profile?.hero || {};
  setText('hero-availability', config?.brand?.availabilityText);
  setText('hero-headline-prefix', hero.headlinePrefix);
  setText('hero-headline-highlight', hero.headlineHighlight);
  setText('hero-subtitle', hero.subtitle);
  setText('hero-primary-cta', hero.primaryCta);
  setText('hero-secondary-cta', hero.secondaryCta);

  if (hero.previewSnapshot) {
    setText('preview-title', hero.previewSnapshot.title);
    setText('preview-badge', hero.previewSnapshot.badge);
  }

  const trustRow = document.getElementById('hero-trust-row');
  if (trustRow) {
    trustRow.innerHTML = (hero.trustMetrics || [])
      .map(
        (item) => `
        <div class="hero-trust-item">
          <strong class="egp-val">${escapeHtml(item.value)}</strong>
          <span>${escapeHtml(item.label)}</span>
        </div>`,
      )
      .join('');
  }

  // Exchange Rate Chips inside Bento FX card
  const fxRow = document.getElementById('fx-rates-row');
  if (fxRow) {
    fxRow.innerHTML = Object.values(currenciesMap)
      .filter((c) => c.code !== 'EGP')
      .map(
        (c) =>
          `<span class="fx-chip num">1 ${escapeHtml(c.code)} = ${c.rateToEgp} ج.م</span>`,
      )
      .join('');
  }

  // Platforms Strip
  const platformsList = document.getElementById('platforms-strip-list');
  if (platformsList) {
    platformsList.innerHTML = (profile?.platforms || [])
      .map(
        (p) => `
        <span class="platform-chip ltr-val">
          <span class="platform-dot" style="background:${escapeHtml(p.color)}"></span>
          ${escapeHtml(p.name)}
        </span>`,
      )
      .join('');
  }

  // Creative Hook Lab
  const creativeGrid = document.getElementById('creative-lab-grid');
  if (creativeGrid) {
    creativeGrid.innerHTML = (profile?.creativeLab || [])
      .map(
        (item) => `
        <article class="creative-card">
          <div style="display:flex;justify-content:space-between;gap:0.5rem;flex-wrap:wrap;">
            <span class="badge badge-platform ltr-val">${escapeHtml(item.platform)}</span>
            <span class="badge badge-roas">${escapeHtml(item.result)}</span>
          </div>
          <h3 style="margin:0;font-size:1.02rem;">${escapeHtml(item.angle)}</h3>
          <span style="font-size:0.78rem;color:var(--text-muted);">${escapeHtml(item.niche)}</span>
          <div class="hook-box">${escapeHtml(item.hook)}</div>
          <div class="creative-bars">
            <div class="mini-kpi">
              <span class="mini-kpi-label">Hook Rate (أول 3 ثوانٍ)</span>
              <strong class="num" style="color:var(--color-primary)">${escapeHtml(item.hookRate)}</strong>
            </div>
            <div class="mini-kpi">
              <span class="mini-kpi-label">Hold Rate (الاحتفاظ)</span>
              <strong class="num" style="color:var(--color-cyan)">${escapeHtml(item.holdRate)}</strong>
            </div>
          </div>
        </article>`,
      )
      .join('');
  }

  // Services
  const servicesGrid = document.getElementById('services-grid');
  if (servicesGrid) {
    servicesGrid.innerHTML = (profile?.services || [])
      .map(
        (srv) => `
        <article class="service-card">
          <div class="service-icon num">${escapeHtml(srv.icon)}</div>
          <h3>${escapeHtml(srv.title)}</h3>
          <p style="color:var(--text-secondary);">${escapeHtml(srv.description)}</p>
          <ul class="service-list">
            ${(srv.deliverables || []).map((d) => `<li>${escapeHtml(d)}</li>`).join('')}
          </ul>
        </article>`,
      )
      .join('');
  }

  // Methodology
  const methodGrid = document.getElementById('methodology-grid');
  if (methodGrid) {
    methodGrid.innerHTML = (profile?.methodology || [])
      .map(
        (step) => `
        <article class="step-card">
          <span class="step-num num">${escapeHtml(step.step)}</span>
          <h3 style="margin:0 0 0.45rem;">${escapeHtml(step.title)}</h3>
          <p style="margin:0;color:var(--text-secondary);font-size:0.88rem;">${escapeHtml(step.description)}</p>
        </article>`,
      )
      .join('');
  }

  // Testimonials & Snapshots
  const testGrid = document.getElementById('testimonials-grid');
  if (testGrid) {
    testGrid.innerHTML = (testimonials?.testimonials || [])
      .map(
        (t) => `
        <blockquote class="testimonial-card" style="margin:0;">
          <p style="margin:0;font-size:0.94rem;">"${escapeHtml(t.quote)}"</p>
          <footer class="testimonial-meta">
            <div>
              <strong style="display:block;font-size:0.92rem;">${escapeHtml(t.author)}</strong>
              <span style="font-size:0.78rem;color:var(--text-muted);">${escapeHtml(t.role)}</span>
            </div>
            <span class="badge badge-roas egp-val">${escapeHtml(t.resultBadge)}</span>
          </footer>
        </blockquote>`,
      )
      .join('');
  }

  const snapGrid = document.getElementById('snapshots-grid');
  if (snapGrid) {
    snapGrid.innerHTML = (testimonials?.snapshots || [])
      .map(
        (snap) => `
        <div class="proof-card">
          <div style="display:flex;justify-content:space-between;font-size:0.8rem;color:var(--text-muted);margin-bottom:0.5rem;">
            <strong class="ltr-val" style="color:var(--text-primary);">${escapeHtml(snap.platform)}</strong>
            <span>${escapeHtml(snap.period)}</span>
          </div>
          <div style="font-size:0.82rem;color:var(--text-secondary);margin-bottom:0.6rem;">${escapeHtml(snap.accountName)}</div>
          <table class="proof-table">
            <tbody>
              ${(snap.rows || [])
                .map(
                  (r) => `
                  <tr>
                    <td class="ltr-val" style="color:var(--text-secondary);">${escapeHtml(r.label)}</td>
                    <td class="egp-val" style="color:var(--color-primary);">${escapeHtml(r.value)}</td>
                  </tr>`,
                )
                .join('')}
            </tbody>
          </table>
        </div>`,
      )
      .join('');
  }

  // FAQ
  const faqList = document.getElementById('faq-list');
  if (faqList) {
    faqList.innerHTML = (profile?.faqs || [])
      .map(
        (f, idx) => `
        <div class="faq-item ${idx === 0 ? 'is-open' : ''}">
          <button class="faq-btn" type="button" aria-expanded="${idx === 0 ? 'true' : 'false'}">
            <span>${escapeHtml(f.question)}</span>
            <span class="faq-icon" aria-hidden="true">+</span>
          </button>
          <div class="faq-panel">${escapeHtml(f.answer)}</div>
        </div>`,
      )
      .join('');

    faqList.addEventListener('click', (e) => {
      const btn = e.target.closest('.faq-btn');
      if (!btn) return;
      const item = btn.closest('.faq-item');
      const isOpen = item.classList.toggle('is-open');
      btn.setAttribute('aria-expanded', String(isOpen));
    });
  }

  // Contact Form
  const form = document.getElementById('lead-contact-form');
  const feedback = document.getElementById('contact-form-feedback');
  if (form && feedback) {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const fd = new FormData(form);
      const waNum = config?.contact?.whatsappNumber || '';
      const message = encodeURIComponent(
        `مرحباً، أنا ${fd.get('name')}.\nرقم التواصل: ${fd.get('phone')}\nالنشاط/المتجر: ${fd.get('business')}\nالميزانية الشهرية: ${fd.get('budget')}\nالهدف: ${fd.get('goal')}`,
      );
      const waLink = waNum ? `https://wa.me/${waNum}?text=${message}` : '#contact';

      feedback.className = 'form-feedback is-success';
      feedback.innerHTML = `
        تم تجهيز طلبك بنجاح!
        ${waNum ? `<a href="${waLink}" target="_blank" rel="noopener noreferrer" style="text-decoration:underline;margin-inline-start:0.5rem;">اضغط هنا لإرسال التفاصيل عبر واتساب</a>` : ''}
      `;
    });
  }
}

async function bootstrap() {
  initNavigation();
  initScrollReveal();

  try {
    const siteData = await loadSiteData();
    initTheme(siteData.config?.brand?.defaultTheme || 'dark');
    const getDisplayCurrency = initCurrencyController(siteData.config);
    populateBrandAndFooter(siteData);

    const page = document.body.dataset.page;
    if (page === 'home') {
      renderHomeSections(siteData);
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
