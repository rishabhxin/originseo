/* =========================================================
   rank-tracker.js — Clean-Slate Rank Tracker & History
   ========================================================= */
window.SearchPilot = window.SearchPilot || {};

SearchPilot.RankTracker = (() => {
  function render(container) {
    const U = SearchPilot.Utils;
    const kws = SearchPilot.Storage.getSiteData().keywords.filter((k) => k.rank);
    const top3 = kws.filter((k) => k.rank <= 3).length;
    const top10 = kws.filter((k) => k.rank <= 10).length;
    const improved = kws.filter((k) => k.prevRank && k.rank < k.prevRank).length;
    const lost = kws.filter((k) => k.prevRank && k.rank > k.prevRank).length;

    container.innerHTML = `
      <section class="page-header">
        <div>
          <h1 class="page-title">Rank Tracker</h1>
          <p class="page-subtitle">Log and monitor real ranking movements across target URLs and search engines.</p>
        </div>
        <div class="page-actions">
          <button type="button" class="btn btn-primary" id="rtAddBtn"><i data-lucide="plus"></i> Track Keyword</button>
        </div>
      </section>

      <div class="notice-banner">
        <i data-lucide="info"></i>
        <span>Automated SERP polling requires an external SERP API backend. Log real keyword positions manually here to track ranking history over time.</span>
      </div>

      <section class="kpi-grid">
        <div class="kpi-card"><div class="kpi-top"><span>Top 3 Rankings</span></div><div class="kpi-value">${top3}</div><div class="kpi-meta">Positions 1–3</div></div>
        <div class="kpi-card"><div class="kpi-top"><span>Top 10 Rankings</span></div><div class="kpi-value">${top10}</div><div class="kpi-meta">Page 1 visibility</div></div>
        <div class="kpi-card"><div class="kpi-top"><span>Improved</span></div><div class="kpi-value" style="color:var(--success)">${improved}</div><div class="kpi-meta">Moved up</div></div>
        <div class="kpi-card"><div class="kpi-top"><span>Declined</span></div><div class="kpi-value" style="color:var(--danger)">${lost}</div><div class="kpi-meta">Dropped</div></div>
      </section>

      <section class="card">
        <div class="card-header"><h2 class="card-title">Average Position Trend</h2>${U.provenanceBadge("Calculated Data")}</div>
        <div class="chart-box" style="height:220px;" id="rtChartWrap"></div>
      </section>

      <section class="card">
        <div class="toolbar">
          <input type="search" id="rtFilter" class="input" style="max-width:280px;" placeholder="Filter by keyword or URL...">
        </div>
        <div id="rtTableWrap"></div>
      </section>
    `;

    // Build real trend chart from logged rankHistory dates
    const byDate = {};
    kws.forEach((k) => {
      const hist = k.rankHistory && k.rankHistory.length ? k.rankHistory : [{ date: new Date().toISOString().slice(0, 10), pos: k.rank }];
      hist.forEach((h) => {
        byDate[h.date] = byDate[h.date] || [];
        byDate[h.date].push(Number(h.pos));
      });
    });
    const dates = Object.keys(byDate).sort();
    const chartWrap = document.getElementById("rtChartWrap");
    if (dates.length) {
      chartWrap.innerHTML = `<canvas id="rtHistoryChart"></canvas>`;
      const avgVals = dates.map((d) => Number((byDate[d].reduce((a, b) => a + b, 0) / byDate[d].length).toFixed(1)));
      U.registerChart(new Chart(document.getElementById("rtHistoryChart"), {
        type: "line",
        data: {
          labels: dates,
          datasets: [{ label: "Avg Position (Lower is Better)", data: avgVals, borderColor: "#4F46E5", tension: 0.3 }]
        },
        options: { responsive: true, maintainAspectRatio: false, scales: { y: { reverse: true } } }
      }));
    } else {
      chartWrap.innerHTML = U.emptyState("trending-up", "No rank history yet", "Track a keyword position to plot ranking changes over time.");
    }

    function drawTable(q = "") {
      const list = SearchPilot.Storage.getSiteData().keywords.filter((k) =>
        k.rank && (!q || k.keyword.toLowerCase().includes(q) || (k.targetUrl || "").toLowerCase().includes(q))
      );
      const wrap = document.getElementById("rtTableWrap");
      if (!list.length) {
        wrap.innerHTML = U.emptyState("trending-up", "No tracked keywords yet", "Click 'Track Keyword' to log your first target keyword and position.");
        U.refreshIcons();
        return;
      }
      wrap.innerHTML = `<div class="table-wrap"><table class="data-table"><thead><tr><th>Keyword</th><th>Target URL</th><th>Current Pos</th><th>Previous</th><th>Change</th><th>Actions</th></tr></thead><tbody>${
        list.map((k) => {
          const diff = k.prevRank ? k.prevRank - k.rank : 0;
          const badge = !k.prevRank ? `<span class="badge badge-neutral">New</span>` : diff > 0 ? `<span class="badge badge-success">+${diff}</span>` : diff < 0 ? `<span class="badge badge-danger">${diff}</span>` : `<span class="badge badge-neutral">0</span>`;
          return `<tr>
            <td><strong>${U.esc(k.keyword)}</strong></td>
            <td>${U.esc(k.targetUrl || "/")}</td>
            <td><strong>#${k.rank}</strong></td>
            <td>${k.prevRank ? "#" + k.prevRank : "—"}</td>
            <td>${badge}</td>
            <td><button type="button" class="btn btn-secondary btn-sm" data-upd="${k.id}">Update Rank</button></td>
          </tr>`;
        }).join("")
      }</tbody></table></div>`;

      wrap.querySelectorAll("[data-upd]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const item = SearchPilot.Storage.getSiteData().keywords.find((x) => x.id === btn.dataset.upd);
          if (!item) return;
          U.openModal(`Update Rank: ${item.keyword}`, `
            <form id="updRankForm">
              <div class="form-grid">
                <div class="form-group"><label class="form-label">New Position *</label><input id="urPos" type="number" min="1" class="input" value="${item.rank}" required></div>
                <div class="form-group"><label class="form-label">Date *</label><input id="urDate" type="date" class="input" value="${new Date().toISOString().slice(0, 10)}" required></div>
              </div>
              <div class="form-actions"><button type="button" class="btn btn-secondary" id="urCan">Cancel</button><button type="submit" class="btn btn-primary">Save</button></div>
            </form>
          `, (b) => {
            b.querySelector("#urCan").addEventListener("click", U.closeModal);
            b.querySelector("#updRankForm").addEventListener("submit", (e) => {
              e.preventDefault();
              const newPos = Number(b.querySelector("#urPos").value);
              const dt = b.querySelector("#urDate").value;
              item.prevRank = item.rank;
              item.rank = newPos;
              item.rankHistory = item.rankHistory || [];
              item.rankHistory.push({ date: dt, pos: newPos });
              SearchPilot.Storage.save();
              U.closeModal();
              render(container);
              U.toast("Position updated.", "success");
            });
          });
        });
      });
    }

    drawTable();
    container.querySelector("#rtFilter").addEventListener("input", (e) => drawTable(e.target.value.trim().toLowerCase()));
    container.querySelector("#rtAddBtn").addEventListener("click", () => {
      U.openModal("Track Keyword Position", `
        <form id="rtForm">
          <div class="form-group"><label class="form-label">Keyword *</label><input id="rtKw" class="input" required></div>
          <div class="form-grid" style="margin-top:12px;">
            <div class="form-group"><label class="form-label">Target URL</label><input id="rtUrl" class="input" placeholder="/your-page"></div>
            <div class="form-group"><label class="form-label">Current Rank *</label><input id="rtPos" type="number" min="1" class="input" required></div>
          </div>
          <div class="form-actions"><button type="button" class="btn btn-secondary" id="rtCancel">Cancel</button><button type="submit" class="btn btn-primary">Save</button></div>
        </form>
      `, (body) => {
        body.querySelector("#rtCancel").addEventListener("click", U.closeModal);
        body.querySelector("#rtForm").addEventListener("submit", (e) => {
          e.preventDefault();
          const pos = Number(body.querySelector("#rtPos").value);
          const today = new Date().toISOString().slice(0, 10);
          SearchPilot.Storage.getSiteData().keywords.unshift({
            id: "kw_" + Date.now(),
            keyword: body.querySelector("#rtKw").value.trim(),
            targetUrl: body.querySelector("#rtUrl").value.trim() || "/",
            rank: pos, prevRank: null, rankHistory: [{ date: today, pos }],
            volume: null, kd: null, intent: "Informational", cpc: null, competition: "", opportunity: null,
            country: "US", engine: "Google", saved: true
          });
          SearchPilot.Storage.save();
          U.closeModal();
          render(container);
          U.toast("Keyword added to Rank Tracker.", "success");
        });
      });
    });
  }

  return { render };
})();
