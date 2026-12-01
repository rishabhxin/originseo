/* =========================================================
   onpage.js — Real On-Page SEO Analyzer + SERP & Social Previews
   ========================================================= */
window.SearchPilot = window.SearchPilot || {};

SearchPilot.OnPage = (() => {
  function render(container) {
    const U = SearchPilot.Utils;
    const site = SearchPilot.Storage.getActiveSite();

    container.innerHTML = `
      <section class="page-header">
        <div>
          <h1 class="page-title">On-Page SEO Analyzer</h1>
          <p class="page-subtitle">Real browser-side HTML inspection with keyword placement, structured data, SERP &amp; Open Graph previews.</p>
        </div>
        ${U.provenanceBadge("Live Data")}
      </section>

      <section class="card">
        <div class="form-grid">
          <div class="form-group"><label class="form-label">Page URL</label><input id="opUrl" class="input" placeholder="https://yourdomain.com/page" value="${U.esc(site ? site.domain : "")}"></div>
          <div class="form-group"><label class="form-label">Target Keyword</label><input id="opKw" class="input" placeholder="Enter target keyword"></div>
        </div>
        <div class="form-group" style="margin-top:12px;">
          <label class="form-label">Paste HTML Source *</label>
          <textarea id="opHtml" class="textarea" placeholder="Paste full HTML source here..."></textarea>
        </div>
        <div class="form-actions">
          <button type="button" class="btn btn-primary" id="opRunBtn"><i data-lucide="search"></i> Analyze Page</button>
        </div>
      </section>

      <div id="opOut"></div>
    `;

    container.querySelector("#opRunBtn").addEventListener("click", () => {
      const html = container.querySelector("#opHtml").value.trim();
      const url = container.querySelector("#opUrl").value.trim() || "https://yourdomain.com";
      const kw = container.querySelector("#opKw").value.trim();
      if (!html) { U.toast("Paste HTML content to analyze.", "error"); return; }

      const s = SearchPilot.SEO.extractPageSignals(html, url);
      const kwLow = kw.toLowerCase();
      const kwCount = kwLow ? (s.bodyText.toLowerCase().split(kwLow).length - 1) : 0;
      const density = s.wordCount && kwLow ? ((kwCount / s.wordCount) * 100).toFixed(2) : "0.00";

      const checks = [
        { name: "SEO Title (30–60 chars)", ok: s.title.length >= 30 && s.title.length <= 60, info: s.title ? `${s.title.length} chars` : "Missing" },
        { name: "Meta Description (110–165 chars)", ok: s.description.length >= 110 && s.description.length <= 165, info: s.description ? `${s.description.length} chars` : "Missing" },
        { name: "Primary H1", ok: s.h1s.length === 1, info: s.h1s[0] || "Missing" },
        { name: "H2 / H3 Structure", ok: s.h2s.length > 0, info: `${s.h2s.length} H2, ${s.h3s.length} H3` },
        { name: "Content Length", ok: s.wordCount >= 300, info: `${s.wordCount} words` },
        { name: "Image Alt Attributes", ok: s.missingAlt === 0, info: `${s.imgsCount - s.missingAlt}/${s.imgsCount} with alt` },
        { name: "Internal & External Links", ok: s.internalLinks > 0, info: `${s.internalLinks} internal · ${s.externalLinks} external` },
        { name: "Canonical URL", ok: Boolean(s.canonical), info: s.canonical || "Missing" },
        { name: "Open Graph & Twitter Cards", ok: Boolean(s.ogTitle && s.twitterCard), info: `OG: ${s.ogTitle ? "Yes" : "No"} · Twitter: ${s.twitterCard || "No"}` },
        { name: "Structured Data (JSON-LD)", ok: s.jsonLdCount > 0, info: `${s.jsonLdCount} schema block(s)` }
      ];
      if (kwLow) {
        checks.push({ name: `Target Keyword ("${kw}")`, ok: s.title.toLowerCase().includes(kwLow) && (s.h1s[0] || "").toLowerCase().includes(kwLow), info: `${kwCount} mentions (${density}% density)` });
      }
      const score = Math.round((checks.filter((c) => c.ok).length / checks.length) * 100);

      document.getElementById("opOut").innerHTML = `
        <section class="grid-2">
          <div class="card">
            <div class="card-header"><div><h2 class="card-title">On-Page Score</h2><p class="card-subtitle">${checks.filter((c) => c.ok).length}/${checks.length} checks passed</p></div><div class="score-ring">${score}</div></div>
            <div class="check-list">
              ${checks.map((c) => `<div class="check-item"><div><div class="check-item-title">${U.esc(c.name)}</div><div class="check-item-desc">${U.esc(c.info)}</div></div><span class="badge ${c.ok ? "badge-success" : "badge-warning"}">${c.ok ? "Pass" : "Fix"}</span></div>`).join("")}
            </div>
          </div>
          <div style="display:flex;flex-direction:column;gap:16px;">
            <div class="card">
              <div class="card-header"><h2 class="card-title">Google SERP Preview</h2></div>
              <div class="serp-preview">
                <div class="serp-url">${U.esc(url)}</div>
                <div class="serp-title">${U.esc(s.title || "Untitled Page")}</div>
                <div class="serp-desc">${U.esc(s.description || "No meta description detected.")}</div>
              </div>
            </div>
            <div class="card">
              <div class="card-header"><h2 class="card-title">Social Share Preview</h2></div>
              <div class="social-preview">
                <div class="social-preview-img">${U.esc(s.ogImage || "No og:image tag detected")}</div>
                <div class="social-preview-body">
                  <strong>${U.esc(s.ogTitle || s.title || "No OG Title")}</strong>
                  <p style="font-size:12.5px;color:var(--text-secondary);margin-top:4px;">${U.esc(s.ogDesc || s.description || "No OG Description")}</p>
                </div>
              </div>
            </div>
          </div>
        </section>
      `;
    });
  }

  return { render };
})();
