// Builds the blog, sitemap and feed in public/ from the files in posts/ and pages/. Run: npm run build-blog
// Each file starts with a JSON comment holding its details, followed by plain HTML.
const fs = require('fs');
const path = require('path');

const SITE = 'https://accessibility-checker-xi.vercel.app';
const NAME = 'Accessibility Checker';
const REPO = 'https://github.com/dikshantrajput/accessibility-checker';
const HOME_UPDATED = '2026-12-20'; // change when the home page's content changes
const PUBLIC = path.join(__dirname, 'public');

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const longDate = (d) => new Date(`${d}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const jsonLd = (graph) => `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replace(/</g, '\\u003c')}</script>`;

// Wide tables scroll sideways on phones, so keyboard users need to be able to focus them.
const scrollable = (html) => html.replace(/<div class="scroll">(\s*<table>\s*<caption>)(.*?)</g, (_, start, caption) => `<div class="scroll" role="region" tabindex="0" aria-label="${esc(caption)}">${start}${caption}<`);

function readFolder(folder, base) {
  const dir = path.join(__dirname, folder);
  return fs.readdirSync(dir).filter((f) => f.endsWith('.html')).map((file) => {
    const [, meta, body] = fs.readFileSync(path.join(dir, file), 'utf8').match(/^<!--([\s\S]*?)-->\s*([\s\S]*)$/);
    const slug = file.replace('.html', '');
    return { ...JSON.parse(meta), slug, url: `${base}/${slug}`, body: scrollable(body.trim()) };
  }).sort((a, b) => a.order - b.order);
}

const publisher = { '@type': 'Organization', '@id': `${SITE}/#org`, name: NAME, url: `${SITE}/`, logo: `${SITE}/icon-512.png`, sameAs: [REPO] };
const author = { '@type': 'Person', '@id': `${SITE}/about#author`, name: 'Dikshant Rajput', url: `${SITE}/about`, jobTitle: 'Senior full-stack and AI engineer', sameAs: ['https://github.com/dikshantrajput', 'https://dikshantraj.dev'] };
const crumbs = (...items) => ({
  '@type': 'BreadcrumbList',
  itemListElement: items.map(([name, item], i) => ({ '@type': 'ListItem', position: i + 1, name, item })),
});

function layout({ title, description, url, image = 'og.png', imageAlt = 'Accessibility Checker: scan a page, get a score, fix the issues', type = 'website', head = '', index = true, body }) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
${index ? `<meta name="robots" content="max-image-preview:large">
<link rel="canonical" href="${url}">` : '<meta name="robots" content="noindex">'}
<meta property="og:type" content="${type}">
<meta property="og:site_name" content="${NAME}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${SITE}/${image}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(imageAlt)}">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/icon-512.png">
<link rel="alternate" type="application/rss+xml" title="${NAME} blog" href="/blog/feed.xml">
<link rel="stylesheet" href="/blog/blog.css">
<link rel="stylesheet" href="/site.css">
${head}
</head>
<body>
<a class="skip" href="#content">Skip to content</a>
<header class="site-head">
  <a class="wordmark" href="/"><span class="brandmark" aria-hidden="true">a/</span>Accessibility Checker</a>
  <nav aria-label="Main navigation">
    <a href="/#workspace">Scanner</a><a href="/#history">History</a><a href="/#agents">Agent setup</a><a href="/blog">Guides</a>
  </nav>
  <a class="repo-link" href="https://github.com/dikshantrajput/accessibility-checker">GitHub ↗</a>
</header>
<main id="content">
${body}
</main>
<footer class="site-foot">
  <div class="foot-brand"><a class="wordmark" href="/"><span class="brandmark" aria-hidden="true">a/</span>Accessibility Checker</a><p>Open-source accessibility testing for the web.</p></div>
  <nav aria-label="Footer">
    <div><strong>Checker</strong><a href="/#workspace">Scan a page</a><a href="/#history">Scan history</a><a href="/#agents">Agent setup</a></div>
    <div><strong>Resources</strong><a href="/blog">All guides</a><a href="/blog/feed.xml">RSS feed</a><a href="https://github.com/dikshantrajput/accessibility-checker">Source code ↗</a></div>
    <div><strong>Project</strong><a href="/about">About</a><a href="/privacy">Privacy</a></div>
  </nav>
</footer>
</body>
</html>
`;
}

function postPage(post, posts) {
  const related = post.related.map((slug) => {
    const other = posts.find((p) => p.slug === slug);
    if (!other) throw new Error(`${post.slug}: no post called ${slug}`);
    return `<li><a href="/blog/${slug}">${esc(other.title)}</a></li>`;
  });
  const dates = `<time datetime="${post.published}">${longDate(post.published)}</time>${post.updated !== post.published ? `, updated <time datetime="${post.updated}">${longDate(post.updated)}</time>` : ''}`;
  return layout({
    title: post.title,
    description: post.description,
    url: post.url,
    type: 'article',
    image: `blog/${post.slug}/og.png`,
    imageAlt: post.title,
    head: `<meta property="article:published_time" content="${post.published}">
<meta property="article:modified_time" content="${post.updated}">
${jsonLd([{
    '@type': 'BlogPosting', '@id': `${post.url}#article`, headline: post.title, description: post.description, url: post.url, mainEntityOfPage: post.url,
    datePublished: post.published, dateModified: post.updated, inLanguage: 'en', image: `${post.url}/og.png`, author, publisher,
  }, crumbs(['Home', `${SITE}/`], ['Blog', `${SITE}/blog`], [post.title, post.url])])}`,
    body: `<nav class="crumbs" aria-label="Breadcrumb"><a href="/">Home</a> / <a href="/blog">Blog</a></nav>
<article>
<h1>${esc(post.title)}</h1>
<p class="by">By <a href="/about">Dikshant Rajput</a>, senior full-stack and AI engineer · ${dates}</p>
<div class="answer"><h2>Short answer</h2><p>${post.answer}</p></div>
${post.body}
</article>
<aside class="cta"><h2>Check your own page</h2><p>Scan any public page for accessibility issues. It's free and needs no account.</p><a class="button" href="/">Scan a page</a></aside>
<section><h2>Read next</h2><ul>${related.join('')}</ul></section>`,
  });
}

function build() {
  const posts = readFolder('posts', `${SITE}/blog`);
  const pages = readFolder('pages', SITE);
  const out = {};
  const blogText = 'Practical guides to checking websites for accessibility and SEO problems, with tools, steps and real test results.';
  out['blog/index.html'] = layout({
    title: 'Accessibility and SEO blog | Accessibility Checker',
    description: blogText,
    url: `${SITE}/blog`,
    head: jsonLd([{ '@type': 'Blog', '@id': `${SITE}/blog#blog`, name: `${NAME} blog`, description: blogText, url: `${SITE}/blog`, publisher,
      blogPost: posts.map((p) => ({ '@type': 'BlogPosting', headline: p.title, url: p.url, datePublished: p.published })) }, crumbs(['Home', `${SITE}/`], ['Blog', `${SITE}/blog`])]),
    body: `<h1>Accessibility and SEO blog</h1>
<p class="lead">${blogText}</p>
<ul class="list">${posts.map((p) => `<li><h2><a href="/blog/${p.slug}">${esc(p.title)}</a></h2><p>${esc(p.description)}</p><p class="by"><time datetime="${p.published}">${longDate(p.published)}</time></p></li>`).join('\n')}</ul>`,
  });
  for (const p of posts) out[`blog/${p.slug}/index.html`] = postPage(p, posts);
  for (const p of pages) {
    out[`${p.slug}/index.html`] = layout({
      title: p.title, description: p.description, url: p.url,
      head: jsonLd([{ '@type': p.slug === 'about' ? 'AboutPage' : 'WebPage', name: p.title, url: p.url, description: p.description, dateModified: p.updated, publisher }, ...(p.slug === 'about' ? [author] : [])]),
      body: `<h1>${esc(p.heading || p.title)}</h1>\n<p class="by">Last updated <time datetime="${p.updated}">${longDate(p.updated)}</time></p>\n${p.body}`,
    });
  }
  out['404.html'] = layout({
    title: `Page not found | ${NAME}`, description: 'This page does not exist.', url: `${SITE}/`, index: false,
    body: '<h1>Page not found</h1><p>This page doesn\'t exist or has moved. You can <a href="/">scan a page</a> or <a href="/blog">read the blog</a>.</p>',
  });

  const latest = posts.map((p) => p.updated).sort().pop();
  const urls = [[`${SITE}/`, HOME_UPDATED], [`${SITE}/blog`, latest], ...[...posts, ...pages].map((p) => [p.url, p.updated])];
  out['sitemap.xml'] = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(([loc, mod]) => `  <url><loc>${loc}</loc><lastmod>${mod}</lastmod></url>`).join('\n')}
</urlset>
`;
  out['blog/feed.xml'] = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel>
<title>${NAME} blog</title><link>${SITE}/blog</link><description>${esc(blogText)}</description><language>en</language>
<atom:link href="${SITE}/blog/feed.xml" rel="self" type="application/rss+xml"/>
${posts.map((p) => `<item><title>${esc(p.title)}</title><link>${p.url}</link><guid>${p.url}</guid><pubDate>${new Date(`${p.published}T00:00:00Z`).toUTCString()}</pubDate><description>${esc(p.description)}</description></item>`).join('\n')}
</channel></rss>
`;
  out['llms.txt'] = `# ${NAME}

> Free, open source tool that scans a web page for accessibility issues (WCAG 2.2 A and AA) at desktop and mobile size, gives a score out of 100, and lets AI coding agents fix the code and scan again.

Automated checks find only some accessibility problems. A score of 100 does not prove compliance.

## Use it

- [Web scanner](${SITE}/): enter a public address or paste HTML
- [MCP server](${SITE}/api/mcp): HTTP, no login, with a scan_page tool that takes a url or html
- [Claude Code skill](${SITE}/skill.md): scans, fixes one issue at a time and scans again
- [Source code and setup](${REPO})

## Guides

${posts.map((p) => `- [${p.title}](${p.url}): ${p.description}`).join('\n')}
`;
  return out;
}

module.exports = { build, readFolder, SITE };

if (require.main === module) {
  for (const [file, text] of Object.entries(build())) {
    fs.mkdirSync(path.dirname(path.join(PUBLIC, file)), { recursive: true });
    fs.writeFileSync(path.join(PUBLIC, file), text);
    console.log('wrote', file);
  }
}
