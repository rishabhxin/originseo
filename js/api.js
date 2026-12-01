/* =========================================================
   api.js — Integration-Ready Service Layer (No Frontend Secrets)
   ========================================================= */
window.SearchPilot = window.SearchPilot || {};

SearchPilot.API = (() => {
  const INTEGRATIONS = [
    { id: "gsc", name: "Google Search Console", category: "Search Performance", status: "Integration Required", desc: "Connect via backend OAuth proxy to stream live clicks, impressions, queries, and index coverage." },
    { id: "ga4", name: "Google Analytics 4", category: "Analytics", status: "Integration Required", desc: "Import organic sessions, engagement rate, and landing page conversions." },
    { id: "psi", name: "PageSpeed Insights", category: "Core Web Vitals", status: "Integration Required", desc: "Fetch live LCP, INP, and CLS lab & field telemetry per URL." },
    { id: "kw_provider", name: "Keyword Data Provider", category: "Keyword Intelligence", status: "Integration Required", desc: "Plug in DataForSEO, Semrush, or Ahrefs API through a secure server endpoint." },
    { id: "bl_provider", name: "Backlink Data Provider", category: "Off-Page SEO", status: "Integration Required", desc: "Retrieve referring domains, anchor profiles, and authority scores." },
    { id: "ai_monitor", name: "AI Search Monitor", category: "GEO Intelligence", status: "Integration Required", desc: "Scheduled prompt polling across ChatGPT, Perplexity, Gemini, Claude, and Copilot." }
  ];

  function getIntegrations() {
    return INTEGRATIONS;
  }

  function requestBackendNotice(featureName) {
    SearchPilot.Utils.toast(`${featureName} requires a backend API proxy. Currently using local/demo mode.`, "info");
  }

  return { getIntegrations, requestBackendNotice };
})();
