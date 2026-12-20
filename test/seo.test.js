// No Chrome needed.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { build, SITE } = require('../build-blog');

const PUBLIC = path.join(__dirname, '..', 'public');
const read = (f) => fs.readFileSync(path.join(PUBLIC, f), 'utf8');
const pages = ['index.html', ...Object.keys(build()).filter((f) => f.endsWith('index.html'))];

test('the built blog matches posts/', () => {
  for (const [file, text] of Object.entries(build())) assert.strictEqual(read(file), text, `${file} is out of date. Run npm run build-blog.`);
});

test('every page has complete search tags', () => {
  const seen = new Set();
  for (const file of pages) {
    const html = read(file);
    const title = html.match(/<title>(.*?)<\/title>/)[1];
    const description = html.match(/<meta name="description" content="(.*?)">/)[1];
    const url = SITE + `/${file}`.replace(/\/?index\.html$/, '') + (file === 'index.html' ? '/' : '');
    assert.ok(title.length <= 60, `${file}: title is ${title.length} characters`);
    assert.ok(description.length >= 70 && description.length <= 165, `${file}: description is ${description.length} characters`);
    assert.ok(!seen.has(title) && !seen.has(description), `${file}: repeated title or description`);
    seen.add(title).add(description);
    assert.ok(html.includes(`<link rel="canonical" href="${url}">`), `${file}: canonical`);
    const image = html.match(/<meta property="og:image" content="(.*?)">/)[1].replace(SITE, '');
    assert.ok(fs.existsSync(path.join(PUBLIC, image)), `${file}: ${image} does not exist. Run npm run build-images.`);
    assert.ok(read('sitemap.xml').includes(`<loc>${url}</loc>`), `${file}: not in the sitemap`);
    assert.strictEqual((html.match(/<h1[ >]/g) || []).length, 1, `${file}: needs one h1`);
    assert.ok(JSON.parse(html.match(/<script type="application\/ld\+json">(.*?)<\/script>/)[1])['@graph'].length);
  }
});

test('links between pages work', () => {
  for (const file of pages) {
    for (const [, href] of read(file).matchAll(/(?:href|src)="(\/[^"#?]*)/g)) {
      const target = path.join(PUBLIC, href);
      assert.ok(fs.existsSync(path.extname(target) ? target : path.join(target, 'index.html')), `${file}: ${href} does not exist`);
    }
  }
});
