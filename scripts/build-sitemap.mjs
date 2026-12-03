import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const defaultRoot=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const origin='https://www.photovoltaicpanels.com.cn/';
const namespace='http://www.sitemaps.org/schemas/sitemap/0.9';
const stateFile='catalog-data/seo-pages.json';
const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const validDate=value=>/^\d{4}-\d{2}-\d{2}$/.test(value)&&!Number.isNaN(Date.parse(value))&&new Date(value+'T00:00:00Z').toISOString().slice(0,10)===value;
const decode=value=>String(value||'').replace(/&#(x[\da-f]+|\d+);/gi,(_,number)=>String.fromCodePoint(number[0].toLowerCase()==='x'?parseInt(number.slice(1),16):Number(number))).replace(/&(amp|quot|apos|lt|gt|nbsp);/g,(_,name)=>({amp:'&',quot:'"',apos:"'",lt:'<',gt:'>',nbsp:' '}[name]));
const text=value=>decode(String(value||'').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'').replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi,'').replace(/<[^>]+>/g,' ')).replace(/\s+/g,' ').trim();
const escape=value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
function attributes(tag){
  return Object.fromEntries([...tag.matchAll(/([^\s=<>/]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g)].map(match=>[match[1].toLowerCase(),decode(match[2]??match[3]??match[4])]));
}
function tags(html,name){return [...html.matchAll(new RegExp('<'+name+'\\b[^>]*>','gi'))].map(match=>attributes(match[0]));}
function canonical(html){return tags(html,'link').find(tag=>(tag.rel||'').toLowerCase().split(/\s+/).includes('canonical'))?.href;}
function excluded(html){
  return tags(html,'meta').some(tag=>(tag['http-equiv']||'').toLowerCase()==='refresh'||['robots','googlebot'].includes((tag.name||'').toLowerCase())&&/\b(noindex|none)\b/i.test(tag.content||''));
}
function stable(value){
  if(Array.isArray(value)) return value.map(stable);
  if(value&&typeof value==='object') return Object.fromEntries(Object.keys(value).sort().map(key=>[key,stable(value[key])]));
  return value;
}
// Compression, srcset, icon and cache-version changes do not change the page's
// publication date. Content, links, model images and primary schema do.
function fingerprint(html){
  const main=html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i)?.[1]||html.match(/<body\b[^>]*>([\s\S]*?)<\/body>/i)?.[1]||'';
  const descriptions=tags(html,'meta').filter(tag=>(tag.name||'').toLowerCase()==='description').map(tag=>tag.content||'');
  const schema=[];
  for(const match of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)){
    if((attributes(match[1]).type||'').toLowerCase()!=='application/ld+json') continue;
    const block=JSON.parse(match[2]);
    if(block['@type']==='BreadcrumbList') continue;
    if(Array.isArray(block['@graph'])){
      const graph=block['@graph'].filter(item=>item['@type']!=='BreadcrumbList');
      if(graph.length) schema.push({...block,'@graph':graph});
    }else schema.push(block);
  }
  const body={
    canonical:canonical(html),
    title:text(html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)?.[1]),
    descriptions,
    content:text(main),
    links:tags(main,'a').map(tag=>tag.href||''),
    images:tags(main,'img').map(tag=>({src:(tag.src||'').replace(/\.(?:jpe?g|png|webp)(?=\?|#|$)/i,'.image'),alt:tag.alt||''})),
    schema
  };
  return createHash('sha256').update(JSON.stringify(stable(body))).digest('hex');
}
function htmlFiles(root,directory=root){
  return fs.readdirSync(directory,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name,'en')).flatMap(entry=>{
    if(entry.name.startsWith('.')||entry.name==='node_modules') return [];
    const file=path.join(directory,entry.name);
    return entry.isDirectory()?htmlFiles(root,file):entry.isFile()&&entry.name.endsWith('.html')?[path.relative(root,file).split(path.sep).join('/')]:[];
  });
}
function gitText(root,args){
  try{return execFileSync('git',['-C',root,...args],{encoding:'utf8',stdio:['ignore','pipe','ignore']}).trimEnd();}catch{return '';}
}
function committedBaseline(root,file){
  const html=gitText(root,['show','HEAD:'+file]);
  if(!html) return null;
  const timestamp=gitText(root,['log','-1','--format=%aI','--',file]);
  if(!timestamp||Number.isNaN(Date.parse(timestamp))) return null;
  const date=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(timestamp));
  return {hash:fingerprint(html),lastmod:date};
}
function readState(root){
  const file=path.join(root,stateFile);
  if(!fs.existsSync(file)) return {pages:{}};
  const state=JSON.parse(fs.readFileSync(file,'utf8'));
  if(state.version!==1||!state.pages||typeof state.pages!=='object') throw new Error('Invalid sitemap content state: '+stateFile);
  for(const [url,page] of Object.entries(state.pages)){
    if(!/^[\da-f]{64}$/.test(page.hash||'')||!validDate(page.lastmod||'')) throw new Error('Invalid sitemap content state for '+url);
  }
  if(state.sitemapLastmod&&!validDate(state.sitemapLastmod)) throw new Error('Invalid sitemap publication date');
  if(state.sitemapHash&&!/^[\da-f]{64}$/.test(state.sitemapHash)) throw new Error('Invalid sitemap content hash');
  return state;
}

export function buildSitemaps({root=defaultRoot,date=today(),check=false}={}){
  root=path.resolve(root);
  if(!validDate(date)) throw new Error('Sitemap build date must be a real YYYY-MM-DD date');
  const previousState=readState(root),previous=previousState.pages,candidates=new Map(),excludedFiles=[];
  for(const file of htmlFiles(root)){
    const html=fs.readFileSync(path.join(root,file),'utf8');
    if(excluded(html)){excludedFiles.push(file);continue;}
    const declared=canonical(html);
    if(!declared) throw new Error('Indexable HTML needs a canonical URL: '+file);
    const url=new URL(declared);
    if(url.origin!==new URL(origin).origin){excludedFiles.push(file);continue;}
    if(url.hash||url.search) throw new Error('Sitemap canonical must not contain query or fragment: '+file);
    const preferredFile=url.pathname==='/'?'index.html':decodeURIComponent(url.pathname.slice(1));
    const candidate={file,html,url:url.href,preferred:file===preferredFile};
    const existing=candidates.get(url.href);
    if(!existing||!existing.preferred&&candidate.preferred) candidates.set(url.href,candidate);
  }
  if(!candidates.size) throw new Error('No canonical HTML pages found for sitemap');
  const state={},changedUrls=[];
  for(const page of [...candidates.values()].sort((a,b)=>a.url.localeCompare(b.url,'en'))){
    const hash=fingerprint(page.html);
    const baseline=previous[page.url]||committedBaseline(root,page.file);
    const changed=!baseline||baseline.hash!==hash;
    const lastmod=changed?date:baseline.lastmod;
    if(lastmod>date) throw new Error('Sitemap page date is later than build date: '+page.url);
    state[page.url]={file:page.file,hash,lastmod};
    if(changed) changedUrls.push(page.url);
  }
  const entries=Object.entries(state);
  const sitemap='<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="'+namespace+'">\n'+entries.map(([url,page])=>'  <url><loc>'+escape(url)+'</loc><lastmod>'+page.lastmod+'</lastmod></url>').join('\n')+'\n</urlset>\n';
  const latest=entries.map(([,page])=>page.lastmod).sort().at(-1);
  const sitemapHash=createHash('sha256').update(sitemap).digest('hex');
  const existingMap=path.join(root,'sitemap-main.xml');
  const mapChanged=previousState.sitemapHash?previousState.sitemapHash!==sitemapHash:!fs.existsSync(existingMap)||fs.readFileSync(existingMap,'utf8')!==sitemap;
  const sitemapLastmod=mapChanged?date:previousState.sitemapLastmod||latest;
  const index='<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="'+namespace+'">\n  <sitemap>\n    <loc>'+origin+'sitemap-main.xml</loc>\n    <lastmod>'+sitemapLastmod+'</lastmod>\n  </sitemap>\n</sitemapindex>\n';
  const outputs=new Map([['sitemap.xml',sitemap],['sitemap-main.xml',sitemap],['sitemap_index.xml',index],[stateFile,JSON.stringify({version:1,sitemapHash,sitemapLastmod,pages:state},null,2)+'\n']]);
  const staleFiles=[];
  for(const [file,content] of outputs){
    const destination=path.join(root,file);
    if(fs.existsSync(destination)&&fs.readFileSync(destination,'utf8')===content) continue;
    staleFiles.push(file);
    if(!check){fs.mkdirSync(path.dirname(destination),{recursive:true});fs.writeFileSync(destination,content);}
  }
  if(check&&staleFiles.length) throw new Error('Sitemap files need rebuilding: '+staleFiles.join(', '));
  return {pages:entries.length,changedUrls,excludedFiles,updatedFiles:staleFiles};
}

if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  try{
    const options={};
    for(const arg of process.argv.slice(2)){
      if(arg==='--check') options.check=true;
      else if(arg.startsWith('--date=')) options.date=arg.slice(7);
      else if(arg.startsWith('--root=')) options.root=arg.slice(7);
      else throw new Error('Unknown sitemap option: '+arg);
    }
    console.log(JSON.stringify(buildSitemaps(options)));
  }catch(error){console.error(error.message);process.exitCode=1;}
}
