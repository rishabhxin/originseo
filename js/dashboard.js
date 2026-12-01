/* =========================================================
   dashboard.js — 100% Clean-Slate Overview Dashboard
   ========================================================= */
window.SearchPilot = window.SearchPilot || {};

SearchPilot.Dashboard = (() => {
  function render(container) {
    const site = SearchPilot.Storage.getActiveSite();
    const data = SearchPilot.Storage.getSiteData();
    const U = SearchPilot.Utils;

    const latestAudit = data.audits[0] || null;
    const totalClicks = data.metrics.length ? data.metrics.reduce((s, m) => s + Number(m.clicks || 0), 0) : null;
    const totalImpr = data.metrics.length ? data.metrics.reduce((s, m) => s + Number(m.impressions || 0), 0) : null;
    const avgPos = data.metrics.length
      ? (data.metrics.reduce((s, m) => s + Number(m.position || 0), 0) / data.metrics.length).toFixed(1)
      : null;
    const indexed = data.metrics.length ? data.metrics[data.metrics.length - 1].indexedPages : null;
    const aiChecks = data.geo.visibilityChecks || [];
    const aiScore = aiChecks.length ? Math.round((aiChecks.filter((c) => c.mentioned).length / aiChecks.length) * 100) : null;
    const refDomains = new Set((data.backlinks || []).map((b) => {
      try { return new URL(b.sourceUrl).hostname; } catch (_) { return b.sourceUrl; }
    })).size;

    container.innerHTML = `
      <section class="page-header">
        <div>
          <h1 class="page-title">Welcome back</h1>
          <p class="page-subtitle">Monitor your search performance and discover opportunities to improve your website visibility.</p>
        </div>
        <div class="page-actions">
          <div class="toolbar-group">
            <button type="button" class="btn btn-sm btn-primary" data-dview="seo">SEO</button>
            <button type="button" class="btn btn-sm btn-secondary" data-dview="aeo">AEO</button>
            <button type="button" class="btn btn-sm btn-secondary" data-dview="geo">GEO</button>
          </div>
          <button type="button" class="btn btn-secondary btn-sm" id="dashImportBtn"><i data-lucide="upload"></i> Import CSV</button>
          <button type="button" class="btn btn-primary btn-sm" id="dashLogBtn"><i data-lucide="plus"></i> Log Metrics</button>
        </div>
      </section>

      <section class="card">
        <form class="domain-bar" id="dashDomainForm">
          <input type="text" id="dashDomainInput" class="input" placeholder="Enter your domain (e.g. https://yourdomain.com)" value="${U.esc(site ? site.domain : "")}">
          <button type="submit" class="btn btn-primary">${site ? "Update Domain" : "Set Website"}</button>
          <span class="badge badge-neutral">${site ? U.esc(site.domain) : "No website configured"}</span>
        </form>
      </section>

      <!-- 8 KPI Cards (Clean Slate) -->
      <section class="kpi-grid">
        <div class="kpi-card">
          <div class="kpi-top"><span>SEO Health Score</span>${U.provenanceBadge(latestAudit ? "Live Data" : "Calculated Data")}</div>
          <div class="kpi-value">${latestAudit ? latestAudit.score + "/100" : "—"}</div>
          <div class="kpi-meta">${latestAudit ? latestAudit.errors + " critical errors" : "Run Website Audit"}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-top"><span>Organic Clicks</span>${U.provenanceBadge("User Input")}</div>
          <div class="kpi-value">${totalClicks !== null ? U.num(totalClicks) : "—"}</div>
          <div class="kpi-meta">${data.metrics.length ? data.metrics.length + " logged entries" : "Log or import CSV"}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-top"><span>Organic Impressions</span>${U.provenanceBadge("User Input")}</div>
          <div class="kpi-value">${totalImpr !== null ? U.num(totalImpr) : "—"}</div>
          <div class="kpi-meta">${data.metrics.length ? "Search telemetry" : "Awaiting data"}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-top"><span>Average Position</span>${U.provenanceBadge("Calculated Data")}</div>
          <div class="kpi-value">${avgPos !== null ? avgPos : "—"}</div>
          <div class="kpi-meta">${avgPos !== null ? "Mean rank" : "Awaiting data"}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-top"><span>Indexed Pages</span>${U.provenanceBadge("User Input")}</div>
          <div class="kpi-value">${indexed !== null && indexed !== "" ? U.num(indexed) : "—"}</div>
          <div class="kpi-meta">${indexed !== null && indexed !== "" ? "Latest entry" : "Awaiting data"}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-top"><span>AI Visibility Score</span>${U.provenanceBadge("Calculated Data")}</div>
          <div class="kpi-value">${aiScore !== null ? aiScore + "%" : "—"}</div>
          <div class="kpi-meta">${aiChecks.length ? aiChecks.length + " checks logged" : "Log AI checks"}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-top"><span>Total Keywords</span>${U.provenanceBadge("Calculated Data")}</div>
          <div class="kpi-value">${U.num(data.keywords.length)}</div>
          <div class="kpi-meta">${data.keywords.filter((k) => k.saved).length} saved</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-top"><span>Referring Domains</span>${U.provenanceBadge("Calculated Data")}</div>
          <div class="kpi-value">${U.num(refDomains)}</div>
          <div class="kpi-meta">${data.backlinks.length} backlinks logged</div>
        </div>
      </section>

      <!-- Charts -->
      <section class="grid-2">
        <div class="card">
          <div class="card-header"><div><h2 class="card-title">Organic Clicks &amp; Impressions</h2><p class="card-subtitle">Populates from your logged or imported metrics</p></div></div>
          <div class="chart-box" id="cClicksBox"></div>
        </div>
        <div class="card">
          <div class="card-header"><div><h2 class="card-title">SEO, AEO &amp; GEO Readiness</h2><p class="card-subtitle">Calculated from your audits, AEO checks &amp; GEO checks</p></div></div>
          <div class="chart-box" id="cReadinessBox"></div>
        </div>
      </section>

      <section class="grid-2">
        <div class="card">
          <div class="card-header"><div><h2 class="card-title">Keyword Ranking Distribution</h2><p class="card-subtitle">Populates from keywords with logged rank positions</p></div></div>
          <div class="chart-box" id="cRankBox"></div>
        </div>
        <div class="card">
          <div class="card-header"><div><h2 class="card-title">SEO Health Breakdown</h2><p class="card-subtitle">Errors, warnings, and passed checks from latest HTML audit</p></div></div>
          <div class="chart-box" id="cHealthBox"></div>
        </div>
      </section>

      <!-- Summaries -->
      <section class="grid-2">
        <div class="card">
          <div class="card-header"><h2 class="card-title">Critical SEO Issues</h2><button type="button" class="text-btn" data-go="audit">View All</button></div>
          <div id="dashIssues"></div>
        </div>
        <div class="card">
          <div class="card-header"><h2 class="card-title">Top Performing Keywords</h2><button type="button" class="text-btn" data-go="keywords">View All</button></div>
          <div id="dashTopKw"></div>
        </div>
      </section>

      <section class="grid-3">
        <div class="card">
          <div class="card-header"><h2 class="card-title">Competitor Overview</h2><button type="button" class="text-btn" data-go="competitors">View All</button></div>
          <div id="dashComp"></div>
        </div>
        <div class="card">
          <div class="card-header"><h2 class="card-title">AI Visibility Overview</h2><button type="button" class="text-btn" data-go="geo-visibility">View All</button></div>
          <div id="dashAi"></div>
        </div>
        <div class="card">
          <div class="card-header"><h2 class="card-title">Top Recommendations</h2><button type="button" class="text-btn" data-go="recommendations">View All</button></div>
          <div id="dashRecs"></div>
        </div>
      </section>
    `;

    bind(container, data, latestAudit, aiScore);
  }

  function bind(container, data, latestAudit, aiScore) {
    const U = SearchPilot.Utils;

    container.querySelectorAll("[data-dview]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (btn.dataset.dview === "aeo") SearchPilot.Router.go("aeo-dashboard");
        else if (btn.dataset.dview === "geo") SearchPilot.Router.go("geo-dashboard");
      });
    });

    container.querySelectorAll("[data-go]").forEach((b) => b.addEventListener("click", () => SearchPilot.Router.go(b.dataset.go)));

    container.querySelector("#dashDomainForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const val = container.querySelector("#dashDomainInput").value.trim();
      if (!val) { U.toast("Enter a valid domain.", "error"); return; }
      const site = SearchPilot.Storage.getActiveSite();
      if (site) {
        site.domain = SearchPilot.Storage.normalizeDomain(val);
        site.name = site.domain.replace(/^https?:\/\//, "");
        SearchPilot.Storage.save();
      } else {
        SearchPilot.Storage.addSite({ domain: val });
      }
      SearchPilot.Nav.renderSiteSelector();
      render(container);
      U.refreshIcons();
      U.toast("Active website saved.", "success");
    });

    container.querySelector("#dashLogBtn").addEventListener("click", () => {
      const today = new Date().toISOString().slice(0, 10);
      U.openModal("Log Search Performance Metrics", `
        <form id="mLogForm">
          <div class="form-grid">
            <div class="form-group"><label class="form-label">Date *</label><input id="mlDate" type="date" class="input" value="${today}" required></div>
            <div class="form-group"><label class="form-label">Clicks *</label><input id="mlClicks" type="number" min="0" class="input" required></div>
            <div class="form-group"><label class="form-label">Impressions *</label><input id="mlImpr" type="number" min="0" class="input" required></div>
            <div class="form-group"><label class="form-label">Average Position *</label><input id="mlPos" type="number" min="1" step="0.1" class="input" required></div>
            <div class="form-group"><label class="form-label">Indexed Pages</label><input id="mlIdx" type="number" min="0" class="input" placeholder="Optional"></div>
          </div>
          <div class="form-actions"><button type="button" class="btn btn-secondary" id="mlCan">Cancel</button><button type="submit" class="btn btn-primary">Save</button></div>
        </form>
      `, (b) => {
        b.querySelector("#mlCan").addEventListener("click", U.closeModal);
        b.querySelector("#mLogForm").addEventListener("submit", (e) => {
          e.preventDefault();
          data.metrics.push({
            id: "m_" + Date.now(),
            date: b.querySelector("#mlDate").value,
            clicks: Number(b.querySelector("#mlClicks").value),
            impressions: Number(b.querySelector("#mlImpr").value),
            position: Number(b.querySelector("#mlPos").value),
            indexedPages: b.querySelector("#mlIdx").value ? Number(b.querySelector("#mlIdx").value) : ""
          });
          data.metrics.sort((a, x) => a.date.localeCompare(x.date));
          SearchPilot.Storage.save();
          U.closeModal();
          SearchPilot.Router.go("dashboard", false);
          U.toast("Metrics logged.", "success");
        });
      });
    });

    container.querySelector("#dashImportBtn").addEventListener("click", () => {
      U.openModal("Import Search Console CSV", `
        <div class="form-group">
          <label class="form-label">Select CSV File</label>
          <input type="file" id="mCsvFile" class="input" accept=".csv">
          <p class="form-hint">Columns: <code>date, clicks, impressions, position, indexedPages</code></p>
        </div>
        <div class="form-actions"><button type="button" class="btn btn-secondary" id="mCsvClose">Close</button></div>
      `, (b) => {
        b.querySelector("#mCsvClose").addEventListener("click", U.closeModal);
        b.querySelector("#mCsvFile").addEventListener("change", (e) => {
          const f = e.target.files[0];
          if (!f) return;
          const r = new FileReader();
          r.onload = () => {
            const rows = U.parseCSV(String(r.result || ""));
            if (!rows.length) return U.toast("No valid rows found in CSV.", "error");
            rows.forEach((row) => {
              if (!row.date) return;
              data.metrics.push({
                id: "m_" + Date.now() + "_" + Math.random().toString(36).slice(2, 5),
                date: row.date, clicks: Number(row.clicks || 0), impressions: Number(row.impressions || 0),
                position: Number(row.position || 0), indexedPages: row.indexedpages ? Number(row.indexedpages) : ""
              });
            });
            data.metrics.sort((a, x) => a.date.localeCompare(x.date));
            SearchPilot.Storage.save();
            U.closeModal();
            SearchPilot.Router.go("dashboard", false);
            U.toast(`Imported ${rows.length} rows.`, "success");
          };
          r.readAsText(f);
        });
      });
    });

    // Charts — Empty states until real data exists
    const cClicks = document.getElementById("cClicksBox");
    if (data.metrics.length) {
      cClicks.innerHTML = `<canvas id="chClicks"></canvas>`;
      U.registerChart(new Chart(document.getElementById("chClicks"), {
        type: "line",
        data: {
          labels: data.metrics.map((m) => m.date),
          datasets: [
            { label: "Clicks", data: data.metrics.map((m) => m.clicks), borderColor: "#4F46E5", backgroundColor: "rgba(79,70,229,0.08)", fill: true, tension: 0.35 },
            { label: "Impressions", data: data.metrics.map((m) => m.impressions), borderColor: "#0284C7", borderDash: [4, 4], tension: 0.35 }
          ]
        },
        options: { responsive: true, maintainAspectRatio: false }
      }));
    } else {
      cClicks.innerHTML = U.emptyState("line-chart", "No traffic metrics yet", "Click 'Log Metrics' or 'Import CSV' to plot clicks and impressions.");
    }

    const cReady = document.getElementById("cReadinessBox");
    if (latestAudit || data.aeo.score !== null || aiScore !== null) {
      cReady.innerHTML = `<canvas id="chReady"></canvas>`;
      U.registerChart(new Chart(document.getElementById("chReady"), {
        type: "bar",
        data: {
          labels: ["SEO Health", "AEO Readiness", "GEO Visibility"],
          datasets: [{ label: "Score", data: [latestAudit ? latestAudit.score : 0, data.aeo.score || 0, aiScore || 0], backgroundColor: ["#4F46E5", "#2563EB", "#0284C7"], borderRadius: 6 }]
        },
        options: { responsive: true, maintainAspectRatio: false, scales: { y: { beginAtZero: true, max: 100 } } }
      }));
    } else {
      cReady.innerHTML = U.emptyState("bar-chart-2", "No readiness scores yet", "Run an HTML Audit, AEO Answer check, or log GEO checks.");
    }

    const cRank = document.getElementById("cRankBox");
    const ranked = data.keywords.filter((k) => k.rank);
    if (ranked.length) {
      const b = [0, 0, 0, 0];
      ranked.forEach((k) => { if (k.rank <= 3) b[0]++; else if (k.rank <= 10) b[1]++; else if (k.rank <= 50) b[2]++; else b[3]++; });
      cRank.innerHTML = `<canvas id="chRank"></canvas>`;
      U.registerChart(new Chart(document.getElementById("chRank"), {
        type: "bar",
        data: { labels: ["Top 3", "4–10", "11–50", "51+"], datasets: [{ label: "Keywords", data: b, backgroundColor: "#4F46E5", borderRadius: 6 }] },
        options: { responsive: true, maintainAspectRatio: false, scales: { y: { beginAtZero: true, ticks: { precision: 0 } } } }
      }));
    } else {
      cRank.innerHTML = U.emptyState("bar-chart-3", "No tracked rankings yet", "Add keywords with rank positions in Rank Tracker.");
    }

    const cHealth = document.getElementById("cHealthBox");
    if (latestAudit) {
      cHealth.innerHTML = `<canvas id="chHealth"></canvas>`;
      U.registerChart(new Chart(document.getElementById("chHealth"), {
        type: "doughnut",
        data: { labels: ["Errors", "Warnings", "Passed"], datasets: [{ data: [latestAudit.errors, latestAudit.warnings, latestAudit.passed], backgroundColor: ["#DC2626", "#D97706", "#16A34A"] }] },
        options: { responsive: true, maintainAspectRatio: false }
      }));
    } else {
      cHealth.innerHTML = U.emptyState("pie-chart", "No audits yet", "Run a Website Audit on your page HTML to view breakdown.");
    }

    // Summaries
    const issues = latestAudit ? latestAudit.issues.filter((i) => i.severity !== "Passed" && !i.fixed).slice(0, 4) : [];
    document.getElementById("dashIssues").innerHTML = issues.length
      ? `<div class="check-list">${issues.map((i) => `<div class="check-item"><div><div class="check-item-title">${U.esc(i.name)}</div><div class="check-item-desc">${U.esc(i.fix)}</div></div><span class="badge ${i.severity === "Error" ? "badge-danger" : "badge-warning"}">${i.severity}</span></div>`).join("")}</div>`
      : U.emptyState("shield-check", "No open issues", "Run Website Audit to inspect your HTML.");

    const topKws = [...data.keywords].sort((a, b) => Number(b.volume || 0) - Number(a.volume || 0)).slice(0, 5);
    document.getElementById("dashTopKw").innerHTML = topKws.length
      ? `<div class="table-wrap"><table class="data-table"><thead><tr><th>Keyword</th><th>Vol</th><th>KD</th><th>Pos</th></tr></thead><tbody>${topKws.map((k) => `<tr><td><strong>${U.esc(k.keyword)}</strong></td><td>${U.num(k.volume)}</td><td>${U.num(k.kd)}</td><td>${k.rank ? "#" + k.rank : "—"}</td></tr>`).join("")}</tbody></table></div>`
      : U.emptyState("key-round", "No keywords tracked", "Add or import keywords in Keyword Research.");

    document.getElementById("dashComp").innerHTML = data.competitors.length
      ? `<div class="check-list">${data.competitors.slice(0, 3).map((c) => `<div class="check-item"><div><div class="check-item-title">${U.esc(c.domain)}</div><div class="check-item-desc">${U.num(c.keywords)} KWs · ${U.num(c.referringDomains)} RDs</div></div><span class="badge badge-neutral">${c.visibility !== null && c.visibility !== "" ? c.visibility + "%" : "—"}</span></div>`).join("")}</div>`
      : U.emptyState("swords", "No competitors added", "Add competitors in Competitor Analysis.");

    const aiList = data.geo.visibilityChecks.slice(0, 4);
    document.getElementById("dashAi").innerHTML = aiList.length
      ? `<div class="check-list">${aiList.map((a) => `<div class="check-item"><div><div class="check-item-title">${U.esc(a.platform)}</div><div class="check-item-desc">${U.esc(a.query)}</div></div><span class="badge ${a.cited ? "badge-success" : a.mentioned ? "badge-info" : "badge-neutral"}">${a.cited ? "Cited" : a.mentioned ? "Mentioned" : "Absent"}</span></div>`).join("")}</div>`
      : U.emptyState("sparkles", "No AI checks yet", "Log prompt checks in AI Visibility.");

    const recs = data.recommendations.filter((r) => r.status === "Open").slice(0, 3);
    document.getElementById("dashRecs").innerHTML = recs.length
      ? `<div class="check-list">${recs.map((r) => `<div class="check-item"><div><div class="check-item-title">${U.esc(r.title)}</div><div class="check-item-desc">${U.esc(r.category)}</div></div><span class="badge ${r.priority === "High" ? "badge-danger" : "badge-warning"}">${r.priority}</span></div>`).join("")}</div>`
      : U.emptyState("lightbulb", "No recommendations yet", "Add tasks or sync from Website Audit.");
  }

  return { render };
})();
