/* =========================================================
   crawler.js — Clean-Slate Site Crawler (Real Sitemap & HTML Link Parser)
   ========================================================= */
window.SearchPilot = window.SearchPilot || {};

SearchPilot.Crawler = (() => {
  function render(container) {
    const U = SearchPilot.Utils;
    const rows = SearchPilot.Storage.getSiteData().crawlUrls || [];

    container.innerHTML = `
      <section class="page-header">
        <div>
          <h1 class="page-title">Site Crawler</h1>
          <p class="page-subtitle">Build a real URL inventory by importing your XML sitemap or extracting links from pasted page HTML.</p>
        </div>
        <div class="page-actions">
          <button type="button" class="btn btn-secondary" id="crExportBtn"><i data-lucide="download"></i> Export CSV</button>
          <button type="button" class="btn btn-ghost" id="crClearBtn">Clear Inventory</button>
        </div>
      </section>

      <div class="notice-banner">
        <i data-lucide="info"></i>
        <span>Full automated domain crawling requires a backend crawler service due to CORS. Populate your real URL inventory below via XML Sitemap import or HTML link extraction.</span>
      </div>

      <section class="grid-2">
        <div class="card">
          <div class="card-header"><h2 class="card-title">1. Import from Sitemap XML</h2></div>
          <div class="form-group">
            <label class="form-label">Paste sitemap.xml content</label>
            <textarea id="crSitemapIn" class="textarea" placeholder="Paste your XML sitemap here..."></textarea>
          </div>
          <div class="form-actions"><button type="button" class="btn btn-primary" id="crParseSitemap">Extract Sitemap URLs</button></div>
        </div>

        <div class="card">
          <div class="card-header"><h2 class="card-title">2. Inspect Page HTML Links</h2></div>
          <div class="form-group">
            <label class="form-label">Page URL</label>
            <input id="crPageUrl" class="input" placeholder="https://yourdomain.com/">
          </div>
          <div class="form-group" style="margin-top:8px;">
            <label class="form-label">Paste Page HTML</label>
            <textarea id="crPageHtml" class="textarea" style="min-height:92px;" placeholder="Paste HTML source to extract links & canonical..."></textarea>
          </div>
          <div class="form-actions"><button type="button" class="btn btn-primary" id="crParseHtml">Inspect &amp; Add Page</button></div>
        </div>
      </section>

      <section class="kpi-grid">
        <div class="kpi-card"><div class="kpi-top">Discovered URLs</div><div class="kpi-value">${rows.length}</div></div>
        <div class="kpi-card"><div class="kpi-top">Indexable</div><div class="kpi-value" style="color:var(--success)">${rows.filter((x) => x.indexable).length}</div></div>
        <div class="kpi-card"><div class="kpi-top">Non-Indexable</div><div class="kpi-value" style="color:var(--warning)">${rows.filter((x) => !x.indexable).length}</div></div>
        <div class="kpi-card"><div class="kpi-top">With Canonical</div><div class="kpi-value">${rows.filter((x) => x.canonical).length}</div></div>
      </section>

      <section class="card">
        <div class="card-header"><h2 class="card-title">URL Inventory</h2>${U.provenanceBadge("Live Data")}</div>
        ${rows.length ? `
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>URL</th><th>Internal Links</th><th>External Links</th><th>Canonical</th><th>Indexable</th><th>Source</th></tr></thead>
              <tbody>
                ${rows.map((r) => `
                  <tr>
                    <td><strong>${U.esc(r.url)}</strong></td>
                    <td>${r.internalOut ?? "—"}</td>
                    <td>${r.externalOut ?? "—"}</td>
                    <td>${U.esc(r.canonical || "—")}</td>
                    <td><span class="badge ${r.indexable ? "badge-success" : "badge-danger"}">${r.indexable ? "Yes" : "No"}</span></td>
                    <td>${U.esc(r.origin || "Parsed")}</td>
                  </tr>
                `).join("")}
              </tbody>
            </table>
          </div>
        ` : U.emptyState("spider", "No URLs in inventory yet", "Paste an XML sitemap or page HTML above to extract real URLs.")}
      </section>
    `;

    container.querySelector("#crParseSitemap").addEventListener("click", () => {
      const xmlStr = container.querySelector("#crSitemapIn").value.trim();
      if (!xmlStr) return U.toast("Paste sitemap XML first.", "error");
      const doc = new DOMParser().parseFromString(xmlStr, "application/xml");
      if (doc.querySelector("parsererror")) return U.toast("Invalid XML sitemap format.", "error");
      const locs = Array.from(doc.querySelectorAll("loc")).map((n) => n.textContent.trim()).filter(Boolean);
      const list = SearchPilot.Storage.getSiteData().crawlUrls;
      let added = 0;
      locs.forEach((loc) => {
        if (list.some((x) => x.url === loc)) return;
        list.push({ id: "u_" + Date.now() + "_" + added, url: loc, internalOut: null, externalOut: null, canonical: "", indexable: true, origin: "Sitemap XML" });
        added++;
      });
      SearchPilot.Storage.save();
      render(container);
      U.toast(`Extracted ${added} URLs from sitemap.`, "success");
    });

    container.querySelector("#crParseHtml").addEventListener("click", () => {
      const url = container.querySelector("#crPageUrl").value.trim();
      const html = container.querySelector("#crPageHtml").value.trim();
      if (!url || !html) return U.toast("Enter both page URL and HTML source.", "error");
      const s = SearchPilot.SEO.extractPageSignals(html, url);
      const list = SearchPilot.Storage.getSiteData().crawlUrls;
      list.unshift({
        id: "u_" + Date.now(), url, internalOut: s.internalLinks, externalOut: s.externalLinks,
        canonical: s.canonical, indexable: !/noindex/i.test(s.robots), origin: "HTML Inspection"
      });
      SearchPilot.Storage.save();
      render(container);
      U.toast("Page inspected and added to inventory.", "success");
    });

    container.querySelector("#crClearBtn").addEventListener("click", () => {
      SearchPilot.Storage.getSiteData().crawlUrls = [];
      SearchPilot.Storage.save();
      render(container);
      U.toast("Crawl inventory cleared.", "info");
    });

    container.querySelector("#crExportBtn").addEventListener("click", () => {
      if (!rows.length) return U.toast("No URLs to export.", "error");
      U.exportCSV("crawl-inventory.csv", ["URL","InternalLinks","ExternalLinks","Canonical","Indexable","Origin"],
        rows.map((r) => [r.url, r.internalOut ?? "", r.externalOut ?? "", r.canonical, r.indexable, r.origin]));
    });
  }

  return { render };
})();
