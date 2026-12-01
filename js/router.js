/* =========================================================
   router.js — Hash-Based Client-Side SPA Router
   ========================================================= */
window.SearchPilot = window.SearchPilot || {};

SearchPilot.Router = (() => {
  const ROUTES = {
    "dashboard":        { group: "Overview", title: "Dashboard", render: (el) => SearchPilot.Dashboard.render(el) },
    "recommendations":  { group: "Overview", title: "Recommendation Center", render: (el) => SearchPilot.Recommendations.render(el) },

    "keywords":         { group: "SEO Intelligence", title: "Keyword Research", render: (el) => SearchPilot.Keywords.render(el, "all") },
    "rank-tracker":     { group: "SEO Intelligence", title: "Rank Tracker", render: (el) => SearchPilot.RankTracker.render(el) },
    "audit":            { group: "SEO Intelligence", title: "Website Audit", render: (el) => SearchPilot.Audit.render(el) },
    "crawler":          { group: "SEO Intelligence", title: "Site Crawler", render: (el) => SearchPilot.Crawler.render(el) },
    "onpage":           { group: "SEO Intelligence", title: "On-Page SEO", render: (el) => SearchPilot.OnPage.render(el) },
    "backlinks":        { group: "SEO Intelligence", title: "Backlink Checker", render: (el) => SearchPilot.Backlinks.render(el) },
    "competitors":      { group: "SEO Intelligence", title: "Competitor Analysis", render: (el) => SearchPilot.Competitors.render(el) },
    "serp":             { group: "SEO Intelligence", title: "SERP Analysis", render: (el) => SearchPilot.SERP.render(el) },
    "local-seo":        { group: "SEO Intelligence", title: "Local SEO", render: (el) => SearchPilot.LocalSEO.render(el) },

    "aeo-dashboard":    { group: "AEO Intelligence", title: "AEO Dashboard", render: (el) => SearchPilot.AEO.render(el, "dashboard") },
    "aeo-questions":    { group: "AEO Intelligence", title: "Question Research", render: (el) => SearchPilot.AEO.render(el, "questions") },
    "aeo-answer":       { group: "AEO Intelligence", title: "Answer Optimization", render: (el) => SearchPilot.AEO.render(el, "answer") },
    "aeo-faq":          { group: "AEO Intelligence", title: "FAQ Analyzer", render: (el) => SearchPilot.AEO.render(el, "faq") },
    "aeo-snippets":     { group: "AEO Intelligence", title: "Featured Snippets", render: (el) => SearchPilot.AEO.render(el, "snippets") },

    "geo-dashboard":    { group: "GEO Intelligence", title: "GEO Dashboard", render: (el) => SearchPilot.GEO.render(el, "dashboard") },
    "geo-visibility":   { group: "GEO Intelligence", title: "AI Visibility", render: (el) => SearchPilot.GEO.render(el, "visibility") },
    "geo-mentions":     { group: "GEO Intelligence", title: "Brand Mentions", render: (el) => SearchPilot.GEO.render(el, "mentions") },
    "geo-citations":    { group: "GEO Intelligence", title: "Citation Tracker", render: (el) => SearchPilot.GEO.render(el, "citations") },
    "geo-crawler":      { group: "GEO Intelligence", title: "AI Crawler Checker", render: (el) => SearchPilot.GEO.render(el, "crawler") },
    "geo-entity":       { group: "GEO Intelligence", title: "Entity Analysis", render: (el) => SearchPilot.GEO.render(el, "entity") },
    "geo-llms":         { group: "GEO Intelligence", title: "llms.txt Checker", render: (el) => SearchPilot.GEO.render(el, "llms") },

    "content-studio":   { group: "Content Intelligence", title: "Content Studio", render: (el) => SearchPilot.Content.render(el, "studio") },
    "topic-clusters":   { group: "Content Intelligence", title: "Topic Clusters", render: (el) => SearchPilot.TopicClusters.render(el) },
    "content-gap":      { group: "Content Intelligence", title: "Content Gap", render: (el) => SearchPilot.Content.render(el, "gap") },
    "content-decay":    { group: "Content Intelligence", title: "Content Decay", render: (el) => SearchPilot.Content.render(el, "decay") },
    "internal-links":   { group: "Content Intelligence", title: "Internal Link Visualizer", render: (el) => SearchPilot.InternalLinks.render(el) },

    "tool-meta":        { group: "SEO Tools", title: "Meta Tag Analyzer", render: (el) => SearchPilot.Tools.render(el, "meta") },
    "tool-schema":      { group: "SEO Tools", title: "Schema Validator", render: (el) => SearchPilot.Tools.render(el, "schema") },
    "tool-robots":      { group: "SEO Tools", title: "Robots.txt Checker", render: (el) => SearchPilot.Tools.render(el, "robots") },
    "tool-sitemap":     { group: "SEO Tools", title: "Sitemap Analyzer", render: (el) => SearchPilot.Tools.render(el, "sitemap") },
    "tool-redirect":    { group: "SEO Tools", title: "Redirect Checker", render: (el) => SearchPilot.Tools.render(el, "redirect") },
    "tool-density":     { group: "SEO Tools", title: "Keyword Density Checker", render: (el) => SearchPilot.Tools.render(el, "density") },
    "tool-serp-preview":{ group: "SEO Tools", title: "SERP Preview Tool", render: (el) => SearchPilot.Tools.render(el, "serp-preview") },
    "tool-faq-gen":     { group: "SEO Tools", title: "FAQ Generator", render: (el) => SearchPilot.Tools.render(el, "faq-gen") },
    "tool-title-gen":   { group: "SEO Tools", title: "Meta Title Generator", render: (el) => SearchPilot.Tools.render(el, "title-gen") },
    "tool-desc-gen":    { group: "SEO Tools", title: "Meta Description Generator", render: (el) => SearchPilot.Tools.render(el, "desc-gen") },
    "tools-all":        { group: "SEO Tools", title: "All 20 SEO Tools", render: (el) => SearchPilot.Tools.render(el, "all") },

    "reports":          { group: "Reports", title: "SEO Reports", render: (el) => SearchPilot.Reports.render(el, "reports") },
    "audit-history":    { group: "Reports", title: "Audit History", render: (el) => SearchPilot.Reports.render(el, "history") },
    "saved-keywords":   { group: "Reports", title: "Saved Keywords", render: (el) => SearchPilot.Keywords.render(el, "saved") },

    "settings":         { group: "Settings", title: "Website Settings", render: (el) => SearchPilot.Settings.render(el, "website") },
    "integrations":     { group: "Settings", title: "Integrations", render: (el) => SearchPilot.Settings.render(el, "integrations") },
    "preferences":      { group: "Settings", title: "Preferences", render: (el) => SearchPilot.Settings.render(el, "preferences") }
  };

  let current = "dashboard";

  function go(route, updateHash = true) {
    if (!ROUTES[route]) route = "dashboard";
    current = route;
    if (updateHash) window.location.hash = route;

    const meta = ROUTES[route];
    document.getElementById("crumbGroup").textContent = meta.group;
    document.getElementById("crumbCurrent").textContent = meta.title;

    document.querySelectorAll(".nav-link, .bottom-nav-btn").forEach((el) => {
      el.classList.toggle("active", el.dataset.route === route);
    });

    SearchPilot.Utils.destroyCharts();
    const main = document.getElementById("mainContent");
    main.innerHTML = "";
    try {
      meta.render(main);
    } catch (err) {
      console.error("Route render error:", route, err);
      main.innerHTML = `<div class="card"><h2>Unable to render module</h2><p>${SearchPilot.Utils.esc(err.message)}</p></div>`;
    }
    SearchPilot.Utils.refreshIcons();
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  function getRoutes() { return ROUTES; }
  function getCurrent() { return current; }

  return { go, getRoutes, getCurrent };
})();
