// An optional, single-file copy for classrooms or demos without a web server.
import { build } from 'esbuild';
import { mkdir, readFile, writeFile } from 'node:fs/promises';

const [template, styles, license, bundle] = await Promise.all([
  readFile('index.html','utf8'),
  readFile('src/style.css','utf8'),
  readFile('vendor/three.LICENSE.txt','utf8'),
  build({entryPoints:['src/main.js'], write:false, bundle:true, format:'iife', minify:true}),
]);

const script=bundle.outputFiles[0].text.replaceAll(/<\/script/gi,'<\\/script');
const html=template
  .replace(/<link rel="stylesheet" href="\.\/src\/style\.css[^"]*">/,()=>`<style>${styles}</style>`)
  .replace(/<script type="importmap">[^]*?<\/script>\s*/,'')
  .replace(/<script type="module" src="\.\/src\/main\.js[^"]*"><\/script>/,'')
  .replace('</body>',()=>`<!-- Three.js\n${license} -->\n<script>${script}</script>\n</body>`);

if (/\b(src|href)="\.\/|type="(module|importmap)"/.test(html.replace(script,''))) throw Error('Unbundled local resource in standalone HTML');
await mkdir('output',{recursive:true});
await writeFile('output/Cell-Explorer.html',html);
console.log('Created output/Cell-Explorer.html');
