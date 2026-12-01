/* =========================================================
   recommendations.js — Clean-Slate Optimization Center
   ========================================================= */
window.SearchPilot = window.SearchPilot || {};

SearchPilot.Recommendations = (() => {
  let catFilter = "All";

  function render(container) {
    const U = SearchPilot.Utils;
    const data = SearchPilot.Storage.getSiteData();
    const recs = data.recommendations || [];
    const cats = ["All", "Technical SEO", "Content SEO", "AEO", "GEO", "Backlinks", "Local SEO"];
    const filtered = recs.filter((r) => catFilter === "All" || r.category === catFilter);

    container.innerHTML = `
      <section class="page-header">
        <div>
          <h1 class="page-title">Recommendation Center</h1>
          <p class="page-subtitle">Prioritized SEO, AEO, and GEO action items synced from your audits or added manually.</p>
        </div>
        <div class="page-actions">
          <button type="button" class="btn btn-secondary" id="recSyncBtn"><i data-lucide="refresh-cw"></i> Sync from Latest Audit</button>
          <button type="button" class="btn btn-primary" id="recAddBtn"><i data-lucide="plus"></i> Add Task</button>
        </div>
      </section>

      <section class="card">
        <div class="toolbar">
          <div class="toolbar-group">
            ${cats.map((c) => `<button type="button" class="btn btn-sm ${catFilter === c ? "btn-primary" : "btn-secondary"}" data-rcat="${c}">${c}</button>`).join("")}
          </div>
        </div>
        <div class="check-list">
          ${filtered.length ? filtered.map((r) => `
            <div class="check-item">
              <div style="flex:1;">
                <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                  <span class="badge ${r.priority === "High" ? "badge-danger" : r.priority === "Medium" ? "badge-warning" : "badge-neutral"}">${r.priority}</span>
                  <span class="badge badge-primary">${U.esc(r.category)}</span>
                  <span class="badge ${r.status === "Completed" ? "badge-success" : r.status === "Ignored" ? "badge-neutral" : "badge-info"}">${r.status}</span>
                </div>
                <div class="check-item-title" style="margin-top:6px;">${U.esc(r.title)}</div>
                <div class="check-item-desc">${U.esc(r.explanation)} ${r.url ? `· <strong>URL:</strong> ${U.esc(r.url)}` : ""}</div>
                ${r.fix ? `<div class="check-item-desc"><strong>Fix:</strong> ${U.esc(r.fix)}</div>` : ""}
              </div>
              <div class="toolbar-group">
                <button type="button" class="btn btn-secondary btn-sm" data-rstatus="${r.id}" data-val="Completed">Complete</button>
                <button type="button" class="btn btn-ghost btn-sm" data-rstatus="${r.id}" data-val="Ignored">Ignore</button>
                <button type="button" class="btn btn-ghost btn-sm" data-rdel="${r.id}">Delete</button>
              </div>
            </div>
          `).join("") : U.emptyState("lightbulb", "No recommendations yet", "Run a Website Audit and click 'Sync from Latest Audit', or add your own optimization task.")}
        </div>
      </section>
    `;

    container.querySelectorAll("[data-rcat]").forEach((b) => b.addEventListener("click", () => { catFilter = b.dataset.rcat; render(container); }));
    container.querySelectorAll("[data-rstatus]").forEach((b) => b.addEventListener("click", () => {
      const item = recs.find((x) => x.id === b.dataset.rstatus);
      if (item) { item.status = b.dataset.val; SearchPilot.Storage.save(); render(container); }
    }));
    container.querySelectorAll("[data-rdel]").forEach((b) => b.addEventListener("click", () => {
      data.recommendations = recs.filter((x) => x.id !== b.dataset.rdel);
      SearchPilot.Storage.save();
      render(container);
    }));

    container.querySelector("#recSyncBtn").addEventListener("click", () => {
      const latest = data.audits[0];
      if (!latest) return U.toast("Run a Website Audit first to sync issues.", "error");
      let added = 0;
      latest.issues.filter((i) => i.severity !== "Passed" && !i.fixed).forEach((i) => {
        if (recs.some((r) => r.title === i.name && r.url === i.url)) return;
        recs.unshift({
          id: "r_" + Date.now() + "_" + added,
          category: i.category === "Content" ? "Content SEO" : "Technical SEO",
          priority: i.severity === "Error" ? "High" : "Medium",
          title: i.name, explanation: i.description, url: i.url, fix: i.fix, status: "Open"
        });
        added++;
      });
      SearchPilot.Storage.save();
      render(container);
      U.toast(`Synced ${added} issue(s) from latest audit.`, "success");
    });

    container.querySelector("#recAddBtn").addEventListener("click", () => {
      U.openModal("Add Optimization Task", `
        <form id="recForm">
          <div class="form-group"><label class="form-label">Issue / Task Title *</label><input id="rfTitle" class="input" required></div>
          <div class="form-grid" style="margin-top:12px;">
            <div class="form-group"><label class="form-label">Category</label><select id="rfCat" class="select">${cats.slice(1).map((c) => `<option>${c}</option>`).join("")}</select></div>
            <div class="form-group"><label class="form-label">Priority</label><select id="rfPri" class="select"><option>High</option><option>Medium</option><option>Low</option></select></div>
          </div>
          <div class="form-group" style="margin-top:10px;"><label class="form-label">Affected URL</label><input id="rfUrl" class="input" placeholder="/page"></div>
          <div class="form-group" style="margin-top:10px;"><label class="form-label">Suggested Fix</label><input id="rfFix" class="input" placeholder="Action to resolve"></div>
          <div class="form-actions"><button type="button" class="btn btn-secondary" id="rfCan">Cancel</button><button type="submit" class="btn btn-primary">Save</button></div>
        </form>
      `, (b) => {
        b.querySelector("#rfCan").addEventListener("click", U.closeModal);
        b.querySelector("#recForm").addEventListener("submit", (e) => {
          e.preventDefault();
          recs.unshift({
            id: "r_" + Date.now(), category: b.querySelector("#rfCat").value,
            priority: b.querySelector("#rfPri").value, title: b.querySelector("#rfTitle").value.trim(),
            explanation: "Manually created optimization task.", url: b.querySelector("#rfUrl").value.trim(),
            fix: b.querySelector("#rfFix").value.trim(), status: "Open"
          });
          SearchPilot.Storage.save();
          U.closeModal();
          render(container);
          U.toast("Task added.", "success");
        });
      });
    });
  }

  return { render };
})();
