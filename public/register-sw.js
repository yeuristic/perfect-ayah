(function () {
  if (typeof window === 'undefined') return;

  var CHUNK_RELOAD_KEY = 'perfect-ayah-chunk-reload-ts';
  var CHUNK_RELOAD_COOLDOWN_MS = 15000;
  var CHUNK_ERROR_RE =
    /AsyncRequireError|ChunkLoadError|Loading module|Loading chunk|did not finish registering|Requiring unknown module|Cannot import module|Failed to fetch dynamically imported module/i;

  function tryReloadForStaleChunk() {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
    try {
      var lastTs = Number(window.sessionStorage.getItem(CHUNK_RELOAD_KEY) || '0');
      var now = Date.now();
      if (Number.isFinite(lastTs) && now - lastTs < CHUNK_RELOAD_COOLDOWN_MS) {
        return;
      }
      window.sessionStorage.setItem(CHUNK_RELOAD_KEY, String(now));
    } catch (_err) {
      // Ignore storage access errors; fall through to one-shot reload if needed.
    }
    window.location.reload();
  }

  function isChunkErrorLike(err, fallbackMsg) {
    var name = err && typeof err.name === 'string' ? err.name : '';
    var msg = err && typeof err.message === 'string' ? err.message : fallbackMsg || '';
    return CHUNK_ERROR_RE.test(name) || CHUNK_ERROR_RE.test(msg);
  }

  window.addEventListener(
    'error',
    function (event) {
      var target = event && event.target;
      if (target && target !== window) {
        var tag = target.tagName;
        var assetUrl = (tag === 'SCRIPT' && target.src) || (tag === 'LINK' && target.href) || '';
        if (assetUrl && assetUrl.indexOf('/_expo/static/') !== -1) {
          tryReloadForStaleChunk();
          return;
        }
      }
      if (isChunkErrorLike(event && event.error, event && event.message)) {
        tryReloadForStaleChunk();
      }
    },
    true
  );

  window.addEventListener('unhandledrejection', function (event) {
    var reason = event && event.reason;
    var fallback = typeof reason === 'string' ? reason : '';
    if (isChunkErrorLike(reason, fallback)) {
      tryReloadForStaleChunk();
    }
  });

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker
        .register('/sw.js')
        .then(function (registration) {
          registration.update();
        })
        .catch(function (err) {
          console.warn('Service worker registration failed:', err);
        });
    });
  }
})();
