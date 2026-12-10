import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {buildSitemaps} from './build-sitemap.mjs';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const origin='https://www.photovoltaicpanels.com.cn/';
const walk=directory=>fs.readdirSync(directory,{withFileTypes:true}).flatMap(entry=>
  entry.name.startsWith('.')||entry.name==='node_modules'?[]:
  entry.isDirectory()?walk(path.join(directory,entry.name)):
  entry.name.endsWith('.html')?[path.join(directory,entry.name)]:[]);
const pages=walk(root).map(file=>({file,html:fs.readFileSync(file,'utf8')}))
  .filter(({html})=>!/<meta\b[^>]+(?:http-equiv="refresh"|content="[^"]*noindex)/i.test(html));
const titles=new Map(),descriptions=new Map();
const nodes=html=>[...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
  .flatMap(match=>{const parsed=JSON.parse(match[1]);return parsed['@graph']||[parsed];});
const urls=new Map();
for(const {file,html} of pages) {
  const title=html.match(/<title>([\s\S]*?)<\/title>/i)?.[1];
  const description=html.match(/<meta name="description" content="([^"]+)"/i)?.[1];
  assert.ok(title&&description,'Search title and description: '+file);
  assert.ok(!titles.has(title),'Duplicate title: '+file);titles.set(title,file);
  assert.ok(!descriptions.has(description),'Duplicate description: '+file);descriptions.set(description,file);
  const canonical=html.match(/<link rel="canonical" href="([^"]+)"/i)?.[1];
  assert.ok(canonical?.startsWith(origin),'Canonical uses the HTTPS site: '+file);
  assert.ok(!urls.has(canonical),'Duplicate canonical content page: '+file);urls.set(canonical,{file,html});
  assert.match(html,/<meta name="robots" content="index,follow,max-image-preview:large">/,'Crawlable image previews: '+file);
  assert.ok(!html.includes('href="data:,"'),'Real favicon retained: '+file);
  assert.ok(!nodes(html).some(node=>node['@type']==='Product'),'Do not emit incomplete Product snippets on quotation-only pages: '+file);
}
const sitemap=fs.readFileSync(path.join(root,'sitemap-main.xml'),'utf8');
const locations=[...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match=>match[1]);
assert.deepEqual([...locations].sort(),[...urls.keys()].sort(),'Every canonical content page is in the current sitemap');
const reached=new Set(),queue=[origin];
while(queue.length) {
  const current=queue.shift();if(reached.has(current)) continue;reached.add(current);
  const page=urls.get(current);if(!page) continue;
  for(const match of page.html.matchAll(/<a\b[^>]*href="([^"]+)"/g)) {
    const target=new URL(match[1].replaceAll('&amp;','&'),current);
    if(target.origin!==new URL(origin).origin) continue;
    target.hash='';target.search='';
    if(target.pathname==='/index.html') target.pathname='/';
    if(urls.has(target.href)&&!reached.has(target.href)) queue.push(target.href);
  }
}
for(const [url,{file}] of urls) {
  assert.ok(reached.has(url),'Every canonical page needs a static crawlable link path from the homepage (zero orphan pages): '+url+' ('+file+')');
}
for(const {file,html} of pages) {
  assert.equal((html.match(/<h1\b/gi)||[]).length,1,'Every canonical page has exactly one H1: '+file);
}
const article=urls.get(origin+'resources/microinverters-vs-string-inverters.html');
assert.ok(article,'Latest inverter guide is included');
assert.ok(!/One panel each\.|One inverter per panel, or one per string\./.test(article.html),'No universal one-panel-per-microinverter claim');
assert.ok(nodes(article.html).some(node=>node['@type']==='Article'&&node.datePublished==='2026-11-29'&&node.dateModified==='2026-12-03'),'Keep publication date and actual correction date');
buildSitemaps({root,check:true});
console.log(JSON.stringify({passed:true,canonicalPages:pages.length,reachablePages:reached.size,uniqueTitles:titles.size,uniqueDescriptions:descriptions.size}));
