# Accessibility Navigator

A zero-build, dark-themed web app for discovering and sharing community-verified step-free access information.

> **Verification rule:** *"A feature is verified when at least two visitors agree."*

## Features

- **Faithful Dark UI**: High-contrast dark slate layout with tabular slashed-zero KPI counters (`Places listed`, `Step-free entrance`, `Verified step-free data`, `Awaiting a first report`).
- **Live OpenStreetMap Integration**:
  - Interactive [Leaflet](https://leafletjs.com/) map with OpenStreetMap tiles centered on London.
  - Real-time building lookup via the OpenStreetMap Nominatim API inside **+ Add a place**.
  - **Pick on map** mode to drop a pin manually and auto-fill the address (with offline fallback).
- **Community Consensus Engine** (`js/storage.js`):
  - Tracks 5 features per place: **Step-free entrance**, **Access ramp**, **Lift / elevator**, **Accessible toilet**, and **Accessible parking**.
  - Deduplicates votes per visitor email (updating a report replaces your previous vote).
  - Status badges automatically reflect **Verified yes**, **Verified no**, **Unverified**, **Split opinion**, or **Awaiting report**.
- **Search & Multi-Filter**:
  - Filter by name/address (`/` shortcut focuses search), category, multi-select **Must have** pills, and **Verified only**.
- **Local Demo Auth & Persistence**:
  - Data is stored in `localStorage` with zero backend required.
  - Includes quick demo visitor profiles inside **Sign in** so you can immediately test the 2-visitor agreement workflow.
  - Footer utilities include **Load sample London places**, **Export JSON**, and **Clear all places**.
- **Accessibility Built In**:
  - Skip-to-content link, semantic landmarks, ARIA live regions, keyboard navigation (`Escape` closes modals/drawers, `/` focuses search), high-contrast focus rings, and `prefers-reduced-motion` support.

## Running Locally

Open [index.html](index.html) directly in a modern browser, or serve the folder locally:

```bash
python -m http.server 8000
```

Then visit `http://localhost:8000`.

## Project Structure

```text
accessibility-navigator/
├── index.html       # Semantic layout, modals, drawer, and Leaflet/font links
├── styles.css       # Dark theme design tokens, responsive grid, and component styles
├── js/
│   ├── config.js    # Features, categories, London map defaults, and optional sample data
│   ├── storage.js   # localStorage persistence, KPI calculation, filtering, 2-visitor consensus
│   ├── osm.js       # OpenStreetMap Nominatim search & reverse geocoding
│   ├── map.js       # Leaflet map wrapper, color-coded markers, popups, pick-on-map mode
│   ├── ui.js        # Escaped DOM renderers, tri-toggle vote controls, drawer/modals, toasts
│   └── app.js       # Event wiring and application state controller
└── README.md
```
