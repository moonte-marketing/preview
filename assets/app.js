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

  /* ── Tarjetas de reels: previsualización muda y bajo demanda ── */
  var cards = [].slice.call(document.querySelectorAll('.reel'));
  var reelsBox = document.querySelector('.reels');
  function previewOn(card) {
    if (calm.matches || saveData) return;
    var pv = card.querySelector('video');
    if (!pv.src) { pv.src = pv.dataset.src; }
    card.classList.add('is-previewing');
    pv.play().catch(function () {});
  }
  function previewOff(card) {
    var pv = card.querySelector('video');
    card.classList.remove('is-previewing');
    if (pv.src) { pv.pause(); }
  }
  cards.forEach(function (card) {
    card.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') previewOn(card); });
    card.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') previewOff(card); });
    card.addEventListener('focus', function () { if (fine.matches) previewOn(card); });
    card.addEventListener('blur', function () { if (fine.matches) previewOff(card); });
  });

  /* En pantallas táctiles: se previsualiza el reel que queda centrado en el carrusel */
  var countNum = document.querySelector('.reels-count b'), countBar = document.querySelector('.reels-count .hs-bar i');
  function touchFocus() {
    if (fine.matches) return;
    var box = reelsBox.getBoundingClientRect(), mid = box.left + box.width / 2, best = null, bestD = 1e9;
    cards.forEach(function (c) { var r = c.getBoundingClientRect(); var d = Math.abs(r.left + r.width / 2 - mid); if (d < bestD) { bestD = d; best = c; } });
    var inView = box.top < window.innerHeight * 0.8 && box.bottom > window.innerHeight * 0.2;
    cards.forEach(function (c) { if (c === best && inView) previewOn(c); else previewOff(c); });
    var i = cards.indexOf(best);
    if (countNum && i >= 0) { countNum.textContent = ('0' + (i + 1)).slice(-2); countBar.style.transform = 'scaleX(' + ((i + 1) / cards.length) + ')'; }
  }
  var tfRaf = 0;
  function queueTouchFocus() { if (!tfRaf) tfRaf = requestAnimationFrame(function () { tfRaf = 0; touchFocus(); }); }
  reelsBox.addEventListener('scroll', queueTouchFocus, { passive: true });
  window.addEventListener('scroll', queueTouchFocus, { passive: true });
  window.addEventListener('resize', queueTouchFocus);

  /* Cursor "Ver reel" sobre las tarjetas (solo mouse) */
  var cur = document.querySelector('.reel-cursor'), cx = 0, cy = 0, tx = 0, ty = 0, curOn = false, curRaf = 0;
  function curLoop() {
    cx += (tx - cx) * 0.22; cy += (ty - cy) * 0.22;
    cur.style.transform = 'translate3d(' + cx + 'px,' + cy + 'px,0)';
    if (curOn || Math.abs(tx - cx) > 0.5) curRaf = requestAnimationFrame(curLoop); else curRaf = 0;
  }
  if (cur) {
    reelsBox.addEventListener('pointermove', function (e) {
      if (e.pointerType !== 'mouse' || calm.matches) return;
      tx = e.clientX; ty = e.clientY;
      var over = !!e.target.closest('.reel-media');
      if (over && !curOn) { cx = tx; cy = ty; }
      curOn = over; cur.classList.toggle('on', over);
      if (!curRaf) curRaf = requestAnimationFrame(curLoop);
    });
    reelsBox.addEventListener('pointerleave', function () { curOn = false; cur.classList.remove('on'); });
  }

  /* ── Reel abierto debajo de las tarjetas ── */
  var stage = document.getElementById('reel-stage');
  var sp = stage.querySelector('.stage-player');
  var ctl = controls(sp), vv = ctl.video;
  var cur_i = -1;
  var q = function (s) { return stage.querySelector(s); };
  function fill(i) {
    var r = REELS[i];
    cur_i = i;
    vv.pause();
    vv.dataset.dur = r.dur;
    vv.poster = r.poster;
    vv.src = r.src;
    q('.stage-count b').textContent = ('0' + (i + 1)).slice(-2);
    q('.stage-kind').textContent = r.kind;
    q('.stage-title').textContent = r.title;
    q('.stage-need').textContent = r.need;
    q('.stage-does').textContent = r.does;
    q('.stage-tags').textContent = r.tags;
    q('.stage-apply').textContent = r.apply;
    q('.stage-cta').href = r.wa;
    stage.setAttribute('aria-label', 'Reel ' + (i + 1) + ' de ' + REELS.length + ': ' + r.kind);
    cards.forEach(function (c, k) { c.setAttribute('aria-expanded', k === i ? 'true' : 'false'); c.classList.toggle('is-active', k === i); });
    ctl.sync();
  }
  function playWithSound() {
    vv.muted = false;
    vv.play().catch(function () { vv.muted = true; vv.play().catch(function () {}); });
  }
  function openStage(i) {
    cards.forEach(previewOff);
    var wasHidden = stage.hidden;
    fill(i);
    stage.hidden = false;
    if (wasHidden && !calm.matches) { stage.classList.remove('is-in'); void stage.offsetWidth; stage.classList.add('is-in'); }
    sp.scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth', block: 'center' });
    playWithSound();
  }
  function closeStage() {
    vv.pause();
    vv.removeAttribute('src'); vv.load();
    stage.hidden = true;
    var card = cards[cur_i];
    cards.forEach(function (c) { c.setAttribute('aria-expanded', 'false'); c.classList.remove('is-active'); });
    if (card) { card.scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth', block: 'nearest' }); card.focus({ preventScroll: true }); }
  }
  function step(d) { fill((cur_i + d + REELS.length) % REELS.length); playWithSound(); }
  cards.forEach(function (card) {
    card.setAttribute('aria-controls', 'reel-stage');
    card.setAttribute('aria-expanded', 'false');
    card.addEventListener('click', function () { openStage(+card.dataset.reel); });
  });
  q('[data-close]').addEventListener('click', closeStage);
  q('[data-prev]').addEventListener('click', function () { step(-1); });
  q('[data-next]').addEventListener('click', function () { step(1); });
  stage.addEventListener('keydown', function (e) {
    if (e.target.tagName === 'INPUT') return;
    if (e.key === 'ArrowRight') { e.preventDefault(); step(1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1); }
    else if (e.key === 'Escape') { closeStage(); }
  });
  document.querySelectorAll('[data-open]').forEach(function (b) {
    b.addEventListener('click', function () { openStage(+b.dataset.open); });
  });
  /* Si el reel sale de la pantalla, se pausa */
  new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (!e.isIntersecting && !vv.paused) vv.pause(); });
  }, { threshold: 0.2 }).observe(sp);

  touchFocus();
})();
