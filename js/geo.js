/* =========================================================
   geo.js — Clean-Slate Generative Engine Optimization
   ========================================================= */
window.SearchPilot = window.SearchPilot || {};

SearchPilot.GEO = (() => {
  const PLATFORMS = ["ChatGPT", "Perplexity", "Google AI Overviews", "Gemini", "Microsoft Copilot", "Claude"];
  const AI_BOTS = ["GPTBot", "OAI-SearchBot", "ClaudeBot", "PerplexityBot", "Googlebot", "Bingbot"];

  function render(container, section = "dashboard") {
    const U = SearchPilot.Utils;
    const geo = SearchPilot.Storage.getSiteData().geo;
    const checks = geo.visibilityChecks || [];
    const mentioned = checks.filter((c) => c.mentioned).length;
    const cited = checks.filter((c) => c.cited).length;
    const visRate = checks.length ? Math.round((mentioned / checks.length) * 100) : null;

    container.innerHTML = `
      <section class="page-header">
        <div>
          <h1 class="page-title">GEO — Generative Engine Optimization</h1>
          <p class="page-subtitle">Log real brand visibility checks across AI search engines and run live crawler, entity, and llms.txt checks.</p>
        </div>
        ${U.provenanceBadge(section === "crawler" || section === "entity" || section === "llms" ? "Live Data" : "User Input")}
      </section>

      <div class="tabs">
        <button type="button" class="tab-btn ${section === "dashboard" ? "active" : ""}" data-geo="geo-dashboard">GEO Dashboard</button>
        <button type="button" class="tab-btn ${section === "visibility" ? "active" : ""}" data-geo="geo-visibility">AI Visibility</button>
        <button type="button" class="tab-btn ${section === "mentions" ? "active" : ""}" data-geo="geo-mentions">Brand Mentions</button>
        <button type="button" class="tab-btn ${section === "citations" ? "active" : ""}" data-geo="geo-citations">Citation Tracker</button>
        <button type="button" class="tab-btn ${section === "crawler" ? "active" : ""}" data-geo="geo-crawler">AI Crawler Checker</button>
        <button type="button" class="tab-btn ${section === "entity" ? "active" : ""}" data-geo="geo-entity">Entity Analysis</button>
        <button type="button" class="tab-btn ${section === "llms" ? "active" : ""}" data-geo="geo-llms">llms.txt Checker</button>
      </div>

      <div id="geoBody"></div>
    `;

    container.querySelectorAll("[data-geo]").forEach((b) => b.addEventListener("click", () => SearchPilot.Router.go(b.dataset.geo)));
    const body = document.getElementById("geoBody");

    if (section === "dashboard" || section === "visibility") {
      body.innerHTML = `
        <div class="notice-banner" style="margin-bottom:16px;">
          <i data-lucide="info"></i>
          <span>Automated AI search polling requires a backend monitoring integration. Log real manual prompt tests below to track your brand's mentions and citations.</span>
        </div>
        <section class="kpi-grid" style="margin-bottom:18px;">
          <div class="kpi-card"><div class="kpi-top">Visibility Rate</div><div class="kpi-value">${visRate !== null ? visRate + "%" : "—"}</div><div class="kpi-meta">${checks.length ? `${mentioned}/${checks.length} prompts` : "No checks logged"}</div></div>
          <div class="kpi-card"><div class="kpi-top">Total Citations</div><div class="kpi-value">${cited}</div><div class="kpi-meta">Direct URL references</div></div>
          <div class="kpi-card"><div class="kpi-top">Entity Score</div><div class="kpi-value">${geo.entityScore !== null ? geo.entityScore + "/100" : "—"}</div><div class="kpi-meta">From Entity Analysis</div></div>
          <div class="kpi-card"><div class="kpi-top">Brand Entity</div><div class="kpi-value" style="font-size:18px;">${U.esc(geo.brandName || "Not set")}</div><div class="kpi-meta">Set in Brand Mentions</div></div>
        </section>
        <section class="card">
          <div class="card-header">
            <h2 class="card-title">Logged AI Prompt Checks</h2>
            <button type="button" class="btn btn-primary btn-sm" id="geoAddPrompt"><i data-lucide="plus"></i> Log AI Check</button>
          </div>
          ${checks.length ? `
            <div class="table-wrap">
              <table class="data-table">
                <thead><tr><th>Platform</th><th>Tracked Prompt</th><th>Mentioned</th><th>Cited</th><th>Cited URL</th><th>Competitor Seen</th><th>Date</th><th>Action</th></tr></thead>
                <tbody>
                  ${checks.map((c) => `
                    <tr>
                      <td><strong>${U.esc(c.platform)}</strong></td>
                      <td>${U.esc(c.query)}</td>
                      <td><span class="badge ${c.mentioned ? "badge-success" : "badge-neutral"}">${c.mentioned ? "Yes" : "No"}</span></td>
                      <td><span class="badge ${c.cited ? "badge-primary" : "badge-neutral"}">${c.cited ? "Yes" : "No"}</span></td>
                      <td>${U.esc(c.citedUrl || "—")}</td>
                      <td>${U.esc(c.competitor || "—")}</td>
                      <td>${U.esc(c.date)}</td>
                      <td><button type="button" class="btn btn-ghost btn-sm" data-gdel="${c.id}">Remove</button></td>
                    </tr>
                  `).join("")}
                </tbody>
              </table>
            </div>
          ` : U.emptyState("sparkles", "No AI visibility checks yet", "Click 'Log AI Check' to record whether ChatGPT, Perplexity, Gemini, or Claude mentions or cites your brand.")}
        </section>
      `;

      body.querySelectorAll("[data-gdel]").forEach((b) => b.addEventListener("click", () => {
        geo.visibilityChecks = geo.visibilityChecks.filter((x) => x.id !== b.dataset.gdel);
        SearchPilot.Storage.save();
        render(container, section);
      }));

      body.querySelector("#geoAddPrompt").addEventListener("click", () => {
        U.openModal("Log AI Platform Visibility Check", `
          <form id="geoLogForm">
            <div class="form-grid">
              <div class="form-group"><label class="form-label">Platform</label><select id="glPlat" class="select">${PLATFORMS.map((p) => `<option>${p}</option>`).join("")}</select></div>
              <div class="form-group"><label class="form-label">Cited URL (Optional)</label><input id="glUrl" class="input" placeholder="/your-page"></div>
            </div>
            <div class="form-group" style="margin-top:10px;"><label class="form-label">Prompt Tested *</label><input id="glQuery" class="input" required></div>
            <div class="form-group" style="margin-top:10px;"><label class="form-label">Competitor Mentioned (Optional)</label><input id="glComp" class="input" placeholder="Optional"></div>
            <div class="toolbar-group" style="margin-top:12px;">
              <label style="display:flex;align-items:center;gap:6px;"><input type="checkbox" id="glMent" checked> Brand Mentioned</label>
              <label style="display:flex;align-items:center;gap:6px;"><input type="checkbox" id="glCite"> URL Cited</label>
            </div>
            <div class="form-actions"><button type="button" class="btn btn-secondary" id="glCan">Cancel</button><button type="submit" class="btn btn-primary">Save</button></div>
          </form>
        `, (m) => {
          m.querySelector("#glCan").addEventListener("click", U.closeModal);
          m.querySelector("#geoLogForm").addEventListener("submit", (e) => {
            e.preventDefault();
            geo.visibilityChecks.unshift({
              id: "g_" + Date.now(), date: new Date().toISOString().slice(0, 10),
              platform: m.querySelector("#glPlat").value,
              query: m.querySelector("#glQuery").value.trim(),
              mentioned: m.querySelector("#glMent").checked,
              cited: m.querySelector("#glCite").checked,
              citedUrl: m.querySelector("#glUrl").value.trim(),
              competitor: m.querySelector("#glComp").value.trim()
            });
            SearchPilot.Storage.save();
            U.closeModal();
            render(container, section);
            U.toast("AI visibility check saved.", "success");
          });
        });
      });
    } else if (section === "mentions") {
      body.innerHTML = `
        <section class="card">
          <div class="card-header"><h2 class="card-title">Brand Monitoring Profile</h2></div>
          <form id="brandForm">
            <div class="form-grid">
              <div class="form-group"><label class="form-label">Primary Brand Name</label><input id="bName" class="input" placeholder="Your Brand Name" value="${U.esc(geo.brandName)}"></div>
              <div class="form-group"><label class="form-label">Alternative Brand Names</label><input id="bAlt" class="input" placeholder="Abbreviations or aliases" value="${U.esc(geo.altNames)}"></div>
            </div>
            <div class="form-group" style="margin-top:10px;"><label class="form-label">Core Products / Services</label><input id="bProd" class="input" placeholder="Comma-separated products" value="${U.esc(geo.products)}"></div>
            <div class="form-actions"><button type="submit" class="btn btn-primary">Save Brand Profile</button></div>
          </form>
        </section>
      `;
      body.querySelector("#brandForm").addEventListener("submit", (e) => {
        e.preventDefault();
        geo.brandName = body.querySelector("#bName").value.trim();
        geo.altNames = body.querySelector("#bAlt").value.trim();
        geo.products = body.querySelector("#bProd").value.trim();
        SearchPilot.Storage.save();
        U.toast("Brand monitoring profile saved.", "success");
      });
    } else if (section === "citations") {
      const citedList = checks.filter((c) => c.cited);
      body.innerHTML = `
        <section class="card">
          <div class="card-header"><h2 class="card-title">Cited URLs Across Generative Engines</h2></div>
          ${citedList.length ? `<div class="table-wrap"><table class="data-table"><thead><tr><th>Cited URL</th><th>Platform</th><th>Query</th><th>Date</th></tr></thead><tbody>${citedList.map((c) => `<tr><td><strong>${U.esc(c.citedUrl || "/")}</strong></td><td>${U.esc(c.platform)}</td><td>${U.esc(c.query)}</td><td>${U.esc(c.date)}</td></tr>`).join("")}</tbody></table></div>` : U.emptyState("quote", "No citations logged yet", "Log AI checks with 'URL Cited' enabled in AI Visibility.")}
        </section>
      `;
    } else if (section === "crawler") {
      body.innerHTML = `
        <section class="card" style="margin-bottom:18px;">
          <div class="form-group">
            <label class="form-label">Paste robots.txt Content</label>
            <textarea id="aiRobotsInput" class="textarea" placeholder="Paste your site's robots.txt here..."></textarea>
          </div>
          <div class="form-actions"><button type="button" class="btn btn-primary" id="checkAiBotsBtn">Check AI Crawlers</button></div>
        </section>
        <div id="aiBotsOut"></div>
      `;
      body.querySelector("#checkAiBotsBtn").addEventListener("click", () => {
        const text = body.querySelector("#aiRobotsInput").value.trim();
        if (!text) return U.toast("Paste your robots.txt content first.", "error");
        const lines = text.split(/\r?\n/);
        const rules = {};
        let curAgents = [];
        lines.forEach((raw) => {
          const line = raw.split("#")[0].trim();
          if (!line) return;
          const m = line.match(/^([^:]+):\s*(.*)$/);
          if (!m) return;
          const k = m[1].toLowerCase(), v = m[2].trim();
          if (k === "user-agent") { curAgents = [v]; rules[v] = rules[v] || []; }
          else if ((k === "allow" || k === "disallow") && curAgents.length) {
            curAgents.forEach((a) => rules[a].push({ type: k, path: v }));
          }
        });
        const rows = AI_BOTS.map((bot) => {
          const specific = rules[bot] || rules["*"] || [];
          const blocked = specific.some((r) => r.type === "disallow" && (r.path === "/" || r.path === "/*"));
          const ruleText = specific.length ? specific.map((r) => `${r.type}: ${r.path || "(empty)"}`).join("; ") : "No explicit rule (defaults to allowed)";
          return { bot, status: blocked ? "Disallowed" : "Allowed", ruleText };
        });
        document.getElementById("aiBotsOut").innerHTML = `
          <div class="card">
            <div class="card-header"><h2 class="card-title">AI Crawler Accessibility Matrix</h2>${U.provenanceBadge("Live Data")}</div>
            <p class="form-hint" style="margin-bottom:12px;">Note: robots.txt permission alone does not prove a crawler can fetch pages if firewall/CDN rules block requests.</p>
            <div class="table-wrap"><table class="data-table"><thead><tr><th>User-Agent</th><th>Status</th><th>Matched Directive</th></tr></thead><tbody>${rows.map((r) => `<tr><td><strong>${r.bot}</strong></td><td><span class="badge ${r.status === "Allowed" ? "badge-success" : "badge-danger"}">${r.status}</span></td><td><code>${U.esc(r.ruleText)}</code></td></tr>`).join("")}</tbody></table></div>
          </div>
        `;
      });
    } else if (section === "entity") {
      body.innerHTML = `
        <section class="card" style="margin-bottom:18px;">
          <div class="form-group">
            <label class="form-label">Paste Homepage or About Page HTML</label>
            <textarea id="entHtml" class="textarea" placeholder="Paste HTML containing JSON-LD schema and sameAs links..."></textarea>
          </div>
          <div class="form-actions"><button type="button" class="btn btn-primary" id="entRunBtn">Analyze Entity Signals</button></div>
        </section>
        <div id="entOut"></div>
      `;
      body.querySelector("#entRunBtn").addEventListener("click", () => {
        const html = body.querySelector("#entHtml").value.trim();
        if (!html) return U.toast("Paste HTML to analyze.", "error");
        const list = [
          { n: "Organization Schema", ok: /"Organization"/i.test(html) },
          { n: "WebSite Schema", ok: /"WebSite"/i.test(html) },
          { n: "Person / Author Schema", ok: /"Person"/i.test(html) },
          { n: "Product / SoftwareApplication Schema", ok: /"Product"|"SoftwareApplication"/i.test(html) },
          { n: "sameAs Entity Links", ok: /"sameAs"/i.test(html) },
          { n: "About / Contact Navigation", ok: /about|contact/i.test(html) }
        ];
        const score = Math.round((list.filter((c) => c.ok).length / list.length) * 100);
        geo.entityScore = score;
        SearchPilot.Storage.save();
        document.getElementById("entOut").innerHTML = `
          <div class="card">
            <div class="card-header"><div><h2 class="card-title">Entity Clarity Score</h2></div><div class="score-ring">${score}</div></div>
            <div class="check-list">${list.map((c) => `<div class="check-item"><span>${c.n}</span><span class="badge ${c.ok ? "badge-success" : "badge-warning"}">${c.ok ? "Detected" : "Missing"}</span></div>`).join("")}</div>
          </div>
        `;
      });
    } else {
      body.innerHTML = `
        <section class="card" style="margin-bottom:18px;">
          <div class="form-group">
            <label class="form-label">Paste /llms.txt Markdown Content</label>
            <textarea id="llmsIn" class="textarea" placeholder="Paste your /llms.txt content here..."></textarea>
          </div>
          <div class="form-actions"><button type="button" class="btn btn-primary" id="llmsBtn">Validate llms.txt</button></div>
        </section>
        <div id="llmsOut"></div>
      `;
      body.querySelector("#llmsBtn").addEventListener("click", () => {
        const txt = body.querySelector("#llmsIn").value.trim();
        if (!txt) return U.toast("Paste llms.txt content to validate.", "error");
        const hasH1 = /^#\s+.+/m.test(txt);
        const hasSummary = /^>\s+.+/m.test(txt);
        const links = (txt.match(/\[[^\]]+\]\(https?:\/\/[^)]+\)/g) || []).length;
        document.getElementById("llmsOut").innerHTML = `
          <div class="card">
            <div class="card-header"><h2 class="card-title">llms.txt Validation Result</h2>${U.provenanceBadge("Live Data")}</div>
            <div class="check-list">
              <div class="check-item"><span>H1 Site Title (# Title)</span><span class="badge ${hasH1 ? "badge-success" : "badge-danger"}">${hasH1 ? "Valid" : "Missing"}</span></div>
              <div class="check-item"><span>Blockquote Summary (&gt; Description)</span><span class="badge ${hasSummary ? "badge-success" : "badge-warning"}">${hasSummary ? "Present" : "Recommended"}</span></div>
              <div class="check-item"><span>Canonical Markdown Links</span><span class="badge ${links > 0 ? "badge-success" : "badge-warning"}">${links} link(s)</span></div>
            </div>
          </div>
        `;
      });
    }
  }

  return { render };
})();
