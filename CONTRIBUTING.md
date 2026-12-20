# Contributing

Thanks for helping. Bug reports, fixes and documentation improvements are all welcome.

## Report a bug

Open an issue with the page address or a small piece of HTML that shows the problem, what you expected and what happened.
Remove anything private first.

If a rule itself seems wrong, check whether [axe-core](https://github.com/dequelabs/axe-core/issues) gives the same result. If it does, report it there.

## Make a change

1. For anything large, open an issue first so we can agree on the approach.
2. Fork and clone the repository, then run `npm install`. You need Node.js 24 and Google Chrome.
3. Make your change and add a test if it changes behaviour.
4. Run `npm test`.
5. Open a pull request that explains what changed and why.

## Guidelines

- Keep it simple. There is no build step or framework, and new dependencies need a good reason.
- Content from scanned pages is untrusted. In the web page, add it as text and never as HTML.
- `mcp.js` must not write to stdout, because stdout carries the MCP protocol.
- Anything reachable from `api/` must keep blocking private and internal addresses.
- This tool should pass its own checks. After changing the web page, run `npm start`, then `npm run scan -- http://localhost:3000`. Check keyboard use too.
- Don't copy rule text or other content from commercial accessibility tools.

Contributions are released under the [MIT License](LICENSE). Please be respectful and assume good intent.
