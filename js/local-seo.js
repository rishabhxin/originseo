/* =========================================================
   local-seo.js — NAP Checker, LocalBusiness Schema & GBP Readiness
   ========================================================= */
window.SearchPilot = window.SearchPilot || {};

SearchPilot.LocalSEO = (() => {
  function render(container) {
    const U = SearchPilot.Utils;
    const nap = SearchPilot.Storage.getSiteData().localNap || { name: "", address: "", phone: "", website: "", category: "" };

    container.innerHTML = `
      <section class="page-header">
        <div>
          <h1 class="page-title">Local SEO</h1>
          <p class="page-subtitle">Validate Business NAP consistency, generate LocalBusiness JSON-LD, and check Google Business Profile readiness.</p>
        </div>
        ${U.provenanceBadge("Live Data")}
      </section>

      <section class="grid-2">
        <div class="card">
          <div class="card-header"><h2 class="card-title">Business NAP &amp; Local Schema Generator</h2></div>
          <form id="napForm">
            <div class="form-group"><label class="form-label">Business Name *</label><input id="napName" class="input" value="${U.esc(nap.name)}" placeholder="Acme Dental Studio" required></div>
            <div class="form-group" style="margin-top:10px;"><label class="form-label">Street Address *</label><input id="napAddr" class="input" value="${U.esc(nap.address)}" placeholder="123 Main St, Mumbai, MH 400001" required></div>
            <div class="form-grid" style="margin-top:10px;">
              <div class="form-group"><label class="form-label">Phone Number *</label><input id="napPhone" class="input" value="${U.esc(nap.phone)}" placeholder="+1-555-0199" required></div>
              <div class="form-group"><label class="form-label">Category</label><input id="napCat" class="input" value="${U.esc(nap.category)}" placeholder="LocalBusiness"></div>
            </div>
            <div class="form-actions"><button type="submit" class="btn btn-primary">Save &amp; Generate Schema</button></div>
          </form>
        </div>

        <div class="card">
          <div class="card-header">
            <h2 class="card-title">Generated LocalBusiness JSON-LD</h2>
            <button type="button" class="btn btn-secondary btn-sm" id="copyNapSchema"><i data-lucide="copy"></i> Copy</button>
          </div>
          <pre class="code-block" id="napSchemaOut">Fill out NAP details to generate valid LocalBusiness JSON-LD markup.</pre>
        </div>
      </section>

      <section class="card">
        <div class="card-header"><h2 class="card-title">Google Business Profile &amp; Review Monitoring</h2>${U.provenanceBadge("Integration Required")}</div>
        <p class="form-hint">Connect Google Business Profile API via backend OAuth to monitor live reviews, map pack impressions, and call clicks.</p>
      </section>
    `;

    function buildSchema(d) {
      if (!d.name) return;
      const obj = {
        "@context": "https://schema.org",
        "@type": d.category || "LocalBusiness",
        name: d.name,
        telephone: d.phone,
        address: { "@type": "PostalAddress", streetAddress: d.address },
        url: SearchPilot.Storage.getActiveSite()?.domain || "https://example.com"
      };
      document.getElementById("napSchemaOut").textContent = JSON.stringify(obj, null, 2);
    }

    buildSchema(nap);
    container.querySelector("#napForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const updated = {
        name: container.querySelector("#napName").value.trim(),
        address: container.querySelector("#napAddr").value.trim(),
        phone: container.querySelector("#napPhone").value.trim(),
        category: container.querySelector("#napCat").value.trim() || "LocalBusiness"
      };
      SearchPilot.Storage.getSiteData().localNap = updated;
      SearchPilot.Storage.save();
      buildSchema(updated);
      U.toast("NAP details saved and schema generated.", "success");
    });

    container.querySelector("#copyNapSchema").addEventListener("click", () => {
      U.copyText(document.getElementById("napSchemaOut").textContent);
    });
  }

  return { render };
})();
