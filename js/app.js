/* =========================================================
   app.js — SearchPilot Application Bootstrap
   ========================================================= */
document.addEventListener("DOMContentLoaded", () => {
  try {
    SearchPilot.Nav.init();
    SearchPilot.Utils.refreshIcons();
  } catch (err) {
    console.error("SearchPilot bootstrap failed:", err);
  }
});
