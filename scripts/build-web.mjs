import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const wwwDir = path.join(rootDir, 'www');

const staticFiles = [
    'index.html',
    'audio-engine.js',
    'manifest.webmanifest',
    'icon-192.png',
    'icon-512.png'
];

fs.rmSync(wwwDir, { recursive: true, force: true });
fs.mkdirSync(wwwDir, { recursive: true });

for (const file of staticFiles) {
    const src = path.join(rootDir, file);
    if (fs.existsSync(src)) {
        fs.copyFileSync(src, path.join(wwwDir, file));
    }
}

await esbuild.build({
    entryPoints: [path.join(rootDir, 'src', 'native-entry.js')],
    outfile: path.join(wwwDir, 'native-bridge.js'),
    bundle: true,
    format: 'iife',
    platform: 'browser',
    target: ['safari15', 'chrome100'],
    minify: true
});

console.log('Built www/ for Capacitor sync.');
