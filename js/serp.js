/* =========================================================
   serp.js — Clean-Slate SERP Research & Feature Logger
   ========================================================= */
window.SearchPilot = window.SearchPilot || {};

SearchPilot.SERP = (() => {
  const SERP_FEATURES = ["AI Overview", "Featured Snippet", "People Also Ask", "Local Pack", "Video Results", "Image Pack", "Shopping Results"];

  function render(container) {
    const U = SearchPilot.Utils;
    const checks = SearchPilot.Storage.getSiteData().serpChecks || [];

    container.innerHTML = `
      <section class="page-header">
        <div>
          <h1 class="page-title">SERP Analysis</h1>
          <p class="page-subtitle">Log real SERP observations, detected SERP features, search intent, and top-ranking competitor URLs.</p>
        </div>
        <div class="page-actions">
          <button type="button" class="btn btn-primary" id="serpAddBtn"><i data-lucide="plus"></i> Log SERP Check</button>
        </div>
      </section>

      <div class="notice-banner">
        <i data-lucide="info"></i>
        <span>Live automated SERP scraping requires a backend SERP API integration. Record real manual SERP inspections below to track feature presence and top URLs.</span>
      </div>

      <section class="card">
        <div class="card-header"><h2 class="card-title">Logged SERP Snapshots</h2>${U.provenanceBadge("User Input")}</div>
        ${checks.length ? `
          <div class="check-list">
            ${checks.map((c) => `
              <div class="check-item" style="flex-direction:column;align-items:stretch;">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
                  <div><strong>${U.esc(c.keyword)}</strong> <span class="badge badge-neutral">${U.esc(c.intent)}</span> <small style="color:var(--text-secondary)">${U.esc(c.date)}</small></div>
                  <button type="button" class="btn btn-ghost btn-sm" data-sdel="${c.id}">Delete</button>
                </div>
                <div class="toolbar-group" style="margin-top:6px;">
                  ${(c.features || []).map((f) => `<span class="badge badge-primary">${U.esc(f)}</span>`).join("") || `<span class="form-hint">No special SERP features logged</span>`}
                </div>
                ${c.topUrls && c.topUrls.length ? `<div class="check-item-desc" style="margin-top:6px;"><strong>Top URLs:</strong> ${c.topUrls.map((u) => U.esc(u)).join(" · ")}</div>` : ""}
                ${c.notes ? `<div class="check-item-desc">${U.esc(c.notes)}</div>` : ""}
              </div>
            `).join("")}
          </div>
        ` : U.emptyState("search-check", "No SERP checks logged yet", "Click 'Log SERP Check' to record real SERP features and top-ranking pages for a keyword.")}
      </section>
    `;

    container.querySelectorAll("[data-sdel]").forEach((b) => b.addEventListener("click", () => {
      const d = SearchPilot.Storage.getSiteData();
      d.serpChecks = d.serpChecks.filter((x) => x.id !== b.dataset.sdel);
      SearchPilot.Storage.save();
      render(container);
    }));

    container.querySelector("#serpAddBtn").addEventListener("click", () => {
      U.openModal("Log SERP Observation", `
        <form id="serpLogForm">
          <div class="form-grid">
            <div class="form-group"><label class="form-label">Keyword *</label><input id="slKw" class="input" required></div>
            <div class="form-group"><label class="form-label">Search Intent</label><select id="slInt" class="select"><option>Informational</option><option>Commercial</option><option>Transactional</option><option>Navigational</option></select></div>
          </div>
          <div class="form-group" style="margin-top:12px;">
            <label class="form-label">Detected SERP Features</label>
            <div class="toolbar-group">
              ${SERP_FEATURES.map((f) => `<label style="display:flex;align-items:center;gap:5px;font-size:12.5px;"><input type="checkbox" name="sf" value="${U.esc(f)}"> ${U.esc(f)}</label>`).join("")}
            </div>
          </div>
          <div class="form-group" style="margin-top:12px;"><label class="form-label">Top Ranking URLs (one per line)</label><textarea id="slUrls" class="textarea" style="min-height:80px;" placeholder="https://..."></textarea></div>
          <div class="form-group" style="margin-top:10px;"><label class="form-label">Notes / PAA Questions</label><input id="slNotes" class="input" placeholder="Optional observations"></div>
          <div class="form-actions"><button type="button" class="btn btn-secondary" id="slCan">Cancel</button><button type="submit" class="btn btn-primary">Save Snapshot</button></div>
        </form>
      `, (b) => {
        b.querySelector("#slCan").addEventListener("click", U.closeModal);
        b.querySelector("#serpLogForm").addEventListener("submit", (e) => {
          e.preventDefault();
          const feats = Array.from(b.querySelectorAll('input[name="sf"]:checked')).map((el) => el.value);
          const urls = b.querySelector("#slUrls").value.split(/\r?\n/).map((x) => x.trim()).filter(Boolean);
          SearchPilot.Storage.getSiteData().serpChecks.unshift({
            id: "sp_" + Date.now(), date: new Date().toISOString().slice(0, 10),
            keyword: b.querySelector("#slKw").value.trim(),
            intent: b.querySelector("#slInt").value,
            features: feats, topUrls: urls, notes: b.querySelector("#slNotes").value.trim()
          });
          SearchPilot.Storage.save();
          U.closeModal();
          render(container);
          U.toast("SERP observation saved.", "success");
        });
      });
    });
  }

  return { render };
})();
