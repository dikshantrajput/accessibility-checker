// Vercel function: the public, hosted version of /api/scan.
process.env.HOSTED = '1'; // blocks private and internal addresses
const { scan } = require('../scan');

let running = false; // one scan at a time per instance, so Chrome has enough memory

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Use POST.' });
  if (!/^application\/json/.test(req.headers['content-type'] || '')) return res.status(415).json({ error: 'Send JSON.' });
  if (running) return res.status(429).json({ error: 'Another scan is running. Try again in a minute.' });
  running = true;
  try {
    const { url, html } = req.body || {};
    if (!url && !html) return res.status(400).json({ error: 'Enter a web address or paste some HTML.' });
    return res.status(200).json(await scan({ url, html }));
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: e.message });
  } finally {
    running = false;
  }
};
