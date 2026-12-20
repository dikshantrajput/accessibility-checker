// Vercel function: the public MCP endpoint for agents. Each request stands alone.
process.env.HOSTED = '1'; // blocks private and internal addresses
const { StreamableHTTPServerTransport } = require('@modelcontextprotocol/sdk/server/streamableHttp.js');
const { hostedServer } = require('../mcp');

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ jsonrpc: '2.0', id: null, error: { code: -32000, message: 'Use POST.' } });
  const server = hostedServer();
  const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined });
  res.on('close', () => { transport.close(); server.close(); });
  await server.connect(transport);
  await transport.handleRequest(req, res, req.body);
};
