/* =========================================================
   storage.js — 100% Clean-Slate LocalStorage State Manager
   ========================================================= */
window.SearchPilot = window.SearchPilot || {};

SearchPilot.Storage = (() => {
  const KEY = "searchpilot_clean_v2";

  function createBlankSiteData() {
    return {
      metrics: [],          // { id, date, clicks, impressions, position, indexedPages }
      keywords: [],         // { id, keyword, volume, kd, intent, cpc, competition, opportunity, country, engine, rank, prevRank, rankHistory, targetUrl, saved }
      audits: [],           // { id, url, date, score, urlsDiscovered, errors, warnings, passed, issues: [] }
      crawlUrls: [],        // { id, url, status, depth, internalOut, externalOut, canonical, indexable }
      backlinks: [],        // { id, sourceUrl, targetUrl, anchor, type, firstSeen, lastSeen, authority, status }
      competitors: [],      // { id, domain, visibility, keywords, referringDomains, aiMentions, topPage }
      serpChecks: [],       // { id, date, keyword, intent, features: [], topUrls: [], notes }
      aeo: {
        score: null,
        questions: [],      // { id, question, topic, intent, saved }
        lastFaqCount: null
      },
      geo: {
        brandName: "",
        altNames: "",
        products: "",
        visibilityChecks: [], // { id, date, platform, query, mentioned, cited, citedUrl, competitor }
        entityScore: null
      },
      content: {
        gaps: [],           // { id, topic, competitor, volume, intent }
        decayPages: []      // { id, url, prevClicks, currClicks, note }
      },
      internalLinks: {
        pages: [],          // { id, path, type }
        edges: []           // { from, to }
      },
      clusters: [],         // { id, pillar, spokes: [] }
      recommendations: [],  // { id, category, priority, title, explanation, url, fix, status }
      localNap: { name: "", address: "", phone: "", website: "", category: "" },
      notifications: []
    };
  }

  function createInitialState() {
    return {
      sites: [],
      activeSiteId: null,
      preferences: {
        theme: "light",
        dateRange: "28d",
        country: "US",
        sidebarCollapsed: false
      },
      data: {}
    };
  }

  let state = load();

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return createInitialState();
      const parsed = JSON.parse(raw);
      return Object.assign(createInitialState(), parsed);
    } catch (e) {
      console.error("Storage load error:", e);
      return createInitialState();
    }
  }

  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch (e) {
      console.error("Storage save error:", e);
    }
  }

  function getState() { return state; }

  function getActiveSite() {
    if (!state.activeSiteId) return null;
    return state.sites.find((s) => s.id === state.activeSiteId) || null;
  }

  function getActiveKey() {
    return state.activeSiteId || "_workspace";
  }

  function getSiteData(id) {
    const key = id || getActiveKey();
    if (!state.data[key]) {
      state.data[key] = createBlankSiteData();
      save();
    }
    return state.data[key];
  }

  function addSite({ domain, name, country, category, searchEngine }) {
    const clean = normalizeDomain(domain);
    const id = "site_" + Date.now();
    const site = {
      id,
      domain: clean,
      name: (name || clean.replace(/^https?:\/\//, "")).trim(),
      country: country || "US",
      category: category || "",
      searchEngine: searchEngine || "Google",
      targetKeywords: "",
      competitors: ""
    };
    state.sites.push(site);
    state.activeSiteId = id;
    state.data[id] = createBlankSiteData();
    save();
    return site;
  }

  function normalizeDomain(val) {
    const s = String(val || "").trim();
    if (!s) return "";
    return /^https?:\/\//i.test(s) ? s.replace(/\/+$/, "") : "https://" + s.replace(/\/+$/, "");
  }

  function addNotification(text) {
    const d = getSiteData();
    d.notifications.unshift({
      id: "n_" + Date.now(),
      text,
      time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
    });
    d.notifications = d.notifications.slice(0, 20);
    save();
    if (SearchPilot.Nav && SearchPilot.Nav.renderNotifications) SearchPilot.Nav.renderNotifications();
  }

  function exportBackup() {
    return JSON.stringify(state, null, 2);
  }

  function importBackup(jsonText) {
    const parsed = JSON.parse(jsonText);
    if (!parsed || typeof parsed !== "object" || !Array.isArray(parsed.sites)) {
      throw new Error("Invalid SearchPilot backup JSON.");
    }
    state = Object.assign(createInitialState(), parsed);
    save();
  }

  function resetAll() {
    localStorage.removeItem(KEY);
    state = createInitialState();
    save();
  }

  return {
    getState, save, getActiveSite, getSiteData,
    addSite, normalizeDomain, addNotification,
    exportBackup, importBackup, resetAll
  };
})();
