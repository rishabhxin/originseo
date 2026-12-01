/* =========================================================
   backlinks.js — Clean-Slate Backlink Tracker & CSV Import
   ========================================================= */
window.SearchPilot = window.SearchPilot || {};

SearchPilot.Backlinks = (() => {
  function render(container) {
    const U = SearchPilot.Utils;
    const links = SearchPilot.Storage.getSiteData().backlinks || [];
    const refDomains = new Set(links.map((b) => { try { return new URL(b.sourceUrl).hostname; } catch (_) { return b.sourceUrl; } })).size;
    const follow = links.filter((b) => b.type === "Follow").length;
    const nofollow = links.filter((b) => b.type === "Nofollow").length;
    const newCount = links.filter((b) => b.status === "New").length;
    const lostCount = links.filter((b) => b.status === "Lost").length;

    container.innerHTML = `
      <section class="page-header">
        <div>
          <h1 class="page-title">Backlink Checker</h1>
          <p class="page-subtitle">Track verified referring domains, link types, anchor text, and new/lost backlinks.</p>
        </div>
        <div class="page-actions">
          <button type="button" class="btn btn-secondary" id="blImport"><i data-lucide="upload"></i> Import CSV</button>
          <button type="button" class="btn btn-secondary" id="blExport"><i data-lucide="download"></i> Export CSV</button>
          <button type="button" class="btn btn-primary" id="blAdd"><i data-lucide="plus"></i> Log Backlink</button>
        </div>
      </section>

      <section class="kpi-grid">
        <div class="kpi-card"><div class="kpi-top">Total Backlinks</div><div class="kpi-value">${U.num(links.length)}</div><div class="kpi-meta">${newCount} new · ${lostCount} lost</div></div>
        <div class="kpi-card"><div class="kpi-top">Referring Domains</div><div class="kpi-value">${U.num(refDomains)}</div><div class="kpi-meta">Unique hostnames</div></div>
        <div class="kpi-card"><div class="kpi-top">Follow Links</div><div class="kpi-value" style="color:var(--success)">${U.num(follow)}</div><div class="kpi-meta">Equity passing</div></div>
        <div class="kpi-card"><div class="kpi-top">Nofollow Links</div><div class="kpi-value">${U.num(nofollow)}</div><div class="kpi-meta">Nofollow / UGC / Sponsored</div></div>
      </section>

      <section class="grid-2">
        <div class="card">
          <div class="card-header"><h2 class="card-title">Backlink Growth</h2></div>
          <div class="chart-box" style="height:210px;" id="blGrowthWrap"></div>
        </div>
        <div class="card">
          <div class="card-header"><h2 class="card-title">Follow vs Nofollow Ratio</h2></div>
          <div class="chart-box" style="height:210px;" id="blTypeWrap"></div>
        </div>
      </section>

      <section class="card">
        <div class="card-header"><h2 class="card-title">Backlink Inventory</h2></div>
        ${links.length ? `
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>Source URL</th><th>Target</th><th>Anchor Text</th><th>Type</th><th>Authority</th><th>Status</th><th>First Seen</th><th>Action</th></tr></thead>
              <tbody>
                ${links.map((b) => `
                  <tr>
                    <td style="max-width:240px;overflow:hidden;text-overflow:ellipsis;">${U.esc(b.sourceUrl)}</td>
                    <td>${U.esc(b.targetUrl)}</td>
                    <td><strong>${U.esc(b.anchor)}</strong></td>
                    <td><span class="badge ${b.type === "Follow" ? "badge-success" : "badge-neutral"}">${U.esc(b.type)}</span></td>
                    <td>${b.authority !== null && b.authority !== "" ? b.authority + "/100" : "—"}</td>
                    <td><span class="badge ${b.status === "New" ? "badge-primary" : b.status === "Lost" ? "badge-danger" : "badge-neutral"}">${U.esc(b.status)}</span></td>
                    <td>${U.esc(b.firstSeen)}</td>
                    <td><button type="button" class="btn btn-ghost btn-sm" data-bldel="${b.id}">Remove</button></td>
                  </tr>
                `).join("")}
              </tbody>
            </table>
          </div>
        ` : U.emptyState("link-2", "No backlinks logged yet", "Log backlinks manually or import a CSV export from Search Console, Ahrefs, or Semrush.")}
      </section>
    `;

    const growthWrap = document.getElementById("blGrowthWrap");
    const typeWrap = document.getElementById("blTypeWrap");
    if (links.length) {
      const byDate = {};
      links.forEach((l) => { const d = l.firstSeen || "Unknown"; byDate[d] = (byDate[d] || 0) + 1; });
      const dates = Object.keys(byDate).sort();
      let cum = 0;
      const totals = dates.map((d) => { cum += byDate[d]; return cum; });
      growthWrap.innerHTML = `<canvas id="blGrowthChart"></canvas>`;
      U.registerChart(new Chart(document.getElementById("blGrowthChart"), {
        type: "line",
        data: { labels: dates, datasets: [{ label: "Cumulative Backlinks", data: totals, borderColor: "#4F46E5", fill: true, backgroundColor: "rgba(79,70,229,0.08)", tension: 0.3 }] },
        options: { responsive: true, maintainAspectRatio: false }
      }));

      typeWrap.innerHTML = `<canvas id="blTypeChart"></canvas>`;
      U.registerChart(new Chart(document.getElementById("blTypeChart"), {
        type: "doughnut",
        data: { labels: ["Follow", "Nofollow"], datasets: [{ data: [follow, nofollow], backgroundColor: ["#16A34A", "#94A3B8"] }] },
        options: { responsive: true, maintainAspectRatio: false }
      }));
    } else {
      growthWrap.innerHTML = U.emptyState("line-chart", "No backlink growth data", "Log or import backlinks to plot acquisition over time.");
      typeWrap.innerHTML = U.emptyState("pie-chart", "No link ratio data", "Log or import backlinks to view Follow vs Nofollow share.");
    }

    container.querySelectorAll("[data-bldel]").forEach((b) => b.addEventListener("click", () => {
      const d = SearchPilot.Storage.getSiteData();
      d.backlinks = d.backlinks.filter((x) => x.id !== b.dataset.bldel);
      SearchPilot.Storage.save();
      render(container);
    }));

    container.querySelector("#blExport").addEventListener("click", () => {
      if (!links.length) return U.toast("No backlinks to export.", "error");
      U.exportCSV("backlinks.csv", ["SourceUrl","TargetUrl","Anchor","Type","Authority","Status","FirstSeen"],
        links.map((b) => [b.sourceUrl, b.targetUrl, b.anchor, b.type, b.authority ?? "", b.status, b.firstSeen]));
    });

    container.querySelector("#blImport").addEventListener("click", () => {
      U.openModal("Import Backlinks CSV", `
        <div class="form-group">
          <label class="form-label">Upload CSV File</label>
          <input type="file" id="blCsvFile" class="input" accept=".csv">
          <p class="form-hint">Columns: <code>sourceUrl, targetUrl, anchor, type, authority, status, firstSeen</code></p>
        </div>
        <div class="form-actions"><button type="button" class="btn btn-secondary" id="blCsvCan">Close</button></div>
      `, (b) => {
        b.querySelector("#blCsvCan").addEventListener("click", U.closeModal);
        b.querySelector("#blCsvFile").addEventListener("change", (e) => {
          const f = e.target.files[0];
          if (!f) return;
          const r = new FileReader();
          r.onload = () => {
            const rows = U.parseCSV(String(r.result || ""));
            const list = SearchPilot.Storage.getSiteData().backlinks;
            let count = 0;
            rows.forEach((row) => {
              const src = row.sourceurl || row.source;
              if (!src) return;
              list.unshift({
                id: "bl_" + Date.now() + "_" + count,
                sourceUrl: src, targetUrl: row.targeturl || row.target || "/",
                anchor: row.anchor || "", type: row.type === "Nofollow" ? "Nofollow" : "Follow",
                authority: row.authority ? Number(row.authority) : null,
                status: row.status || "Active", firstSeen: row.firstseen || new Date().toISOString().slice(0, 10)
              });
              count++;
            });
            SearchPilot.Storage.save();
            U.closeModal();
            render(container);
            U.toast(`Imported ${count} backlinks.`, "success");
          };
          r.readAsText(f);
        });
      });
    });

    container.querySelector("#blAdd").addEventListener("click", () => {
      U.openModal("Log Backlink", `
        <form id="blForm">
          <div class="form-group"><label class="form-label">Source URL *</label><input id="blSrc" type="url" class="input" placeholder="https://referring-site.com/post" required></div>
          <div class="form-grid" style="margin-top:12px;">
            <div class="form-group"><label class="form-label">Target Path *</label><input id="blTgt" class="input" placeholder="/your-page" required></div>
            <div class="form-group"><label class="form-label">Anchor Text *</label><input id="blAnc" class="input" required></div>
            <div class="form-group"><label class="form-label">Link Type</label><select id="blType" class="select"><option>Follow</option><option>Nofollow</option></select></div>
            <div class="form-group"><label class="form-label">Status</label><select id="blStat" class="select"><option>Active</option><option>New</option><option>Lost</option></select></div>
            <div class="form-group"><label class="form-label">Source Authority (Optional)</label><input id="blAuth" type="number" min="0" max="100" class="input" placeholder="Provider score"></div>
            <div class="form-group"><label class="form-label">First Seen Date</label><input id="blDate" type="date" class="input" value="${new Date().toISOString().slice(0, 10)}"></div>
          </div>
          <div class="form-actions"><button type="button" class="btn btn-secondary" id="blCancel">Cancel</button><button type="submit" class="btn btn-primary">Save</button></div>
        </form>
      `, (body) => {
        body.querySelector("#blCancel").addEventListener("click", U.closeModal);
        body.querySelector("#blForm").addEventListener("submit", (e) => {
          e.preventDefault();
          const authRaw = body.querySelector("#blAuth").value;
          const dt = body.querySelector("#blDate").value || new Date().toISOString().slice(0, 10);
          SearchPilot.Storage.getSiteData().backlinks.unshift({
            id: "bl_" + Date.now(),
            sourceUrl: body.querySelector("#blSrc").value.trim(),
            targetUrl: body.querySelector("#blTgt").value.trim(),
            anchor: body.querySelector("#blAnc").value.trim(),
            type: body.querySelector("#blType").value,
            status: body.querySelector("#blStat").value,
            authority: authRaw !== "" ? Number(authRaw) : null,
            firstSeen: dt, lastSeen: dt
          });
          SearchPilot.Storage.save();
          U.closeModal();
          render(container);
          U.toast("Backlink logged.", "success");
        });
      });
    });
  }

  return { render };
})();
