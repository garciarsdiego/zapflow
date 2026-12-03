/**
 * O .env documentado no README (e ignorado pelo .gitignore) é realmente lido pelo servidor.
 *   NODE_ENV=test ZAPFLOW_TEST_MEMORY=1 node scripts/test-env-file.mjs
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { applyEnvFile, loadConfiguredEnv, PROJECT_ROOT } from '../server/env.mjs';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'zapflow-env-'));
const raiz = path.join(tmp, 'raiz');
const cwd = path.join(tmp, 'cwd');
fs.mkdirSync(raiz);
fs.mkdirSync(cwd);

const arquivo = path.join(tmp, '.env');
fs.writeFileSync(
  arquivo,
  [
    '# comentário',
    'ZF_TESTE_PORTA=4199',
    'ZF_TESTE_HOST="127.0.0.1"',
    'ZF_TESTE_VAZIA=',
    '',
  ].join('\n')
);

// 1. Lê o arquivo e aplica os valores.
delete process.env.ZF_TESTE_PORTA;
delete process.env.ZF_TESTE_HOST;
delete process.env.ZF_TESTE_VAZIA;
assert.equal(applyEnvFile(arquivo), true, 'arquivo existente é aplicado');
assert.equal(process.env.ZF_TESTE_PORTA, '4199');
assert.equal(process.env.ZF_TESTE_HOST, '127.0.0.1', 'aspas em volta do valor são removidas');

// 2. O que já veio do ambiente (shell, Docker, systemd) vence o .env.
process.env.ZF_TESTE_PORTA = '5000';
assert.equal(applyEnvFile(arquivo), true);
assert.equal(process.env.ZF_TESTE_PORTA, '5000', 'ambiente tem prioridade sobre o .env');

// 3. Arquivo ausente não derruba nada.
assert.equal(applyEnvFile(path.join(tmp, 'nao-existe.env')), false);
assert.equal(applyEnvFile(''), false);
assert.equal(applyEnvFile(path.join(tmp)), false, 'diretório não é .env');

// 4. A busca usa a raiz do projeto e só depois o diretório de execução.
fs.writeFileSync(path.join(raiz, '.env'), 'ZF_TESTE_ORIGEM=raiz\n');
fs.writeFileSync(path.join(cwd, '.env'), 'ZF_TESTE_ORIGEM=cwd\n');
delete process.env.ZF_TESTE_ORIGEM;
assert.equal(loadConfiguredEnv({ root: raiz, cwd }), path.join(raiz, '.env'));
assert.equal(process.env.ZF_TESTE_ORIGEM, 'raiz');

// 5. Sem .env em lugar nenhum, devolve null e o processo segue.
assert.equal(loadConfiguredEnv({ root: path.join(tmp, 'vazio'), cwd: path.join(tmp, 'vazio') }), null);

// 6. A raiz do projeto é a pasta acima de server/, onde ficam o .env e o .env.example.
assert.ok(fs.existsSync(path.join(PROJECT_ROOT, '.env.example')), '.env.example existe na raiz do projeto');

for (const k of ['ZF_TESTE_PORTA', 'ZF_TESTE_HOST', 'ZF_TESTE_VAZIA', 'ZF_TESTE_ORIGEM']) delete process.env[k];
fs.rmSync(tmp, { recursive: true, force: true });

console.log('✅ .env é lido pelo servidor, com prioridade para o ambiente e sem quebrar quando falta.');
