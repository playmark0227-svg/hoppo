const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const read = name => fs.readFileSync(path.join(root, name), 'utf8');
const { VERSION } = require('../functions/policy.cjs');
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
  assert.deepEqual(urls, [origin + '/', origin + '/quiz.html', origin + '/legal.html']);
  for (const url of urls) {
    const html = read(new URL(url).pathname.slice(1) || 'index.html');
    assert.ok(html.includes('<link rel="canonical" href="' + url + '">'), url);
    assert.doesNotMatch(html, /<meta[^>]*noindex/i);
  }
});

test('registration, published terms and backend use the same consent version', () => {
  const legal = read('legal.html');
  assert.ok(legal.includes('<time datetime="' + VERSION + '">'));
  assert.ok(read('js/cloud.js').includes("const termsVersion = '" + VERSION + "';"));
  for (const file of ['index.html', 'legal.html', 'js/cloud.js']) {
    assert.doesNotMatch(read(file), /試験公開中|正式公開前に確定|現在は公開準備中/);
  }
  for (const file of ['legal.html', 'quiz.html']) {
    const css = read(file).match(/rel="stylesheet" href="([^"]+)"/)[1];
    assert.ok(css.endsWith(shell.ASSET_Q));
    assert.ok(shell.SHELL_ASSETS.includes('./' + css));
  }
  for (const id of ['terms', 'privacy', 'contact', 'retention', 'safety']) {
    assert.ok(legal.includes('id="' + id + '"'));
  }
});

test('search icons stay on the same crawlable URL across releases', () => {
  const icon = 'assets/images/icon-192.png';
  for (const file of ['index.html', 'quiz.html', 'legal.html']) {
    const head = read(file).split('</head>')[0];
    const links = head.match(/<link rel="(?:icon|apple-touch-icon)"[^>]*>/g) || [];
    assert.ok(links.some(link => link.includes('rel="icon"') && link.includes('type="image/png"')), file);
    for (const link of links) {
      assert.ok(link.includes('href="' + icon + '"') && link.includes('sizes="192x192"'), file);
    }
  }
  assert.ok(shell.SHELL_ASSETS.includes('./' + icon));
  const fallback = fs.readFileSync(path.join(root, 'favicon.ico'));
  assert.equal(fallback.readUInt32LE(0), 65536, 'ICO header');
  assert.deepEqual([fallback.readUInt16LE(4), fallback[6], fallback[7]], [1, 192, 192]);
  const png = fs.readFileSync(path.join(root, icon));
  assert.equal(fallback.readUInt32LE(14), png.length);
  assert.ok(fallback.subarray(fallback.readUInt32LE(18)).equals(png), 'ICO must contain the same PNG');
});

test('shared URLs and large cards point to the public page, never a session', () => {
  const origin = 'https://' + read('CNAME').trim() + '/';
  for (const file of ['index.html', 'quiz.html']) {
    const html = read(file);
    const url = file === 'index.html' ? origin : origin + file;
    assert.ok(html.includes('<meta property="og:url" content="' + url + '">'));
    assert.match(html, /name="twitter:card" content="summary_large_image"/);
    const card = html.match(/property="og:image" content="([^"]+)"/)[1];
    assert.ok(card.startsWith(origin) && card.endsWith(shell.ASSET_Q));
    assert.ok(html.includes('name="twitter:image" content="' + card + '"'));
    const png = fs.readFileSync(path.join(root, new URL(card).pathname));
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1200, 630]);
    const links = Array.from(html.matchAll(/class="share-(?:line|x)" href="([^"]+)"/g),
      m => new URL(m[1].replaceAll('&amp;', '&')));
    assert.equal(links.length, 2);
    assert.equal(links[0].searchParams.get('text').split('\n').pop(), url);
    assert.equal(links[1].searchParams.get('url'), url);
  }
});

test('standalone quiz matches the cited questions without loading the app', () => {
  const html = read('quiz.html');
  assert.doesNotMatch(html, /<script|<form/i);
  assert.match(read('index.html'), /href="quiz\.html"/);
  const catalog = JSON.parse(read('functions/catalog.json'));
  const questions = catalog.quizzes.find(q => q.id === 'basics').questions;
  const sections = html.match(/<section>[\s\S]*?<\/section>/g);
  assert.equal(sections.length, 3);
  for (const section of sections) {
    const found = questions.find(q => section.includes(q.q));
    assert.ok(found);
    for (const choice of found.choices) assert.ok(section.includes('>' + choice + '</label>'));
    assert.ok(section.includes('<strong>' + found.choices[found.answer] + '</strong>' + found.explain));
    assert.ok(section.includes(catalog.sources[found.source].url));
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
