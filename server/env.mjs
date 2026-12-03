// Carrega o arquivo .env (se existir) antes de qualquer módulo ler process.env.
//
// O .gitignore já ignorava o .env, o .env.example sempre foi citado no README e o Docker
// monta /app — mas nada lia o arquivo: quem criava um .env via as variáveis sendo ignoradas
// em silêncio (PORTA, HOST, APP_URL, segredo do rastreamento etc.). Este módulo fecha isso.
//
// Regras:
// - variável já definida no ambiente (shell, Docker, systemd) tem prioridade sobre o .env,
//   o mesmo comportamento de `node --env-file`;
// - procure primeiro na raiz do projeto e depois no diretório de onde o servidor foi iniciado;
// - arquivo ausente ou com sintaxe inválida não derruba o servidor: avisa no terminal.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const PROJECT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/** Lê um .env para process.env. Devolve false quando o arquivo não existe (sem erro). */
export function applyEnvFile(file) {
  if (!file) return false;
  try {
    if (!fs.statSync(file).isFile()) return false;
  } catch {
    return false;
  }
  try {
    process.loadEnvFile(file);
    return true;
  } catch (err) {
    console.warn(`[ZapFlow] não foi possível ler ${file}: ${err.message}`);
    return false;
  }
}

/** Procura o .env na raiz do projeto e, depois, no diretório de execução. Devolve o caminho usado. */
export function loadConfiguredEnv({ root = PROJECT_ROOT, cwd = process.cwd() } = {}) {
  const candidates = [...new Set([path.join(root, '.env'), path.join(cwd, '.env')])];
  for (const file of candidates) {
    if (applyEnvFile(file)) {
      console.log(`[ZapFlow] configuração carregada de ${file}`);
      return file;
    }
  }
  return null;
}

loadConfiguredEnv();
