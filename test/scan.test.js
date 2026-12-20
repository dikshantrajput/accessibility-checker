// Needs Chrome.
const test = require('node:test');
const assert = require('node:assert');
const { scan, normalizeUrl, contrast, fixColor } = require('../scan');

const links = Array.from({ length: 14 }, (_, i) => `<p><a style="color:#329c92;background:#fff" href="/s${i}">Sunglasses ${i}</a></p>`).join('');
const icons = ['eyeglasses', 'sunglasses', 'contacts'].map((t) => `<p><a href="/${t}"><img height="40" width="40" alt="${t}" src="data:,">${t}</a></p>`).join('');
const html = `<!DOCTYPE html><html lang="en"><head><title>Sunglasses</title><meta name="viewport" content="width=device-width"></head><body><main><h1>Sunglasses</h1>
<div class="aa-Autocomplete" role="combobox" aria-haspopup="listbox" aria-labelledby="autocomplete-0-label" aria-expanded="true" aria-owns="autocomplete-0-list">
<input class="aa-Input" aria-autocomplete="both" aria-labelledby="autocomplete-0-label" id="autocomplete-0-input" placeholder="What are you looking for" type="search"></div>
<ul class="aa-List" role="listbox" aria-labelledby="autocomplete-0-0-label" id="autocomplete-0-0-list"><li role="option">Aviator</li></ul>
<div role="region" aria-label="Filters"><p>Shape</p></div><div role="region" aria-label="Filters"><p>Size</p></div>
${icons}${links}</main></body></html>`;

test('finds the known issues on a shop page', async () => {
  const { report } = await scan({ html });
  const count = (id) => report.urgent_issue[id]?.details.items.length;
  assert.strictEqual(count('aria-input-field-name'), 1);
  assert.strictEqual(count('aria-required-attr'), 1);
  assert.ok(count('aria-valid-attr-value') >= 1);
  assert.strictEqual(count('color-contrast'), 14);
  assert.strictEqual(count('image-redundant-alt'), 3);
  assert.strictEqual(count('landmark-unique'), 1);
  const item = report.urgent_issue['color-contrast'].details.items[0];
  assert.ok(item.is_desktop && item.is_mobile);
  assert.ok(contrast(item.colors_fixed.fixedFg.foreground, '#ffffff') >= 4.5);
  assert.ok(contrast(item.colors_fixed.fixedBg.background, '#329c92') >= 4.5);
  assert.strictEqual(report.compliant, false);
  assert.strictEqual(report.score, 10);
});

test('a clean page passes', async () => {
  const { report } = await scan({ html: '<!DOCTYPE html><html lang="en"><title>Hi</title><main><h1>Hello</h1><p>Text</p></main></html>' });
  assert.strictEqual(report.score, 100);
});

test('checks addresses and colours', () => {
  assert.strictEqual(normalizeUrl('example.com'), 'https://example.com/');
  assert.throws(() => normalizeUrl('file:///etc/passwd'));
  assert.ok(contrast(fixColor('#777777', '#ffffff', 4.5), '#ffffff') >= 4.5);
});

test('hosted mode blocks private addresses', () => {
  const { isPublic } = require('../guard');
  for (const ip of ['127.0.0.1', '10.1.2.3', '169.254.169.254', '192.168.1.1', '::1', '::ffff:127.0.0.1', 'fd00::1', 'fe80::1', '2002:7f00:1::', '2001::1', '2001:0:1::1']) assert.ok(!isPublic(ip), ip);
  for (const ip of ['1.1.1.1', '2606:4700:4700::1111', '2001:4860:4860::8888']) assert.ok(isPublic(ip), ip);
});

test('every rule has the details a report needs', () => {
  const rules = require('../rules');
  assert.ok(rules.length >= 100);
  for (const r of rules) {
    assert.match(r.level, /^(Level AA?|Best Practice)$/, r.id);
    assert.ok(r.title && r.why && r.helpUrl && r.affects.length, r.id);
    for (const c of r.criteria) assert.match(c, /^\d\.\d+\.\d+: /, `${r.id}: add ${c} to CRITERIA in rules.js`);
  }
});
