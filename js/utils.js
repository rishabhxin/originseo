/* =========================================================
   utils.js — Reusable DOM, Chart, Modal, Toast, CSV & Copy Helpers
   ========================================================= */
window.SearchPilot = window.SearchPilot || {};

SearchPilot.Utils = (() => {
  const charts = [];

  function esc(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function num(val) {
    if (val === null || val === undefined || val === "" || Number.isNaN(Number(val))) return "—";
    return Number(val).toLocaleString();
  }

  function provenanceBadge(type) {
    const map = {
      "Live Data": "badge-success",
      "Calculated Data": "badge-primary",
      "User Input": "badge-info",
      "Integration Required": "badge-neutral"
    };
    return `<span class="badge ${map[type] || "badge-neutral"}">${esc(type)}</span>`;
  }

  function toast(msg, type = "info") {
    const box = document.getElementById("toastContainer");
    if (!box) return;
    const el = document.createElement("div");
    el.className = `toast toast-${type}`;
    el.textContent = msg;
    box.appendChild(el);
    setTimeout(() => el.remove(), 3200);
  }

  function openModal(title, html, onBind) {
    const overlay = document.getElementById("modalOverlay");
    document.getElementById("modalTitle").textContent = title;
    const body = document.getElementById("modalBody");
    body.innerHTML = html;
    overlay.classList.remove("hidden");
    refreshIcons();
    if (typeof onBind === "function") onBind(body);
  }

  function closeModal() {
    const overlay = document.getElementById("modalOverlay");
    if (overlay) overlay.classList.add("hidden");
  }

  function refreshIcons() {
    if (window.lucide && typeof window.lucide.createIcons === "function") {
      window.lucide.createIcons();
    }
  }

  function registerChart(instance) {
    if (instance) charts.push(instance);
  }

  function destroyCharts() {
    while (charts.length) {
      const c = charts.pop();
      try { c.destroy(); } catch (_) {}
    }
  }

  function copyText(text) {
    if (!text) { toast("Nothing to copy.", "error"); return; }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text)
        .then(() => toast("Copied to clipboard.", "success"))
        .catch(() => fallbackCopy(text));
    } else {
      fallbackCopy(text);
    }
  }

  function fallbackCopy(text) {
    const ta = document.createElement("textarea");
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand("copy");
    ta.remove();
    toast("Copied to clipboard.", "success");
  }

  function downloadFile(filename, content, mime = "text/plain;charset=utf-8;") {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function exportCSV(filename, headers, rows) {
    const fmt = (v) => {
      const s = String(v ?? "");
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const csv = [headers.map(fmt).join(","), ...rows.map((r) => r.map(fmt).join(","))].join("\n");
    downloadFile(filename, csv, "text/csv;charset=utf-8;");
    toast(`Exported ${filename}`, "success");
  }

  function parseCSV(text) {
    const lines = String(text || "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    if (lines.length < 2) return [];
    const splitRow = (line) => {
      const cols = [];
      let cur = "", inQ = false;
      for (let i = 0; i < line.length; i++) {
        const c = line[i];
        if (c === '"' && line[i + 1] === '"') { cur += '"'; i++; }
        else if (c === '"') { inQ = !inQ; }
        else if (c === "," && !inQ) { cols.push(cur.trim()); cur = ""; }
        else { cur += c; }
      }
      cols.push(cur.trim());
      return cols;
    };
    const headers = splitRow(lines[0]).map((h) => h.toLowerCase());
    return lines.slice(1).map((line) => {
      const vals = splitRow(line);
      const obj = {};
      headers.forEach((h, i) => { obj[h] = vals[i] ?? ""; });
      return obj;
    });
  }

  function emptyState(icon, title, desc, ctaHtml = "") {
    return `
      <div class="empty-state">
        <i data-lucide="${esc(icon)}"></i>
        <h4>${esc(title)}</h4>
        <p>${esc(desc)}</p>
        ${ctaHtml}
      </div>
    `;
  }

  function calcReadability(text) {
    const clean = String(text || "").trim();
    if (!clean) return { words: 0, sentences: 0, avgWordsPerSentence: 0, flesch: 0, grade: "—" };
    const words = clean.split(/\s+/).filter(Boolean);
    const sentences = clean.split(/[.!?]+/).filter((s) => s.trim().length > 0);
    const syllables = words.reduce((acc, w) => {
      const m = w.toLowerCase().replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, "").match(/[aeiouy]{1,2}/g);
      return acc + Math.max(1, m ? m.length : 1);
    }, 0);
    const wCount = words.length;
    const sCount = Math.max(1, sentences.length);
    const flesch = Math.max(0, Math.min(100, Math.round(206.835 - 1.015 * (wCount / sCount) - 84.6 * (syllables / Math.max(1, wCount)))));
    let grade = "Standard";
    if (flesch >= 70) grade = "Easy to Read";
    else if (flesch < 50) grade = "Complex / Technical";
    return { words: wCount, sentences: sentences.length, avgWordsPerSentence: (wCount / sCount).toFixed(1), flesch, grade };
  }

  return {
    esc, num, provenanceBadge, toast, openModal, closeModal,
    refreshIcons, registerChart, destroyCharts, copyText,
    downloadFile, exportCSV, parseCSV, emptyState, calcReadability
  };
})();
