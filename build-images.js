// Draws the share image for each blog post. Needs Chrome. Run: npm run build-images
const fs = require('fs');
const path = require('path');
const { readFolder } = require('./build-blog');

(async () => {
  const { default: puppeteer } = await import('puppeteer-core');
  const icon = fs.readFileSync(path.join(__dirname, 'public', 'favicon.svg'), 'utf8');
  const browser = await puppeteer.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' });
  const page = await browser.newPage();
  await page.setViewport({ width: 1200, height: 630 });
  for (const { slug, title } of readFolder('posts', '')) {
    await page.setContent(`<style>body{margin:0;box-sizing:border-box;width:1200px;height:630px;padding:76px 84px;background:#182239;color:#fff;font:600 32px system-ui;display:flex;flex-direction:column;justify-content:space-between}
      div{display:flex;gap:20px;align-items:center}svg{width:64px;height:64px}h1{font-size:76px;line-height:1.08;letter-spacing:-.035em;margin:0;text-wrap:balance}p{margin:0;font-weight:400;color:#c9d3ee}</style>
      <div>${icon}Accessibility Checker</div><h1>${title}</h1><p>Blog</p>`);
    const file = path.join(__dirname, 'public', 'blog', slug, 'og.png');
    fs.mkdirSync(path.dirname(file), { recursive: true });
    await page.screenshot({ path: file });
    console.log('wrote', path.relative(__dirname, file));
  }
  await browser.close();
})();
