/* =========================================================
   audit.js — Real Client-Side HTML Technical SEO Auditor
   ========================================================= */
window.SearchPilot = window.SearchPilot || {};

SearchPilot.Audit = (() => {
  let sevFilter = "All";

  function render(container) {
    const U = SearchPilot.Utils;
    const site = SearchPilot.Storage.getActiveSite();
    const audits = SearchPilot.Storage.getSiteData().audits || [];

    container.innerHTML = `
      <section class="page-header">
        <div>
          <h1 class="page-title">Website Audit</h1>
          <p class="page-subtitle">Inspect Technical SEO, Performance indicators, and Content quality directly in your browser.</p>
        </div>
        <div class="page-actions">
          <button type="button" class="btn btn-secondary" id="auditExportBtn"><i data-lucide="download"></i> Export CSV</button>
        </div>
      </section>

      <div class="notice-banner">
        <i data-lucide="info"></i>
        <span><strong>CORS Transparency:</strong> Browser JavaScript cannot directly fetch arbitrary external domains. Paste your page's raw HTML source (View Source → Copy) or upload an <code>.html</code> file for a 100% live client-side DOM audit.</span>
      </div>

      <section class="card">
        <div class="form-grid">
          <div class="form-group">
            <label class="form-label" for="audUrl">Target Page URL</label>
            <input type="url" id="audUrl" class="input" placeholder="https://yourdomain.com/page" value="${U.esc(site ? site.domain : "")}">
          </div>
          <div class="form-group">
            <label class="form-label" for="audFile">Upload Local .html File</label>
            <input type="file" id="audFile" class="input" accept=".html,.htm">
          </div>
        </div>
        <div class="form-group" style="margin-top:12px;">
          <label class="form-label" for="audHtml">Paste Raw HTML Source *</label>
          <textarea id="audHtml" class="textarea" placeholder="Paste full HTML source here..."></textarea>
        </div>
        <div id="audProgWrap" class="hidden" style="margin-top:10px;">
          <div class="form-hint" id="audProgText">Inspecting DOM...</div>
          <div class="progress-track" style="margin-top:4px;"><div class="progress-fill" id="audProgBar"></div></div>
        </div>
        <div class="form-actions">
          <button type="button" class="btn btn-primary" id="audRunBtn"><i data-lucide="play"></i> Run Live HTML Audit</button>
        </div>
      </section>

      <div id="audResults"></div>
    `;

    container.querySelector("#audFile").addEventListener("change", (e) => {
      const f = e.target.files[0];
      if (!f) return;
      const r = new FileReader();
      r.onload = () => { container.querySelector("#audHtml").value = String(r.result || ""); U.toast(`Loaded ${f.name}`, "info"); };
      r.readAsText(f);
    });

    container.querySelector("#audRunBtn").addEventListener("click", () => {
      const html = container.querySelector("#audHtml").value.trim();
      const url = container.querySelector("#audUrl").value.trim() || "Pasted HTML";
      if (!html) { U.toast("Paste HTML source or upload a file to run an audit.", "error"); return; }
      executeAudit(url, html);
    });

    container.querySelector("#auditExportBtn").addEventListener("click", () => {
      const latest = SearchPilot.Storage.getSiteData().audits[0];
      if (!latest) { U.toast("No audit to export yet.", "error"); return; }
      U.exportCSV("website-audit.csv", ["Severity","Category","Issue","URL","Fix","Fixed"],
        latest.issues.map((i) => [i.severity, i.category, i.name, i.url, i.fix, i.fixed ? "Yes" : "No"]));
    });

    renderAuditResult(audits[0] || null);
  }

  function executeAudit(url, html) {
    const wrap = document.getElementById("audProgWrap");
    const bar = document.getElementById("audProgBar");
    wrap.classList.remove("hidden");
    bar.style.width = "40%";

    setTimeout(() => {
      bar.style.width = "100%";
      const s = SearchPilot.SEO.extractPageSignals(html, url);
      const issues = [];
      const add = (sev, cat, name, desc, fix) => issues.push({ id: "i_" + Math.random().toString(36).slice(2, 8), severity: sev, category: cat, name, description: desc, url, fix, fixed: false });

      if (/^https:\/\//i.test(url)) add("Passed", "Technical SEO", "HTTPS Protocol", "URL uses secure HTTPS.", "None");
      else if (/^http:\/\//i.test(url)) add("Error", "Technical SEO", "Non-HTTPS URL", "URL is served over unencrypted HTTP.", "Migrate to HTTPS.");

      if (!s.title) add("Error", "Content", "Missing Title Tag", "No <title> found.", "Add a unique 30–60 char title.");
      else if (s.title.length < 30 || s.title.length > 60) add("Warning", "Technical SEO", "Title Length", `Title is ${s.title.length} chars.`, "Aim for 30–60 chars.");
      else add("Passed", "Technical SEO", "Valid Title Tag", `${s.title.length} characters.`, "None");

      if (!s.description) add("Error", "Content", "Missing Meta Description", "No meta description found.", "Add a 120–160 char meta description.");
      else if (s.description.length < 110 || s.description.length > 165) add("Warning", "Technical SEO", "Meta Description Length", `${s.description.length} characters.`, "Aim for 120–160 chars.");
      else add("Passed", "Technical SEO", "Meta Description Present", `${s.description.length} characters.`, "None");

      if (s.h1s.length === 0) add("Error", "Technical SEO", "Missing H1", "No <h1> element detected.", "Add one descriptive <h1>.");
      else if (s.h1s.length > 1) add("Warning", "Technical SEO", "Multiple H1 Tags", `Detected ${s.h1s.length} H1 tags.`, "Use a single primary H1.");
      else add("Passed", "Technical SEO", "Single H1 Tag", s.h1s[0].slice(0, 60), "None");

      if (!s.canonical) add("Warning", "Technical SEO", "Missing Canonical Tag", "No canonical link found.", "Add self-referencing canonical URL.");
      else add("Passed", "Technical SEO", "Canonical Configured", s.canonical, "None");

      if (/noindex/i.test(s.robots)) add("Error", "Technical SEO", "Noindex Directive", `robots="${s.robots}"`, "Remove noindex if page should rank.");
      else add("Passed", "Technical SEO", "Indexable Page", "No noindex directive found.", "None");

      if (s.missingAlt > 0) add("Error", "Technical SEO", "Images Missing Alt Text", `${s.missingAlt} of ${s.imgsCount} images lack alt.`, "Add descriptive alt attributes.");
      else if (s.imgsCount > 0) add("Passed", "Technical SEO", "Image Alt Coverage", `All ${s.imgsCount} images have alt text.`, "None");

      const blocking = Array.from(s.doc.querySelectorAll("head script[src]")).filter((el) => !el.hasAttribute("defer") && !el.hasAttribute("async")).length;
      if (blocking > 0) add("Warning", "Performance", "Render-Blocking Scripts", `${blocking} head script(s) without defer/async.`, "Add defer or async.");
      else add("Passed", "Performance", "Non-Blocking Scripts", "No blocking scripts in <head>.", "None");

      if (s.wordCount < 300) add("Warning", "Content", "Thin Content", `Only ${s.wordCount} words detected.`, "Expand content depth to 300+ words.");
      else add("Passed", "Content", "Content Depth", `${s.wordCount} words detected.`, "None");

      const errors = issues.filter((i) => i.severity === "Error").length;
      const warnings = issues.filter((i) => i.severity === "Warning").length;
      const passed = issues.filter((i) => i.severity === "Passed").length;
      const score = Math.max(0, Math.min(100, 100 - errors * 15 - warnings * 6));

      const auditObj = {
        id: "aud_" + Date.now(), url, date: new Date().toLocaleString(),
        score, urlsDiscovered: 1, errors, warnings, passed, source: "Live Data", issues
      };
      SearchPilot.Storage.getSiteData().audits.unshift(auditObj);
      SearchPilot.Storage.save();
      SearchPilot.Storage.addNotification(`Live HTML audit completed for ${url} (${score}/100).`);
      wrap.classList.add("hidden");
      bar.style.width = "0%";
      renderAuditResult(auditObj);
      SearchPilot.Utils.toast(`Audit completed: ${score}/100`, "success");
    }, 280);
  }

  function renderAuditResult(audit) {
    const U = SearchPilot.Utils;
    const area = document.getElementById("audResults");
    if (!audit) {
      area.innerHTML = `<div class="card">${U.emptyState("shield-check", "No audit results yet", "Paste HTML or upload an .html file above to run your first live technical audit.")}</div>`;
      U.refreshIcons();
      return;
    }
    const filtered = audit.issues.filter((i) => sevFilter === "All" || i.severity === sevFilter);

    area.innerHTML = `
      <section class="grid-2" style="margin-bottom:18px;">
        <div class="card">
          <div class="card-header">
            <div><h2 class="card-title">Health Score ${U.provenanceBadge("Live Data")}</h2><p class="card-subtitle">${U.esc(audit.url)} · ${U.esc(audit.date)}</p></div>
            <div class="score-ring">${audit.score}</div>
          </div>
          <div class="grid-3">
            <div class="kpi-card"><div class="kpi-top">Errors</div><div class="kpi-value" style="color:var(--danger)">${audit.errors}</div></div>
            <div class="kpi-card"><div class="kpi-top">Warnings</div><div class="kpi-value" style="color:var(--warning)">${audit.warnings}</div></div>
            <div class="kpi-card"><div class="kpi-top">Passed</div><div class="kpi-value" style="color:var(--success)">${audit.passed}</div></div>
          </div>
        </div>
        <div class="card">
          <div class="card-header"><h2 class="card-title">Issue Distribution</h2></div>
          <div class="chart-box" style="height:180px;"><canvas id="audChart"></canvas></div>
        </div>
      </section>

      <section class="card">
        <div class="toolbar">
          <div class="toolbar-group">
            ${["All", "Error", "Warning", "Passed"].map((s) => `<button type="button" class="btn btn-sm ${sevFilter === s ? "btn-primary" : "btn-secondary"}" data-asev="${s}">${s}</button>`).join("")}
          </div>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>Severity</th><th>Category</th><th>Issue</th><th>Details</th><th>Fix</th><th>Status</th></tr></thead>
            <tbody>
              ${filtered.map((i) => `
                <tr>
                  <td><span class="badge ${i.severity === "Error" ? "badge-danger" : i.severity === "Warning" ? "badge-warning" : "badge-success"}">${i.severity}</span></td>
                  <td>${U.esc(i.category)}</td>
                  <td><strong>${U.esc(i.name)}</strong></td>
                  <td>${U.esc(i.description)}</td>
                  <td>${U.esc(i.fix)}</td>
                  <td>${i.severity !== "Passed" ? `<button type="button" class="btn btn-ghost btn-sm" data-fix="${i.id}">${i.fixed ? "Fixed ✓" : "Mark Fixed"}</button>` : "—"}</td>
                </tr>
              `).join("")}
            </tbody>
          </table>
        </div>
      </section>
    `;

    area.querySelectorAll("[data-asev]").forEach((b) => b.addEventListener("click", () => { sevFilter = b.dataset.asev; renderAuditResult(audit); }));
    area.querySelectorAll("[data-fix]").forEach((b) => b.addEventListener("click", () => {
      const item = audit.issues.find((x) => x.id === b.dataset.fix);
      if (item) { item.fixed = !item.fixed; SearchPilot.Storage.save(); renderAuditResult(audit); }
    }));

    U.destroyCharts();
    U.registerChart(new Chart(document.getElementById("audChart"), {
      type: "doughnut",
      data: { labels: ["Errors", "Warnings", "Passed"], datasets: [{ data: [audit.errors, audit.warnings, audit.passed], backgroundColor: ["#DC2626", "#D97706", "#16A34A"] }] },
      options: { responsive: true, maintainAspectRatio: false }
    }));
  }

  return { render };
})();
