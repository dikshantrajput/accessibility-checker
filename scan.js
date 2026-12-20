// Opens a page in Chrome at desktop and mobile size, runs axe-core, and builds one merged report.
// CLI: node scan.js <url | file.html> [output.json]
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const axe = require('axe-core');
const RULES = require('./rules');
const { startGuard } = require('./guard');

const PASS_SCORE = 90;
const VIEWPORTS = {
  desktop: { width: 1350, height: 940 },
  mobile: { width: 412, height: 823, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- contrast suggestions ----------
const toRgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const toHex = (rgb) => '#' + rgb.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
function luminance(hex) {
  const [r, g, b] = toRgb(hex).map((v) => {
    v /= 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}
// Smallest shift of `color` towards black or white that reaches the target ratio against `other`.
function fixColor(color, other, target) {
  const rgb = toRgb(color);
  for (let step = 1; step <= 100; step++) {
    const t = step / 100;
    const options = [rgb.map((v) => v * (1 - t)), rgb.map((v) => v + (255 - v) * t)].map(toHex);
    const hit = options.find((c) => contrast(c, other) >= target);
    if (hit) return hit;
  }
  return null;
}
function contrastInfo(node) {
  const d = [...node.any, ...node.all, ...node.none].map((c) => c.data).find((x) => x && x.fgColor && x.bgColor);
  if (!d) return {};
  const target = parseFloat(d.expectedContrastRatio) || 4.5;
  return {
    colors: { fgColor: d.fgColor, bgColor: d.bgColor, ratio: d.contrastRatio, required: target },
    colors_fixed: {
      fixedFg: { foreground: fixColor(d.fgColor, d.bgColor, target), background: d.bgColor },
      fixedBg: { foreground: d.fgColor, background: fixColor(d.bgColor, d.fgColor, target) },
    },
  };
}

// ---------- page loading ----------
async function scrollThrough(page) {
  // Triggers lazy loading; capped so infinite-scroll listings still finish.
  for (let i = 0; i < 12; i++) {
    const atEnd = await page.evaluate(() => {
      window.scrollBy(0, window.innerHeight);
      return window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 5;
    });
    await sleep(250);
    if (atEnd) break;
  }
  await page.evaluate(() => window.scrollTo(0, 0));
  await sleep(500);
}

async function runAxe(page) {
  // Every frame needs axe so iframe content is checked too.
  await Promise.all(page.frames().map(async (frame) => {
    const inject = frame.evaluate(`${axe.source}; axe.configure({ allowedOrigins: ['<unsafe_all_origins>'] }); true`);
    await Promise.race([inject, sleep(10000)]).catch(() => {});
  }));
  return page.evaluate(
    (ids) => axe.run(document, {
      runOnly: { type: 'rule', values: ids },
      resultTypes: ['violations', 'incomplete'],
      frameWaitTime: 20000,
    }),
    RULES.map((r) => r.id),
  );
}

async function scanViewport(browser, { url, html }, name) {
  const context = await browser.createBrowserContext();
  try {
    const page = await context.newPage();
    const proxy = !process.env.HOSTED && process.env.PROXY_URL && new URL(process.env.PROXY_URL);
    if (proxy && proxy.username) {
      await page.authenticate({ username: decodeURIComponent(proxy.username), password: decodeURIComponent(proxy.password) });
    }
    let ua = (await browser.userAgent()).replace('Headless', '');
    if (name === 'mobile') ua = ua.replace(/\([^)]*\)/, '(Linux; Android 10; K)').replace(' Safari/', ' Mobile Safari/');
    await page.setUserAgent(ua);
    await page.setExtraHTTPHeaders({ 'Accept-Language': 'en-US,en;q=0.9' });
    await page.setViewport(VIEWPORTS[name]);
    await page.setBypassCSP(true);

    let status = 200;
    if (html) {
      await page.setContent(html, { waitUntil: 'domcontentloaded', timeout: 45000 });
    } else {
      const res = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 45000 });
      status = res ? res.status() : 200;
      if (res && res.headers()['x-scan-blocked']) throw new Error('Private and internal addresses cannot be scanned.');
    }
    await page.waitForNetworkIdle({ idleTime: 1000, timeout: 12000 }).catch(() => {});
    await scrollThrough(page);
    return { status, finalUrl: html ? null : page.url(), pageTitle: await page.title(), axe: await runAxe(page) };
  } finally {
    await context.close().catch(() => {}); // keep the original error if Chrome has gone
  }
}

// ---------- merging and scoring ----------
const flat = (target) => target.flat(Infinity).join(' ');

function mergeNodes(results, rule, kind) {
  const items = new Map();
  for (const [view, res] of Object.entries(results)) {
    const hit = res.axe[kind].find((v) => v.id === rule.id);
    for (const node of hit ? hit.nodes : []) {
      const selector = flat(node.target);
      if (!items.has(selector)) {
        const snippet = node.html.length > 600 ? node.html.slice(0, 600) + '…' : node.html;
        items.set(selector, {
          selector, snippet, summary: node.failureSummary,
          ...(rule.id === 'color-contrast' ? contrastInfo(node) : {}),
          is_desktop: false, is_mobile: false,
        });
      }
      items.get(selector)[`is_${view}`] = true;
    }
  }
  return [...items.values()];
}

// Each failed rule costs points once, however many elements it affects.
function penalty(issue) {
  if (issue.impact === 'Best Practice') return 5;
  return { critical: 25, serious: 15 }[issue.severity] || 10;
}

function buildReport(results, requested) {
  const groups = { urgent_issue: {}, needs_review: {}, passed_audits: {}, not_applicable: {} };
  const views = Object.values(results);
  for (const rule of RULES) {
    const find = (kind) => views.map((v) => v.axe[kind].find((x) => x.id === rule.id)).find(Boolean);
    const base = { id: rule.id, axe_rule: rule.id, title: rule.title };
    const failed = find('violations');
    const review = find('incomplete');
    if (failed || review) {
      const issue = {
        ...base,
        impact: rule.level === 'Best Practice' ? 'Best Practice' : 'Legal Risk',
        severity: (failed || review).impact,
        wcag_level: rule.level,
        wcag_criteria: rule.criteria,
        disabilities_affected: rule.affects,
        why: rule.why,
        help_url: rule.helpUrl,
        details: { items: mergeNodes(results, rule, failed ? 'violations' : 'incomplete') },
      };
      groups[failed ? 'urgent_issue' : 'needs_review'][rule.id] = issue;
    } else {
      groups[find('passes') ? 'passed_audits' : 'not_applicable'][rule.id] = base;
    }
  }

  const failures = Object.values(groups.urgent_issue);
  const elements = failures.reduce((n, i) => n + i.details.items.length, 0);
  const passed = Object.keys(groups.passed_audits).length;
  const na = Object.keys(groups.not_applicable).length;
  const total = elements + passed + na || 1;
  const score = Math.max(0, 100 - failures.reduce((n, i) => n + penalty(i), 0));
  const first = views[0];

  const warnings = [];
  if (requested.url) {
    const strip = (u) => { const x = new URL(u); return x.hostname.replace(/^www\./, '') + x.pathname.replace(/\/$/, ''); };
    const moved = views.find((v) => strip(v.finalUrl) !== strip(requested.url));
    if (moved) warnings.push(`The site redirected to ${moved.finalUrl}, so this report is for that page and not the one you entered.`);
    const bad = views.find((v) => v.status >= 400);
    if (bad) warnings.push(`The site answered with HTTP ${bad.status}. This may be an error or bot-protection page.`);
  }

  return {
    link: requested.url || 'Pasted HTML',
    final_url: first.finalUrl,
    page_title: first.pageTitle,
    scanned_at: new Date().toISOString(),
    warnings,
    report: {
      score,
      pass_score: PASS_SCORE,
      compliant: score >= PASS_SCORE,
      counts: { urgent: failures.length, urgent_elements: elements, needs_review: Object.keys(groups.needs_review).length, passed, not_applicable: na },
      urgent_issue_percent: Math.round((elements / total) * 100),
      passed_audits_percent: Math.round((passed / total) * 100),
      not_applicable_percent: Math.round((na / total) * 100),
      ...groups,
    },
  };
}

function normalizeUrl(input) {
  const text = String(input || '').trim();
  const url = new URL(/^[a-z][a-z\d+.-]*:\/\//i.test(text) ? text : `https://${text}`);
  if (!/^https?:$/.test(url.protocol)) throw new Error('Only http and https addresses can be scanned.');
  return url.href;
}

async function findChrome(args) {
  if (process.env.VERCEL) {
    const { default: chromium } = await import('@sparticuz/chromium');
    // The options this Chromium build needs inside a function, minus the two that weaken web security.
    const unsafe = ['--disable-web-security', '--allow-running-insecure-content'];
    args.push('--disable-dev-shm-usage', ...chromium.args.filter((a) => !unsafe.includes(a) && !a.startsWith('--headless')));
    return { executablePath: await chromium.executablePath() };
  }
  return process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' };
}

async function scan(input) {
  if (input.file && process.env.HOSTED) throw new Error('Files cannot be scanned here. Send the HTML instead.');
  const requested = input.html ? { html: input.html } : { url: input.file ? pathToFileURL(path.resolve(input.file)).href : normalizeUrl(input.url) };
  const args = [];
  const guard = process.env.HOSTED ? await startGuard() : null;
  if (guard) {
    args.push(`--proxy-server=http://127.0.0.1:${guard.address().port}`, '--proxy-bypass-list=<-loopback>', '--force-webrtc-ip-handling-policy=disable_non_proxied_udp');
  } else if (process.env.PROXY_URL) {
    const { protocol, host } = new URL(process.env.PROXY_URL); // login is sent separately
    args.push(`--proxy-server=${protocol}//${host}`);
  }
  let browser;
  try {
    const { default: puppeteer } = await import('puppeteer-core'); // ES module, so require() fails on Vercel
    browser = await puppeteer.launch({
      headless: process.env.VERCEL ? 'shell' : true,
      args,
      ...(await findChrome(args)),
    });
    const results = {};
    for (const name of Object.keys(VIEWPORTS)) results[name] = await scanViewport(browser, requested, name);
    return buildReport(results, requested);
  } finally {
    if (browser) await browser.close();
    if (guard) { guard.close(); guard.closeAllConnections(); }
  }
}

function printReport(r) {
  r.warnings.forEach((w) => console.log('WARNING:', w));
  console.log(`${r.final_url || r.link} | ${r.page_title}\nScore ${r.report.score}/100`, r.report.counts);
  for (const i of Object.values(r.report.urgent_issue)) console.log(`FAIL   [${i.impact}] ${i.title} (${i.details.items.length})`);
  for (const i of Object.values(r.report.needs_review)) console.log(`REVIEW [${i.impact}] ${i.title} (${i.details.items.length})`);
}

module.exports = { scan, normalizeUrl, printReport, contrast, fixColor };

if (require.main === module) {
  const [target, out] = process.argv.slice(2);
  if (!target) {
    console.error('Usage: node scan.js <url | file.html> [output.json]');
    process.exit(1);
  }
  scan(fs.existsSync(target) ? { html: fs.readFileSync(target, 'utf8') } : { url: target }).then((r) => {
    printReport(r);
    if (out) fs.writeFileSync(out, JSON.stringify(r, null, 2));
  }).catch((e) => { console.error('Scan failed:', e.message); process.exit(1); });
}
