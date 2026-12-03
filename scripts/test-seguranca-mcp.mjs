/**
 * /mcp: token só pelo header Authorization, e tentativas erradas em sequência são limitadas.
 *   node scripts/test-seguranca-mcp.mjs
 */
import assert from 'node:assert/strict';
import { startTestServer } from './lib/servidor-de-teste.mjs';

const { api, base, stop } = await startTestServer();
const chamar = (headers = {}, query = '') =>
  fetch(`${base}/mcp${query}`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }) });
try {
  const info = (await api('/api/mcp/info')).json;
  const token = (await api('/api/mcp/token', { method: 'POST' })).json.token;
  assert.ok(token, 'o admin pega o token completo sob demanda');
  assert.notEqual(info.token, token, '/api/mcp/info não devolve o token completo');
  assert.ok(String(info.token).includes('••'), '/api/mcp/info mostra o token mascarado');
  assert.equal((await chamar({ Authorization: `Bearer ${token}` })).status, 200, 'header continua funcionando');
  assert.equal((await chamar({}, `?token=${token}`)).status, 401, 'token na URL não é mais aceito');

  const status = [];
  for (let i = 0; i < 130; i += 1) status.push((await chamar({ Authorization: `Bearer zfw_errado_${i}` })).status);
  assert.ok(status.includes(429), 'muitas tentativas seguidas são limitadas');

  console.log('✅ /mcp protegido.');
} finally {
  stop();
}
