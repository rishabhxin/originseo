/* =========================================================
   topic-clusters.js — Clean-Slate Topic Cluster Builder
   ========================================================= */
window.SearchPilot = window.SearchPilot || {};

SearchPilot.TopicClusters = (() => {
  function render(container) {
    const U = SearchPilot.Utils;
    const clusters = SearchPilot.Storage.getSiteData().clusters || [];

    container.innerHTML = `
      <section class="page-header">
        <div>
          <h1 class="page-title">Topic Cluster Builder</h1>
          <p class="page-subtitle">Enter your pillar topic to generate and save a structured hub-and-spoke content plan.</p>
        </div>
        ${U.provenanceBadge("Calculated Data")}
      </section>

      <section class="card">
        <form id="tcForm" class="domain-bar">
          <input id="tcTopic" class="input" placeholder="Enter your pillar topic...">
          <button type="submit" class="btn btn-primary"><i data-lucide="git-branch"></i> Build Cluster</button>
        </form>
      </section>

      <div id="tcOut"></div>
    `;

    function draw() {
      const out = document.getElementById("tcOut");
      if (!clusters.length) {
        out.innerHTML = `<div class="card">${U.emptyState("git-branch", "No topic clusters created yet", "Enter a main pillar topic above to build a structured hub-and-spoke content architecture.")}</div>`;
        U.refreshIcons();
        return;
      }
      out.innerHTML = clusters.map((c) => `
        <section class="card" style="margin-bottom:16px;">
          <div class="card-header">
            <div><span class="badge badge-primary">Pillar Page</span> <strong style="margin-left:6px;">${U.esc(c.pillar)}</strong></div>
            <button type="button" class="btn btn-ghost btn-sm" data-delcl="${c.id}">Remove</button>
          </div>
          <div class="grid-3">
            ${c.spokes.map((s, i) => `
              <div class="cluster-node">
                <span class="badge badge-neutral">Spoke #${i + 1} · ${U.esc(s.intent)}</span>
                <h4 style="margin:8px 0 4px;font-size:13.5px;">${U.esc(s.title)}</h4>
                <p class="form-hint">Keyword: <code>${U.esc(s.kw)}</code></p>
              </div>
            `).join("")}
          </div>
        </section>
      `).join("");

      out.querySelectorAll("[data-delcl]").forEach((b) => b.addEventListener("click", () => {
        const d = SearchPilot.Storage.getSiteData();
        d.clusters = d.clusters.filter((x) => x.id !== b.dataset.delcl);
        SearchPilot.Storage.save();
        render(container);
      }));
    }

    draw();
    container.querySelector("#tcForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const topic = container.querySelector("#tcTopic").value.trim();
      if (!topic) return U.toast("Enter a pillar topic first.", "error");
      clusters.unshift({
        id: "cl_" + Date.now(),
        pillar: `The Ultimate Guide to ${topic}`,
        spokes: [
          { title: `What is ${topic}? Complete Guide`, intent: "Informational", kw: `what is ${topic.toLowerCase()}` },
          { title: `How to Implement ${topic} Step by Step`, intent: "Informational", kw: `how to do ${topic.toLowerCase()}` },
          { title: `${topic} Best Practices & Checklist`, intent: "Informational", kw: `${topic.toLowerCase()} checklist` },
          { title: `Best ${topic} Tools Compared`, intent: "Commercial", kw: `best ${topic.toLowerCase()} tools` },
          { title: `Common ${topic} Mistakes to Avoid`, intent: "Informational", kw: `${topic.toLowerCase()} mistakes` },
          { title: `Measuring Results for ${topic}`, intent: "Commercial", kw: `${topic.toLowerCase()} metrics` }
        ]
      });
      SearchPilot.Storage.save();
      container.querySelector("#tcTopic").value = "";
      draw();
      U.toast(`Built topic cluster for "${topic}".`, "success");
    });
  }

  return { render };
})();
