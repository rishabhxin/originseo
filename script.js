    /* ==========================================================================
       1. STORAGE SERVICE (100% CLEAN-SLATE INITIALIZATION)
       ========================================================================== */
    const StorageService = (() => {
      const KEY = 'vantageseo_clean_slate_v1';

      function getEmptyState() {
        return {
          activeDomain: '',
          dateRange: '28d',
          theme: 'light',
          websites: [],
          searchMetrics: [],
          keywords: [],
          backlinks: [],
          auditHistory: [],
          aeoData: { score: null, criteria: [], lastAnalyzed: null },
          questions: [],
          geoChecks: [],
          geoEntity: { score: null, lastAnalyzed: null },
          activityLog: []
        };
      }

      function load() {
        try {
          const raw = localStorage.getItem(KEY);
          if (!raw) return getEmptyState();
          return { ...getEmptyState(), ...JSON.parse(raw) };
        } catch (err) {
          console.error('Storage load error:', err);
          return getEmptyState();
        }
      }

      function save(state) {
        try {
          localStorage.setItem(KEY, JSON.stringify(state));
        } catch (err) {
          console.error('Storage save error:', err);
        }
      }

      function reset() {
        localStorage.removeItem(KEY);
        return getEmptyState();
      }

      return { load, save, reset, getEmptyState };
    })();

    /* ==========================================================================
       2. UI UTILITIES (Escaping, Toast, Charts, CSV Parse/Export)
       ========================================================================== */
    const UI = (() => {
      const charts = {};

      function escapeHtml(str) {
        if (str === null || str === undefined) return '';
        return String(str)
          .replace(/&/g, '&amp;').replace(/</g, '&lt;')
          .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
      }

      function normalizeDomain(input) {
        if (!input) return '';
        return input.trim().toLowerCase()
          .replace(/^https?:\/\//, '').replace(/^www\./, '')
          .split('/')[0].split('?')[0];
      }

      function toast(message, type = 'info') {
        const container = document.getElementById('toastContainer');
        if (!container) return;
        const el = document.createElement('div');
        el.className = `toast ${type}`;
        const icon = type === 'success' ? 'check-circle-2' : type === 'warning' ? 'alert-triangle' : type === 'danger' ? 'x-circle' : 'info';
        el.innerHTML = `<i data-lucide="${icon}" style="width:16px;height:16px;flex-shrink:0;"></i><span>${escapeHtml(message)}</span>`;
        container.appendChild(el);
        if (window.lucide) lucide.createIcons({ nodes: [el] });
        setTimeout(() => el.remove(), 3200);
      }

      function destroyAllCharts() {
        Object.keys(charts).forEach((id) => {
          if (charts[id]) { charts[id].destroy(); delete charts[id]; }
        });
      }

      function createChart(canvasId, config) {
        const canvas = document.getElementById(canvasId);
        if (!canvas || !window.Chart) return null;
        if (charts[canvasId]) charts[canvasId].destroy();

        const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
        const gridColor = isDark ? 'rgba(148,163,184,0.12)' : 'rgba(15,23,42,0.06)';
        const textColor = isDark ? '#94a3b8' : '#64748b';

        const options = {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { labels: { color: textColor, font: { family: 'Inter', size: 11 } } },
            ...(config.options?.plugins || {})
          },
          ...(config.options || {})
        };

        if (config.options?.scales) {
          options.scales = Object.fromEntries(
            Object.entries(config.options.scales).map(([k, v]) => [
              k,
              {
                ...v,
                ticks: { color: textColor, font: { family: 'Inter', size: 11 }, ...(v.ticks || {}) },
                grid: { color: gridColor, ...(v.grid || {}) }
              }
            ])
          );
        }

        charts[canvasId] = new Chart(canvas, { type: config.type, data: config.data, options });
        return charts[canvasId];
      }

      function exportCSV(filename, headers, rows) {
        const lines = [
          headers.map((h) => `"${String(h).replace(/"/g, '""')}"`).join(','),
          ...rows.map((r) => r.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(','))
        ];
        const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url; a.download = filename;
        document.body.appendChild(a); a.click(); document.body.removeChild(a);
        URL.revokeObjectURL(url);
        toast(`Exported ${filename}`, 'success');
      }

      function parseCSV(text) {
        const lines = text.trim().split(/\r?\n/).filter(Boolean);
        if (lines.length < 2) return [];
        const headers = lines[0].split(',').map((h) => h.replace(/^"|"$/g, '').trim().toLowerCase());
        return lines.slice(1).map((line) => {
          const cols = line.split(',').map((c) => c.replace(/^"|"$/g, '').trim());
          const obj = {};
          headers.forEach((h, i) => { obj[h] = cols[i] ?? ''; });
          return obj;
        });
      }

      function getGreeting() {
        const hr = new Date().getHours();
        if (hr < 12) return 'Good morning, welcome back.';
        if (hr < 17) return 'Good afternoon, welcome back.';
        return 'Good evening, welcome back.';
      }

      return { escapeHtml, normalizeDomain, toast, destroyAllCharts, createChart, exportCSV, parseCSV, getGreeting };
    })();

    /* ==========================================================================
       3. VIEW RENDERERS & CONTROLLERS
       ========================================================================== */
    const Views = (() => {
      // Transient in-memory editor buffers (all start completely blank)
      const buffers = {
        auditUrl: '', auditHtml: '', auditFilter: 'ALL', auditRunning: false, auditProgress: 0, auditStep: '',
        onPageUrl: '', onPageKw: '', onPageHtml: '',
        aeoHtml: '',
        geoRobots: '', geoLlms: '', geoEntityHtml: '',
        toolMetaHtml: '', toolSchemaJson: '', toolRobotsTxt: '', toolSitemapXml: ''
      };

      const kwFilter = { tab: 'all', search: '', intent: 'ALL', maxKd: 100, minVol: 0, country: 'ALL', sortBy: 'volume', sortDir: 'desc' };
      const blFilter = { search: '', type: 'ALL' };

      /* ------------------------------------------------------------------------
         3.1 OVERVIEW DASHBOARD
         ------------------------------------------------------------------------ */
      function filterMetricsByRange(metrics, range) {
        if (range === 'all') return metrics;
        const days = range === '7d' ? 7 : range === '28d' ? 28 : 90;
        const cutoff = new Date();
        cutoff.setDate(cutoff.getDate() - days);
        return metrics.filter((m) => new Date(m.date) >= cutoff);
      }

      function renderOverview(app) {
        const activeDomain = app.state.activeDomain;
        const metrics = filterMetricsByRange(app.state.searchMetrics, app.state.dateRange)
          .sort((a, b) => new Date(a.date) - new Date(b.date));

        const totalClicks = metrics.length ? metrics.reduce((s, m) => s + Number(m.clicks || 0), 0) : null;
        const totalImpr = metrics.length ? metrics.reduce((s, m) => s + Number(m.impressions || 0), 0) : null;
        const avgPos = metrics.length ? (metrics.reduce((s, m) => s + Number(m.position || 0), 0) / metrics.length).toFixed(1) : null;
        const latestIndexed = metrics.length ? metrics[metrics.length - 1].indexedPages : null;

        const latestAudit = app.state.auditHistory[0] || null;
        const seoHealth = latestAudit ? latestAudit.score : null;

        const geoChecks = app.state.geoChecks;
        const aiVisScore = geoChecks.length
          ? Math.round((geoChecks.filter((g) => g.mentioned === 'Yes' || g.cited === 'Yes').length / geoChecks.length) * 100)
          : null;

        const criticalIssues = latestAudit ? latestAudit.issues.filter((i) => i.status === 'Error').slice(0, 3) : [];
        const savedKws = app.state.keywords.filter((k) => k.saved).slice(0, 3);

        return `
          <div class="page-header">
            <div class="page-title-group">
              <h1>${UI.getGreeting()}</h1>
              <p>${activeDomain ? `Monitoring <strong>${UI.escapeHtml(activeDomain)}</strong> across search engines and AI platforms.` : 'Add your website domain and log or analyze real data to populate your command center.'}</p>
            </div>
            <div class="page-actions">
              ${!activeDomain ? `
                <button type="button" class="btn btn-primary" data-open-modal="addDomainModal">
                  <i data-lucide="plus"></i><span>Add Website</span>
                </button>
              ` : ''}
              <button type="button" class="btn btn-secondary" data-open-modal="logMetricsModal">
                <i data-lucide="bar-chart-2"></i><span>Log Search Metrics</span>
              </button>
              <button type="button" class="btn btn-primary" data-nav="website-audit">
                <i data-lucide="shield-check"></i><span>Run Audit</span>
              </button>
            </div>
          </div>

          <!-- 6 KPI Cards -->
          <div class="grid-6">
            <div class="kpi-card">
              <div class="kpi-label">SEO Health Score</div>
              <div class="kpi-value">${seoHealth !== null ? `${seoHealth}/100` : '—'}</div>
              <div class="kpi-meta">${latestAudit ? 'From latest audit' : 'No audits yet'}</div>
            </div>
            <div class="kpi-card">
              <div class="kpi-label">Total Organic Clicks</div>
              <div class="kpi-value">${totalClicks !== null ? totalClicks.toLocaleString() : '—'}</div>
              <div class="kpi-meta">${metrics.length ? `${metrics.length} logged entries` : 'Log GSC data'}</div>
            </div>
            <div class="kpi-card">
              <div class="kpi-label">Total Impressions</div>
              <div class="kpi-value">${totalImpr !== null ? totalImpr.toLocaleString() : '—'}</div>
              <div class="kpi-meta">${metrics.length ? `${app.state.dateRange} range` : 'Log GSC data'}</div>
            </div>
            <div class="kpi-card">
              <div class="kpi-label">Average Position</div>
              <div class="kpi-value">${avgPos !== null ? `#${avgPos}` : '—'}</div>
              <div class="kpi-meta">${metrics.length ? 'Mean logged rank' : 'No rank data'}</div>
            </div>
            <div class="kpi-card">
              <div class="kpi-label">Indexed Pages</div>
              <div class="kpi-value">${latestIndexed !== null && latestIndexed !== '' ? Number(latestIndexed).toLocaleString() : '—'}</div>
              <div class="kpi-meta">${latestIndexed ? 'Latest snapshot' : 'Not logged'}</div>
            </div>
            <div class="kpi-card">
              <div class="kpi-label">AI Visibility Score</div>
              <div class="kpi-value">${aiVisScore !== null ? `${aiVisScore}%` : '—'}</div>
              <div class="kpi-meta">${geoChecks.length ? `${geoChecks.length} GEO checks` : 'No GEO checks'}</div>
            </div>
          </div>

          <!-- Primary Charts -->
          <div class="grid-2-1">
            <div class="card">
              <div class="card-header">
                <div>
                  <div class="card-title">Organic Clicks &amp; Impressions Over Time</div>
                  <div class="card-subtitle">Populates from logged Search Console entries</div>
                </div>
                <button type="button" class="btn btn-secondary btn-sm" data-open-modal="logMetricsModal">Log Metrics</button>
              </div>
              ${metrics.length ? `<div class="chart-box"><canvas id="ovTrafficChart"></canvas></div>` : `
                <div class="empty-state">
                  <div class="empty-state-icon"><i data-lucide="trending-up"></i></div>
                  <h3>No search performance data logged</h3>
                  <p>Log your Google Search Console clicks and impressions manually or import a CSV.</p>
                  <button type="button" class="btn btn-primary btn-sm" data-open-modal="logMetricsModal">Log First Entry</button>
                </div>
              `}
            </div>

            <div class="card">
              <div class="card-header">
                <div>
                  <div class="card-title">SEO vs AEO vs GEO Readiness</div>
                  <div class="card-subtitle">Computed from real module scores</div>
                </div>
              </div>
              ${(seoHealth !== null || app.state.aeoData.score !== null || aiVisScore !== null) ? `
                <div class="chart-box"><canvas id="ovRadarChart"></canvas></div>
              ` : `
                <div class="empty-state">
                  <div class="empty-state-icon"><i data-lucide="radar"></i></div>
                  <h3>No readiness scores yet</h3>
                  <p>Run a Website Audit, AEO Analyzer, or GEO check to compare pillar scores.</p>
                </div>
              `}
            </div>
          </div>

          <!-- Secondary Charts -->
          <div class="grid-2">
            <div class="card">
              <div class="card-header">
                <div class="card-title">Keyword Difficulty Distribution</div>
                <button type="button" class="link-btn" data-nav="keyword-research">View All →</button>
              </div>
              ${app.state.keywords.length ? `<div class="chart-box-sm"><canvas id="ovKwChart"></canvas></div>` : `
                <div class="empty-state">
                  <div class="empty-state-icon"><i data-lucide="key"></i></div>
                  <h3>No keywords added</h3>
                  <p>Add keywords or import a CSV to visualize difficulty tiers.</p>
                  <button type="button" class="btn btn-secondary btn-sm" data-nav="keyword-research">Go to Keywords</button>
                </div>
              `}
            </div>

            <div class="card">
              <div class="card-header">
                <div class="card-title">Technical Audit Issue Breakdown</div>
                <button type="button" class="link-btn" data-nav="website-audit">View All →</button>
              </div>
              ${latestAudit ? `<div class="chart-box-sm"><canvas id="ovAuditChart"></canvas></div>` : `
                <div class="empty-state">
                  <div class="empty-state-icon"><i data-lucide="shield-alert"></i></div>
                  <h3>No audits completed</h3>
                  <p>Paste or upload a page's HTML in Website Audit to see Errors, Warnings, and Passed checks.</p>
                  <button type="button" class="btn btn-secondary btn-sm" data-nav="website-audit">Run First Audit</button>
                </div>
              `}
            </div>
          </div>

          <!-- 5 Summary Panels -->
          <div class="grid-3">
            <div class="card">
              <div class="card-header">
                <div class="card-title">Critical SEO Issues</div>
                <button type="button" class="link-btn" data-nav="website-audit">View All →</button>
              </div>
              ${criticalIssues.length ? `
                <div class="compact-list">
                  ${criticalIssues.map((i) => `
                    <div class="compact-item">
                      <div>
                        <div class="compact-item-title">${UI.escapeHtml(i.name)}</div>
                        <div class="compact-item-desc">${UI.escapeHtml(i.desc)}</div>
                      </div>
                      <span class="badge badge-danger">Error</span>
                    </div>
                  `).join('')}
                </div>
              ` : `<p class="text-sm text-muted">No critical issues recorded. Run a technical audit to inspect your HTML.</p>`}
            </div>

            <div class="card">
              <div class="card-header">
                <div class="card-title">Saved Keywords</div>
                <button type="button" class="link-btn" data-nav="keyword-research">View All →</button>
              </div>
              ${savedKws.length ? `
                <div class="compact-list">
                  ${savedKws.map((k) => `
                    <div class="compact-item">
                      <div>
                        <div class="compact-item-title">${UI.escapeHtml(k.keyword)}</div>
                        <div class="compact-item-desc">Vol: ${Number(k.volume).toLocaleString()} · KD: ${k.kd}</div>
                      </div>
                      <span class="badge badge-neutral">${UI.escapeHtml(k.intent)}</span>
                    </div>
                  `).join('')}
                </div>
              ` : `<p class="text-sm text-muted">No saved keywords yet. Add and bookmark target keywords.</p>`}
            </div>

            <div class="card">
              <div class="card-header">
                <div class="card-title">Recent Audits</div>
                <button type="button" class="link-btn" data-nav="website-audit">View All →</button>
              </div>
              ${app.state.auditHistory.length ? `
                <div class="compact-list">
                  ${app.state.auditHistory.slice(0, 3).map((a) => `
                    <div class="compact-item">
                      <div>
                        <div class="compact-item-title">${UI.escapeHtml(a.url)}</div>
                        <div class="compact-item-desc">${UI.escapeHtml(a.date)} · Score ${a.score}/100</div>
                      </div>
                      <span class="badge badge-danger">${a.errors} err</span>
                    </div>
                  `).join('')}
                </div>
              ` : `<p class="text-sm text-muted">No audit history yet.</p>`}
            </div>
          </div>

          <div class="grid-2">
            <div class="card">
              <div class="card-header">
                <div class="card-title">AEO Checklist Status</div>
                <button type="button" class="link-btn" data-nav="aeo-analyzer">View All →</button>
              </div>
              ${app.state.aeoData.score !== null ? `
                <div class="compact-item">
                  <div>
                    <div class="compact-item-title">Answer Readiness Score: ${app.state.aeoData.score}/100</div>
                    <div class="compact-item-desc">Last analyzed: ${UI.escapeHtml(app.state.aeoData.lastAnalyzed)} · ${app.state.questions.length} tracked question(s)</div>
                  </div>
                  <span class="badge badge-info">Analyzed</span>
                </div>
              ` : `<p class="text-sm text-muted">Not yet analyzed. Paste page HTML in the Answer &amp; FAQ Analyzer.</p>`}
            </div>

            <div class="card">
              <div class="card-header">
                <div class="card-title">GEO Recommendations</div>
                <button type="button" class="link-btn" data-nav="geo-visibility">View All →</button>
              </div>
              ${geoChecks.length ? `
                <div class="compact-item">
                  <div>
                    <div class="compact-item-title">${geoChecks.length} AI Visibility Check(s) Logged</div>
                    <div class="compact-item-desc">Entity Score: ${app.state.geoEntity.score !== null ? `${app.state.geoEntity.score}/100` : 'Not analyzed'}</div>
                  </div>
                  <span class="badge badge-success">${aiVisScore}% Vis</span>
                </div>
              ` : `<p class="text-sm text-muted">No GEO checks logged yet. Track mentions across AI engines or validate robots.txt &amp; llms.txt.</p>`}
            </div>
          </div>
        `;
      }

      function bindOverview(app) {
        const metrics = filterMetricsByRange(app.state.searchMetrics, app.state.dateRange)
          .sort((a, b) => new Date(a.date) - new Date(b.date));

        if (metrics.length) {
          UI.createChart('ovTrafficChart', {
            type: 'line',
            data: {
              labels: metrics.map((m) => m.date),
              datasets: [
                { label: 'Organic Clicks', data: metrics.map((m) => m.clicks), borderColor: '#4f46e5', backgroundColor: 'rgba(79,70,229,0.1)', fill: true, tension: 0.3, yAxisID: 'y' },
                { label: 'Impressions', data: metrics.map((m) => m.impressions), borderColor: '#0284c7', borderDash: [4, 4], tension: 0.3, yAxisID: 'y1' }
              ]
            },
            options: {
              scales: {
                y: { type: 'linear', position: 'left', beginAtZero: true },
                y1: { type: 'linear', position: 'right', beginAtZero: true, grid: { drawOnChartArea: false } }
              }
            }
          });
        }

        const latestAudit = app.state.auditHistory[0] || null;
        const geoChecks = app.state.geoChecks;
        const aiVisScore = geoChecks.length
          ? Math.round((geoChecks.filter((g) => g.mentioned === 'Yes' || g.cited === 'Yes').length / geoChecks.length) * 100)
          : 0;

        if (latestAudit || app.state.aeoData.score !== null || geoChecks.length) {
          UI.createChart('ovRadarChart', {
            type: 'radar',
            data: {
              labels: ['Technical SEO', 'AEO Readiness', 'GEO AI Visibility', 'Entity Clarity'],
              datasets: [{
                label: 'Current Scores',
                data: [
                  latestAudit ? latestAudit.score : 0,
                  app.state.aeoData.score ?? 0,
                  aiVisScore,
                  app.state.geoEntity.score ?? 0
                ],
                borderColor: '#4f46e5',
                backgroundColor: 'rgba(79,70,229,0.16)'
              }]
            },
            options: { scales: { r: { suggestedMin: 0, suggestedMax: 100, ticks: { display: false } } } }
          });
        }

        if (app.state.keywords.length) {
          const easy = app.state.keywords.filter((k) => k.kd <= 30).length;
          const mod = app.state.keywords.filter((k) => k.kd > 30 && k.kd <= 60).length;
          const hard = app.state.keywords.filter((k) => k.kd > 60).length;
          UI.createChart('ovKwChart', {
            type: 'bar',
            data: {
              labels: ['Easy (0–30)', 'Moderate (31–60)', 'Hard (61–100)'],
              datasets: [{ label: 'Keywords', data: [easy, mod, hard], backgroundColor: ['#059669', '#d97706', '#dc2626'], borderRadius: 6 }]
            },
            options: { plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true, ticks: { stepSize: 1 } } } }
          });
        }

        if (latestAudit) {
          UI.createChart('ovAuditChart', {
            type: 'doughnut',
            data: {
              labels: ['Passed', 'Warnings', 'Errors'],
              datasets: [{ data: [latestAudit.passed, latestAudit.warnings, latestAudit.errors], backgroundColor: ['#059669', '#d97706', '#dc2626'], borderWidth: 0 }]
            },
            options: { cutout: '65%' }
          });
        }
      }

      /* ------------------------------------------------------------------------
         3.2 KEYWORD RESEARCH (BLANK WORKSPACE)
         ------------------------------------------------------------------------ */
      function renderKeywordResearch(app) {
        const list = kwFilter.tab === 'saved' ? app.state.keywords.filter((k) => k.saved) : app.state.keywords;
        const countries = [...new Set(app.state.keywords.map((k) => k.country).filter(Boolean))];

        const filtered = list
          .filter((k) => {
            if (kwFilter.search && !k.keyword.toLowerCase().includes(kwFilter.search.toLowerCase())) return false;
            if (kwFilter.intent !== 'ALL' && k.intent !== kwFilter.intent) return false;
            if (kwFilter.country !== 'ALL' && k.country !== kwFilter.country) return false;
            if (Number(k.kd) > kwFilter.maxKd) return false;
            if (Number(k.volume) < kwFilter.minVol) return false;
            return true;
          })
          .sort((a, b) => {
            const va = a[kwFilter.sortBy];
            const vb = b[kwFilter.sortBy];
            if (typeof va === 'string') return kwFilter.sortDir === 'asc' ? va.localeCompare(vb) : vb.localeCompare(va);
            return kwFilter.sortDir === 'asc' ? Number(va) - Number(vb) : Number(vb) - Number(va);
          });

        return `
          <div class="page-header">
            <div class="page-title-group">
              <h1>Keyword Research</h1>
              <p>Manage your real target keywords via manual entry or CSV import.</p>
            </div>
            <div class="page-actions">
              <label class="btn btn-secondary" style="cursor:pointer;">
                <i data-lucide="upload"></i><span>Import CSV</span>
                <input type="file" id="kwCsvUpload" accept=".csv" class="hidden" />
              </label>
              <button type="button" id="kwExportCsvBtn" class="btn btn-secondary" ${filtered.length ? '' : 'disabled'}>
                <i data-lucide="download"></i><span>Export CSV</span>
              </button>
              <button type="button" class="btn btn-primary" data-open-modal="addKeywordModal">
                <i data-lucide="plus"></i><span>Add Keyword</span>
              </button>
            </div>
          </div>

          <div class="tabs">
            <button type="button" class="tab-btn ${kwFilter.tab === 'all' ? 'active' : ''}" data-kw-tab="all">All Keywords (${app.state.keywords.length})</button>
            <button type="button" class="tab-btn ${kwFilter.tab === 'saved' ? 'active' : ''}" data-kw-tab="saved">Saved Keywords (${app.state.keywords.filter((k) => k.saved).length})</button>
          </div>

          ${app.state.keywords.length === 0 ? `
            <div class="card">
              <div class="empty-state">
                <div class="empty-state-icon"><i data-lucide="search"></i></div>
                <h3>Your keyword workspace is empty</h3>
                <p>Add your first keyword manually or import a CSV file with columns: <code>keyword,volume,kd,intent,cpc,competition,country</code>.</p>
                <div class="input-bar">
                  <button type="button" class="btn btn-primary" data-open-modal="addKeywordModal">Add Keyword</button>
                </div>
              </div>
            </div>
          ` : `
            <div class="card mb-4" style="padding:14px 16px;">
              <div class="input-bar">
                <input type="text" id="kwSearchInput" class="form-control" style="width:200px;" value="${UI.escapeHtml(kwFilter.search)}" placeholder="Search keywords..." />
                <select id="kwIntentFilter" class="form-control" style="width:155px;">
                  <option value="ALL" ${kwFilter.intent === 'ALL' ? 'selected' : ''}>All Intents</option>
                  <option value="Informational" ${kwFilter.intent === 'Informational' ? 'selected' : ''}>Informational</option>
                  <option value="Commercial" ${kwFilter.intent === 'Commercial' ? 'selected' : ''}>Commercial</option>
                  <option value="Transactional" ${kwFilter.intent === 'Transactional' ? 'selected' : ''}>Transactional</option>
                  <option value="Navigational" ${kwFilter.intent === 'Navigational' ? 'selected' : ''}>Navigational</option>
                </select>
                <select id="kwKdFilter" class="form-control" style="width:155px;">
                  <option value="100" ${kwFilter.maxKd === 100 ? 'selected' : ''}>KD: Any</option>
                  <option value="30" ${kwFilter.maxKd === 30 ? 'selected' : ''}>KD ≤ 30</option>
                  <option value="50" ${kwFilter.maxKd === 50 ? 'selected' : ''}>KD ≤ 50</option>
                  <option value="70" ${kwFilter.maxKd === 70 ? 'selected' : ''}>KD ≤ 70</option>
                </select>
                <select id="kwVolFilter" class="form-control" style="width:145px;">
                  <option value="0" ${kwFilter.minVol === 0 ? 'selected' : ''}>Vol: Any</option>
                  <option value="500" ${kwFilter.minVol === 500 ? 'selected' : ''}>Vol ≥ 500</option>
                  <option value="2000" ${kwFilter.minVol === 2000 ? 'selected' : ''}>Vol ≥ 2,000</option>
                </select>
                <select id="kwCountryFilter" class="form-control" style="width:130px;">
                  <option value="ALL" ${kwFilter.country === 'ALL' ? 'selected' : ''}>All Countries</option>
                  ${countries.map((c) => `<option value="${UI.escapeHtml(c)}" ${kwFilter.country === c ? 'selected' : ''}>${UI.escapeHtml(c)}</option>`).join('')}
                </select>
              </div>
            </div>

            <div class="card" style="padding:0;">
              <div class="table-wrap" style="border:none;">
                <table>
                  <thead>
                    <tr>
                      <th class="sortable" data-kw-sort="keyword">Keyword</th>
                      <th class="sortable" data-kw-sort="volume">Volume</th>
                      <th class="sortable" data-kw-sort="kd">KD %</th>
                      <th class="sortable" data-kw-sort="intent">Intent</th>
                      <th class="sortable" data-kw-sort="cpc">CPC</th>
                      <th>Competition</th>
                      <th>Country</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${filtered.length === 0 ? `<tr><td colspan="8" style="text-align:center;padding:24px;color:var(--text-muted);">No keywords match your filters.</td></tr>` : filtered.map((k) => `
                      <tr>
                        <td><strong>${UI.escapeHtml(k.keyword)}</strong></td>
                        <td>${Number(k.volume).toLocaleString()}</td>
                        <td><span class="badge ${k.kd <= 30 ? 'badge-success' : k.kd <= 60 ? 'badge-warning' : 'badge-danger'}">${k.kd}</span></td>
                        <td><span class="badge badge-neutral">${UI.escapeHtml(k.intent)}</span></td>
                        <td>$${Number(k.cpc || 0).toFixed(2)}</td>
                        <td>${UI.escapeHtml(k.competition)}</td>
                        <td>${UI.escapeHtml(k.country)}</td>
                        <td style="display:flex;gap:6px;">
                          <button type="button" class="btn ${k.saved ? 'btn-primary' : 'btn-secondary'} btn-sm" data-kw-toggle="${k.id}">${k.saved ? 'Saved' : 'Save'}</button>
                          <button type="button" class="btn btn-ghost btn-sm" data-kw-delete="${k.id}" title="Delete"><i data-lucide="trash-2"></i></button>
                        </td>
                      </tr>
                    `).join('')}
                  </tbody>
                </table>
              </div>
            </div>
          `}
        `;
      }

      function bindKeywordResearch(app) {
        document.querySelectorAll('[data-kw-tab]').forEach((b) => b.addEventListener('click', () => {
          kwFilter.tab = b.getAttribute('data-kw-tab');
          app.renderCurrentRoute();
        }));

        const bindVal = (id, prop, isNum = false) => {
          const el = document.getElementById(id);
          if (!el) return;
          el.addEventListener(el.tagName === 'INPUT' ? 'input' : 'change', (e) => {
            kwFilter[prop] = isNum ? Number(e.target.value) : e.target.value;
            app.renderCurrentRoute();
            if (el.tagName === 'INPUT') {
              const ref = document.getElementById(id);
              if (ref) { ref.focus(); ref.setSelectionRange(ref.value.length, ref.value.length); }
            }
          });
        };
        bindVal('kwSearchInput', 'search');
        bindVal('kwIntentFilter', 'intent');
        bindVal('kwKdFilter', 'maxKd', true);
        bindVal('kwVolFilter', 'minVol', true);
        bindVal('kwCountryFilter', 'country');

        document.querySelectorAll('[data-kw-sort]').forEach((th) => th.addEventListener('click', () => {
          const f = th.getAttribute('data-kw-sort');
          kwFilter.sortDir = kwFilter.sortBy === f && kwFilter.sortDir === 'desc' ? 'asc' : 'desc';
          kwFilter.sortBy = f;
          app.renderCurrentRoute();
        }));

        document.querySelectorAll('[data-kw-toggle]').forEach((btn) => btn.addEventListener('click', () => {
          const id = btn.getAttribute('data-kw-toggle');
          const item = app.state.keywords.find((k) => k.id === id);
          if (item) { item.saved = !item.saved; app.saveState(); app.renderCurrentRoute(); }
        }));

        document.querySelectorAll('[data-kw-delete]').forEach((btn) => btn.addEventListener('click', () => {
          const id = btn.getAttribute('data-kw-delete');
          app.state.keywords = app.state.keywords.filter((k) => k.id !== id);
          app.saveState();
          UI.toast('Keyword removed', 'info');
          app.renderCurrentRoute();
        }));

        const csvInput = document.getElementById('kwCsvUpload');
        if (csvInput) {
          csvInput.addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (!file) return;
            const reader = new FileReader();
            reader.onload = () => {
              const rows = UI.parseCSV(reader.result);
              let added = 0;
              rows.forEach((r) => {
                if (!r.keyword) return;
                app.state.keywords.unshift({
                  id: `kw-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                  keyword: r.keyword,
                  volume: Number(r.volume) || 0,
                  kd: Math.min(100, Math.max(0, Number(r.kd) || 0)),
                  intent: r.intent || 'Informational',
                  cpc: Number(r.cpc) || 0,
                  competition: r.competition || 'Medium',
                  country: r.country || 'US',
                  saved: false
                });
                added++;
              });
              app.logActivity(`Imported ${added} keywords from CSV`);
              app.saveState();
              app.renderCurrentRoute();
              UI.toast(`Imported ${added} keywords`, 'success');
            };
            reader.readAsText(file);
          });
        }

        const exportBtn = document.getElementById('kwExportCsvBtn');
        if (exportBtn) {
          exportBtn.addEventListener('click', () => {
            UI.exportCSV('vantageseo-keywords.csv', ['Keyword', 'Volume', 'KD', 'Intent', 'CPC', 'Competition', 'Country', 'Saved'],
              app.state.keywords.map((k) => [k.keyword, k.volume, k.kd, k.intent, k.cpc, k.competition, k.country, k.saved]));
          });
        }
      }

      /* ------------------------------------------------------------------------
         3.3 WEBSITE AUDIT (REAL CLIENT-SIDE HTML AUDITOR)
         ------------------------------------------------------------------------ */
      function runRealDomAudit(pageUrl, htmlStr) {
        const parser = new DOMParser();
        const doc = parser.parseFromString(htmlStr, 'text/html');
        const url = pageUrl.trim() || 'Pasted HTML Document';
        const checks = [];

        // 1. HTTPS Check
        if (pageUrl.trim()) {
          const isHttps = pageUrl.trim().toLowerCase().startsWith('https://');
          checks.push({
            status: isHttps ? 'Passed' : 'Error',
            category: 'Technical SEO',
            name: isHttps ? 'HTTPS Protocol Verified' : 'Non-HTTPS URL',
            desc: isHttps ? 'Page URL uses secure HTTPS protocol.' : 'URL does not start with https://.',
            url,
            fix: isHttps ? 'No action required.' : 'Serve all pages over HTTPS with a valid TLS certificate.'
          });
        }

        // 2. Title Tag
        const title = doc.querySelector('title')?.textContent?.trim() || '';
        if (!title) {
          checks.push({ status: 'Error', category: 'Content', name: 'Missing <title> Tag', desc: 'Document has no <title> element.', url, fix: 'Add a unique 50–60 character <title> tag in <head>.' });
        } else if (title.length < 25 || title.length > 65) {
          checks.push({ status: 'Warning', category: 'Content', name: 'Suboptimal Title Length', desc: `Title is ${title.length} characters ("${title.slice(0, 60)}").`, url, fix: 'Keep page titles between 30 and 60 characters.' });
        } else {
          checks.push({ status: 'Passed', category: 'Content', name: 'Optimal Page Title', desc: `Title length is ${title.length} characters.`, url, fix: 'No action required.' });
        }

        // 3. Meta Description
        const desc = doc.querySelector('meta[name="description"]')?.getAttribute('content')?.trim() || '';
        if (!desc) {
          checks.push({ status: 'Error', category: 'Content', name: 'Missing Meta Description', desc: 'No <meta name="description"> found.', url, fix: 'Add a 120–155 character meta description.' });
        } else if (desc.length < 70 || desc.length > 165) {
          checks.push({ status: 'Warning', category: 'Content', name: 'Meta Description Length', desc: `Meta description is ${desc.length} characters.`, url, fix: 'Adjust to 120–155 characters for optimal SERP display.' });
        } else {
          checks.push({ status: 'Passed', category: 'Content', name: 'Meta Description Optimal', desc: `Length: ${desc.length} characters.`, url, fix: 'No action required.' });
        }

        // 4. H1 Presence & Count
        const h1s = [...doc.querySelectorAll('h1')];
        if (h1s.length === 0) {
          checks.push({ status: 'Error', category: 'Technical SEO', name: 'Missing H1 Tag', desc: 'No <h1> element found in document.', url, fix: 'Add one descriptive <h1> heading.' });
        } else if (h1s.length > 1) {
          checks.push({ status: 'Warning', category: 'Technical SEO', name: 'Multiple H1 Tags', desc: `Detected ${h1s.length} <h1> elements.`, url, fix: 'Use a single primary <h1> and demote others to <h2>.' });
        } else {
          checks.push({ status: 'Passed', category: 'Technical SEO', name: 'Single H1 Heading Validated', desc: `H1: "${h1s[0].textContent.trim().slice(0, 60)}"`, url, fix: 'No action required.' });
        }

        // 5. Heading Hierarchy Jumps & Empty Headings
        const allHeadings = [...doc.querySelectorAll('h1,h2,h3,h4,h5,h6')];
        let hasJump = false;
        for (let i = 1; i < allHeadings.length; i++) {
          const prev = Number(allHeadings[i - 1].tagName[1]);
          const curr = Number(allHeadings[i].tagName[1]);
          if (curr - prev > 1) { hasJump = true; break; }
        }
        checks.push({
          status: hasJump ? 'Warning' : 'Passed',
          category: 'Technical SEO',
          name: hasJump ? 'Skipped Heading Level Detected' : 'Clean Heading Hierarchy',
          desc: hasJump ? 'Heading levels jump (e.g., H1 directly to H3).' : `Checked ${allHeadings.length} heading(s) in sequential order.`,
          url,
          fix: hasJump ? 'Maintain sequential heading order (H1 → H2 → H3).' : 'No action required.'
        });

        const emptyH = allHeadings.filter((h) => !h.textContent.trim());
        if (emptyH.length) {
          checks.push({ status: 'Warning', category: 'Content', name: 'Empty Heading Tags', desc: `${emptyH.length} empty heading element(s) found.`, url, fix: 'Remove empty heading tags or insert text.' });
        }

        // 6. Canonical & Robots Meta
        const canonical = doc.querySelector('link[rel="canonical"]')?.getAttribute('href')?.trim() || '';
        checks.push({
          status: canonical ? 'Passed' : 'Warning',
          category: 'Technical SEO',
          name: canonical ? 'Canonical URL Present' : 'Missing Canonical Tag',
          desc: canonical ? `Points to ${canonical}` : 'No <link rel="canonical"> found.',
          url,
          fix: canonical ? 'No action required.' : 'Add a self-referencing canonical URL.'
        });

        const robotsMeta = doc.querySelector('meta[name="robots"]')?.getAttribute('content')?.trim() || '';
        const isNoindex = /noindex/i.test(robotsMeta);
        checks.push({
          status: isNoindex ? 'Warning' : 'Passed',
          category: 'Technical SEO',
          name: isNoindex ? 'Page Set to Noindex' : 'Indexable Robots Meta',
          desc: robotsMeta ? `robots="${robotsMeta}"` : 'No restrictive robots meta tag.',
          url,
          fix: isNoindex ? 'Remove noindex if this page should appear in search.' : 'No action required.'
        });

        // 7. Images: Alt & Dimensions
        const imgs = [...doc.querySelectorAll('img')];
        const missingAlt = imgs.filter((i) => !(i.getAttribute('alt') || '').trim());
        const missingDim = imgs.filter((i) => !i.getAttribute('width') || !i.getAttribute('height'));
        checks.push({
          status: missingAlt.length ? 'Warning' : 'Passed',
          category: 'Technical SEO',
          name: missingAlt.length ? 'Images Missing Alt Attributes' : 'Image Alt Attributes Valid',
          desc: `${imgs.length - missingAlt.length}/${imgs.length} images have descriptive alt text.`,
          url,
          fix: missingAlt.length ? 'Add concise alt attributes to all informative images.' : 'No action required.'
        });
        if (imgs.length) {
          checks.push({
            status: missingDim.length ? 'Warning' : 'Passed',
            category: 'Performance',
            name: missingDim.length ? 'Missing Image Width/Height' : 'Image Dimensions Specified',
            desc: `${missingDim.length} of ${imgs.length} images omit explicit width/height.`,
            url,
            fix: missingDim.length ? 'Add width and height attributes to prevent layout shift (CLS).' : 'No action required.'
          });
        }

        // 8. Duplicate IDs
        const ids = [...doc.querySelectorAll('[id]')].map((el) => el.id);
        const dupIds = [...new Set(ids.filter((id, idx) => ids.indexOf(id) !== idx))];
        checks.push({
          status: dupIds.length ? 'Error' : 'Passed',
          category: 'Technical SEO',
          name: dupIds.length ? 'Duplicate HTML IDs Found' : 'Unique DOM IDs',
          desc: dupIds.length ? `Duplicate ID(s): ${dupIds.join(', ')}` : 'No duplicate id attributes detected.',
          url,
          fix: dupIds.length ? 'Ensure every id attribute is unique.' : 'No action required.'
        });

        // 9. Render-blocking scripts in <head>
        const blockingScripts = [...doc.querySelectorAll('head script[src]')].filter((s) => !s.hasAttribute('defer') && !s.hasAttribute('async'));
        if (blockingScripts.length) {
          checks.push({
            status: 'Warning',
            category: 'Performance',
            name: 'Render-Blocking Head Scripts',
            desc: `${blockingScripts.length} synchronous <script src> tag(s) in <head>.`,
            url,
            fix: 'Add defer or async attributes to non-critical scripts.'
          });
        }

        // 10. Thin Content & Links
        const words = (doc.body?.textContent || '').trim().split(/\s+/).filter(Boolean).length;
        checks.push({
          status: words < 300 ? 'Warning' : 'Passed',
          category: 'Content',
          name: words < 300 ? 'Thin Content Indicator' : 'Healthy Content Length',
          desc: `Detected ${words} words in body text.`,
          url,
          fix: words < 300 ? 'Expand page content beyond 300 words with helpful details.' : 'No action required.'
        });

        const errors = checks.filter((c) => c.status === 'Error').length;
        const warnings = checks.filter((c) => c.status === 'Warning').length;
        const passed = checks.filter((c) => c.status === 'Passed').length;
        const score = Math.max(0, Math.min(100, Math.round((passed / Math.max(1, checks.length)) * 100)));

        return { score, errors, warnings, passed, issues: checks };
      }

      function renderWebsiteAudit(app) {
        const latest = app.state.auditHistory[0] || null;
        const filteredIssues = latest
          ? (buffers.auditFilter === 'ALL' ? latest.issues : latest.issues.filter((i) => i.status === buffers.auditFilter))
          : [];

        return `
          <div class="page-header">
            <div class="page-title-group">
              <h1>Website Audit</h1>
              <p>Real client-side HTML technical auditor powered by browser <code>DOMParser</code>. Paste source HTML or upload a local <code>.html</code> file.</p>
            </div>
          </div>

          <div class="card mb-4">
            <div class="grid-2" style="margin-bottom:10px;">
              <div class="form-group" style="margin-bottom:0;">
                <label class="form-label" for="auditUrlInput">Page URL</label>
                <input type="url" id="auditUrlInput" class="form-control" value="${UI.escapeHtml(buffers.auditUrl)}" placeholder="https://yourdomain.com/page" />
              </div>
              <div class="form-group" style="margin-bottom:0;justify-content:flex-end;">
                <label class="form-label">Or Upload Local HTML File</label>
                <label class="btn btn-secondary" style="cursor:pointer;width:fit-content;">
                  <i data-lucide="file-up"></i><span>Upload .html File</span>
                  <input type="file" id="auditFileUpload" accept=".html,.htm" class="hidden" />
                </label>
              </div>
            </div>
            <div class="form-group">
              <label class="form-label" for="auditHtmlInput">Page HTML Source</label>
              <textarea id="auditHtmlInput" class="form-control" placeholder="Paste full HTML source code (<!DOCTYPE html>...) here...">${UI.escapeHtml(buffers.auditHtml)}</textarea>
            </div>
            <button type="button" id="runAuditBtn" class="btn btn-primary">
              <i data-lucide="play"></i><span>Run Technical Audit</span>
            </button>

            ${buffers.auditRunning ? `
              <div class="mt-3">
                <div style="display:flex;justify-content:space-between;font-size:0.78rem;margin-bottom:5px;">
                  <span>${UI.escapeHtml(buffers.auditStep)}</span>
                  <strong>${buffers.auditProgress}%</strong>
                </div>
                <div class="progress-track"><div class="progress-fill" style="width:${buffers.auditProgress}%;"></div></div>
              </div>
            ` : ''}
          </div>

          ${!latest ? `
            <div class="card">
              <div class="empty-state">
                <div class="empty-state-icon"><i data-lucide="shield-check"></i></div>
                <h3>No audits run yet</h3>
                <p>Paste your page's HTML above and click "Run Technical Audit" to inspect technical SEO, performance hints, and content depth.</p>
              </div>
            </div>
          ` : `
            <div class="grid-2">
              <div class="card" style="display:flex;align-items:center;gap:20px;">
                <div class="score-circle"><span>${latest.score}</span><small>/ 100</small></div>
                <div>
                  <div class="card-title">Overall Health Score</div>
                  <p class="text-sm text-muted mt-2">${UI.escapeHtml(latest.url)} · ${UI.escapeHtml(latest.date)}</p>
                  <div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap;">
                    <span class="badge badge-danger">${latest.errors} Errors</span>
                    <span class="badge badge-warning">${latest.warnings} Warnings</span>
                    <span class="badge badge-success">${latest.passed} Passed</span>
                  </div>
                </div>
              </div>
              <div class="card">
                <div class="card-header"><div class="card-title">Issue Distribution</div></div>
                <div class="chart-box-sm" style="height:130px;"><canvas id="auditDistChart"></canvas></div>
              </div>
            </div>

            <div class="tabs">
              <button type="button" class="tab-btn ${buffers.auditFilter === 'ALL' ? 'active' : ''}" data-audit-f="ALL">All (${latest.issues.length})</button>
              <button type="button" class="tab-btn ${buffers.auditFilter === 'Error' ? 'active' : ''}" data-audit-f="Error">Errors (${latest.errors})</button>
              <button type="button" class="tab-btn ${buffers.auditFilter === 'Warning' ? 'active' : ''}" data-audit-f="Warning">Warnings (${latest.warnings})</button>
              <button type="button" class="tab-btn ${buffers.auditFilter === 'Passed' ? 'active' : ''}" data-audit-f="Passed">Passed (${latest.passed})</button>
            </div>

            <div class="card mb-4" style="padding:0;">
              <div class="table-wrap" style="border:none;">
                <table>
                  <thead>
                    <tr><th>Severity</th><th>Category</th><th>Issue &amp; Description</th><th>Suggested Fix</th></tr>
                  </thead>
                  <tbody>
                    ${filteredIssues.map((i) => `
                      <tr>
                        <td><span class="badge ${i.status === 'Error' ? 'badge-danger' : i.status === 'Warning' ? 'badge-warning' : 'badge-success'}">${i.status}</span></td>
                        <td><span class="badge badge-neutral">${UI.escapeHtml(i.category)}</span></td>
                        <td><strong>${UI.escapeHtml(i.name)}</strong><div class="text-sm text-muted mt-2">${UI.escapeHtml(i.desc)}</div></td>
                        <td class="text-sm">${UI.escapeHtml(i.fix)}</td>
                      </tr>
                    `).join('')}
                  </tbody>
                </table>
              </div>
            </div>

            <div class="card">
              <div class="card-header"><div class="card-title">Audit History (${app.state.auditHistory.length})</div></div>
              <div class="table-wrap">
                <table>
                  <thead><tr><th>URL</th><th>Date</th><th>Score</th><th>Errors</th><th>Warnings</th><th>Passed</th></tr></thead>
                  <tbody>
                    ${app.state.auditHistory.map((h) => `
                      <tr>
                        <td class="text-mono">${UI.escapeHtml(h.url)}</td>
                        <td class="text-sm text-muted">${UI.escapeHtml(h.date)}</td>
                        <td><strong>${h.score}/100</strong></td>
                        <td><span class="badge badge-danger">${h.errors}</span></td>
                        <td><span class="badge badge-warning">${h.warnings}</span></td>
                        <td><span class="badge badge-success">${h.passed}</span></td>
                      </tr>
                    `).join('')}
                  </tbody>
                </table>
              </div>
            </div>
          `}
        `;
      }

      function bindWebsiteAudit(app) {
        const latest = app.state.auditHistory[0];
        if (latest) {
          UI.createChart('auditDistChart', {
            type: 'bar',
            data: {
              labels: ['Errors', 'Warnings', 'Passed'],
              datasets: [{ data: [latest.errors, latest.warnings, latest.passed], backgroundColor: ['#dc2626', '#d97706', '#059669'], borderRadius: 6 }]
            },
            options: { indexAxis: 'y', plugins: { legend: { display: false } }, scales: { x: { beginAtZero: true, ticks: { stepSize: 1 } } } }
          });
        }

        document.querySelectorAll('[data-audit-f]').forEach((b) => b.addEventListener('click', () => {
          buffers.auditFilter = b.getAttribute('data-audit-f');
          app.renderCurrentRoute();
        }));

        const fileInput = document.getElementById('auditFileUpload');
        if (fileInput) {
          fileInput.addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (!file) return;
            const reader = new FileReader();
            reader.onload = () => {
              buffers.auditHtml = reader.result;
              if (!buffers.auditUrl) buffers.auditUrl = `file:///${file.name}`;
              app.renderCurrentRoute();
              UI.toast(`Loaded ${file.name}`, 'info');
            };
            reader.readAsText(file);
          });
        }

        const runBtn = document.getElementById('runAuditBtn');
        if (runBtn) {
          runBtn.addEventListener('click', () => {
            buffers.auditUrl = document.getElementById('auditUrlInput').value;
            buffers.auditHtml = document.getElementById('auditHtmlInput').value;
            if (!buffers.auditHtml.trim()) {
              UI.toast('Paste HTML source code or upload an .html file first.', 'warning');
              return;
            }
            const steps = [
              { pct: 30, label: 'Parsing HTML DOM structure...' },
              { pct: 65, label: 'Validating meta tags, headings & canonicals...' },
              { pct: 100, label: 'Calculating technical health score...' }
            ];
            buffers.auditRunning = true;
            let idx = 0;
            const tick = () => {
              if (idx < steps.length) {
                buffers.auditProgress = steps[idx].pct;
                buffers.auditStep = steps[idx].label;
                app.renderCurrentRoute();
                idx++;
                setTimeout(tick, 180);
              } else {
                buffers.auditRunning = false;
                const res = runRealDomAudit(buffers.auditUrl, buffers.auditHtml);
                app.state.auditHistory.unshift({
                  id: `aud-${Date.now()}`,
                  url: buffers.auditUrl.trim() || 'Pasted HTML',
                  date: new Date().toISOString().slice(0, 16).replace('T', ' '),
                  ...res
                });
                app.logActivity(`Completed technical audit (Score: ${res.score}/100)`);
                app.saveState();
                app.renderCurrentRoute();
                UI.toast(`Technical audit finished — Score ${res.score}/100`, 'success');
              }
            };
            tick();
          });
        }
      }

      /* ------------------------------------------------------------------------
         3.4 ON-PAGE SEO ANALYZER
         ------------------------------------------------------------------------ */
      function renderOnPageSeo() {
        const hasHtml = buffers.onPageHtml.trim().length > 0;
        let result = null;

        if (hasHtml) {
          const doc = new DOMParser().parseFromString(buffers.onPageHtml, 'text/html');
          const kw = buffers.onPageKw.trim().toLowerCase();
          const title = doc.querySelector('title')?.textContent?.trim() || '';
          const desc = doc.querySelector('meta[name="description"]')?.getAttribute('content')?.trim() || '';
          const h1s = [...doc.querySelectorAll('h1')].map((el) => el.textContent.trim());
          const h2s = [...doc.querySelectorAll('h2')].map((el) => el.textContent.trim());
          const h3s = [...doc.querySelectorAll('h3')].map((el) => el.textContent.trim());
          const canonical = doc.querySelector('link[rel="canonical"]')?.getAttribute('href') || '';
          const ogTitle = doc.querySelector('meta[property="og:title"]')?.getAttribute('content') || '';
          const ogDesc = doc.querySelector('meta[property="og:description"]')?.getAttribute('content') || '';
          const twCard = doc.querySelector('meta[name="twitter:card"]')?.getAttribute('content') || '';
          const bodyText = (doc.body?.textContent || '').replace(/\s+/g, ' ').trim();
          const words = bodyText ? bodyText.split(' ').length : 0;
          const imgs = [...doc.querySelectorAll('img')];
          const imgsAlt = imgs.filter((i) => (i.getAttribute('alt') || '').trim()).length;
          const links = [...doc.querySelectorAll('a[href]')];
          const domain = UI.normalizeDomain(buffers.onPageUrl);
          const internal = links.filter((a) => {
            const h = a.getAttribute('href') || '';
            return h.startsWith('/') || (domain && h.includes(domain));
          }).length;
          const external = links.length - internal;
          const kwMatches = kw ? (bodyText.toLowerCase().match(new RegExp(kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g')) || []).length : 0;
          const density = words && kw ? ((kwMatches / words) * 100).toFixed(2) : '0.00';

          const checks = [
            { label: 'Title Tag (30–60 chars)', pass: title.length >= 25 && title.length <= 65, detail: title ? `${title.length} chars` : 'Missing' },
            { label: 'Meta Description (120–160 chars)', pass: desc.length >= 70 && desc.length <= 165, detail: desc ? `${desc.length} chars` : 'Missing' },
            { label: 'Single H1 Tag', pass: h1s.length === 1, detail: `${h1s.length} found` },
            { label: 'Keyword in Title & H1', pass: Boolean(kw && title.toLowerCase().includes(kw) && h1s.some((h) => h.toLowerCase().includes(kw))), detail: kw ? `${kwMatches} mentions (${density}%)` : 'No target keyword entered' },
            { label: 'Canonical URL', pass: Boolean(canonical), detail: canonical || 'Missing' },
            { label: 'Open Graph & Twitter Tags', pass: Boolean(ogTitle && twCard), detail: ogTitle ? `OG + ${twCard || 'No Twitter card'}` : 'Missing' },
            { label: 'Image Alt Coverage', pass: imgs.length === 0 || imgsAlt === imgs.length, detail: `${imgsAlt}/${imgs.length} with alt` }
          ];
          const score = Math.round((checks.filter((c) => c.pass).length / checks.length) * 100);
          result = { score, title, desc, h1s, h2s, h3s, ogTitle, ogDesc, words, internal, external, checks };
        }

        return `
          <div class="page-header">
            <div class="page-title-group">
              <h1>On-Page SEO Analyzer</h1>
              <p>Paste your page HTML and target keyword for real-time DOM scoring and SERP/social previews.</p>
            </div>
          </div>

          <div class="card mb-4">
            <div class="grid-2" style="margin-bottom:10px;">
              <div class="form-group" style="margin-bottom:0;">
                <label class="form-label" for="opUrlInput">Page URL</label>
                <input type="url" id="opUrlInput" class="form-control" value="${UI.escapeHtml(buffers.onPageUrl)}" placeholder="https://yourdomain.com/article" />
              </div>
              <div class="form-group" style="margin-bottom:0;">
                <label class="form-label" for="opKwInput">Target Keyword</label>
                <input type="text" id="opKwInput" class="form-control" value="${UI.escapeHtml(buffers.onPageKw)}" placeholder="Enter primary keyword" />
              </div>
            </div>
            <div class="form-group">
              <label class="form-label" for="opHtmlInput">HTML Source</label>
              <textarea id="opHtmlInput" class="form-control" placeholder="Paste HTML source code here...">${UI.escapeHtml(buffers.onPageHtml)}</textarea>
            </div>
            <button type="button" id="runOnPageBtn" class="btn btn-primary"><i data-lucide="scan-search"></i><span>Analyze Page</span></button>
          </div>

          ${!result ? `
            <div class="card">
              <div class="empty-state">
                <div class="empty-state-icon"><i data-lucide="file-check-2"></i></div>
                <h3>Ready to analyze</h3>
                <p>Enter a target keyword and paste your HTML source above to generate your on-page score and SERP preview.</p>
              </div>
            </div>
          ` : `
            <div class="grid-2-1">
              <div>
                <div class="card mb-4">
                  <div class="card-header">
                    <div class="card-title">On-Page Checks</div>
                    <span class="badge badge-info">${result.words} words · ${result.internal} internal / ${result.external} external links</span>
                  </div>
                  <div class="compact-list">
                    ${result.checks.map((c) => `
                      <div class="compact-item">
                        <div>
                          <div class="compact-item-title">${UI.escapeHtml(c.label)}</div>
                          <div class="compact-item-desc">${UI.escapeHtml(c.detail)}</div>
                        </div>
                        <span class="badge ${c.pass ? 'badge-success' : 'badge-warning'}">${c.pass ? 'Pass' : 'Fix'}</span>
                      </div>
                    `).join('')}
                  </div>
                </div>
                <div class="grid-2">
                  <div class="card">
                    <div class="card-header"><div class="card-title">Google SERP Preview</div></div>
                    <div class="serp-preview">
                      <div class="serp-url">${UI.escapeHtml(buffers.onPageUrl || 'https://yourdomain.com/')}</div>
                      <div class="serp-title">${UI.escapeHtml(result.title || 'Missing <title> tag')}</div>
                      <div class="serp-desc">${UI.escapeHtml(result.desc || 'No meta description provided.')}</div>
                    </div>
                  </div>
                  <div class="card">
                    <div class="card-header"><div class="card-title">Social Share Preview</div></div>
                    <div class="social-preview">
                      <div class="social-preview-banner">Open Graph Card Preview</div>
                      <div class="social-preview-body">
                        <div style="font-weight:600;font-size:0.86rem;">${UI.escapeHtml(result.ogTitle || result.title || 'No OG title')}</div>
                        <div class="text-sm text-muted mt-2">${UI.escapeHtml(result.ogDesc || result.desc || 'No OG description')}</div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
              <div>
                <div class="card mb-4" style="display:flex;align-items:center;gap:16px;">
                  <div class="score-circle"><span>${result.score}</span><small>/ 100</small></div>
                  <div><div class="card-title">On-Page Score</div><div class="text-sm text-muted mt-2">Calculated live from DOM signals.</div></div>
                </div>
                <div class="card">
                  <div class="card-header"><div class="card-title">Heading Outline</div></div>
                  <div class="text-sm">
                    ${result.h1s.map((h) => `<div class="mb-3"><strong>H1:</strong> ${UI.escapeHtml(h)}</div>`).join('')}
                    ${result.h2s.map((h) => `<div style="padding-left:12px;margin-bottom:6px;"><strong>H2:</strong> ${UI.escapeHtml(h)}</div>`).join('')}
                    ${result.h3s.map((h) => `<div style="padding-left:24px;margin-bottom:6px;color:var(--text-secondary);"><strong>H3:</strong> ${UI.escapeHtml(h)}</div>`).join('')}
                    ${(!result.h1s.length && !result.h2s.length) ? '<span class="text-muted">No headings found.</span>' : ''}
                  </div>
                </div>
              </div>
            </div>
          `}
        `;
      }

      function bindOnPageSeo(app) {
        const btn = document.getElementById('runOnPageBtn');
        if (btn) {
          btn.addEventListener('click', () => {
            buffers.onPageUrl = document.getElementById('opUrlInput').value;
            buffers.onPageKw = document.getElementById('opKwInput').value;
            buffers.onPageHtml = document.getElementById('opHtmlInput').value;
            if (!buffers.onPageHtml.trim()) { UI.toast('Paste HTML source code first.', 'warning'); return; }
            app.renderCurrentRoute();
            UI.toast('On-Page SEO analysis updated', 'success');
          });
        }
      }

      /* ------------------------------------------------------------------------
         3.5 BACKLINK TRACKER (BLANK WORKSPACE)
         ------------------------------------------------------------------------ */
      function renderBacklinks(app) {
        const list = app.state.backlinks;
        const refDomains = new Set(list.map((b) => UI.normalizeDomain(b.source)).filter(Boolean)).size;
        const followCount = list.filter((b) => b.type === 'Follow').length;
        const nofollowCount = list.filter((b) => b.type === 'Nofollow').length;

        const filtered = list.filter((b) => {
          if (blFilter.type !== 'ALL' && b.type !== blFilter.type) return false;
          if (blFilter.search && !b.source.toLowerCase().includes(blFilter.search.toLowerCase()) && !b.anchor.toLowerCase().includes(blFilter.search.toLowerCase())) return false;
          return true;
        });

        return `
          <div class="page-header">
            <div class="page-title-group">
              <h1>Backlink Tracker</h1>
              <p>Track real referring domains and anchor text from Search Console or backlink exports.</p>
            </div>
            <div class="page-actions">
              <label class="btn btn-secondary" style="cursor:pointer;">
                <i data-lucide="upload"></i><span>Import CSV</span>
                <input type="file" id="blCsvUpload" accept=".csv" class="hidden" />
              </label>
              <button type="button" id="blExportCsvBtn" class="btn btn-secondary" ${list.length ? '' : 'disabled'}>
                <i data-lucide="download"></i><span>Export CSV</span>
              </button>
              <button type="button" class="btn btn-primary" data-open-modal="addBacklinkModal">
                <i data-lucide="plus"></i><span>Add Backlink</span>
              </button>
            </div>
          </div>

          <div class="grid-4">
            <div class="kpi-card"><div class="kpi-label">Total Backlinks</div><div class="kpi-value">${list.length}</div></div>
            <div class="kpi-card"><div class="kpi-label">Referring Domains</div><div class="kpi-value">${refDomains}</div></div>
            <div class="kpi-card"><div class="kpi-label">Follow Links</div><div class="kpi-value">${followCount}</div></div>
            <div class="kpi-card"><div class="kpi-label">Nofollow Links</div><div class="kpi-value">${nofollowCount}</div></div>
          </div>

          ${list.length === 0 ? `
            <div class="card">
              <div class="empty-state">
                <div class="empty-state-icon"><i data-lucide="link-2"></i></div>
                <h3>No backlinks tracked yet</h3>
                <p>Add backlinks manually or import a CSV with columns: <code>source,target,anchor,type,da</code>.</p>
                <button type="button" class="btn btn-primary" data-open-modal="addBacklinkModal">Add First Backlink</button>
              </div>
            </div>
          ` : `
            <div class="grid-2">
              <div class="card">
                <div class="card-header"><div class="card-title">Follow vs Nofollow Ratio</div></div>
                <div class="chart-box-sm"><canvas id="blTypeChart"></canvas></div>
              </div>
              <div class="card">
                <div class="card-header"><div class="card-title">Top Anchor Texts</div></div>
                <div class="chart-box-sm"><canvas id="blAnchorChart"></canvas></div>
              </div>
            </div>

            <div class="card" style="padding:0;">
              <div style="padding:14px 16px;border-bottom:1px solid var(--border-color);display:flex;gap:10px;flex-wrap:wrap;">
                <input type="text" id="blSearchInput" class="form-control" style="width:240px;" value="${UI.escapeHtml(blFilter.search)}" placeholder="Filter source or anchor..." />
                <select id="blTypeFilter" class="form-control" style="width:150px;">
                  <option value="ALL" ${blFilter.type === 'ALL' ? 'selected' : ''}>All Types</option>
                  <option value="Follow" ${blFilter.type === 'Follow' ? 'selected' : ''}>Follow</option>
                  <option value="Nofollow" ${blFilter.type === 'Nofollow' ? 'selected' : ''}>Nofollow</option>
                </select>
              </div>
              <div class="table-wrap" style="border:none;">
                <table>
                  <thead><tr><th>Source URL</th><th>Target URL</th><th>Anchor Text</th><th>Type</th><th>DA</th><th></th></tr></thead>
                  <tbody>
                    ${filtered.map((b) => `
                      <tr>
                        <td class="text-mono">${UI.escapeHtml(b.source)}</td>
                        <td class="text-mono">${UI.escapeHtml(b.target)}</td>
                        <td><strong>${UI.escapeHtml(b.anchor)}</strong></td>
                        <td><span class="badge ${b.type === 'Follow' ? 'badge-success' : 'badge-neutral'}">${UI.escapeHtml(b.type)}</span></td>
                        <td>${b.da !== '' && b.da !== null && b.da !== undefined ? b.da : '—'}</td>
                        <td><button type="button" class="btn btn-ghost btn-sm" data-bl-del="${b.id}"><i data-lucide="trash-2"></i></button></td>
                      </tr>
                    `).join('')}
                  </tbody>
                </table>
              </div>
            </div>
          `}
        `;
      }

      function bindBacklinks(app) {
        const list = app.state.backlinks;
        if (list.length) {
          const follow = list.filter((b) => b.type === 'Follow').length;
          const nofollow = list.length - follow;
          UI.createChart('blTypeChart', {
            type: 'doughnut',
            data: { labels: ['Follow', 'Nofollow'], datasets: [{ data: [follow, nofollow], backgroundColor: ['#059669', '#94a3b8'], borderWidth: 0 }] },
            options: { cutout: '64%' }
          });

          const anchorCounts = {};
          list.forEach((b) => { anchorCounts[b.anchor] = (anchorCounts[b.anchor] || 0) + 1; });
          const topAnchors = Object.entries(anchorCounts).sort((a, b) => b[1] - a[1]).slice(0, 5);
          UI.createChart('blAnchorChart', {
            type: 'bar',
            data: { labels: topAnchors.map((a) => a[0]), datasets: [{ label: 'Count', data: topAnchors.map((a) => a[1]), backgroundColor: '#4f46e5', borderRadius: 6 }] },
            options: { plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true, ticks: { stepSize: 1 } } } }
          });
        }

        const searchEl = document.getElementById('blSearchInput');
        if (searchEl) searchEl.addEventListener('input', (e) => {
          blFilter.search = e.target.value;
          app.renderCurrentRoute();
          const ref = document.getElementById('blSearchInput');
          if (ref) { ref.focus(); ref.setSelectionRange(ref.value.length, ref.value.length); }
        });

        const typeEl = document.getElementById('blTypeFilter');
        if (typeEl) typeEl.addEventListener('change', (e) => { blFilter.type = e.target.value; app.renderCurrentRoute(); });

        document.querySelectorAll('[data-bl-del]').forEach((btn) => btn.addEventListener('click', () => {
          const id = btn.getAttribute('data-bl-del');
          app.state.backlinks = app.state.backlinks.filter((b) => b.id !== id);
          app.saveState();
          app.renderCurrentRoute();
        }));

        const csvEl = document.getElementById('blCsvUpload');
        if (csvEl) {
          csvEl.addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (!file) return;
            const reader = new FileReader();
            reader.onload = () => {
              const rows = UI.parseCSV(reader.result);
              let added = 0;
              rows.forEach((r) => {
                if (!r.source) return;
                app.state.backlinks.unshift({
                  id: `bl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                  source: r.source, target: r.target || '/', anchor: r.anchor || '—',
                  type: /nofollow/i.test(r.type) ? 'Nofollow' : 'Follow', da: r.da || ''
                });
                added++;
              });
              app.logActivity(`Imported ${added} backlinks from CSV`);
              app.saveState();
              app.renderCurrentRoute();
              UI.toast(`Imported ${added} backlinks`, 'success');
            };
            reader.readAsText(file);
          });
        }

        const expBtn = document.getElementById('blExportCsvBtn');
        if (expBtn) expBtn.addEventListener('click', () => {
          UI.exportCSV('vantageseo-backlinks.csv', ['Source', 'Target', 'Anchor', 'Type', 'DA'],
            app.state.backlinks.map((b) => [b.source, b.target, b.anchor, b.type, b.da]));
        });
      }

      /* ------------------------------------------------------------------------
         3.6 AEO MODULE (Answer & FAQ Analyzer + Question Tracker)
         ------------------------------------------------------------------------ */
      function renderAeoModule(app, route) {
        const isQuestions = route === 'aeo-questions';

        return `
          <div class="page-header">
            <div class="page-title-group">
              <h1>Answer Engine Optimization (AEO)</h1>
              <p>Evaluate real HTML/text content for answer extractability and track target questions.</p>
            </div>
          </div>

          <div class="tabs">
            <button type="button" class="tab-btn ${!isQuestions ? 'active' : ''}" data-nav="aeo-analyzer">Answer &amp; FAQ Analyzer</button>
            <button type="button" class="tab-btn ${isQuestions ? 'active' : ''}" data-nav="aeo-questions">Question Tracker (${app.state.questions.length})</button>
          </div>

          ${!isQuestions ? `
            <div class="card mb-4">
              <div class="form-group">
                <label class="form-label" for="aeoInputArea">Paste HTML or Article Content</label>
                <textarea id="aeoInputArea" class="form-control" placeholder="Paste your page HTML (including headings, paragraphs, lists, tables, and FAQPage JSON-LD)...">${UI.escapeHtml(buffers.aeoHtml)}</textarea>
              </div>
              <button type="button" id="runAeoBtn" class="btn btn-primary"><i data-lucide="message-square-quote"></i><span>Analyze Answer Readiness</span></button>
            </div>

            ${app.state.aeoData.score === null ? `
              <div class="card">
                <div class="empty-state">
                  <div class="empty-state-icon"><i data-lucide="help-circle"></i></div>
                  <h3>No content analyzed yet</h3>
                  <p>Paste your HTML or article text above to calculate your real Answer Readiness Score.</p>
                </div>
              </div>
            ` : `
              <div class="grid-2-1">
                <div class="card">
                  <div class="card-header">
                    <div class="card-title">Answer Readiness Criteria</div>
                    <span class="badge badge-info">Score: ${app.state.aeoData.score}/100</span>
                  </div>
                  <div class="compact-list">
                    ${app.state.aeoData.criteria.map((c) => `
                      <div class="compact-item">
                        <div>
                          <div class="compact-item-title">${UI.escapeHtml(c.name)} (${c.weight} pts)</div>
                          <div class="compact-item-desc">${UI.escapeHtml(c.detail)}</div>
                        </div>
                        <span class="badge ${c.passed ? 'badge-success' : 'badge-warning'}">${c.passed ? 'Passed' : 'Improve'}</span>
                      </div>
                    `).join('')}
                  </div>
                </div>
                <div class="card">
                  <div class="card-header"><div class="card-title">Recommendations</div></div>
                  <div class="compact-list">
                    ${app.state.aeoData.criteria.filter((c) => !c.passed).map((c) => `
                      <div class="compact-item"><div class="text-sm">${UI.escapeHtml(c.tip)}</div></div>
                    `).join('') || '<div class="compact-item"><div class="text-sm">All structural AEO checks passed!</div></div>'}
                  </div>
                </div>
              </div>
            `}
          ` : `
            <div class="card mb-4">
              <form id="addQuestionForm" class="input-bar">
                <input type="text" id="qTextInput" class="form-control" style="flex:2;min-width:220px;" placeholder="Enter a target question (e.g., How does...)" required />
                <select id="qIntentSelect" class="form-control" style="width:150px;">
                  <option value="Definition">Definition</option>
                  <option value="How-To">How-To</option>
                  <option value="Comparison">Comparison</option>
                  <option value="FAQ">FAQ</option>
                </select>
                <button type="submit" class="btn btn-primary">Add Question</button>
              </form>
            </div>
            ${app.state.questions.length === 0 ? `
              <div class="card">
                <div class="empty-state">
                  <div class="empty-state-icon"><i data-lucide="help-circle"></i></div>
                  <h3>No target questions tracked</h3>
                  <p>Add real customer or search questions above to plan your AEO content sections.</p>
                </div>
              </div>
            ` : `
              <div class="card">
                <div class="compact-list">
                  ${app.state.questions.map((q) => `
                    <div class="compact-item" style="align-items:center;">
                      <div>
                        <div class="compact-item-title">${UI.escapeHtml(q.question)}</div>
                        <div class="compact-item-desc">Format: ${UI.escapeHtml(q.intent)}</div>
                      </div>
                      <button type="button" class="btn btn-ghost btn-sm" data-q-del="${q.id}"><i data-lucide="trash-2"></i></button>
                    </div>
                  `).join('')}
                </div>
              </div>
            `}
          `}
        `;
      }

      function bindAeoModule(app) {
        const runBtn = document.getElementById('runAeoBtn');
        if (runBtn) {
          runBtn.addEventListener('click', () => {
            buffers.aeoHtml = document.getElementById('aeoInputArea').value;
            if (!buffers.aeoHtml.trim()) { UI.toast('Paste HTML or text content first.', 'warning'); return; }
            const doc = new DOMParser().parseFromString(buffers.aeoHtml, 'text/html');
            const headings = [...doc.querySelectorAll('h2,h3')].map((h) => h.textContent.trim());
            const qHeadings = headings.filter((h) => /\?$|^(what|how|why|when|where|who|can|does|is)\b/i.test(h));
            const paras = [...doc.querySelectorAll('p')].map((p) => p.textContent.trim()).filter(Boolean);
            const directAnswers = paras.filter((p) => { const w = p.split(/\s+/).length; return w >= 35 && w <= 65; });
            const lists = doc.querySelectorAll('ul,ol').length;
            const tables = doc.querySelectorAll('table').length;
            let hasFaqSchema = false;
            [...doc.querySelectorAll('script[type="application/ld+json"]')].forEach((s) => {
              try {
                const j = JSON.parse(s.textContent);
                const arr = Array.isArray(j) ? j : [j];
                if (arr.some((o) => o['@type'] === 'FAQPage')) hasFaqSchema = true;
              } catch (_) {}
            });

            const criteria = [
              { name: 'Question-Style H2/H3 Headings', weight: 25, passed: qHeadings.length > 0, detail: `${qHeadings.length} question heading(s) found`, tip: 'Add H2 or H3 headings phrased as direct user questions.' },
              { name: 'Concise Direct Answers (35–65 words)', weight: 25, passed: directAnswers.length > 0, detail: `${directAnswers.length} concise answer block(s)`, tip: 'Place a 40–60 word direct answer immediately under each question heading.' },
              { name: 'List Snippet Readiness (<ul>/<ol>)', weight: 15, passed: lists > 0, detail: `${lists} list(s) detected`, tip: 'Use bulleted or numbered lists for step-by-step or multi-item answers.' },
              { name: 'Table Snippet Readiness (<table>)', weight: 15, passed: tables > 0, detail: `${tables} table(s) detected`, tip: 'Include a semantic HTML table for comparisons or structured specs.' },
              { name: 'FAQPage JSON-LD Schema', weight: 20, passed: hasFaqSchema, detail: hasFaqSchema ? 'Valid FAQPage schema detected' : 'Not detected', tip: 'Embed valid FAQPage JSON-LD matching visible Q&As.' }
            ];
            const score = criteria.reduce((s, c) => s + (c.passed ? c.weight : 0), 0);
            app.state.aeoData = { score, criteria, lastAnalyzed: new Date().toISOString().slice(0, 16).replace('T', ' ') };
            app.logActivity(`Analyzed AEO readiness (Score: ${score}/100)`);
            app.saveState();
            app.renderCurrentRoute();
            UI.toast(`AEO Readiness Score: ${score}/100`, 'success');
          });
        }

        const qForm = document.getElementById('addQuestionForm');
        if (qForm) {
          qForm.addEventListener('submit', (e) => {
            e.preventDefault();
            const q = document.getElementById('qTextInput').value.trim();
            const intent = document.getElementById('qIntentSelect').value;
            if (!q) return;
            app.state.questions.unshift({ id: `q-${Date.now()}`, question: q, intent });
            app.saveState();
            app.renderCurrentRoute();
            UI.toast('Question added', 'success');
          });
        }

        document.querySelectorAll('[data-q-del]').forEach((btn) => btn.addEventListener('click', () => {
          const id = btn.getAttribute('data-q-del');
          app.state.questions = app.state.questions.filter((q) => q.id !== id);
          app.saveState();
          app.renderCurrentRoute();
        }));
      }

      /* ------------------------------------------------------------------------
         3.7 GEO MODULE (AI Visibility, Crawler & llms.txt, Entity Analysis)
         ------------------------------------------------------------------------ */
      function parseRobotsForBots(text) {
        const bots = ['GPTBot', 'OAI-SearchBot', 'ClaudeBot', 'PerplexityBot', 'Googlebot', 'Bingbot'];
        const lines = text.split(/\r?\n/).map((l) => l.split('#')[0].trim()).filter(Boolean);
        const blocks = [];
        let agents = [], rules = [];
        lines.forEach((line) => {
          const [k, ...rest] = line.split(':');
          if (!rest.length) return;
          const key = k.trim().toLowerCase(), val = rest.join(':').trim();
          if (key === 'user-agent') {
            if (rules.length) { blocks.push({ agents, rules }); agents = []; rules = []; }
            agents.push(val.toLowerCase());
          } else if (key === 'allow' || key === 'disallow') {
            rules.push({ type: key, path: val });
          }
        });
        if (agents.length) blocks.push({ agents, rules });

        return bots.map((bot) => {
          const spec = blocks.find((b) => b.agents.includes(bot.toLowerCase()));
          const wild = blocks.find((b) => b.agents.includes('*'));
          const blk = spec || wild;
          if (!blk || !blk.rules.length) return { bot, status: 'Implicitly Allowed', rule: 'No matching rule' };
          const disAll = blk.rules.find((r) => r.type === 'disallow' && r.path === '/');
          if (disAll) return { bot, status: 'Disallowed', rule: 'Disallow: /' };
          const disPart = blk.rules.find((r) => r.type === 'disallow' && r.path.length > 1);
          if (disPart) return { bot, status: 'Partial', rule: `Disallow: ${disPart.path}` };
          return { bot, status: 'Allowed', rule: 'Allow: /' };
        });
      }

      function renderGeoModule(app, route) {
        const checks = app.state.geoChecks;
        const visScore = checks.length
          ? Math.round((checks.filter((c) => c.mentioned === 'Yes' || c.cited === 'Yes').length / checks.length) * 100)
          : null;

        let body = '';

        if (route === 'geo-visibility') {
          body = `
            <div class="grid-4">
              <div class="kpi-card"><div class="kpi-label">AI Visibility Score</div><div class="kpi-value">${visScore !== null ? `${visScore}%` : '—'}</div></div>
              <div class="kpi-card"><div class="kpi-label">Logged Checks</div><div class="kpi-value">${checks.length}</div></div>
              <div class="kpi-card"><div class="kpi-label">Brand Mentions</div><div class="kpi-value">${checks.filter((c) => c.mentioned === 'Yes').length}</div></div>
              <div class="kpi-card"><div class="kpi-label">Direct Citations</div><div class="kpi-value">${checks.filter((c) => c.cited === 'Yes').length}</div></div>
            </div>

            ${checks.length === 0 ? `
              <div class="card">
                <div class="empty-state">
                  <div class="empty-state-icon"><i data-lucide="sparkles"></i></div>
                  <h3>No AI visibility checks logged</h3>
                  <p>Test your target prompts in ChatGPT, Perplexity, Google AI Overviews, Gemini, or Copilot and log the real results here.</p>
                  <button type="button" class="btn btn-primary" data-open-modal="addGeoCheckModal">Log First Check</button>
                </div>
              </div>
            ` : `
              <div class="card mb-4">
                <div class="card-header"><div class="card-title">Mentions &amp; Citations by Platform</div></div>
                <div class="chart-box-sm"><canvas id="geoPlatformChart"></canvas></div>
              </div>
              <div class="card" style="padding:0;">
                <div class="table-wrap" style="border:none;">
                  <table>
                    <thead><tr><th>Query</th><th>Platform</th><th>Mentioned</th><th>Cited</th><th>Date</th><th>Notes</th><th></th></tr></thead>
                    <tbody>
                      ${checks.map((c) => `
                        <tr>
                          <td><strong>${UI.escapeHtml(c.query)}</strong></td>
                          <td>${UI.escapeHtml(c.platform)}</td>
                          <td><span class="badge ${c.mentioned === 'Yes' ? 'badge-success' : 'badge-neutral'}">${c.mentioned}</span></td>
                          <td><span class="badge ${c.cited === 'Yes' ? 'badge-info' : 'badge-neutral'}">${c.cited}</span></td>
                          <td class="text-sm text-muted">${UI.escapeHtml(c.date)}</td>
                          <td class="text-sm">${UI.escapeHtml(c.notes || '—')}</td>
                          <td><button type="button" class="btn btn-ghost btn-sm" data-geo-del="${c.id}"><i data-lucide="trash-2"></i></button></td>
                        </tr>
                      `).join('')}
                    </tbody>
                  </table>
                </div>
              </div>
            `}
          `;
        } else if (route === 'geo-crawler') {
          const botRes = buffers.geoRobots.trim() ? parseRobotsForBots(buffers.geoRobots) : null;
          const llmsText = buffers.geoLlms.trim();
          const llmsChecks = llmsText ? [
            { label: 'H1 Title (# Site Name)', ok: /^#\s+.+/m.test(llmsText) },
            { label: 'Blockquote Summary (> Description)', ok: /^>\s+.+/m.test(llmsText) },
            { label: 'Section Headings (## Section)', ok: /^##\s+.+/m.test(llmsText) },
            { label: 'Markdown Resource Links', ok: /\[.+?\]\(https?:\/\/.+?\)/.test(llmsText) }
          ] : null;

          body = `
            <div class="grid-2">
              <div class="card">
                <div class="card-header"><div class="card-title">AI Crawler Checker (robots.txt)</div></div>
                <textarea id="geoRobotsInput" class="form-control mb-3" placeholder="Paste your robots.txt content here...">${UI.escapeHtml(buffers.geoRobots)}</textarea>
                <button type="button" id="runGeoRobotsBtn" class="btn btn-primary btn-sm">Evaluate AI Crawlers</button>
                ${botRes ? `
                  <div class="table-wrap mt-3">
                    <table>
                      <thead><tr><th>Bot</th><th>Status</th><th>Matched Rule</th></tr></thead>
                      <tbody>
                        ${botRes.map((r) => `
                          <tr>
                            <td><strong>${r.bot}</strong></td>
                            <td><span class="badge ${r.status === 'Disallowed' ? 'badge-danger' : r.status === 'Partial' ? 'badge-warning' : 'badge-success'}">${r.status}</span></td>
                            <td class="text-mono">${UI.escapeHtml(r.rule)}</td>
                          </tr>
                        `).join('')}
                      </tbody>
                    </table>
                  </div>
                ` : ''}
              </div>

              <div class="card">
                <div class="card-header"><div class="card-title">/llms.txt Validator</div></div>
                <textarea id="geoLlmsInput" class="form-control mb-3" placeholder="Paste your /llms.txt markdown content here...">${UI.escapeHtml(buffers.geoLlms)}</textarea>
                <button type="button" id="runGeoLlmsBtn" class="btn btn-primary btn-sm">Validate llms.txt</button>
                ${llmsChecks ? `
                  <div class="compact-list mt-3">
                    ${llmsChecks.map((c) => `
                      <div class="compact-item">
                        <div class="compact-item-title">${c.label}</div>
                        <span class="badge ${c.ok ? 'badge-success' : 'badge-warning'}">${c.ok ? 'Present' : 'Missing'}</span>
                      </div>
                    `).join('')}
                  </div>
                ` : ''}
              </div>
            </div>
          `;
        } else {
          // geo-entity
          let signals = null;
          if (buffers.geoEntityHtml.trim()) {
            const doc = new DOMParser().parseFromString(buffers.geoEntityHtml, 'text/html');
            const scripts = [...doc.querySelectorAll('script[type="application/ld+json"]')];
            const types = new Set();
            let sameAs = 0;
            scripts.forEach((s) => {
              try {
                const j = JSON.parse(s.textContent);
                (Array.isArray(j) ? j : [j]).forEach((o) => {
                  if (o['@type']) types.add(o['@type']);
                  if (Array.isArray(o.sameAs)) sameAs += o.sameAs.length;
                });
              } catch (_) {}
            });
            const hrefs = [...doc.querySelectorAll('a[href]')].map((a) => (a.getAttribute('href') || '').toLowerCase());
            signals = [
              { label: 'Organization Schema', ok: types.has('Organization'), detail: types.has('Organization') ? 'Detected' : 'Missing' },
              { label: 'WebSite / Person / Product Schema', ok: types.has('WebSite') || types.has('Person') || types.has('Product'), detail: types.size ? [...types].join(', ') : 'None' },
              { label: 'sameAs Entity Links', ok: sameAs > 0, detail: `${sameAs} link(s)` },
              { label: 'About Page Link', ok: hrefs.some((h) => h.includes('about')), detail: hrefs.some((h) => h.includes('about')) ? 'Found' : 'Missing' },
              { label: 'Contact Page Link', ok: hrefs.some((h) => h.includes('contact')), detail: hrefs.some((h) => h.includes('contact')) ? 'Found' : 'Missing' }
            ];
          }

          body = `
            <div class="grid-2">
              <div class="card">
                <div class="card-header"><div class="card-title">Paste Page HTML or JSON-LD</div></div>
                <textarea id="geoEntityInput" class="form-control mb-3" placeholder="Paste HTML containing JSON-LD schemas and navigation links...">${UI.escapeHtml(buffers.geoEntityHtml)}</textarea>
                <button type="button" id="runGeoEntityBtn" class="btn btn-primary btn-sm">Analyze Entities</button>
              </div>
              <div class="card">
                <div class="card-header"><div class="card-title">Entity Readiness Signals</div></div>
                ${!signals ? `<p class="text-sm text-muted">Paste HTML on the left and click "Analyze Entities".</p>` : `
                  <div class="compact-list">
                    ${signals.map((s) => `
                      <div class="compact-item">
                        <div>
                          <div class="compact-item-title">${s.label}</div>
                          <div class="compact-item-desc">${UI.escapeHtml(s.detail)}</div>
                        </div>
                        <span class="badge ${s.ok ? 'badge-success' : 'badge-warning'}">${s.ok ? 'Verified' : 'Missing'}</span>
                      </div>
                    `).join('')}
                  </div>
                `}
              </div>
            </div>
          `;
        }

        return `
          <div class="page-header">
            <div class="page-title-group">
              <h1>Generative Engine Optimization (GEO)</h1>
              <p>Track real AI search citations, verify AI crawler permissions, and validate entity signals.</p>
            </div>
            ${route === 'geo-visibility' ? `
              <div class="page-actions">
                <button type="button" class="btn btn-primary" data-open-modal="addGeoCheckModal"><i data-lucide="plus"></i><span>Log AI Check</span></button>
              </div>
            ` : ''}
          </div>
          <div class="tabs">
            <button type="button" class="tab-btn ${route === 'geo-visibility' ? 'active' : ''}" data-nav="geo-visibility">AI Visibility</button>
            <button type="button" class="tab-btn ${route === 'geo-crawler' ? 'active' : ''}" data-nav="geo-crawler">Crawler &amp; llms.txt</button>
            <button type="button" class="tab-btn ${route === 'geo-entity' ? 'active' : ''}" data-nav="geo-entity">Entity Analysis</button>
          </div>
          ${body}
        `;
      }

      function bindGeoModule(app, route) {
        if (route === 'geo-visibility' && app.state.geoChecks.length) {
          const platforms = ['ChatGPT', 'Perplexity', 'Google AI Overviews', 'Gemini', 'Microsoft Copilot'];
          const mentions = platforms.map((p) => app.state.geoChecks.filter((c) => c.platform === p && c.mentioned === 'Yes').length);
          const citations = platforms.map((p) => app.state.geoChecks.filter((c) => c.platform === p && c.cited === 'Yes').length);
          UI.createChart('geoPlatformChart', {
            type: 'bar',
            data: {
              labels: platforms,
              datasets: [
                { label: 'Mentions', data: mentions, backgroundColor: '#4f46e5', borderRadius: 4 },
                { label: 'Citations', data: citations, backgroundColor: '#059669', borderRadius: 4 }
              ]
            },
            options: { scales: { y: { beginAtZero: true, ticks: { stepSize: 1 } } } }
          });
        }

        document.querySelectorAll('[data-geo-del]').forEach((btn) => btn.addEventListener('click', () => {
          const id = btn.getAttribute('data-geo-del');
          app.state.geoChecks = app.state.geoChecks.filter((c) => c.id !== id);
          app.saveState();
          app.renderCurrentRoute();
        }));

        const rBtn = document.getElementById('runGeoRobotsBtn');
        if (rBtn) rBtn.addEventListener('click', () => { buffers.geoRobots = document.getElementById('geoRobotsInput').value; app.renderCurrentRoute(); });

        const lBtn = document.getElementById('runGeoLlmsBtn');
        if (lBtn) lBtn.addEventListener('click', () => { buffers.geoLlms = document.getElementById('geoLlmsInput').value; app.renderCurrentRoute(); });

        const eBtn = document.getElementById('runGeoEntityBtn');
        if (eBtn) eBtn.addEventListener('click', () => {
          buffers.geoEntityHtml = document.getElementById('geoEntityInput').value;
          if (buffers.geoEntityHtml.trim()) {
            const doc = new DOMParser().parseFromString(buffers.geoEntityHtml, 'text/html');
            const hasJsonLd = doc.querySelectorAll('script[type="application/ld+json"]').length > 0;
            const hasAbout = [...doc.querySelectorAll('a[href]')].some((a) => /about/i.test(a.getAttribute('href') || ''));
            const score = (hasJsonLd ? 60 : 0) + (hasAbout ? 40 : 0);
            app.state.geoEntity = { score, lastAnalyzed: new Date().toISOString().slice(0, 16).replace('T', ' ') };
            app.saveState();
          }
          app.renderCurrentRoute();
        });
      }

      /* ------------------------------------------------------------------------
         3.8 TECHNICAL SEO TOOLS (ALL START BLANK)
         ------------------------------------------------------------------------ */
      function renderTools(app, route) {
        let content = '';
        if (route === 'tools-meta') {
          const items = buffers.toolMetaHtml.trim() ? (() => {
            const d = new DOMParser().parseFromString(buffers.toolMetaHtml, 'text/html');
            return [
              { k: 'Title', v: d.querySelector('title')?.textContent?.trim() || '' },
              { k: 'Meta Description', v: d.querySelector('meta[name="description"]')?.getAttribute('content') || '' },
              { k: 'Canonical', v: d.querySelector('link[rel="canonical"]')?.getAttribute('href') || '' },
              { k: 'Robots Meta', v: d.querySelector('meta[name="robots"]')?.getAttribute('content') || '' },
              { k: 'og:title', v: d.querySelector('meta[property="og:title"]')?.getAttribute('content') || '' },
              { k: 'og:description', v: d.querySelector('meta[property="og:description"]')?.getAttribute('content') || '' },
              { k: 'twitter:card', v: d.querySelector('meta[name="twitter:card"]')?.getAttribute('content') || '' }
            ];
          })() : null;

          content = `
            <div class="grid-2">
              <div class="card">
                <div class="card-header"><div class="card-title">Paste HTML Source</div></div>
                <textarea id="tMetaIn" class="form-control mb-3" placeholder="Paste HTML here...">${UI.escapeHtml(buffers.toolMetaHtml)}</textarea>
                <button type="button" id="tMetaBtn" class="btn btn-primary btn-sm">Extract Meta Tags</button>
              </div>
              <div class="card">
                <div class="card-header"><div class="card-title">Extracted Tags</div></div>
                ${!items ? `<p class="text-sm text-muted">Paste HTML to extract meta, Open Graph, and Twitter tags.</p>` : `
                  <div class="compact-list">
                    ${items.map((i) => `
                      <div class="compact-item">
                        <div style="min-width:0;flex:1;"><div class="compact-item-title">${i.k}</div><div class="compact-item-desc text-mono">${i.v ? UI.escapeHtml(i.v) : 'Missing'}</div></div>
                        <span class="badge ${i.v ? 'badge-success' : 'badge-warning'}">${i.v ? 'Found' : 'Missing'}</span>
                      </div>
                    `).join('')}
                  </div>
                `}
              </div>
            </div>
          `;
        } else if (route === 'tools-schema') {
          let err = '', checks = null;
          if (buffers.toolSchemaJson.trim()) {
            try {
              const parsed = JSON.parse(buffers.toolSchemaJson);
              const arr = Array.isArray(parsed) ? parsed : [parsed];
              checks = arr.flatMap((o, idx) => [
                { label: `Item #${idx + 1} @context`, ok: Boolean(o['@context']), detail: o['@context'] || 'Missing' },
                { label: `Item #${idx + 1} @type`, ok: Boolean(o['@type']), detail: o['@type'] || 'Missing' }
              ]);
            } catch (e) { err = e.message; }
          }
          content = `
            <div class="grid-2">
              <div class="card">
                <div class="card-header"><div class="card-title">Paste JSON-LD</div></div>
                <textarea id="tSchemaIn" class="form-control mb-3" placeholder='{"@context": "https://schema.org", "@type": "Organization", ...}'>${UI.escapeHtml(buffers.toolSchemaJson)}</textarea>
                <button type="button" id="tSchemaBtn" class="btn btn-primary btn-sm">Validate JSON-LD</button>
              </div>
              <div class="card">
                <div class="card-header"><div class="card-title">Validation Output</div></div>
                ${err ? `<div class="compact-item" style="border-color:var(--status-danger-border);background:var(--status-danger-bg);color:var(--status-danger);">${UI.escapeHtml(err)}</div>`
                  : !checks ? `<p class="text-sm text-muted">Paste JSON-LD to validate syntax and required properties.</p>`
                  : `<div class="compact-list">${checks.map((c) => `<div class="compact-item"><div><div class="compact-item-title">${c.label}</div><div class="compact-item-desc">${UI.escapeHtml(c.detail)}</div></div><span class="badge ${c.ok ? 'badge-success' : 'badge-danger'}">${c.ok ? 'Valid' : 'Error'}</span></div>`).join('')}</div>`}
              </div>
            </div>
          `;
        } else if (route === 'tools-robots') {
          const rules = buffers.toolRobotsTxt.trim() ? (() => {
            const out = []; let ua = '*';
            buffers.toolRobotsTxt.split(/\r?\n/).map((l) => l.split('#')[0].trim()).filter(Boolean).forEach((l) => {
              const [k, ...r] = l.split(':'); if (!r.length) return;
              const key = k.trim().toLowerCase(), val = r.join(':').trim();
              if (key === 'user-agent') ua = val; else out.push({ ua, key, val });
            });
            return out;
          })() : null;

          content = `
            <div class="grid-2">
              <div class="card">
                <div class="card-header"><div class="card-title">Paste robots.txt</div></div>
                <textarea id="tRobotsIn" class="form-control mb-3" placeholder="User-agent: *&#10;Disallow: /admin/">${UI.escapeHtml(buffers.toolRobotsTxt)}</textarea>
                <button type="button" id="tRobotsBtn" class="btn btn-primary btn-sm">Parse Rules</button>
              </div>
              <div class="card">
                <div class="card-header"><div class="card-title">Parsed Directives</div></div>
                ${!rules ? `<p class="text-sm text-muted">Paste robots.txt rules to inspect user-agent policies.</p>` : `
                  <div class="table-wrap"><table><thead><tr><th>User-Agent</th><th>Directive</th><th>Value</th></tr></thead><tbody>
                    ${rules.map((r) => `<tr><td class="text-mono">${UI.escapeHtml(r.ua)}</td><td><span class="badge ${r.key === 'disallow' ? 'badge-danger' : 'badge-success'}">${UI.escapeHtml(r.key)}</span></td><td class="text-mono">${UI.escapeHtml(r.val)}</td></tr>`).join('')}
                  </tbody></table></div>
                `}
              </div>
            </div>
          `;
        } else {
          let err = false, urls = null;
          if (buffers.toolSitemapXml.trim()) {
            const xml = new DOMParser().parseFromString(buffers.toolSitemapXml, 'application/xml');
            err = Boolean(xml.querySelector('parsererror'));
            if (!err) {
              urls = [...xml.querySelectorAll('url')].map((u) => ({
                loc: u.querySelector('loc')?.textContent?.trim() || '',
                lastmod: u.querySelector('lastmod')?.textContent?.trim() || '—',
                priority: u.querySelector('priority')?.textContent?.trim() || '—'
              }));
            }
          }
          content = `
            <div class="grid-2">
              <div class="card">
                <div class="card-header"><div class="card-title">Paste XML Sitemap</div></div>
                <textarea id="tSitemapIn" class="form-control mb-3" placeholder="<?xml version='1.0'?>&#10;<urlset>...</urlset>">${UI.escapeHtml(buffers.toolSitemapXml)}</textarea>
                <button type="button" id="tSitemapBtn" class="btn btn-primary btn-sm">Parse Sitemap</button>
              </div>
              <div class="card">
                <div class="card-header"><div class="card-title">Extracted URLs ${urls ? `(${urls.length})` : ''}</div></div>
                ${err ? `<div class="badge badge-danger">Malformed XML detected</div>`
                  : !urls ? `<p class="text-sm text-muted">Paste XML sitemap content to validate and extract URLs.</p>`
                  : `<div class="table-wrap"><table><thead><tr><th>URL (&lt;loc&gt;)</th><th>Lastmod</th><th>Priority</th></tr></thead><tbody>${urls.map((u) => `<tr><td class="text-mono">${UI.escapeHtml(u.loc)}</td><td>${UI.escapeHtml(u.lastmod)}</td><td>${UI.escapeHtml(u.priority)}</td></tr>`).join('')}</tbody></table></div>`}
              </div>
            </div>
          `;
        }

        return `
          <div class="page-header">
            <div class="page-title-group"><h1>Technical SEO Tools</h1><p>Client-side parsers for metadata, JSON-LD schema, robots.txt, and XML sitemaps.</p></div>
          </div>
          <div class="tabs">
            <button type="button" class="tab-btn ${route === 'tools-meta' ? 'active' : ''}" data-nav="tools-meta">Meta Tag Analyzer</button>
            <button type="button" class="tab-btn ${route === 'tools-schema' ? 'active' : ''}" data-nav="tools-schema">Schema Validator</button>
            <button type="button" class="tab-btn ${route === 'tools-robots' ? 'active' : ''}" data-nav="tools-robots">Robots.txt Checker</button>
            <button type="button" class="tab-btn ${route === 'tools-sitemap' ? 'active' : ''}" data-nav="tools-sitemap">Sitemap Checker</button>
          </div>
          ${content}
        `;
      }

      function bindTools(app) {
        const wire = (btnId, inId, key) => {
          const b = document.getElementById(btnId);
          if (b) b.addEventListener('click', () => { buffers[key] = document.getElementById(inId).value; app.renderCurrentRoute(); });
        };
        wire('tMetaBtn', 'tMetaIn', 'toolMetaHtml');
        wire('tSchemaBtn', 'tSchemaIn', 'toolSchemaJson');
        wire('tRobotsBtn', 'tRobotsIn', 'toolRobotsTxt');
        wire('tSitemapBtn', 'tSitemapIn', 'toolSitemapXml');
      }

      /* ------------------------------------------------------------------------
         3.9 REPORTS MODULE
         ------------------------------------------------------------------------ */
      function renderReports(app) {
        const latestAudit = app.state.auditHistory[0] || null;
        const geoChecks = app.state.geoChecks;
        const aiVis = geoChecks.length ? Math.round((geoChecks.filter((g) => g.mentioned === 'Yes' || g.cited === 'Yes').length / geoChecks.length) * 100) : null;

        return `
          <div class="page-header">
            <div class="page-title-group">
              <h1>Workspace Report</h1>
              <p>Compiled strictly from your stored workspace data for <strong>${UI.escapeHtml(app.state.activeDomain || 'No website configured')}</strong>.</p>
            </div>
            <div class="page-actions no-print">
              <button type="button" id="repCsvBtn" class="btn btn-secondary"><i data-lucide="download"></i><span>Export Full CSV</span></button>
              <button type="button" id="repPrintBtn" class="btn btn-primary"><i data-lucide="printer"></i><span>Print / Save PDF</span></button>
            </div>
          </div>

          <div class="grid-3">
            <div class="card">
              <div class="card-title">Technical SEO Audit</div>
              <div class="kpi-value mt-2">${latestAudit ? `${latestAudit.score}/100` : 'Not yet analyzed'}</div>
              <p class="text-sm text-muted mt-2">${latestAudit ? `${latestAudit.errors} errors · ${latestAudit.warnings} warnings` : 'Run an audit in Website Audit.'}</p>
            </div>
            <div class="card">
              <div class="card-title">AEO Readiness</div>
              <div class="kpi-value mt-2">${app.state.aeoData.score !== null ? `${app.state.aeoData.score}/100` : 'Not yet analyzed'}</div>
              <p class="text-sm text-muted mt-2">${app.state.questions.length} target question(s) tracked</p>
            </div>
            <div class="card">
              <div class="card-title">GEO AI Visibility</div>
              <div class="kpi-value mt-2">${aiVis !== null ? `${aiVis}%` : 'Not yet analyzed'}</div>
              <p class="text-sm text-muted mt-2">${geoChecks.length} AI check(s) logged</p>
            </div>
          </div>

          <div class="grid-2">
            <div class="card">
              <div class="card-title mb-3">Keywords Summary (${app.state.keywords.length})</div>
              <p class="text-sm text-muted">${app.state.keywords.filter((k) => k.saved).length} saved keyword(s) in workspace.</p>
            </div>
            <div class="card">
              <div class="card-title mb-3">Backlinks Summary (${app.state.backlinks.length})</div>
              <p class="text-sm text-muted">${app.state.backlinks.filter((b) => b.type === 'Follow').length} Follow · ${app.state.backlinks.filter((b) => b.type === 'Nofollow').length} Nofollow</p>
            </div>
          </div>
        `;
      }

      function bindReports(app) {
        const pBtn = document.getElementById('repPrintBtn');
        if (pBtn) pBtn.addEventListener('click', () => window.print());
        const cBtn = document.getElementById('repCsvBtn');
        if (cBtn) cBtn.addEventListener('click', () => {
          const latest = app.state.auditHistory[0];
          UI.exportCSV('vantageseo-workspace-report.csv', ['Section', 'Metric', 'Value'], [
            ['Property', 'Active Domain', app.state.activeDomain || 'Not configured'],
            ['Audit', 'Latest Score', latest ? latest.score : 'Not yet analyzed'],
            ['Keywords', 'Total / Saved', `${app.state.keywords.length} / ${app.state.keywords.filter((k) => k.saved).length}`],
            ['Backlinks', 'Total Tracked', app.state.backlinks.length],
            ['AEO', 'Readiness Score', app.state.aeoData.score ?? 'Not yet analyzed'],
            ['GEO', 'Logged AI Checks', app.state.geoChecks.length]
          ]);
        });
      }

      /* ------------------------------------------------------------------------
         3.10 SETTINGS MODULE
         ------------------------------------------------------------------------ */
      function renderSettings(app) {
        const site = app.getActiveSite() || { domain: '', name: '', country: '', category: '', searchEngine: 'Google' };
        return `
          <div class="page-header">
            <div class="page-title-group"><h1>Settings &amp; Data Management</h1><p>Configure your active property, theme, and local JSON backups.</p></div>
          </div>

          <div class="grid-2">
            <form id="settingsForm" class="card">
              <div class="card-header"><div class="card-title">Active Website Configuration</div></div>
              <div class="form-group">
                <label class="form-label" for="sDomain">Website Domain</label>
                <input type="text" id="sDomain" class="form-control" value="${UI.escapeHtml(site.domain)}" placeholder="yourdomain.com" />
              </div>
              <div class="form-group">
                <label class="form-label" for="sName">Website Name</label>
                <input type="text" id="sName" class="form-control" value="${UI.escapeHtml(site.name)}" placeholder="My Website" />
              </div>
              <div class="grid-2" style="margin-bottom:0;">
                <div class="form-group">
                  <label class="form-label" for="sCountry">Target Country</label>
                  <input type="text" id="sCountry" class="form-control" value="${UI.escapeHtml(site.country)}" placeholder="e.g., US, IN, UK" />
                </div>
                <div class="form-group">
                  <label class="form-label" for="sEngine">Preferred Search Engine</label>
                  <select id="sEngine" class="form-control">
                    <option value="Google" ${site.searchEngine === 'Google' ? 'selected' : ''}>Google</option>
                    <option value="Bing" ${site.searchEngine === 'Bing' ? 'selected' : ''}>Bing</option>
                    <option value="Perplexity" ${site.searchEngine === 'Perplexity' ? 'selected' : ''}>Perplexity</option>
                  </select>
                </div>
              </div>
              <div class="form-group">
                <label class="form-label" for="sCategory">Business Category</label>
                <input type="text" id="sCategory" class="form-control" value="${UI.escapeHtml(site.category)}" placeholder="e.g., SaaS, E-commerce, Blog" />
              </div>
              <button type="submit" class="btn btn-primary">Save Settings</button>
            </form>

            <div>
              <div class="card mb-4">
                <div class="card-header"><div class="card-title">Theme Preference</div></div>
                <div class="input-bar">
                  <button type="button" class="btn ${app.state.theme === 'light' ? 'btn-primary' : 'btn-secondary'}" data-theme-set="light">Light Mode</button>
                  <button type="button" class="btn ${app.state.theme === 'dark' ? 'btn-primary' : 'btn-secondary'}" data-theme-set="dark">Dark Mode</button>
                </div>
              </div>

              <div class="card">
                <div class="card-header"><div class="card-title">Backup &amp; Reset</div></div>
                <div class="input-bar">
                  <button type="button" id="exportJsonBtn" class="btn btn-secondary"><i data-lucide="download"></i><span>Export JSON Backup</span></button>
                  <label class="btn btn-secondary" style="cursor:pointer;">
                    <i data-lucide="upload"></i><span>Import JSON Backup</span>
                    <input type="file" id="importJsonInput" accept=".json" class="hidden" />
                  </label>
                  <button type="button" id="resetAllBtn" class="btn btn-danger"><i data-lucide="trash-2"></i><span>Reset All Data</span></button>
                </div>
              </div>
            </div>
          </div>
        `;
      }

      function bindSettings(app) {
        const form = document.getElementById('settingsForm');
        if (form) {
          form.addEventListener('submit', (e) => {
            e.preventDefault();
            const domain = UI.normalizeDomain(document.getElementById('sDomain').value);
            if (!domain) { UI.toast('Enter a valid domain name.', 'warning'); return; }
            const payload = {
              domain,
              name: document.getElementById('sName').value.trim() || domain,
              country: document.getElementById('sCountry').value.trim(),
              searchEngine: document.getElementById('sEngine').value,
              category: document.getElementById('sCategory').value.trim()
            };
            const existing = app.state.websites.find((w) => w.domain === app.state.activeDomain);
            if (existing) Object.assign(existing, payload);
            else app.state.websites.push(payload);
            app.state.activeDomain = domain;
            app.saveState();
            app.syncShellUI();
            UI.toast('Settings saved', 'success');
          });
        }

        document.querySelectorAll('[data-theme-set]').forEach((b) => b.addEventListener('click', () => {
          app.setTheme(b.getAttribute('data-theme-set'));
          app.renderCurrentRoute();
        }));

        const expBtn = document.getElementById('exportJsonBtn');
        if (expBtn) expBtn.addEventListener('click', () => {
          const blob = new Blob([JSON.stringify(app.state, null, 2)], { type: 'application/json' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a'); a.href = url; a.download = 'vantageseo-backup.json';
          document.body.appendChild(a); a.click(); document.body.removeChild(a); URL.revokeObjectURL(url);
          UI.toast('Workspace JSON backup exported', 'success');
        });

        const impIn = document.getElementById('importJsonInput');
        if (impIn) impIn.addEventListener('change', (e) => {
          const file = e.target.files[0]; if (!file) return;
          const reader = new FileReader();
          reader.onload = () => {
            try {
              const parsed = JSON.parse(reader.result);
              app.state = { ...StorageService.getEmptyState(), ...parsed };
              app.saveState();
              app.setTheme(app.state.theme);
              app.syncShellUI();
              app.renderCurrentRoute();
              UI.toast('Workspace backup restored', 'success');
            } catch (_) { UI.toast('Invalid JSON backup file', 'danger'); }
          };
          reader.readAsText(file);
        });

        const resetBtn = document.getElementById('resetAllBtn');
        if (resetBtn) resetBtn.addEventListener('click', () => {
          app.openConfirm('Reset All Workspace Data', 'This will permanently erase all websites, audits, keywords, backlinks, and settings from localStorage.', () => {
            app.state = StorageService.reset();
            Object.keys(buffers).forEach((k) => { if (typeof buffers[k] === 'string') buffers[k] = ''; });
            app.setTheme('light');
            app.syncShellUI();
            app.navigate('overview');
            UI.toast('Workspace reset to clean slate', 'info');
          });
        });
      }

      return {
        renderOverview, bindOverview,
        renderKeywordResearch, bindKeywordResearch,
        renderWebsiteAudit, bindWebsiteAudit,
        renderOnPageSeo, bindOnPageSeo,
        renderBacklinks, bindBacklinks,
        renderAeoModule, bindAeoModule,
        renderGeoModule, bindGeoModule,
        renderTools, bindTools,
        renderReports, bindReports,
        renderSettings, bindSettings
      };
    })();

    /* ==========================================================================
       4. APPLICATION CONTROLLER & ROUTER
       ========================================================================== */
    class VantageApp {
      constructor() {
        this.state = StorageService.load();
        this.currentRoute = 'overview';
        this.confirmCb = null;

        this.routeMeta = {
          'overview': { section: 'Dashboard', label: 'Overview' },
          'keyword-research': { section: 'SEO', label: 'Keyword Research' },
          'website-audit': { section: 'SEO', label: 'Website Audit' },
          'backlinks': { section: 'SEO', label: 'Backlink Tracker' },
          'onpage-seo': { section: 'SEO', label: 'On-Page SEO' },
          'aeo-analyzer': { section: 'AEO', label: 'Answer & FAQ Analyzer' },
          'aeo-questions': { section: 'AEO', label: 'Question Tracker' },
          'geo-visibility': { section: 'GEO', label: 'AI Visibility' },
          'geo-crawler': { section: 'GEO', label: 'Crawler & llms.txt' },
          'geo-entity': { section: 'GEO', label: 'Entity Analysis' },
          'tools-meta': { section: 'Tools', label: 'Meta Tag Analyzer' },
          'tools-schema': { section: 'Tools', label: 'Schema Validator' },
          'tools-robots': { section: 'Tools', label: 'Robots.txt Checker' },
          'tools-sitemap': { section: 'Tools', label: 'Sitemap Checker' },
          'reports': { section: 'Workspace', label: 'Reports' },
          'settings': { section: 'Workspace', label: 'Settings' }
        };

        this.setTheme(this.state.theme);
        this.bindGlobalEvents();
        this.syncShellUI();
        this.navigate('overview');
      }

      saveState() { StorageService.save(this.state); }
      getActiveSite() { return this.state.websites.find((w) => w.domain === this.state.activeDomain) || null; }

      setTheme(theme) {
        this.state.theme = theme === 'dark' ? 'dark' : 'light';
        document.documentElement.setAttribute('data-theme', this.state.theme);
        this.saveState();
      }

      logActivity(text) {
        this.state.activityLog.unshift({ text, time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) });
        this.state.activityLog = this.state.activityLog.slice(0, 15);
        this.renderActivityLog();
      }

      renderActivityLog() {
        const el = document.getElementById('activityListContainer');
        if (!el) return;
        el.innerHTML = this.state.activityLog.length
          ? this.state.activityLog.map((a) => `<div class="compact-item"><div class="text-sm">${UI.escapeHtml(a.text)}</div><span class="text-muted" style="font-size:0.7rem;">${a.time}</span></div>`).join('')
          : `<p class="text-sm text-muted">No activity recorded yet.</p>`;
      }

      syncShellUI() {
        const sel = document.getElementById('websiteSelector');
        if (sel) {
          sel.innerHTML = this.state.websites.length
            ? this.state.websites.map((w) => `<option value="${UI.escapeHtml(w.domain)}" ${w.domain === this.state.activeDomain ? 'selected' : ''}>${UI.escapeHtml(w.domain)}</option>`).join('')
            : `<option value="">No website added</option>`;
        }
        const pill = document.getElementById('topbarDomainText');
        const dot = document.getElementById('topbarSiteDot');
        if (pill) pill.textContent = this.state.activeDomain || 'No website selected';
        if (dot) dot.classList.toggle('connected', Boolean(this.state.activeDomain));
        document.getElementById('dateRangeSelect').value = this.state.dateRange;
        this.renderActivityLog();
      }

      navigate(route) {
        if (!this.routeMeta[route]) route = 'overview';
        this.currentRoute = route;
        document.getElementById('appShell').classList.remove('mobile-nav-open');
        document.querySelectorAll('.nav-item').forEach((b) => b.classList.toggle('active', b.getAttribute('data-route') === route));

        const m = this.routeMeta[route];
        document.getElementById('breadcrumbs').innerHTML = `<span>Origin SEO</span><span>/</span><span>${m.section}</span><span>/</span><span class="crumb-current">${m.label}</span>`;
        this.renderCurrentRoute();
      }

      renderCurrentRoute() {
        UI.destroyAllCharts();
        const c = document.getElementById('viewContainer');
        const r = this.currentRoute;

        if (r === 'overview') c.innerHTML = Views.renderOverview(this);
        else if (r === 'keyword-research') c.innerHTML = Views.renderKeywordResearch(this);
        else if (r === 'website-audit') c.innerHTML = Views.renderWebsiteAudit(this);
        else if (r === 'onpage-seo') c.innerHTML = Views.renderOnPageSeo(this);
        else if (r === 'backlinks') c.innerHTML = Views.renderBacklinks(this);
        else if (r.startsWith('aeo-')) c.innerHTML = Views.renderAeoModule(this, r);
        else if (r.startsWith('geo-')) c.innerHTML = Views.renderGeoModule(this, r);
        else if (r.startsWith('tools-')) c.innerHTML = Views.renderTools(this, r);
        else if (r === 'reports') c.innerHTML = Views.renderReports(this);
        else if (r === 'settings') c.innerHTML = Views.renderSettings(this);

        c.querySelectorAll('[data-nav]').forEach((el) => el.addEventListener('click', () => this.navigate(el.getAttribute('data-nav'))));
        c.querySelectorAll('[data-open-modal]').forEach((el) => el.addEventListener('click', () => this.openModal(el.getAttribute('data-open-modal'))));

        if (r === 'overview') Views.bindOverview(this);
        else if (r === 'keyword-research') Views.bindKeywordResearch(this);
        else if (r === 'website-audit') Views.bindWebsiteAudit(this);
        else if (r === 'onpage-seo') Views.bindOnPageSeo(this);
        else if (r === 'backlinks') Views.bindBacklinks(this);
        else if (r.startsWith('aeo-')) Views.bindAeoModule(this);
        else if (r.startsWith('geo-')) Views.bindGeoModule(this, r);
        else if (r.startsWith('tools-')) Views.bindTools(this);
        else if (r === 'reports') Views.bindReports(this);
        else if (r === 'settings') Views.bindSettings(this);

        if (window.lucide) lucide.createIcons();
      }

      openModal(id) {
        const el = document.getElementById(id);
        if (el) el.classList.add('open');
      }

      closeModal(id) {
        const el = document.getElementById(id);
        if (el) el.classList.remove('open');
      }

      openConfirm(title, message, cb) {
        document.getElementById('confirmModalTitle').textContent = title;
        document.getElementById('confirmModalMessage').textContent = message;
        this.confirmCb = cb;
        this.openModal('confirmModal');
      }

      bindGlobalEvents() {
        document.querySelectorAll('.nav-item[data-route]').forEach((b) => b.addEventListener('click', () => this.navigate(b.getAttribute('data-route'))));
        document.getElementById('sidebarCollapseBtn').addEventListener('click', () => document.getElementById('appShell').classList.toggle('sidebar-collapsed'));
        document.getElementById('mobileMenuBtn').addEventListener('click', () => document.getElementById('appShell').classList.add('mobile-nav-open'));
        document.getElementById('sidebarBackdrop').addEventListener('click', () => document.getElementById('appShell').classList.remove('mobile-nav-open'));
        document.getElementById('openAddDomainBtn').addEventListener('click', () => this.openModal('addDomainModal'));
        document.getElementById('topbarThemeBtn').addEventListener('click', () => {
          this.setTheme(this.state.theme === 'dark' ? 'light' : 'dark');
          this.renderCurrentRoute();
        });

        document.querySelectorAll('[data-close-modal]').forEach((b) => b.addEventListener('click', () => this.closeModal(b.getAttribute('data-close-modal'))));

        document.getElementById('websiteSelector').addEventListener('change', (e) => {
          this.state.activeDomain = e.target.value;
          this.saveState();
          this.syncShellUI();
          this.renderCurrentRoute();
        });

        document.getElementById('dateRangeSelect').addEventListener('change', (e) => {
          this.state.dateRange = e.target.value;
          this.saveState();
          this.renderCurrentRoute();
        });

        // Add Website Form
        document.getElementById('addDomainForm').addEventListener('submit', (e) => {
          e.preventDefault();
          const domain = UI.normalizeDomain(document.getElementById('newDomainInput').value);
          const name = document.getElementById('newSiteNameInput').value.trim() || domain;
          if (!domain) return;
          if (!this.state.websites.some((w) => w.domain === domain)) {
            this.state.websites.push({ domain, name, country: '', category: '', searchEngine: 'Google' });
          }
          this.state.activeDomain = domain;
          this.logActivity(`Added website ${domain}`);
          this.saveState();
          this.syncShellUI();
          this.closeModal('addDomainModal');
          e.target.reset();
          this.renderCurrentRoute();
          UI.toast(`Added ${domain}`, 'success');
        });

        // Log Search Metrics Form + CSV Import
        document.getElementById('logMetricsForm').addEventListener('submit', (e) => {
          e.preventDefault();
          this.state.searchMetrics.push({
            id: `m-${Date.now()}`,
            date: document.getElementById('metricDateInput').value,
            clicks: Number(document.getElementById('metricClicksInput').value) || 0,
            impressions: Number(document.getElementById('metricImprInput').value) || 0,
            position: Number(document.getElementById('metricPosInput').value) || 0,
            indexedPages: document.getElementById('metricIndexedInput').value
          });
          this.logActivity('Logged search performance metrics');
          this.saveState();
          this.closeModal('logMetricsModal');
          e.target.reset();
          this.renderCurrentRoute();
          UI.toast('Search metrics logged', 'success');
        });

        document.getElementById('metricsCsvUpload').addEventListener('change', (e) => {
          const file = e.target.files[0]; if (!file) return;
          const reader = new FileReader();
          reader.onload = () => {
            const rows = UI.parseCSV(reader.result);
            let added = 0;
            rows.forEach((r) => {
              if (!r.date) return;
              this.state.searchMetrics.push({
                id: `m-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                date: r.date, clicks: Number(r.clicks) || 0, impressions: Number(r.impressions) || 0,
                position: Number(r.position) || 0, indexedPages: r.indexedpages || ''
              });
              added++;
            });
            this.logActivity(`Imported ${added} search metric rows`);
            this.saveState();
            this.closeModal('logMetricsModal');
            this.renderCurrentRoute();
            UI.toast(`Imported ${added} metric entries`, 'success');
          };
          reader.readAsText(file);
        });

        // Add Keyword Form
        document.getElementById('addKeywordForm').addEventListener('submit', (e) => {
          e.preventDefault();
          this.state.keywords.unshift({
            id: `kw-${Date.now()}`,
            keyword: document.getElementById('kwInputTerm').value.trim(),
            volume: Number(document.getElementById('kwInputVol').value) || 0,
            kd: Number(document.getElementById('kwInputKd').value) || 0,
            intent: document.getElementById('kwInputIntent').value,
            cpc: Number(document.getElementById('kwInputCpc').value) || 0,
            competition: document.getElementById('kwInputComp').value,
            country: document.getElementById('kwInputCountry').value.trim() || 'US',
            saved: false
          });
          this.logActivity('Added keyword to workspace');
          this.saveState();
          this.closeModal('addKeywordModal');
          e.target.reset();
          this.renderCurrentRoute();
          UI.toast('Keyword added', 'success');
        });

        // Add Backlink Form
        document.getElementById('addBacklinkForm').addEventListener('submit', (e) => {
          e.preventDefault();
          this.state.backlinks.unshift({
            id: `bl-${Date.now()}`,
            source: document.getElementById('blSourceInput').value.trim(),
            target: document.getElementById('blTargetInput').value.trim(),
            anchor: document.getElementById('blAnchorInput').value.trim(),
            type: document.getElementById('blTypeSelect').value,
            da: document.getElementById('blDaInput').value
          });
          this.logActivity('Added backlink to tracker');
          this.saveState();
          this.closeModal('addBacklinkModal');
          e.target.reset();
          this.renderCurrentRoute();
          UI.toast('Backlink saved', 'success');
        });

        // Log AI Visibility Check Form
        document.getElementById('addGeoCheckForm').addEventListener('submit', (e) => {
          e.preventDefault();
          this.state.geoChecks.unshift({
            id: `geo-${Date.now()}`,
            query: document.getElementById('geoQueryInput').value.trim(),
            platform: document.getElementById('geoPlatformSelect').value,
            date: document.getElementById('geoDateInput').value,
            mentioned: document.getElementById('geoMentionedSelect').value,
            cited: document.getElementById('geoCitedSelect').value,
            notes: document.getElementById('geoNotesInput').value.trim()
          });
          this.logActivity('Logged AI visibility check');
          this.saveState();
          this.closeModal('addGeoCheckModal');
          e.target.reset();
          this.renderCurrentRoute();
          UI.toast('AI visibility check logged', 'success');
        });

        // Confirm Modal Proceed
        document.getElementById('confirmModalProceed').addEventListener('click', () => {
          this.closeModal('confirmModal');
          if (typeof this.confirmCb === 'function') this.confirmCb();
        });

        // Activity Popover
        const notifBtn = document.getElementById('notifBtn');
        const notifPop = document.getElementById('notifPopover');
        notifBtn.addEventListener('click', (e) => { e.stopPropagation(); notifPop.classList.toggle('open'); });
        document.addEventListener('click', (e) => { if (!notifPop.contains(e.target) && e.target !== notifBtn) notifPop.classList.remove('open'); });
        document.getElementById('clearActivityBtn').addEventListener('click', () => {
          this.state.activityLog = []; this.saveState(); this.renderActivityLog();
        });

        // Global Quick Jump Search
        const gSearch = document.getElementById('globalSearchInput');
        const gRes = document.getElementById('quickSearchResults');
        gSearch.addEventListener('input', (e) => {
          const q = e.target.value.trim().toLowerCase();
          if (!q) { gRes.classList.remove('open'); return; }
          const matches = Object.entries(this.routeMeta).filter(([, m]) => m.label.toLowerCase().includes(q) || m.section.toLowerCase().includes(q));
          gRes.innerHTML = matches.length
            ? matches.map(([k, m]) => `<button type="button" class="quick-search-item" data-jump="${k}"><span>${m.label}</span><span class="badge badge-neutral">${m.section}</span></button>`).join('')
            : `<div class="text-sm text-muted" style="padding:8px;">No modules found</div>`;
          gRes.classList.add('open');
          gRes.querySelectorAll('[data-jump]').forEach((b) => b.addEventListener('click', () => {
            gRes.classList.remove('open'); gSearch.value = ''; this.navigate(b.getAttribute('data-jump'));
          }));
        });
        document.addEventListener('click', (e) => { if (!gRes.contains(e.target) && e.target !== gSearch) gRes.classList.remove('open'); });
      }
    }

    document.addEventListener('DOMContentLoaded', () => { window.vantageApp = new VantageApp(); });
