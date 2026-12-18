// Real bundled LIFF + Firebase client. Only LINE network responses and its server
// exchange are simulated; custom sign-in and account hydration use demo-hoppo.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const { generateKeyPairSync, sign } = require('node:crypto');
const path = require('node:path');
const os = require('node:os');
const ar = require('node:module').createRequire(require.resolve('../functions/package.json'));
const { initializeApp, deleteApp } = ar('firebase-admin/app');
const { getAuth } = ar('firebase-admin/auth');
const { getFirestore } = ar('firebase-admin/firestore');
const P = require('../functions/policy.cjs');
const origin = 'http://127.0.0.1:8776';
const channel = '1234567890', liffId = channel + '-DemoOnly';
const config = { enabled: true, emulator: true, liffId,
  emulatorFirestorePort: Number(process.env.FIRESTORE_EMULATOR_HOST?.split(':').pop()),
  firebase: { apiKey: 'fake-key', projectId: 'demo-hoppo', appId: 'test-line' } };
const encode = value => Buffer.from(JSON.stringify(value)).toString('base64url');
const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
const jwk = { ...publicKey.export({ format: 'jwk' }), kid: 'demo' };
const payload = encode({ alg: 'ES256', kid: jwk.kid }) + '.' +
  encode({ iss: 'https://access.line.me', aud: channel, exp: Math.floor(Date.now() / 1000) + 300 });
const idToken = payload + '.' + sign('sha256', Buffer.from(payload), { key: privateKey, dsaEncoding: 'ieee-p1363' }).toString('base64url');
const contextToken = 'demo.' + encode({ liffId, endpointUrl: origin + '/', type: 'utou', permanentLinkPattern: 'concat' }) + '.demo';
const fragment = new URLSearchParams({ access_token: 'demo', feature_token: 'demo', client_id: channel,
  context_token: contextToken, id_token: idToken });
const headers = { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': 'GET, POST' };
async function main() {
  assert.equal(process.env.GCLOUD_PROJECT, 'demo-hoppo');
  for (const key of ['FIRESTORE_EMULATOR_HOST', 'FIREBASE_AUTH_EMULATOR_HOST']) {
    assert.match(process.env[key] || '', /^127\.0\.0\.1:\d+$/);
  }
  const app = initializeApp({ projectId: 'demo-hoppo' }, 'browser-line');
  const db = getFirestore(app);
  const browser = await chromium.launch({ ...(process.env.HOPPO_CHROMIUM_PATH ? { executablePath: process.env.HOPPO_CHROMIUM_PATH } : {}) });
  const errors = [];
  async function open({ mode = 'liff', uid = 'demo-menu', width = 390, cancel = false, userAgent } = {}) {
    const context = await browser.newContext({ serviceWorkers: 'block', viewport: { width, height: 844 },
      userAgent: userAgent || 'Mozilla/5.0 (iPhone) AppleWebKit/605.1.15 Mobile/15E148' + (mode === 'web' ? '' : ' Line/16.0.0') + (mode === 'liff' ? ' LIFF' : '') });
    const counts = { exchanges: 0, login: 0, links: 0, sdk: 0, verifies: 0 };
    await context.grantPermissions(['local-network-access'], { origin });
    if (mode === 'liff') await context.addInitScript(() => { window._liff = { features: {} }; });
    const page = await context.newPage();
    page.setDefaultTimeout(12000);
    page.on('pageerror', e => errors.push(e.name));
    await page.route('**/*', async route => {
      const req = route.request(), url = new URL(req.url()), pathname = url.pathname;
      const json = body => route.fulfill({ headers, json: body });
      if (url.hostname !== '127.0.0.1') {
        if (req.method() === 'OPTIONS') return route.fulfill({ headers, status: 204 });
        if (url.hostname === 'access.line.me' && pathname.endsWith('/authorize')) {
          counts.login++;
          if (counts.login > (cancel ? 2 : 1)) return route.abort();
          const destination = new URL(url.searchParams.get('redirect_uri'));
          assert.equal(destination.origin, origin);
          destination.searchParams.set('liffClientId', channel);
          if (cancel && counts.login === 1) {
            destination.searchParams.set('error', 'access_denied');
            destination.searchParams.set('liffOAuth2Error', 'true');
          } else destination.searchParams.set('code', 'demo');
          return route.fulfill({ contentType: 'text/html', body: '<script>location.replace(' + JSON.stringify(destination.href) + ')</script>' });
        }
        if (url.hostname === 'api.line.me') {
          if (pathname.endsWith('/contextToken')) return json({ contextToken });
          if (pathname.endsWith('/verify')) { counts.verifies++; return json({ client_id: channel, expires_in: 300 }); }
          if (pathname.endsWith('/certs')) return json({ keys: [jwk] });
          if (pathname.endsWith('/token')) return json({ access_token: 'demo', id_token: idToken, expires_in: 300 });
        }
        return route.abort();
      }
      if (pathname === '/js/cloud-config.js') return route.fulfill({ contentType: 'text/javascript', body: 'window.HOPPO_CLOUD_CONFIG=' + JSON.stringify(config) });
      if (pathname === '/js/vendor/liff.js') counts.sdk++;
      if (url.origin === origin && pathname === '/') {
        const response = await route.fetch();
        const body = (await response.text()).replace(/<meta http-equiv="Content-Security-Policy" content="[\s\S]*?">/, '');
        return route.fulfill({ response, body });
      }
      if (pathname.endsWith('/exchangeLineToken') || pathname.endsWith('/linkLineAccount')) {
        if (req.method() === 'OPTIONS') return route.fulfill({ headers, status: 204 });
        const data = req.postDataJSON().data;
        assert.ok(data.idToken === idToken, 'only the test SDK token may reach this exchange');
        if (pathname.endsWith('/linkLineAccount')) {
          counts.links++;
          assert.equal(data.consent, true);
          return json({ result: { linked: true } });
        }
        counts.exchanges++;
        assert.ok(await page.locator('#loader:not(.hide)').count(), 'guest UI must not appear before LINE exchange');
        const token = await getAuth(app).createCustomToken(uid, { lineVerified: true });
        return json({ result: { token } });
      }
      return route.continue();
    });
    async function visit(suffix) {
      await page.goto(origin + '/' + suffix, { waitUntil: 'commit' });
      await page.waitForFunction(() => window.Cloud && !document.querySelector('#loader')).catch(error => {
        console.error('Startup state:', mode, counts, errors);
        throw error;
      });
    }
    return { page, counts, visit, close: () => context.close() };
  }
  async function openLogin(client) {
    await client.visit('?source=test#home');
    const { page } = client;
    page.once('dialog', dialog => dialog.accept());
    await page.locator('#tutSkipBtn').click();
    await page.evaluate(() => UI.go('settings'));
    await page.locator('#accountManageBtn').click();
    await page.locator('#authLineBtn').waitFor();
    await page.waitForTimeout(450);
    assert.equal(client.counts.sdk, 0);
  }
  try {
    await db.doc('users/demo-menu').set({ profile: P.profile({ name: 'テスト' }), termsVersion: P.VERSION,
      createdAt: new Date().toISOString(), points: 123, totalEarned: 123, history: [], quizResults: {}, stamps: {},
      usedQrCodes: [], lastLoginDate: P.dayKey(new Date()), loginStreak: 1, longestStreak: 1, loginTotal: 1 });
    const home = await open();
    await home.visit('#' + fragment);
    assert.equal(home.counts.verifies, 1, 'LIFF received the intact launch fragment');
    assert.equal(home.counts.exchanges, 1);
    assert.equal(home.counts.login, 0);
    assert.equal(await home.page.evaluate(() => Store.get().points), 123);
    assert.equal(new URL(home.page.url()).hash, '#home');
    await home.page.screenshot({ path: path.join(os.tmpdir(), 'hoppo-line-home.png') });
    await home.close();

    // A policy change must not silently migrate existing LINE accounts or reset their points.
    const returningRef = db.doc('users/demo-returning');
    await returningRef.set({ ...(await db.doc('users/demo-menu').get()).data(), termsVersion: 'previous' });
    const returning = await open({ uid: 'demo-returning', width: 390 });
    await returning.visit('#' + fragment);
    const consent = returning.page.locator('#authTerms');
    await consent.waitFor();
    assert.equal(await consent.isChecked(), false);
    assert.equal(await returning.page.locator('#authLineFirst').isVisible(), false);
    await returning.page.locator('#authActivateBtn').click();
    assert.equal((await returningRef.get()).data().termsVersion, 'previous');
    await returning.page.screenshot({ path: path.join(os.tmpdir(), 'hoppo-line-renew.png') });
    await consent.check();
    await returning.page.locator('#authActivateBtn').click();
    await returning.page.waitForFunction(() => Cloud.account && !document.querySelector('#loader') && document.querySelector('#authModal').hidden);
    const renewed = (await returningRef.get()).data();
    assert.equal(renewed.termsVersion, P.VERSION);
    assert.equal(renewed.points, 123);
    assert.equal(renewed.profile.name, 'テスト');
    await returning.visit('#home');
    assert.equal(await returning.page.locator('#authModal').isVisible(), false);
    assert.equal(await returning.page.evaluate(() => Store.get().points), 123);
    await returning.close();

    const stamps = await open();
    await stamps.visit('?liff.state=' + encodeURIComponent('?page=stamps') + '#' + fragment);
    assert.equal(stamps.counts.sdk, 2, 'the SDK initializes on both redirect pages');
    assert.equal(stamps.counts.exchanges, 1);
    assert.equal(await stamps.page.locator('[data-page="stamps"]').isVisible(), true);
    assert.equal(await stamps.page.evaluate(() => Store.get().name), 'テスト');
    await stamps.close();

    const menu = await open({ mode: 'line' });
    await menu.visit('#quiz');
    assert.equal(menu.counts.login, 1);
    assert.equal(menu.counts.exchanges, 1);
    assert.equal(await menu.page.locator('[data-page="quiz"]').isVisible(), true);
    assert.equal(await menu.page.evaluate(() => Store.get().points), 123);
    await menu.visit('?page=social');
    assert.equal(menu.counts.exchanges, 1, 'reuse an existing session');
    assert.equal(await menu.page.locator('[data-page="social"]').isVisible(), true);
    await menu.close();

    const external = await open({ mode: 'web' });
    await external.visit('?liff.state=' + encodeURIComponent('#license'));
    assert.equal(external.counts.exchanges, 1);
    assert.equal(await external.page.locator('[data-page="license"]').isVisible(), true);
    await external.close();

    // Intercept the actual link navigation. The OS decision to launch LINE
    // itself must be tested on a device, not inferred from Chromium.
    const phone = await open({ mode: 'web' });
    await openLogin(phone);
    assert.equal(await phone.page.evaluate(() => document.activeElement.id), 'authTitle');
    await phone.page.screenshot({ path: path.join(os.tmpdir(), 'hoppo-line-mobile-login.png') });
    await phone.page.route('https://liff.line.me/**', route => route.fulfill({ contentType: 'text/plain', body: 'app link' }));
    await phone.page.getByRole('link', { name: 'LINEでログイン', exact: true }).click();
    await phone.page.waitForURL('https://liff.line.me/**');
    assert.equal(phone.page.url(), 'https://liff.line.me/' + liffId + '?page=settings');
    assert.equal(phone.counts.sdk, 0);
    assert.equal(phone.counts.login, 0);
    await phone.close();

    const android = await open({ mode: 'web', userAgent: 'Mozilla/5.0 (Linux; Android 14) Chrome/123.0 Mobile Safari/537.36', width: 360 });
    await openLogin(android);
    assert.equal(await android.page.locator('#authLineAppBtn').getAttribute('href'), 'https://liff.line.me/' + liffId + '?page=settings');
    await android.page.getByRole('button', { name: 'このブラウザでLINEログイン' }).click();
    await android.page.waitForFunction(() => window.Cloud?.account && !document.querySelector('#loader'));
    assert.equal(android.counts.login, 1);
    assert.equal(android.counts.exchanges, 1);
    assert.equal(new URL(android.page.url()).hash, '#settings');
    assert.equal(await android.page.evaluate(() => Store.get().points), 123);
    assert.equal(await android.page.locator('#authLineAppBtn').getAttribute('href'), null);
    await android.close();

    const desktop = await open({ mode: 'web', userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Chrome/123.0 Safari/537.36', width: 1440 });
    await openLogin(desktop);
    assert.equal(await desktop.page.locator('#authLineAppBtn').isVisible(), false);
    await desktop.page.screenshot({ path: path.join(os.tmpdir(), 'hoppo-line-desktop-login.png') });
    await desktop.page.getByRole('button', { name: 'LINEでログイン', exact: true }).click();
    await desktop.page.waitForFunction(() => window.Cloud?.account && !document.querySelector('#loader'));
    assert.equal(desktop.counts.login, 1);
    assert.equal(desktop.counts.exchanges, 1);
    assert.equal(new URL(desktop.page.url()).hash, '#settings');
    await desktop.close();

    const newUid = 'demo-new-' + Date.now();
    const first = await open({ uid: newUid, width: 320 });
    await first.visit('#' + fragment);
    await first.page.locator('#authLineFirst').waitFor();
    assert.equal(await first.page.locator('#tutorialOverlay').isVisible(), false);
    assert.equal((await db.doc('users/' + newUid).get()).exists, false);
    await first.page.waitForTimeout(450);
    await first.page.screenshot({ path: path.join(os.tmpdir(), 'hoppo-line-first.png') });
    await first.page.locator('#authActivateBtn').click();
    assert.equal((await db.doc('users/' + newUid).get()).exists, false);
    await first.page.locator('#authLineName').fill('四島テスト');
    await first.page.locator('#authTerms').check();
    await first.page.locator('#authActivateBtn').click();
    await first.page.waitForFunction(() => Cloud.account && !document.querySelector('#loader') && document.querySelector('#authModal').hidden);
    assert.equal(await first.page.evaluate(() => Store.get().points), 5);
    assert.equal(await first.page.evaluate(() => Store.get().name), '四島テスト');
    await first.close();

    const email = 'line-' + Date.now() + '@example.test', password = 'menu-link-demo';
    const existing = await getAuth(app).createUser({ email, password, emailVerified: true });
    await db.doc('users/' + existing.uid).set((await db.doc('users/demo-menu').get()).data());
    const switcher = await open({ uid: 'demo-switch' });
    await switcher.visit('#' + fragment);
    await switcher.page.locator('#authUseEmailBtn').click();
    await switcher.page.locator('#authEmail').fill(email);
    await switcher.page.locator('#authPassword').fill(password);
    await switcher.page.locator('#authLoginBtn').click();
    await switcher.page.waitForFunction(() => Cloud.account && !document.querySelector('#loader'));
    assert.equal(await switcher.page.evaluate(() => Store.get().points), 123);
    assert.equal((await db.doc('users/demo-switch').get()).exists, false);
    await switcher.page.locator('#authLineLinkBtn').click();
    assert.equal(switcher.counts.links, 0);
    await switcher.page.locator('#authLineLinkConsent').check();
    await switcher.page.locator('#authLineLinkBtn').click();
    await switcher.page.locator('#authStatus').filter({ hasText: '連携しました' }).waitFor();
    assert.equal(switcher.counts.links, 1);
    await switcher.visit('?liff.state=' + encodeURIComponent('?page=qr') + '#' + fragment);
    assert.equal(switcher.counts.exchanges, 1, 'do not replace an active email session');
    assert.equal(await switcher.page.evaluate(() => Cloud.user.uid), existing.uid);
    assert.equal(await switcher.page.locator('[data-page="qr"]').isVisible(), true);
    await switcher.close();

    const denied = await open({ mode: 'line', cancel: true });
    await denied.visit('#qr');
    await denied.page.locator('#authLineRetryBtn').waitFor();
    assert.equal(await denied.page.locator('#authLineAppBtn').isVisible(), false);
    assert.equal(denied.counts.login, 1);
    assert.equal(denied.counts.exchanges, 0);
    assert.match(await denied.page.locator('#authStatus').textContent(), /自動ログインに失敗/);
    assert.equal(new URL(denied.page.url()).hash, '#qr');
    await denied.page.waitForTimeout(450);
    await denied.page.screenshot({ path: path.join(os.tmpdir(), 'hoppo-line-cancel.png') });
    await denied.page.locator('#authLineRetryBtn').click();
    await denied.page.waitForFunction(() => window.Cloud?.account && !document.querySelector('#loader'));
    assert.equal(denied.counts.exchanges, 1);
    assert.equal(denied.counts.login, 2);
    assert.equal(new URL(denied.page.url()).hash, '#qr');
    await denied.close();

    const web = await open({ mode: 'web', width: 1440 });
    await web.visit('#settings');
    assert.equal(web.counts.sdk, 0);
    await web.visit('?hoppoLineIntent=link&code=demo#settings');
    await web.page.locator('#authModal').waitFor();
    assert.equal(web.counts.links, 0);
    assert.equal(web.counts.login, 0);
    await web.page.locator('#authEmail').fill(email);
    await web.page.locator('#authPassword').fill(password);
    await web.page.locator('#authLoginBtn').click();
    await web.page.waitForFunction(() => Cloud.account && !document.querySelector('#loader'));
    await web.page.locator('#authLineLinkConsent').check();
    await web.page.locator('#authLineLinkBtn').click();
    await web.page.locator('#authStatus').filter({ hasText: '連携しました' }).waitFor();
    assert.equal(web.counts.login, 1);
    assert.equal(web.counts.links, 1);
    assert.equal(web.counts.exchanges, 0);
    assert.equal(new URL(web.page.url()).hash, '#settings');
    assert.deepEqual(errors, []);
    await web.close();
    console.log('LINE menu browser: LIFF, redirects, restoring points, new-user consent, cancellation and ordinary web passed.');
  } finally {
    await browser.close();
    await deleteApp(app);
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
