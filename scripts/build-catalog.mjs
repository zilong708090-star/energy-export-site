import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildSitemaps } from './build-sitemap.mjs';

// The JSON records are the reviewed source of truth. Generated pages are static,
// searchable without JavaScript and reproducible with this one command.
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const version = '33.1';
const appVersion = '37.2';
const reviewed = '2026-10-15';
const origin = 'https://www.photovoltaicpanels.com.cn/';
const categories = [
  {id:'storage',file:'energy-storage.html',label:'Energy storage',title:'Energy storage.<br><em>Choose your scale.</em>',description:'From compact battery storage to integrated commercial cabinets. Explore energy capacity, electrical interfaces and equipment format before choosing a configuration.',image:'assets/supplier-storage-internals.webp',imageAlt:'Open battery cabinets showing the internal storage equipment',guide:'resources/storage-planning.html',questions:['Nominal versus usable energy','Charge and discharge power','Battery voltage and inverter compatibility','Indoor or outdoor installation']},
  {id:'inverters',file:'inverters.html',label:'Inverters',title:'Power conversion.<br><em>The right connection.</em>',description:'Explore off-grid, hybrid and grid-connected power conversion. Match the battery interface, phase arrangement and PV inputs to the way your site operates.',image:'assets/authorized-backup-power-room.jpg',imageAlt:'Battery and inverter equipment installed in a dedicated power room',guide:'resources/hybrid-power.html',questions:['Grid mode and phase arrangement','Battery operating-voltage range','PV voltage, current and MPPT limits','Rated output and essential-load demand']},
  {id:'solar',file:'solar-modules.html',label:'Solar PV modules',title:'Solar generation.<br><em>Find your module.</em>',description:'Review module formats, cell technologies and electrical characteristics. Compare exact rated outputs and dimensions rather than choosing by wattage alone.',image:'assets/supplier-solar-production.jpg',imageAlt:'A solar module on a production line',guide:'resources/hybrid-power.html',questions:['Rated output at stated test conditions','Module size and mounting layout','Voc, Vmp and string design','Inverter voltage and current limits']},
  {id:'wind',file:'wind-turbines.html',label:'Wind Turbines',title:'Wind Turbines.<br><em>Turn wind into power.</em>',description:'Explore complete horizontal-axis, pitch-controlled and vertical-axis wind turbine configurations. Compare rated generator power, wind conditions and control architecture; confirm the tower, controller and installation scope for each project.',image:'assets/supplier-wind-field.webp',imageAlt:'Complete wind turbines installed across farmland',guide:'resources/project-checklist.html',questions:['Local wind resource and turbulence','Rated wind speed versus rated output','Tower, clearance and foundation scope','Controller, braking and inverter interfaces']}
];
// Homepage covers and category identity are linked to reviewed product records.
// This prevents a filename or hand-edited homepage card from swapping categories.
const categoryIdentity = JSON.parse(fs.readFileSync(path.join(root,'catalog-data/categories.json'),'utf8'));
const records = categories.map(category => {
  const file = path.join(root, 'catalog-data', category.id === 'inverters' ? 'inverters.json' : category.id + '.json');
  if (!fs.existsSync(file)) throw new Error('Waiting for reviewed catalog data: ' + file);
  const data = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (!Array.isArray(data.items) || !data.items.length) throw new Error('Empty category: ' + category.id);
  const identity=categoryIdentity.find(candidate=>candidate.id===category.id);
  const cover=data.items.find(item=>item.id===identity?.coverProduct);
  if (!cover || cover.category!==category.id) throw new Error('Category cover must be a reviewed product in its own category: '+category.id);
  return {...category,...identity,items:data.items,image:cover.image.src,imageAlt:cover.image.alt,cover};
});
// Distinct physical equipment is routed to distinct directories, not only filters.
const storagePortfolio=records.find(category=>category.id==='storage');
function storageDirectory(type,definition) {
  const items=storagePortfolio.items.filter(item=>item.equipmentType===type);
  const cover=items.find(item=>item.id===definition.coverProduct) || items[0];
  if(!cover) throw new Error('Empty storage equipment directory: '+type);
  return {...storagePortfolio,...definition,items,cover,image:cover.image.src,imageAlt:cover.image.alt};
}
const directories=records.flatMap(category=>category.id==='storage'?[
  storageDirectory('battery-cabinet',{scope:'cabinets',file:'energy-storage.html',label:'Energy Storage Cabinets',title:'Energy storage.<br><em>Cabinet systems.</em>',description:'Commercial and industrial battery energy storage cabinets. Compare battery capacity, AC output and thermal management within the cabinet configuration.',function:'Battery capacity. Cabinet integration.',selectionBasis:'This directory contains cabinet-format battery energy storage systems. Battery-only modules and containerized battery blocks have their own directories below.'}),
  storageDirectory('battery-module',{scope:'battery-modules',file:'battery-modules.html',label:'Battery Modules',title:'Battery modules.<br><em>DC energy storage.</em>',description:'Wall-mounted, rack-mounted and high-voltage stacked battery products. These battery-only formats store DC energy and require a separately matched inverter or PCS.',function:'Battery modules, not AC inverters.',selectionBasis:'Compare battery voltage, energy, mounting and communication interfaces. A top battery controller or local display does not make a battery an AC inverter.',coverProduct:'storage-rack-51v-200'}),
  storageDirectory('battery-container',{scope:'containers',file:'containerized-storage.html',label:'Containerized Battery Storage',title:'Containerized storage.<br><em>Battery infrastructure.</em>',description:'DC battery-container configurations for larger storage projects. External PCS, transformer, protection and site-side equipment are specified separately.',function:'Containerized DC battery capacity.',selectionBasis:'A battery container is separate from a complete AC power plant. Confirm external conversion, protection, transformer and balance-of-system responsibilities.',coverProduct:'storage-container-3700kwh'})
]:[{...category,scope:category.id}]);
const all = directories.flatMap(category=>category.items.map(item=>({...item,directory:category.scope})));
const esc = value => String(value ?? '').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
const clean = value => String(value ?? '').replaceAll('&amp;','&');
const wa = message => 'https://wa.me/8615224220207?text=' + encodeURIComponent(message);
const json = value => JSON.stringify(value).replaceAll('<','\\u003c');
const model = item => clean(item.source?.model || item.id);
const categoryFor = item => directories.find(category=>category.items.some(candidate=>candidate.id===item.id));
const detailFile = item => 'products/details/' + item.id + '.html';
const whatsappIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a9.5 9.5 0 0 0-8.2 14.3L2.5 21l4.8-1.3A9.5 9.5 0 1 0 12 2Zm0 17.2a7.7 7.7 0 0 1-3.9-1.1l-.3-.2-2.8.8.8-2.7-.2-.3A7.7 7.7 0 1 1 12 19.2Zm4.2-5.7c-.2-.1-1.4-.7-1.6-.8-.2-.1-.4-.1-.5.1l-.7.9c-.1.2-.3.2-.5.1-1.4-.7-2.4-1.6-3.1-2.9-.2-.3.2-.4.5-1 .1-.2 0-.4 0-.5l-.7-1.7c-.2-.5-.4-.4-.5-.4h-.5c-.2 0-.5.1-.7.3-.2.3-.9.9-.9 2.1s.9 2.4 1 2.6c.1.2 1.8 2.8 4.5 3.9 1.7.7 2.7.8 3.6.7.6-.1 1.4-.6 1.6-1.1.2-.5.2-1 .2-1.1-.1-.2-.3-.2-.5-.3Z"/></svg>';

for (const item of all) {
  if (!/^[a-z0-9-]+$/.test(item.id)) throw new Error('Invalid product ID');
  if (!categoryFor(item)) throw new Error('Unknown category: '+item.id);
  if (!item.id.startsWith(item.category==='inverters'?'inverter-':item.category+'-')) throw new Error('Product/category ID mismatch: '+item.id);
  if (!item.image.src.startsWith('assets/catalog-'+(item.category==='inverters'?'inverter':item.category)+'-')) throw new Error('Cross-category photograph: '+item.id);
  if (!item.name || !item.image?.src || !Array.isArray(item.specs) || item.specs.length < 5 || !item.source?.url) throw new Error('Incomplete record: '+item.id);
  if (!fs.existsSync(path.join(root,item.image.src))) throw new Error('Missing product photograph: '+item.image.src);
  if (!item.source.url.startsWith('https://')) throw new Error('Invalid verification URL: '+item.id);
}
if (new Set(all.map(item=>item.id)).size !== all.length) throw new Error('Duplicate catalog IDs');

function header(base) {
  return `<a class="skip-link" href="#main">Skip to content</a>
  <div class="topline" aria-hidden="true"><div class="topline__track"><span>STORAGE · INVERTERS · SOLAR · WIND</span><i></i><span>ONE CONNECTED PRODUCT PORTFOLIO</span><i></i><span>BUILT AROUND YOUR PROJECT</span><i></i><span>STORAGE · INVERTERS · SOLAR · WIND</span><i></i></div></div>
  <header class="site-header site-header--solutions"><div class="shell nav-wrap">
    <a class="brand" href="${base}index.html" aria-label="Home"><span class="brand__descriptor"><strong>Shandong Lantian</strong><small>Energy Technology Co., Ltd.</small></span></a>
    <p class="header-solution-line">One-stop Energy Solutions</p>
    <a class="button button--small button--bright nav-cta" href="${wa('Hello Shandong Lantian, I would like to discuss a one-stop energy solution for my project.')}" target="_blank" rel="noopener">Start a project</a>
  </div></header>`;
}
function footer(base) {
  return `<footer class="footer footer--minimal catalog-footer" id="footer"><div class="shell"><div class="footer__top"><div><span class="footer__label">Integrated clean energy</span><h2>Let our long-term partnership<br>begin with getting to know each other.</h2></div></div><div class="footer__bottom"><div class="brand brand--footer"><span class="brand__descriptor"><strong>Shandong Lantian</strong><small>Energy Technology Co., Ltd.</small></span></div></div></div></footer>
  <a class="whatsapp-float whatsapp-float--labelled" href="${wa('Hello Shandong Lantian, I would like to discuss a product from your catalogue.')}" target="_blank" rel="noopener" aria-label="Chat on WhatsApp">${whatsappIcon}<span class="whatsapp-float__label">Chat on WhatsApp</span></a>`;
}
function page(file, title, description, body, base, structured) {
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="description" content="${esc(description)}"><meta name="theme-color" content="#07111f"><title>${esc(title)} | Shandong Lantian</title><link rel="canonical" href="${origin+file}"><link rel="icon" href="data:,"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(description)}"><meta property="og:type" content="website"><meta property="og:url" content="${origin+file}"><link rel="stylesheet" href="${base}styles.css?v=${version}"><link rel="stylesheet" href="${base}catalog.css?v=${version}"><link rel="stylesheet" href="${base}header-solutions.css?v=${version}"><script src="${base}app.js?v=${appVersion}" defer></script><script src="${base}catalog.js?v=${version}" defer></script>${structured?`<script type="application/ld+json">${json(structured)}</script>`:''}</head>
<body class="product-page catalog-page${file.includes("products/details/") ? " catalog-detail-page" : ""}" id="top">${header(base)}<main id="main">${body}</main>${footer(base)}</body></html>\n`;
}
const crumbs = (base,category,item) => `<nav class="breadcrumb" aria-label="Breadcrumb"><a href="${base}index.html">Home</a><span>/</span><a href="${base}products/index.html">Product catalogue</a>${category?`<span>/</span>${item?`<a href="${base}products/${category.file}">${esc(category.label)}</a><span>/</span><span>${esc(item.name)}</span>`:`<span>${esc(category.label)}</span>`}`:''}</nav>`;
function card(item,base,compare=true) {
  return `<article class="catalog-card" data-catalog-card data-product-id="${esc(item.id)}" data-group="${esc(item.subcategory)}" data-category="${esc(item.category)}">
    <a class="catalog-card__image" href="${base+detailFile(item)}"><img src="${base+item.image.src}" alt="${esc(item.image.alt || item.name)}" width="800" height="800" loading="lazy" decoding="async"><span class="catalog-card__badge">${esc(item.subcategoryLabel)}</span><span class="catalog-card__image-arrow" aria-hidden="true">↗</span></a>
    <div class="catalog-card__body"><span class="catalog-card__reference">${esc(categoryFor(item).label)} / ${esc(item.subcategoryLabel)}</span><h3><a href="${base+detailFile(item)}">${esc(clean(item.name))}</a></h3>
    <p class="catalog-card__model"><span>MODEL REFERENCE</span>${esc(model(item))}</p>
    <dl class="catalog-card__specs">${(item.headlineSpecs || item.specs.slice(0,3)).slice(0,3).map(spec=>`<div><dt>${esc(spec.label)}</dt><dd>${esc(spec.value)}</dd></div>`).join('')}</dl>
    ${item.image.caption?`<p class="catalog-card__caption">${esc(item.image.caption)}</p>`:''}
    <div class="catalog-card__actions"><a href="${base+detailFile(item)}">View specifications <span aria-hidden="true">↗</span></a>${compare?`<label class="catalog-card__compare"><input type="checkbox" data-compare-id="${esc(item.id)}" aria-label="Compare ${esc(clean(item.name))}"><span>Compare</span></label>`:''}</div></div></article>`;
}
function familyNavigation(category,base) {
  const families=category?[...new Map(category.items.map(item=>[item.subcategory,item.subcategoryLabel]))].map(([id,label])=>({id,label,items:category.items.filter(item=>item.subcategory===id)})):directories;
  return `<section class="catalog-families"><div class="shell"><div class="catalog-families__heading"><div><span class="story-label">${category?'KNOW YOUR EQUIPMENT':'EXPLORE BY TECHNOLOGY'}</span><h2>${category?esc(category.function):'A clear path to the right equipment.'}</h2></div><p>${category?esc(category.selectionBasis):'Start with one product family, then explore formats, reference models and detailed specifications.'}</p></div><nav class="catalog-families__grid" aria-label="${category?'Equipment formats':'Product families'}">${families.map(family=>{
    const product=category?family.items[0]:family.cover;
    const href=category?'?type='+encodeURIComponent(family.id)+'#catalogue':family.file;
    return `<a class="catalog-family" href="${href}"><div class="catalog-family__image"><img src="${base+product.image.src}" alt="" width="180" height="180" loading="lazy"></div><div><strong>${esc(family.label)}</strong><span>${family.items.length} configuration${family.items.length===1?'':'s'}</span></div><i aria-hidden="true">↗</i></a>`;
  }).join('')}</nav></div></section>`;
}
function storageNavigation(category) {
  if(category?.id!=='storage') return '';
  return `<nav class="catalog-storage-nav" aria-label="Separate battery equipment directories"><div class="shell">${directories.filter(directory=>directory.id==='storage').map(directory=>`<a href="${directory.file}" ${directory.scope===category.scope?'aria-current="page"':''}><strong>${esc(directory.label)}</strong><span>${directory.items.length} configuration${directory.items.length===1?'':'s'}</span><i aria-hidden="true">↗</i></a>`).join('')}</div></nav>`;
}
function redirectPage(file,target,title,reason) {
  const base=file.includes('/details/')?'../../':'../';
  const url=base+target;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,follow"><link rel="canonical" href="${origin+target}"><meta http-equiv="refresh" content="0; url=${url}"><title>${esc(title)} | Shandong Lantian</title><link rel="stylesheet" href="${base}styles.css?v=${version}"></head><body><main class="section shell" id="main"><h1>${esc(title)}</h1><p>${esc(reason)}</p><a class="button button--dark" href="${url}">Continue to the current directory ↗</a></main></body></html>\n`;
}
function compareDialog() {
  return `<aside class="catalog-compare" data-compare-tray hidden aria-label="Selected products"><div><span>PRODUCT COMPARISON</span><strong data-compare-count>0 of 3 selected</strong></div><div class="catalog-compare__actions"><button type="button" data-compare-clear>Clear</button><button class="button button--bright" type="button" data-compare-open disabled>Compare products ↗</button></div></aside><dialog class="catalog-dialog" id="catalog-compare-dialog" aria-labelledby="compare-title"><header><div><span class="story-label">SIDE-BY-SIDE REVIEW</span><h2 id="compare-title">Compare your options.</h2></div><button type="button" data-compare-close aria-label="Close comparison">×</button></header><div class="catalog-dialog__table" data-compare-table></div><p>Reference values are compared as published. A missing value means the source did not specify it. Confirm rated conditions, compatibility and final scope before procurement.</p></dialog>`;
}
function catalogue(category) {
  const hub=!category;
  const items=hub?all:category.items;
  const base='../';
  const groups=hub?directories.map(c=>[c.scope,c.label]):[...new Map(items.map(item=>[item.subcategory,item.subcategoryLabel]))];
  const file=hub?'products/index.html':'products/'+category.file;
  const title=hub?'Product catalogue':category.label+' product catalogue';
  const description=hub?'Explore battery storage, inverters, solar modules and wind turbines. Filter configurations, compare specifications and request a project quotation.':category.description;
  const hero=hub?`<section class="catalog-hub"><div class="shell">${crumbs(base)}<p class="eyebrow">THE PRODUCT PORTFOLIO</p><h1>Four technologies.<br><em>More possibilities.</em></h1><div class="catalog-hub__summary"><p>Explore the configurations behind a complete power system. Compare equipment formats and reference specifications, then talk to us about the right fit for your project.</p><div><strong>${all.length}</strong><span>reviewed reference<br>configurations</span></div></div><nav class="catalog-hub__categories" aria-label="Product categories">${directories.map(c=>`<a href="${c.file}"><span>${esc(c.label)}</span><strong>${String(c.items.length).padStart(2,'0')}</strong><i aria-hidden="true">↗</i></a>`).join('')}</nav></div></section>`:`<section class="catalog-hero"><div class="shell catalog-hero__grid"><div>${crumbs(base,category)}<p class="eyebrow">PRODUCT CATALOGUE / ${esc(category.label)}</p><h1>${category.title}</h1><p class="catalog-hero__description">${esc(category.description)}</p><div class="catalog-hero__actions"><a class="button button--bright" href="#catalogue">Explore ${items.length} configuration${items.length===1?'':'s'} <span aria-hidden="true">↓</span></a><a class="text-link" href="index.html">View all products <span aria-hidden="true">↗</span></a></div></div><figure class="catalog-hero__visual catalog-hero__visual--equipment${category.id==='wind'?' catalog-hero__visual--full-turbine':''}"><img src="${base+category.image}" alt="${esc(category.imageAlt)}" width="1000" height="800"><figcaption><span>${esc(category.label)} / PRODUCT FAMILY</span><strong>${items.length} configuration${items.length===1?'':'s'}.<br>One clear starting point.</strong></figcaption></figure></div></section>`;
  const guide=hub?'':`<section class="catalog-advice"><div class="shell catalog-advice__grid"><div><span class="story-label">BEFORE YOU SELECT</span><h2>The right specification.<br><em>The right system.</em></h2><p>Go beyond one headline number. Confirm the electrical, environmental and installation requirements of the complete project.</p><a class="text-link" href="${base+category.guide}">Read the planning guide <span aria-hidden="true">↗</span></a>${category.id==='inverters'?`<p><a class="text-link" href="${base}resources/microinverters-vs-string-inverters.html">Compare microinverters and string inverters <span aria-hidden="true">↗</span></a></p>`:''}</div><ol>${category.questions.map((question,index)=>`<li><span>0${index+1}</span><strong>${esc(question)}</strong></li>`).join('')}</ol></div></section>`;
  const body=hero+storageNavigation(category)+familyNavigation(category,base)+`<section class="catalog-directory section" id="catalogue"><div class="shell"><div class="catalog-directory__head"><div><span class="story-label">FIND YOUR CONFIGURATION</span><h2>${hub?'The complete catalogue.':'Explore the range.'}</h2></div><p>Supplier-reference specifications for product selection.<br>Availability, certificates and warranty confirmed with your quotation.</p></div><div class="catalog-tools"><div class="catalog-filters" role="group" aria-label="Filter products"><button type="button" data-catalog-filter="all" aria-pressed="true">All products <span>${items.length}</span></button>${groups.map(([id,label])=>`<button type="button" data-catalog-filter="${esc(id)}" aria-pressed="false">${esc(label)} <span>${items.filter(item=>item[hub?'directory':'subcategory']===id).length}</span></button>`).join('')}</div><div class="catalog-search"><label for="catalog-search" class="sr-only">Search products and specifications</label><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="10" r="6"/><path d="m15 15 6 6"/></svg><input type="search" id="catalog-search" placeholder="Search capacity, power or model" autocomplete="off"><button type="button" data-search-clear aria-label="Clear search" hidden>×</button></div></div><div class="catalog-directory__status"><p data-catalog-status role="status" aria-live="polite">Showing ${items.length} of ${items.length} configuration${items.length===1?'':'s'}</p><span>Select up to 3 products to compare.</span></div><div class="catalog-grid" data-catalog-grid>${items.map(item=>card(item,base)).join('')}</div><div class="catalog-empty" data-catalog-empty hidden><h3>No matching configurations.</h3><p>Try a different capacity, power, model or product group.</p><button class="button button--dark" type="button" data-reset-filters>Reset filters</button></div><p class="catalog-reference-note">Product images and technical data are linked to reviewed supplier references. These are selection references, not claims of certified compatibility, current stock or guaranteed performance at every site.</p><p class="sr-only" role="status" aria-live="polite" data-compare-status></p></div></section>`+guide+compareDialog()+`<script type="application/json" id="catalog-data">${json({items,filterBy:hub?'directory':'subcategory',base})}</script>`;
  return page(file,title,description,body,base,{'@context':'https://schema.org','@type':'ItemList',name:title,itemListElement:items.map((item,index)=>({'@type':'ListItem',position:index+1,url:origin+detailFile(item),name:clean(item.name)}))});
}

function itemPage(item) {
  const category=categoryFor(item),base='../../';
  const searchDescription=clean(item.name)+'. '+(item.headlineSpecs||item.specs).slice(0,2)
    .map(spec=>clean(spec.label)+': '+clean(spec.value)).join('; ')
    +'. View specifications, compare options and request a quotation.';
  const planningGuide=['microinverters','grid-tied'].includes(item.subcategory)
    ? 'resources/microinverters-vs-string-inverters.html' : category.guide;
  const photos=[item.image,...(item.gallery || [])].filter((photo,index,array)=>array.findIndex(candidate=>candidate.src===photo.src)===index);
  const inquiry=wa('Hello Shandong Lantian, please quote '+clean(item.name)+' (technical reference '+model(item)+'). I would like to confirm configuration, supply scope and delivery.');
  const notes=Array.isArray(item.notes)?item.notes.join(' '):item.notes || 'Final configuration, availability and destination-market documentation are confirmed with the quotation.';
  const related=category.items.filter(candidate=>candidate.id!==item.id).sort((a,b)=>Number(b.subcategory===item.subcategory)-Number(a.subcategory===item.subcategory)).slice(0,3);
  const body=`<section class="catalog-product"><div class="shell">${crumbs(base,category,item)}<div class="catalog-product__grid"><div class="catalog-product__gallery"><figure class="catalog-product__image"><img data-product-image src="${base+item.image.src}" alt="${esc(item.image.alt || item.name)}" width="1000" height="1000"><button type="button" data-image-enlarge aria-label="View larger product image">View larger <span aria-hidden="true">↗</span></button></figure>${photos.length>1?`<div class="catalog-product__thumbnails" aria-label="Product images">${photos.map((photo,index)=>`<button type="button" data-product-photo="${esc(base+photo.src)}" data-product-alt="${esc(photo.alt || item.name)}" data-product-caption="${esc(photo.caption || "Supplier model-family reference image.")}" aria-label="Show product image ${index+1}" aria-pressed="${index===0}"><img src="${base+photo.src}" alt="" width="100" height="100" loading="lazy"></button>`).join('')}</div>`:''}<p class="catalog-product__image-caption" data-current-photo-caption>${esc(item.image.caption || "Supplier model-family reference image.")}</p><p class="catalog-product__image-note">Supplier-reference photography. Confirm the final equipment appearance and included accessories with your quotation.</p></div><div class="catalog-product__intro"><span class="story-label">${esc(category.label)} / ${esc(item.subcategoryLabel)}</span><h1>${esc(clean(item.name))}</h1><p class="catalog-product__model">Technical reference <strong>${esc(model(item))}</strong></p><p class="catalog-product__summary">${esc(clean(item.summary))}</p><dl class="catalog-product__highlights">${(item.headlineSpecs || item.specs.slice(0,4)).slice(0,4).map(spec=>`<div><dt>${esc(spec.label)}</dt><dd>${esc(spec.value)}</dd></div>`).join('')}</dl><div class="catalog-product__actions"><a class="button button--bright" href="${inquiry}" target="_blank" rel="noopener">Request a quotation <span aria-hidden="true">↗</span></a><a class="button button--outline-light" href="${base}resources/specifications/${item.id}.txt" download>Download specifications ↓</a></div><p class="catalog-product__availability">Configuration, availability, certification scope and commercial terms are confirmed at quotation.</p></div></div></div></section><nav class="catalog-product__anchors" aria-label="Product information"><div class="shell"><a href="#specifications">Specifications</a><a href="#configuration">Configuration highlights</a><a href="#quotation">Project quotation</a><a href="${base}products/${category.file}#catalogue">Back to category ↗</a></div></nav><section class="catalog-specifications section" id="specifications"><div class="shell catalog-specifications__grid"><div><span class="story-label">PRODUCT SPECIFICATIONS</span><h2>The details<br>behind the configuration.</h2><p>Values below follow the referenced model or explicitly stated model family. Review the final datasheet, rated conditions and supply scope before procurement.</p><details class="catalog-source"><summary>Technical reference &amp; verification</summary><p>${esc(item.source.title || 'Supplier technical reference')}</p><p>Reference model: ${esc(model(item))}<br>Reviewed: ${esc(item.source.checked || reviewed)}</p><a href="${esc(item.source.url)}" target="_blank" rel="noopener">View original technical reference ↗</a><p>${esc(notes)}</p></details></div><div><table class="catalog-spec-table"><caption class="sr-only">${esc(clean(item.name))} reference specifications</caption><tbody>${item.specs.map(spec=>`<tr><th scope="row">${esc(spec.label)}</th><td>${esc(spec.value)}</td></tr>`).join('')}</tbody></table><p class="catalog-spec-note">Published reference values are not a substitute for the final selected-model datasheet and project design.</p></div></div></section><section class="catalog-configuration section" id="configuration"><div class="shell catalog-configuration__grid"><div><span class="story-label">CONFIGURATION HIGHLIGHTS</span><h2>Equipment with<br>a project in mind.</h2><ul>${(item.features || []).map(feature=>`<li>${esc(clean(feature))}</li>`).join('')}</ul></div><div class="catalog-application-panel"><span class="story-label">APPLICATION STARTING POINTS</span><h3>Connect the product<br>to the site.</h3><div>${(item.applications || []).map(application=>`<span>${esc(clean(application))}</span>`).join('')}</div><p>The complete system must account for site loads, electrical interfaces, environmental limits and local installation requirements.</p><a class="text-link text-link--dark" href="${base+planningGuide}">${planningGuide===category.guide?'Explore the planning guide':'Compare microinverters and string inverters'} <span aria-hidden="true">↗</span></a></div></div></section><section class="catalog-quotation" id="quotation"><div class="shell"><div><span class="story-label">FROM PRODUCT TO PROJECT</span><h2>Let’s confirm the<br><em>right configuration.</em></h2><p>Share your country, quantity, electrical requirements, installation environment and delivery plan. Ask for the final datasheet and supply scope for this reference.</p></div><a class="button button--bright" href="${inquiry}" target="_blank" rel="noopener">Discuss this product on WhatsApp ↗</a></div></section>${related.length?`<section class="catalog-related section"><div class="shell"><div class="catalog-directory__head"><div><span class="story-label">KEEP EXPLORING</span><h2>More in ${esc(category.label.toLowerCase())}.</h2></div><a class="text-link text-link--dark" href="${base}products/${category.file}#catalogue">Browse the category <span aria-hidden="true">↗</span></a></div><div class="catalog-grid">${related.map(candidate=>card(candidate,base,false)).join('')}</div></div></section>`:''}<dialog class="catalog-image-dialog" id="catalog-image-dialog" aria-label="Larger product image"><button type="button" data-image-close aria-label="Close product image">×</button><img src="${base+item.image.src}" alt="${esc(item.image.alt || item.name)}"><p data-enlarged-caption>${esc(item.image.caption || "Supplier model-family reference image.")}</p></dialog>`;
  // This is a quotation catalogue, without public offers or customer reviews.
  // ItemPage describes the reference honestly without emitting an ineligible
  // Google Product snippet. Model details remain visible in the static HTML.
  return page(detailFile(item),clean(item.name),searchDescription,body,base,{'@context':'https://schema.org','@type':'ItemPage','@id':origin+detailFile(item)+'#webpage',name:clean(item.name),description:clean(item.summary),image:[origin+item.image.src],url:origin+detailFile(item),inLanguage:'en',mainEntity:{'@type':'Thing',name:clean(item.name),identifier:model(item)}});
}

function specification(item) {
  return 'SHANDONG LANTIAN ENERGY TECHNOLOGY CO., LTD.\nPRODUCT SELECTION REFERENCE\n\n'+clean(item.name)+'\nTechnical reference: '+model(item)+'\nReviewed: '+(item.source.checked || reviewed)+'\n\n'+item.specs.map(spec=>spec.label+': '+spec.value).join('\n')+'\n\nTechnical source: '+item.source.url+'\n\nModel-specific notes: '+(Array.isArray(item.notes)?item.notes.join(' '):item.notes || 'Confirm final model and project conditions.')+'\nImage reference: '+(item.image.caption || 'Supplier model-family image.')+'\n\nThese are published supplier-reference values. Confirm the selected-model datasheet, rated conditions, compatibility, availability, certification, warranty and delivery scope in the final quotation.\n\nWhatsApp: +86 152 2422 0207\nhttps://wa.me/8615224220207\n';
}
const outputs=new Map();
const homeFile=path.join(root,'index.html');
const homeSource=fs.readFileSync(homeFile,'utf8');
const homeGrid=`<!-- product-family-grid:start -->\n        <nav class="product-grid" aria-label="Product families">${records.map(category=>`\n          <a class="product-card product-card--cutout${category.id==='wind'?' product-card--full-turbine':''} reveal" href="products/${category.file}" data-product-category="${category.id}" data-cover-product="${category.cover.id}" aria-label="${esc(category.label)}"><img src="${category.image}" alt="${esc(category.imageAlt)}" width="1000" height="1000" loading="lazy" decoding="async"><span class="product-card__name"><strong>${category.homeLabel}</strong><i aria-hidden="true">↗</i></span></a>`).join('')}\n        </nav>\n        <!-- product-family-grid:end -->`;
if (!homeSource.includes('<!-- product-family-grid:start -->') || !homeSource.includes('<!-- product-family-grid:end -->')) throw new Error('Homepage category grid markers are required');
outputs.set('index.html',homeSource.replace(/<!-- product-family-grid:start -->[\s\S]*?<!-- product-family-grid:end -->/,homeGrid).replace(/((?:styles\.css|header-solutions\.css|reference-media\.css)\?v=)[\d.]+/g,'$1'+version).replace(/(app\.js\?v=)[\d.]+/g,'$1'+appVersion));
outputs.set('products/index.html',catalogue(null));
for (const category of directories) outputs.set('products/'+category.file,catalogue(category));
for (const item of all) {
  outputs.set(detailFile(item),itemPage(item));
  outputs.set('resources/specifications/'+item.id+'.txt',specification(item));
}
const retired=JSON.parse(fs.readFileSync(path.join(root,'catalog-data/retired-products.json'),'utf8'));
for(const item of retired) {
  if(all.some(active=>active.id===item.id)) throw new Error('Retired equipment cannot remain active: '+item.id);
  outputs.set('products/details/'+item.id+'.html',redirectPage('products/details/'+item.id+'.html',item.target,'Product directory updated',item.reason));
  outputs.set('resources/specifications/'+item.id+'.txt','This residential inverter-plus-battery reference has been withdrawn from the cabinet catalogue.\nView current cabinet systems: '+origin+item.target+'\n');
}
outputs.set('products/small-wind.html',redirectPage('products/small-wind.html','products/wind-turbines.html','Wind Turbines','The wind product directory now uses the Wind Turbines name.'));
const register=`<section class="catalog-hub catalog-register-hero"><div class="shell">${crumbs('../')}<p class="eyebrow">TECHNICAL REFERENCE REGISTER</p><h1>Know the source.<br><em>Confirm the scope.</em></h1><p>Reference documents behind the product catalogue. Equipment selection remains subject to final model, compatibility, documentation and quotation review.</p></div></section><section class="section catalog-register"><div class="shell"><table class="catalog-spec-table"><caption>Reviewed product references — ${reviewed}</caption><thead><tr><th scope="col">Product</th><th scope="col">Technical model reference</th><th scope="col">Original source</th></tr></thead><tbody>${all.map(item=>`<tr><th scope="row"><a href="../${detailFile(item)}">${esc(clean(item.name))} ↗</a></th><td>${esc(model(item))}</td><td><a href="${esc(item.source.url)}" target="_blank" rel="noopener">${esc(item.source.title || 'Supplier reference')} ↗</a></td></tr>`).join('')}</tbody></table></div></section>`;
outputs.set('resources/catalog-reference.html',page('resources/catalog-reference.html','Product technical reference register','Technical sources for the energy equipment selection catalogue.',register,'../'));
if (process.argv.includes('--patch')) {
  let patch='*** Begin Patch\n';
  for (const [relative,content] of outputs) {
    const destination=path.join(root,relative);
    if (fs.existsSync(destination)) {
      const old=fs.readFileSync(destination,'utf8');
      if (old===content) continue;
      patch+='*** Update File: '+destination+'\n@@\n'+old.trimEnd().split('\n').map(line=>'-'+line).join('\n')+'\n'+content.trimEnd().split('\n').map(line=>'+'+line).join('\n')+'\n';
    } else patch+='*** Add File: '+destination+'\n'+content.trimEnd().split('\n').map(line=>'+'+line).join('\n')+'\n';
  }
  process.stdout.write(patch+'*** End Patch\n');
} else {
  for (const [relative,content] of outputs) { const destination=path.join(root,relative); fs.mkdirSync(path.dirname(destination),{recursive:true}); fs.writeFileSync(destination,content); }
  const sitemaps=buildSitemaps({root});
  console.log(JSON.stringify({categories:records.length,products:all.length,generatedHtmlPages:[...outputs.keys()].filter(file=>file.endsWith('.html')).length,files:outputs.size,sitemaps}));
}
