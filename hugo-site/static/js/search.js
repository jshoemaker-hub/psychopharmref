(function() {
    // Support multiple search widgets on the page (sidebar + home hero).
    // Each widget is a .us-wrap containing a .us-input and a .us-results.
    var wraps = document.querySelectorAll('.us-wrap');
    if (!wraps.length) return;

    // ── Blog content index (loaded from JSON) ────────────────────────────
    var blogContentIndex = null;  // will be an array once loaded
    var blogIndexPromise = null;

    // One in-flight fetch, started on the first keystroke rather than at page load.
    function loadBlogIndex() {
      if (blogContentIndex) return Promise.resolve(blogContentIndex);
      if (!blogIndexPromise) {
        blogIndexPromise = fetch('js/blog-index.json?v=20261203b')
          .then(function(r) { return r.ok ? r.json() : []; })
          .then(function(data) {
            blogContentIndex = Array.isArray(data) ? data : [];
            return blogContentIndex;
          })
          .catch(function() {
            blogContentIndex = [];
            return blogContentIndex;
          });
      }
      return blogIndexPromise;
    }

    // Build title-only blog index from sidebar links (fallback & category source)
    var blogSidebarMap = {};
    document.querySelectorAll('#sidebar .nav-sub-link').forEach(function(a) {
      var href = a.getAttribute('href') || '';
      if (href.indexOf('blog/') >= 0 || href.indexOf('/blog/') >= 0) {
        var cat = '';
        var prev = a.closest('li');
        while (prev && prev.previousElementSibling) {
          prev = prev.previousElementSibling;
          if (prev.classList && prev.classList.contains('nav-sub-divider')) {
            cat = prev.textContent.trim();
            break;
          }
        }
        // Extract filename from href like "blog/foo.html"
        var fname = href.replace(/.*\//, '');
        blogSidebarMap[fname] = { title: a.textContent.trim(), url: href, category: cat };
      }
    });

    // Tool sections
    var toolIndex = [
      { title: 'Drug Database', section: 'drug-table', cat: 'Psychopharmacology' },
      { title: 'P450 Interactions', section: 'p450', cat: 'Psychopharmacology' },
      { title: 'Receptor Binding Profiles', section: 'receptor-binding', cat: 'Psychopharmacology' },
      { title: 'Receptor Glossary', section: 'glossary', cat: 'Psychopharmacology' },
      { title: 'PK Curve Comparison', section: 'pk-curves', cat: 'Psychopharmacology' },
      { title: 'QT Risk / Tisdale Score', section: 'qt-risk', cat: 'Clinical Tool' },
      { title: 'Refill Calendar & Usage', section: 'refill-calendar', cat: 'Clinical Tool' },
      { title: 'Medication Comparison', section: 'med-compare', cat: 'Clinical Tool' },
      { title: 'Tolerability Comparison', section: 'tolerability-compare', cat: 'Clinical Tool' },
      { title: 'Find Similar Medications', section: 'similar-meds', cat: 'Clinical Tool' },
      { title: 'Find Complementary Medications', section: 'complementary-meds', cat: 'Clinical Tool' },
      { title: 'Taper / Cross-Taper Planner', section: 'med-taper', cat: 'Clinical Tool' },
      { title: 'PANSS (Psychosis)', section: 'panss-tool', cat: 'Rating Scale' },
      { title: 'SLUMS Exam (Cognition)', section: 'slums-tool', cat: 'Rating Scale' },
      { title: 'CDR Staging (Dementia)', section: 'cdr-tool', cat: 'Rating Scale' },
      { title: 'PCL-5 (PTSD)', section: 'pcl5-tool', cat: 'Rating Scale' },
      { title: 'Y-BOCS (OCD)', section: 'ybocs-tool', cat: 'Rating Scale' },
      { title: 'YMRS (Mania)', section: 'ymrs-tool', cat: 'Rating Scale' },
      { title: 'BFCRS (Catatonia)', section: 'bfcrs-tool', cat: 'Rating Scale' },
      { title: 'AIMS (Dyskinesia)', section: 'aims-tool', cat: 'Rating Scale' },
      { title: 'Movement Disorder Assessment', section: 'mda-tool', cat: 'Clinical Tool' },
      { title: 'Suicide Risk Assessment', section: 'suicide-risk-tools', cat: 'Rating Scale' },
      { title: 'CIDI Bipolar Screen', section: 'cidi-tool', cat: 'Rating Scale' },
      { title: 'MSI-BPD (Borderline)', section: 'msibpd-tool', cat: 'Rating Scale' },
      { title: 'ASRS (ADHD)', section: 'asrs-tool', cat: 'Rating Scale' },
      { title: 'ADL / IADL', section: 'adl-tool', cat: 'Rating Scale' },
      { title: 'Epworth Sleepiness', section: 'ess-tool', cat: 'Rating Scale' },
      { title: 'Insomnia Severity Index (ISI)', section: 'isi-tool', cat: 'Rating Scale' },
      { title: 'Burnout (BAT)', section: 'bat-tool', cat: 'Rating Scale' },
      { title: 'Autism Screening (AQ)', section: 'aq-tool', cat: 'Rating Scale' },
      { title: 'ASD Severity (DSM-5-TR)', section: 'asd-tool', cat: 'Rating Scale' },
      { title: 'CIWA-Ar (Alcohol Withdrawal)', section: 'ciwa-tool', cat: 'Rating Scale' },
      { title: 'COWS (Opiate Withdrawal)', section: 'cows-tool', cat: 'Rating Scale' },
      { title: 'Caffeine Intake (24h)', section: 'caffeine-tool', cat: 'Clinical Tool' },
      { title: 'THC Intake (24h)', section: 'thc-tool', cat: 'Clinical Tool' },
      { title: 'Alcohol Intake (24h)', section: 'alcohol-tool', cat: 'Clinical Tool' },
      { title: 'Anticholinergic Burden (ACB / ARS)', section: 'anticholinergic-tool', cat: 'Clinical Tool' },
      { title: 'DSM-5-TR Substance Use Disorder', section: 'sud-tool', cat: 'Rating Scale' },
      { title: 'Printable Clinical Forms', section: 'print-forms', cat: 'Clinical Tools' },
    ];

    // Close every open results dropdown (results carry data-close-search; see js/actions.js).
    window.__usCloseAll = function() {
      document.querySelectorAll('.us-results').forEach(function(r) { r.classList.remove('open'); });
    };

    // Close all dropdowns when clicking outside any search widget.
    document.addEventListener('click', function(e) {
      if (!e.target.closest('.us-wrap')) window.__usCloseAll();
    });

    // Wire up each search widget instance.
    wraps.forEach(function(wrap) {
      var input = wrap.querySelector('.us-input');
      var results = wrap.querySelector('.us-results');
      if (input && results) initWidget(input, results);
    });

    function initWidget(input, results) {
      var timer;
      input.addEventListener('input', function() {
        clearTimeout(timer);
        var pending = loadBlogIndex();
        timer = setTimeout(function() {
          pending.then(function() { doSearch(input, results); });
        }, 120);
      });

      input.addEventListener('keydown', function(e) {
        var items = results.querySelectorAll('.us-item');
        var focused = results.querySelector('.us-item:focus');
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          if (!focused && items.length) items[0].focus();
          else if (focused && focused.nextElementSibling && focused.nextElementSibling.classList.contains('us-item')) focused.nextElementSibling.focus();
          else if (focused && focused.nextElementSibling && focused.nextElementSibling.nextElementSibling) focused.nextElementSibling.nextElementSibling.focus();
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          if (focused && focused.previousElementSibling && focused.previousElementSibling.classList.contains('us-item')) focused.previousElementSibling.focus();
          else input.focus();
        } else if (e.key === 'Escape') {
          results.classList.remove('open');
          input.blur();
        }
      });
    }

    function doSearch(input, results) {
      var q = input.value.trim().toLowerCase();
      if (!q || q.length < 2) { results.classList.remove('open'); results.innerHTML = ''; return; }
      var terms = q.split(/\s+/);
      var html = '';
      var totalMatches = 0;

      // 1. Search medications
      if (typeof MEDICATIONS !== 'undefined') {
        var drugMatches = MEDICATIONS.filter(function(m) {
          var hay = (m.name + ' ' + m.brandName + ' ' + m.class + ' ' + m.category).toLowerCase();
          return terms.every(function(t) { return hay.indexOf(t) >= 0; });
        }).slice(0, 5);

        if (drugMatches.length) {
          html += '<div class="us-group-label">Medications</div>';
          drugMatches.forEach(function(m) {
            html += '<div class="us-item" tabindex="0" data-go="drug-table" data-call="openDrugModal" data-arg="' + m.id + '" data-close-search>' +
              '<span class="us-item-type us-item-type--drug">Drug</span>' +
              '<span class="us-item-title">' + hl(m.name, terms) + '</span>' +
              '<span class="us-item-sub">' + m.brandName + ' &bull; ' + m.class + '</span>' +
              '</div>';
          });
          totalMatches += drugMatches.length;
        }
      }

      // 2. Search blog posts (full-text via content index)
      var blogMatches = searchBlogs(terms, 6);

      if (blogMatches.length) {
        html += '<div class="us-group-label">Blog Articles</div>';
        blogMatches.forEach(function(b) {
          var matchInfo = '';
          if (b.matchType === 'content') {
            // Show matching keywords as context hint
            var matched = b.matchedKeywords.slice(0, 3).join(', ');
            matchInfo = '<span class="us-item-match">Mentions: ' + matched + '</span>';
          }
          html += '<a href="' + b.url + '" class="us-item">' +
            '<span class="us-item-type us-item-type--blog">Article</span>' +
            '<span class="us-item-title">' + hl(b.title, terms) + '</span>' +
            (b.category ? '<span class="us-item-sub">' + b.category + '</span>' : '') +
            matchInfo +
            '</a>';
        });
        totalMatches += blogMatches.length;
      }

      // 3. Search tools
      var toolMatches = toolIndex.filter(function(t) {
        var hay = (t.title + ' ' + t.cat).toLowerCase();
        return terms.every(function(tm) { return hay.indexOf(tm) >= 0; });
      }).slice(0, 4);

      if (toolMatches.length) {
        html += '<div class="us-group-label">Tools & Scales</div>';
        toolMatches.forEach(function(t) {
          html += '<div class="us-item" tabindex="0" data-go="' + t.section + '" data-close-search>' +
            '<span class="us-item-type us-item-type--tool">Tool</span>' +
            '<span class="us-item-title">' + hl(t.title, terms) + '</span>' +
            '<span class="us-item-sub">' + t.cat + '</span>' +
            '</div>';
        });
        totalMatches += toolMatches.length;
      }

      // 4. Search glossary (inline definition preview)
      if (typeof window !== 'undefined' && window.GLOSSARY_TERMS) {
        var glossMatches = searchGlossary(terms, 6);
        if (glossMatches.length) {
          html += '<div class="us-group-label">Glossary</div>';
          glossMatches.forEach(function(g) {
            var slug = g.term.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
            html += '<div class="us-item us-item--glossary" tabindex="0" data-call="glossaryScrollToTerm" data-arg="' + String(g.term).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;') + '" data-close-search>' +
              '<span class="us-item-type us-item-type--gloss">Term</span>' +
              '<span class="us-item-title">' + hl(g.term, terms) + '</span>' +
              '<span class="us-item-sub">' + escHtml(g.category) + '</span>' +
              '<span class="us-item-def">' + hl(escHtml(truncate(g.def, 220)), terms) + '</span>' +
              '</div>';
          });
          totalMatches += glossMatches.length;
        }
      }

      if (totalMatches === 0) {
        html = '<div class="us-empty">No matches for &ldquo;' + escHtml(q) + '&rdquo;</div>';
      }

      results.innerHTML = html;
      results.classList.add('open');
    }

    /**
     * Search blog posts by title, description, AND content keywords.
     * Returns results sorted: title matches first, then keyword matches ranked by relevance.
     */
    function searchBlogs(terms, limit) {
      var scored = [];

      if (blogContentIndex) {
        // Full-text search against the pre-built index
        blogContentIndex.forEach(function(entry) {
          var titleHay = entry.title.toLowerCase();
          var descHay = (entry.desc || '').toLowerCase();
          var kw = entry.keywords || [];
          var score = 0;
          var matchedKw = [];
          var matchType = 'content';

          // Title match (highest priority)
          var titleMatch = terms.every(function(t) { return titleHay.indexOf(t) >= 0; });
          if (titleMatch) { score += 100; matchType = 'title'; }

          // Description match
          var descMatch = terms.every(function(t) { return descHay.indexOf(t) >= 0; });
          if (descMatch) score += 50;

          // Keyword match — each term that matches any keyword adds score
          terms.forEach(function(t) {
            var found = false;
            for (var i = 0; i < kw.length; i++) {
              if (kw[i].indexOf(t) >= 0) {
                matchedKw.push(kw[i]);
                // Higher score for keywords near the top (more frequent in the article)
                score += 10 - Math.min(i / 10, 5);
                found = true;
                break;
              }
            }
          });

          // Only include if ALL terms matched somewhere
          var allTermsFound = terms.every(function(t) {
            if (titleHay.indexOf(t) >= 0) return true;
            if (descHay.indexOf(t) >= 0) return true;
            for (var i = 0; i < kw.length; i++) {
              if (kw[i].indexOf(t) >= 0) return true;
            }
            return false;
          });

          if (allTermsFound && score > 0) {
            // Look up sidebar info for this file (URL and category)
            var sidebar = blogSidebarMap[entry.file] || {};
            scored.push({
              title: entry.title,
              url: entry.url || sidebar.url || ('blog/' + entry.file),
              category: entry.category || sidebar.category || '',
              score: score,
              matchType: matchType,
              matchedKeywords: matchedKw
            });
          }
        });
      } else {
        // Fallback: sidebar-only search (index hasn't loaded yet)
        Object.keys(blogSidebarMap).forEach(function(fname) {
          var b = blogSidebarMap[fname];
          var hay = (b.title + ' ' + b.category).toLowerCase();
          if (terms.every(function(t) { return hay.indexOf(t) >= 0; })) {
            scored.push({
              title: b.title,
              url: b.url,
              category: b.category,
              score: 100,
              matchType: 'title',
              matchedKeywords: []
            });
          }
        });
      }

      // Sort by score descending
      scored.sort(function(a, b) { return b.score - a.score; });
      return scored.slice(0, limit);
    }

    /**
     * Search glossary terms by term, aliases, then definition.
     * Returns top results sorted: term-prefix matches > term-substring > alias > def.
     */
    function searchGlossary(terms, limit) {
      var data = window.GLOSSARY_TERMS || [];
      var scored = [];
      data.forEach(function(e) {
        var termLow = e.term.toLowerCase();
        var aliasLow = (e.aliases || []).join(' ').toLowerCase();
        var defLow = (e.def || '').toLowerCase();
        var catLow = (e.category || '').toLowerCase();

        var allMatch = terms.every(function(t) {
          return termLow.indexOf(t) >= 0 ||
                 aliasLow.indexOf(t) >= 0 ||
                 defLow.indexOf(t) >= 0 ||
                 catLow.indexOf(t) >= 0;
        });
        if (!allMatch) return;

        var score = 0;
        terms.forEach(function(t) {
          if (termLow.indexOf(t) === 0) score += 100;
          else if (termLow.indexOf(t) >= 0) score += 60;
          if (aliasLow.indexOf(t) >= 0) score += 30;
          if (defLow.indexOf(t) >= 0) score += 10;
          if (catLow.indexOf(t) >= 0) score += 5;
        });
        scored.push({ term: e.term, category: e.category, def: e.def, score: score });
      });
      scored.sort(function(a, b) {
        if (b.score !== a.score) return b.score - a.score;
        return a.term.localeCompare(b.term);
      });
      return scored.slice(0, limit);
    }

    function truncate(s, n) {
      s = String(s || '');
      if (s.length <= n) return s;
      return s.slice(0, n - 1).replace(/\s+\S*$/, '') + '…';
    }

    function hl(text, terms) {
      terms.forEach(function(t) {
        if (t.length < 2) return;
        var re = new RegExp('(' + t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'gi');
        text = text.replace(re, '<mark>$1</mark>');
      });
      return text;
    }

    function escHtml(s) {
      return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }
  })();
