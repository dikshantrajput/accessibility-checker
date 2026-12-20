// Runs a scan on a GitHub machine and brings the report back. Needs the gh CLI, signed in,
// and this folder pushed to a GitHub repository (see README).
// CLI: node us-scan.js <url> [output.json]
const { execFile } = require('child_process');
const { promisify } = require('util');
const { randomUUID } = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { normalizeUrl, printReport } = require('./scan');

const run = promisify(execFile);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const gh = async (...args) => (await run('gh', args, { cwd: __dirname })).stdout;

async function usScan(input) {
  const url = normalizeUrl(input);
  if (!fs.existsSync(path.join(__dirname, '.git'))) throw new Error('US scans are not set up yet. See "Scan from the US" in the README.');
  const id = randomUUID();
  await gh('workflow', 'run', 'scan.yml', '-f', `url=${url}`, '-f', `id=${id}`);

  let job;
  for (const end = Date.now() + 12 * 60000; ;) {
    if (Date.now() > end) throw new Error('The US scan took too long.');
    await sleep(4000);
    const runs = JSON.parse(await gh('run', 'list', '--workflow', 'scan.yml', '--limit', '20', '--json', 'databaseId,displayTitle,status,conclusion,url'));
    job = runs.find((r) => r.displayTitle.includes(id));
    if (job && job.status === 'completed') break;
  }
  if (job.conclusion !== 'success') throw new Error(`The US scan failed. Details: ${job.url}`);

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'us-scan-'));
  try {
    await gh('run', 'download', String(job.databaseId), '--name', 'report', '--dir', dir);
    return JSON.parse(fs.readFileSync(path.join(dir, 'report.json'), 'utf8'));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

module.exports = { usScan };

if (require.main === module) {
  const [url, out] = process.argv.slice(2);
  if (!url) { console.error('Usage: node us-scan.js <url> [output.json]'); process.exit(1); }
  usScan(url).then((r) => { printReport(r); if (out) fs.writeFileSync(out, JSON.stringify(r, null, 2)); })
    .catch((e) => { console.error('Scan failed:', e.message); process.exit(1); });
}
