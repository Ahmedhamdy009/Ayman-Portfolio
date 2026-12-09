import {
  convertAmount,
  escapeHtml,
  formatDualMoney,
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
  const saved = localStorage.getItem('ayman_portfolio_theme_v9');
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
    localStorage.setItem('ayman_portfolio_theme_v9', next);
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
      (c) => `<option value="${escapeHtml(c.code)}">${escapeHtml(c.code === 'EGP' ? 'ج.م (مصري)' : `${c.symbol} ${c.code}`)}</option>`,
    );
    options.push('<option value="ORIGINAL">العملة الأصلية</option>');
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
  const mobileDrawer = document.getElementById('mobile-drawer-nav');
  const desktopNav = document.getElementById('nav-links');

  if (navToggle && mobileDrawer) {
    const setOpen = (open) => {
      mobileDrawer.classList.toggle('is-open', open);
      navToggle.setAttribute('aria-expanded', String(open));
      document.body.style.overflow = open ? 'hidden' : '';
    };

    navToggle.addEventListener('click', () => {
      setOpen(!mobileDrawer.classList.contains('is-open'));
    });

    mobileDrawer.addEventListener('click', (e) => {
      if (e.target.tagName === 'A') setOpen(false);
    });
  }

  if (desktopNav && 'IntersectionObserver' in window) {
    const sectionLinks = [...desktopNav.querySelectorAll('a[href^="#"]')];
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

function formatCompactMoney(amount, currencyCode, currenciesMap, prefix = '') {
  const meta = currenciesMap?.[currencyCode] || { symbol: currencyCode, position: 'after' };
  let txt = '';
  if (amount >= 1_000_000) txt = `${(amount / 1_000_000).toFixed(1)}M`;
  else if (amount >= 1_000) txt = `${Math.round(amount / 1_000)}K`;
  else txt = Math.round(amount).toLocaleString('en-US');
  const moneyStr = meta.position === 'before' ? `${meta.symbol}${txt}` : `${txt} ${meta.symbol}`;
  return `${prefix}${moneyStr}`;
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
          displayVal = formatCompactMoney(converted, targetCur, currenciesMap, item.suffix === '+' ? '+' : '');
        }
        return `
          <div class="bezel-shell">
            <div class="bezel-core hero-metric-box">
              <strong class="egp-val">${escapeHtml(displayVal)}</strong>
              <span>${escapeHtml(item.label)}</span>
            </div>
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
  setText('hero-primary-cta-text', hero.primaryCta);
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
      .map((item) => {
        const hookPct = Math.min(100, Math.max(12, parseFloat(item.hookRate) || 35));
        const holdPct = Math.min(100, Math.max(10, parseFloat(item.holdRate) || 20));
        return `
        <article class="bezel-shell bezel-shell--interactive">
          <div class="bezel-core ad-mockup-core">
            <div style="display:flex;justify-content:space-between;gap:0.5rem;flex-wrap:wrap;">
              <span class="badge badge-platform ltr-val">${escapeHtml(item.platform)}</span>
              <span class="badge badge-roas">${escapeHtml(item.result)}</span>
            </div>
            <div>
              <h3 style="margin:0 0 0.25rem;font-size:1.05rem;">${escapeHtml(item.angle)}</h3>
              <span style="font-size:0.78rem;color:var(--text-muted);">${escapeHtml(item.niche)}</span>
            </div>
            <div class="reel-frame">
              <div class="reel-play-badge">▶ <span>الافتتاحية المصرية (0:00 – 0:03)</span></div>
              <p class="hook-quote">${escapeHtml(item.hook)}</p>
            </div>
            <div class="creative-bars">
              <div class="deck-mini-box">
                <span class="mini-kpi-label">Hook Rate</span>
                <strong class="num" style="color:var(--color-primary-bright)">${escapeHtml(item.hookRate)}</strong>
                <div class="meter-track"><div class="meter-fill" style="width:${hookPct}%"></div></div>
              </div>
              <div class="deck-mini-box">
                <span class="mini-kpi-label">Hold Rate</span>
                <strong class="num" style="color:var(--text-primary)">${escapeHtml(item.holdRate)}</strong>
                <div class="meter-track"><div class="meter-fill" style="width:${holdPct}%"></div></div>
              </div>
            </div>
            ${item.bodyScript ? `
            <details class="reel-playbook">
              <summary>
                <span>هيكل الفيديو والفلترة (Body + CTA)</span>
                <span aria-hidden="true">⌄</span>
              </summary>
              <div class="reel-playbook-body">
                <div><strong style="color:var(--text-primary);">جسم الإعلان:</strong> ${escapeHtml(item.bodyScript)}</div>
                <div><strong style="color:var(--color-primary-bright);">الدعوة للشراء:</strong> ${escapeHtml(item.ctaFilter || '')}</div>
              </div>
            </details>` : ''}
          </div>
        </article>`;
      })
      .join('');
  }

  const testGrid = document.getElementById('testimonials-grid');
  if (testGrid) {
    testGrid.innerHTML = (testimonials?.testimonials || [])
      .map(
        (t) => `
        <div class="bezel-shell bezel-shell--interactive">
          <blockquote class="bezel-core testimonial-core" style="margin:0;">
            <p style="margin:0;font-size:0.94rem;">"${escapeHtml(t.quote)}"</p>
            <footer class="testimonial-meta">
              <div>
                <strong style="display:block;font-size:0.9rem;">${escapeHtml(t.author)}</strong>
                <span style="font-size:0.78rem;color:var(--text-muted);">${escapeHtml(t.role)}</span>
              </div>
              <span class="badge badge-roas egp-val">${escapeHtml(t.resultBadge)}</span>
            </footer>
          </blockquote>
        </div>`,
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

function initMicroInteractions() {
  const progressBar = document.getElementById('scroll-progress-bar');
  if (progressBar) {
    let ticking = false;
    const updateProgress = () => {
      const doc = document.documentElement;
      const scrollable = Math.max(1, doc.scrollHeight - window.innerHeight);
      const ratio = Math.min(1, Math.max(0, window.scrollY / scrollable));
      progressBar.style.transform = `scaleX(${ratio})`;
      ticking = false;
    };
    window.addEventListener(
      'scroll',
      () => {
        if (!ticking) {
          ticking = true;
          requestAnimationFrame(updateProgress);
        }
      },
      { passive: true },
    );
    updateProgress();
  }

  // Subtle GPU spotlight glare on interactive Double-Bezel shells
  if (window.matchMedia?.('(hover: hover)').matches) {
    document.addEventListener(
      'pointermove',
      (e) => {
        const card = e.target.closest?.('.bezel-shell--interactive');
        if (!card) return;
        const rect = card.getBoundingClientRect();
        card.style.setProperty('--mx', `${e.clientX - rect.left}px`);
        card.style.setProperty('--my', `${e.clientY - rect.top}px`);
      },
      { passive: true },
    );
  }
}

function applyConsultQueryPrefill(siteData) {
  const params = new URLSearchParams(window.location.search);
  const consultId = params.get('consult');
  if (!consultId) return;
  const item = (siteData.campaigns?.caseStudies || []).find((c) => c.id === consultId);
  const goalField = document.getElementById('lead-goal');
  if (item && goalField) {
    goalField.value = `أرغب في خطة إعلانية مشابهة لمشروع: ${item.title} (${item.roas.toFixed(2)}x ROAS)`;
  }
}

async function bootstrap() {
  initNavigation();
  initCairoClock();
  initMicroInteractions();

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
      applyConsultQueryPrefill(siteData);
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
