/* =========================================================
   reports.js — Clean-Slate Printable / PDF Reports & Audit History
   ========================================================= */
window.SearchPilot = window.SearchPilot || {};

SearchPilot.Reports = (() => {
  function render(container, section = "reports") {
    const U = SearchPilot.Utils;
    const site = SearchPilot.Storage.getActiveSite();
    const data = SearchPilot.Storage.getSiteData();
    const latestAudit = data.audits[0] || null;
    const aiChecks = data.geo.visibilityChecks || [];
    const aiVis = aiChecks.length ? Math.round((aiChecks.filter((c) => c.mentioned).length / aiChecks.length) * 100) : null;

    if (section === "history") {
      container.innerHTML = `
        <section class="page-header">
          <div><h1 class="page-title">Audit History</h1><p class="page-subtitle">Persisted technical audit snapshots for ${U.esc(site?.domain || "your workspace")}.</p></div>
        </section>
        <section class="card">
          ${data.audits.length ? `
            <div class="table-wrap"><table class="data-table"><thead><tr><th>Date</th><th>URL</th><th>Score</th><th>Errors</th><th>Warnings</th><th>Passed</th><th>Source</th></tr></thead><tbody>
              ${data.audits.map((a) => `<tr><td>${U.esc(a.date)}</td><td>${U.esc(a.url)}</td><td><strong>${a.score}/100</strong></td><td>${a.errors}</td><td>${a.warnings}</td><td>${a.passed}</td><td>${U.provenanceBadge(a.source)}</td></tr>`).join("")}
            </tbody></table></div>
          ` : U.emptyState("history", "No audit history yet", "Run a Website Audit to log snapshots here.")}
        </section>
      `;
      return;
    }

    container.innerHTML = `
      <section class="page-header">
        <div>
          <h1 class="page-title">Executive SEO + AEO + GEO Report</h1>
          <p class="page-subtitle">Property: ${U.esc(site?.domain || "No domain configured")} · Generated ${new Date().toLocaleDateString()}</p>
        </div>
        <div class="page-actions">
          <button type="button" class="btn btn-secondary" id="repCsvBtn"><i data-lucide="download"></i> Export CSV</button>
          <button type="button" class="btn btn-primary" id="repPrintBtn"><i data-lucide="printer"></i> Print / Save PDF</button>
        </div>
      </section>

      <section class="kpi-grid">
        <div class="kpi-card"><div class="kpi-top">SEO Health</div><div class="kpi-value">${latestAudit ? latestAudit.score + "/100" : "—"}</div></div>
        <div class="kpi-card"><div class="kpi-top">AEO Readiness</div><div class="kpi-value">${data.aeo.score !== null ? data.aeo.score + "/100" : "—"}</div></div>
        <div class="kpi-card"><div class="kpi-top">GEO Visibility</div><div class="kpi-value">${aiVis !== null ? aiVis + "%" : "—"}</div></div>
        <div class="kpi-card"><div class="kpi-top">Tracked Keywords</div><div class="kpi-value">${data.keywords.length}</div></div>
      </section>

      <section class="card">
        <div class="card-header"><h2 class="card-title">Optimization Recommendations</h2></div>
        ${data.recommendations.length ? `
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>Priority</th><th>Category</th><th>Recommendation</th><th>URL</th><th>Status</th></tr></thead>
              <tbody>
                ${data.recommendations.map((r) => `<tr><td>${r.priority}</td><td>${U.esc(r.category)}</td><td>${U.esc(r.title)}</td><td>${U.esc(r.url || "—")}</td><td>${r.status}</td></tr>`).join("")}
              </tbody>
            </table>
          </div>
        ` : U.emptyState("file-bar-chart-2", "No recommendations logged yet", "Run audits or add tasks in Recommendation Center to include them in this report.")}
      </section>
    `;

    container.querySelector("#repPrintBtn").addEventListener("click", () => window.print());
    container.querySelector("#repCsvBtn").addEventListener("click", () => {
      U.exportCSV("searchpilot-report.csv", ["Metric", "Value"], [
        ["Domain", site?.domain || "Not set"],
        ["SEO Health Score", latestAudit ? latestAudit.score : "N/A"],
        ["AEO Readiness", data.aeo.score !== null ? data.aeo.score : "N/A"],
        ["GEO AI Visibility (%)", aiVis !== null ? aiVis : "N/A"],
        ["Tracked Keywords", data.keywords.length],
        ["Backlinks Logged", data.backlinks.length]
      ]);
    });
  }

  return { render };
})();
