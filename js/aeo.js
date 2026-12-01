/* =========================================================
   aeo.js — Clean-Slate Answer Engine Optimization
   ========================================================= */
window.SearchPilot = window.SearchPilot || {};

SearchPilot.AEO = (() => {
  function render(container, section = "dashboard") {
    const U = SearchPilot.Utils;
    const data = SearchPilot.Storage.getSiteData();

    container.innerHTML = `
      <section class="page-header">
        <div>
          <h1 class="page-title">AEO — Answer Engine Optimization</h1>
          <p class="page-subtitle">Structure content for direct answer extraction, FAQPage schema, featured snippets, and voice queries.</p>
        </div>
        ${U.provenanceBadge("Live Data")}
      </section>

      <div class="tabs">
        <button type="button" class="tab-btn ${section === "dashboard" ? "active" : ""}" data-aeo="aeo-dashboard">AEO Dashboard</button>
        <button type="button" class="tab-btn ${section === "questions" ? "active" : ""}" data-aeo="aeo-questions">Question Research</button>
        <button type="button" class="tab-btn ${section === "answer" ? "active" : ""}" data-aeo="aeo-answer">Answer Optimization</button>
        <button type="button" class="tab-btn ${section === "faq" ? "active" : ""}" data-aeo="aeo-faq">FAQ Analyzer</button>
        <button type="button" class="tab-btn ${section === "snippets" ? "active" : ""}" data-aeo="aeo-snippets">Featured Snippets</button>
      </div>

      <div id="aeoBody"></div>
    `;

    container.querySelectorAll("[data-aeo]").forEach((b) => b.addEventListener("click", () => SearchPilot.Router.go(b.dataset.aeo)));
    const body = document.getElementById("aeoBody");

    if (section === "dashboard") {
      body.innerHTML = `
        <section class="kpi-grid" style="margin-bottom:18px;">
          <div class="kpi-card"><div class="kpi-top">Answer Readiness</div><div class="kpi-value">${data.aeo.score !== null ? data.aeo.score + "/100" : "—"}</div><div class="kpi-meta">${data.aeo.score !== null ? "Latest content check" : "Run Answer Optimization"}</div></div>
          <div class="kpi-card"><div class="kpi-top">Saved Questions</div><div class="kpi-value">${data.aeo.questions.filter((q) => q.saved).length}</div><div class="kpi-meta">of ${data.aeo.questions.length} researched</div></div>
          <div class="kpi-card"><div class="kpi-top">Last FAQ Headings</div><div class="kpi-value">${data.aeo.lastFaqCount !== null ? data.aeo.lastFaqCount : "—"}</div><div class="kpi-meta">From FAQ Analyzer</div></div>
          <div class="kpi-card"><div class="kpi-top">Snippet Formats</div><div class="kpi-value">4</div><div class="kpi-meta">Definition, List, Table, Steps</div></div>
        </section>
        <section class="card">
          <div class="card-header"><h2 class="card-title">AEO Best-Practice Guidelines</h2></div>
          <div class="check-list">
            <div class="check-item"><div><div class="check-item-title">Direct Answer Blocks</div><div class="check-item-desc">Place a concise 40–60 word direct answer immediately below each question H2 heading.</div></div></div>
            <div class="check-item"><div><div class="check-item-title">FAQPage Structured Data</div><div class="check-item-desc">Include valid FAQPage JSON-LD matching visible on-page Q&amp;A sections.</div></div></div>
            <div class="check-item"><div><div class="check-item-title">Source Attribution</div><div class="check-item-desc">Cite authoritative sources inline. Note: structured answers improve clarity but never guarantee snippet placement.</div></div></div>
          </div>
        </section>
      `;
    } else if (section === "questions") {
      body.innerHTML = `
        <section class="card" style="margin-bottom:18px;">
          <form id="qGenForm" class="domain-bar">
            <input id="qTopic" class="input" placeholder="Enter your topic to generate question prompts...">
            <button type="submit" class="btn btn-primary">Generate Questions</button>
          </form>
        </section>
        <section class="card">
          <div class="card-header"><h2 class="card-title">Question &amp; Voice Search List</h2></div>
          <div id="qList"></div>
        </section>
      `;
      const drawQ = () => {
        const qs = SearchPilot.Storage.getSiteData().aeo.questions;
        const el = document.getElementById("qList");
        if (!qs.length) {
          el.innerHTML = U.emptyState("help-circle", "No questions added yet", "Enter a topic above to generate question ideas and save the ones you want to target.");
          U.refreshIcons();
          return;
        }
        el.innerHTML = `<div class="check-list">${qs.map((q) => `
          <div class="check-item">
            <div><div class="check-item-title">${U.esc(q.question)}</div><div class="check-item-desc">Topic: ${U.esc(q.topic)}</div></div>
            <div class="toolbar-group">
              <button type="button" class="btn btn-sm ${q.saved ? "btn-primary" : "btn-secondary"}" data-qsave="${q.id}">${q.saved ? "Saved" : "Save"}</button>
              <button type="button" class="btn btn-ghost btn-sm" data-qdel="${q.id}">Remove</button>
            </div>
          </div>
        `).join("")}</div>`;
        el.querySelectorAll("[data-qsave]").forEach((b) => b.addEventListener("click", () => {
          const item = qs.find((x) => x.id === b.dataset.qsave);
          if (item) { item.saved = !item.saved; SearchPilot.Storage.save(); drawQ(); }
        }));
        el.querySelectorAll("[data-qdel]").forEach((b) => b.addEventListener("click", () => {
          SearchPilot.Storage.getSiteData().aeo.questions = qs.filter((x) => x.id !== b.dataset.qdel);
          SearchPilot.Storage.save();
          drawQ();
        }));
      };
      drawQ();
      body.querySelector("#qGenForm").addEventListener("submit", (e) => {
        e.preventDefault();
        const t = body.querySelector("#qTopic").value.trim();
        if (!t) return U.toast("Enter a topic first.", "error");
        const qs = SearchPilot.Storage.getSiteData().aeo.questions;
        [`What is ${t}?`, `How does ${t} work?`, `Why is ${t} important?`, `How to implement ${t} step by step?`].forEach((text, i) => {
          qs.unshift({ id: "q_" + Date.now() + "_" + i, question: text, topic: t, intent: "Informational", saved: false });
        });
        SearchPilot.Storage.save();
        body.querySelector("#qTopic").value = "";
        drawQ();
        U.toast(`Generated question prompts for "${t}".`, "success");
      });
    } else if (section === "answer") {
      body.innerHTML = `
        <section class="card" style="margin-bottom:18px;">
          <div class="form-group">
            <label class="form-label">Paste Article HTML or Plain Text</label>
            <textarea id="aeoText" class="textarea" placeholder="Paste your article content or HTML here for live Answer Readiness scoring..."></textarea>
          </div>
          <div class="form-actions"><button type="button" class="btn btn-primary" id="aeoAnalyzeBtn">Evaluate Answer Readiness</button></div>
        </section>
        <div id="aeoOut"></div>
      `;
      body.querySelector("#aeoAnalyzeBtn").addEventListener("click", () => {
        const raw = body.querySelector("#aeoText").value.trim();
        if (!raw) return U.toast("Paste content to analyze.", "error");
        const hasQuestions = /\?/.test(raw);
        const hasLists = /<(ul|ol)|^\s*[-*1-9]\./m.test(raw);
        const hasDef = /\b(is a|refers to|means|defined as)\b/i.test(raw);
        const hasSchema = /FAQPage|HowTo|application\/ld\+json/i.test(raw);
        const read = U.calcReadability(raw.replace(/<[^>]+>/g, " "));
        const checks = [
          { t: "Question-Based Structure", ok: hasQuestions, d: hasQuestions ? "Question phrasing detected." : "Add clear question headings (What/How/Why)." },
          { t: "Concise Definition Signal", ok: hasDef, d: hasDef ? "Direct definitional phrasing found." : "Add a crisp 'X is...' opening sentence." },
          { t: "Scannable Lists / Steps", ok: hasLists, d: hasLists ? "List formatting detected." : "Use bulleted or numbered steps for extraction." },
          { t: "Structured Data Markup", ok: hasSchema, d: hasSchema ? "JSON-LD schema detected." : "Embed FAQPage or HowTo JSON-LD." },
          { t: "Readability & Clarity", ok: read.flesch >= 55, d: `Flesch score: ${read.flesch} (${read.grade}), ${read.words} words.` }
        ];
        const score = Math.round((checks.filter((c) => c.ok).length / checks.length) * 100);
        SearchPilot.Storage.getSiteData().aeo.score = score;
        SearchPilot.Storage.save();
        document.getElementById("aeoOut").innerHTML = `
          <div class="card">
            <div class="card-header"><div><h2 class="card-title">Answer Readiness Score</h2><p class="card-subtitle">Live browser-side evaluation</p></div><div class="score-ring">${score}</div></div>
            <div class="check-list">${checks.map((c) => `<div class="check-item"><div><div class="check-item-title">${c.t}</div><div class="check-item-desc">${c.d}</div></div><span class="badge ${c.ok ? "badge-success" : "badge-warning"}">${c.ok ? "Pass" : "Improve"}</span></div>`).join("")}</div>
          </div>
        `;
      });
    } else if (section === "faq") {
      body.innerHTML = `
        <section class="card" style="margin-bottom:18px;">
          <div class="form-group">
            <label class="form-label">Paste Page HTML or FAQ Content</label>
            <textarea id="faqHtml" class="textarea" placeholder="Paste HTML containing FAQ headings, <details>, or FAQPage JSON-LD..."></textarea>
          </div>
          <div class="form-actions"><button type="button" class="btn btn-primary" id="faqRun">Analyze FAQ Structure</button></div>
        </section>
        <div id="faqOut"></div>
      `;
      body.querySelector("#faqRun").addEventListener("click", () => {
        const raw = body.querySelector("#faqHtml").value.trim();
        if (!raw) return U.toast("Paste FAQ HTML or text.", "error");
        const doc = SearchPilot.SEO.parseHtmlDocument(raw);
        const qHeadings = Array.from(doc.querySelectorAll("h2,h3,h4,summary,dt")).filter((el) => el.textContent.includes("?"));
        const hasFaqSchema = /"FAQPage"/i.test(raw);
        SearchPilot.Storage.getSiteData().aeo.lastFaqCount = qHeadings.length;
        SearchPilot.Storage.save();
        document.getElementById("faqOut").innerHTML = `
          <div class="card">
            <div class="card-header"><h2 class="card-title">FAQ Audit Summary</h2><span class="badge ${hasFaqSchema ? "badge-success" : "badge-warning"}">${hasFaqSchema ? "FAQPage Schema Found" : "No FAQPage Schema"}</span></div>
            <p class="form-hint">Detected <strong>${qHeadings.length}</strong> structured question heading(s) in HTML.</p>
            ${qHeadings.length ? `<div class="check-list" style="margin-top:12px;">${qHeadings.map((h) => `<div class="check-item"><span>${U.esc(h.textContent.trim())}</span><span class="badge badge-neutral">${h.tagName}</span></div>`).join("")}</div>` : ""}
          </div>
        `;
      });
    } else {
      body.innerHTML = `
        <div class="grid-2">
          <div class="card"><h3 class="card-title">Definition Snippets</h3><p class="card-subtitle" style="margin-top:6px;">Format: 1 question H2 followed immediately by a 40–55 word objective paragraph starting with "[Term] is...".</p></div>
          <div class="card"><h3 class="card-title">List Snippets</h3><p class="card-subtitle" style="margin-top:6px;">Format: Use semantic &lt;ul&gt; or &lt;ol&gt; lists with 5–8 bolded lead-in items directly under a clear H2.</p></div>
          <div class="card"><h3 class="card-title">Table Snippets</h3><p class="card-subtitle" style="margin-top:6px;">Format: Use clean HTML &lt;table&gt; with &lt;thead&gt; comparing 2–4 columns.</p></div>
          <div class="card"><h3 class="card-title">Step-by-Step Snippets</h3><p class="card-subtitle" style="margin-top:6px;">Format: Numbered H3 headings ("Step 1:", "Step 2:") paired with concise action sentences.</p></div>
        </div>
      `;
    }
  }

  return { render };
})();
