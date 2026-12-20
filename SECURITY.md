# Security

Please don't report security problems in a public issue.

Use **Report a vulnerability** on this repository's [Security tab](https://github.com/dikshantrajput/accessibility-checker/security). Include the steps to reproduce the problem and what an attacker could do.

## What matters most

- Getting the hosted version to reach private or internal addresses (`guard.js`)
- Running code in the web page through a scanned page's content
- Getting a scanned page to run code outside the browser

The local version (`npm start` and `mcp.js`) can open any address your computer can reach. That is intended, so don't expose it to the internet. Use the version in `api/` for that.

Only the latest version on `main` gets security fixes.
