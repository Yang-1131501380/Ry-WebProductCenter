import { categories, products } from '../../../content/site-definitions/default-products.mjs'
import { defaultLayout, validateLayout } from '../theme/layout.mjs'
export { layoutFields } from '../theme/layout.mjs'
export const blockTypes = ['hero','heading','rich-text','image','category-grid','product-grid','link','divider','spacer']
export const styleFields = {fontSize:[10,96],padding:[0,120],gap:[0,96],radius:[0,60],height:[0,800],imageWidth:[10,100]}
const clone = value => JSON.parse(JSON.stringify(value))
export function defaultSiteConfig() {
  return {
    schemaVersion:1,
    site:{title:'睿研智控',description:'睿研智控产品手册、SDK、图纸、软件及文件下载。',logo:'logo.png',icp:'粤ICP备2022012863号-2',footer:'',github:'https://github.com/RuiYanDexHand',tocTitle:'页面导航',contactLabel:'联系方式',address:'深圳市南山区粤海街道科技园社区\n澳特创新中心A栋23层',phone:'15711961403/15012829903',email:'support@ruirobot.cn'},
    homepage:{blocks:[
      {id:'hero',type:'hero',title:'睿研产品文档',subtitle:'RUIYAN PRODUCT DOCUMENTATION',text:'',image:'',visible:true,style:{}},
      {id:'categories',type:'category-grid',title:'',visible:true,columns:4,style:{}}
    ]},
    categories:categories.map((item,order)=>({...item,image:item.image??'',visible:true,order})),
    products:products.map((item,order)=>({...item,description:'',tags:[],visible:true,archived:false,order})),
    navigation:{
      primary:[{id:'products',label:'产品文档',type:'product-menu',href:'',visible:true,children:[]},{id:'downloads',label:'下载中心',type:'link',href:'/downloads.html',visible:true,children:[]}],
      utility:[{id:'contact',label:'联系方式',type:'contact',href:'',visible:true,children:[]},{id:'official',label:'睿研官网',type:'external',href:'https://www.ruirobot.cn/',visible:true,children:[]}],sidebar:[]
    },manuals:{},layout:defaultLayout()
  }
}
export function normalizeSiteConfig(input={}) {
  const defaults=defaultSiteConfig()
  const merge=(base,overrides,key)=>{
    const entries=new Map(base.map(item=>[item[key],clone(item)]))
    for(const item of overrides??[])entries.set(item[key],{...entries.get(item[key]),...clone(item)})
    return [...entries.values()].sort((a,b)=>(a.order??9999)-(b.order??9999)).map((item,order)=>({...item,order}))
  }
  const nav=items=>items.map(item=>({...item,href:item.href??'',visible:item.visible!==false,children:nav(item.children??[])}))
  const tags=value=>Array.isArray(value)?value.filter(tag=>typeof tag==='string'&&tag.trim()).map(tag=>tag.trim()):[]
  const hero=input.homepage?.hero
  return {
    schemaVersion:1,site:{...defaults.site,...input.site},
    homepage:{blocks:[...(hero?[{...hero,id:'hero',type:'hero',text:hero.description??''}]:[]),...(input.homepage?.blocks??defaults.homepage.blocks)].map(block=>({...block,visible:block.visible!==false,style:block.style??{}}))},
    categories:merge(defaults.categories,input.categories,'id'),
    products:merge(defaults.products,input.products,'slug').map(item=>({...item,tags:tags(item.tags)})),
    navigation:{primary:nav(input.navigation?.primary??defaults.navigation.primary),utility:nav(input.navigation?.utility??defaults.navigation.utility),sidebar:nav(input.navigation?.sidebar??[])},
    manuals:clone(input.manuals??{}),layout:{...defaults.layout,...input.layout}
  }
}
const assert=(condition,message)=>{if(!condition)throw new Error(message)}
export function safeLink(value,optional=false) {
  assert(typeof value==='string'&&(optional||value.trim())&&!/[\u0000-\u0020\\<>"']/.test(value),'链接格式不正确。')
  assert(!value||value.startsWith('/')&&!value.startsWith('//')||value.startsWith('#')||/^https?:\/\/[^/]+/i.test(value)||/^(mailto:|tel:)/i.test(value),'只允许站内路径、HTTP(S)、邮件或电话链接。')
  assert(!value.includes('/../')&&!/%2e|%5c|%00/i.test(value),'链接不能包含路径跳转。')
  return value
}
export function safeAsset(value) {
  if(!value)return ''
  assert(typeof value==='string'&&/^[\w()\-./]+$/.test(value)&&!value.includes('..')&&!value.includes('//')&&(!value.startsWith('/')||value.startsWith('/site-assets/')),'图片路径无效，请上传或选择站点图片。')
  return value
}
export function validateSiteConfig(input) {
  assert(input&&typeof input==='object'&&!Array.isArray(input),'站点配置格式不正确。')
  assert(!input.schemaVersion||input.schemaVersion===1,'不支持此站点配置版本。')
  assert(Object.keys(input).every(key=>['schemaVersion','site','homepage','categories','products','navigation','layout','manuals','version'].includes(key)),'站点配置包含未知字段。')
  const unique=(items,key)=>{assert(Array.isArray(items)&&items.length<=1000,'列表格式错误或数量过大。');const ids=items.map(item=>item?.[key]);assert(ids.every(id=>typeof id==='string'&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id))&&new Set(ids).size===ids.length,`${key} 必须唯一且为小写字母、数字和连字符。`)}
  if(input.products)unique(input.products,'slug')
  if(input.categories)unique(input.categories,'id')
  if(input.homepage?.blocks)unique(input.homepage.blocks,'id')
  const config=normalizeSiteConfig(input)
  const str=(value,name,max=2000)=>assert(typeof value==='string'&&value.length<=max,`${name} 文字格式错误或过长。`)
  for(const [key,value] of Object.entries(config.site))str(value,key)
  safeAsset(config.site.logo);safeLink(config.site.github,true)
  const folder=value=>typeof value==='string'&&value.length>0&&value.length<120&&!/[\\/:\u0000-\u001f]/.test(value)&&value!=='.'&&value!=='..'
  for(const category of config.categories){assert(folder(category.folder),'分类目录名不合法。');str(category.name,'分类名称',120);assert(category.name.trim(),'分类名称不能为空。');str(category.description,'分类描述');safeAsset(category.image)}
  assert(new Set(config.categories.map(c=>c.name)).size===config.categories.length,'分类名称不能重复。')
  assert(new Set(config.categories.map(c=>c.folder.toLowerCase())).size===config.categories.length,'分类目录不能重复。')
  const sources=new Set()
  for(const product of config.products){
    for(const key of ['cardTitle','cardAction']) if(product[key]!==undefined)str(product[key],key,200)
    assert(product.slug!=='shared'&&!sources.has(product.sourceDirectory?.toLowerCase()),'产品来源目录重复或 slug 为保留值。')
    assert(typeof product.sourceDirectory==='string'&&/^(?:Products\/|(?:zh-CN|en)\/products\/)/.test(product.sourceDirectory)&&product.sourceDirectory.split('/').every(folder),'产品来源目录不正确。')
    sources.add(product.sourceDirectory.toLowerCase());str(product.title,'产品名称',180);assert(product.title.trim(),'产品名称不能为空。');str(product.description??'','产品摘要');safeAsset(product.image)
    if(product.tags!==undefined){assert(Array.isArray(product.tags)&&product.tags.length<=6,'产品标签最多 6 个。');for(const tag of product.tags){str(tag,'产品标签',40);assert(tag.trim(),'产品标签不能为空。')}}
    assert(config.categories.some(category=>category.name===product.group),'产品必须属于有效分类。')
    if(product.software)assert(Array.isArray(product.software)&&product.software.every(item=>typeof item==='string'),'上位机关联格式错误。')
  }
  let nodes=0
  const nav=(items,depth=0,ids=new Set())=>{assert(Array.isArray(items)&&depth<=5,'导航最多支持六层。');for(const item of items){assert(++nodes<=500&&typeof item.id==='string'&&/^[a-z0-9-]+$/.test(item.id)&&!ids.has(item.id),'导航 ID 重复或不合法。');ids.add(item.id);str(item.label,'导航文字',120);assert(item.label.trim(),'导航文字不能为空。');assert(['link','external','product-menu','contact'].includes(item.type),'导航类型不支持。');safeLink(item.href,['contact','product-menu'].includes(item.type));nav(item.children,depth+1,ids)}}
  for(const items of Object.values(config.navigation))nav(items)
  config.layout = validateLayout(config.layout)
  for(const block of config.homepage.blocks){
    assert(blockTypes.includes(block.type),'区块类型不支持。');str(block.title??'','区块标题');str(block.subtitle??'','区块副标题',200);str(block.text??'','区块文字',50000);safeAsset(block.image);if(block.href)safeLink(block.href)
    if(block.columns!==undefined)assert(Number.isInteger(block.columns)&&block.columns>=1&&block.columns<=6,'列数必须为 1–6。')
    for(const [key,value] of Object.entries(block.style)){
      if(styleFields[key])assert(typeof value==='number'&&Number.isFinite(value)&&value>=styleFields[key][0]&&value<=styleFields[key][1],'区块尺寸超出允许范围。')
      else if(['color','background','borderColor'].includes(key))assert(/^#[a-f\d]{6}(?:[a-f\d]{2})?$/i.test(value),'颜色必须是 HEX。')
      else if(key==='align')assert(['left','center','right'].includes(value),'对齐值不正确。')
      else if(key==='weight')assert([400,500,600,700,800].includes(value),'字重不正确。')
      else if(key==='fit')assert(['contain','cover'].includes(value),'图片填充方式不正确。')
      else throw new Error('区块样式包含未知字段。')
    }
  }
  for(const [slug,settings] of Object.entries(config.manuals)){assert(/^[a-z0-9-]+$/.test(slug),'手册标识错误。');assert(Array.isArray(settings.hiddenAnchors)&&settings.hiddenAnchors.every(item=>typeof item==='string'),'隐藏章节格式错误。')}
  return config
}
export function moveItem(items,from,to){if(from<0||to<0||from>=items.length||to>=items.length)return items;const next=[...items];next.splice(to,0,next.splice(from,1)[0]);return next.map((item,order)=>({...item,order}))}



