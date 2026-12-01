/* =========================================================
   settings.js — Clean-Slate Website Settings, Integrations & Backup
   ========================================================= */
window.SearchPilot = window.SearchPilot || {};

SearchPilot.Settings = (() => {
  function render(container, section = "website") {
    const U = SearchPilot.Utils;
    const site = SearchPilot.Storage.getActiveSite();
    const prefs = SearchPilot.Storage.getState().preferences;

    container.innerHTML = `
      <section class="page-header">
        <div>
          <h1 class="page-title">Settings &amp; Integrations</h1>
          <p class="page-subtitle">Configure website properties, backend integration slots, workspace theme, and JSON backups.</p>
        </div>
      </section>

      <div class="tabs">
        <button type="button" class="tab-btn ${section === "website" ? "active" : ""}" data-stab="settings">Website Settings</button>
        <button type="button" class="tab-btn ${section === "integrations" ? "active" : ""}" data-stab="integrations">Integrations</button>
        <button type="button" class="tab-btn ${section === "preferences" ? "active" : ""}" data-stab="preferences">Preferences &amp; Backup</button>
      </div>

      <div id="settingsBody"></div>
    `;

    container.querySelectorAll("[data-stab]").forEach((b) => b.addEventListener("click", () => SearchPilot.Router.go(b.dataset.stab)));
    const body = document.getElementById("settingsBody");

    if (section === "website") {
      if (!site) {
        body.innerHTML = `<section class="card">${U.emptyState("globe", "No website property configured yet", "Add your website domain to configure country, category, and target keywords.", `<button type="button" class="btn btn-primary" id="setAddSiteBtn" style="margin-top:8px;">Add Website Property</button>`)}</section>`;
        body.querySelector("#setAddSiteBtn").addEventListener("click", () => SearchPilot.Nav.openAddSiteModal());
        return;
      }
      body.innerHTML = `
        <section class="card">
          <form id="siteSetForm">
            <div class="form-grid">
              <div class="form-group"><label class="form-label">Website Domain *</label><input id="stDom" class="input" value="${U.esc(site.domain)}" required></div>
              <div class="form-group"><label class="form-label">Website Name *</label><input id="stName" class="input" value="${U.esc(site.name)}" required></div>
              <div class="form-group"><label class="form-label">Target Country</label><input id="stCountry" class="input" value="${U.esc(site.country || "US")}"></div>
              <div class="form-group"><label class="form-label">Business Category</label><input id="stCat" class="input" value="${U.esc(site.category || "")}"></div>
              <div class="form-group"><label class="form-label">Preferred Search Engine</label>
                <select id="stEng" class="select">
                  <option value="Google" ${site.searchEngine === "Google" ? "selected" : ""}>Google</option>
                  <option value="Bing" ${site.searchEngine === "Bing" ? "selected" : ""}>Bing</option>
                  <option value="DuckDuckGo" ${site.searchEngine === "DuckDuckGo" ? "selected" : ""}>DuckDuckGo</option>
                </select>
              </div>
              <div class="form-group"><label class="form-label">Target Keywords</label><input id="stKws" class="input" value="${U.esc(site.targetKeywords || "")}"></div>
            </div>
            <div class="form-group" style="margin-top:12px;"><label class="form-label">Competitor Domains (comma-separated)</label><input id="stComps" class="input" value="${U.esc(site.competitors || "")}"></div>
            <div class="form-actions"><button type="submit" class="btn btn-primary">Save Website Settings</button></div>
          </form>
        </section>
      `;
      body.querySelector("#siteSetForm").addEventListener("submit", (e) => {
        e.preventDefault();
        site.domain = SearchPilot.Storage.normalizeDomain(body.querySelector("#stDom").value);
        site.name = body.querySelector("#stName").value.trim();
        site.country = body.querySelector("#stCountry").value.trim();
        site.category = body.querySelector("#stCat").value.trim();
        site.searchEngine = body.querySelector("#stEng").value;
        site.targetKeywords = body.querySelector("#stKws").value.trim();
        site.competitors = body.querySelector("#stComps").value.trim();
        SearchPilot.Storage.save();
        SearchPilot.Nav.renderSiteSelector();
        U.toast("Website settings saved.", "success");
      });
    } else if (section === "integrations") {
      const list = SearchPilot.API.getIntegrations();
      body.innerHTML = `
        <div class="notice-banner" style="margin-bottom:16px;">
          <i data-lucide="shield-alert"></i>
          <span><strong>Security Note:</strong> Never place secret API keys in client-side JavaScript. Connect these providers through a secure backend proxy when deploying to production.</span>
        </div>
        <div class="grid-2">
          ${list.map((intg) => `
            <div class="card">
              <div class="card-header">
                <div><h3 class="card-title">${U.esc(intg.name)}</h3><p class="card-subtitle">${U.esc(intg.category)}</p></div>
                ${U.provenanceBadge(intg.status)}
              </div>
              <p class="form-hint" style="margin-bottom:12px;">${U.esc(intg.desc)}</p>
              <button type="button" class="btn btn-secondary btn-sm" data-connect="${U.esc(intg.name)}">Configure Proxy</button>
            </div>
          `).join("")}
        </div>
      `;
      body.querySelectorAll("[data-connect]").forEach((b) => {
        b.addEventListener("click", () => SearchPilot.API.requestBackendNotice(b.dataset.connect));
      });
    } else {
      body.innerHTML = `
        <section class="card">
          <div class="card-header"><h2 class="card-title">Preferences, Backup &amp; Reset</h2></div>
          <div class="check-list">
            <div class="check-item">
              <div><div class="check-item-title">Theme Mode</div><div class="check-item-desc">Currently set to ${prefs.theme === "dark" ? "Dark" : "Light"} mode.</div></div>
              <button type="button" class="btn btn-secondary btn-sm" id="prefThemeBtn">Switch Theme</button>
            </div>
            <div class="check-item">
              <div><div class="check-item-title">Export Workspace Backup (.json)</div><div class="check-item-desc">Download all properties, keywords, audits, and logs saved in LocalStorage.</div></div>
              <button type="button" class="btn btn-secondary btn-sm" id="prefExportBtn">Export JSON</button>
            </div>
            <div class="check-item">
              <div><div class="check-item-title">Import Workspace Backup (.json)</div><div class="check-item-desc">Restore a previously exported SearchPilot workspace file.</div></div>
              <label class="btn btn-secondary btn-sm" style="cursor:pointer;">Import JSON<input type="file" id="prefImportFile" accept=".json" class="hidden"></label>
            </div>
            <div class="check-item">
              <div><div class="check-item-title">Reset All Data</div><div class="check-item-desc">Permanently erase all LocalStorage data and return to a completely empty workspace.</div></div>
              <button type="button" class="btn btn-danger btn-sm" id="prefResetBtn">Reset All Data</button>
            </div>
          </div>
        </section>
      `;
      body.querySelector("#prefThemeBtn").addEventListener("click", () => {
        prefs.theme = prefs.theme === "dark" ? "light" : "dark";
        document.documentElement.setAttribute("data-theme", prefs.theme);
        SearchPilot.Storage.save();
        render(container, "preferences");
      });
      body.querySelector("#prefExportBtn").addEventListener("click", () => {
        U.downloadFile("searchpilot-backup.json", SearchPilot.Storage.exportBackup(), "application/json");
        U.toast("Workspace backup downloaded.", "success");
      });
      body.querySelector("#prefImportFile").addEventListener("change", (e) => {
        const f = e.target.files[0];
        if (!f) return;
        const r = new FileReader();
        r.onload = () => {
          try {
            SearchPilot.Storage.importBackup(String(r.result || ""));
            SearchPilot.Nav.renderSiteSelector();
            U.toast("Workspace restored from backup.", "success");
            SearchPilot.Router.go("dashboard");
          } catch (err) {
            U.toast(err.message, "error");
          }
        };
        r.readAsText(f);
      });
      body.querySelector("#prefResetBtn").addEventListener("click", () => {
        U.openModal("Confirm Workspace Reset", `
          <p class="form-hint">This will permanently clear all websites, metrics, audits, keywords, and settings stored in this browser.</p>
          <div class="form-actions">
            <button type="button" class="btn btn-secondary" id="rsCan">Cancel</button>
            <button type="button" class="btn btn-danger" id="rsGo">Erase Everything</button>
          </div>
        `, (m) => {
          m.querySelector("#rsCan").addEventListener("click", U.closeModal);
          m.querySelector("#rsGo").addEventListener("click", () => {
            SearchPilot.Storage.resetAll();
            SearchPilot.Nav.renderSiteSelector();
            U.closeModal();
            U.toast("Workspace wiped clean.", "info");
            SearchPilot.Router.go("dashboard");
          });
        });
      });
    }
  }

  return { render };
})();
