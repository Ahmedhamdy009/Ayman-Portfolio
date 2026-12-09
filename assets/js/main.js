import { escapeHtml, formatCurrency, formatRoas, loadSiteData } from './data-adapter.js';
import { initDashboard } from './dashboard.js';
import {
  initFeaturedCases,
  initPortfolioArchive,
  initSingleCaseStudy,
} from './portfolio.js';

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

  const toggleBtn = document.getElementById('theme-toggle');
  toggleBtn?.addEventListener('click', () => {
    const current = document.documentElement.getAttribute('data-theme') || 'dark';
    const next = current === 'dark' ? 'light' : 'dark';
    localStorage.setItem('ayman_portfolio_theme', next);
    apply(next);
  });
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
    { threshold: 0.12 },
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
  const { config, profile, campaigns, testimonials } = siteData;
  const currency = config?.brand?.currencySymbol || '$';

  // Hero text & trust metrics
  const hero = profile?.hero || {};
  const setText = (id, val) => {
    const el = document.getElementById(id);
    if (el && val) el.textContent = val;
  };

  setText('hero-availability', config?.brand?.availabilityText);
  setText('hero-headline-prefix', hero.headlinePrefix);
  setText('hero-headline-highlight', hero.headlineHighlight);
  setText('hero-subtitle', hero.subtitle);
  setText('hero-primary-cta', hero.primaryCta);
  setText('hero-secondary-cta', hero.secondaryCta);

  if (hero.previewSnapshot) {
    setText('preview-title', hero.previewSnapshot.title);
    setText('preview-badge', hero.previewSnapshot.badge);
    setText('preview-spend', hero.previewSnapshot.spend);
    setText('preview-revenue', hero.previewSnapshot.revenue);
    setText('preview-roas', hero.previewSnapshot.roas);
    setText('preview-delta-spend', hero.previewSnapshot.deltaSpend);
    setText('preview-delta-revenue', hero.previewSnapshot.deltaRevenue);
    setText('preview-delta-roas', hero.previewSnapshot.deltaRoas);
  }

  const trustRow = document.getElementById('hero-trust-row');
  if (trustRow) {
    trustRow.innerHTML = (hero.trustMetrics || [])
      .map(
        (item) => `
        <div class="hero-trust-item">
          <strong class="num">${escapeHtml(item.value)}</strong>
          <span>${escapeHtml(item.label)}</span>
        </div>`,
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

  // Aggregate Impact Grid
  const impactGrid = document.getElementById('aggregate-impact-grid');
  if (impactGrid && campaigns?.aggregateSummary) {
    const s = campaigns.aggregateSummary;
    const cards = [
      { label: 'إجمالي الإنفاق الإعلاني المُدار', value: formatCurrency(s.totalSpend, currency), note: 'عبر 4 منصات رئيسية' },
      { label: 'إجمالي المبيعات المحققة للعملاء', value: formatCurrency(s.totalRevenue, currency), note: 'إيرادات متتبعة بالبيكسل وCAPI' },
      { label: 'متوسط العائد الإجمالي ROAS', value: formatRoas(s.avgRoas), note: 'على مستوى كافة الحسابات' },
      { label: 'عدد الحملات الناجحة', value: `+${s.completedCampaigns}`, note: 'تجارة إلكترونية وخدمات' },
    ];
    impactGrid.innerHTML = cards
      .map(
        (c) => `
        <div class="impact-card">
          <span class="impact-label">${c.label}</span>
          <div class="impact-value num">${c.value}</div>
          <span class="impact-note">${c.note}</span>
        </div>`,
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
          <p>${escapeHtml(srv.description)}</p>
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
          <h3>${escapeHtml(step.title)}</h3>
          <p>${escapeHtml(step.description)}</p>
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
          <p class="testimonial-quote">"${escapeHtml(t.quote)}"</p>
          <footer class="testimonial-meta">
            <div class="testimonial-author">
              <strong>${escapeHtml(t.author)}</strong>
              <span>${escapeHtml(t.role)}</span>
            </div>
            <span class="badge badge-roas num">${escapeHtml(t.resultBadge)}</span>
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
          <div class="proof-header">
            <strong class="ltr-val" style="color:var(--text-primary);">${escapeHtml(snap.platform)}</strong>
            <span>${escapeHtml(snap.period)}</span>
          </div>
          <div style="font-size:0.84rem;color:var(--text-secondary);margin-bottom:0.6rem;">${escapeHtml(snap.accountName)}</div>
          <table class="proof-table">
            <tbody>
              ${(snap.rows || [])
                .map(
                  (r) => `
                  <tr>
                    <td class="ltr-val" style="color:var(--text-secondary);">${escapeHtml(r.label)}</td>
                    <td class="num" style="color:var(--color-primary);">${escapeHtml(r.value)}</td>
                  </tr>`,
                )
                .join('')}
            </tbody>
          </table>
        </div>`,
      )
      .join('');
  }

  // FAQ Accordion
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

  // Contact Form -> Smart WhatsApp / Static Feedback
  const form = document.getElementById('lead-contact-form');
  const feedback = document.getElementById('contact-form-feedback');
  if (form && feedback) {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const fd = new FormData(form);
      const name = fd.get('name');
      const phone = fd.get('phone');
      const business = fd.get('business');
      const budget = fd.get('budget');
      const goal = fd.get('goal');

      const waNum = config?.contact?.whatsappNumber || '';
      const message = encodeURIComponent(
        `مرحباً، أنا ${name}.\nرقم التواصل: ${phone}\nالنشاط/المتجر: ${business}\nالميزانية الشهرية: ${budget}\nالهدف: ${goal}`,
      );
      const waLink = waNum ? `https://wa.me/${waNum}?text=${message}` : '#contact';

      feedback.className = 'form-feedback is-success';
      feedback.innerHTML = `
        تم تجهيز طلبك بنجاح!
        ${waNum ? `<a href="${waLink}" target="_blank" rel="noopener noreferrer" style="text-decoration:underline;margin-inline-start:0.5rem;">اضغط هنا لإرسال التفاصيل مباشرة عبر واتساب</a>` : ''}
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
    populateBrandAndFooter(siteData);

    const page = document.body.dataset.page;
    if (page === 'home') {
      renderHomeSections(siteData);
      initDashboard(siteData);
      initFeaturedCases(siteData);
    } else if (page === 'portfolio') {
      initPortfolioArchive(siteData);
    } else if (page === 'case-study') {
      initSingleCaseStudy(siteData);
    }
  } catch (err) {
    console.error('Initialization failed:', err);
    initTheme('dark');
    const main = document.getElementById('main-content');
    if (main) {
      const notice = document.createElement('div');
      notice.className = 'container';
      notice.style.paddingBlock = '2rem';
      notice.innerHTML = `
        <div class="detail-card" style="border-color:var(--color-amber);">
          <h3>ملاحظة تشغيل البيانات الخارجية</h3>
          <p style="color:var(--text-secondary);margin-bottom:0;">
            يقرأ الموقع ملفات <span class="mono">data/*.json</span> عبر الخادم المحلي. لتشغيله محلياً بأمان بدون قيود المتصفح، شغّل الأمر <span class="mono">npm start</span> أو <span class="mono">python -m http.server 8080</span> داخل مجلد المشروع.
          </p>
        </div>
      `;
      main.prepend(notice);
    }
  }
}

bootstrap();
