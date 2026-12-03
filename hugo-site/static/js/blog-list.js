/* Chapter list page: filter chapter cards by category and search text. */
document.addEventListener('DOMContentLoaded', function() {
  var input = document.getElementById('blog-list-search');
  var grid = document.getElementById('blog-post-grid');
  if (!input || !grid) return;
  var cards = Array.from(grid.querySelectorAll('.blog-post-card'));
  var activeCat = 'all';
  var timer;

  var cats = [];
  var seen = {};
  cards.forEach(function(card) {
    var el = card.querySelector('.bpc-category');
    var label = el ? el.textContent.trim() : '';
    if (label && !seen[label]) {
      seen[label] = true;
      cats.push(label);
    }
  });
  cats.sort(function(a, b) { return a.localeCompare(b); });

  var bar = document.createElement('div');
  bar.className = 'blog-cat-filters';
  bar.setAttribute('role', 'group');
  bar.setAttribute('aria-label', 'Filter by category');

  function chip(label, value) {
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'blog-cat-chip' + (value === 'all' ? ' is-on' : '');
    btn.textContent = label;
    btn.setAttribute('aria-pressed', value === 'all' ? 'true' : 'false');
    btn.addEventListener('click', function() {
      activeCat = value;
      bar.querySelectorAll('.blog-cat-chip').forEach(function(b) {
        var on = b === btn;
        b.classList.toggle('is-on', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      apply();
    });
    return btn;
  }

  bar.appendChild(chip('All', 'all'));
  cats.forEach(function(c) { bar.appendChild(chip(c, c)); });
  grid.parentNode.insertBefore(bar, grid);

  var empty = document.createElement('p');
  empty.className = 'blog-list-empty';
  empty.hidden = true;
  empty.textContent = 'No chapters match these filters.';
  grid.parentNode.insertBefore(empty, grid.nextSibling);

  function apply() {
    var q = input.value.trim().toLowerCase();
    var terms = q ? q.split(/\s+/) : [];
    var shown = 0;
    cards.forEach(function(card) {
      var catEl = card.querySelector('.bpc-category');
      var cat = catEl ? catEl.textContent.trim() : '';
      var text = card.textContent.toLowerCase();
      var matchQ = !terms.length || terms.every(function(t) { return text.indexOf(t) >= 0; });
      var matchC = activeCat === 'all' || cat === activeCat;
      var hide = !(matchQ && matchC);
      card.classList.toggle('hidden-by-search', hide);
      if (!hide) shown += 1;
    });
    empty.hidden = shown !== 0;
  }

  input.addEventListener('input', function() {
    clearTimeout(timer);
    timer = setTimeout(apply, 150);
  });
});
