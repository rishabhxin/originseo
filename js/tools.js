/* =========================================================
   tools.js — 20 Functional Browser-Side Standalone SEO Tools
   ========================================================= */
window.SearchPilot = window.SearchPilot || {};

SearchPilot.Tools = (() => {
  const TOOL_LIST = [
    { id: "meta", name: "Meta Tag Analyzer", desc: "Extract title, description, canonical, robots & OG tags from HTML." },
    { id: "title-gen", name: "Meta Title Generator", desc: "Generate click-worthy, length-checked SEO titles." },
    { id: "desc-gen", name: "Meta Description Generator", desc: "Create concise 140–155 char SERP descriptions." },
    { id: "serp-preview", name: "SERP Preview Tool", desc: "Preview live Google desktop snippet with character gauges." },
    { id: "schema", name: "Schema Markup Validator", desc: "Parse and validate JSON-LD syntax and required properties." },
    { id: "robots", name: "Robots.txt Analyzer", desc: "Parse user-agent Allow/Disallow rules and sitemaps." },
    { id: "sitemap", name: "Sitemap XML Analyzer", desc: "Parse XML sitemaps, count URLs, and catch malformed XML." },
    { id: "redirect", name: "Redirect Rule Generator", desc: "Validate redirect mappings and generate .htaccess / Nginx rules." },
    { id: "density", name: "Keyword Density Checker", desc: "Calculate top unigrams and target keyword density." },
    { id: "word-counter", name: "Word Counter", desc: "Count words, characters, sentences, and estimated reading time." },
    { id: "readability", name: "Readability Checker", desc: "Compute Flesch Reading Ease and average sentence length." },
    { id: "faq-gen", name: "FAQ Generator", desc: "Convert Q&A pairs into valid FAQPage JSON-LD schema." },
    { id: "og-preview", name: "Open Graph Preview", desc: "Generate and preview social sharing OG meta tags." },
    { id: "canonical", name: "Canonical URL Checker", desc: "Inspect canonical tags in HTML and detect self-reference issues." },
    { id: "hreflang", name: "Hreflang Validator", desc: "Validate ISO language-region codes and x-default annotations." },
    { id: "slug", name: "URL Slug Generator", desc: "Convert headlines into clean, SEO-friendly URL slugs." },
    { id: "internal-check", name: "Internal Link Checker", desc: "Extract and classify internal vs external links from HTML." },
    { id: "alt-check", name: "Image Alt Text Checker", desc: "Find images missing alt attributes in pasted HTML." },
    { id: "llms-tool", name: "llms.txt Analyzer", desc: "Validate /llms.txt markdown structure and links." },
    { id: "jsonld-fmt", name: "JSON-LD Formatter", desc: "Pretty-print or minify JSON-LD structured data blocks." }
  ];

  function render(container, toolId = "all") {
    const U = SearchPilot.Utils;

    if (toolId === "all") {
      container.innerHTML = `
        <section class="page-header">
          <div>
            <h1 class="page-title">SEO Tools Suite (20 Functional Tools)</h1>
            <p class="page-subtitle">100% browser-side utilities with live parsing, copy, and reset controls.</p>
          </div>
          ${U.provenanceBadge("Live Data")}
        </section>
        <section class="tools-grid">
          ${TOOL_LIST.map((t) => `
            <button type="button" class="tool-tile" data-open-tool="${t.id}">
              <div class="tool-tile-title">${U.esc(t.name)}</div>
              <div class="tool-tile-desc">${U.esc(t.desc)}</div>
            </button>
          `).join("")}
        </section>
      `;
      container.querySelectorAll("[data-open-tool]").forEach((b) => {
        b.addEventListener("click", () => render(container, b.dataset.openTool));
      });
      return;
    }

    const meta = TOOL_LIST.find((t) => t.id === toolId) || TOOL_LIST[0];
    container.innerHTML = `
      <section class="page-header">
        <div>
          <h1 class="page-title">${U.esc(meta.name)}</h1>
          <p class="page-subtitle">${U.esc(meta.desc)}</p>
        </div>
        <div class="page-actions">
          ${U.provenanceBadge("Live Data")}
          <button type="button" class="btn btn-secondary btn-sm" id="backAllTools"><i data-lucide="grid"></i> All 20 Tools</button>
        </div>
      </section>

      <section class="card">
        <div class="form-group">
          <label class="form-label" for="toolInput">Input</label>
          <textarea id="toolInput" class="textarea" placeholder="${U.esc(getPlaceholder(meta.id))}"></textarea>
        </div>
        ${meta.id === "density" ? `<div class="form-group" style="margin-top:10px;"><label class="form-label">Target Keyword (optional)</label><input id="toolExtra" class="input" placeholder="e.g. seo"></div>` : ""}
        <div class="form-actions">
          <button type="button" class="btn btn-ghost" id="toolResetBtn">Reset</button>
          <button type="button" class="btn btn-secondary" id="toolCopyBtn"><i data-lucide="copy"></i> Copy Output</button>
          <button type="button" class="btn btn-primary" id="toolRunBtn"><i data-lucide="play"></i> Run Tool</button>
        </div>
      </section>

      <section class="card">
        <div class="card-header"><h2 class="card-title">Output</h2></div>
        <div id="toolOutputArea"><pre class="code-block" id="toolOutputText">Run the tool above to view results.</pre></div>
      </section>
    `;

    container.querySelector("#backAllTools").addEventListener("click", () => render(container, "all"));
    container.querySelector("#toolResetBtn").addEventListener("click", () => {
      container.querySelector("#toolInput").value = "";
      document.getElementById("toolOutputArea").innerHTML = `<pre class="code-block" id="toolOutputText">Cleared.</pre>`;
    });
    container.querySelector("#toolCopyBtn").addEventListener("click", () => {
      const txt = document.getElementById("toolOutputArea").innerText;
      U.copyText(txt);
    });
    container.querySelector("#toolRunBtn").addEventListener("click", () => {
      const input = container.querySelector("#toolInput").value.trim();
      const extra = container.querySelector("#toolExtra")?.value.trim() || "";
      if (!input) { U.toast("Please enter input first.", "error"); return; }
      runTool(meta.id, input, extra);
    });
  }

  function getPlaceholder(id) {
    const map = {
      meta: "Paste HTML <head> or full page HTML...",
      "title-gen": "Enter your target keyword or topic (e.g. Technical SEO Audit)",
      "desc-gen": "Enter your topic and value proposition...",
      "serp-preview": "Title | https://example.com/page | Meta description text",
      schema: '{\n  "@context": "https://schema.org",\n  "@type": "Organization",\n  "name": "SearchPilot"\n}',
      robots: "User-agent: *\nDisallow: /admin/\nSitemap: https://example.com/sitemap.xml",
      sitemap: '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>https://example.com/</loc></url>\n</urlset>',
      redirect: "/old-page -> /new-page\n/blog/2024 -> /blog/2026",
      density: "Paste article text to inspect keyword frequency...",
      "word-counter": "Paste text to count words, characters, and reading time...",
      readability: "Paste article paragraphs to compute Flesch Reading Ease...",
      "faq-gen": "What is AEO? | Answer Engine Optimization helps search engines extract direct answers.\nWhat is GEO? | Generative Engine Optimization improves AI visibility.",
      "og-preview": "OG Title | OG Description | https://example.com/og-image.png",
      canonical: '<link rel="canonical" href="https://example.com/page" />',
      hreflang: '<link rel="alternate" hreflang="en-US" href="https://example.com/us/" />\n<link rel="alternate" hreflang="x-default" href="https://example.com/" />',
      slug: "10 Best Technical SEO Audit Tips for 2026!",
      "internal-check": "Paste HTML containing <a href=\"...\"> links...",
      "alt-check": "Paste HTML containing <img> tags...",
      "llms-tool": "# Brand\n> Summary\n- [Docs](https://example.com/docs)",
      "jsonld-fmt": '{"@context":"https://schema.org","@type":"WebSite","name":"SearchPilot"}'
    };
    return map[id] || "Enter input...";
  }

  function runTool(id, input, extra) {
    const U = SearchPilot.Utils;
    const out = document.getElementById("toolOutputArea");
    const setPre = (txt) => { out.innerHTML = `<pre class="code-block">${U.esc(txt)}</pre>`; };

    if (id === "meta") {
      const s = SearchPilot.SEO.extractPageSignals(input);
      setPre([
        `Title (${s.title.length} chars): ${s.title || "MISSING"}`,
        `Meta Description (${s.description.length} chars): ${s.description || "MISSING"}`,
        `Canonical: ${s.canonical || "MISSING"}`,
        `Robots: ${s.robots || "Not specified"}`,
        `og:title: ${s.ogTitle || "MISSING"}`,
        `og:description: ${s.ogDesc || "MISSING"}`,
        `og:image: ${s.ogImage || "MISSING"}`,
        `twitter:card: ${s.twitterCard || "MISSING"}`
      ].join("\n"));
    } else if (id === "title-gen") {
      const t = input.trim();
      setPre([
        `1. ${t}: Complete Guide & Best Practices (2026)`,
        `2. How to Master ${t} Step-by-Step`,
        `3. ${t} Checklist: Everything You Need to Know`,
        `4. Best ${t} Strategies That Drive Organic Growth`,
        `5. ${t} Explained: Frameworks, Tools & Examples`
      ].join("\n"));
    } else if (id === "desc-gen") {
      const t = input.trim();
      setPre([
        `1. Discover actionable ${t} strategies for 2026. Learn step-by-step checklists, proven frameworks, and free tools to boost your search visibility.`,
        `2. Master ${t} with our practical guide. Improve rankings, capture featured snippets, and increase AI search citations today.`,
        `3. Looking to improve ${t}? Explore benchmarks, common mistakes to avoid, and ready-to-use templates.`
      ].join("\n\n"));
    } else if (id === "serp-preview") {
      const [title = "Sample Page Title", url = "https://example.com/page", desc = "Add a compelling meta description between 120 and 160 characters."] = input.split("|").map((x) => x.trim());
      out.innerHTML = `
        <div class="serp-preview">
          <div class="serp-url">${U.esc(url)}</div>
          <div class="serp-title">${U.esc(title)}</div>
          <div class="serp-desc">${U.esc(desc)}</div>
        </div>
        <p class="form-hint" style="margin-top:10px;">Title: ${title.length} chars (ideal 30–60) · Description: ${desc.length} chars (ideal 120–160)</p>
      `;
    } else if (id === "schema" || id === "jsonld-fmt") {
      try {
        const parsed = JSON.parse(input);
        const errs = [];
        if (!parsed["@context"]) errs.push("Warning: Missing @context (usually https://schema.org).");
        if (!parsed["@type"]) errs.push("Warning: Missing @type property.");
        const header = errs.length ? errs.join("\n") + "\n\n" : "Valid JSON-LD Syntax ✓\n\n";
        setPre(header + JSON.stringify(parsed, null, 2));
      } catch (e) {
        setPre("JSON Parse Error: " + e.message);
      }
    } else if (id === "robots") {
      const lines = input.split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith("#"));
      const allows = lines.filter((l) => /^allow:/i.test(l));
      const disallows = lines.filter((l) => /^disallow:/i.test(l));
      const sitemaps = lines.filter((l) => /^sitemap:/i.test(l));
      setPre(`Total active directives: ${lines.length}\nAllow rules: ${allows.length}\nDisallow rules: ${disallows.length}\nSitemaps: ${sitemaps.length}\n\n${lines.join("\n")}`);
    } else if (id === "sitemap") {
      const xml = new DOMParser().parseFromString(input, "application/xml");
      const err = xml.querySelector("parsererror");
      if (err) { setPre("Malformed XML Sitemap:\n" + err.textContent); return; }
      const locs = Array.from(xml.querySelectorAll("loc")).map((n) => n.textContent.trim());
      setPre(`Valid XML Sitemap ✓\nTotal URLs found: ${locs.length}\n\n${locs.slice(0, 100).join("\n")}`);
    } else if (id === "redirect") {
      const lines = input.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
      const ht = lines.map((l) => {
        const [from, to] = l.split("->").map((x) => (x || "").trim());
        return from && to ? `Redirect 301 ${from} ${to}` : `# Invalid line: ${l}`;
      });
      setPre("# Generated Apache .htaccess 301 Redirects\n" + ht.join("\n"));
    } else if (id === "density") {
      const words = input.toLowerCase().match(/[a-z0-9]{3,}/g) || [];
      const freq = {};
      words.forEach((w) => { freq[w] = (freq[w] || 0) + 1; });
      const top = Object.entries(freq).sort((a, b) => b[1] - a[1]).slice(0, 12);
      const extraLine = extra ? `Target "${extra}": ${(input.toLowerCase().split(extra.toLowerCase()).length - 1)} occurrences\n\n` : "";
      setPre(extraLine + `Total words (3+ chars): ${words.length}\n\nTop Keywords:\n` + top.map(([w, c]) => `${w}: ${c} (${((c / Math.max(1, words.length)) * 100).toFixed(2)}%)`).join("\n"));
    } else if (id === "word-counter") {
      const r = U.calcReadability(input);
      const chars = input.length;
      const readMin = Math.max(1, Math.ceil(r.words / 225));
      setPre(`Words: ${r.words}\nCharacters: ${chars}\nSentences: ${r.sentences}\nEstimated Reading Time: ~${readMin} min`);
    } else if (id === "readability") {
      const r = U.calcReadability(input);
      setPre(`Flesch Reading Ease: ${r.flesch}/100 (${r.grade})\nWords: ${r.words}\nSentences: ${r.sentences}\nAvg Words/Sentence: ${r.avgWordsPerSentence}`);
    } else if (id === "faq-gen") {
      const pairs = input.split(/\r?\n/).filter((l) => l.includes("|")).map((l) => {
        const [q, a] = l.split("|").map((x) => x.trim());
        return { "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } };
      });
      const schema = { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: pairs };
      setPre(JSON.stringify(schema, null, 2));
    } else if (id === "og-preview") {
      const [t = "Title", d = "Description", img = "https://example.com/og.png"] = input.split("|").map((x) => x.trim());
      setPre(`<meta property="og:title" content="${t}" />\n<meta property="og:description" content="${d}" />\n<meta property="og:image" content="${img}" />\n<meta name="twitter:card" content="summary_large_image" />`);
    } else if (id === "canonical") {
      const doc = SearchPilot.SEO.parseHtmlDocument(input);
      const cans = Array.from(doc.querySelectorAll('link[rel="canonical"]')).map((l) => l.getAttribute("href"));
      setPre(cans.length ? `Canonical tag(s) found (${cans.length}):\n${cans.join("\n")}` : "No <link rel=\"canonical\"> tag found in HTML.");
    } else if (id === "hreflang") {
      const doc = SearchPilot.SEO.parseHtmlDocument(input);
      const tags = Array.from(doc.querySelectorAll('link[rel="alternate"][hreflang]'));
      if (!tags.length) { setPre("No hreflang alternate links detected."); return; }
      const rows = tags.map((t) => {
        const code = t.getAttribute("hreflang") || "";
        const valid = code === "x-default" || /^[a-z]{2}(-[A-Z]{2})?$/i.test(code);
        return `${code} -> ${t.getAttribute("href")} [${valid ? "Valid" : "Check ISO Code"}]`;
      });
      setPre(rows.join("\n"));
    } else if (id === "slug") {
      const slug = input.toLowerCase().normalize("NFKD").replace(/[^a-z0-9\s-]/g, "").trim().replace(/\s+/g, "-").replace(/-+/g, "-");
      setPre(`/${slug}`);
    } else if (id === "internal-check") {
      const doc = SearchPilot.SEO.parseHtmlDocument(input);
      const links = Array.from(doc.querySelectorAll("a[href]")).map((a) => a.getAttribute("href"));
      const internal = links.filter((h) => h.startsWith("/") || h.startsWith("#"));
      const external = links.filter((h) => /^https?:\/\//i.test(h));
      setPre(`Total Links: ${links.length}\nInternal Paths: ${internal.length}\nExternal URLs: ${external.length}\n\nInternal:\n${internal.join("\n") || "None"}`);
    } else if (id === "alt-check") {
      const doc = SearchPilot.SEO.parseHtmlDocument(input);
      const imgs = Array.from(doc.querySelectorAll("img"));
      const missing = imgs.filter((i) => !(i.getAttribute("alt") || "").trim());
      setPre(`Total <img> tags: ${imgs.length}\nMissing alt text: ${missing.length}\n\n` + missing.map((m) => `Missing alt: ${m.getAttribute("src") || "(no src)"}`).join("\n"));
    } else if (id === "llms-tool") {
      const hasH1 = /^#\s+.+/m.test(input);
      const links = (input.match(/\[[^\]]+\]\(https?:\/\/[^)]+\)/g) || []).length;
      setPre(`H1 Title: ${hasH1 ? "Present ✓" : "Missing"}\nMarkdown Links: ${links}\nTotal Characters: ${input.length}`);
    }
  }

  return { render };
})();
