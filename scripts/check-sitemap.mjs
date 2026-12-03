import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {buildSitemaps} from './build-sitemap.mjs';

const root=fs.mkdtempSync(path.join(os.tmpdir(),'lantian-sitemap-'));
const origin='https://www.photovoltaicpanels.com.cn/';
const write=(file,content)=>{const destination=path.join(root,file);fs.mkdirSync(path.dirname(destination),{recursive:true});fs.writeFileSync(destination,content);};
const read=file=>fs.readFileSync(path.join(root,file),'utf8');
const state=()=>JSON.parse(read('catalog-data/seo-pages.json')).pages;
const fixture=(file,title,extra='')=>'<!doctype html><html><head><title>'+title+'</title><meta name="description" content="A real buyer guide."><link rel="canonical" href="'+origin+file+'">'+extra+'<link rel="icon" href="data:,"><script src="app.js?v=1" defer></script></head><body><main><h1>'+title+'</h1><a href="'+origin+'">Home</a><img src="/assets/module.jpg" alt="PV module"></main></body></html>';
const snapshots=()=>Object.fromEntries(['sitemap.xml','sitemap-main.xml','sitemap_index.xml','catalog-data/seo-pages.json'].map(file=>[file,read(file)]));
try{
  write('index.html',fixture('','Energy equipment'));
  write('resources/guide.html',fixture('resources/guide.html','Plan a system'));
  write('alias.html',fixture('','An alternate home URL'));
  write('retired.html',fixture('retired.html','Old product','<meta http-equiv="refresh" content="0; url=/">'));
  write('private.html',fixture('private.html','Draft','<meta name="robots" content="noindex,follow">'));
  write('bot-private.html',fixture('bot-private.html','Draft','<meta content="none" name="googlebot">'));
  execFileSync('git',['init','-q',root]);
  execFileSync('git',['-C',root,'add','.']);
  execFileSync('git',['-C',root,'-c','user.name=Sitemap test','-c','user.email=sitemap-test@example.com','commit','-qm','Fixture'],{env:{...process.env,GIT_AUTHOR_DATE:'2026-11-20T10:00:00+08:00',GIT_COMMITTER_DATE:'2026-11-20T10:00:00+08:00'}});

  const initial=buildSitemaps({root,date:'2026-12-03'});
  assert.equal(initial.pages,2,'Only canonical, indexable content pages enter the sitemap');
  assert.equal(initial.excludedFiles.length,3,'Redirects and generic / Googlebot noindex pages are excluded');
  assert.equal(state()[origin].file,'index.html','The canonical home file wins over its alternate alias');
  assert.equal(state()[origin].lastmod,'2026-11-20','An unchanged committed page uses its real commit date');
  assert.equal(read('sitemap.xml'),read('sitemap-main.xml'),'Search Console mirror is byte-identical');
  assert.ok(read('sitemap_index.xml').includes(origin+'sitemap-main.xml'),'Index references the live main sitemap');
  const stable=snapshots();
  assert.deepEqual(buildSitemaps({root,date:'2026-12-04'}).updatedFiles,[],'Unchanged content does not update dates on a later build');
  assert.deepEqual(snapshots(),stable,'Repeated build is byte-stable');

  write('resources/new-guide.html',fixture('resources/new-guide.html','Choose an inverter'));
  assert.equal(buildSitemaps({root,date:'2026-12-04'}).pages,3,'New articles are found without a hardcoded list');
  assert.equal(state()[origin+'resources/new-guide.html'].lastmod,'2026-12-04','New article gets its publication build date');
  assert.equal(state()[origin+'resources/guide.html'].lastmod,'2026-11-20','New article does not refresh older pages');

  write('resources/guide.html',read('resources/guide.html').replaceAll('Plan a system','Plan battery storage'));
  buildSitemaps({root,date:'2026-12-05'});
  assert.equal(state()[origin+'resources/guide.html'].lastmod,'2026-12-05','Title and main copy changes update lastmod');
  const beforePerformance=snapshots();
  const breadcrumb='<script type="application/ld+json">{"@context":"https://schema.org","@type":"BreadcrumbList","itemListElement":[]}</script>';
  write('resources/guide.html',read('resources/guide.html').replace('module.jpg','module.webp').replace('alt="PV module"','alt="PV module" decoding="async" data-seo-img="1" srcset="/assets/module-480.webp 480w"').replace('app.js?v=1','app.js?v=2').replace('<link rel="icon" href="data:,">','<link rel="icon" href="/favicon.ico">'+breadcrumb));
  buildSitemaps({root,date:'2026-12-06'});
  assert.deepEqual(snapshots(),beforePerformance,'Compression, responsive images, favicon, breadcrumbs and cache tags do not refresh content dates');

  write('resources/guide.html',read('resources/guide.html').replace(origin+'">Home','/products/index.html">Products'));
  buildSitemaps({root,date:'2026-12-06'});
  assert.equal(state()[origin+'resources/guide.html'].lastmod,'2026-12-06','Changed content links update lastmod');
  fs.unlinkSync(path.join(root,'resources/new-guide.html'));
  assert.equal(buildSitemaps({root,date:'2026-12-07'}).pages,2,'Deleted articles leave both child sitemaps');
  assert.ok(read('sitemap_index.xml').includes('<lastmod>2026-12-07</lastmod>'),'Index tracks sitemap deletions even when remaining page dates are older');
  assert.equal(state()[origin+'resources/guide.html'].lastmod,'2026-12-06','Removing another URL does not refresh this page');
  const beforeCheck=snapshots();
  assert.equal(buildSitemaps({root,date:'2026-12-08',check:true}).pages,2);
  assert.deepEqual(snapshots(),beforeCheck,'Check mode does not write');
  write('sitemap-main.xml','outdated');
  assert.throws(()=>buildSitemaps({root,date:'2026-12-08',check:true}),/need rebuilding: sitemap-main.xml/,'Check mode detects a stale mirror');
  assert.equal(read('sitemap-main.xml'),'outdated','Check mode leaves stale files untouched');
  assert.throws(()=>buildSitemaps({root,date:'2026-02-30'}),/real YYYY-MM-DD/,'Invalid calendar dates fail');
  console.log(JSON.stringify({passed:true,checks:['canonical discovery','redirect and noindex exclusion','Git baseline dates','new article discovery','content and link updates','performance-pass stability','deletion dates','byte-identical sitemap mirror','read-only stale check','date validation']}));
}finally{
  fs.rmSync(root,{recursive:true,force:true});
}
