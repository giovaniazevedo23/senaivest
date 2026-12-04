#!/usr/bin/env node
/**
 * Prepara a pasta www/ com os arquivos estáticos do SenaiVest
 * para empacotamento no Capacitor (Android) sem alterar a estrutura
 * usada pelo GitHub Pages / Vercel na raiz do repositório.
 */
const fs = require('fs');
const path = require('path');

const ROOT_DIR = path.resolve(__dirname, '..');
const WWW_DIR = path.join(ROOT_DIR, 'www');

const ALLOWED_EXTENSIONS = new Set([
  '.html',
  '.css',
  '.js',
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.ico',
  '.svg',
  '.mp3',
  '.wav',
  '.ogg',
  '.woff',
  '.woff2',
  '.ttf',
  '.pdf'
]);

const EXCLUDED_FILES = new Set([
  'server.js',
  'google_apps_script_drive.js',
  'capacitor.config.js',
  'capacitor.config.ts'
]);

function prepareWww() {
  fs.rmSync(WWW_DIR, { recursive: true, force: true });
  fs.mkdirSync(WWW_DIR, { recursive: true });

  const entries = fs.readdirSync(ROOT_DIR, { withFileTypes: true });
  let copiedCount = 0;

  for (const entry of entries) {
    if (!entry.isFile()) continue;
    if (entry.name.startsWith('.')) continue;
    if (EXCLUDED_FILES.has(entry.name)) continue;

    const ext = path.extname(entry.name).toLowerCase();
    if (!ALLOWED_EXTENSIONS.has(ext)) continue;

    const src = path.join(ROOT_DIR, entry.name);
    const dest = path.join(WWW_DIR, entry.name);
    fs.copyFileSync(src, dest);
    copiedCount += 1;
  }

  console.log(`[SenaiVest] www/ preparada com ${copiedCount} arquivos web.`);
}

prepareWww();
