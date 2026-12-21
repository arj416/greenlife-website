/**
 * Green Life LTD — Interactive Seasonal Lawn + Snow Bundle Builder
 * Estimates monthly & seasonal CAD pricing across GTA property sizes
 * and hands off exact bundle selections to #quoteForm / /contact in 1 click.
 */

(function () {
  'use strict';

  const PROPERTY_SIZES = {
    townhouse: {
      label: 'Townhouse',
      desc: 'Front/back strip + 1–2 car driveway',
      multiplier: 0.78
    },
    semi: {
      label: 'Semi-Detached',
      desc: '25–35 ft frontage + 2-car driveway',
      multiplier: 0.92
    },
    detached: {
      label: 'Standard Detached',
      desc: '40–55 ft frontage + double driveway',
      multiplier: 1.08
    },
    large: {
      label: 'Corner / Large Lot',
      desc: '60+ ft lot, estate lawn or 3+ car driveway',
      multiplier: 1.42
    }
  };

  // Base seasonal CAD ranges for a Standard Detached baseline (scaled by multiplier)
  const SERVICES = {
    weekly_lawn: {
      label: 'Weekly Lawn Care (Apr–Oct)',
      desc: '26 weekly cuts, string trimming, concrete edging & walkway blowing',
      season: 'summer',
      seasonTag: 'Summer',
      lowSeason: 1280,
      highSeason: 1620
    },
    cleanups: {
      label: 'Spring & Fall Seasonal Cleanups',
      desc: 'Leaf clearing, garden bed edging, debris haul-away & winterizing cut',
      season: 'summer',
      seasonTag: 'Spring/Fall',
      lowSeason: 360,
      highSeason: 520
    },
    aeration: {
      label: 'Core Aeration & Overseeding',
      desc: 'Deep plug aeration + GTA shade/sun Kentucky Bluegrass overseeding',
      season: 'summer',
      seasonTag: 'Turf Health',
      lowSeason: 240,
      highSeason: 360
    },
    snow_removal: {
      label: '24/7 Residential Snow Removal (Nov–Apr)',
      desc: 'Unlimited 5cm+ storm clearing, driveway plow & front walkway shoveling',
      season: 'winter',
      seasonTag: 'Winter',
      lowSeason: 385,
      highSeason: 540
    },
    salt_ice: {
      label: 'Salt & Ice Management',
      desc: 'Proactive treated de-icer on driveways, walkways & front porch steps',
      season: 'winter',
      seasonTag: 'Winter Safety',
      lowSeason: 175,
      highSeason: 265
    }
  };

  const CONTRACT_TERMS = {
    seasonal: {
      label: 'Seasonal Contract',
      sub: 'Pay per active season (Summer or Winter)',
      discountRate: 0
    },
    annual: {
      label: 'Annual Year-Round Bundle',
      sub: '12 predictable monthly payments • Save 15% when bundling Lawn + Snow (or 10% single-season annual)',
      discountRate: 0.15,
      singleSeasonDiscount: 0.10
    }
  };

  function roundTo5(val) {
    return Math.round(val / 5) * 5;
  }

  function formatCAD(val) {
    return '$' + roundTo5(val).toLocaleString('en-CA');
  }

  function calculateBundle(state) {
    const prop = PROPERTY_SIZES[state.propertySize] || PROPERTY_SIZES.detached;
    const isAnnual = state.contractTerm === 'annual';

    const selectedKeys = Object.keys(SERVICES).filter((k) => state.services[k]);
    let summerLow = 0;
    let summerHigh = 0;
    let winterLow = 0;
    let winterHigh = 0;
    const items = [];

    selectedKeys.forEach((key) => {
      const svc = SERVICES[key];
      let low = svc.lowSeason * prop.multiplier;
      let high = svc.highSeason * prop.multiplier;

      // Respect Green Life LTD's advertised $299/season starting floor for townhouse snow removal
      if (key === 'snow_removal') {
        low = Math.max(299, low);
        high = Math.max(380, high);
      }

      if (svc.season === 'summer') {
        summerLow += low;
        summerHigh += high;
      } else {
        winterLow += low;
        winterHigh += high;
      }

      items.push({
        key,
        label: svc.label,
        seasonTag: svc.seasonTag,
        low,
        high
      });
    });

    const hasSummer = summerLow > 0;
    const hasWinter = winterLow > 0;
    const isDualSeason = hasSummer && hasWinter;

    const rawLow = summerLow + winterLow;
    const rawHigh = summerHigh + winterHigh;

    let discountPct = 0;
    if (isAnnual && isDualSeason) {
      discountPct = CONTRACT_TERMS.annual.discountRate; // 15%
    } else if (isAnnual && selectedKeys.length > 0) {
      discountPct = CONTRACT_TERMS.annual.singleSeasonDiscount; // 10%
    } else if (!isAnnual && isDualSeason) {
      discountPct = 0.05; // 5% multi-season loyalty savings even on seasonal billing
    }

    const totalLow = rawLow * (1 - discountPct);
    const totalHigh = rawHigh * (1 - discountPct);
    const savingsLow = rawLow - totalLow;
    const savingsHigh = rawHigh - totalHigh;

    // Billing divisor: 12 months for annual, 7 months for summer-only, 5 months for winter-only, 12 for dual seasonal
    let billingMonths = 12;
    let periodLabel = 'per month (12-mo annual plan)';
    if (!isAnnual) {
      if (hasSummer && !hasWinter) {
        billingMonths = 7;
        periodLabel = 'per month (Apr–Oct, 7 mos)';
      } else if (hasWinter && !hasSummer) {
        billingMonths = 5;
        periodLabel = 'per month (Nov–Mar, 5 mos)';
      } else {
        billingMonths = 12;
        periodLabel = 'avg / month across both seasons';
      }
    }

    const monthlyLow = billingMonths > 0 ? totalLow / billingMonths : 0;
    const monthlyHigh = billingMonths > 0 ? totalHigh / billingMonths : 0;

    let recommendedService = 'Year-Round Contract';
    if (!hasSummer && hasWinter) {
      recommendedService = 'Snow Removal Contract';
    } else if (hasSummer && !hasWinter) {
      recommendedService = 'Landscaping & Lawn Care';
    }

    return {
      prop,
      isAnnual,
      isDualSeason,
      hasSummer,
      hasWinter,
      items,
      rawLow,
      rawHigh,
      discountPct,
      savingsLow,
      savingsHigh,
      totalLow,
      totalHigh,
      monthlyLow,
      monthlyHigh,
      periodLabel,
      recommendedService
    };
  }

  function buildNotesSummary(calc, city) {
    const svcLines = calc.items.length
      ? calc.items.map((it) => `  - ${it.label} (${formatCAD(it.low)}–${formatCAD(it.high)})`).join('\n')
      : '  - Custom property care inquiry';
    const termText = calc.isAnnual
      ? `Annual Year-Round Bundle (${Math.round(calc.discountPct * 100)}% Bundle Discount)`
      : `Seasonal Contract${calc.discountPct > 0 ? ` (${Math.round(calc.discountPct * 100)}% Dual-Season Savings)` : ''}`;

    const lines = [
      '=== Green Life LTD Seasonal Lawn + Snow Bundle Estimate ===',
      `Property Size: ${calc.prop.label} (${calc.prop.desc})`,
      `Contract Term: ${termText}`,
      'Selected Services:',
      svcLines,
      `Estimated Monthly Range: ${formatCAD(calc.monthlyLow)} – ${formatCAD(calc.monthlyHigh)} CAD (${calc.periodLabel})`,
      `Estimated Seasonal / Annual Total: ${formatCAD(calc.totalLow)} – ${formatCAD(calc.totalHigh)} CAD (before HST)`
    ];
    if (city) {
      lines.splice(1, 0, `GTA City: ${city}`);
    }
    return lines.join('\n');
  }

  function renderBuilder(mountEl) {
    const defaultCity = mountEl.getAttribute('data-city') || '';
    const presetMode = mountEl.getAttribute('data-preset') || 'year_round';

    const state = {
      propertySize: 'detached',
      contractTerm: presetMode === 'snow_only' ? 'seasonal' : 'annual',
      services: {
        weekly_lawn: presetMode !== 'snow_only',
        cleanups: presetMode === 'year_round' || presetMode === 'lawn_only',
        aeration: false,
        snow_removal: presetMode !== 'lawn_only',
        salt_ice: presetMode === 'snow_only' || presetMode === 'year_round'
      }
    };

    mountEl.innerHTML = `
      <div class="bundle-shell">
        <div class="bundle-inputs-col">
          <div class="bundle-field">
            <div class="bundle-label">1. Select Your Property Size</div>
            <div class="bundle-size-grid" role="radiogroup" aria-label="Property Size">
              ${Object.entries(PROPERTY_SIZES).map(([key, cfg]) => `
                <button type="button" class="bundle-choice-btn ${key === state.propertySize ? 'active' : ''}" data-size="${key}" aria-pressed="${key === state.propertySize}">
                  <span class="bundle-choice-title">${cfg.label}</span>
                  <span class="bundle-choice-sub">${cfg.desc}</span>
                </button>
              `).join('')}
            </div>
          </div>

          <div class="bundle-field">
            <div class="bundle-label">2. Toggle Your Lawn &amp; Snow Services</div>
            <div class="bundle-services-list">
              ${Object.entries(SERVICES).map(([key, cfg]) => `
                <label class="bundle-toggle-card ${state.services[key] ? 'checked' : ''}">
                  <div class="bundle-toggle-left">
                    <input type="checkbox" data-svc="${key}" ${state.services[key] ? 'checked' : ''}>
                    <div>
                      <strong>${cfg.label}</strong>
                      <small>${cfg.desc}</small>
                    </div>
                  </div>
                  <span class="bundle-season-pill ${cfg.season}">${cfg.seasonTag}</span>
                </label>
              `).join('')}
            </div>
          </div>

          <div class="bundle-field">
            <div class="bundle-label">3. Choose Contract Term</div>
            <div class="bundle-term-grid" role="radiogroup" aria-label="Contract Term">
              <button type="button" class="bundle-choice-btn ${state.contractTerm === 'seasonal' ? 'active' : ''}" data-term="seasonal" aria-pressed="${state.contractTerm === 'seasonal'}">
                <span class="bundle-choice-title">Seasonal Contract</span>
                <span class="bundle-choice-sub">Pay per active summer or winter season</span>
              </button>
              <button type="button" class="bundle-choice-btn ${state.contractTerm === 'annual' ? 'active' : ''}" data-term="annual" aria-pressed="${state.contractTerm === 'annual'}">
                <span class="bundle-choice-title">Annual Bundle <span class="bundle-save-badge">SAVE 15%</span></span>
                <span class="bundle-choice-sub">12 equal monthly bills + priority crew dispatch</span>
              </button>
            </div>
          </div>
        </div>

        <div class="bundle-output-col">
          <div class="bundle-result-card">
            <div class="bundle-result-tag" data-plan-tag>Year-Round All-Seasons Plan</div>
            <div class="bundle-price-primary" data-monthly-range>$0 – $0 / mo</div>
            <div class="bundle-price-sub" data-season-summary>Est. Total: $0 – $0 CAD</div>

            <div class="bundle-savings-callout" data-savings-box>
              <span>⭐</span>
              <span data-savings-text>Bundle Discount Active!</span>
            </div>

            <div class="bundle-breakdown" data-breakdown-list></div>

            <button type="button" class="btn-primary bundle-cta-btn" data-prefill-btn>
              <span>Pre-fill Free Quote</span>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><line x1="5" y1="12" x2="19" y2="12"></line><polyline points="12 5 19 12 12 19"></polyline></svg>
            </button>

            <a href="tel:6479661894" class="bundle-call-link">Or Call Shaq Direct: <strong>(647) 966-1894</strong></a>

            <p class="bundle-disclaimer">
              * Ballpark GTA residential estimate in CAD before HST. Shaq confirms exact fixed pricing after a quick free property walk-through (24–48h). Commercial plazas quoted custom.
            </p>
          </div>
        </div>
      </div>
    `;

    const sizeBtns = mountEl.querySelectorAll('[data-size]');
    const svcChecks = mountEl.querySelectorAll('[data-svc]');
    const termBtns = mountEl.querySelectorAll('[data-term]');
    const prefillBtn = mountEl.querySelector('[data-prefill-btn]');

    const planTagEl = mountEl.querySelector('[data-plan-tag]');
    const monthlyEl = mountEl.querySelector('[data-monthly-range]');
    const seasonEl = mountEl.querySelector('[data-season-summary]');
    const savingsBox = mountEl.querySelector('[data-savings-box]');
    const savingsText = mountEl.querySelector('[data-savings-text]');
    const breakdownEl = mountEl.querySelector('[data-breakdown-list]');

    function updateUI() {
      const calc = calculateBundle(state);

      if (calc.items.length === 0) {
        planTagEl.textContent = 'Select At Least 1 Service';
        monthlyEl.textContent = '$0 / mo';
        seasonEl.textContent = 'Toggle lawn care or snow removal on the left to build your bundle.';
        savingsBox.style.display = 'none';
        breakdownEl.innerHTML = '<div class="bundle-breakdown-row"><div><strong>No services selected yet</strong><small>Check any box to see instant GTA rates</small></div><span>$0</span></div>';
        return;
      }

      if (calc.isDualSeason) {
        planTagEl.textContent = calc.isAnnual ? 'Full Year-Round Bundle (Best Value)' : 'Dual-Season Lawn + Snow Plan';
      } else if (calc.hasWinter) {
        planTagEl.textContent = '24/7 Winter Snow & Ice Plan';
      } else {
        planTagEl.textContent = 'Summer Lawn & Turf Care Plan';
      }

      monthlyEl.textContent = `${formatCAD(calc.monthlyLow)} – ${formatCAD(calc.monthlyHigh)} / mo`;
      seasonEl.innerHTML = `<strong>${calc.periodLabel}</strong> &bull; Est. Total: ${formatCAD(calc.totalLow)} – ${formatCAD(calc.totalHigh)} CAD`;

      if (calc.discountPct > 0) {
        savingsBox.style.display = 'flex';
        const pctLabel = Math.round(calc.discountPct * 100);
        savingsText.textContent = `You save ${pctLabel}% (~${formatCAD(calc.savingsLow)}–${formatCAD(calc.savingsHigh)}/yr) with this bundle!`;
      } else {
        savingsBox.style.display = 'flex';
        savingsText.textContent = 'Tip: Switch to Annual Bundle or add Snow + Lawn to unlock up to 15% off!';
      }

      breakdownEl.innerHTML = calc.items.map((it) => `
        <div class="bundle-breakdown-row">
          <div>
            <strong>${it.label}</strong>
            <small>${calc.prop.label} &bull; ${it.seasonTag}</small>
          </div>
          <span>${formatCAD(it.low)} – ${formatCAD(it.high)}</span>
        </div>
      `).join('');
    }

    sizeBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        state.propertySize = btn.getAttribute('data-size');
        sizeBtns.forEach((b) => {
          const active = b === btn;
          b.classList.toggle('active', active);
          b.setAttribute('aria-pressed', active ? 'true' : 'false');
        });
        updateUI();
      });
    });

    svcChecks.forEach((cb) => {
      cb.addEventListener('change', () => {
        const key = cb.getAttribute('data-svc');
        state.services[key] = cb.checked;
        const card = cb.closest('.bundle-toggle-card');
        if (card) card.classList.toggle('checked', cb.checked);
        updateUI();
      });
    });

    termBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        state.contractTerm = btn.getAttribute('data-term');
        termBtns.forEach((b) => {
          const active = b === btn;
          b.classList.toggle('active', active);
          b.setAttribute('aria-pressed', active ? 'true' : 'false');
        });
        updateUI();
      });
    });

    prefillBtn.addEventListener('click', () => {
      const calc = calculateBundle(state);
      const summaryText = buildNotesSummary(calc, defaultCity);
      const propLabel = `${calc.prop.label} (${calc.items.length} services bundled)`;

      try {
        sessionStorage.setItem('greenlife_bundle_estimate', JSON.stringify({
          service: calc.recommendedService,
          sqft: propLabel,
          city: defaultCity,
          notes: summaryText
        }));
      } catch (_e) {
        // Ignore private mode storage errors
      }

      const inlineForm = document.getElementById('quoteForm');
      if (inlineForm) {
        const serviceSelect = document.getElementById('service');
        const sqftInput = document.getElementById('sqft');
        const cityInput = document.getElementById('city');
        const notesInput = document.getElementById('notes');
        const nameInput = document.getElementById('name');

        if (serviceSelect) {
          const target = calc.recommendedService.toLowerCase();
          for (let i = 0; i < serviceSelect.options.length; i++) {
            if (serviceSelect.options[i].value.toLowerCase().includes(target)) {
              serviceSelect.selectedIndex = i;
              break;
            }
          }
        }
        if (sqftInput) sqftInput.value = propLabel;
        if (cityInput && defaultCity && !cityInput.value) cityInput.value = defaultCity;
        if (notesInput) notesInput.value = summaryText;

        let banner = document.getElementById('bundle-prefill-banner');
        if (!banner) {
          banner = document.createElement('div');
          banner.id = 'bundle-prefill-banner';
          banner.className = 'bundle-prefill-banner';
          inlineForm.prepend(banner);
        }
        banner.innerHTML = `
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><polyline points="20 6 9 17 4 12"></polyline></svg>
          <span><strong>Bundle Loaded (${formatCAD(calc.monthlyLow)}–${formatCAD(calc.monthlyHigh)}/mo):</strong> Enter your contact details below and Shaq will confirm your exact rate within 2 hours.</span>
        `;

        const section = document.getElementById('quote-form-section') || inlineForm;
        section.scrollIntoView({ behavior: 'smooth', block: 'start' });
        setTimeout(() => {
          if (nameInput) nameInput.focus();
        }, 450);
        return;
      }

      const params = new URLSearchParams({
        from: 'estimator',
        service: calc.recommendedService,
        sqft: propLabel,
        notes: summaryText
      });
      if (defaultCity) params.set('city', defaultCity);
      window.location.href = `/contact?${params.toString()}#quoteForm`;
    });

    updateUI();
  }

  document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('[data-greenlife-bundle]').forEach(renderBuilder);
  });
})();
