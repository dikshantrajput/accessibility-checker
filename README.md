# Accessibility Checker

[![Tests](https://github.com/dikshantrajput/accessibility-checker/actions/workflows/test.yml/badge.svg)](https://github.com/dikshantrajput/accessibility-checker/actions/workflows/test.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

Scan a web page for accessibility issues, get a score out of 100, and let Claude or another coding agent fix the code until it passes.

**[Try it online](https://accessibility-checker-xi.vercel.app)**. It's free and needs no account.

- **Real browser:** opens the page in Chrome at desktop and mobile size and checks it with [axe-core](https://github.com/dequelabs/axe-core) against WCAG 2.2 A and AA, plus best practices.
- **Fixes, not just errors:** shows the selector and HTML of every failing element, and suggests colours that pass for contrast issues.
- **Made for agents:** an MCP server and a Claude Code skill scan, fix and scan again, one issue at a time.
- **Private history:** earlier scans are saved only in your browser.

## Quick start

You need [Node.js](https://nodejs.org) 24 and Google Chrome.

```sh
git clone https://github.com/dikshantrajput/accessibility-checker.git
cd accessibility-checker
npm install
npm start
```

Open http://localhost:3000. Unlike the online version, your own copy can scan apps running on your computer.

From the terminal, with an optional file for the full report:

```sh
npm run scan -- https://example.com report.json
npm run scan -- page.html
```

## Fix issues with Claude

### Install the skill

```sh
curl -fsSL --create-dirs -o ~/.claude/skills/fix-accessibility/SKILL.md https://accessibility-checker-xi.vercel.app/skill.md
claude mcp add --scope user --transport http accessibility-web https://accessibility-checker-xi.vercel.app/api/mcp
```

Start a new Claude Code session and type `/fix-accessibility demo`. It downloads a sample page that scores 25, then improves it step by step.
For your own page, use `/fix-accessibility index.html` or `/fix-accessibility https://example.com`.

### Choose a scanner

| | Online scanner | Local scanner |
|---|---|---|
| Setup | Nothing to install | Clone this repository |
| Public pages | Yes | Yes |
| HTML files | The agent sends the HTML | Yes, with linked CSS |
| `localhost` apps | No | Yes |
| Compares with the last scan | No | Yes |

To add the local scanner, run this in the cloned folder after `npm install`:

```sh
claude mcp add --scope user accessibility -- node "$PWD/mcp.js"
```

### Other agents

Add the online scanner to any agent that supports MCP over HTTP. For Cursor, in `~/.cursor/mcp.json`:

```json
{ "mcpServers": { "accessibility-web": { "url": "https://accessibility-checker-xi.vercel.app/api/mcp" } } }
```

Or add the local scanner:

```json
{ "mcpServers": { "accessibility": { "command": "node", "args": ["/full/path/to/accessibility-checker/mcp.js"] } } }
```

[sample/PROMPT.md](sample/PROMPT.md) is a ready-made demo prompt for agents without skills.

### Tools

| Tool | What it does |
|---|---|
| `scan_page` | Scans a page and returns its score and issues, worst first |
| `get_issue` | Lists every element that fails one rule (local scanner only) |

## Scoring

The score starts at 100. Each failed rule takes points off once, however many elements it affects. The pass mark is 90.

| Failed rule | Points |
|---|---|
| Critical | 25 |
| Serious | 15 |
| Other WCAG A or AA rules | 10 |
| Best practice, at any severity | 5 |

This is the project's own formula, meant for tracking progress. It is not an official measure. Issues marked "needs review" don't change the score.

## Limits

- Automated checks find only some accessibility problems. A score of 100 does not prove that a page is fully accessible or legally compliant.
- It checks one page at a time and can't sign in, so pages behind a login show the login page.
- Scores can vary a little between scans on sites that load content slowly.
- Some sites redirect by country. The report warns you when that happens. See below for ways around it.

## Sites that redirect by country

The online version scans from the US. To scan from somewhere else with your own copy, use a VPN or a proxy:

```sh
PROXY_URL=http://user:pass@host:port npm start
```

You can also run a scan on a GitHub machine, which is normally in the US. Fork this repository, clone your fork, enable Actions on it and sign in with the [GitHub CLI](https://cli.github.com).
Then tick "Scan from the US" on the local page, or run:

```sh
npm run scan:us -- https://example.com report.json
```

In a public fork, anyone can see these runs and download their reports.

## Deploy your own

```sh
npx vercel login
npx vercel deploy --prod
```

It works on Vercel's free Hobby plan, which is for personal, non-commercial use. The hosted version has no login or rate limit, and it refuses private and internal addresses.
Pasted HTML is limited to about 4.5 MB.

The skill, the web page and the sample prompt contain this project's online address. Replace `accessibility-checker-xi.vercel.app` in `public/` and `sample/` with yours, and set `HOSTED_URL` for the local MCP server.

## Blog and SEO

Posts are HTML files in `posts/`, each starting with its title, description, short answer and dates. The About and Privacy pages are in `pages/`. After changing one, set its `updated` date and run:

```sh
npm run build-blog
```

For a new post or title, also run `npm run build-images` to make its share image.

The first command rebuilds the blog pages, `sitemap.xml`, the RSS feed and `llms.txt` in `public/`. Don't edit those by hand. After deploying, `npm run indexnow` tells Bing and other IndexNow search engines about the pages.

For your own copy, replace the About and Privacy pages and the author in `build-blog.js`. Also change the site address in `build-blog.js`, `public/index.html` and `public/robots.txt`, and use your own IndexNow key file.

## Configuration

| Variable | Purpose |
|---|---|
| `PORT` | Port for the local site (default 3000) |
| `CHROME_PATH` | Use a different Chrome |
| `PROXY_URL` | Send local scans through a proxy |
| `HOSTED_URL` | Online scanner that the local MCP server uses for `from_us` scans |

## How it works

| File | Role |
|---|---|
| `scan.js` | Opens the page, runs axe-core, merges desktop and mobile results, and scores them |
| `rules.js` | The rules to run, built from axe-core's metadata |
| `mcp.js` | MCP server for coding agents |
| `server.js` | Local website |
| `api/` | Hosted versions of the scan and MCP endpoints |
| `guard.js` | Blocks private and internal addresses when hosted |
| `us-scan.js` | Runs a scan through GitHub Actions |
| `posts/`, `pages/`, `build-blog.js` | Blog posts, other pages, and the script that builds them with the sitemap and feed |
| `public/` | Web page, blog, skill and sample page |

## Contributing

Issues and pull requests are welcome. Start with [CONTRIBUTING.md](CONTRIBUTING.md). To report a security problem, see [SECURITY.md](SECURITY.md).

## Licence

[MIT](LICENSE). Scans are powered by [axe-core](https://github.com/dequelabs/axe-core) (MPL-2.0) by Deque Systems. This project is not affiliated with Deque.
