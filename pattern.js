// Wall St. Cypher — portal pattern (Dec 13, 2026): live quotes ticker.
// Data source: the SAME real quotes feed the Live Desk uses
// (data/quotes.json, written by the GitHub Actions Yahoo workflow).
// The scroll animation is pure CSS and runs independent of the data —
// motion is decoupled from data. If the feed is unreachable, the
// ticker keeps its honest fallback line and shows NO prices rather
// than inventing any.
(function () {
  var track = document.getElementById('door-ticker-track');
  if (!track) return;
  fetch('data/quotes.json', { cache: 'no-store' })
    .then(function (r) { if (!r.ok) throw new Error('quotes ' + r.status); return r.json(); })
    .then(function (q) {
      var t = (q && q.tickers) || {};
      var syms = Object.keys(t);
      if (!syms.length) return;
      var parts = syms.map(function (s) {
        var d = t[s] || {};
        var px = (typeof d.price === 'number') ? '$' + d.price.toFixed(2) : '—';
        var cp = (typeof d.changePct === 'number') ? ((d.changePct >= 0 ? '▲ +' : '▼ ') + d.changePct.toFixed(2) + '%') : '';
        return s + ' ' + px + (cp ? ' ' + cp : '');
      });
      var line = parts.join(' ★ ') + ' ★ REAL MARKET DATA — YAHOO FINANCE VIA THE QUOTES FEED ★ PRACTICE FUNDS ONLY ★ ';
      track.innerHTML = '';
      var a = document.createElement('span'); a.textContent = line;
      var b = document.createElement('span'); b.textContent = line; b.setAttribute('aria-hidden', 'true');
      track.appendChild(a); track.appendChild(b);
    })
    .catch(function () { /* fallback line in the HTML stays; no fake prices */ });
})();
