/* Pure client-side commercial solar & BESS preliminary sizing estimator.
   Zero external APIs; maps transparent engineering estimates to real reviewed catalogue models. */
(() => {
  'use strict';
  const form = document.getElementById('sizing-form');
  if (!form) return;

  const $ = id => document.getElementById(id);
  const appEl = $('calc-application');
  const loadEl = $('calc-load');
  const hoursEl = $('calc-hours');
  const phaseEl = $('calc-phase');
  const solarEl = $('calc-solar');
  const sunEl = $('calc-sun');
  const sunWrap = $('calc-sun-wrap');
  const countryEl = $('calc-country');

  const outKwh = $('out-kwh');
  const outKw = $('out-kw');
  const outPv = $('out-pv');
  const outNote = $('out-architecture-note');
  const outMatches = $('out-matches');
  const outWa = $('out-wa-link');
  const copyBtn = $('out-copy-brief');
  const copyStatus = $('out-copy-status');

  const clamp = (v, min, max, fallback) => {
    const n = Number(v);
    if (!Number.isFinite(n)) return fallback;
    return Math.min(max, Math.max(min, n));
  };

  let lastBrief = '';

  function selectMatches({ kwh, kw, pvKw, phase, includeSolar }) {
    const matches = [];
    let note = '';

    // 1. Storage recommendation strictly respecting physical equipment boundaries
    if (kwh >= 1200) {
      const containers = Math.max(1, Math.ceil(kwh / 3730));
      note = `At ~${kwh.toLocaleString()} kWh, utility/large-industrial containerized DC battery storage is appropriate. Note: a battery container stores DC energy and requires separately engineered external PCS, transformer and switchgear.`;
      matches.push({
        name: '3.73 MWh Liquid-Cooled Battery Container',
        detail: `Ref: Corey-L3.7-1500 · Est. ${containers} × 20 ft DC container${containers > 1 ? 's' : ''} (external PCS specified separately)`,
        href: '../products/details/storage-container-3700kwh.html'
      });
    } else if (kwh >= 110) {
      const cabinets215 = Math.max(1, Math.ceil(kwh / 215));
      const cabinets261 = Math.max(1, Math.ceil(kwh / 261));
      note = `For ~${kwh.toLocaleString()} kWh and ~${kw} kW commercial demand, C&I battery energy storage cabinets (215–261 kWh per unit) offer modular outdoor deployment. Confirm whether air-cooled or fully liquid-cooled thermal management suits your ambient climate.`;
      matches.push({
        name: '100 kW / 215 kWh Liquid-Cooled Storage Cabinet',
        detail: `Ref: HCESS1-100-215 · Approx. ${cabinets215} cabinet${cabinets215 > 1 ? 's' : ''} · Battery, BMS, PCS & EMS`,
        href: '../products/details/storage-liquid-215kwh.html'
      });
      matches.push({
        name: '125 kW / 261 kWh Fully Liquid-Cooled Storage Cabinet',
        detail: `Ref: HESS-261-2h · Approx. ${cabinets261} cabinet${cabinets261 > 1 ? 's' : ''} · IP55 · Battery + PCS liquid cooling`,
        href: '../products/details/storage-liquid-261kwh.html'
      });
    } else if (kwh >= 18) {
      const stacks40 = Math.max(1, Math.ceil(kwh / 40.96));
      note = `At ~${kwh} kWh (${phase === 'three-phase' ? 'three-phase' : 'single-phase'}), high-voltage stacked LFP battery modules paired with a compatible hybrid inverter provide lower DC currents than 48 V banks. Remember: standalone battery modules are DC-only and require a matched hybrid inverter.`;
      matches.push({
        name: kwh <= 24 ? '20.48 kWh High-Voltage Stacked Battery' : kwh <= 34 ? '30.72 kWh High-Voltage Stacked Battery' : '40.96 kWh High-Voltage Stacked Battery',
        detail: kwh <= 24 ? 'Ref: ES-20KHS · 204.8 V DC · IP65 DC battery module' : kwh <= 34 ? 'Ref: ES-30KHS · 307.2 V DC · IP65 DC battery module' : `Ref: ES-40KHS · 409.6 V DC · Approx. ${stacks40} stack${stacks40 > 1 ? 's' : ''} · IP65 DC battery module`,
        href: kwh <= 24 ? '../products/details/storage-hv-stacked-20kwh.html' : kwh <= 34 ? '../products/details/storage-hv-stacked-30kwh.html' : '../products/details/storage-hv-stacked-40kwh.html'
      });
    } else {
      const packs10 = Math.max(1, Math.ceil(kwh / 10.24));
      note = `At ~${kwh} kWh, modular 51.2 V LFP wall or rack battery modules paired with a low-voltage hybrid or off-grid inverter keep installation straightforward. Standalone battery modules require a separately matched inverter.`;
      matches.push({
        name: kwh <= 6 ? '5.12 kWh Wall-Mounted LFP Battery' : '51.2 V / 10.24 kWh Rack-Mounted LFP Battery',
        detail: kwh <= 6 ? 'Ref: PNG-E51100-LV · 51.2 V / 100 Ah DC module' : `Ref: LR51.2-200 · Approx. ${packs10} × 10.24 kWh rack module${packs10 > 1 ? 's' : ''}`,
        href: kwh <= 6 ? '../products/details/storage-wall-5kwh.html' : '../products/details/storage-rack-51v-200.html'
      });
    }

    // 2. Inverter recommendation (when standalone batteries or PV conversion is needed)
    if (kwh < 110 || includeSolar) {
      if (phase === 'single-phase' && kw <= 10) {
        const use6 = kw <= 6.5;
        matches.push({
          name: use6 ? '6 kW Single-Phase Hybrid Inverter' : '8.8 kW Off-Grid Solar Inverter',
          detail: use6 ? 'Ref: SUN-6K-SG04LP1-EU · 48 V LV single-phase hybrid' : 'Ref: SUN-8.8K-OG03LP1-EU-AM2 · Single-phase off-grid',
          href: use6 ? '../products/details/inverter-single-hybrid-6kw.html' : '../products/details/inverter-off-grid-8-8kw.html'
        });
      } else if (kw <= 15) {
        matches.push({
          name: '12 kW Three-Phase Hybrid Inverter',
          detail: 'Ref: SUN-12K-SG05LP3-EU-SM2 · Three-phase LV hybrid',
          href: '../products/details/inverter-three-hybrid-12kw.html'
        });
      } else if (kw <= 65) {
        const use30 = kw <= 32;
        matches.push({
          name: use30 ? '30 kW High-Voltage Hybrid Inverter' : '50 kW High-Voltage Hybrid Inverter',
          detail: use30 ? 'Ref: SUN-30K-SG01HP3-EU-BM3 · Three-phase commercial HV hybrid' : 'Ref: SUN-50K-SG01HP3-EU-BM4 · Three-phase commercial HV hybrid',
          href: use30 ? '../products/details/inverter-commercial-hybrid-30kw.html' : '../products/details/inverter-commercial-hybrid-50kw.html'
        });
      } else if (includeSolar) {
        matches.push({
          name: '100 kW Industrial String Inverter',
          detail: 'Ref: SUN-100K-G03 · Grid-tied PV conversion for commercial/industrial arrays',
          href: '../products/details/inverter-grid-string-100kw.html'
        });
      }
    }

    // 3. Solar PV module recommendation if solar enabled
    if (includeSolar && pvKw > 0) {
      if (pvKw >= 30) {
        const count580 = Math.ceil((pvKw * 1000) / 580);
        matches.push({
          name: '580 W Bifacial N-Type Solar Module',
          detail: `Ref: JKM580N-72HL4-BDV · Approx. ${count580} modules for ~${pvKw} kWp`,
          href: '../products/details/solar-bifacial-580w.html'
        });
      } else {
        const count460 = Math.ceil((pvKw * 1000) / 460);
        matches.push({
          name: '460 W Black-Frame N-Type Module',
          detail: `Ref: TSM-460NEG9R.28 · Approx. ${count460} modules for ~${pvKw} kWp`,
          href: '../products/details/solar-black-frame-460w.html'
        });
      }
    }

    return { note, matches };
  }

  function calculate() {
    const application = appEl.value;
    const loadKw = clamp(loadEl.value, 1, 5000, 50);
    const hours = clamp(hoursEl.value, 1, 24, 3.5);
    const phase = phaseEl.value;
    const includeSolar = solarEl.value === 'yes';
    const sunHours = clamp(sunEl.value, 2, 7.5, 4.5);
    const country = (countryEl.value || '').trim();

    sunWrap.hidden = !includeSolar;

    // Transparent preliminary engineering formulas:
    // Nominal kWh = (Load kW * Hours) / (0.90 DOD * 0.90 conversion efficiency)
    const nominalKwh = Math.ceil((loadKw * hours) / (0.9 * 0.9));
    // Recommended Inverter / PCS kW = Load kW * 1.25 headroom
    const recKw = Math.ceil(loadKw * 1.25);
    // Optional PV array kWp = Nominal kWh / (PSH * 0.78 performance ratio)
    const pvKw = includeSolar ? Math.ceil(nominalKwh / (sunHours * 0.78)) : 0;

    outKwh.textContent = nominalKwh >= 1000
      ? `${(nominalKwh / 1000).toFixed(2)} MWh`
      : `${nominalKwh.toLocaleString()} kWh`;
    outKw.textContent = `${recKw.toLocaleString()} kW`;
    outPv.textContent = includeSolar ? `${pvKw.toLocaleString()} kWp` : 'Not selected';

    const { note, matches } = selectMatches({ kwh: nominalKwh, kw: recKw, pvKw, phase, includeSolar });
    outNote.textContent = note;

    outMatches.replaceChildren();
    for (const m of matches) {
      const row = document.createElement('div');
      row.className = 'sizing-match';
      const left = document.createElement('div');
      const strong = document.createElement('strong');
      strong.textContent = m.name;
      const span = document.createElement('span');
      span.textContent = m.detail;
      left.append(strong, span);
      const link = document.createElement('a');
      link.href = m.href;
      link.textContent = 'View specs ↗';
      row.append(left, link);
      outMatches.append(row);
    }

    const parts = [
      `Hello Shandong Lantian, I used your online sizing calculator and would like a project quotation.`,
      `Application: ${application}`,
      country ? `Country/Region: ${country}` : null,
      `Critical load: ${loadKw} kW for ${hours} h (${phase === 'three-phase' ? 'Three-phase 400V' : 'Single-phase 230V'})`,
      `Estimated storage: ${outKwh.textContent} | Inverter/PCS: ${outKw.textContent}${includeSolar ? ` | Solar PV: ${outPv.textContent} (${sunHours} PSH)` : ' | Solar PV: No'}`,
      `Shortlisted refs: ${matches.map(m => m.name).join(', ')}`
    ].filter(Boolean);

    lastBrief = parts.join('\n');
    outWa.href = `https://wa.me/8615224220207?text=${encodeURIComponent(parts.join(' | '))}`;
  }

  form.addEventListener('input', calculate);
  form.addEventListener('change', calculate);
  form.addEventListener('submit', e => { e.preventDefault(); calculate(); });

  copyBtn?.addEventListener('click', async () => {
    try {
      if (navigator.clipboard && window.isSecureContext) await navigator.clipboard.writeText(lastBrief);
      else {
        const ta = document.createElement('textarea');
        ta.value = lastBrief;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.append(ta);
        ta.select();
        document.execCommand('copy');
        ta.remove();
      }
      if (copyStatus) copyStatus.textContent = 'Sizing brief copied to clipboard.';
    } catch {
      if (copyStatus) copyStatus.textContent = 'Please select and copy the brief or click WhatsApp directly.';
    }
  });

  calculate();
})();
