// Browsers may reuse a saved script for ten minutes on GitHub Pages. After an
// update they could mix old and new modules, which stops the page from loading.
// Here index.html names the exact version of every file, so a new page always
// asks for a matching set. A stamp changes only when its file does.
//   npm run stamp
import {createHash} from 'node:crypto';
import {readFile,readdir,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';

const root=new URL('../',import.meta.url),page=new URL('index.html',root);
const version=async path=>path+'?v='+createHash('sha256').update(await readFile(new URL(path,root))).digest('hex').slice(0,10);

export async function stamp(html) {
  const files=(await readdir(new URL('src/',root))).filter(f=>f.endsWith('.js')).sort().map(f=>'./src/'+f);
  files.push('./vendor/three.module.js');
  // The browser applies this map to every import inside the modules.
  const imports=await Promise.all(files.map(async f=>`    "${f}": "${await version(f)}"`));
  const [style,main]=await Promise.all(['./src/style.css','./src/main.js'].map(version));
  const block=`<link rel="stylesheet" href="${style}">
  <script type="importmap">
  {"imports": {
${imports.join(',\n')}
  }}
  </script>
  <script type="module" src="${main}"></script>`;
  const loader=/<link rel="stylesheet" href="\.\/src\/style\.css[^]*?<script type="module" src="\.\/src\/main\.js[^"]*"><\/script>/;
  if(!loader.test(html))throw Error('index.html has no script and style tags to stamp');
  return html.replace(loader,()=>block);
}

if(process.argv[1]===fileURLToPath(import.meta.url)) {
  const old=await readFile(page,'utf8'),next=await stamp(old);
  if(next!==old)await writeFile(page,next);
  console.log(next===old?'index.html already names the current files':'Updated the file versions in index.html');
}
