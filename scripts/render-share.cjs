// Render the two social previews from the existing four-island app artwork.
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');

async function render() {
  const images = path.resolve(__dirname, '../assets/images');
  const browser = await chromium.launch({ executablePath: process.env.HOPPO_CHROMIUM_PATH });
  try {
    const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
    const icon = fs.readFileSync(path.join(images, 'icon-512.png')).toString('base64');
    for (const [file, eyebrow, title, subtitle] of [
      ['share', 'HOPPO STATUS', '北方領土<br>ステータス', 'クイズで学ぶ、北方四島の地理と歴史'],
      ['share-quiz', '北方領土ステータス', '北方四島<br>クイズ', '全3問　解説付き・登録不要']
    ]) {
      await page.setContent(`<!doctype html><html lang="ja"><meta charset="utf-8">
        <style>
          body { margin: 0; background: #fffaf0; color: #073d5d; font: 700 30px 'Hiragino Sans',sans-serif; }
          article { display: flex; flex-direction: column; justify-content: center; height: 630px; padding-left: 72px; }
          img { position: absolute; right: 40px; top: 57px; width: 516px; border-radius: 50%; }
          header { display: flex; align-items: center; gap: 16px; color: #096a73; }
          header:before { content: ""; background: #e47035; width: 60px; height: 8px; }
          h1 { margin: 30px 0; font: 900 109px/1.14 'Hiragino Sans',sans-serif; }
          footer { font-size: 30px; }
        </style><article>
          <header>${eyebrow}</header><h1>${title}</h1><footer>${subtitle}</footer>
          <img src="data:image/png;base64,${icon}" alt="">
        </article></html>`);
      await page.locator('img').evaluate(img => img.decode());
      await page.screenshot({ path: path.join(images, file + '.png') });
    }
  } finally { await browser.close(); }
}
render().catch(error => { console.error(error); process.exitCode = 1; });
