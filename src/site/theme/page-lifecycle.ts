// Bundled scripts execute once; page behaviour is mounted for every route visit.
export function onPageLoad(setup: () => void | (() => void)) {
  let cleanup: void | (() => void)
  const dispose = () => { if (typeof cleanup === 'function') cleanup(); cleanup = undefined }
  document.addEventListener('astro:before-swap', dispose)
  document.addEventListener('astro:page-load', () => { dispose(); cleanup = setup() })
}
