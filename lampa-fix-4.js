/* Lampa: во время видео прячет нижнюю панель и поворачивает и уменьшает плеер (версия 4) */
(function () {
  'use strict';

  if (window.lampa_fix4) return;
  window.lampa_fix4 = true;

  // размер кнопок и подписей плеера: 1 = как было, 0.7 = меньше на 30%
  var SIZE = 0.5;

  // эти окна тоже открываются снизу, их не трогаем
  var KEEP = '.player, .selectbox, .modal, .settings, .noty';
  var hidden = [];
  var rotated = false;

  // действует только пока экран остаётся вертикальным
  var style = document.createElement('style');
  style.textContent =
    '@media (orientation: portrait) {' +
    'body.lampa-fix-rotate .player{position:fixed!important;top:0!important;left:100vw!important;' +
    'width:100vh!important;height:100vw!important;transform-origin:0 0!important;' +
    'transform:rotate(90deg)!important}' +
    'body.lampa-fix-rotate .player video{position:fixed!important;top:0!important;left:0!important;' +
    'width:100vh!important;height:100vw!important;margin:0!important;' +
    'transform:none!important;object-fit:contain!important}' +
    '}';
  document.head.appendChild(style);

  // кеш навигационных баров — они не меняются после загрузки приложения
  var cachedNavBars = null;

  function getNavBars() {
    if (!cachedNavBars) {
      cachedNavBars = document.querySelectorAll('.navigation-bar');
    }
    return cachedNavBars;
  }

  function visibleVideos() {
    return Array.prototype.filter.call(document.querySelectorAll('video'), function (v) {
      return v.getBoundingClientRect().height > 0;
    });
  }

  // быстрая проверка: есть ли вообще элемент video в DOM
  function hasAnyVideo() {
    return document.querySelector('video') !== null;
  }

  function hide(el) {
    var known = hidden.some(function (item) { return item.el === el; });
    if (!known) {
      hidden.push({
        el: el,
        value: el.style.getPropertyValue('display'),
        priority: el.style.getPropertyPriority('display')
      });
    }
    el.style.setProperty('display', 'none', 'important');
  }

  function hideBars() {
    Array.prototype.forEach.call(getNavBars(), hide);

    var height = window.innerHeight;
    var limit = height * 0.3;

    [0.17, 0.39, 0.5, 0.61, 0.83].forEach(function (x) {
      var el = document.elementFromPoint(window.innerWidth * x, height - 40);
      if (!el || el === document.body || el === document.documentElement) return;
      if (el.tagName === 'VIDEO' || el.closest(KEEP)) return;

      while (el.parentElement && el.parentElement !== document.body &&
             el.parentElement.getBoundingClientRect().height < limit) {
        el = el.parentElement;
      }
      if (el.getBoundingClientRect().height < limit) hide(el);
    });
  }

  function showBars() {
    hidden.forEach(function (item) {
      if (item.value) item.el.style.setProperty('display', item.value, item.priority);
      else item.el.style.removeProperty('display');
    });
    hidden = [];
    // сбрасываем кеш: после скрытия/показа панелей DOM мог измениться
    cachedNavBars = null;
  }

  // системный поворот: поддерживается не всеми приложениями
  function lockLandscape() {
    try {
      var result = window.screen.orientation.lock('landscape');
      if (result && result.catch) result.catch(function () {});
    } catch (e) {}
  }

  function unlock() {
    try { window.screen.orientation.unlock(); } catch (e) {}
  }

  function shrinkControls(video) {
    var player = video.closest('.player');
    if (!player) return;

    var parts = player.querySelectorAll('.player-panel, .player-info');
    // запасной вариант: всё внутри плеера, кроме самой картинки
    if (!parts.length) {
      parts = Array.prototype.filter.call(player.children, function (el) {
        return el.tagName !== 'VIDEO' && !el.querySelector('video');
      });
    }
    Array.prototype.forEach.call(parts, function (el) { el.style.zoom = SIZE; });
  }

  // на главном экране видео нет — интервал делает только одну дешёвую проверку
  // и пропускает весь тяжёлый layout-reflow
  setInterval(function () {
    // если в DOM нет ни одного <video> — выходим немедленно, не трогаем layout
    if (!hasAnyVideo()) {
      if (rotated) {
        rotated = false;
        document.body.classList.remove('lampa-fix-rotate');
        unlock();
        showBars();
      }
      return;
    }

    var videos = visibleVideos();
    var inPlayer = videos.some(function (v) { return !!v.closest('.player'); });
    var playing = videos.some(function (v) { return !v.paused && !v.muted; });

    if (inPlayer || playing) hideBars();
    else showBars();

    videos.forEach(shrinkControls);

    if (inPlayer === rotated) return;
    rotated = inPlayer;
    document.body.classList.toggle('lampa-fix-rotate', inPlayer);
    if (inPlayer) lockLandscape();
    else unlock();
  }, 1000);
})();
