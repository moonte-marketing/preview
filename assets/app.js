/* Moonte Marketing — interacción del portafolio */
(function () {
  'use strict';
  var REELS = JSON.parse(document.getElementById('reels-data').textContent);
  var calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  var fine = window.matchMedia('(hover: hover) and (pointer: fine)');
  var saveData = !!(navigator.connection && navigator.connection.saveData);
  var root = document.documentElement;

  /* ── Portada: el reel de fondo solo corre si se ve y si no se pidió menos movimiento ── */
  var heroVideo = document.querySelector('.hero-video');
  if (heroVideo) {
    var heroIO = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (e.isIntersecting && !calm.matches) heroVideo.play().catch(function () {});
        else heroVideo.pause();
      });
    }, { threshold: 0.15 });
    heroIO.observe(heroVideo);
  }

  /* ── Controles propios del reproductor (sin pantalla completa) ── */
  var I = {
    play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/></svg>',
    pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.5 5.5h3v13h-3zM13.5 5.5h3v13h-3z" fill="currentColor"/></svg>',
    vol: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor"/><path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>',
    mute: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor"/><path d="M16 9.5l5 5M21 9.5l-5 5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>'
  };
  function fmt(s) { s = Math.max(0, Math.floor(s || 0)); return Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2); }
  function controls(p) {
    var v = p.querySelector('video'), timer;
    v.controls = false;
    var big = document.createElement('button');
    big.type = 'button'; big.className = 'vbig'; big.innerHTML = I.play; big.setAttribute('aria-label', 'Reproducir video');
    var bar = document.createElement('div'); bar.className = 'vctl';
    bar.innerHTML = '<button type="button" class="vbtn vpp" aria-label="Reproducir">' + I.play + '</button>' +
      '<input class="vseek" type="range" min="0" max="1000" step="1" value="0" aria-label="Progreso del video">' +
      '<span class="vtime">0:00 / 0:00</span>' +
      '<button type="button" class="vbtn vmt" aria-label="Silenciar">' + I.vol + '</button>' +
      '<input class="vvol" type="range" min="0" max="1" step="0.05" value="1" aria-label="Volumen">';
    p.appendChild(big); p.appendChild(bar);
    var pp = bar.querySelector('.vpp'), seek = bar.querySelector('.vseek'), time = bar.querySelector('.vtime'),
        mt = bar.querySelector('.vmt'), vol = bar.querySelector('.vvol');
    function dur() { return v.duration || +v.dataset.dur || 0; }
    function toggle() { if (v.paused || v.ended) v.play(); else v.pause(); }
    function wake() { p.classList.remove('idle'); clearTimeout(timer); timer = setTimeout(function () { if (!v.paused) p.classList.add('idle'); }, 2600); }
    function sync() {
      var d = dur(), f = d ? v.currentTime / d : 0;
      seek.value = Math.round(f * 1000); seek.style.setProperty('--p', (f * 100) + '%');
      time.textContent = fmt(v.currentTime) + ' / ' + fmt(Math.round(d));
    }
    function syncVol() {
      var m = v.muted || v.volume === 0;
      mt.innerHTML = m ? I.mute : I.vol; mt.setAttribute('aria-label', m ? 'Activar sonido' : 'Silenciar');
      vol.value = m ? 0 : v.volume; vol.style.setProperty('--p', (m ? 0 : v.volume * 100) + '%');
    }
    big.addEventListener('click', function () { v.play(); });
    pp.addEventListener('click', toggle);
    v.addEventListener('click', function () { if (!v.paused && p.classList.contains('idle')) wake(); else toggle(); });
    v.addEventListener('play', function () { p.classList.add('playing'); pp.innerHTML = I.pause; pp.setAttribute('aria-label', 'Pausar'); wake(); });
    v.addEventListener('pause', function () { p.classList.remove('playing', 'idle'); pp.innerHTML = I.play; pp.setAttribute('aria-label', 'Reproducir'); });
    ['timeupdate', 'loadedmetadata', 'emptied'].forEach(function (ev) { v.addEventListener(ev, sync); });
    v.addEventListener('volumechange', syncVol);
    seek.addEventListener('input', function () { var d = dur(); if (d) v.currentTime = seek.value / 1000 * d; sync(); wake(); });
    mt.addEventListener('click', function () { if (v.muted || v.volume === 0) { v.muted = false; if (v.volume === 0) v.volume = 1; } else v.muted = true; wake(); });
    vol.addEventListener('input', function () { v.volume = +vol.value; v.muted = +vol.value === 0; wake(); });
    p.addEventListener('pointermove', wake);
    p.addEventListener('touchstart', wake, { passive: true });
    p.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    v.addEventListener('dblclick', function (e) { e.preventDefault(); });
    v.addEventListener('webkitbeginfullscreen', function () { setTimeout(function () { if (v.webkitDisplayingFullscreen) v.webkitExitFullscreen(); }, 0); });
    sync(); syncVol();
    return { video: v, sync: sync };
  }
  document.addEventListener('fullscreenchange', function () {
    var fs = document.fullscreenElement; if (fs && fs.tagName === 'VIDEO') document.exitFullscreen();
  });

  /* ── Carrusel de reels ── */
  var car = document.querySelector('.car'), track = car.querySelector('.car-track');
  var slides = [].slice.call(track.querySelectorAll('.car-slide'));
  var players = slides.map(function (sl) { return controls(sl.querySelector('.player')).video; });
  var num = car.querySelector('.hs-count b'), bar = car.querySelector('.hs-bar i');
  var active = -1, inView = false, userPaused = {}, raf = 0;

  /* Un solo video con sonido a la vez */
  players.forEach(function (v, i) {
    v.addEventListener('play', function () { players.forEach(function (o) { if (o !== v && !o.paused) o.pause(); }); });
    v.addEventListener('pause', function () { if (i === active && inView && !v.ended && v.dataset.auto !== '1') userPaused[i] = true; v.dataset.auto = ''; });
    v.addEventListener('play', function () { userPaused[i] = false; });
  });
  function autoplay(i) {
    var v = players[i];
    if (!v || calm.matches || saveData || userPaused[i]) return;
    if (v.paused) { v.muted = true; v.play().catch(function () {}); }
  }
  function stopOthers(i) {
    players.forEach(function (v, k) { if (k !== i && !v.paused) { v.dataset.auto = '1'; v.pause(); } });
  }
  function centerOf(i) { var sl = slides[i]; return sl.offsetLeft + sl.offsetWidth / 2 - track.clientWidth / 2; }
  function go(i) {
    i = Math.max(0, Math.min(slides.length - 1, i));
    track.scrollTo({ left: centerOf(i), behavior: calm.matches ? 'auto' : 'smooth' });
  }
  function frame() {
    raf = 0;
    var mid = track.scrollLeft + track.clientWidth / 2, best = 0, bestD = 1e9;
    slides.forEach(function (sl, i) {
      var c = sl.offsetLeft + sl.offsetWidth / 2, d = (c - mid) / (sl.offsetWidth + 40);
      var k = Math.min(1, Math.abs(d));
      if (Math.abs(d) < bestD) { bestD = Math.abs(d); best = i; }
      sl.firstElementChild.style.transform = calm.matches ? '' : 'scale(' + (1 - k * 0.14).toFixed(4) + ')';
      sl.firstElementChild.style.opacity = (1 - k * 0.55).toFixed(3);
    });
    if (best !== active) {
      active = best;
      slides.forEach(function (sl, i) { sl.classList.toggle('is-active', i === active); sl.setAttribute('aria-hidden', i === active ? 'false' : 'true'); });
      num.textContent = ('0' + (active + 1)).slice(-2);
      bar.style.transform = 'scaleX(' + ((active + 1) / slides.length) + ')';
      stopOthers(active);
      if (inView) autoplay(active);
    }
  }
  function queue() { if (!raf) raf = requestAnimationFrame(frame); }
  track.addEventListener('scroll', queue, { passive: true });
  window.addEventListener('resize', function () { track.scrollLeft = centerOf(Math.max(active, 0)); queue(); });

  /* Tocar un reel de costado lo trae al centro */
  slides.forEach(function (sl, i) {
    sl.addEventListener('click', function (e) {
      if (i !== active) { e.preventDefault(); e.stopPropagation(); go(i); }
    }, true);
  });
  car.querySelectorAll('[data-car]').forEach(function (b) {
    b.addEventListener('click', function () { go(active + (+b.dataset.car)); });
  });
  track.addEventListener('keydown', function (e) {
    if (e.target.tagName === 'INPUT') return;
    if (e.key === 'ArrowRight') { e.preventDefault(); go(active + 1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); go(active - 1); }
  });

  /* El reel del centro corre solo cuando el carrusel está a la vista; al salir, se pausa */
  new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      inView = e.isIntersecting;
      if (inView) autoplay(active);
      else players.forEach(function (v) { if (!v.paused) { v.dataset.auto = '1'; v.pause(); } });
    });
  }, { threshold: 0.45 }).observe(track);

  /* "Ver reel" de la portada: lleva al carrusel con el reel institucional al centro */
  document.querySelectorAll('[data-open]').forEach(function (b) {
    b.addEventListener('click', function () {
      track.scrollLeft = centerOf(+b.dataset.open); queue();
      car.scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth', block: 'center' });
    });
  });

  track.scrollLeft = centerOf(Math.floor(slides.length / 2));
  frame();
})();
