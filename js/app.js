/* ==========================================================================
   Accessibility Navigator — Application Controller
   ========================================================================== */

window.AN = window.AN || {};

document.addEventListener('DOMContentLoaded', () => {
  const { Storage, OSM, Map: ANMap, UI, CONFIG } = AN;

  const state = {
    places: Storage.loadPlaces(),
    user: Storage.loadUser(),
    selectedPlaceId: null,
    filters: {
      query: '',
      category: 'all',
      features: [],
      verifiedOnly: false,
    },
    pendingActionAfterSignIn: null,
    osmAbortController: null,
    osmDebounceTimer: null,
  };

  function hasActiveFilters() {
    return (
      Boolean(state.filters.query.trim()) ||
      state.filters.category !== 'all' ||
      state.filters.features.length > 0 ||
      state.filters.verifiedOnly
    );
  }

  function render() {
    const kpis = Storage.computeKPIs(state.places);
    const filteredPlaces = Storage.filterPlaces(state.places, state.filters);

    UI.renderHeaderAuth(state.user);
    UI.renderKPIs(kpis);
    UI.renderFooterActions(state.places.length);
    UI.renderPlacesList({
      allPlaces: state.places,
      filteredPlaces,
      selectedPlaceId: state.selectedPlaceId,
      hasActiveFilters: hasActiveFilters(),
      onAddPlaceClick: openAddPlaceModal,
      onClearFilters: clearAllFilters,
    });

    ANMap.renderMarkers(filteredPlaces, state.selectedPlaceId, (placeId) => {
      openPlaceDrawer(placeId);
    });
  }

  function clearAllFilters() {
    state.filters = {
      query: '',
      category: 'all',
      features: [],
      verifiedOnly: false,
    };

    document.getElementById('search-input').value = '';
    document.getElementById('category-select').value = 'all';
    document.getElementById('verified-only-checkbox').checked = false;
    document.querySelectorAll('.filter-pill').forEach((pill) => {
      pill.classList.remove('is-active');
      pill.setAttribute('aria-pressed', 'false');
    });

    render();
  }

  function resetAddPlaceForm() {
    const form = document.getElementById('add-place-form');
    form.reset();
    document.getElementById('place-osm-id-input').value = '';
    document.getElementById('place-osm-type-input').value = '';
    document.getElementById('osm-search-input').value = '';
    document.getElementById('osm-status').textContent = 'Type at least 3 characters to search real buildings on OpenStreetMap.';
    UI.renderOsmResults([], null);
    document.getElementById('initial-report-fields').hidden = true;
    document.getElementById('add-place-error').hidden = true;
    UI.renderTriToggleMatrix(document.getElementById('initial-report-matrix'), {});
    switchAddTab('osm');
  }

  function switchAddTab(tabName) {
    const isOsm = tabName === 'osm';
    const tabOsm = document.getElementById('tab-osm');
    const tabManual = document.getElementById('tab-manual');
    const panelOsm = document.getElementById('panel-osm');
    const panelManual = document.getElementById('panel-manual');

    tabOsm.classList.toggle('is-active', isOsm);
    tabOsm.setAttribute('aria-selected', String(isOsm));
    panelOsm.hidden = !isOsm;

    tabManual.classList.toggle('is-active', !isOsm);
    tabManual.setAttribute('aria-selected', String(!isOsm));
    panelManual.hidden = isOsm;
  }

  function openAddPlaceModal(preserveForm = false) {
    if (!preserveForm) resetAddPlaceForm();
    UI.openModal('add-place-modal');
  }

  function openSignInModal(afterSignIn = null) {
    state.pendingActionAfterSignIn = afterSignIn;
    document.getElementById('sign-in-error').hidden = true;
    document.getElementById('user-name-input').value = state.user?.name || '';
    document.getElementById('user-email-input').value = state.user?.email || '';
    UI.openModal('sign-in-modal');
  }

  function openPlaceDrawer(placeId) {
    const place = state.places.find((p) => p.id === placeId);
    if (!place) return;

    state.selectedPlaceId = placeId;
    ANMap.focusPlace(place);
    render();

    UI.renderPlaceDrawer(place, state.user, {
      onSubmitReport: handleReportSubmit,
      onRequireSignIn: () => {
        openSignInModal(() => openPlaceDrawer(placeId));
      },
      onDeletePlace: handleDeletePlace,
    });
    UI.openModal('place-drawer');
  }

  function handleReportSubmit(placeId, { features, note }) {
    if (!state.user) {
      openSignInModal(() => openPlaceDrawer(placeId));
      return;
    }

    const place = state.places.find((p) => p.id === placeId);
    if (!place) return;

    const emailKey = state.user.email.trim().toLowerCase();
    place.reports = Array.isArray(place.reports) ? place.reports : [];

    // Update existing report by same visitor so votes stay 1 per visitor
    const existingIdx = place.reports.findIndex(
      (r) => String(r.authorEmail || '').trim().toLowerCase() === emailKey
    );

    const newReport = {
      id: existingIdx >= 0 ? place.reports[existingIdx].id : Storage.generateId('rep'),
      authorName: state.user.name,
      authorEmail: state.user.email,
      createdAt: new Date().toISOString(),
      features,
      note,
    };

    if (existingIdx >= 0) {
      place.reports[existingIdx] = newReport;
    } else {
      place.reports.push(newReport);
    }

    Storage.savePlaces(state.places);
    render();
    openPlaceDrawer(placeId);

    const analysis = Storage.analyzePlace(place);
    const verifiedNote =
      analysis.verifiedFeatureCount > 0
        ? ` (${analysis.verifiedFeatureCount} feature${analysis.verifiedFeatureCount === 1 ? '' : 's'} now verified!)`
        : '';
    UI.showToast(`${existingIdx >= 0 ? 'Report updated' : 'Report saved'}${verifiedNote}`, 'success');
  }

  function handleDeletePlace(placeId) {
    const place = state.places.find((p) => p.id === placeId);
    if (!place) return;

    const confirmed = window.confirm(`Remove "${place.name}" and its reports from this browser?`);
    if (!confirmed) return;

    state.places = state.places.filter((p) => p.id !== placeId);
    if (state.selectedPlaceId === placeId) {
      state.selectedPlaceId = null;
    }
    Storage.savePlaces(state.places);
    UI.closeModal('place-drawer');
    render();
    UI.showToast(`Removed ${place.name}.`, 'info');
  }

  async function runOsmSearch() {
    const input = document.getElementById('osm-search-input');
    const status = document.getElementById('osm-status');
    const query = input.value.trim();

    if (query.length < 3) {
      status.textContent = 'Type at least 3 characters to search real buildings on OpenStreetMap.';
      UI.renderOsmResults([], null);
      return;
    }

    if (state.osmAbortController) {
      state.osmAbortController.abort();
    }
    state.osmAbortController = new AbortController();
    status.textContent = 'Searching OpenStreetMap...';

    try {
      const results = await OSM.searchPlaces(query, state.osmAbortController.signal);
      if (results.length === 0) {
        status.textContent = 'No buildings found. Try another query or enter details manually.';
        UI.renderOsmResults([], null);
        return;
      }

      status.textContent = `Found ${results.length} matching place${results.length === 1 ? '' : 's'}. Click one to fill the form:`;
      UI.renderOsmResults(results, (picked) => {
        document.getElementById('place-name-input').value = picked.name;
        document.getElementById('place-address-input').value = picked.address;
        document.getElementById('place-category-input').value = picked.category;
        document.getElementById('place-lat-input').value = Number.isFinite(picked.lat) ? picked.lat.toFixed(6) : '';
        document.getElementById('place-lng-input').value = Number.isFinite(picked.lng) ? picked.lng.toFixed(6) : '';
        document.getElementById('place-osm-id-input').value = picked.osmId;
        document.getElementById('place-osm-type-input').value = picked.osmType;
        UI.showToast(`Selected ${picked.name} from OpenStreetMap.`);
      });
    } catch (err) {
      if (err.name === 'AbortError') return;
      status.textContent = 'Could not reach OpenStreetMap right now (offline?). Use "Enter manually / Pick on map".';
      UI.renderOsmResults([], null);
    }
  }

  function handleSavePlaceSubmit(event) {
    event.preventDefault();
    const errorEl = document.getElementById('add-place-error');
    errorEl.hidden = true;

    const name = document.getElementById('place-name-input').value.trim();
    const address = document.getElementById('place-address-input').value.trim();
    const category = document.getElementById('place-category-input').value || 'Other';
    const rawLat = document.getElementById('place-lat-input').value.trim();
    const rawLng = document.getElementById('place-lng-input').value.trim();
    const osmId = document.getElementById('place-osm-id-input').value.trim();
    const osmType = document.getElementById('place-osm-type-input').value.trim();
    const includeReport = document.getElementById('include-initial-report').checked;

    if (!name || !address) {
      errorEl.textContent = 'Please provide both a place name and an address.';
      errorEl.hidden = false;
      return;
    }

    const fallbackCenter = ANMap.getCenter();
    const lat = rawLat ? Number.parseFloat(rawLat) : fallbackCenter.lat;
    const lng = rawLng ? Number.parseFloat(rawLng) : fallbackCenter.lng;

    if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      errorEl.textContent = 'Please enter valid latitude (-90 to 90) and longitude (-180 to 180) values.';
      errorEl.hidden = false;
      return;
    }

    const reports = [];
    if (includeReport) {
      const features = UI.readTriToggleMatrix(document.getElementById('initial-report-matrix'));
      const note = document.getElementById('initial-report-note').value.trim();
      const hasAnyFeature = Object.values(features).some((v) => v === true || v === false);

      if (hasAnyFeature || note) {
        if (!state.user) {
          errorEl.textContent = 'Sign in first to attach your accessibility report, or uncheck the initial report box.';
          errorEl.hidden = false;
          return;
        }
        reports.push({
          id: Storage.generateId('rep'),
          authorName: state.user.name,
          authorEmail: state.user.email,
          createdAt: new Date().toISOString(),
          features,
          note,
        });
      }
    }

    const newPlace = {
      id: Storage.generateId('place'),
      name,
      address,
      category,
      lat,
      lng,
      osmId,
      osmType,
      createdAt: new Date().toISOString(),
      createdBy: state.user?.email || 'anonymous',
      reports,
    };

    state.places.unshift(newPlace);
    state.selectedPlaceId = newPlace.id;
    Storage.savePlaces(state.places);

    UI.closeModal('add-place-modal');
    clearAllFilters();
    ANMap.focusPlace(newPlace);
    UI.showToast(`Added ${newPlace.name}.`, 'success');
  }

  function handleSignInSubmit(event) {
    event.preventDefault();
    const errorEl = document.getElementById('sign-in-error');
    errorEl.hidden = true;

    const name = document.getElementById('user-name-input').value.trim();
    const email = document.getElementById('user-email-input').value.trim();

    if (!name || !email || !email.includes('@')) {
      errorEl.textContent = 'Enter a display name and a valid email address.';
      errorEl.hidden = false;
      return;
    }

    state.user = { name, email };
    Storage.saveUser(state.user);
    UI.closeModal('sign-in-modal');
    render();
    UI.showToast(`Signed in as ${name}.`, 'success');

    const next = state.pendingActionAfterSignIn;
    state.pendingActionAfterSignIn = null;
    if (typeof next === 'function') next();
  }

  function exportDataJson() {
    const blob = new Blob([JSON.stringify(state.places, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'accessibility-navigator-places.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    UI.showToast('Exported places as JSON.', 'success');
  }

  function bindEvents() {
    // Header buttons
    document.getElementById('header-add-btn').addEventListener('click', () => openAddPlaceModal(false));

    const authBtn = document.getElementById('auth-btn');
    const userDropdown = document.getElementById('user-dropdown');

    authBtn.addEventListener('click', () => {
      if (!state.user) {
        openSignInModal();
        return;
      }
      const nextHidden = !userDropdown.hidden;
      userDropdown.hidden = nextHidden;
      authBtn.setAttribute('aria-expanded', String(!nextHidden));
    });

    document.getElementById('switch-account-btn').addEventListener('click', () => {
      userDropdown.hidden = true;
      openSignInModal(() => {
        if (state.selectedPlaceId && !document.getElementById('place-drawer').hidden) {
          openPlaceDrawer(state.selectedPlaceId);
        }
      });
    });

    document.getElementById('sign-out-btn').addEventListener('click', () => {
      state.user = null;
      Storage.saveUser(null);
      userDropdown.hidden = true;
      render();
      if (state.selectedPlaceId && !document.getElementById('place-drawer').hidden) {
        openPlaceDrawer(state.selectedPlaceId);
      }
      UI.showToast('Signed out.');
    });

    // Close dropdown on outside click
    document.addEventListener('click', (event) => {
      if (!event.target.closest('#user-menu-wrap')) {
        userDropdown.hidden = true;
        authBtn.setAttribute('aria-expanded', 'false');
      }
    });

    // Search & Filters
    document.getElementById('search-input').addEventListener('input', (event) => {
      state.filters.query = event.target.value;
      render();
    });

    document.getElementById('category-select').addEventListener('change', (event) => {
      state.filters.category = event.target.value;
      render();
    });

    document.getElementById('feature-pills').addEventListener('click', (event) => {
      const pill = event.target.closest('.filter-pill');
      if (!pill) return;
      const feat = pill.dataset.feature;
      const idx = state.filters.features.indexOf(feat);
      if (idx >= 0) {
        state.filters.features.splice(idx, 1);
        pill.classList.remove('is-active');
        pill.setAttribute('aria-pressed', 'false');
      } else {
        state.filters.features.push(feat);
        pill.classList.add('is-active');
        pill.setAttribute('aria-pressed', 'true');
      }
      render();
    });

    document.getElementById('verified-only-checkbox').addEventListener('change', (event) => {
      state.filters.verifiedOnly = event.target.checked;
      render();
    });

    document.getElementById('clear-filters-btn').addEventListener('click', clearAllFilters);

    // Place list card selection
    document.getElementById('places-list-container').addEventListener('click', (event) => {
      const card = event.target.closest('.place-card');
      if (!card) return;
      openPlaceDrawer(card.dataset.placeId);
    });

    // Add place modal tabs & OSM search
    document.getElementById('tab-osm').addEventListener('click', () => switchAddTab('osm'));
    document.getElementById('tab-manual').addEventListener('click', () => switchAddTab('manual'));

    document.getElementById('osm-search-btn').addEventListener('click', runOsmSearch);
    document.getElementById('osm-search-input').addEventListener('input', () => {
      window.clearTimeout(state.osmDebounceTimer);
      state.osmDebounceTimer = window.setTimeout(runOsmSearch, 360);
    });
    document.getElementById('osm-search-input').addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        window.clearTimeout(state.osmDebounceTimer);
        runOsmSearch();
      }
    });

    // Pick on map flow
    document.getElementById('pick-on-map-btn').addEventListener('click', () => {
      UI.closeModal('add-place-modal');
      const ok = ANMap.enablePickMode(async (lat, lng) => {
        document.getElementById('place-lat-input').value = lat.toFixed(6);
        document.getElementById('place-lng-input').value = lng.toFixed(6);
        openAddPlaceModal(true);
        switchAddTab('manual');
        UI.showToast(`Pinned ${lat.toFixed(4)}, ${lng.toFixed(4)}. Looking up address...`);

        try {
          const info = await OSM.reverseGeocode(lat, lng);
          if (info) {
            if (!document.getElementById('place-name-input').value.trim()) {
              document.getElementById('place-name-input').value = info.name;
            }
            if (!document.getElementById('place-address-input').value.trim()) {
              document.getElementById('place-address-input').value = info.address;
            }
            document.getElementById('place-category-input').value = info.category;
            document.getElementById('place-osm-id-input').value = info.osmId;
            document.getElementById('place-osm-type-input').value = info.osmType;
          }
        } catch {
          // Offline reverse geocode is optional
        }
      });
      if (!ok) {
        openAddPlaceModal(true);
        UI.showToast('Map is unavailable right now. Enter coordinates manually.', 'error');
      }
    });

    document.getElementById('cancel-map-pick-btn').addEventListener('click', () => {
      ANMap.disablePickMode();
      openAddPlaceModal(true);
    });

    // Initial report toggle & matrix
    const includeReportCheckbox = document.getElementById('include-initial-report');
    const initialReportFields = document.getElementById('initial-report-fields');
    const initialReportMatrix = document.getElementById('initial-report-matrix');
    UI.renderTriToggleMatrix(initialReportMatrix, {});
    UI.bindTriToggleEvents(initialReportMatrix);

    includeReportCheckbox.addEventListener('change', (event) => {
      initialReportFields.hidden = !event.target.checked;
    });

    // Forms
    document.getElementById('add-place-form').addEventListener('submit', handleSavePlaceSubmit);
    document.getElementById('sign-in-form').addEventListener('submit', handleSignInSubmit);

    // Quick demo profiles in sign-in modal
    document.getElementById('quick-profiles').addEventListener('click', (event) => {
      const chip = event.target.closest('.quick-profile-chip');
      if (!chip) return;
      document.getElementById('user-name-input').value = chip.dataset.name;
      document.getElementById('user-email-input').value = chip.dataset.email;
    });

    // Close modals/drawer via X, Cancel, backdrop click, or Escape
    document.querySelectorAll('[data-close-modal]').forEach((btn) => {
      btn.addEventListener('click', () => UI.closeModal(btn.dataset.closeModal));
    });

    document.querySelectorAll('.modal-backdrop, .drawer-backdrop').forEach((backdrop) => {
      backdrop.addEventListener('click', (event) => {
        if (event.target === backdrop) UI.closeModal(backdrop.id);
      });
    });

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        ['add-place-modal', 'sign-in-modal', 'place-drawer'].forEach((id) => {
          const el = document.getElementById(id);
          if (el && !el.hidden) UI.closeModal(id);
        });
        ANMap.disablePickMode();
        userDropdown.hidden = true;
      } else if (event.key === '/' && !event.target.matches('input, textarea, select')) {
        event.preventDefault();
        document.getElementById('search-input').focus();
      }
    });

    // Footer utilities
    document.getElementById('load-sample-btn').addEventListener('click', () => {
      if (state.places.length > 0) {
        const proceed = window.confirm('Add the 5 sample London places to your existing list?');
        if (!proceed) return;
      }
      const existingIds = new Set(state.places.map((p) => p.id));
      let added = 0;
      for (const sample of CONFIG.SAMPLE_PLACES) {
        if (!existingIds.has(sample.id)) {
          state.places.push(JSON.parse(JSON.stringify(sample)));
          added += 1;
        }
      }
      Storage.savePlaces(state.places);
      render();
      ANMap.resetView();
      UI.showToast(added > 0 ? `Loaded ${added} sample London places.` : 'Sample places are already loaded.', 'success');
    });

    document.getElementById('export-data-btn').addEventListener('click', exportDataJson);

    document.getElementById('reset-data-btn').addEventListener('click', () => {
      const confirmed = window.confirm('Delete all listed places and reports from this browser?');
      if (!confirmed) return;
      state.places = [];
      state.selectedPlaceId = null;
      Storage.savePlaces([]);
      render();
      ANMap.resetView();
      UI.showToast('Cleared all places.');
    });
  }

  // Boot application
  UI.populateStaticControls();
  ANMap.init('map', {
    onSelectPlace: (placeId) => openPlaceDrawer(placeId),
  });
  bindEvents();
  render();
});
