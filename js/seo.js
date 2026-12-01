/* =========================================================
   seo.js — Shared SEO Calculation & HTML Parsing Engine
   ========================================================= */
window.SearchPilot = window.SearchPilot || {};

SearchPilot.SEO = (() => {
  function calcOpportunity(volume, kd) {
    const v = Math.min(55, Math.log10(Math.max(10, Number(volume || 10))) * 13);
    const d = Math.max(0, 45 - Number(kd || 0) * 0.45);
    return Math.max(1, Math.min(100, Math.round(v + d)));
  }

  function parseHtmlDocument(html) {
    return new DOMParser().parseFromString(String(html || ""), "text/html");
  }

  function extractPageSignals(html, url = "https://example.com") {
    const doc = parseHtmlDocument(html);
    const title = (doc.querySelector("title")?.textContent || "").trim();
    const description = (doc.querySelector('meta[name="description"]')?.getAttribute("content") || "").trim();
    const canonical = doc.querySelector('link[rel="canonical"]')?.getAttribute("href") || "";
    const robots = doc.querySelector('meta[name="robots"]')?.getAttribute("content") || "";
    const h1s = Array.from(doc.querySelectorAll("h1")).map((e) => e.textContent.trim());
    const h2s = Array.from(doc.querySelectorAll("h2")).map((e) => e.textContent.trim());
    const h3s = Array.from(doc.querySelectorAll("h3")).map((e) => e.textContent.trim());
    const ogTitle = doc.querySelector('meta[property="og:title"]')?.getAttribute("content") || "";
    const ogDesc = doc.querySelector('meta[property="og:description"]')?.getAttribute("content") || "";
    const ogImage = doc.querySelector('meta[property="og:image"]')?.getAttribute("content") || "";
    const twitterCard = doc.querySelector('meta[name="twitter:card"]')?.getAttribute("content") || "";
    const jsonLdNodes = Array.from(doc.querySelectorAll('script[type="application/ld+json"]'));
    const imgs = Array.from(doc.querySelectorAll("img"));
    const missingAlt = imgs.filter((i) => !(i.getAttribute("alt") || "").trim()).length;
    const bodyText = (doc.body?.textContent || "").replace(/\s+/g, " ").trim();
    const wordCount = bodyText ? bodyText.split(" ").length : 0;

    let origin = "";
    try { origin = new URL(url).origin; } catch (_) {}
    const links = Array.from(doc.querySelectorAll("a[href]"));
    let internalLinks = 0, externalLinks = 0;
    links.forEach((a) => {
      const h = a.getAttribute("href") || "";
      if (h.startsWith("/") || (origin && h.startsWith(origin))) internalLinks++;
      else if (/^https?:\/\//i.test(h)) externalLinks++;
    });

    return {
      doc, title, description, canonical, robots,
      h1s, h2s, h3s, ogTitle, ogDesc, ogImage, twitterCard,
      jsonLdCount: jsonLdNodes.length,
      imgsCount: imgs.length, missingAlt,
      bodyText, wordCount, internalLinks, externalLinks
    };
  }

  return { calcOpportunity, parseHtmlDocument, extractPageSignals };
})();
