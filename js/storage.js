/* ==========================================================================
   Accessibility Navigator — Local Storage & Community Verification Engine
   ========================================================================== */

window.AN = window.AN || {};

AN.Storage = (() => {
  const { STORAGE_KEYS, FEATURES, VERIFICATION_THRESHOLD } = AN.CONFIG;

  function safeParse(raw, fallback) {
    if (!raw) return fallback;
    try {
      const parsed = JSON.parse(raw);
      return parsed ?? fallback;
    } catch {
      return fallback;
    }
  }

  function loadPlaces() {
    try {
      const data = safeParse(localStorage.getItem(STORAGE_KEYS.PLACES), []);
      return Array.isArray(data) ? data : [];
    } catch {
      return [];
    }
  }

  function savePlaces(places) {
    try {
      localStorage.setItem(STORAGE_KEYS.PLACES, JSON.stringify(places));
    } catch (err) {
      console.warn('Could not persist places to localStorage:', err);
    }
  }

  function loadUser() {
    try {
      const user = safeParse(localStorage.getItem(STORAGE_KEYS.USER), null);
      if (user && user.name && user.email) return user;
      return null;
    } catch {
      return null;
    }
  }

  function saveUser(user) {
    try {
      if (!user) {
        localStorage.removeItem(STORAGE_KEYS.USER);
      } else {
        localStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(user));
      }
    } catch (err) {
      console.warn('Could not persist user to localStorage:', err);
    }
  }

  function generateId(prefix = 'id') {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') {
      return `${prefix}-${window.crypto.randomUUID().slice(0, 8)}`;
    }
    return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  }

  /**
   * Computes community consensus for every feature of a place.
   * Deduplicates votes by visitor email (latest report wins).
   * A feature is verified when >= VERIFICATION_THRESHOLD (2) visitors agree.
   */
  function analyzePlace(place) {
    const reports = Array.isArray(place.reports) ? place.reports : [];

    // Map unique visitor -> their latest report
    const latestByVisitor = new Map();
    const sorted = [...reports].sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
    for (const report of sorted) {
      const key = String(report.authorEmail || report.authorName || report.id).trim().toLowerCase();
      latestByVisitor.set(key, report);
    }

    const uniqueReports = Array.from(latestByVisitor.values());
    const featureStats = {};
    let verifiedFeatureCount = 0;
    let disputedFeatureCount = 0;

    for (const feat of FEATURES) {
      let yesCount = 0;
      let noCount = 0;

      for (const report of uniqueReports) {
        const val = report.features ? report.features[feat.key] : null;
        if (val === true) yesCount += 1;
        else if (val === false) noCount += 1;
      }

      let status = 'none';
      if (yesCount >= VERIFICATION_THRESHOLD && yesCount > noCount) {
        status = 'verified-yes';
        verifiedFeatureCount += 1;
      } else if (noCount >= VERIFICATION_THRESHOLD && noCount > yesCount) {
        status = 'verified-no';
        verifiedFeatureCount += 1;
      } else if (yesCount > 0 && noCount > 0) {
        status = 'disputed';
        disputedFeatureCount += 1;
      } else if (yesCount === 1) {
        status = 'unverified-yes';
      } else if (noCount === 1) {
        status = 'unverified-no';
      }

      featureStats[feat.key] = {
        yesCount,
        noCount,
        status,
        isVerified: status === 'verified-yes' || status === 'verified-no',
        isPositive: status === 'verified-yes' || status === 'unverified-yes',
      };
    }

    const stepFreeStat = featureStats.stepFree;
    let overallStatus = 'awaiting';
    if (uniqueReports.length === 0) {
      overallStatus = 'awaiting';
    } else if (verifiedFeatureCount > 0) {
      overallStatus = 'verified';
    } else if (disputedFeatureCount > 0) {
      overallStatus = 'disputed';
    } else {
      overallStatus = 'reported';
    }

    return {
      reportCount: uniqueReports.length,
      totalSubmissions: reports.length,
      features: featureStats,
      verifiedFeatureCount,
      disputedFeatureCount,
      hasStepFreeEntrance: stepFreeStat.isPositive,
      hasVerifiedStepFreeData: stepFreeStat.isVerified,
      overallStatus,
    };
  }

  function computeKPIs(places) {
    let stepFree = 0;
    let verified = 0;
    let awaiting = 0;

    for (const place of places) {
      const analysis = analyzePlace(place);
      if (analysis.reportCount === 0) awaiting += 1;
      if (analysis.hasStepFreeEntrance) stepFree += 1;
      if (analysis.hasVerifiedStepFreeData) verified += 1;
    }

    return {
      total: places.length,
      stepFree,
      verified,
      awaiting,
    };
  }

  function filterPlaces(places, filters) {
    const query = (filters.query || '').trim().toLowerCase();
    const category = filters.category || 'all';
    const requiredFeatures = Array.isArray(filters.features) ? filters.features : [];
    const verifiedOnly = Boolean(filters.verifiedOnly);

    return places.filter((place) => {
      if (query) {
        const haystack = `${place.name} ${place.address} ${place.category}`.toLowerCase();
        if (!haystack.includes(query)) return false;
      }

      if (category !== 'all' && place.category !== category) {
        return false;
      }

      const analysis = analyzePlace(place);

      if (requiredFeatures.length > 0) {
        for (const featKey of requiredFeatures) {
          const stat = analysis.features[featKey];
          if (!stat) return false;
          if (verifiedOnly) {
            if (stat.status !== 'verified-yes') return false;
          } else {
            if (!stat.isPositive) return false;
          }
        }
      } else if (verifiedOnly) {
        if (analysis.verifiedFeatureCount === 0) return false;
      }

      return true;
    });
  }

  return {
    loadPlaces,
    savePlaces,
    loadUser,
    saveUser,
    generateId,
    analyzePlace,
    computeKPIs,
    filterPlaces,
  };
})();
