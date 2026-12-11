import { chromium } from 'playwright'
const browser = await chromium.launch()
for (const [w,h,name] of [[390,844,'390'],[1280,900,'1280']]) {
  const page = await browser.newPage({ viewport: { width: w, height: h } })
  await page.goto('http://127.0.0.1:4197/SokeriPlate/', { waitUntil: 'networkidle' })
  await page.screenshot({ path: `C:/Users/Erdal Birinci/AppData/Local/Temp/plate-${name}.png` })
  const box = await page.locator('.sokeri-family-link').boundingBox()
  console.log(name, box)
}
await browser.close()
