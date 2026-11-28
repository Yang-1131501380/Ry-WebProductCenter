// Chapter IDs in the frozen index are validated before Astro runs.
import { readFile } from 'node:fs/promises'
import path from 'node:path'

export async function GET({ site }) {
  const manuals = JSON.parse(await readFile(path.join(process.env.COLLAB_BUILD_INPUT, 'index.json'), 'utf8'))
  const base = import.meta.env.BASE_URL.replace(/\/$/,'') + '/'
  const routes = [base, ...manuals.flatMap(m => m.chapters.map(c => c.route ?? `${base}${c.id}/`))]
  return new Response(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${routes.map(route => `<url><loc>${new URL(route, site).href}</loc></url>`).join('')}</urlset>`)
}
