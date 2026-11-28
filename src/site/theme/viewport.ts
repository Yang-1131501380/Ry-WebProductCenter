export function manualViewport(root?: HTMLElement) {
  const styles = getComputedStyle(document.documentElement)
  return {
    content: document.querySelector<HTMLElement>('[data-site-content]'),
    sidebar: root?.closest<HTMLElement>('#starlight__sidebar'),
    desktop: matchMedia('(min-width: 997px)').matches,
    anchorOffset: parseFloat(styles.getPropertyValue('--ry-anchor-offset')) || 84
  }
}
