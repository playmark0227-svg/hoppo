const assert = require('node:assert/strict');
const { chromium } = require('playwright');

async function checkSiteName(page) {
  const site = page.locator('[itemscope][itemtype="https://schema.org/WebSite"]');
  assert.equal(await site.count(), 1);
  const name = await site.locator('[itemprop="name"]').getAttribute('content');
  const url = await site.locator('[itemprop="url"]').getAttribute('href');
  assert.equal(name, '北方領土ステータス');
  assert.equal(name, await page.title());
  assert.equal(name, await page.locator('meta[property="og:site_name"]').getAttribute('content'));
  assert.equal(url, 'https://hoppo-status.vifight.com/');
  assert.equal(url, await page.locator('link[rel="canonical"]').getAttribute('href'));
}

async function main() {
  const browser = await chromium.launch({ executablePath: process.env.HOPPO_CHROMIUM_PATH });
  try {
    for (const [width, height] of [[320, 568], [667, 320], [390, 844], [1440, 900]]) {
      const context = await browser.newContext({ viewport: { width, height }, serviceWorkers: 'block' });
      const page = await context.newPage();
      page.setDefaultTimeout(7000);
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.route('**/js/cloud-config.js*', route => route.fulfill({
        contentType: 'application/javascript', body: 'window.HOPPO_CLOUD_CONFIG = { enabled: false };'
      }));
      const at = selector => page.locator(selector);
      const capture = async name => {
        if (!process.env.HOPPO_SCREENSHOT_DIR) return;
        await page.waitForTimeout(name === 'license-back' ? 950 : 550);
        await page.screenshot({ path: process.env.HOPPO_SCREENSHOT_DIR + '/' + width + '-' + name + '.png' });
      };
      await page.goto('http://127.0.0.1:8776/');
      await at('#tutorialOverlay.show').waitFor();
      await capture('first');
      for (let i = 0; i < 6; i++) {
        if (i === 1) assert.match(await at('#tutBody').innerText(), /12コース・全100問/);
        if (i === 2) assert.match(await at('#tutBody').innerText(), /ご当地スタンプの配布は準備中/);
        if (i === 3) assert.match(await at('#tutBody').innerText(), /ショップは準備中/);
        if (i === 1) await capture('guide');
        assert.ok(await at('#tutCard').evaluate(card =>
          card.scrollWidth <= card.clientWidth + 1 && card.getBoundingClientRect().bottom <= innerHeight), 'guide fits ' + width);
        await at('#tutNextBtn').click();
      }
      await at('#tutorialOverlay').waitFor({ state: 'hidden' });
      for (const screen of ['home', 'quiz', 'qr', 'stamps', 'social', 'shop', 'license', 'settings']) {
        await page.evaluate(name => { location.hash = name; }, screen);
        await at('[data-page="' + screen + '"]').waitFor();
        await capture(screen);
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), screen + ' overflow ' + width);
        if (screen === 'home') {
          await checkSiteName(page);
          assert.equal(await at('#statTotal').textContent(), await at('#pointsValue').textContent());
          await at('.place-card[data-island="kunashiri"]').click();
          assert.match(await at('#islandFacts').innerText(), /37\.4 km/);
          assert.equal(await at('#islandModal .quiz-source-link').count(), 2);
          await capture('island');
          await at('#islandModal .modal-close').click();
          await at('#islandModal').waitFor({ state: 'hidden' });
          if (await at('.bottom-nav').isVisible()) {
            assert.ok(await at('.nav-btn-center').evaluate(button => {
              const rect = button.getBoundingClientRect();
              const icon = button.querySelector('svg').getBoundingClientRect();
              return Math.abs((rect.left + rect.right - icon.left - icon.right) / 2) < 1 &&
                Math.abs((rect.top + rect.bottom - icon.top - icon.bottom) / 2) < 1 &&
                Math.abs((rect.left + rect.right - innerWidth) / 2) < 1;
            }), 'centered QR ' + width);
          }
        }
        if (screen === 'license') {
          assert.equal(await at('#licensePoints').textContent(), await at('#statTotal').textContent());
          await page.evaluate(() => {
            Object.defineProperty(navigator, 'share', { value: async data => { window.shareData = data; } });
          });
          await at('#licenseShareBtn').click();
          const share = await page.evaluate(() => window.shareData);
          assert.equal(share.url, 'https://hoppo-status.vifight.com/');
          assert.doesNotMatch(share.text, /ゲスト|手持ち|http|@/);
          await at('#licenseFlipBtn').click();
          assert.ok(await at('.license-card-back').evaluate(card =>
            card.querySelector('.license-back-foot').offsetTop + card.querySelector('.license-back-foot').offsetHeight <= card.clientHeight + 1
          ), 'license footer fits ' + width);
          await at('#licenseCard').evaluate(card => card.scrollIntoView({ block: 'center' }));
          await capture('license-back');
        }
        if (screen === 'qr') assert.ok(await at('#qrStartBtn').isVisible());
        if (screen === 'stamps') {
          assert.match(await at('#stampWelcome').innerText(), /取得済み/);
          assert.match(await at('.stamp-earned-heading').innerText(), /準備中/);
          assert.ok(await at('#stampDemoToggle').isHidden());
          await at('#stampWelcome').click();
          assert.equal(await at('#stampSub').innerText(), '取得済み');
          await at('#stampModal .modal-close').click();
          await at('#stampModal').waitFor({ state: 'hidden' });
        }
        if (screen === 'shop') {
          assert.match(await at('.page-shop').innerText(), /ショップは準備中/);
          assert.ok(await at('#shopGrid').isHidden());
        }
      }
      // Simulate a smaller published catalog arriving after the JS was parsed.
      await page.evaluate(() => { window.QUIZZES = window.QUIZZES.slice(0, 1); });
      await at('#settingsTutorialBtn').click();
      await at('#tutNextBtn').click();
      const count = await page.evaluate(() => QUIZZES[0].questions.length);
      assert.ok((await at('#tutBody').innerText()).includes('1コース・全' + count + '問'));
      await page.keyboard.press('Escape');
      await at('#tutorialOverlay').waitFor({ state: 'hidden' });
      assert.ok(await page.evaluate(() => !document.body.classList.contains('no-scroll') && Store.getFlag('tutorialSeen')));
      await page.evaluate(() => { location.hash = 'home'; });
      const contact = at('.footer-credits a[href="legal.html#contact"]');
      await contact.scrollIntoViewIfNeeded();
      await capture('footer');
      await contact.click();
      await at('#contact').waitFor();
      assert.equal(await at('#contact a').first().getAttribute('href'), 'https://vifight.com/#contact');
      assert.equal(await at('#contact a').last().getAttribute('href'), 'https://vifight.com/privacy.html');
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
      await capture('contact');
      await page.evaluate(() => scrollTo(0, 0));
      await capture('policy');
      assert.equal(await at('nav a').count(), 5);
      for (const link of await at('nav a').all()) {
        const target = await link.getAttribute('href');
        assert.ok(await at(target).isVisible());
      }
      await page.goBack();
      await at('.footer-credits .quiz-preview').click();
      await at('h1').filter({ hasText: '北方四島クイズ' }).waitFor();
      await capture('sample');
      for (const section of await at('section').all()) {
        await section.locator('label').first().click();
        assert.ok(await section.locator('input').first().isChecked());
        await section.locator('summary').click();
        assert.ok(await section.locator('strong').isVisible());
      }
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
      await at('aside a').scrollIntoViewIfNeeded();
      await capture('sample-share');
      await at('aside a').click();
      await at('[data-page="quiz"]').waitFor();
      assert.deepEqual(errors, []);
      await context.close();
    }
    const fallback = await browser.newPage({ javaScriptEnabled: false, viewport: { width: 320, height: 568 } });
    await fallback.goto('http://127.0.0.1:8776/');
    await checkSiteName(fallback);
    assert.ok(await fallback.getByRole('heading', { name: '北方領土ステータス' }).isVisible());
    const help = fallback.locator('#loader noscript p');
    assert.ok(await help.isVisible());
    assert.equal(await help.innerText(), 'アプリの利用にはJavaScriptを有効にしてください。');
    assert.ok(await fallback.locator('#loaderStatus').isHidden());
    assert.ok(await fallback.locator('.loader-about a[href="quiz.html"]').isVisible());
    await fallback.locator('.loader-about a[href="legal.html#contact"]').click();
    await fallback.locator('#contact').waitFor();
    await fallback.goto('http://127.0.0.1:8776/quiz.html');
    await fallback.locator('summary').first().click();
    assert.ok(await fallback.locator('details strong').first().isVisible());
    await fallback.close();
    console.log('Prelaunch browser: 4 viewports, onboarding, 8 routes and availability passed');
  } finally {
    await browser.close();
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
