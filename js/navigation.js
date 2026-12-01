/* =========================================================
   navigation.js — Sidebar, Mobile Drawer, Topbar & Site Picker
   ========================================================= */
window.SearchPilot = window.SearchPilot || {};

SearchPilot.Nav = (() => {
  function init() {
    applyPreferences();
    renderSiteSelector();
    renderNotifications();
    bindControls();

    const initial = window.location.hash.replace("#", "") || "dashboard";
    SearchPilot.Router.go(initial, false);

    window.addEventListener("hashchange", () => {
      const r = window.location.hash.replace("#", "");
      if (r && r !== SearchPilot.Router.getCurrent()) {
        SearchPilot.Router.go(r, false);
      }
    });
  }

  function applyPreferences() {
    const prefs = SearchPilot.Storage.getState().preferences;
    document.documentElement.setAttribute("data-theme", prefs.theme || "light");
    document.getElementById("appShell").classList.toggle("sidebar-collapsed", Boolean(prefs.sidebarCollapsed));
    document.getElementById("globalDateSelect").value = prefs.dateRange || "28d";
    document.getElementById("globalCountrySelect").value = prefs.country || "US";
  }

  function bindControls() {
    document.getElementById("sidebarNav").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-route]");
      if (!btn) return;
      SearchPilot.Router.go(btn.dataset.route);
      closeMobileDrawer();
    });

    document.getElementById("mobileBottomNav").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-route]");
      if (!btn) return;
      SearchPilot.Router.go(btn.dataset.route);
    });

    document.querySelector(".brand").addEventListener("click", (e) => {
      e.preventDefault();
      SearchPilot.Router.go("dashboard");
      closeMobileDrawer();
    });

    document.getElementById("sidebarCollapseBtn").addEventListener("click", () => {
      const collapsed = document.getElementById("appShell").classList.toggle("sidebar-collapsed");
      SearchPilot.Storage.getState().preferences.sidebarCollapsed = collapsed;
      SearchPilot.Storage.save();
    });

    document.getElementById("mobileMenuBtn").addEventListener("click", () => {
      document.getElementById("appShell").classList.add("mobile-nav-open");
    });

    document.getElementById("sidebarBackdrop").addEventListener("click", closeMobileDrawer);

    document.getElementById("siteSelector").addEventListener("change", (e) => {
      SearchPilot.Storage.getState().activeSiteId = e.target.value || null;
      SearchPilot.Storage.save();
      renderNotifications();
      SearchPilot.Router.go(SearchPilot.Router.getCurrent(), false);
      SearchPilot.Utils.toast("Switched active website.", "info");
    });

    document.getElementById("addSiteBtn").addEventListener("click", openAddSiteModal);

    document.getElementById("themeToggleBtn").addEventListener("click", () => {
      const prefs = SearchPilot.Storage.getState().preferences;
      prefs.theme = prefs.theme === "dark" ? "light" : "dark";
      document.documentElement.setAttribute("data-theme", prefs.theme);
      SearchPilot.Storage.save();
      SearchPilot.Router.go(SearchPilot.Router.getCurrent(), false);
    });

    document.getElementById("globalDateSelect").addEventListener("change", (e) => {
      SearchPilot.Storage.getState().preferences.dateRange = e.target.value;
      SearchPilot.Storage.save();
      SearchPilot.Router.go(SearchPilot.Router.getCurrent(), false);
    });

    document.getElementById("globalCountrySelect").addEventListener("change", (e) => {
      SearchPilot.Storage.getState().preferences.country = e.target.value;
      SearchPilot.Storage.save();
      SearchPilot.Utils.toast(`Country filter set to ${e.target.value}`, "info");
    });

    document.getElementById("profileBtn").addEventListener("click", () => SearchPilot.Router.go("settings"));

    const notifPop = document.getElementById("notifPopover");
    document.getElementById("notifBtn").addEventListener("click", (e) => {
      e.stopPropagation();
      notifPop.classList.toggle("hidden");
    });
    document.getElementById("clearNotifsBtn").addEventListener("click", () => {
      SearchPilot.Storage.getSiteData().notifications = [];
      SearchPilot.Storage.save();
      renderNotifications();
    });

    const searchInput = document.getElementById("globalSearch");
    const drop = document.getElementById("globalSearchDropdown");
    searchInput.addEventListener("input", () => {
      const q = searchInput.value.trim().toLowerCase();
      if (!q) { drop.classList.add("hidden"); return; }
      const matches = Object.entries(SearchPilot.Router.getRoutes()).filter(([, m]) =>
        m.title.toLowerCase().includes(q) || m.group.toLowerCase().includes(q)
      );
      drop.innerHTML = matches.length
        ? matches.slice(0, 10).map(([k, m]) => `
            <button type="button" class="search-dropdown-item" data-jump="${k}">
              <span>${SearchPilot.Utils.esc(m.title)}</span>
              <span class="badge badge-neutral">${SearchPilot.Utils.esc(m.group)}</span>
            </button>`).join("")
        : `<div class="search-dropdown-item">No matching module</div>`;
      drop.classList.remove("hidden");
    });

    drop.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-jump]");
      if (!btn) return;
      SearchPilot.Router.go(btn.dataset.jump);
      searchInput.value = "";
      drop.classList.add("hidden");
    });

    document.addEventListener("click", (e) => {
      if (!e.target.closest(".notif-wrap")) notifPop.classList.add("hidden");
      if (!e.target.closest(".global-search-wrap")) drop.classList.add("hidden");
    });

    document.getElementById("modalCloseBtn").addEventListener("click", SearchPilot.Utils.closeModal);
    document.getElementById("modalOverlay").addEventListener("click", (e) => {
      if (e.target.id === "modalOverlay") SearchPilot.Utils.closeModal();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") SearchPilot.Utils.closeModal();
    });
  }

  function closeMobileDrawer() {
    document.getElementById("appShell").classList.remove("mobile-nav-open");
  }

  function renderSiteSelector() {
    const state = SearchPilot.Storage.getState();
    const sel = document.getElementById("siteSelector");
    if (!state.sites.length) {
      sel.innerHTML = `<option value="">No website added</option>`;
      return;
    }
    sel.innerHTML = state.sites.map((s) => `
      <option value="${SearchPilot.Utils.esc(s.id)}" ${s.id === state.activeSiteId ? "selected" : ""}>
        ${SearchPilot.Utils.esc(s.name)}
      </option>
    `).join("");
  }

  function renderNotifications() {
    const list = SearchPilot.Storage.getSiteData().notifications || [];
    const el = document.getElementById("notifList");
    const dot = document.getElementById("notifDot");
    dot.classList.toggle("hidden", list.length === 0);
    el.innerHTML = list.length
      ? list.map((n) => `<div class="notif-item"><div>${SearchPilot.Utils.esc(n.text)}</div><small style="color:var(--text-secondary)">${SearchPilot.Utils.esc(n.time)}</small></div>`).join("")
      : `<p style="color:var(--text-secondary)">No notifications yet.</p>`;
  }

  function openAddSiteModal() {
    const html = `
      <form id="newSiteForm">
        <div class="form-group">
          <label class="form-label" for="nsDomain">Website Domain *</label>
          <input type="text" id="nsDomain" class="input" placeholder="https://yourdomain.com" required>
        </div>
        <div class="form-grid" style="margin-top:12px;">
          <div class="form-group">
            <label class="form-label" for="nsName">Display Name</label>
            <input type="text" id="nsName" class="input" placeholder="My Website">
          </div>
          <div class="form-group">
            <label class="form-label" for="nsCountry">Country</label>
            <select id="nsCountry" class="select">
              <option value="US">United States</option><option value="GB">United Kingdom</option>
              <option value="IN">India</option><option value="CA">Canada</option><option value="AU">Australia</option>
            </select>
          </div>
        </div>
        <div class="form-actions">
          <button type="button" class="btn btn-secondary" id="nsCancel">Cancel</button>
          <button type="submit" class="btn btn-primary">Add Property</button>
        </div>
      </form>
    `;
    SearchPilot.Utils.openModal("Add Website Property", html, (body) => {
      body.querySelector("#nsCancel").addEventListener("click", SearchPilot.Utils.closeModal);
      body.querySelector("#newSiteForm").addEventListener("submit", (e) => {
        e.preventDefault();
        const domain = body.querySelector("#nsDomain").value.trim();
        if (!domain) return;
        const site = SearchPilot.Storage.addSite({
          domain,
          name: body.querySelector("#nsName").value.trim(),
          country: body.querySelector("#nsCountry").value
        });
        renderSiteSelector();
        SearchPilot.Utils.closeModal();
        SearchPilot.Router.go("dashboard", false);
        SearchPilot.Utils.toast(`Added ${site.domain}`, "success");
      });
    });
  }

  return { init, renderSiteSelector, renderNotifications, openAddSiteModal };
})();
