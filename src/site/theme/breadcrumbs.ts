import { onPageLoad } from './page-lifecycle'
import { mountBreadcrumbNavigation } from '../../core/site/reading-navigation-client.mjs'

onPageLoad(() => mountBreadcrumbNavigation(document))
