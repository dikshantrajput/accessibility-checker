// Needs Chrome. Plays the agent's part: scan a local page, fix it, scan again.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const { Client } = require('@modelcontextprotocol/sdk/client/index.js');
const { StdioClientTransport } = require('@modelcontextprotocol/sdk/client/stdio.js');

const page = (color, alt) => `<!DOCTYPE html><html lang="en"><head><title>Shop</title><meta name="viewport" content="width=device-width"></head>
<body><main><h1>Shop</h1><img src="data:," ${alt} width="40" height="40">${Array.from({ length: 7 }, (_, i) => `<p class="price" style="color:${color};background:#fff">Price ${i}</p>`).join('')}</main></body></html>`;

test('an agent can scan, look closer, fix and confirm', async (t) => {
  let html = page('#aaaaaa', '');
  const site = http.createServer((req, res) => res.writeHead(200, { 'Content-Type': 'text/html' }).end(html));
  await new Promise((r) => site.listen(0, '127.0.0.1', r));
  const client = new Client({ name: 'test', version: '1.0.0' });
  t.after(async () => { await client.close(); site.close(); site.closeAllConnections(); });
  await client.connect(new StdioClientTransport({ command: process.execPath, args: [path.join(__dirname, '..', 'mcp.js')] }));
  const call = async (name, args) => {
    const r = await client.callTool({ name, arguments: args });
    return { error: !!r.isError, text: r.content[0].text };
  };

  assert.deepStrictEqual((await client.listTools()).tools.map((x) => x.name), ['scan_page', 'get_issue']);
  const url = `localhost:${site.address().port}`; // no http:// on purpose
  assert.ok((await call('get_issue', { url, rule: 'color-contrast' })).error);

  const first = await call('scan_page', { url });
  assert.ok(!first.error, first.text);
  assert.match(first.text, /rule: image-alt \| critical/);
  assert.match(first.text, /Change to text #[0-9a-f]{6}/);
  assert.match(first.text, /and 2 more/);
  assert.ok(first.text.indexOf('rule: image-alt') < first.text.indexOf('rule: color-contrast'));
  assert.match((await call('get_issue', { url, rule: 'color-contrast' })).text, /\n7\. /);

  html = page('#333333', 'alt="Blue sunglasses"');
  const second = await call('scan_page', { url });
  assert.match(second.text, /-> 100, 8 failing element\(s\) gone, 0 new, 0 still failing/);

  assert.ok((await call('scan_page', { url: 'file:///etc/passwd' })).error);
  assert.match((await client.getPrompt({ name: 'fix', arguments: { url } })).messages[0].content.text, /scan_page/);
});

test('an agent can improve the sample HTML file', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'a11y-'));
  const file = path.join(dir, 'page.html');
  const sample = fs.readFileSync(path.join(__dirname, '..', 'sample', 'PROMPT.md'), 'utf8').match(/```html\n([\s\S]*)```/)[1];
  fs.writeFileSync(file, sample);
  const client = new Client({ name: 'test', version: '1.0.0' });
  t.after(async () => { await client.close(); fs.rmSync(dir, { recursive: true }); });
  await client.connect(new StdioClientTransport({ command: process.execPath, args: [path.join(__dirname, '..', 'mcp.js')] }));
  const scanFile = async () => (await client.callTool({ name: 'scan_page', arguments: { file } })).content[0].text;
  assert.match(await scanFile(), /Score 25\/100/);
  fs.writeFileSync(file, sample.replaceAll('<img ', '<img alt="Sunglasses" '));
  assert.match(await scanFile(), /score 25 -> 50, 2 failing element\(s\) gone, 0 new/);
  assert.ok((await client.callTool({ name: 'scan_page', arguments: { file: '/etc/passwd' } })).isError);
  assert.ok((await client.callTool({ name: 'scan_page', arguments: {} })).isError);
});
