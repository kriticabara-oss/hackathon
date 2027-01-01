/* ==========================================================================
   Accessibility Navigator — Interactive Leaflet / OpenStreetMap Module
   ========================================================================== */

window.AN = window.AN || {};

AN.Map = (() => {
  const { DEFAULT_MAP } = AN.CONFIG;

  let map = null;
  let markerLayer = null;
  let pickMode = false;
  let pickCallback = null;
  let tileErrorCount = 0;

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function createPinIcon(overallStatus, isSelected) {
    const statusClass =
      overallStatus === 'verified'
        ? 'is-verified'
        : overallStatus === 'reported' || overallStatus === 'disputed'
          ? 'is-reported'
          : 'is-awaiting';

    return L.divIcon({
      className: 'an-marker-icon',
      html: `<div class="an-pin ${statusClass}${isSelected ? ' is-selected' : ''}"><span class="an-pin-inner"></span></div>`,
      iconSize: [30, 30],
      iconAnchor: [15, 29],
      popupAnchor: [0, -28],
    });
  }

  function init(containerId, { onSelectPlace } = {}) {
    const container = document.getElementById(containerId);
    const offlineNotice = document.getElementById('map-offline-notice');
    if (!container) return false;

    if (typeof L === 'undefined') {
      if (offlineNotice) {
        offlineNotice.hidden = false;
        offlineNotice.textContent = 'Interactive map library failed to load (offline?). Places and coordinates remain available in the list.';
      }
      return false;
    }

    map = L.map(containerId, {
      center: DEFAULT_MAP.CENTER,
      zoom: DEFAULT_MAP.ZOOM,
      zoomControl: true,
      scrollWheelZoom: true,
    });

    const tiles = L.tileLayer(DEFAULT_MAP.TILE_URL, {
      attribution: DEFAULT_MAP.ATTRIBUTION,
      maxZoom: 19,
    });

    tiles.on('tileerror', () => {
      tileErrorCount += 1;
      if (tileErrorCount >= 3 && offlineNotice) {
        offlineNotice.hidden = false;
      }
    });

    tiles.on('tileload', () => {
      if (offlineNotice && !offlineNotice.hidden) {
        offlineNotice.hidden = true;
      }
    });

    tiles.addTo(map);
    markerLayer = L.layerGroup().addTo(map);

    map.on('click', (event) => {
      if (pickMode && typeof pickCallback === 'function') {
        const { lat, lng } = event.latlng;
        const cb = pickCallback;
        disablePickMode();
        cb(lat, lng);
      }
    });

    // Delegate popup "View details" clicks
    container.addEventListener('click', (event) => {
      const btn = event.target.closest('.map-popup-btn');
      if (!btn) return;
      const placeId = btn.dataset.placeId;
      if (placeId && typeof onSelectPlace === 'function') {
        onSelectPlace(placeId);
      }
    });

    return true;
  }

  function renderMarkers(places, selectedPlaceId, onMarkerClick) {
    if (!map || !markerLayer) return;
    markerLayer.clearLayers();

    for (const place of places) {
      if (typeof place.lat !== 'number' || typeof place.lng !== 'number' || Number.isNaN(place.lat) || Number.isNaN(place.lng)) {
        continue;
      }

      const analysis = AN.Storage.analyzePlace(place);
      const isSelected = place.id === selectedPlaceId;
      const marker = L.marker([place.lat, place.lng], {
        icon: createPinIcon(analysis.overallStatus, isSelected),
        title: place.name,
        alt: `${place.name} (${analysis.overallStatus})`,
      });

      const statusLabel =
        analysis.overallStatus === 'verified'
          ? `${analysis.verifiedFeatureCount} verified feature${analysis.verifiedFeatureCount === 1 ? '' : 's'}`
          : analysis.overallStatus === 'awaiting'
            ? 'Awaiting a first report'
            : analysis.overallStatus === 'disputed'
              ? 'Needs confirmation'
              : 'Unverified report';

      const popupHtml = `
        <div>
          <p class="map-popup-title">${escapeHtml(place.name)}</p>
          <p class="map-popup-address">${escapeHtml(place.address)}<br><strong>${escapeHtml(statusLabel)}</strong></p>
          <button type="button" class="map-popup-btn" data-place-id="${escapeHtml(place.id)}">View access details</button>
        </div>
      `;

      marker.bindPopup(popupHtml, { maxWidth: 260 });
      marker.on('click', () => {
        if (typeof onMarkerClick === 'function' && !pickMode) {
          onMarkerClick(place.id);
        }
      });

      marker.addTo(markerLayer);
    }
  }

  function focusPlace(place) {
    if (!map || !place) return;
    if (typeof place.lat !== 'number' || typeof place.lng !== 'number') return;
    map.flyTo([place.lat, place.lng], Math.max(map.getZoom(), 14), {
      duration: 0.45,
    });
  }

  function resetView() {
    if (!map) return;
    map.setView(DEFAULT_MAP.CENTER, DEFAULT_MAP.ZOOM);
  }

  function enablePickMode(onPicked) {
    if (!map) return false;
    pickMode = true;
    pickCallback = onPicked;
    const container = document.getElementById('map');
    const banner = document.getElementById('map-pick-banner');
    if (container) container.classList.add('is-picking');
    if (banner) banner.hidden = false;
    return true;
  }

  function disablePickMode() {
    pickMode = false;
    pickCallback = null;
    const container = document.getElementById('map');
    const banner = document.getElementById('map-pick-banner');
    if (container) container.classList.remove('is-picking');
    if (banner) banner.hidden = true;
  }

  function getCenter() {
    if (!map) return { lat: DEFAULT_MAP.CENTER[0], lng: DEFAULT_MAP.CENTER[1] };
    const c = map.getCenter();
    return { lat: c.lat, lng: c.lng };
  }

  return {
    init,
    renderMarkers,
    focusPlace,
    resetView,
    enablePickMode,
    disablePickMode,
    getCenter,
  };
})();
