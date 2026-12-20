const http = require('http');
const fs = require('fs');
const path = require('path');
const { scan } = require('./scan');
const { usScan } = require('./us-scan');

const PORT = process.env.PORT || 3000;
const PAGE = path.join(__dirname, 'public', 'index.html');
const MAX_BODY = 15 * 1024 * 1024;

function send(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(body));
}

async function readJson(req) {
  const chunks = [];
  let size = 0;
  for await (const c of req) {
    size += c.length;
    if (size > MAX_BODY) throw new Error('The HTML is too large (15 MB maximum).');
    chunks.push(c);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

http.createServer(async (req, res) => {
  if (req.method === 'GET' && req.url.split('?')[0] === '/') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    return res.end(fs.readFileSync(PAGE));
  }
  if (req.method === 'GET' && req.url === '/sample.html') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    return res.end(fs.readFileSync(path.join(__dirname, 'public', 'sample.html')));
  }
  if (req.method === 'POST' && req.url === '/api/scan') {
    // Requiring JSON stops other websites from triggering scans through your browser.
    if (!/^application\/json/.test(req.headers['content-type'] || '')) return send(res, 415, { error: 'Send JSON.' });
    try {
      const { url, html, us } = await readJson(req);
      if (!url && !html) return send(res, 400, { error: 'Enter a web address or paste some HTML.' });
      return send(res, 200, us && url ? await usScan(url) : await scan({ url, html }));
    } catch (e) {
      console.error(e);
      return send(res, 500, { error: e.message });
    }
  }
  return send(res, 404, { error: 'Not found' });
// Local only: the scanner can open any address this machine can reach.
}).listen(PORT, '127.0.0.1', () => console.log(`Accessibility checker: http://localhost:${PORT}`));
