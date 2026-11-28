import { readFileSync } from 'node:fs'
import { siteDataFile } from '../../core/filesystem/paths.mjs'

// Normal routes and Starlight-generated pages (e.g. 404) share the formal model configuration.
export const readSiteData = () => JSON.parse(readFileSync(siteDataFile, 'utf8'))
export const readPublicSiteConfig = () => readSiteData().siteConfig

let routes
export const readPublicRoutes = () => routes ?? (routes = readSiteData().publicRoutes)
