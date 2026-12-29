// Apply only an explicit user choice before the first paint.
try {
  if (localStorage.getItem('pulse.theme') === 'dark') {
    document.documentElement.dataset.catTheme = 'dark';
  }
} catch {
  // Storage is optional. The HTML defaults to light.
}
