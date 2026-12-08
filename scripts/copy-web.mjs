// Копирует веб-файлы приложения в www/ для Capacitor
import { cpSync, rmSync, mkdirSync } from 'fs';
rmSync('www', { recursive: true, force: true }); mkdirSync('www');
for (const f of ['index.html', 'manifest.webmanifest', 'sw.js', 'icon.svg', 'css', 'js', 'assets', 'engine']) cpSync(f, 'www/' + f, { recursive: true });
console.log('www/ готов');
