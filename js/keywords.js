/* =========================================================
   keywords.js — Clean-Slate Keyword Research, CSV Import & Clusters
   ========================================================= */
window.SearchPilot = window.SearchPilot || {};

SearchPilot.Keywords = (() => {
  let tab = "all";
  let sortKey = "volume";
  let sortDir = "desc";
  let filters = { q: "", intent: "", minVol: "", maxKd: "" };

  function render(container, initialTab) {
    if (initialTab) tab = initialTab;
    const U = SearchPilot.Utils;
    container.innerHTML = `
      <section class="page-header">
        <div>
          <h1 class="page-title">Keyword Research</h1>
          <p class="page-subtitle">Add, import, cluster, filter, and export your real keyword research data.</p>
        </div>
        <div class="page-actions">
          <button type="button" class="btn btn-secondary" id="kwImportBtn"><i data-lucide="upload"></i> Import CSV</button>
          <button type="button" class="btn btn-secondary" id="kwExportBtn"><i data-lucide="download"></i> Export CSV</button>
          <button type="button" class="btn btn-primary" id="kwAddBtn"><i data-lucide="plus"></i> Add Keyword</button>
        </div>
      </section>

      <section class="card">
        <form class="toolbar" id="kwBrainstormForm" style="margin-bottom:0;">
          <div class="toolbar-group" style="flex:1;">
            <input type="text" id="kwSeedInput" class="input" style="max-width:300px;" placeholder="Enter seed keyword to brainstorm phrase ideas...">
            <select id="kwCountry" class="select compact-select">
              <option value="US">United States</option><option value="GB">United Kingdom</option>
              <option value="IN">India</option><option value="CA">Canada</option><option value="AU">Australia</option>
            </select>
            <select id="kwEngine" class="select compact-select">
              <option value="Google">Google</option><option value="Bing">Bing</option><option value="YouTube">YouTube</option>
            </select>
            <button type="submit" class="btn btn-secondary"><i data-lucide="sparkles"></i> Brainstorm Phrases</button>
          </div>
          <span class="form-hint">Generates phrase variations only (no fabricated volume/KD).</span>
        </form>
      </section>

      <section class="card">
        <div class="tabs">
          <button type="button" class="tab-btn ${tab === "all" ? "active" : ""}" data-ktab="all">All Keywords</button>
          <button type="button" class="tab-btn ${tab === "questions" ? "active" : ""}" data-ktab="questions">Questions</button>
          <button type="button" class="tab-btn ${tab === "clusters" ? "active" : ""}" data-ktab="clusters">Clusters</button>
          <button type="button" class="tab-btn ${tab === "saved" ? "active" : ""}" data-ktab="saved">Saved Keywords</button>
        </div>

        <div class="toolbar">
          <div class="toolbar-group">
            <input type="search" id="kwFilterQ" class="input" style="width:200px;" placeholder="Filter keywords..." value="${U.esc(filters.q)}">
            <select id="kwFilterIntent" class="select compact-select">
              <option value="">All Intents</option>
              <option value="Informational" ${filters.intent === "Informational" ? "selected" : ""}>Informational</option>
              <option value="Commercial" ${filters.intent === "Commercial" ? "selected" : ""}>Commercial</option>
              <option value="Transactional" ${filters.intent === "Transactional" ? "selected" : ""}>Transactional</option>
              <option value="Navigational" ${filters.intent === "Navigational" ? "selected" : ""}>Navigational</option>
            </select>
            <input type="number" id="kwMinVol" class="input" style="width:110px;" placeholder="Min Vol" value="${U.esc(filters.minVol)}">
            <input type="number" id="kwMaxKd" class="input" style="width:100px;" placeholder="Max KD" value="${U.esc(filters.maxKd)}">
          </div>
          <button type="button" class="btn btn-ghost btn-sm" id="kwResetF">Reset Filters</button>
        </div>

        <div id="kwContentArea"></div>
      </section>
    `;

    bind(container);
    renderContent();
  }

  function getFiltered() {
    const list = SearchPilot.Storage.getSiteData().keywords || [];
    return list.filter((k) => {
      if (tab === "saved" && !k.saved) return false;
      if (tab === "questions" && !/^(what|how|why|when|where|which|who|can|does|is)\b/i.test(k.keyword)) return false;
      if (filters.q && !k.keyword.toLowerCase().includes(filters.q.toLowerCase())) return false;
      if (filters.intent && k.intent !== filters.intent) return false;
      if (filters.minVol !== "" && (k.volume === null || Number(k.volume) < Number(filters.minVol))) return false;
      if (filters.maxKd !== "" && (k.kd === null || Number(k.kd) > Number(filters.maxKd))) return false;
      return true;
    }).sort((a, b) => {
      const av = a[sortKey] ?? -1, bv = b[sortKey] ?? -1;
      const cmp = typeof av === "number" && typeof bv === "number" ? av - bv : String(av).localeCompare(String(bv));
      return sortDir === "asc" ? cmp : -cmp;
    });
  }

  function renderContent() {
    const U = SearchPilot.Utils;
    const area = document.getElementById("kwContentArea");
    const rows = getFiltered();

    if (tab === "clusters") {
      const groups = {};
      rows.forEach((k) => {
        const key = k.intent || "Unclassified";
        groups[key] = groups[key] || [];
        groups[key].push(k);
      });
      area.innerHTML = Object.keys(groups).length
        ? `<div class="grid-2">${Object.entries(groups).map(([g, items]) => `
            <div class="cluster-node">
              <div class="card-header" style="margin-bottom:8px;"><strong>${U.esc(g)} Cluster</strong><span class="badge badge-primary">${items.length} keywords</span></div>
              <div class="check-list">${items.map((i) => `<div class="check-item"><span>${U.esc(i.keyword)}</span><span class="badge badge-neutral">Vol ${U.num(i.volume)}</span></div>`).join("")}</div>
            </div>`).join("")}</div>`
        : U.emptyState("git-branch", "No clusters yet", "Add or import keywords to automatically group them by search intent.");
      U.refreshIcons();
      return;
    }

    if (!rows.length) {
      area.innerHTML = U.emptyState("key-round", "No keywords yet", "Add keywords manually, import a CSV file, or brainstorm phrase variations above.");
      U.refreshIcons();
      return;
    }

    area.innerHTML = `
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th class="sortable" data-sort="keyword">Keyword</th>
              <th class="sortable" data-sort="volume">Volume</th>
              <th class="sortable" data-sort="kd">KD</th>
              <th class="sortable" data-sort="intent">Intent</th>
              <th class="sortable" data-sort="cpc">CPC</th>
              <th>Competition</th>
              <th class="sortable" data-sort="opportunity">Opportunity</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            ${rows.map((k) => `
              <tr>
                <td><strong>${U.esc(k.keyword)}</strong><div style="font-size:11px;color:var(--text-secondary)">${U.esc(k.engine || "Google")} · ${U.esc(k.country || "US")}</div></td>
                <td>${U.num(k.volume)}</td>
                <td>${k.kd !== null && k.kd !== "" ? `<span class="badge ${k.kd >= 65 ? "badge-danger" : k.kd >= 35 ? "badge-warning" : "badge-success"}">${k.kd}</span>` : "—"}</td>
                <td><span class="badge badge-neutral">${U.esc(k.intent || "—")}</span></td>
                <td>${k.cpc !== null && k.cpc !== "" ? "$" + Number(k.cpc).toFixed(2) : "—"}</td>
                <td>${U.esc(k.competition || "—")}</td>
                <td>${k.opportunity !== null && k.opportunity !== "" ? `<strong>${k.opportunity}/100</strong>` : "—"}</td>
                <td>
                  <button type="button" class="btn btn-ghost btn-sm" data-save="${k.id}">${k.saved ? "Saved" : "Save"}</button>
                  <button type="button" class="btn btn-ghost btn-sm" data-del="${k.id}">Remove</button>
                </td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      </div>
    `;

    area.querySelectorAll("th.sortable").forEach((th) => {
      th.addEventListener("click", () => {
        if (sortKey === th.dataset.sort) sortDir = sortDir === "asc" ? "desc" : "asc";
        else { sortKey = th.dataset.sort; sortDir = "desc"; }
        renderContent();
      });
    });

    area.querySelectorAll("[data-save]").forEach((b) => {
      b.addEventListener("click", () => {
        const item = SearchPilot.Storage.getSiteData().keywords.find((x) => x.id === b.dataset.save);
        if (item) { item.saved = !item.saved; SearchPilot.Storage.save(); renderContent(); }
      });
    });

    area.querySelectorAll("[data-del]").forEach((b) => {
      b.addEventListener("click", () => {
        const d = SearchPilot.Storage.getSiteData();
        d.keywords = d.keywords.filter((x) => x.id !== b.dataset.del);
        SearchPilot.Storage.save();
        renderContent();
        U.toast("Keyword removed.", "info");
      });
    });
  }

  function bind(container) {
    const U = SearchPilot.Utils;
    container.querySelectorAll("[data-ktab]").forEach((b) => {
      b.addEventListener("click", () => { tab = b.dataset.ktab; render(container); });
    });

    container.querySelector("#kwBrainstormForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const seed = container.querySelector("#kwSeedInput").value.trim();
      if (!seed) { U.toast("Enter a seed keyword first.", "error"); return; }
      const country = container.querySelector("#kwCountry").value;
      const engine = container.querySelector("#kwEngine").value;
      const variations = [
        { text: `what is ${seed}`, intent: "Informational" },
        { text: `how to use ${seed}`, intent: "Informational" },
        { text: `${seed} checklist`, intent: "Informational" },
        { text: `best ${seed} tools`, intent: "Commercial" },
        { text: `${seed} vs alternatives`, intent: "Commercial" }
      ];
      const list = SearchPilot.Storage.getSiteData().keywords;
      let added = 0;
      variations.forEach((v, i) => {
        if (list.some((x) => x.keyword.toLowerCase() === v.text.toLowerCase())) return;
        list.unshift({
          id: "kw_" + Date.now() + "_" + i,
          keyword: v.text, volume: null, kd: null, intent: v.intent,
          cpc: null, competition: "", opportunity: null,
          country, engine, rank: null, prevRank: null, rankHistory: [], targetUrl: "", saved: false
        });
        added++;
      });
      SearchPilot.Storage.save();
      container.querySelector("#kwSeedInput").value = "";
      renderContent();
      U.toast(`Added ${added} phrase ideas (metrics left blank until imported).`, "success");
    });

    container.querySelector("#kwFilterQ").addEventListener("input", (e) => { filters.q = e.target.value; renderContent(); });
    container.querySelector("#kwFilterIntent").addEventListener("change", (e) => { filters.intent = e.target.value; renderContent(); });
    container.querySelector("#kwMinVol").addEventListener("input", (e) => { filters.minVol = e.target.value; renderContent(); });
    container.querySelector("#kwMaxKd").addEventListener("input", (e) => { filters.maxKd = e.target.value; renderContent(); });
    container.querySelector("#kwResetF").addEventListener("click", () => { filters = { q: "", intent: "", minVol: "", maxKd: "" }; render(container); });

    container.querySelector("#kwExportBtn").addEventListener("click", () => {
      const rows = getFiltered();
      if (!rows.length) { U.toast("No keywords to export.", "error"); return; }
      U.exportCSV("searchpilot-keywords.csv", ["Keyword","Volume","KD","Intent","CPC","Competition","Opportunity","Rank"],
        rows.map((k) => [k.keyword, k.volume ?? "", k.kd ?? "", k.intent, k.cpc ?? "", k.competition, k.opportunity ?? "", k.rank ?? ""]));
    });

    container.querySelector("#kwImportBtn").addEventListener("click", () => {
      U.openModal("Import Keywords CSV", `
        <div class="form-group">
          <label class="form-label">Select CSV File</label>
          <input type="file" id="kwCsvFile" class="input" accept=".csv">
          <p class="form-hint">Columns: <code>keyword, volume, kd, intent, cpc, competition, rank, country, engine</code></p>
        </div>
        <div class="form-actions"><button type="button" class="btn btn-secondary" id="kwCsvCan">Close</button></div>
      `, (b) => {
        b.querySelector("#kwCsvCan").addEventListener("click", U.closeModal);
        b.querySelector("#kwCsvFile").addEventListener("change", (e) => {
          const f = e.target.files[0];
          if (!f) return;
          const r = new FileReader();
          r.onload = () => {
            const rows = U.parseCSV(String(r.result || ""));
            const list = SearchPilot.Storage.getSiteData().keywords;
            let count = 0;
            rows.forEach((row) => {
              if (!row.keyword) return;
              const vol = row.volume !== "" && row.volume !== undefined ? Number(row.volume) : null;
              const kd = row.kd !== "" && row.kd !== undefined ? Number(row.kd) : null;
              list.unshift({
                id: "kw_" + Date.now() + "_" + count,
                keyword: row.keyword, volume: vol, kd,
                intent: row.intent || "Informational",
                cpc: row.cpc !== "" && row.cpc !== undefined ? Number(row.cpc) : null,
                competition: row.competition || "",
                opportunity: vol !== null && kd !== null ? SearchPilot.SEO.calcOpportunity(vol, kd) : null,
                rank: row.rank ? Number(row.rank) : null, prevRank: null, rankHistory: [],
                targetUrl: row.url || "", country: row.country || "US", engine: row.engine || "Google", saved: false
              });
              count++;
            });
            SearchPilot.Storage.save();
            U.closeModal();
            renderContent();
            U.toast(`Imported ${count} keywords.`, "success");
          };
          r.readAsText(f);
        });
      });
    });

    container.querySelector("#kwAddBtn").addEventListener("click", () => {
      U.openModal("Add Keyword", `
        <form id="manualKwForm">
          <div class="form-group"><label class="form-label">Keyword *</label><input id="mkText" class="input" required></div>
          <div class="form-grid" style="margin-top:12px;">
            <div class="form-group"><label class="form-label">Search Volume</label><input id="mkVol" type="number" min="0" class="input" placeholder="Optional"></div>
            <div class="form-group"><label class="form-label">Keyword Difficulty (0–100)</label><input id="mkKd" type="number" min="0" max="100" class="input" placeholder="Optional"></div>
            <div class="form-group"><label class="form-label">Search Intent</label><select id="mkIntent" class="select"><option>Informational</option><option>Commercial</option><option>Transactional</option><option>Navigational</option></select></div>
            <div class="form-group"><label class="form-label">CPC ($)</label><input id="mkCpc" type="number" min="0" step="0.01" class="input" placeholder="Optional"></div>
            <div class="form-group"><label class="form-label">Competition</label><select id="mkComp" class="select"><option value="">—</option><option>Low</option><option>Medium</option><option>High</option></select></div>
            <div class="form-group"><label class="form-label">Current Rank</label><input id="mkRank" type="number" min="1" class="input" placeholder="Optional"></div>
          </div>
          <div class="form-actions"><button type="button" class="btn btn-secondary" id="mkCancel">Cancel</button><button type="submit" class="btn btn-primary">Save</button></div>
        </form>
      `, (body) => {
        body.querySelector("#mkCancel").addEventListener("click", U.closeModal);
        body.querySelector("#manualKwForm").addEventListener("submit", (e) => {
          e.preventDefault();
          const volRaw = body.querySelector("#mkVol").value;
          const kdRaw = body.querySelector("#mkKd").value;
          const cpcRaw = body.querySelector("#mkCpc").value;
          const rankRaw = body.querySelector("#mkRank").value;
          const vol = volRaw !== "" ? Number(volRaw) : null;
          const kd = kdRaw !== "" ? Number(kdRaw) : null;
          const rank = rankRaw !== "" ? Number(rankRaw) : null;
          SearchPilot.Storage.getSiteData().keywords.unshift({
            id: "kw_" + Date.now(),
            keyword: body.querySelector("#mkText").value.trim(),
            volume: vol, kd, intent: body.querySelector("#mkIntent").value,
            cpc: cpcRaw !== "" ? Number(cpcRaw) : null,
            competition: body.querySelector("#mkComp").value,
            opportunity: vol !== null && kd !== null ? SearchPilot.SEO.calcOpportunity(vol, kd) : null,
            country: "US", engine: "Google",
            rank, prevRank: null, rankHistory: rank ? [{ date: new Date().toISOString().slice(0, 10), pos: rank }] : [],
            targetUrl: "", saved: true
          });
          SearchPilot.Storage.save();
          U.closeModal();
          renderContent();
          U.toast("Keyword added.", "success");
        });
      });
    });
  }

  return { render };
})();
