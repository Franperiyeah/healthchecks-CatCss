import { mkdirSync, readFileSync, writeFileSync, copyFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { dirname } from 'node:path';

const files = ['index.html','pulse.css','pulse.js','theme.js','vendor/catcss.min.css','vendor/CatCSS-LICENSE','favicon.svg','preview.jpg'];
const host = process.env.VERCEL_ENV === 'production' ? process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL : process.env.VERCEL_URL;
let html = readFileSync('index.html','utf8');
if (host && /^[a-z0-9.-]+$/i.test(host)) {
  const url = 'https://' + host + '/preview.jpg';
  html = html.replace('<!-- social-preview -->',
    '<meta property="og:image" content="'+url+'">\n  <meta name="twitter:image" content="'+url+'">');
}
let total = 0;
for (const file of files) {
  const dest = 'dist/' + file;
  mkdirSync(dirname(dest),{recursive:true});
  if (file === 'index.html') writeFileSync(dest,html);
  else copyFileSync(file,dest);
  if (!['preview.jpg','vendor/CatCSS-LICENSE'].includes(file)) total += gzipSync(readFileSync(dest)).length;
}
console.log('Initial assets, estimated gzip: '+(total/1024).toFixed(1)+' KiB');
