/* =========================================================
   content.js — Clean-Slate Content Studio, Gap & Decay
   ========================================================= */
window.SearchPilot = window.SearchPilot || {};

SearchPilot.Content = (() => {
  function render(container, section = "studio") {
    const U = SearchPilot.Utils;
    const content = SearchPilot.Storage.getSiteData().content;

    container.innerHTML = `
      <section class="page-header">
        <div>
          <h1 class="page-title">Content Intelligence Studio</h1>
          <p class="page-subtitle">Live SEO content editor, outline generator, content gap tracker, and content decay monitor.</p>
        </div>
        ${U.provenanceBadge(section === "studio" ? "Live Data" : "User Input")}
      </section>

      <div class="tabs">
        <button type="button" class="tab-btn ${section === "studio" ? "active" : ""}" data-cs="content-studio">Content Editor</button>
        <button type="button" class="tab-btn ${section === "gap" ? "active" : ""}" data-cs="content-gap">Content Gap</button>
        <button type="button" class="tab-btn ${section === "decay" ? "active" : ""}" data-cs="content-decay">Content Decay</button>
      </div>

      <div id="csBody"></div>
    `;

    container.querySelectorAll("[data-cs]").forEach((b) => b.addEventListener("click", () => SearchPilot.Router.go(b.dataset.cs)));
    const body = document.getElementById("csBody");

    if (section === "studio") {
      body.innerHTML = `
        <div class="editor-layout">
          <div class="card">
            <div class="form-grid" style="margin-bottom:12px;">
              <div class="form-group"><label class="form-label">Article Title</label><input id="ceTitle" class="input" placeholder="Enter article title"></div>
              <div class="form-group"><label class="form-label">Target Keyword</label><input id="ceKw" class="input" placeholder="Enter target keyword"></div>
            </div>
            <div class="form-group">
              <label class="form-label">Content Draft (Markdown or Plain Text)</label>
              <textarea id="ceBody" class="textarea" style="min-height:300px;font-family:var(--font-sans);" placeholder="Start writing or paste your draft here for live SEO, readability, and keyword density scoring..."></textarea>
            </div>
            <div class="form-actions">
              <button type="button" class="btn btn-secondary" id="ceOutlineBtn">Generate Brief &amp; Outline</button>
              <button type="button" class="btn btn-primary" id="ceCopyBtn"><i data-lucide="copy"></i> Copy Draft</button>
            </div>
          </div>

          <div class="card">
            <div class="card-header"><div><h2 class="card-title">Live SEO Score</h2></div><div class="score-ring" id="ceScore">0</div></div>
            <div class="check-list" id="ceStats"></div>
          </div>
        </div>
      `;

      const update = () => {
        const title = body.querySelector("#ceTitle").value.trim();
        const kw = body.querySelector("#ceKw").value.trim().toLowerCase();
        const text = body.querySelector("#ceBody").value;
        const r = U.calcReadability(text);
        const hCount = (text.match(/^#{1,3}\s+/gm) || []).length;
        const kwCount = kw ? (text.toLowerCase().split(kw).length - 1) : 0;
        const density = r.words && kw ? ((kwCount / r.words) * 100).toFixed(2) : "0.00";

        let score = 0;
        if (title.length >= 30 && title.length <= 65) score += 20;
        if (r.words >= 300) score += 25;
        if (hCount >= 2) score += 20;
        if (r.flesch >= 55) score += 15;
        if (kw && title.toLowerCase().includes(kw) && kwCount >= 2) score += 20;

        document.getElementById("ceScore").textContent = score;
        document.getElementById("ceStats").innerHTML = `
          <div class="check-item"><span>Word Count</span><strong>${r.words}</strong></div>
          <div class="check-item"><span>Readability</span><strong>${r.words ? `${r.flesch} (${r.grade})` : "—"}</strong></div>
          <div class="check-item"><span>Markdown Headings</span><strong>${hCount}</strong></div>
          <div class="check-item"><span>Target Keyword Density</span><strong>${density}% (${kwCount}x)</strong></div>
          <div class="check-item"><span>Title Length</span><strong>${title.length} chars</strong></div>
        `;
      };

      ["#ceTitle", "#ceKw", "#ceBody"].forEach((id) => body.querySelector(id).addEventListener("input", update));
      body.querySelector("#ceOutlineBtn").addEventListener("click", () => {
        const kw = body.querySelector("#ceKw").value.trim();
        if (!kw) return U.toast("Enter a target keyword first.", "error");
        body.querySelector("#ceTitle").value = `Complete Guide to ${kw}`;
        body.querySelector("#ceBody").value = `# What is ${kw}?\nProvide a clear 40–60 word direct definition of ${kw}.\n\n## Why ${kw} Matters\n- Key benefit 1\n- Key benefit 2\n\n## Step-by-Step Guide\n1. Step one\n2. Step two\n\n## Frequently Asked Questions\n### How does ${kw} work?\nConcise answer here.`;
        update();
        U.toast("Generated structured outline template.", "success");
      });
      body.querySelector("#ceCopyBtn").addEventListener("click", () => U.copyText(body.querySelector("#ceBody").value));
      update();
    } else if (section === "gap") {
      body.innerHTML = `
        <section class="card">
          <div class="card-header">
            <h2 class="card-title">Content Gap Tracker</h2>
            <button type="button" class="btn btn-primary btn-sm" id="addGapBtn"><i data-lucide="plus"></i> Add Gap Topic</button>
          </div>
          ${content.gaps.length ? `
            <div class="table-wrap"><table class="data-table"><thead><tr><th>Missing Topic</th><th>Competitor</th><th>Volume</th><th>Intent</th><th>Actions</th></tr></thead><tbody>
              ${content.gaps.map((g) => `<tr><td><strong>${U.esc(g.topic)}</strong></td><td>${U.esc(g.competitor || "—")}</td><td>${U.num(g.volume)}</td><td>${U.esc(g.intent)}</td><td><button type="button" class="btn btn-secondary btn-sm" data-openstudio="1">Draft</button> <button type="button" class="btn btn-ghost btn-sm" data-delgap="${g.id}">Remove</button></td></tr>`).join("")}
            </tbody></table></div>
          ` : U.emptyState("layers", "No content gaps logged yet", "Add topics your competitors rank for that your website hasn't covered yet.")}
        </section>
      `;
      body.querySelectorAll("[data-openstudio]").forEach((b) => b.addEventListener("click", () => SearchPilot.Router.go("content-studio")));
      body.querySelectorAll("[data-delgap]").forEach((b) => b.addEventListener("click", () => {
        content.gaps = content.gaps.filter((x) => x.id !== b.dataset.delgap);
        SearchPilot.Storage.save();
        render(container, "gap");
      }));
      body.querySelector("#addGapBtn").addEventListener("click", () => {
        U.openModal("Add Content Gap Topic", `
          <form id="gapForm">
            <div class="form-group"><label class="form-label">Missing Topic *</label><input id="gTopic" class="input" required></div>
            <div class="form-grid" style="margin-top:12px;">
              <div class="form-group"><label class="form-label">Competitor Domain</label><input id="gComp" class="input" placeholder="Optional"></div>
              <div class="form-group"><label class="form-label">Search Volume</label><input id="gVol" type="number" min="0" class="input" placeholder="Optional"></div>
            </div>
            <div class="form-group" style="margin-top:10px;"><label class="form-label">Intent</label><select id="gInt" class="select"><option>Informational</option><option>Commercial</option><option>Transactional</option></select></div>
            <div class="form-actions"><button type="button" class="btn btn-secondary" id="gCan">Cancel</button><button type="submit" class="btn btn-primary">Save</button></div>
          </form>
        `, (m) => {
          m.querySelector("#gCan").addEventListener("click", U.closeModal);
          m.querySelector("#gapForm").addEventListener("submit", (e) => {
            e.preventDefault();
            const v = m.querySelector("#gVol").value;
            content.gaps.unshift({ id: "cg_" + Date.now(), topic: m.querySelector("#gTopic").value.trim(), competitor: m.querySelector("#gComp").value.trim(), volume: v !== "" ? Number(v) : null, intent: m.querySelector("#gInt").value });
            SearchPilot.Storage.save();
            U.closeModal();
            render(container, "gap");
          });
        });
      });
    } else {
      body.innerHTML = `
        <section class="card">
          <div class="card-header">
            <h2 class="card-title">Content Decay Monitor</h2>
            <button type="button" class="btn btn-primary btn-sm" id="addDecayBtn"><i data-lucide="plus"></i> Log Page Comparison</button>
          </div>
          ${content.decayPages.length ? `
            <div class="table-wrap"><table class="data-table"><thead><tr><th>Page URL</th><th>Previous Clicks</th><th>Current Clicks</th><th>Change</th><th>Refresh Note</th><th>Action</th></tr></thead><tbody>
              ${content.decayPages.map((d) => {
                const pct = d.prevClicks > 0 ? (((d.currClicks - d.prevClicks) / d.prevClicks) * 100).toFixed(1) : "0.0";
                return `<tr><td><strong>${U.esc(d.url)}</strong></td><td>${U.num(d.prevClicks)}</td><td>${U.num(d.currClicks)}</td><td><span class="badge ${Number(pct) < 0 ? "badge-danger" : "badge-success"}">${pct}%</span></td><td>${U.esc(d.note || "—")}</td><td><button type="button" class="btn btn-ghost btn-sm" data-deldec="${d.id}">Remove</button></td></tr>`;
              }).join("")}
            </tbody></table></div>
          ` : U.emptyState("trending-down", "No decay pages logged yet", "Log pages with declining Search Console clicks to prioritize content refreshes.")}
        </section>
      `;
      body.querySelectorAll("[data-deldec]").forEach((b) => b.addEventListener("click", () => {
        content.decayPages = content.decayPages.filter((x) => x.id !== b.dataset.deldec);
        SearchPilot.Storage.save();
        render(container, "decay");
      }));
      body.querySelector("#addDecayBtn").addEventListener("click", () => {
        U.openModal("Log Content Decay Page", `
          <form id="decForm">
            <div class="form-group"><label class="form-label">Page URL *</label><input id="dUrl" class="input" placeholder="/blog/article" required></div>
            <div class="form-grid" style="margin-top:12px;">
              <div class="form-group"><label class="form-label">Previous Period Clicks *</label><input id="dPrev" type="number" min="0" class="input" required></div>
              <div class="form-group"><label class="form-label">Current Period Clicks *</label><input id="dCurr" type="number" min="0" class="input" required></div>
            </div>
            <div class="form-group" style="margin-top:10px;"><label class="form-label">Refresh Action Note</label><input id="dNote" class="input" placeholder="Optional"></div>
            <div class="form-actions"><button type="button" class="btn btn-secondary" id="dCan">Cancel</button><button type="submit" class="btn btn-primary">Save</button></div>
          </form>
        `, (m) => {
          m.querySelector("#dCan").addEventListener("click", U.closeModal);
          m.querySelector("#decForm").addEventListener("submit", (e) => {
            e.preventDefault();
            content.decayPages.unshift({
              id: "cd_" + Date.now(), url: m.querySelector("#dUrl").value.trim(),
              prevClicks: Number(m.querySelector("#dPrev").value), currClicks: Number(m.querySelector("#dCurr").value),
              note: m.querySelector("#dNote").value.trim()
            });
            SearchPilot.Storage.save();
            U.closeModal();
            render(container, "decay");
          });
        });
      });
    }
  }

  return { render };
})();
