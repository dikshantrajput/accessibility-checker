// Tells Bing and other IndexNow search engines about the pages in the sitemap. Run after deploying: npm run indexnow
const fs = require('fs');
const path = require('path');
const { SITE } = require('./build-blog');

const dir = path.join(__dirname, 'public');
const key = fs.readdirSync(dir).find((f) => /^[0-9a-f]{32}\.txt$/.test(f)).replace('.txt', '');
const urlList = [...fs.readFileSync(path.join(dir, 'sitemap.xml'), 'utf8').matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]);
fetch('https://api.indexnow.org/indexnow', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ host: new URL(SITE).host, key, keyLocation: `${SITE}/${key}.txt`, urlList }),
}).then((r) => {
  console.log(`Sent ${urlList.length} addresses. IndexNow answered ${r.status}.`);
  if (!r.ok) process.exitCode = 1;
});
