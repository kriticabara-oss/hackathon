/* ==========================================================================
   Accessibility Navigator — DOM Rendering & Accessible UI Components
   ========================================================================== */

window.AN = window.AN || {};

AN.UI = (() => {
  const { FEATURES, CATEGORIES } = AN.CONFIG;

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatDate(iso) {
    if (!iso) return '';
    try {
      return new Intl.DateTimeFormat(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      }).format(new Date(iso));
    } catch {
      return iso.slice(0, 10);
    }
  }

  function getInitials(name) {
    const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return '?';
    if (parts.length === 1) return parts[0].slice(0, 1).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  function showToast(message, variant = 'info') {
    const region = document.getElementById('toast-region');
    if (!region) return;

    const toast = document.createElement('div');
    toast.className = `toast${variant === 'success' ? ' is-success' : variant === 'error' ? ' is-error' : ''}`;
    toast.setAttribute('role', 'status');
    toast.textContent = message;
    region.appendChild(toast);

    window.setTimeout(() => {
      toast.remove();
    }, 3600);
  }

  function populateStaticControls() {
    // Filter category dropdown
    const categorySelect = document.getElementById('category-select');
    const placeCategoryInput = document.getElementById('place-category-input');

    if (categorySelect) {
      categorySelect.innerHTML =
        '<option value="all">All categories</option>' +
        CATEGORIES.map((c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('');
    }

    if (placeCategoryInput) {
      placeCategoryInput.innerHTML = CATEGORIES.map(
        (c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`
      ).join('');
    }

    // Must-have pill buttons
    const pillsContainer = document.getElementById('feature-pills');
    if (pillsContainer) {
      pillsContainer.innerHTML = FEATURES.map(
        (f) => `
          <button
            type="button"
            class="filter-pill"
            data-feature="${escapeHtml(f.key)}"
            aria-pressed="false"
          >
            ${escapeHtml(f.label)}
          </button>
        `
      ).join('');
    }
  }

  function renderTriToggleMatrix(container, values = {}) {
    if (!container) return;
    container.innerHTML = FEATURES.map((feat) => {
      const val = values[feat.key];
      const yesSelected = val === true;
      const noSelected = val === false;
      const unknownSelected = val === null || val === undefined;

      return `
        <div class="report-row" data-feature-key="${escapeHtml(feat.key)}">
          <span class="report-row-label">${escapeHtml(feat.fullLabel)}</span>
          <div class="tri-toggle" role="radiogroup" aria-label="${escapeHtml(feat.fullLabel)}">
            <button type="button" class="tri-btn is-yes${yesSelected ? ' is-selected' : ''}" data-value="true" aria-checked="${yesSelected}" role="radio">Yes</button>
            <button type="button" class="tri-btn is-no${noSelected ? ' is-selected' : ''}" data-value="false" aria-checked="${noSelected}" role="radio">No</button>
            <button type="button" class="tri-btn is-unknown${unknownSelected ? ' is-selected' : ''}" data-value="null" aria-checked="${unknownSelected}" role="radio">Unsure</button>
          </div>
        </div>
      `;
    }).join('');
  }

  function readTriToggleMatrix(container) {
    const features = {};
    if (!container) return features;
    container.querySelectorAll('.report-row').forEach((row) => {
      const key = row.dataset.featureKey;
      const selected = row.querySelector('.tri-btn.is-selected');
      if (!selected || selected.dataset.value === 'null') features[key] = null;
      else if (selected.dataset.value === 'true') features[key] = true;
      else if (selected.dataset.value === 'false') features[key] = false;
    });
    return features;
  }

  function bindTriToggleEvents(container) {
    if (!container) return;
    container.addEventListener('click', (event) => {
      const btn = event.target.closest('.tri-btn');
      if (!btn) return;
      const group = btn.closest('.tri-toggle');
      if (!group) return;
      group.querySelectorAll('.tri-btn').forEach((b) => {
        b.classList.remove('is-selected');
        b.setAttribute('aria-checked', 'false');
      });
      btn.classList.add('is-selected');
      btn.setAttribute('aria-checked', 'true');
    });
  }

  function renderHeaderAuth(user) {
    const authBtn = document.getElementById('auth-btn');
    const dropdown = document.getElementById('user-dropdown');
    const nameEl = document.getElementById('dropdown-user-name');
    const emailEl = document.getElementById('dropdown-user-email');

    if (!authBtn) return;

    if (!user) {
      authBtn.innerHTML = 'Sign in';
      authBtn.setAttribute('aria-haspopup', 'dialog');
      authBtn.removeAttribute('aria-expanded');
      if (dropdown) dropdown.hidden = true;
      return;
    }

    authBtn.innerHTML = `<span class="user-avatar-dot" aria-hidden="true">${escapeHtml(getInitials(user.name))}</span><span>${escapeHtml(user.name)}</span>`;
    authBtn.setAttribute('aria-haspopup', 'menu');
    if (nameEl) nameEl.textContent = user.name;
    if (emailEl) emailEl.textContent = user.email;
  }

  function renderKPIs(kpis) {
    document.getElementById('stat-total').textContent = String(kpis.total);
    document.getElementById('stat-step-free').textContent = String(kpis.stepFree);
    document.getElementById('stat-verified').textContent = String(kpis.verified);
    document.getElementById('stat-awaiting').textContent = String(kpis.awaiting);
  }

  function renderFooterActions(totalCount) {
    const exportBtn = document.getElementById('export-data-btn');
    const resetBtn = document.getElementById('reset-data-btn');
    if (exportBtn) exportBtn.hidden = totalCount === 0;
    if (resetBtn) resetBtn.hidden = totalCount === 0;
  }

  function getOverallBadgeHtml(analysis) {
    switch (analysis.overallStatus) {
      case 'verified':
        return `<span class="status-badge is-verified">✓ ${analysis.verifiedFeatureCount} verified</span>`;
      case 'disputed':
        return '<span class="status-badge is-disputed">Needs confirmation</span>';
      case 'reported':
        return '<span class="status-badge is-reported">1 report · Unverified</span>';
      default:
        return '<span class="status-badge is-awaiting">Awaiting report</span>';
    }
  }

  function getFeatureChipHtml(feat, stat) {
    if (stat.status === 'verified-yes') {
      return `<span class="feature-chip is-verified-yes" title="Verified by ${stat.yesCount} visitors">✓ ${escapeHtml(feat.label)}</span>`;
    }
    if (stat.status === 'verified-no') {
      return `<span class="feature-chip is-verified-no" title="Reported unavailable by ${stat.noCount} visitors">✕ ${escapeHtml(feat.label)}</span>`;
    }
    if (stat.status === 'unverified-yes') {
      return `<span class="feature-chip is-unverified-yes" title="1 visitor reported yes — needs 1 more to verify">${escapeHtml(feat.label)}?</span>`;
    }
    if (stat.status === 'unverified-no') {
      return `<span class="feature-chip is-unverified-no" title="1 visitor reported no">No ${escapeHtml(feat.label)}?</span>`;
    }
    if (stat.status === 'disputed') {
      return `<span class="feature-chip is-disputed" title="Visitors disagreed (${stat.yesCount} yes / ${stat.noCount} no)">${escapeHtml(feat.label)} · Split</span>`;
    }
    return `<span class="feature-chip" title="No reports yet">${escapeHtml(feat.label)}</span>`;
  }

  function renderPlacesList({ allPlaces, filteredPlaces, selectedPlaceId, hasActiveFilters, onAddPlaceClick, onClearFilters }) {
    const countEl = document.getElementById('results-count');
    const clearBtn = document.getElementById('clear-filters-btn');
    const container = document.getElementById('places-list-container');

    if (countEl) {
      countEl.textContent = `Showing ${filteredPlaces.length} of ${allPlaces.length} places`;
    }
    if (clearBtn) {
      clearBtn.hidden = !hasActiveFilters;
    }

    if (!container) return;

    // Exact empty state matching the uploaded screenshot when no places exist yet
    if (allPlaces.length === 0) {
      container.innerHTML = `
        <div class="empty-state-card">
          <div class="empty-state-icon" aria-hidden="true">
            <svg viewBox="0 0 28 28" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
              <path d="M14 23.5c4.6-4.2 8-8 8-12A8 8 0 1 0 6 11.5c0 4 3.4 7.8 8 12z"></path>
              <circle cx="14" cy="11" r="2.7"></circle>
              <path d="M9.6 15.8a4.7 4.7 0 0 1 8.8 0"></path>
            </svg>
          </div>
          <h2 class="empty-state-title">No places listed yet</h2>
          <p class="empty-state-body">
            Be the first: find a real building on OpenStreetMap and report what access is like.
          </p>
          <button type="button" class="btn btn-primary" id="empty-add-btn">Add a place</button>
        </div>
      `;
      const btn = document.getElementById('empty-add-btn');
      if (btn && typeof onAddPlaceClick === 'function') {
        btn.addEventListener('click', onAddPlaceClick);
      }
      return;
    }

    // Filtered empty state when places exist but none match current filters
    if (filteredPlaces.length === 0) {
      container.innerHTML = `
        <div class="empty-state-card">
          <h2 class="empty-state-title">No matching places</h2>
          <p class="empty-state-body">
            Try removing a feature filter, unchecking Verified only, or clearing your search query.
          </p>
          <button type="button" class="btn btn-secondary" id="empty-clear-filters-btn">Clear filters</button>
        </div>
      `;
      const clearEmptyBtn = document.getElementById('empty-clear-filters-btn');
      if (clearEmptyBtn && typeof onClearFilters === 'function') {
        clearEmptyBtn.addEventListener('click', onClearFilters);
      }
      return;
    }

    container.innerHTML = filteredPlaces
      .map((place) => {
        const analysis = AN.Storage.analyzePlace(place);
        const isSelected = place.id === selectedPlaceId;
        const reportLabel =
          analysis.reportCount === 0
            ? 'No visitor reports yet'
            : `${analysis.reportCount} visitor report${analysis.reportCount === 1 ? '' : 's'}`;

        return `
          <button
            type="button"
            class="place-card${isSelected ? ' is-selected' : ''}"
            data-place-id="${escapeHtml(place.id)}"
            aria-label="${escapeHtml(place.name)}, ${escapeHtml(place.address)}"
          >
            <div class="place-card-top">
              <h3 class="place-card-name">${escapeHtml(place.name)}</h3>
              ${getOverallBadgeHtml(analysis)}
            </div>
            <p class="place-card-address">${escapeHtml(place.address)}</p>
            <div class="place-card-meta">
              <span class="category-tag">${escapeHtml(place.category)}</span>
            </div>
            <div class="place-feature-chips">
              ${FEATURES.map((f) => getFeatureChipHtml(f, analysis.features[f.key])).join('')}
            </div>
            <div class="place-card-footer">
              <span>${escapeHtml(reportLabel)}</span>
              <span>View &amp; report →</span>
            </div>
          </button>
        `;
      })
      .join('');
  }

  function renderPlaceDrawer(place, currentUser, { onSubmitReport, onRequireSignIn, onDeletePlace }) {
    const badgesEl = document.getElementById('drawer-badges');
    const nameEl = document.getElementById('drawer-place-name');
    const addrEl = document.getElementById('drawer-place-address');
    const bodyEl = document.getElementById('drawer-body');
    if (!place || !bodyEl) return;

    const analysis = AN.Storage.analyzePlace(place);

    badgesEl.innerHTML = `
      <span class="category-tag">${escapeHtml(place.category)}</span>
      ${getOverallBadgeHtml(analysis)}
    `;
    nameEl.textContent = place.name;
    addrEl.textContent = place.address;

    const statusRowsHtml = FEATURES.map((feat) => {
      const stat = analysis.features[feat.key];
      let badge = '<span class="status-badge is-awaiting">No reports</span>';
      if (stat.status === 'verified-yes') {
        badge = '<span class="status-badge is-verified">✓ Verified yes</span>';
      } else if (stat.status === 'verified-no') {
        badge = '<span class="status-badge is-verified" style="color:#fca5a5;background:var(--status-no-bg);border-color:var(--status-no-border)">✓ Verified no</span>';
      } else if (stat.status === 'unverified-yes') {
        badge = '<span class="status-badge is-reported">1 yes · Needs 1 more</span>';
      } else if (stat.status === 'unverified-no') {
        badge = '<span class="status-badge is-reported" style="color:#fca5a5;background:rgba(248,113,113,0.1);border-color:rgba(248,113,113,0.3)">1 no · Needs 1 more</span>';
      } else if (stat.status === 'disputed') {
        badge = '<span class="status-badge is-disputed">Split opinion</span>';
      }

      const votesText =
        stat.yesCount + stat.noCount === 0
          ? 'Be the first to report'
          : `${stat.yesCount} yes · ${stat.noCount} no`;

      return `
        <div class="feature-status-row">
          <div class="feature-status-info">
            <span class="feature-status-name">${escapeHtml(feat.fullLabel)}</span>
            <span class="feature-status-votes">${escapeHtml(votesText)}</span>
          </div>
          ${badge}
        </div>
      `;
    }).join('');

    // Pre-fill current visitor's existing report if they already submitted one
    const userEmailKey = currentUser ? currentUser.email.trim().toLowerCase() : null;
    const existingReport = userEmailKey
      ? [...(place.reports || [])]
          .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
          .find((r) => String(r.authorEmail || '').trim().toLowerCase() === userEmailKey)
      : null;

    const sortedReports = [...(place.reports || [])].sort(
      (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
    );

    const timelineHtml =
      sortedReports.length === 0
        ? '<p class="form-hint">No reports yet. Submit the first report above to help others know before they go.</p>'
        : sortedReports
            .map((r) => {
              const summaryChips = FEATURES.map((feat) => {
                const v = r.features ? r.features[feat.key] : null;
                if (v === true) return `<span class="feature-chip is-verified-yes">✓ ${escapeHtml(feat.label)}</span>`;
                if (v === false) return `<span class="feature-chip is-verified-no">✕ ${escapeHtml(feat.label)}</span>`;
                return '';
              }).join('');

              return `
                <article class="report-entry">
                  <div class="report-entry-header">
                    <span class="report-entry-author">${escapeHtml(r.authorName)}</span>
                    <span class="report-entry-date">${escapeHtml(formatDate(r.createdAt))}</span>
                  </div>
                  <div class="place-feature-chips">${summaryChips || '<span class="form-hint">Note only</span>'}</div>
                  ${r.note ? `<p class="report-entry-note">${escapeHtml(r.note)}</p>` : ''}
                </article>
              `;
            })
            .join('');

    const osmHref =
      place.osmType && place.osmId
        ? `https://www.openstreetmap.org/${encodeURIComponent(place.osmType)}/${encodeURIComponent(place.osmId)}`
        : `https://www.openstreetmap.org/?mlat=${encodeURIComponent(place.lat)}&mlon=${encodeURIComponent(place.lng)}#map=17/${encodeURIComponent(place.lat)}/${encodeURIComponent(place.lng)}`;

    bodyEl.innerHTML = `
      <section>
        <h3 class="drawer-section-title">Community consensus (2 visitors verify)</h3>
        <div class="feature-status-list">${statusRowsHtml}</div>
      </section>

      <section class="drawer-card">
        <h3 class="drawer-section-title">${existingReport ? 'Update your report' : 'Add your visitor report'}</h3>
        ${
          currentUser
            ? `
              <p class="form-hint" style="margin-top:0">Reporting as <strong>${escapeHtml(currentUser.name)}</strong></p>
              <div class="report-matrix" id="drawer-report-matrix"></div>
              <div class="form-field">
                <label for="drawer-report-note" class="form-label">Access notes (optional)</label>
                <textarea id="drawer-report-note" class="form-input form-textarea" rows="2" placeholder="Door width, ramp slope, lift dimensions, entrance side...">${escapeHtml(existingReport?.note || '')}</textarea>
              </div>
              <div style="margin-top:12px; display:flex; justify-content:flex-end;">
                <button type="button" class="btn btn-primary" id="submit-drawer-report-btn">
                  ${existingReport ? 'Update report' : 'Submit report'}
                </button>
              </div>
            `
            : `
              <p class="form-hint" style="margin:0 0 12px">
                Sign in with a visitor name to submit or confirm accessibility features.
              </p>
              <button type="button" class="btn btn-primary" id="drawer-signin-btn">Sign in to report</button>
            `
        }
      </section>

      <section>
        <h3 class="drawer-section-title">Visitor reports (${sortedReports.length})</h3>
        <div class="report-timeline">${timelineHtml}</div>
      </section>

      <div class="drawer-meta-links">
        <a href="${escapeHtml(osmHref)}" target="_blank" rel="noopener noreferrer">Open in OpenStreetMap ↗</a>
        <button type="button" class="btn btn-danger-outline btn-sm" id="delete-place-btn">Remove place</button>
      </div>
    `;

    if (currentUser) {
      const matrixEl = document.getElementById('drawer-report-matrix');
      renderTriToggleMatrix(matrixEl, existingReport?.features || {});
      bindTriToggleEvents(matrixEl);

      document.getElementById('submit-drawer-report-btn').addEventListener('click', () => {
        const features = readTriToggleMatrix(matrixEl);
        const note = document.getElementById('drawer-report-note').value.trim();
        const hasAnyFeature = Object.values(features).some((v) => v === true || v === false);
        if (!hasAnyFeature && !note) {
          showToast('Select at least one feature or add a short note.', 'error');
          return;
        }
        onSubmitReport(place.id, { features, note });
      });
    } else {
      document.getElementById('drawer-signin-btn').addEventListener('click', onRequireSignIn);
    }

    document.getElementById('delete-place-btn').addEventListener('click', () => {
      onDeletePlace(place.id);
    });
  }

  function renderOsmResults(results, onPick) {
    const list = document.getElementById('osm-results-list');
    if (!list) return;

    if (!results.length) {
      list.innerHTML = '';
      return;
    }

    list.innerHTML = results
      .map(
        (r, idx) => `
          <li>
            <button type="button" class="osm-result-item" data-index="${idx}">
              <div class="osm-result-name">${escapeHtml(r.name)}</div>
              <div class="osm-result-address">${escapeHtml(r.address)} · ${escapeHtml(r.category)}</div>
            </button>
          </li>
        `
      )
      .join('');

    list.querySelectorAll('.osm-result-item').forEach((btn) => {
      btn.addEventListener('click', () => {
        const item = results[Number(btn.dataset.index)];
        if (item && typeof onPick === 'function') onPick(item);
      });
    });
  }

  function openModal(id) {
    const el = document.getElementById(id);
    if (!el) return;
    el.hidden = false;
    document.body.style.overflow = 'hidden';
    const focusTarget = el.querySelector('input:not([type="hidden"]), button:not(.icon-close-btn)');
    if (focusTarget) {
      window.setTimeout(() => focusTarget.focus(), 20);
    }
  }

  function closeModal(id) {
    const el = document.getElementById(id);
    if (!el) return;
    el.hidden = true;
    const anyOpen = document.querySelector('.modal-backdrop:not([hidden]), .drawer-backdrop:not([hidden])');
    if (!anyOpen) {
      document.body.style.overflow = '';
    }
  }

  return {
    escapeHtml,
    showToast,
    populateStaticControls,
    renderTriToggleMatrix,
    readTriToggleMatrix,
    bindTriToggleEvents,
    renderHeaderAuth,
    renderKPIs,
    renderFooterActions,
    renderPlacesList,
    renderPlaceDrawer,
    renderOsmResults,
    openModal,
    closeModal,
  };
})();
