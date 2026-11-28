import chapterCss from '../../../core/content/collab-chapter.css?raw'
import { frozenDownloadDocument, frozenDownloadPaths } from '../../build/frozen-downloads.mjs'

export function getStaticPaths() {
  return frozenDownloadPaths(process.env.COLLAB_BUILD_INPUT)
}

export async function GET({ props: { page } }) {
  const html = await frozenDownloadDocument(process.env.COLLAB_BUILD_INPUT, page, chapterCss)
  return new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8' } })
}
