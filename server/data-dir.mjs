// Pasta de dados do app: SQLite do CRM, mídia recebida e sessão do WhatsApp.
// Tudo ali é dado pessoal (telefone, conversa, foto) ou segredo (chave AES, creds),
// então a pasta nasce 0700 e os arquivos 0600 — independentemente do umask de quem
// inicia o processo (shell, systemd, pm2, Docker). Sem isso, um `umask 002` comum
// em desktop Linux/macOS deixava data/ e crm.sqlite legíveis por qualquer usuário
// do host.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const DATA_DIR = path.resolve(__dirname, '..', 'data');

// O SQLite cria -wal/-shm e os uploads usam writeFileSync sem modo explícito:
// o umask do processo é a única forma de cobrir esses arquivos também.
try {
  process.umask(0o077);
} catch {}

/** Cria (se preciso) e garante 0700 numa pasta de dados. */
export function ensurePrivateDir(dir) {
  try {
    fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  } catch {}
  try {
    fs.chmodSync(dir, 0o700);
  } catch {}
}

/** Garante 0600 num arquivo de dados que já exista. */
export function ensurePrivateFile(file) {
  try {
    fs.chmodSync(file, 0o600);
  } catch {}
}

/**
 * Instalação que já rodou com umask permissivo tem data/ 0775 e crm.sqlite 0644.
 * Corrige no start (pastas 0700, arquivos 0600), sem seguir symlink.
 */
export function hardenDataTree(root = DATA_DIR) {
  const walk = (dir, depth) => {
    if (depth > 8) return;
    let entries;
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (entry.isSymbolicLink()) continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        ensurePrivateDir(full);
        walk(full, depth + 1);
      } else if (entry.isFile()) {
        ensurePrivateFile(full);
      }
    }
  };
  ensurePrivateDir(root);
  walk(root, 0);
}
