const http = require('http');
const fs = require('fs');
const path = require('path');
const { scan } = require('./scan');
const { usScan } = require('./us-scan');

const PORT = process.env.PORT || 3000;
const PUBLIC = path.join(__dirname, 'public');
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
};
const MAX_BODY = 15 * 1024 * 1024;

function send(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(body));
}

// The file in public/ for an address, or null. Folders use their index.html.
function publicFile(url) {
  let file;
  try { file = path.join(PUBLIC, decodeURIComponent(url.split('?')[0])); } catch { return null; }
  if (file !== PUBLIC && !file.startsWith(PUBLIC + path.sep)) return null;
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
  return fs.existsSync(file) ? file : null;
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
  if (req.method === 'GET') {
    const file = publicFile(req.url);
    res.writeHead(file ? 200 : 404, { 'Content-Type': TYPES[path.extname(file || '404.html')] || 'application/octet-stream' });
    return res.end(fs.readFileSync(file || path.join(PUBLIC, '404.html')));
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
