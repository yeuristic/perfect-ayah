if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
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
