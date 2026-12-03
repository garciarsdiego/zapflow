/**
 * O limite de login por IP não segura quem troca o X-Forwarded-For a cada tentativa
 * (o proxy da instalação está na rede privada, então o Express confia no header).
 * A conta é sempre a mesma: as falhas de senha passam a ser contadas por e-mail.
 *   node scripts/test-seguranca-limite-login.mjs
 */
import assert from 'node:assert/strict';
import { startTestServer } from './lib/servidor-de-teste.mjs';

const admin = { email: 'admin@teste.local', password: 'SenhaForte123' };
const tentar = async (base, email, password, ip) => {
  const res = await fetch(`${base}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': ip },
    body: JSON.stringify({ email, password }),
  });
  return res.status;
};

// Rodada 1: ataque com IP forjado novo a cada tentativa, sempre na mesma conta.
{
  const { base, stop } = await startTestServer();
  try {
    assert.equal(await tentar(base, admin.email, admin.password, '203.0.113.1'), 200, 'login certo continua entrando');

    const status = [];
    for (let i = 0; i < 25; i += 1) status.push(await tentar(base, admin.email, `errada${i}`, `203.0.113.${100 + i}`));
    const negados = status.filter((s) => s === 401).length;
    assert.equal(status.filter((s) => s === 429).length, 5, 'as 5 últimas tentativas da conta são barradas');
    assert.equal(negados, 20, 'as 20 primeiras falhas ainda conferem a senha');
    assert.ok(status.indexOf(429) === 20, 'o bloqueio começa na 21ª tentativa, não antes');

    assert.equal(
      await tentar(base, admin.email, admin.password, '203.0.113.250'),
      429,
      'senha certa não fura o bloqueio da conta (janela de 15 min)'
    );

    assert.equal(
      await tentar(base, 'ninguem@teste.local', 'errada', '203.0.113.251'),
      401,
      'outra conta não é afetada pelo bloqueio'
    );
    console.log('✅ Falhas de senha são limitadas por conta, mesmo com IP trocado.');
  } finally {
    stop();
  }
}

// Rodada 2: quem acerta a senha zera o contador — o bloqueio não acumula entre logins válidos.
{
  const { api, base, stop } = await startTestServer();
  try {
    for (let i = 0; i < 19; i += 1) {
      assert.equal(await tentar(base, admin.email, 'errada', `198.51.100.${i}`), 401);
    }
    await api('/api/auth/logout', { method: 'POST' });
    assert.equal(await tentar(base, admin.email, admin.password, '198.51.100.200'), 200, 'login certo entra depois de 19 falhas');
    for (let i = 0; i < 19; i += 1) {
      assert.equal(await tentar(base, admin.email, 'errada', `198.51.100.${i + 20}`), 401, 'contador zerado pelo login certo');
    }
    console.log('✅ Login válido zera o contador de falhas da conta.');
  } finally {
    stop();
  }
}
