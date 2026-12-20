// A small local proxy that Chrome uses when hosted. It refuses private and internal addresses,
// and it checks the address it really connects to, so redirects and DNS tricks are covered too.
const http = require('http');
const net = require('net');
const dns = require('dns');

const blocked = new net.BlockList();
for (const [ip, bits] of [['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12],
  ['192.0.0.0', 24], ['192.0.2.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['198.51.100.0', 24], ['203.0.113.0', 24], ['224.0.0.0', 3]]) blocked.addSubnet(ip, bits, 'ipv4');

function isPublic(ip) {
  if (net.isIPv4(ip)) return !blocked.check(ip, 'ipv4');
  // Public IPv6 is 2000::/3. 2002: (6to4) and 2001:0: (Teredo) can wrap private IPv4 addresses.
  return net.isIPv6(ip) && /^[23][0-9a-f]{3}:/i.test(ip) && !/^(2002:|2001:(0{1,4})?:)/i.test(ip);
}

async function resolvePublic(host) {
  const name = host.replace(/^\[|\]$/g, '');
  const found = net.isIP(name) ? [{ address: name }] : await dns.promises.lookup(name, { all: true });
  const ok = found.filter((a) => isPublic(a.address));
  if (!ok.length) throw new Error('blocked');
  return (ok.find((a) => net.isIPv4(a.address)) || ok[0]).address;
}

function startGuard() {
  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url);
      if (url.protocol !== 'http:') throw new Error('blocked');
      const headers = { ...req.headers };
      delete headers['proxy-connection'];
      const out = http.request({ host: await resolvePublic(url.hostname), port: url.port || 80, method: req.method, path: url.pathname + url.search, headers }, (r) => {
        res.writeHead(r.statusCode, r.headers);
        r.pipe(res);
      });
      out.on('error', () => res.destroy());
      res.on('close', () => out.destroy());
      req.pipe(out);
    } catch {
      res.writeHead(403, { 'X-Scan-Blocked': '1' }).end('Blocked address');
    }
  });
  server.on('connect', async (req, client, head) => {
    client.on('error', () => {});
    try {
      const { hostname, port } = new URL(`http://${req.url}`);
      const upstream = net.connect(Number(port) || 80, await resolvePublic(hostname), () => {
        client.write('HTTP/1.1 200 OK\r\n\r\n');
        upstream.write(head);
        upstream.pipe(client).pipe(upstream);
      });
      upstream.on('error', () => client.destroy());
      client.on('close', () => upstream.destroy());
    } catch {
      client.end('HTTP/1.1 403 Forbidden\r\nContent-Length: 0\r\n\r\n');
    }
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(server)));
}

module.exports = { startGuard, isPublic };
