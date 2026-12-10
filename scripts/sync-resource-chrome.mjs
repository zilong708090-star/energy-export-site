import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderHeader, renderFooter } from './site-chrome.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const resourcesDir = path.join(root, 'resources');
const version = '40.1';

const files = fs.readdirSync(resourcesDir)
  .filter(name => name.endsWith('.html') && name !== 'catalog-reference.html')
  .sort();

let updated = 0;
for (const name of files) {
  const filePath = path.join(resourcesDir, name);
  const original = fs.readFileSync(filePath, 'utf8');
  const active = name === 'sizing-calculator.html' ? 'calculator' : 'guides';
  const headerHtml = `  <!-- site-header:start -->\n  ${renderHeader('../', { active })}\n  <!-- site-header:end -->`;
  const footerHtml = `  <!-- site-footer:start -->\n  ${renderFooter('../', { includeFloat: name !== 'privacy.html' })}\n  <!-- site-footer:end -->`;

  let next = original
    .replace(/((?:styles\.css|header-solutions\.css|catalog\.css)\?v=)[\d.]+/g, `$1${version}`)
    .replace(/((?:app\.js|catalog\.js|sizing-calculator\.js)\?v=)[\d.]+/g, `$1${version}`);

  if (next.includes('<!-- site-header:start -->')) {
    next = next.replace(/<!-- site-header:start -->[\s\S]*?<!-- site-header:end -->/, headerHtml.trim());
  } else {
    next = next.replace(/<a class="skip-link"[\s\S]*?<\/header>/, headerHtml.trim());
  }

  if (next.includes('<!-- site-footer:start -->')) {
    next = next.replace(/<!-- site-footer:start -->[\s\S]*?<!-- site-footer:end -->/, footerHtml.trim());
  } else {
    next = next.replace(/<footer\b[\s\S]*?<\/footer>(?:\s*<a class="whatsapp-float[\s\S]*?<\/a>)?/, footerHtml.trim());
  }

  if (next !== original) {
    fs.writeFileSync(filePath, next);
    updated++;
  }
}

console.log(JSON.stringify({ syncedResourcePages: files.length, updated }));
