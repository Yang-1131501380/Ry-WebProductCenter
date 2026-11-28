import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import MarkdownIt from 'markdown-it'
import { safePath } from '../filesystem/resource-files.mjs'
import { projectRoot } from '../filesystem/paths.mjs'
import { safeLink, safeAsset } from './config-model.mjs'
import { layoutCss } from '../theme/layout.mjs'
import { englishPath, englishUi } from './localization.mjs'
export const escapeHtml=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
// 公开站与冻结预览共用法律信息，始终转义可编辑的站点文本。
export function renderSiteLegalFooter(site={}) {
  const copyright = site.footer || '©2025深圳市睿研智能控制有限公司'
  return `<footer class="site-legal-footer" data-site-footer><div class="site-legal-footer__inner"><p class="site-footer-text">${escapeHtml(copyright)}</p>${site.icp ? `<a class="site-icp" href="https://beian.miit.gov.cn/" target="_blank" rel="noopener noreferrer">${escapeHtml(site.icp)}</a>` : ''}</div></footer>`
}
export function assetFile(root,value) {
  safeAsset(value)
  return value.startsWith('/site-assets/')?safePath(root,'content/site-definitions/site-assets/'+value.slice(13)):safePath(root,'src/site/theme/assets/'+value)
}
export function assetData(root,value,{assetUrls}={}) {
  if(!value)return ''
  const file=assetFile(root,value),ext=path.extname(file).slice(1).toLowerCase()
  const source=path.relative(root,file).replaceAll('\\','/')
  if(source.startsWith('content/')&&assetUrls?.[source])return assetUrls[source]
  const mime={jpg:'jpeg',jpeg:'jpeg',png:'png',gif:'gif',webp:'webp',avif:'avif'}[ext]
  if(!mime)throw new Error('站点图片只允许 PNG、JPEG、GIF、WebP 和 AVIF。')
  return `data:image/${mime};base64,${readFileSync(file).toString('base64')}`
}
export function blockStyle(style={}) {
  const properties={fontSize:'font-size',padding:'padding',gap:'gap',radius:'border-radius',height:'min-height'}
  return Object.entries(style).map(([key,value])=>{
    if(properties[key])return `${properties[key]}:${Number(value)}px`
    if(key==='imageWidth')return `--site-image-width:${Number(value)}%`
    if(['color','background','borderColor'].includes(key))return `${key==='borderColor'?'border-color':key}:${value}`
    if(key==='align')return `text-align:${value}`
    if(key==='weight')return `font-weight:${Number(value)}`
    if(key==='fit')return `--site-image-fit:${value}`
    return ''
  }).filter(Boolean).join(';')
}
const md=new MarkdownIt({html:false,linkify:false,breaks:true})
const originalLink=md.renderer.rules.link_open??((tokens,index,options,_env,self)=>self.renderToken(tokens,index,options))
md.renderer.rules.link_open=(tokens,index,options,env,self)=>{safeLink(tokens[index].attrGet('href'));return originalLink(tokens,index,options,env,self)}
md.renderer.rules.image=()=>{throw new Error('富文本区块请使用独立图片区块上传图片。')}
export function categoryIconFile(category) {
  const id=category?.id
  // Hands and grippers have opaque line artwork matching the reference card;
  // the white icon-* variants are only a fallback for the other categories.
  if(id&&['hands','grippers'].includes(id))return `categories/home-${id}.png`
  const image=category?.image
  if(image&&/\.(?:png|jpe?g|webp|avif|gif)$/i.test(image))return image
  if(!id)return ''
  return `categories/icon-${id}.png`
}
export function categoryIcon(root,category,config={}) {
  const file=categoryIconFile(category)
  return file?assetData(root,file,config):''
}
export function cardArtworkFile(root,id) {
  const file=`card-artwork/${id}.webp`
  safeAsset(file)
  return existsSync(safePath(root,'src/site/theme/assets/'+file,{optional:true}))?file:'card-artwork/placeholder.webp'
}
export function renderCardArtwork(root,id,alt,{home=false,assetUrls}={}) {
  return `<img class="site-card-artwork" src="${assetData(root,cardArtworkFile(root,id),{assetUrls})}" alt="${escapeHtml(alt)}" width="${home?816:2106}" height="${home?1104:774}" decoding="async" draggable="false" />`
}
export function renderHomeCategoryCard(root,category,config={}) {
  // One card structure for both locales: artwork geometry is CSS, copy is text.
  const english=config.locale==='en'
  const action=english?englishUi.browseProducts:'了解更多'
  const href=english?englishPath(`/categories/${category.id}.html`):`/categories/${escapeHtml(category.id)}.html`
  const label=english?`${category.name}: ${category.description}`:`${category.name}：${category.description}，${action}`
  return `<a class="home-category-card" data-category-id="${escapeHtml(category.id)}" href="${href}" aria-label="${escapeHtml(label)}"><img class="home-category-card__icon" src="${categoryIcon(root,category,config)}" alt="" aria-hidden="true" decoding="async" draggable="false" /><h2 class="home-category-card__title">${escapeHtml(category.name)}</h2><p class="home-category-card__description">${escapeHtml(category.description)}</p><span class="home-category-card__action">${escapeHtml(action)}</span></a>`
}
const categoryCardActionBoxes = Object.freeze({
  'ry-h1-16-a2': [50.281, 59.572, 27.821, 14.67],
  'ry-h2-a1': [48.266, 59.572, 27.821, 14.67],
  'ry-h5': [50.281, 59.572, 27.821, 14.67],
  'ry-h6': [48.266, 59.572, 27.821, 14.67],
  'ry-h1-16': [50.281, 59.572, 27.821, 14.67],
  'ry-h2': [48.266, 59.572, 27.821, 14.67],
  'ry-j1-0102-120': [50.281, 59.572, 27.821, 14.67],
  'ry-j1-0102-110': [48.266, 59.572, 27.821, 14.67],
  'ry-j1-0102-90': [50.612, 60.087, 27.821, 14.67],
  'aq-servo': [50.281, 59.572, 27.821, 14.67],
  'ar-servo': [48.266, 59.572, 27.821, 14.67],
  'ry-e1': [50.291, 59.572, 27.821, 14.67],
  ethercat: [53.515, 59.572, 27.821, 14.67]
})
const categoryCardTitleBoxes = Object.freeze({
  'aq-servo': [40.869, 33.292, 52.015, 12.437],
  'ar-servo': [40.915, 33.059, 51.673, 12.437]
})
const categoryPlaceholderArtwork = Object.freeze({
  hands: ['placeholder-hands-left', 'placeholder-hands-right'],
  grippers: ['placeholder-grippers-right']
})
export function renderProductCards(root,config,entries,descriptions={},options={}) {
  const pageSize = Number(options.pageSize) > 0 ? Number(options.pageSize) : 0
  const english=config.locale==='en'
  return entries.filter(p=>p.visible!==false&&!p.archived).map((p,index)=>{
    const page = pageSize ? Math.floor(index / pageSize) + 1 : 1
    const pageAttrs = pageSize ? ` data-product-page="${page}"${page > 1 ? ' hidden' : ''}` : ''
    const title = p.cardTitle || p.title
    const translatedCardTitle = english ? englishUi.productCardTitles[p.slug] : ''
    const visualTitle = translatedCardTitle || title
    // The Chinese reference button reads 获取产品文档 without the model prefix;
    // English uses the same shared button with its translated copy.
    const action = english ? (p.cardAction || englishUi.viewDocumentation) : '获取产品文档'
    const href = english ? englishPath(`/products/${p.slug}/index.html`) : `/products/${escapeHtml(p.slug)}/index.html`
    const label = english
      ? `${visualTitle}, ${p.title}, ${action}`
      : `${visualTitle}，${p.description || descriptions[p.slug] || '产品介绍与使用手册'}，${action}`
    const channelVersions = p.slug === 'ethercat'
      ? [{ slug: 'ethercat', text: english ? englishUi.ethercatChannels.single : '单通道' }, { slug: 'ethercat-dual', text: english ? englishUi.ethercatChannels.dual : '双通道' }]
      : null
    const actionBox = pageSize && !channelVersions ? categoryCardActionBoxes[p.slug] : null
    const useReferenceArtwork = Boolean(actionBox)
    const titleBox = pageSize ? categoryCardTitleBoxes[p.slug] : null
    const artworkVariant = translatedCardTitle && titleBox ? '-en' : ''
    const image = useReferenceArtwork
      ? `<img class="category-product-card__artwork" src="${assetData(root,`card-artwork/category/${p.slug}${artworkVariant}.webp`,config)}" alt="" aria-hidden="true" decoding="async" draggable="false" />`
      : p.image ? `<img class="category-product-card__image" src="${assetData(root,p.image,config)}" alt="" aria-hidden="true" decoding="async" draggable="false" />` : ''
    const actionStyle = english && actionBox
      ? ` style="--category-action-left:${actionBox[0]}%;--category-action-top:${actionBox[1]}%;--category-action-width:${actionBox[2]}%;--category-action-height:${actionBox[3]}%"`
      : ''
    const titleStyle = english && translatedCardTitle && titleBox
      ? ` style="--category-title-left:${titleBox[0]}%;--category-title-top:${titleBox[1]}%;--category-title-width:${titleBox[2]}%;--category-title-height:${titleBox[3]}%"`
      : ''
    const titleCopy = titleStyle ? `<span class="category-product-card__title category-product-card__title--reference"${titleStyle}>${escapeHtml(translatedCardTitle)}</span>` : ''
    const copy = useReferenceArtwork
      ? english ? `${titleCopy}<span class="category-product-card__action category-product-card__action--reference"${actionStyle}>${escapeHtml(action)}</span>` : ''
      : `<div class="category-product-card__copy"><h2 class="category-product-card__title">${escapeHtml(title)}</h2><span class="category-product-card__action">${escapeHtml(action)}</span></div>`
    const artworkClass = useReferenceArtwork ? ' category-product-link--reference-artwork' : ''
    if (channelVersions) {
      const links = channelVersions.map(version => {
        const route = `/products/${version.slug}/index.html`
        return `<a class="category-product-card__action" href="${english ? englishPath(route) : route}" aria-label="EtherCAT · ${escapeHtml(version.text)}">${escapeHtml(version.text)}</a>`
      }).join('')
      return `<div class="category-product-link category-product-link--versions" data-product-slug="ethercat"${pageAttrs} role="group" aria-label="EtherCAT">${image}<div class="category-product-card__copy"><h2 class="category-product-card__title">${escapeHtml(title)}</h2><div class="category-product-card__versions">${links}</div></div></div>`
    }
    return `<a class="category-product-link${artworkClass}" data-product-slug="${escapeHtml(p.slug)}"${pageAttrs} href="${href}" aria-label="${escapeHtml(label)}">${image}${copy}</a>`
  }).join('\n')
}
export function renderPlaceholderCards(count=1,options={}) {
  const root = options.root ?? projectRoot
  const page = options.page
  const attrs = page ? ` data-product-page="${page}"${page > 1 ? ' hidden' : ''}` : ''
  const english = options.locale==='en'
  const label = english ? englishUi.comingSoon : '更多新品敬请期待'
  const artwork = categoryPlaceholderArtwork[options.categoryId] ?? []
  return Array.from({length:Math.max(0,count)},(_,index)=>{
    const image = artwork[index]
    if (image) return `<div class="category-product-link category-product-link--placeholder category-product-link--reference-artwork"${attrs} role="status" aria-label="${escapeHtml(label)}"><img class="category-product-card__artwork" src="${assetData(root,`card-artwork/category/${image}${english?'-en':''}.webp`,options)}" alt="" aria-hidden="true" decoding="async" draggable="false" />${english?`<span class="category-product-card__placeholder category-product-card__placeholder--reference">${escapeHtml(label)}</span>`:''}</div>`
    const spacingClass = english ? '' : ' category-product-card__placeholder--zh'
    return `<div class="category-product-link category-product-link--placeholder"${attrs}><span class="category-product-card__placeholder${spacingClass}">${escapeHtml(label)}</span></div>`
  }).join('\n')
}
export function renderCategoryProductGrid(root,config,entries,descriptions={},options={}) {
  const listed=entries.filter(p=>p.visible!==false&&!p.archived)
  const singleRow=options.singleRow===true&&listed.length<=2
  const pageSize=4
  const pageCount=Math.max(1,Math.ceil(listed.length/pageSize))
  const categoryId = listed[0]?.categoryId
  const cards=renderProductCards(root,config,listed,descriptions,{pageSize})
  const empty=singleRow?'':renderPlaceholderCards(pageCount*pageSize-listed.length,{page:pageCount,root,locale:config.locale,categoryId,assetUrls:config.assetUrls})
  const arrow = direction => `<svg class="category-pagination__arrow-icon" viewBox="0 0 95 96" width="95" height="96" fill="none" aria-hidden="true" focusable="false"><rect x="1.5" y="1.5" width="92" height="93" rx="7" stroke="currentColor" stroke-width="2"/><path d="${direction === 'prev' ? 'm56.5 29.5-18 18.5 18 18.5' : 'm38.5 29.5 18 18.5-18 18.5'}" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>`
  const english=config.locale==='en'
  const pagination=pageCount>1?`<nav class="category-pagination" data-category-pagination data-page-count="${pageCount}"${english?' data-page-status-template="Page {current} of {total}"':''} aria-label="${english?englishUi.productPagination:'产品分页'}"><a class="category-pagination__arrow category-pagination__arrow--prev" data-category-page-link="prev" href="?page=1" aria-label="${english?englishUi.previousPage:'上一页'}" aria-disabled="true" tabindex="-1">${arrow('prev')}</a><span class="category-pagination__status" data-category-page-status aria-live="polite" aria-atomic="true">${english?`Page 1 of ${pageCount}`:`第 1 / ${pageCount} 页`}</span><a class="category-pagination__arrow category-pagination__arrow--next" data-category-page-link="next" href="?page=2" aria-label="${english?englishUi.nextPage:'下一页'}">${arrow('next')}</a></nav>`:''
  const emptyState=english&&!listed.length?`<p class="category-empty-state" role="status">${englishUi.noDocumentation}</p>`:''
  return `<div class="category-product-browser not-content${singleRow?' category-product-browser--single-row':''}"><img class="category-reference-background" src="${assetData(root,'reference/category-background.webp',config)}" alt="" aria-hidden="true" /><div class="category-product-grid" data-category-products data-page-size="${pageSize}">\n${[cards,empty].filter(Boolean).join('\n')}\n</div>\n${emptyState}${pagination}</div>`
}
export function renderHomepage(root,config,descriptions={}) {
  return config.homepage.blocks.filter(b=>b.visible!==false).map(block=>{
    const title=block.title?`<h2>${escapeHtml(block.title)}</h2>`:''
    let html=''
    if(block.type==='hero') {
      // Legacy configurations referenced a composite screenshot. Map that one
      // asset to decoration only; editable text and category blocks stay HTML.
      const background = block.image === 'home-documentation.jpg' ? 'home-background.webp' : block.image
      html=`<div class="home-reference not-content" data-home-reference>${background?`<img class="home-reference__background" data-edit-image src="${assetData(root,background,config)}" alt="" aria-hidden="true" />`:''}<header class="home-reference__heading"><h1 data-edit-field="title">${escapeHtml(block.title||config.site.title)}</h1>${block.subtitle?`<p class="home-hero__subtitle" data-edit-field="subtitle">${escapeHtml(block.subtitle)}</p>`:''}${block.text?`<p class="home-hero__text" data-edit-field="text">${escapeHtml(block.text)}</p>`:''}</header></div>`
    }
    if(block.type==='heading')html=block.title?`<h2 data-edit-field="title">${escapeHtml(block.title)}</h2>`:''
    if(block.type==='rich-text')html=title+md.render(block.text??'')
    if(block.type==='image')html=title+(block.image?`<img data-edit-image class="site-block-image" src="${assetData(root,block.image,config)}" alt="${escapeHtml(block.text)}" />`:'')
    if(block.type==='category-grid')html=title+`<div class="home-category-grid" style="--site-columns:${block.columns??4}">`+config.categories.filter(c=>c.visible!==false&&!c.archived).map(c=>{
      return renderHomeCategoryCard(root,c,config)
    }).join('\n')+'</div>'
    if(block.type==='product-grid')html=title+`<div class="category-product-grid" style="--site-columns:${block.columns??2}">${renderProductCards(root,config,config.products,descriptions)}</div>`
    if(block.type==='link'){safeLink(block.href);html=`<a data-edit-field="text" data-edit-href="${escapeHtml(block.href)}" href="${escapeHtml(block.href)}">${escapeHtml(block.text||block.title)}</a>`}
    if(block.type==='divider')html='<hr />'
    if(block.type==='spacer')html='<div aria-hidden="true" style="height:32px"></div>'
    return `<section class="site-editable-block" data-block-id="${escapeHtml(block.id)}" style="${escapeHtml(blockStyle(block.style))}">${html}</section>`
  }).join('\n\n')
}
export function siteLayoutCss(config) {
  return layoutCss(config.layout)
}
