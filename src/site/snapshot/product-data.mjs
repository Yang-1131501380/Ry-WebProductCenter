import { join } from 'node:path'
import { readFile } from 'node:fs/promises'

export async function allProductEntries(input) {
  let products
  try { products = JSON.parse(await readFile(join(input, 'products.json'), 'utf8')) }
  catch (error) { if (error.code === 'ENOENT') return []; throw error }
  return products.flatMap(({product_id, line, card_url, locales}) => locales
    .filter(locale => locale.entry_url && card_url)
    .map(({language, name, description, entry_url}) => ({
      id: product_id, line, language, name, description, href: entry_url, image: card_url,
    })))
}
