#!/usr/bin/env node
/**
 * Copia o APK compilado para downloads/SenaiVest.apk para disponibilização
 * direta na notificação de download do site (senaivest.com.br/downloads/SenaiVest.apk).
 */
const fs = require('fs');
const path = require('path');

const ROOT_DIR = path.resolve(__dirname, '..');
const RELEASE_APK = path.join(ROOT_DIR, 'android/app/build/outputs/apk/release/app-release.apk');
const DEBUG_APK = path.join(ROOT_DIR, 'android/app/build/outputs/apk/debug/app-debug.apk');
const DEST_DIR = path.join(ROOT_DIR, 'downloads');
const DEST_APK = path.join(DEST_DIR, 'SenaiVest.apk');

const sourceApk = fs.existsSync(RELEASE_APK) ? RELEASE_APK : DEBUG_APK;

if (!fs.existsSync(sourceApk)) {
  console.error('[SenaiVest] Nenhum APK encontrado. Execute primeiro: npm run android:apk');
  process.exit(1);
}

fs.mkdirSync(DEST_DIR, { recursive: true });
fs.copyFileSync(sourceApk, DEST_APK);

const sizeMb = (fs.statSync(DEST_APK).size / (1024 * 1024)).toFixed(2);
console.log(`[SenaiVest] APK publicado em downloads/SenaiVest.apk (${sizeMb} MB) a partir de ${path.relative(ROOT_DIR, sourceApk)}`);
