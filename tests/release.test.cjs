const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const read = name => fs.readFileSync(path.join(root, name), 'utf8');
const shell = vm.runInNewContext(read('sw.js') + '\n({CACHE_VERSION, ASSET_Q, SHELL_ASSETS})', {
  self: { addEventListener() {} }
});

test('the app shell, lazy imports and install icons use one release version', () => {
  assert.match(shell.CACHE_VERSION, /^v\d+$/);
  assert.equal(shell.ASSET_Q, '?v=' + shell.CACHE_VERSION.slice(1));
  const scripts = fs.readdirSync(path.join(root, 'js')).filter(n => n.endsWith('.js'));
  for (const file of ['index.html', 'manifest.webmanifest', ...scripts.map(n => 'js/' + n)]) {
    for (const [query] of read(file).matchAll(/\?v=\d+/g)) assert.equal(query, shell.ASSET_Q, file);
  }
  for (const [, src] of read('index.html').matchAll(/(?:src|href)="((?:js|css)\/[^"]+)"/g)) {
    assert.ok(src.endsWith(shell.ASSET_Q), src);
    assert.ok(shell.SHELL_ASSETS.includes('./' + src), src);
  }
});

test('search discovery uses only public, canonical HTTPS pages', () => {
  const origin = 'https://' + read('CNAME').trim();
  assert.ok(read('robots.txt').split('\n').includes('Sitemap: ' + origin + '/sitemap.xml'));
  const urls = Array.from(read('sitemap.xml').matchAll(/<loc>([^<]+)<\/loc>/g), match => match[1]);
  assert.deepEqual(urls, [origin + '/', origin + '/legal.html']);
  for (const url of urls) {
    const html = read(new URL(url).pathname.slice(1) || 'index.html');
    assert.ok(html.includes('<link rel="canonical" href="' + url + '">'), url);
    assert.doesNotMatch(html, /<meta[^>]*noindex/i);
  }
});

test('all precached files and PWA icons exist with the declared dimensions', () => {
  for (const url of shell.SHELL_ASSETS) {
    const filename = url === './' ? 'index.html' : url.split('?')[0];
    assert.ok(fs.statSync(path.join(root, filename)).isFile(), filename);
  }
  const manifest = JSON.parse(read('manifest.webmanifest'));
  assert.ok(manifest.icons.some(icon => icon.purpose === 'maskable'));
  for (const { src, sizes } of manifest.icons) {
    assert.ok(src.endsWith(shell.ASSET_Q), src);
    const png = fs.readFileSync(path.join(root, src.split('?')[0]));
    assert.equal(png.readUInt32BE(16) + 'x' + png.readUInt32BE(20), sizes, src);
  }
});
