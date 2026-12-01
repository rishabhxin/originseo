/* =========================================================
   competitors.js — Clean-Slate Competitor Tracker (Up to 5 Domains)
   ========================================================= */
window.SearchPilot = window.SearchPilot || {};

SearchPilot.Competitors = (() => {
  function render(container) {
    const U = SearchPilot.Utils;
    const comps = SearchPilot.Storage.getSiteData().competitors || [];

    container.innerHTML = `
      <section class="page-header">
        <div>
          <h1 class="page-title">Competitor Analysis</h1>
          <p class="page-subtitle">Add up to 5 competitor domains and log verified visibility, keyword, referring domain, and AI mention benchmarks.</p>
        </div>
        <div class="page-actions">
          <button type="button" class="btn btn-primary" id="addCompBtn"><i data-lucide="plus"></i> Add Competitor (${comps.length}/5)</button>
        </div>
      </section>

      <section class="card">
        <div class="card-header"><h2 class="card-title">Competitor Visibility &amp; AI Mention Comparison</h2></div>
        <div class="chart-box" style="height:230px;" id="compChartWrap"></div>
      </section>

      <section class="card">
        <div class="card-header"><h2 class="card-title">Side-by-Side Domain Comparison</h2></div>
        ${comps.length ? `
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>Domain</th><th>Visibility (%)</th><th>Keywords</th><th>Ref. Domains</th><th>AI Mentions</th><th>Top Page</th><th>Action</th></tr></thead>
              <tbody>
                ${comps.map((c) => `
                  <tr>
                    <td><strong>${U.esc(c.domain)}</strong></td>
                    <td>${c.visibility !== null && c.visibility !== "" ? c.visibility + "%" : "—"}</td>
                    <td>${U.num(c.keywords)}</td>
                    <td>${U.num(c.referringDomains)}</td>
                    <td>${U.num(c.aiMentions)}</td>
                    <td>${U.esc(c.topPage || "—")}</td>
                    <td><button type="button" class="btn btn-ghost btn-sm" data-rmcomp="${c.id}">Remove</button></td>
                  </tr>
                `).join("")}
              </tbody>
            </table>
          </div>
        ` : U.emptyState("swords", "No competitors added yet", "Click 'Add Competitor' to track up to 5 competing domains.")}
      </section>
    `;

    const chartWrap = document.getElementById("compChartWrap");
    const chartable = comps.filter((c) => c.visibility !== null || c.aiMentions !== null);
    if (chartable.length) {
      chartWrap.innerHTML = `<canvas id="compChart"></canvas>`;
      U.registerChart(new Chart(document.getElementById("compChart"), {
        type: "bar",
        data: {
          labels: chartable.map((c) => c.domain),
          datasets: [
            { label: "Visibility (%)", data: chartable.map((c) => Number(c.visibility || 0)), backgroundColor: "#4F46E5", borderRadius: 6 },
            { label: "AI Mentions", data: chartable.map((c) => Number(c.aiMentions || 0)), backgroundColor: "#0284C7", borderRadius: 6 }
          ]
        },
        options: { responsive: true, maintainAspectRatio: false }
      }));
    } else {
      chartWrap.innerHTML = U.emptyState("bar-chart-2", "No competitor benchmarks yet", "Add competitors with visibility or AI mention counts to compare side-by-side.");
    }

    container.querySelectorAll("[data-rmcomp]").forEach((b) => {
      b.addEventListener("click", () => {
        const d = SearchPilot.Storage.getSiteData();
        d.competitors = d.competitors.filter((x) => x.id !== b.dataset.rmcomp);
        SearchPilot.Storage.save();
        render(container);
      });
    });

    container.querySelector("#addCompBtn").addEventListener("click", () => {
      if (comps.length >= 5) { U.toast("Maximum of 5 competitor domains reached.", "error"); return; }
      U.openModal("Add Competitor Domain", `
        <form id="compForm">
          <div class="form-group"><label class="form-label">Competitor Domain *</label><input id="cDom" class="input" placeholder="competitor.com" required></div>
          <div class="form-grid" style="margin-top:12px;">
            <div class="form-group"><label class="form-label">Visibility % (Optional)</label><input id="cVis" type="number" min="0" max="100" class="input" placeholder="Leave blank if unknown"></div>
            <div class="form-group"><label class="form-label">Keywords (Optional)</label><input id="cKw" type="number" min="0" class="input" placeholder="Optional"></div>
            <div class="form-group"><label class="form-label">Ref. Domains (Optional)</label><input id="cRd" type="number" min="0" class="input" placeholder="Optional"></div>
            <div class="form-group"><label class="form-label">AI Mentions (Optional)</label><input id="cAi" type="number" min="0" class="input" placeholder="Optional"></div>
          </div>
          <div class="form-group" style="margin-top:10px;"><label class="form-label">Top Performing Page (Optional)</label><input id="cTop" class="input" placeholder="/top-page"></div>
          <div class="form-actions"><button type="button" class="btn btn-secondary" id="cCancel">Cancel</button><button type="submit" class="btn btn-primary">Add</button></div>
        </form>
      `, (body) => {
        body.querySelector("#cCancel").addEventListener("click", U.closeModal);
        body.querySelector("#compForm").addEventListener("submit", (e) => {
          e.preventDefault();
          const dom = body.querySelector("#cDom").value.trim().replace(/^https?:\/\//, "");
          const nOrNull = (id) => { const v = body.querySelector(id).value; return v !== "" ? Number(v) : null; };
          SearchPilot.Storage.getSiteData().competitors.push({
            id: "c_" + Date.now(), domain: dom,
            visibility: nOrNull("#cVis"), keywords: nOrNull("#cKw"),
            referringDomains: nOrNull("#cRd"), aiMentions: nOrNull("#cAi"),
            topPage: body.querySelector("#cTop").value.trim()
          });
          SearchPilot.Storage.save();
          U.closeModal();
          render(container);
          U.toast(`Added competitor ${dom}.`, "success");
        });
      });
    });
  }

  return { render };
})();
