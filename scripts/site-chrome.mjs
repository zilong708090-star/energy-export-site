// Shared site navigation header and practical multi-column footer.
// Used by scripts/build-catalog.mjs and scripts/sync-resource-chrome.mjs
// so every page shares consistent crawlable navigation, zero orphan pages,
// and direct WhatsApp + QR/copy conversion controls.

export const WHATSAPP_NUMBER = '+86 152 2422 0207';
export const WHATSAPP_PLAIN = '8615224220207';

export const waUrl = (message) =>
  `https://wa.me/${WHATSAPP_PLAIN}?text=${encodeURIComponent(message)}`;

export const WHATSAPP_ICON =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a9.5 9.5 0 0 0-8.2 14.3L2.5 21l4.8-1.3A9.5 9.5 0 1 0 12 2Zm0 17.2a7.7 7.7 0 0 1-3.9-1.1l-.3-.2-2.8.8.8-2.7-.2-.3A7.7 7.7 0 1 1 12 19.2Zm4.2-5.7c-.2-.1-1.4-.7-1.6-.8-.2-.1-.4-.1-.5.1l-.7.9c-.1.2-.3.2-.5.1-1.4-.7-2.4-1.6-3.1-2.9-.2-.3.2-.4.5-1 .1-.2 0-.4 0-.5l-.7-1.7c-.2-.5-.4-.4-.5-.4h-.5c-.2 0-.5.1-.7.3-.2.3-.9.9-.9 2.1s.9 2.4 1 2.6c.1.2 1.8 2.8 4.5 3.9 1.7.7 2.7.8 3.6.7.6-.1 1.4-.6 1.6-1.1.2-.5.2-1 .2-1.1-.1-.2-.3-.2-.5-.3Z"/></svg>';

export function renderHeader(base, {
  homeHref = `${base}index.html`,
  waMessage = 'Hello Shandong Lantian, I would like to request a quotation for energy equipment.',
  active = '',
  topline = '<span>COMMERCIAL STORAGE · INVERTERS · SOLAR PV · WIND</span><i></i><span>50 REVIEWED CONFIGURATIONS</span><i></i><span>DIRECT B2B EXPORT QUOTATIONS ON WHATSAPP</span><i></i><span>COMMERCIAL STORAGE · INVERTERS · SOLAR PV · WIND</span><i></i><span>50 REVIEWED CONFIGURATIONS</span>'
} = {}) {
  const navItems = [
    { key: 'storage', label: 'Storage', href: `${base}products/energy-storage.html` },
    { key: 'inverters', label: 'Inverters', href: `${base}products/inverters.html` },
    { key: 'solar', label: 'Solar PV', href: `${base}products/solar-modules.html` },
    { key: 'wind', label: 'Wind', href: `${base}products/wind-turbines.html` },
    { key: 'calculator', label: 'Sizing Tool', href: `${base}resources/sizing-calculator.html` },
    { key: 'guides', label: 'Guides', href: `${base}resources/index.html` }
  ];
  const links = navItems
    .map(item => `<a href="${item.href}"${active === item.key ? ' aria-current="page"' : ''}>${item.label}</a>`)
    .join('');

  return `<a class="skip-link" href="#main">Skip to content</a>
  <div class="topline" aria-hidden="true"><div class="topline__track">${topline}</div></div>
  <header class="site-header site-header--nav">
    <div class="shell nav-wrap">
      <a class="brand" href="${homeHref}" aria-label="Shandong Lantian Home">
        <span class="brand__descriptor"><strong>Shandong Lantian</strong><small>Energy Technology Co., Ltd.</small></span>
      </a>
      <nav class="site-nav" id="primary-nav" aria-label="Primary navigation">
        ${links}
        <a class="site-nav__mobile-wa" href="${waUrl(waMessage)}" target="_blank" rel="noopener" data-wa-slot="mobile_menu">WhatsApp Quote (${WHATSAPP_NUMBER}) ↗</a>
      </nav>
      <div class="header-actions">
        <a class="button button--small button--bright nav-cta" href="${waUrl(waMessage)}" target="_blank" rel="noopener" data-wa-slot="header">WhatsApp Quote</a>
        <button class="nav-toggle" type="button" aria-expanded="false" aria-controls="primary-nav" aria-label="Open navigation"><span></span><span></span></button>
      </div>
    </div>
  </header>`;
}

export function renderFooter(base, {
  waMessage = 'Hello Shandong Lantian, I would like to discuss an energy equipment quotation.',
  includeFloat = true,
  floatMessage = 'Hello Shandong Lantian, I would like to discuss a product or energy project.'
} = {}) {
  const floatHtml = includeFloat
    ? `\n  <a class="whatsapp-float whatsapp-float--labelled" href="${waUrl(floatMessage)}" target="_blank" rel="noopener" aria-label="Chat on WhatsApp" data-wa-slot="floating">${WHATSAPP_ICON}<span class="whatsapp-float__label">Chat on WhatsApp</span></a>`
    : '';

  return `<footer class="footer site-footer" id="footer">
    <div class="shell">
      <div class="site-footer__grid">
        <div class="site-footer__brand">
          <div class="brand brand--footer">
            <span class="brand__descriptor"><strong>Shandong Lantian</strong><small>Energy Technology Co., Ltd.</small></span>
          </div>
          <p class="site-footer__summary">Commercial &amp; industrial battery storage cabinets, LFP battery modules, inverters, solar PV modules and wind turbines configured for global export projects.</p>
          <div class="site-footer__wa-box">
            <a class="button button--small button--bright" href="${waUrl(waMessage)}" target="_blank" rel="noopener" data-wa-slot="footer">Chat on WhatsApp ↗</a>
            <button class="button button--small button--ghost-light" type="button" data-copy-wa="${WHATSAPP_NUMBER}" aria-label="Copy WhatsApp number ${WHATSAPP_NUMBER}">Copy ${WHATSAPP_NUMBER}</button>
            <button class="button button--small button--ghost-light" type="button" data-wa-qr-open aria-label="Open WhatsApp QR code">Scan QR</button>
          </div>
          <p class="copy-feedback" data-copy-status role="status" aria-live="polite"></p>
        </div>
        <nav class="site-footer__col" aria-label="Equipment directories">
          <h3>Equipment</h3>
          <ul>
            <li><a href="${base}products/index.html">Complete Catalogue (50)</a></li>
            <li><a href="${base}products/energy-storage.html">Energy Storage Cabinets</a></li>
            <li><a href="${base}products/battery-modules.html">LFP Battery Modules</a></li>
            <li><a href="${base}products/containerized-storage.html">Containerized Battery Storage</a></li>
            <li><a href="${base}products/inverters.html">Hybrid &amp; String Inverters</a></li>
            <li><a href="${base}products/solar-modules.html">Solar PV Modules</a></li>
            <li><a href="${base}products/wind-turbines.html">Wind Turbines</a></li>
          </ul>
        </nav>
        <nav class="site-footer__col" aria-label="Planning guides and tools">
          <h3>Sizing &amp; Guides</h3>
          <ul>
            <li><a href="${base}resources/sizing-calculator.html">System Sizing Calculator</a></li>
            <li><a href="${base}resources/index.html">All Buyer Guides</a></li>
            <li><a href="${base}resources/air-cooled-vs-liquid-cooled-bess.html">Air vs Liquid-Cooled 215 kWh BESS</a></li>
            <li><a href="${base}resources/lv-vs-hv-lithium-battery-modules.html">48V LV vs High-Voltage Batteries</a></li>
            <li><a href="${base}resources/microinverters-vs-string-inverters.html">Microinverters vs String Inverters</a></li>
            <li><a href="${base}resources/complete-solar-storage-system.html">Complete Solar + Storage Sizing</a></li>
          </ul>
        </nav>
        <nav class="site-footer__col" aria-label="Procurement and legal">
          <h3>Reference &amp; Policy</h3>
          <ul>
            <li><a href="${base}resources/storage-planning.html">Storage Planning Guide</a></li>
            <li><a href="${base}resources/hybrid-power.html">Hybrid &amp; Off-Grid Guide</a></li>
            <li><a href="${base}resources/project-checklist.html">Export Project Checklist</a></li>
            <li><a href="${base}resources/catalog-reference.html">Technical Source Register</a></li>
            <li><a href="${base}resources/privacy.html">Analytics &amp; Privacy Notice</a></li>
          </ul>
        </nav>
      </div>
      <div class="site-footer__bottom">
        <p>Shandong Lantian Energy Technology Co., Ltd. · Direct WhatsApp ${WHATSAPP_NUMBER}</p>
        <p>Published specifications are reviewed supplier-reference data. Final configuration, certifications, availability and commercial terms are confirmed at quotation.</p>
      </div>
    </div>
  </footer>${floatHtml}`;
}
