/* ==========================================================================
   Accessibility Navigator — OpenStreetMap (Nominatim) Lookup
   ========================================================================== */

window.AN = window.AN || {};

AN.OSM = (() => {
  const NOMINATIM_SEARCH_URL = 'https://nominatim.openstreetmap.org/search';
  const NOMINATIM_REVERSE_URL = 'https://nominatim.openstreetmap.org/reverse';

  function inferCategory(item) {
    const cls = String(item.class || '').toLowerCase();
    const type = String(item.type || '').toLowerCase();
    const label = `${item.display_name || ''} ${item.name || ''}`.toLowerCase();

    if (cls === 'railway' || cls === 'public_transport' || ['station', 'bus_station', 'subway_entrance'].includes(type)) {
      return 'Transit';
    }
    if (['museum', 'gallery', 'theatre', 'cinema', 'arts_centre', 'attraction'].includes(type) || label.includes('museum')) {
      return 'Museum & Culture';
    }
    if (['library', 'university', 'school', 'college'].includes(type) || label.includes('library')) {
      return 'Library & Education';
    }
    if (['cafe', 'restaurant', 'pub', 'fast_food', 'bakery', 'bar'].includes(type)) {
      return 'Café & Restaurant';
    }
    if (cls === 'shop' || ['mall', 'supermarket', 'marketplace'].includes(type)) {
      return 'Shopping';
    }
    if (['hospital', 'clinic', 'pharmacy', 'doctors', 'dentist'].includes(type)) {
      return 'Healthcare';
    }
    if (['townhall', 'courthouse', 'community_centre', 'post_office', 'embassy', 'civic'].includes(type)) {
      return 'Civic & Public';
    }
    if (cls === 'leisure' || ['park', 'garden', 'nature_reserve'].includes(type)) {
      return 'Park & Outdoors';
    }
    return 'Other';
  }

  function formatShortAddress(item) {
    const addr = item.address || {};
    const streetParts = [addr.house_number, addr.road].filter(Boolean).join(' ');
    const locality = addr.suburb || addr.neighbourhood || addr.quarter || addr.city_district || addr.city || addr.town;
    const postcode = addr.postcode;

    const parts = [streetParts, locality, postcode].filter(Boolean);
    if (parts.length > 0) return parts.join(', ');

    const displayParts = String(item.display_name || '').split(',').map((s) => s.trim());
    return displayParts.slice(1, 5).join(', ') || item.display_name || '';
  }

  async function searchPlaces(query, signal) {
    const trimmed = String(query || '').trim();
    if (trimmed.length < 3) return [];

    // Bias search lightly toward the London map view without blocking worldwide searches
    const params = new URLSearchParams({
      format: 'jsonv2',
      addressdetails: '1',
      limit: '6',
      q: trimmed,
      viewbox: '-0.35,51.62,0.08,51.45',
    });

    const response = await fetch(`${NOMINATIM_SEARCH_URL}?${params.toString()}`, {
      signal,
      headers: {
        Accept: 'application/json',
      },
    });

    if (!response.ok) {
      throw new Error(`OpenStreetMap search returned ${response.status}`);
    }

    const data = await response.json();
    if (!Array.isArray(data)) return [];

    return data.map((item) => {
      const displayParts = String(item.display_name || '').split(',').map((s) => s.trim());
      return {
        name: item.name || displayParts[0] || trimmed,
        address: formatShortAddress(item),
        lat: Number.parseFloat(item.lat),
        lng: Number.parseFloat(item.lon),
        osmId: String(item.osm_id || ''),
        osmType: String(item.osm_type || ''),
        category: inferCategory(item),
      };
    });
  }

  async function reverseGeocode(lat, lng) {
    const params = new URLSearchParams({
      format: 'jsonv2',
      addressdetails: '1',
      lat: String(lat),
      lon: String(lng),
    });

    const response = await fetch(`${NOMINATIM_REVERSE_URL}?${params.toString()}`, {
      headers: { Accept: 'application/json' },
    });

    if (!response.ok) return null;
    const item = await response.json();
    if (!item || !item.display_name) return null;

    const displayParts = String(item.display_name).split(',').map((s) => s.trim());
    return {
      name: item.name || displayParts[0] || '',
      address: formatShortAddress(item),
      category: inferCategory(item),
      osmId: String(item.osm_id || ''),
      osmType: String(item.osm_type || ''),
    };
  }

  return {
    searchPlaces,
    reverseGeocode,
  };
})();
