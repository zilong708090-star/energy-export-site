import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const siteOrigin = 'https://www.photovoltaicpanels.com.cn/';
assert.equal(fs.readFileSync(path.join(root, 'CNAME'), 'utf8').trim(), new URL(siteOrigin).hostname, 'Custom domain remains bound to the owner-purchased hostname');

const categories = ['storage', 'inverters', 'solar', 'wind'];
const products = categories.flatMap(category => {
  const data = JSON.parse(fs.readFileSync(path.join(root, 'catalog-data', category + '.json'), 'utf8'));
  assert.ok(data.items.length >= 4, 'Each category must contain a useful reviewed selection');
  for (const item of data.items) assert.equal(item.category, category, 'Record belongs to its source category: ' + item.id);
  return data.items;
});

const escape = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;');
const structuredNodes = html => [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
  .flatMap(match => { const data = JSON.parse(match[1]); return data['@graph'] || [data]; });

assert.equal(new Set(products.map(item => item.id)).size, products.length, 'Unique product IDs');

for (const product of products) {
  assert.ok(product.specs.length >= 8, 'A complete technical selection table: ' + product.id);
  assert.ok(product.source.url.startsWith('https://'), 'Primary reference URL: ' + product.id);
  assert.ok(product.source.model, 'An explicit technical model: ' + product.id);
  const prefix = product.category === 'inverters' ? 'inverter' : product.category;
  assert.ok(product.image.src.startsWith('assets/catalog-' + prefix + '-'), 'Category-specific product photograph: ' + product.id);
  assert.equal(new Set(product.specs.map(spec => spec.label.toLowerCase().trim())).size, product.specs.length, 'Unambiguous specification labels: ' + product.id);
  const detail = fs.readFileSync(path.join(root, 'products/details', product.id + '.html'), 'utf8');
  const txt = fs.readFileSync(path.join(root, 'resources/specifications', product.id + '.txt'), 'utf8');
  // Cross-family comparisons must never substitute the value at a different
  // model's same column position (such as IP65 for efficiency).
  const table = detail.match(/<table class="detail-compare__table">([\s\S]*?)<\/table>/)?.[1];
  if (table) {
    const units = new Map([
      ['MPPT trackers', /^\d+$/], ['Efficiency', /%/], ['Rated wind', /m\/s/],
      ['Battery', / V/], ['Protection', /^IP\d/], ['Capacity', / Ah/],
      ['Nominal voltage', / V/], ['STC power (front)', / Wp/],
      ['Rotor speed', / rpm$/], ['DC options', / V$/], ['Bifaciality', /%$/],
      ['Phase', /^(Single|Three)-phase$/], ['Max. PV input', / kW$/]
    ]);
    for (const [, label, row] of table.matchAll(/<th scope="row">([^<]+)<\/th>(.*?)<\/tr>/g)) {
      if (!units.has(label)) continue;
      for (const [, value] of row.matchAll(/<td[^>]*>([^<]*)<\/td>/g)) {
        if (value !== '—') assert.match(value, units.get(label), product.id + ' compares ' + label + ' in the wrong units');
      }
    }
  }
  assert.ok(detail.includes('data-current-photo-caption'), 'Current image caption has its own selector');
  for (const spec of product.specs) {
    assert.ok(spec.label && spec.value, 'Non-empty spec field: ' + product.id);
    assert.ok(detail.includes(escape(spec.label)) && detail.includes(escape(spec.value)), 'Static spec rendered: ' + product.id);
    assert.ok(txt.includes(spec.label + ': ' + spec.value), 'Download spec rendered: ' + product.id);
  }
  const notes = Array.isArray(product.notes) ? product.notes.join(' ') : product.notes;
  if (notes) assert.ok(txt.includes(notes), 'Download retains model-specific caveats: ' + product.id);
  for (const image of [product.image, ...(product.gallery || [])]) {
    assert.ok(fs.existsSync(path.join(root, image.src)), 'Image exists: ' + image.src);
    if (image.caption) assert.ok(detail.includes(escape(image.caption)), 'Image-family caption preserved: ' + product.id);
  }
  const structured = structuredNodes(detail);
  const data = structured.filter(node => node['@type'] === 'ItemPage');
  assert.equal(data.length, 1, 'One item page describes this quotation reference: ' + product.id);
  assert.equal(data[0].url, siteOrigin + 'products/details/' + product.id + '.html');
  assert.equal(data[0].name, product.name.replaceAll('&amp;', '&'));
  assert.equal(data[0].mainEntity.identifier, product.source.model.replaceAll('&amp;', '&'));
  assert.equal(structured.filter(node => node['@type'] === 'BreadcrumbList').length, 1, 'Product breadcrumbs retained');
  assert.ok(!structured.some(node => node['@type'] === 'Product' || node.offers || node.review || node.aggregateRating), 'Quotation references do not invent offers or emit incomplete Product snippets');
}

// Homepage SEO, B2B product-first layout & compliance checks
const homepage = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
assert.equal((homepage.match(/<h1\b/gi) || []).length, 1, 'Homepage uses exactly one H1');
assert.ok(homepage.includes('google-site-verification'), 'Google Search Console verification tag preserved');
for (const id of ['industry-connections', 'project-execution', 'document-library']) {
  assert.ok(!homepage.includes('id="' + id + '"'), 'Retired exhibition/construction/certificate section stays absent: ' + id);
}
assert.ok(!homepage.includes('reference-media.css'), 'Retired R31 stylesheet stays absent');

const homeSection = id => homepage.match(new RegExp('<section[^>]+id="' + id + '"[\\s\\S]*?<\\/section>'))?.[0] || '';
for (const guide of [
  'index',
  'sizing-calculator',
  'air-cooled-vs-liquid-cooled-bess',
  'lv-vs-hv-lithium-battery-modules',
  'storage-planning',
  'hybrid-power',
  'project-checklist',
  'complete-solar-storage-system',
  'microinverters-vs-string-inverters'
]) {
  assert.ok(homepage.includes('href="resources/' + guide + '.html"'), 'Guide/tool has crawlable homepage link: ' + guide);
}

// Owner-supplied company profile facts retained without fabricating new claims
const companyProfile = homeSection('company');
assert.ok(companyProfile.includes('Founded in 2017') && companyProfile.includes('more than 3,000 employees'), 'Owner-provided founding year and workforce retained');
for (const market of ['China', 'Southeast Asia', 'Middle East', 'Central Asia', 'Africa']) {
  assert.ok(companyProfile.includes(market), 'Owner-provided market retained: ' + market);
}
const opFigures = [...companyProfile.matchAll(/<figure[^>]+data-photo-group="operations"[\s\S]*?<\/figure>/g)].map(m => m[0]);
assert.equal(opFigures.length, 4, 'Four distinct operations/export reference photographs on homepage');
const opImgs = opFigures.map(f => f.match(/<img[^>]+src="([^"]+)"/)[1]);
assert.equal(new Set(opImgs).size, 4, 'No duplicate operations photographs on homepage');
assert.ok(homepage.includes('data-photo-note-output'), 'Image viewer retains reference attribution');

// Verify zero duplicate images in homepage main content
const mainHtml = homepage.match(/<main[\s\S]*?<\/main>/)?.[0] || '';
const mainImgSrcs = [...mainHtml.matchAll(/<img\b[^>]*src="([^"]+)"/gi)].map(m => m[1]);
assert.equal(new Set(mainImgSrcs).size, mainImgSrcs.length, 'No duplicated image files across homepage main sections');

// Category covers stay matched to reviewed catalogue items
const identity = JSON.parse(fs.readFileSync(path.join(root, 'catalog-data/categories.json'), 'utf8'));
const pageFor = { storage: 'energy-storage', inverters: 'inverters', solar: 'solar-modules', wind: 'wind-turbines' };
assert.equal(identity.length, 4, 'Four reviewed category identities');
for (const category of identity) {
  const cover = products.find(item => item.id === category.coverProduct);
  assert.equal(cover?.category, category.id, 'Homepage cover is a product of its own category');
  const card = homepage.match(new RegExp('<a class="product-card[^>]+data-product-category="' + category.id + '"[\\s\\S]*?<\\/a>'))?.[0];
  assert.ok(card, 'Homepage category card: ' + category.id);
  assert.ok([cover.image.src, cover.image.src.replace(/\.(?:jpe?g|png)$/i, '.webp')].some(src => card.includes('src="' + src + '"')), 'Homepage cover or its WebP derivative matches catalogue: ' + category.id);
  assert.ok(card.includes('href="products/' + pageFor[category.id] + '.html"'), 'Homepage category target: ' + category.id);
  assert.ok(card.includes('data-cover-product="' + cover.id + '"'), 'Homepage cover provenance: ' + category.id);
}
assert.ok(!homepage.includes('src="assets/supplier-storage-cabinet.jpg"') && !homepage.includes('src="assets/supplier-inverter-cabinet.jpg"'), 'Ambiguous old category covers are no longer used');

function htmlFiles(directory) {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap(entry =>
    entry.name === '.git' ? [] : entry.isDirectory() ? htmlFiles(path.join(directory, entry.name)) : entry.name.endsWith('.html') ? [path.join(directory, entry.name)] : []
  );
}

const files = htmlFiles(root);
for (const file of files) {
  const html = fs.readFileSync(file, 'utf8');
  assert.ok(!html.includes('https://zilong708090-star.github.io/energy-export-site/'), 'No former project origin remains in active HTML: ' + file);
  const canonical = html.match(/<link rel="canonical" href="([^"]+)"/);
  assert.ok(canonical?.[1].startsWith(siteOrigin), 'Canonical uses the formal HTTPS origin: ' + file);
  for (const schema of structuredNodes(html)) {
    if (schema.url) assert.ok(schema.url.startsWith(siteOrigin), 'Structured URL uses formal origin: ' + file);
    for (const value of schema.image || []) assert.ok(value.startsWith(siteOrigin), 'Structured image uses formal origin: ' + file);
    for (const item of schema.itemListElement || []) assert.ok((item.url || item.item).startsWith(siteOrigin), 'Structured list or breadcrumb item uses formal origin: ' + file);
  }
  const header = html.match(/<header\b[\s\S]*?<\/header>/)?.[0];
  if (header) {
    assert.ok(header.includes('<nav class="site-nav"'), 'Crawlable primary navigation present in header: ' + file);
    assert.ok(header.includes('nav-toggle'), 'Responsive mobile navigation toggle present: ' + file);
    assert.ok(header.includes('wa.me/8615224220207'), 'Prominent WhatsApp contact in header: ' + file);
  }
  const footer = html.match(/<footer\b[\s\S]*?<\/footer>/)?.[0];
  if (footer) {
    assert.ok(footer.includes('site-footer') && footer.includes('id="footer"'), 'Practical anchored footer: ' + file);
    assert.ok(footer.includes('Shandong Lantian'), 'Company identity retained in footer: ' + file);
    assert.ok(footer.includes('privacy.html') && footer.includes('catalog-reference.html'), 'Footer eliminates orphan reference/privacy pages: ' + file);
    assert.ok(footer.includes('data-wa-qr-open') && footer.includes('data-copy-wa'), 'Footer retains desktop WhatsApp QR and copy controls: ' + file);
  }
  const ids = [...html.matchAll(/(?:^|\s)id="([^"]+)"/g)].map(match => match[1]);
  assert.equal(new Set(ids).size, ids.length, 'Duplicate ID: ' + file);
  for (const match of html.matchAll(/\b(?:href|src)="([^"]+)"/g)) {
    const link = match[1].replaceAll('&amp;', '&');
    if (/^(https?:|data:|mailto:|tel:)/.test(link)) continue;
    const [pathname, hash] = link.split('#');
    const destination = pathname.split('?')[0] ? path.resolve(path.dirname(file), decodeURI(pathname.split('?')[0])) : file;
    assert.ok(fs.existsSync(destination), 'Broken local path: ' + file + ' → ' + link);
    if (hash && destination.endsWith('.html')) {
      const destinationHtml = fs.readFileSync(destination, 'utf8');
      assert.ok(destinationHtml.includes('id="' + hash + '"'), 'Broken anchor: ' + file + ' → ' + link);
    }
  }
}

const sitemap = fs.readFileSync(path.join(root, 'sitemap.xml'), 'utf8');
for (const match of sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)) assert.ok(match[1].startsWith(siteOrigin), 'Every sitemap URL uses the formal HTTPS origin');
assert.equal(fs.readFileSync(path.join(root, 'sitemap-main.xml'), 'utf8'), sitemap, 'Submitted and compatibility sitemaps stay identical');
const sitemapIndex = fs.readFileSync(path.join(root, 'sitemap_index.xml'), 'utf8');
assert.ok(sitemapIndex.includes('<loc>' + siteOrigin + 'sitemap-main.xml</loc>'), 'Index points to the submitted sitemap');
const robots = fs.readFileSync(path.join(root, 'robots.txt'), 'utf8');
assert.ok(robots.includes('Sitemap: ' + siteOrigin + 'sitemap_index.xml'), 'Robots advertises the sitemap index');
assert.ok(robots.includes('Sitemap: ' + siteOrigin + 'sitemap-main.xml'), 'Robots advertises the current sitemap');

for (const product of products) assert.ok(sitemap.includes('/products/details/' + product.id + '.html'), 'Product URL in sitemap');
for (const category of ['energy-storage', 'battery-modules', 'containerized-storage', 'inverters', 'solar-modules', 'wind-turbines']) {
  const html = fs.readFileSync(path.join(root, 'products', category + '.html'), 'utf8');
  assert.ok(html.includes('id="catalog-data"') && html.includes('data-catalog-card'), 'Static category directory');
}

const parseDirectory = file => {
  const html = fs.readFileSync(path.join(root, 'products', file + '.html'), 'utf8');
  return JSON.parse(html.match(/<script type="application\/json" id="catalog-data">([\s\S]*?)<\/script>/)[1]);
};

const storage = products.filter(item => item.category === 'storage');
assert.ok(storage.every(item => ['battery-cabinet', 'battery-module', 'battery-container'].includes(item.equipmentType)), 'Storage has explicit physical equipment types');
for (const [file, type] of [['energy-storage', 'battery-cabinet'], ['battery-modules', 'battery-module'], ['containerized-storage', 'battery-container']]) {
  const directory = parseDirectory(file);
  assert.deepEqual(directory.items.map(item => item.id), storage.filter(item => item.equipmentType === type).map(item => item.id), 'Strict physical equipment membership: ' + file);
  for (const item of directory.items) {
    const detail = fs.readFileSync(path.join(root, 'products/details', item.id + '.html'), 'utf8');
    assert.ok(detail.includes('href="../../products/' + file + '.html#catalogue"'), 'Correct equipment-type return link: ' + item.id);
    for (const match of detail.matchAll(/data-product-id="([^"]+)"/g)) {
      const target = storage.find(candidate => candidate.id === match[1]);
      if (target) assert.equal(target.equipmentType, type, 'No cross-type storage recommendations: ' + item.id);
    }
  }
}

const retired = JSON.parse(fs.readFileSync(path.join(root, 'catalog-data/retired-products.json'), 'utf8'));
const complete = parseDirectory('index');
assert.equal(complete.filterBy, 'directory', 'Hub filters use exact equipment directories');
for (const item of retired) {
  assert.ok(!products.some(active => active.id === item.id), 'Withdrawn inverter-plus-battery units are not active');
  const html = fs.readFileSync(path.join(root, 'products/details', item.id + '.html'), 'utf8');
  assert.ok(html.includes('http-equiv="refresh"') && !html.includes('application/ld+json'), 'Retired model URL is no longer a product page');
  assert.ok(!sitemap.includes('/details/' + item.id + '.html'), 'Retired model is not indexed in sitemap');
}

const oldWind = fs.readFileSync(path.join(root, 'products/small-wind.html'), 'utf8');
assert.ok(oldWind.includes('http-equiv="refresh"') && oldWind.includes('wind-turbines.html'), 'Old wind URL forwards to the precise category name');
const windHome = homepage.match(/data-product-category="wind"[\s\S]*?<\/a>/)[0];
assert.ok(windHome.includes('Wind<br>Turbines') && !windHome.includes('catalog-wind-3kw-family'), 'Wind homepage uses complete equipment imagery and exact wording');
assert.ok(windHome.includes('catalog-wind-500w-alt.webp'), 'Wind category uses the reviewed white-background complete turbine');

const documentHashes = {
  solar: 'b3f801c1ffb5071d8cca98d91ef365126f7f6148ada0aeb158c82acd62a6f033',
  storage: 'bff840c05e94c283191e9d01d181aab64be8b30b9e98b7116534689f5df6818b',
  inverter: '0c130799a6e1bc947aca658607df130f710aacee36992a2638507aa7767e5a1c'
};
for (const [type, expected] of Object.entries(documentHashes)) {
  const pdf = fs.readFileSync(path.join(root, 'assets/r31-document-' + type + '.pdf'));
  assert.equal(createHash('sha256').update(pdf).digest('hex'), expected, 'Original supplier PDF archive remains byte-identical: ' + type);
  assert.ok(fs.existsSync(path.join(root, 'assets/r31-document-' + type + '.png')), 'Whole-page document preview archive retained: ' + type);
}

console.log(JSON.stringify({ passed: true, categories: categories.length, products: products.length, htmlPages: files.length, specificationDownloads: products.length }));
