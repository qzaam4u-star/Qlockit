(function () {
  var v = document.getElementById('rp-vid');
  if (v && matchMedia('(max-width: 620px)').matches) { v.poster = v.dataset.portraitPoster; v.src = v.dataset.portrait; v.play && v.play().catch(function () {}); }
  var I = {
    '🔔': '<path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10 21h4"/>',
    '₹': '<path d="M6 4h12M6 9h12M6 4h3a5 5 0 0 1 0 10H6l8 7"/>',
    '⏱': '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M9 2h6"/>',
    '✓': '<path d="M20 6 9 17l-5-5"/>',
    '☰': '<path d="M4 6h16M4 12h16M4 18h10"/>',
    '%': '<path d="M19 5 5 19"/><circle cx="7" cy="7" r="2.5"/><circle cx="17" cy="17" r="2.5"/>',
    '★': '<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9z"/>',
    '📣': '<path d="M3 11v2a1 1 0 0 0 1 1h3l6 4V6L7 10H4a1 1 0 0 0-1 1zM17 8a5 5 0 0 1 0 8"/>',
    '▦': '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zM18 18h3v3h-3z"/>',
    '💬': '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/>',
    '📈': '<path d="M3 17l6-6 4 4 8-8M15 7h6v6"/>',
    '🤝': '<path d="M17 20v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M9 10a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM23 20v-2a4 4 0 0 0-3-3.9M16 2.1a4 4 0 0 1 0 7.8"/>','_x':'<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.5c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"/>',
    '📞': '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.5c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"/>',
    '✉️': '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>'
  };
  document.querySelectorAll('.rp-ic, .rp-way span').forEach(function (e) {
    var p = I[e.textContent.trim()];
    if (p) e.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + p + '</svg>';
  });
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function count(el) {
    var to = +el.dataset.count, t0 = null;
    if (reduce || !to) { el.textContent = to; return; }
    function f(t) { t0 = t0 || t; var k = Math.min(1, (t - t0) / 1200); el.textContent = Math.round(to * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(f); }
    requestAnimationFrame(f);
  }
  var io = 'IntersectionObserver' in window && new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      if (!e.isIntersecting) return;
      e.target.classList.add('vis');
      e.target.querySelectorAll('[data-count]').forEach(count);
      io.unobserve(e.target);
    });
  }, { threshold: 0.15, rootMargin: '0px 0px -40px 0px' });
  document.querySelectorAll('.rv').forEach(function (e) { io ? io.observe(e) : e.classList.add('vis'); });
  if (!io) document.querySelectorAll('[data-count]').forEach(count);
  var f = document.getElementById('rp-form');
  if (f) f.addEventListener('submit', function (ev) {
    ev.preventDefault();
    var d = new FormData(f), body = 'Name: ' + d.get('name') + '\nRestaurant or stall: ' + d.get('outlet') + '\nMobile: ' + d.get('phone') + '\nArea: ' + (d.get('area') || '') + '\n\n' + (d.get('msg') || 'Please call me back about listing on Qlockit.');
    location.href = 'mailto:qlockitsupport@gmail.com?subject=' + encodeURIComponent('Call back request: ' + d.get('outlet')) + '&body=' + encodeURIComponent(body);
  });
})();
