/* =========================================================
   internal-links.js — Clean-Slate Interactive SVG Link Visualizer
   ========================================================= */
window.SearchPilot = window.SearchPilot || {};

SearchPilot.InternalLinks = (() => {
  function render(container) {
    const U = SearchPilot.Utils;
    const store = SearchPilot.Storage.getSiteData().internalLinks;
    const pages = store.pages || [];
    const edges = store.edges || [];

    container.innerHTML = `
      <section class="page-header">
        <div>
          <h1 class="page-title">Internal Link Visualizer</h1>
          <p class="page-subtitle">Map your real internal link graph by adding links or pasting page HTML to extract internal hrefs.</p>
        </div>
        <div class="page-actions">
          <button type="button" class="btn btn-secondary" id="ilExtractBtn"><i data-lucide="code"></i> Extract from HTML</button>
          <button type="button" class="btn btn-primary" id="ilAddBtn"><i data-lucide="plus"></i> Add Link</button>
          <button type="button" class="btn btn-ghost" id="ilClearBtn">Clear</button>
        </div>
      </section>

      <section class="grid-2" style="grid-template-columns:1.6fr 1fr;">
        <div class="card">
          <div class="card-header"><h2 class="card-title">Interactive Link Graph</h2>${U.provenanceBadge("Live Data")}</div>
          <div class="graph-canvas-wrap" id="ilGraphWrap"></div>
        </div>

        <div class="card">
          <div class="card-header"><h2 class="card-title">Page Link Inspector</h2></div>
          <div id="nodeInspector">
            ${U.emptyState("share-2", pages.length ? "Click a node in the graph" : "No pages mapped yet", pages.length ? "Select any page circle to inspect incoming/outgoing links and orphan status." : "Add a link or extract internal links from your page HTML to generate the graph.")}
          </div>
        </div>
      </section>
    `;

    const wrap = document.getElementById("ilGraphWrap");
    if (!pages.length) {
      wrap.innerHTML = U.emptyState("share-2", "Empty Link Graph", "Click 'Add Link' or 'Extract from HTML' to visualize your internal linking architecture.");
    } else {
      const cx = 360, cy = 180, rad = Math.min(130, 60 + pages.length * 10);
      const positioned = pages.map((p, idx) => {
        const angle = (2 * Math.PI * idx) / pages.length - Math.PI / 2;
        const x = pages.length === 1 ? cx : Math.round(cx + rad * Math.cos(angle));
        const y = pages.length === 1 ? cy : Math.round(cy + rad * Math.sin(angle));
        const inLinks = edges.filter((e) => e.to === p.path).length;
        const outLinks = edges.filter((e) => e.from === p.path).length;
        return { ...p, x, y, inLinks, outLinks };
      });

      wrap.innerHTML = `
        <svg viewBox="0 0 720 360">
          ${edges.map((e) => {
            const n1 = positioned.find((p) => p.path === e.from);
            const n2 = positioned.find((p) => p.path === e.to);
            if (!n1 || !n2) return "";
            return `<line x1="${n1.x}" y1="${n1.y}" x2="${n2.x}" y2="${n2.y}" stroke="#CBD5E1" stroke-width="2" />`;
          }).join("")}
          ${positioned.map((n) => {
            const fill = n.inLinks === 0 ? "#DC2626" : n.outLinks >= 3 ? "#4F46E5" : "#0284C7";
            return `
              <g data-node="${U.esc(n.path)}" style="cursor:pointer;">
                <circle cx="${n.x}" cy="${n.y}" r="${n.outLinks >= 3 ? 20 : 15}" fill="${fill}" opacity="0.92"></circle>
                <text x="${n.x}" y="${n.y + 30}" text-anchor="middle" font-size="11" fill="currentColor" font-weight="600">${U.esc(n.path)}</text>
              </g>
            `;
          }).join("")}
        </svg>
      `;

      wrap.querySelectorAll("[data-node]").forEach((g) => {
        g.addEventListener("click", () => {
          const n = positioned.find((x) => x.path === g.dataset.node);
          if (!n) return;
          document.getElementById("nodeInspector").innerHTML = `
            <div class="check-list">
              <div class="check-item"><span>URL Path</span><strong>${U.esc(n.path)}</strong></div>
              <div class="check-item"><span>Status</span><span class="badge ${n.inLinks === 0 ? "badge-danger" : "badge-success"}">${n.inLinks === 0 ? "Orphan Page" : "Linked"}</span></div>
              <div class="check-item"><span>Incoming Links</span><strong>${n.inLinks}</strong></div>
              <div class="check-item"><span>Outgoing Links</span><strong>${n.outLinks}</strong></div>
            </div>
          `;
        });
      });
    }

    const ensurePage = (path) => {
      if (!store.pages.some((p) => p.path === path)) store.pages.push({ id: "p_" + Date.now() + Math.random(), path });
    };

    container.querySelector("#ilClearBtn").addEventListener("click", () => {
      store.pages = []; store.edges = [];
      SearchPilot.Storage.save();
      render(container);
      U.toast("Internal link graph cleared.", "info");
    });

    container.querySelector("#ilAddBtn").addEventListener("click", () => {
      U.openModal("Add Internal Link", `
        <form id="ilForm">
          <div class="form-grid">
            <div class="form-group"><label class="form-label">Source Page Path *</label><input id="ilFrom" class="input" placeholder="/" required></div>
            <div class="form-group"><label class="form-label">Target Page Path *</label><input id="ilTo" class="input" placeholder="/guides/seo" required></div>
          </div>
          <div class="form-actions"><button type="button" class="btn btn-secondary" id="ilCan">Cancel</button><button type="submit" class="btn btn-primary">Add Link</button></div>
        </form>
      `, (b) => {
        b.querySelector("#ilCan").addEventListener("click", U.closeModal);
        b.querySelector("#ilForm").addEventListener("submit", (e) => {
          e.preventDefault();
          const from = b.querySelector("#ilFrom").value.trim();
          const to = b.querySelector("#ilTo").value.trim();
          ensurePage(from); ensurePage(to);
          if (!store.edges.some((x) => x.from === from && x.to === to)) store.edges.push({ from, to });
          SearchPilot.Storage.save();
          U.closeModal();
          render(container);
          U.toast("Internal link added.", "success");
        });
      });
    });

    container.querySelector("#ilExtractBtn").addEventListener("click", () => {
      U.openModal("Extract Internal Links from HTML", `
        <form id="ilHtmlForm">
          <div class="form-group"><label class="form-label">Current Page Path *</label><input id="ilBase" class="input" placeholder="/" required></div>
          <div class="form-group" style="margin-top:10px;"><label class="form-label">Paste HTML Source *</label><textarea id="ilHtml" class="textarea" required></textarea></div>
          <div class="form-actions"><button type="button" class="btn btn-secondary" id="ilHCan">Cancel</button><button type="submit" class="btn btn-primary">Extract</button></div>
        </form>
      `, (b) => {
        b.querySelector("#ilHCan").addEventListener("click", U.closeModal);
        b.querySelector("#ilHtmlForm").addEventListener("submit", (e) => {
          e.preventDefault();
          const from = b.querySelector("#ilBase").value.trim();
          const doc = SearchPilot.SEO.parseHtmlDocument(b.querySelector("#ilHtml").value);
          const hrefs = Array.from(doc.querySelectorAll("a[href]"))
            .map((a) => (a.getAttribute("href") || "").trim())
            .filter((h) => h.startsWith("/") && h !== from);
          ensurePage(from);
          let count = 0;
          [...new Set(hrefs)].slice(0, 20).forEach((to) => {
            ensurePage(to);
            if (!store.edges.some((x) => x.from === from && x.to === to)) { store.edges.push({ from, to }); count++; }
          });
          SearchPilot.Storage.save();
          U.closeModal();
          render(container);
          U.toast(`Extracted ${count} internal link(s).`, "success");
        });
      });
    });
  }

  return { render };
})();
