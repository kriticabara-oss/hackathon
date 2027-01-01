/* ==========================================================================
   Accessibility Navigator — Shared Configuration
   ========================================================================== */

window.AN = window.AN || {};

AN.CONFIG = {
  APP_NAME: 'Accessibility Navigator',
  VERIFICATION_THRESHOLD: 2,

  STORAGE_KEYS: {
    PLACES: 'accessibility_navigator_places_v1',
    USER: 'accessibility_navigator_user_v1',
  },

  // Matches the London framing in the reference screenshot (Camden, Hampstead, Westminster, City, Canary Wharf)
  DEFAULT_MAP: {
    CENTER: [51.5315, -0.132],
    ZOOM: 12,
    TILE_URL: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    ATTRIBUTION: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors',
  },

  FEATURES: [
    { key: 'stepFree', label: 'Step-free', fullLabel: 'Step-free entrance' },
    { key: 'ramp', label: 'Ramp', fullLabel: 'Access ramp' },
    { key: 'lift', label: 'Lift', fullLabel: 'Lift / elevator' },
    { key: 'toilet', label: 'Toilet', fullLabel: 'Accessible toilet' },
    { key: 'parking', label: 'Parking', fullLabel: 'Accessible parking' },
  ],

  CATEGORIES: [
    'Transit',
    'Museum & Culture',
    'Library & Education',
    'Café & Restaurant',
    'Shopping',
    'Healthcare',
    'Civic & Public',
    'Park & Outdoors',
    'Other',
  ],

  // Optional 1-click sample dataset (not loaded by default so initial state starts clean at 0)
  SAMPLE_PLACES: [
    {
      id: 'sample-british-museum',
      name: 'The British Museum',
      address: 'Great Russell St, London WC1B 3DG',
      category: 'Museum & Culture',
      lat: 51.5194,
      lng: -0.1270,
      osmId: '185745205',
      osmType: 'way',
      createdAt: '2026-12-10T10:00:00.000Z',
      createdBy: 'maya@example.com',
      reports: [
        {
          id: 'rep-bm-1',
          authorName: 'Maya Patel',
          authorEmail: 'maya@example.com',
          createdAt: '2026-12-10T10:05:00.000Z',
          features: { stepFree: true, ramp: true, lift: true, toilet: true, parking: true },
          note: 'Step-free access via the Montague Place rear entrance or the main Great Russell St lifts.',
        },
        {
          id: 'rep-bm-2',
          authorName: 'Samira Khan',
          authorEmail: 'samira@example.com',
          createdAt: '2026-12-14T14:20:00.000Z',
          features: { stepFree: true, ramp: true, lift: true, toilet: true, parking: null },
          note: 'Lifts to all upper galleries worked smoothly. Accessible toilets on the Great Court level.',
        },
      ],
    },
    {
      id: 'sample-kings-cross',
      name: "King's Cross Station",
      address: 'Euston Rd, London N1C 4QP',
      category: 'Transit',
      lat: 51.5320,
      lng: -0.1233,
      osmId: '417284452',
      osmType: 'way',
      createdAt: '2026-12-11T08:30:00.000Z',
      createdBy: 'daniel@example.com',
      reports: [
        {
          id: 'rep-kx-1',
          authorName: 'Daniel Brooks',
          authorEmail: 'daniel@example.com',
          createdAt: '2026-12-11T08:35:00.000Z',
          features: { stepFree: true, ramp: false, lift: true, toilet: true, parking: false },
          note: 'Western concourse is completely level with wide ticket gates and large lifts to the Underground.',
        },
        {
          id: 'rep-kx-2',
          authorName: 'Maya Patel',
          authorEmail: 'maya@example.com',
          createdAt: '2026-12-16T09:10:00.000Z',
          features: { stepFree: true, ramp: null, lift: true, toilet: true, parking: null },
          note: 'Confirmed step-free concourse and Radar-key accessible toilet near platform 9.',
        },
      ],
    },
    {
      id: 'sample-camden-library',
      name: 'Pancras Square Library',
      address: '5 Pancras Square, London N1C 4AG',
      category: 'Library & Education',
      lat: 51.5343,
      lng: -0.1260,
      osmId: '286942254',
      osmType: 'way',
      createdAt: '2026-12-18T11:00:00.000Z',
      createdBy: 'samira@example.com',
      reports: [
        {
          id: 'rep-ps-1',
          authorName: 'Samira Khan',
          authorEmail: 'samira@example.com',
          createdAt: '2026-12-18T11:05:00.000Z',
          features: { stepFree: true, ramp: null, lift: true, toilet: true, parking: null },
          note: 'Level automatic doors right off Pancras Square. Spacious lifts and quiet study spaces.',
        },
      ],
    },
    {
      id: 'sample-hampstead-heath',
      name: 'Kenwood House',
      address: 'Hampstead Ln, London NW3 7JR',
      category: 'Park & Outdoors',
      lat: 51.5712,
      lng: -0.1674,
      osmId: '29518412',
      osmType: 'way',
      createdAt: '2026-12-20T15:00:00.000Z',
      createdBy: 'daniel@example.com',
      reports: [
        {
          id: 'rep-kh-1',
          authorName: 'Daniel Brooks',
          authorEmail: 'daniel@example.com',
          createdAt: '2026-12-20T15:10:00.000Z',
          features: { stepFree: true, ramp: true, lift: false, toilet: true, parking: true },
          note: 'Ground floor is step-free with a gentle ramp. No lift to upper floor rooms.',
        },
        {
          id: 'rep-kh-2',
          authorName: 'Maya Patel',
          authorEmail: 'maya@example.com',
          createdAt: '2026-12-22T12:45:00.000Z',
          features: { stepFree: false, ramp: true, lift: false, toilet: true, parking: true },
          note: 'Gravel path from the west car park can feel steep in a manual chair; terrace ramp itself is fine.',
        },
      ],
    },
    {
      id: 'sample-tate-modern',
      name: 'Tate Modern',
      address: 'Bankside, London SE1 9TG',
      category: 'Museum & Culture',
      lat: 51.5076,
      lng: -0.0994,
      osmId: '502170084',
      osmType: 'way',
      createdAt: '2026-12-24T13:00:00.000Z',
      createdBy: 'maya@example.com',
      reports: [],
    },
  ],
};
