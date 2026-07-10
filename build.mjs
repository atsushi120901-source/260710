// src/main.js を Three.js ごと1つにバンドルし、src/template.html に埋め込んで
// 完全スタンドアロンの index.html を生成する（ダブルクリックで起動可能）
import { build } from 'esbuild';
import fs from 'node:fs';

const result = await build({
  entryPoints: ['src/main.js'],
  bundle: true,
  minify: true,
  format: 'iife',
  target: 'es2020',
  write: false,
  legalComments: 'none',
});

const js = result.outputFiles[0].text.replace(/<\/script>/gi, '<\\/script>');
const template = fs.readFileSync('src/template.html', 'utf8');
const html = template.replace('<!-- GAME_BUNDLE -->', () => `<script>\n${js}</script>`);
fs.writeFileSync('index.html', html);
console.log(`index.html generated (${(html.length / 1024).toFixed(0)} KB)`);
