// Match the supplied navigation artwork: 23px regular CJK, 20% tracking,
// gray ink, and the original contact-material dropdown arrow, at 3x.
import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { chromium } from 'playwright-core'
import sharp from 'sharp'
const root = fileURLToPath(new URL('../../../', import.meta.url))
const fonts = path.join(root, 'src/core/theme/fonts')
const target = path.join(root, 'src/site/theme/assets/reference')
const server = createServer((req, res) => {
  if (req.url === '/') { res.setHeader('Content-Type','text/html; charset=utf-8'); return res.end('<link rel="stylesheet" href="/fonts.css">') }
  if (req.url === '/fonts.css') { res.setHeader('Content-Type','text/css'); return res.end(readFileSync(path.join(fonts,'noto-sans-sc.css'))) }
  if (/^\/files\/noto-sans-sc-\d+-wght-normal\.woff2$/.test(req.url)) { res.setHeader('Content-Type','font/woff2'); return res.end(readFileSync(path.join(fonts,req.url.slice(1)))) }
  res.writeHead(404).end()
})
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
let browser
try {
 browser=await chromium.launch({headless:true,executablePath:process.env.DOCS_CHROME??'C:/Program Files/Google/Chrome/Application/chrome.exe'})
 const page=await browser.newPage()
 await page.goto(`http://127.0.0.1:${server.address().port}`)
 const arrow='data:image/webp;base64,'+readFileSync(path.join(target,'contact.webp')).toString('base64')
 for(const [id,text] of [['hands','灵巧手'],['grippers','夹爪'],['servos','伺服器'],['ecosystem','生态产品']]) {
  const png=await page.evaluate(async ({text,arrow})=>{
   await document.fonts.load('400 23px "Noto Sans SC Navigation"',text)
   const width=text.length*23+(text.length-1)*4.6+1+6+64/3
   const canvas=document.createElement('canvas');canvas.width=Math.round(width*3);canvas.height=70
   const c=canvas.getContext('2d');c.scale(3,3);c.font='400 23px "Noto Sans SC Navigation"';c.fillStyle='#8b8b8b'
   const m=c.measureText(text),baseline=(70/3-m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)/2+m.actualBoundingBoxAscent
   ;[...text].forEach((char,i)=>c.fillText(char,1+i*27.6,baseline))
   const image=new Image();image.src=arrow;await image.decode()
   c.drawImage(image,362,0,64,70,width-64/3,0,64/3,70/3)
   return canvas.toDataURL('image/png').split(',')[1]
  },{text,arrow})
  await sharp(Buffer.from(png,'base64')).webp({lossless:true}).toFile(path.join(target,`category-${id}.webp`))
  console.log(`created category-${id}.webp (${text})`)
 }
} finally {await browser?.close();server.closeAllConnections();await new Promise(resolve=>server.close(resolve))}
