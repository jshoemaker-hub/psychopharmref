/* Newsroom archive: filter cards by desk. */
(function () {
  var btns = document.querySelectorAll('.nw-filter-btn');
  function apply(desk) {
    btns.forEach(function (b) { var on = b.getAttribute('data-desk') === desk; b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', on); });
    var shown = 0;
    document.querySelectorAll('.nw-grid--archive .nw-card').forEach(function (c) {
      var hide = desk !== 'all' && c.getAttribute('data-desk') !== desk;
      c.hidden = hide;
      if (!hide) shown += 1;
    });
    var empty = document.getElementById('nw-filter-empty');
    if (!empty) {
      empty = document.createElement('p');
      empty.id = 'nw-filter-empty';
      empty.className = 'nw-filter-empty';
      empty.textContent = 'No stories match these filters.';
      var grid = document.querySelector('.nw-grid--archive');
      if (grid && grid.parentNode) grid.parentNode.insertBefore(empty, grid.nextSibling);
    }
    empty.hidden = shown !== 0;
  }
  btns.forEach(function (b) { b.addEventListener('click', function () { apply(b.getAttribute('data-desk')); }); });
  var m = location.hash.match(/^#desk-(\w+)/);
  if (m) apply(m[1]);
})();
