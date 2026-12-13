// Modul Bandingkan 2 Negara — Searchable Picker & Dynamic Presets
import { flagImageUrl, formatNumber, escapeHtml } from './utils.js';

function extractText(item) {
  if (!item) return '';
  if (typeof item === 'string') return item;
  if (typeof item === 'object') {
    return item.name || item.nativeName || item.label || item.title || item.code || '';
  }
  return String(item);
}

function formatLanguages(languages) {
  if (!languages) return '-';
  if (typeof languages === 'string') return languages || '-';
  if (Array.isArray(languages)) {
    return languages.map(extractText).filter(Boolean).join(', ') || '-';
  }
  if (typeof languages === 'object') {
    const vals = Object.entries(languages)
      .map(([k, v]) => extractText(v) || k)
      .filter(Boolean);
    return vals.join(', ') || '-';
  }
  return '-';
}

function formatCurrencies(currencies) {
  if (!currencies) return '-';
  if (typeof currencies === 'string') return currencies || '-';
  if (Array.isArray(currencies)) {
    return currencies
      .map((c) => {
        if (typeof c === 'string') return c;
        const name = extractText(c);
        return name ? `${name}${c.symbol ? ` (${c.symbol})` : ''}` : '';
      })
      .filter(Boolean)
      .join(', ') || '-';
  }
  if (typeof currencies === 'object') {
    return Object.entries(currencies)
      .map(([code, info]) => {
        if (!info || typeof info !== 'object') return `${code}: ${info}`;
        const name = extractText(info) || code;
        return `${name}${info.symbol ? ` (${info.symbol})` : ''}`;
      })
      .filter(Boolean)
      .join(', ') || '-';
  }
  return '-';
}

function getStats(country) {
  const pop = Number(country?.population) || 0;
  const rawArea = country?.area ?? country?.areaKm2 ?? country?.landArea ?? country?.size ?? 0;
  const area = Number(rawArea) || 0;
  const density = area > 0 ? Math.round(pop / area) : 0;
  const borders = Array.isArray(country?.borders) ? country.borders.length : 0;
  return { pop, area, density, borders };
}

export function matchCountry(countries, codes = [], names = []) {
  if (!Array.isArray(countries) || countries.length === 0) return null;
  const upperCodes = codes.map((c) => c.toUpperCase());
  const lowerNames = names.map((n) => n.toLowerCase());

  // 1. Cocokkan kode ISO (alpha3 / alpha2 / detailKey)
  const byCode = countries.find((c) => {
    const a3 = (c.alpha3 || '').toUpperCase();
    const a2 = (c.alpha2 || '').toUpperCase();
    const dk = (c.detailKey || '').toUpperCase();
    return upperCodes.includes(a3) || upperCodes.includes(a2) || upperCodes.includes(dk);
  });
  if (byCode) return byCode;

  // 2. Cocokkan nama persis (case-insensitive)
  const byExactName = countries.find((c) =>
    lowerNames.includes((c.name || '').toLowerCase()),
  );
  if (byExactName) return byExactName;

  // 3. Cocokkan sebagian nama
  return (
    countries.find((c) => {
      const n = (c.name || '').toLowerCase();
      return lowerNames.some((target) => n.includes(target));
    }) || null
  );
}

function buildDynamicPresets(countries) {
  const candidates = [
    {
      label: '🇮🇩 Indonesia vs 🇲🇾 Malaysia',
      a: { codes: ['IDN', 'ID'], names: ['Indonesia'] },
      b: { codes: ['MYS', 'MY'], names: ['Malaysia'] },
    },
    {
      label: '🇯🇵 Jepang vs 🇰🇷 Korea Selatan',
      a: { codes: ['JPN', 'JP'], names: ['Japan', 'Jepang'] },
      b: { codes: ['KOR', 'KR'], names: ['South Korea', 'Korea, Republic of', 'Republic of Korea'] },
    },
    {
      label: '🇸🇬 Singapura vs 🇮🇩 Indonesia',
      a: { codes: ['SGP', 'SG'], names: ['Singapore', 'Singapura'] },
      b: { codes: ['IDN', 'ID'], names: ['Indonesia'] },
    },
    {
      label: '🇺🇸 Amerika Serikat vs 🇨🇳 Tiongkok',
      a: { codes: ['USA', 'US'], names: ['United States', 'United States of America'] },
      b: { codes: ['CHN', 'CN'], names: ['China', 'Tiongkok'] },
    },
  ];

  const valid = [];
  for (const item of candidates) {
    const foundA = matchCountry(countries, item.a.codes, item.a.names);
    const foundB = matchCountry(countries, item.b.codes, item.b.names);
    if (foundA && foundB && foundA !== foundB) {
      valid.push({
        label: item.label,
        keyA: foundA.detailKey || foundA.alpha3 || foundA.name,
        keyB: foundB.detailKey || foundB.alpha3 || foundB.name,
      });
    }
  }

  // Fallback otomatis jika berjalan di mode demo (?demo=1) dengan 10 negara terbatas
  if (valid.length === 0 && countries.length >= 2) {
    for (let i = 0; i + 1 < Math.min(countries.length, 8); i += 2) {
      const cA = countries[i];
      const cB = countries[i + 1];
      valid.push({
        label: `${cA.emoji || '🏳️'} ${cA.name} vs ${cB.emoji || '🏳️'} ${cB.name}`,
        keyA: cA.detailKey || cA.alpha3 || cA.name,
        keyB: cB.detailKey || cB.alpha3 || cB.name,
      });
    }
  }

  return valid;
}

function renderPickerBox(slot, countries, selectedCountry, selectedKey, accentClass, titleLabel) {
  const flagSrc = selectedCountry ? flagImageUrl(selectedCountry) : '';
  const triggerFlag = selectedCountry
    ? flagSrc
      ? `<img src="${escapeHtml(flagSrc)}" alt="" class="cmp-picker-flag">`
      : `<span class="cmp-picker-emoji">${escapeHtml(selectedCountry.emoji || '🏳️')}</span>`
    : `<span class="cmp-picker-dot ${accentClass}"></span>`;

  const triggerName = selectedCountry ? selectedCountry.name : `Pilih ${titleLabel}...`;
  const triggerSub = selectedCountry
    ? `${selectedCountry.region || 'Dunia'}${selectedCountry.capital ? ` · ${selectedCountry.capital}` : ''}`
    : 'Klik untuk mencari atau memilih negara';

  const itemsHtml = countries
    .map((c) => {
      const key = c.detailKey || c.alpha3 || c.name;
      const isSelected = key === selectedKey;
      const itemFlag = flagImageUrl(c);
      const thumb = itemFlag
        ? `<img src="${escapeHtml(itemFlag)}" alt="" class="cmp-opt-flag" loading="lazy">`
        : `<span class="cmp-opt-emoji">${escapeHtml(c.emoji || '🏳️')}</span>`;

      return `
        <button
          type="button"
          class="cmp-opt-item ${isSelected ? 'is-selected' : ''}"
          data-slot="${slot}"
          data-key="${escapeHtml(key)}"
          data-search="${escapeHtml(`${c.name} ${c.alpha3 || ''} ${c.region || ''} ${c.capital || ''}`.toLowerCase())}"
        >
          ${thumb}
          <span class="cmp-opt-info">
            <strong>${escapeHtml(c.name)}</strong>
            <small>${escapeHtml(c.region || '-')}${c.capital ? ` · ${escapeHtml(c.capital)}` : ''}</small>
          </span>
          ${isSelected ? '<span class="cmp-opt-check">✓</span>' : ''}
        </button>
      `;
    })
    .join('');

  return `
    <div class="cmp-picker" data-picker-slot="${slot}">
      <div class="cmp-picker-caption">
        <span class="cmp-swatch ${accentClass}"></span> ${escapeHtml(titleLabel)}
      </div>

      <button type="button" class="cmp-picker-trigger ${selectedCountry ? 'has-value' : ''}" data-trigger-slot="${slot}" aria-expanded="false">
        ${triggerFlag}
        <span class="cmp-picker-text">
          <strong>${escapeHtml(triggerName)}</strong>
          <small>${escapeHtml(triggerSub)}</small>
        </span>
        <span class="cmp-picker-chevron">▾</span>
      </button>

      <div class="cmp-picker-menu" id="cmp-menu-${slot}" hidden>
        <div class="cmp-picker-search-wrap">
          <span>🔍</span>
          <input
            type="search"
            class="cmp-picker-search"
            data-search-slot="${slot}"
            placeholder="Ketik nama negara atau ibu kota..."
            autocomplete="off"
          >
        </div>
        <div class="cmp-picker-list" data-list-slot="${slot}">
          ${itemsHtml}
        </div>
      </div>
    </div>
  `;
}

function renderEmptySlot(label) {
  return `
    <div class="cmp-card cmp-card--empty">
      <div class="cmp-empty-emoji">🗺️</div>
      <p class="cmp-empty-text">Pilih <strong>${escapeHtml(label)}</strong> pada kotak di atas untuk melihat perbandingan.</p>
    </div>
  `;
}

function renderCountryColumn(country, slotLabel, otherCountry) {
  if (!country) return renderEmptySlot(slotLabel);

  const flagSrc = flagImageUrl(country);
  const flagView = flagSrc
    ? `<img src="${escapeHtml(flagSrc)}" alt="Bendera ${escapeHtml(country.name)}" class="cmp-flag">`
    : `<div class="cmp-flag cmp-flag--emoji">${escapeHtml(country.emoji || '🏳️')}</div>`;

  const s = getStats(country);
  const o = otherCountry ? getStats(otherCountry) : null;

  const popBigger = o && s.pop > o.pop;
  const areaBigger = o && s.area > 0 && o.area > 0 && s.area > o.area;
  const densBigger = o && s.density > 0 && o.density > 0 && s.density > o.density;

  const detailKey = encodeURIComponent(country.detailKey || country.alpha3 || country.name);

  return `
    <article class="cmp-card">
      <div class="cmp-card-header">
        ${flagView}
        <div class="cmp-card-title">
          <div class="cmp-meta-line">
            <span class="cmp-tag">${escapeHtml(country.region || 'Dunia')}</span>
            ${country.alpha3 ? `<span class="cmp-code">${escapeHtml(country.alpha3)}</span>` : ''}
          </div>
          <h3>${escapeHtml(country.name)}</h3>
          ${country.officialName && country.officialName !== country.name
            ? `<p class="cmp-official">${escapeHtml(country.officialName)}</p>`
            : ''}
        </div>
      </div>

      <dl class="cmp-dl">
        <div class="cmp-dl-row ${popBigger ? 'is-higher' : ''}">
          <dt>Populasi</dt>
          <dd>${formatNumber(s.pop)} jiwa ${popBigger ? '<span class="cmp-dot" title="Lebih tinggi">●</span>' : ''}</dd>
        </div>
        <div class="cmp-dl-row ${areaBigger ? 'is-higher' : ''}">
          <dt>Luas Wilayah</dt>
          <dd>${s.area > 0 ? `${formatNumber(s.area)} km²` : 'Tidak tersedia'} ${areaBigger ? '<span class="cmp-dot" title="Lebih luas">●</span>' : ''}</dd>
        </div>
        <div class="cmp-dl-row ${densBigger ? 'is-higher' : ''}">
          <dt>Kepadatan</dt>
          <dd>${s.density > 0 ? `${formatNumber(s.density)} jiwa/km²` : 'Tidak tersedia'} ${densBigger ? '<span class="cmp-dot" title="Lebih padat">●</span>' : ''}</dd>
        </div>
        <div class="cmp-dl-row">
          <dt>Ibu Kota</dt>
          <dd>${escapeHtml(country.capital || '-')}</dd>
        </div>
        <div class="cmp-dl-row">
          <dt>Subregion</dt>
          <dd>${escapeHtml(country.subregion || '-')}</dd>
        </div>
        <div class="cmp-dl-row">
          <dt>Perbatasan</dt>
          <dd>${s.borders} negara</dd>
        </div>
        <div class="cmp-dl-row">
          <dt>Bahasa</dt>
          <dd>${escapeHtml(formatLanguages(country.languages))}</dd>
        </div>
        <div class="cmp-dl-row">
          <dt>Mata Uang</dt>
          <dd>${escapeHtml(formatCurrencies(country.currencies))}</dd>
        </div>
      </dl>

      <a href="#/detail/${detailKey}" class="cmp-detail-link">Lihat halaman detail →</a>
    </article>
  `;
}

function renderRatioBar(title, valA, valB, unit, nameA, nameB) {
  if (valA <= 0 && valB <= 0) return '';

  const total = valA + valB;
  const pctA = total > 0 ? Math.max(8, Math.min(92, Math.round((valA / total) * 100))) : 50;
  const pctB = 100 - pctA;

  const ratio = valA > 0 && valB > 0
    ? (Math.max(valA, valB) / Math.min(valA, valB)).toFixed(1)
    : null;

  let note = 'Sama besar';
  if (valA > valB) {
    note = ratio && Number(ratio) >= 1.2
      ? `${nameA} ${ratio}× lebih besar`
      : `${nameA} unggul +${formatNumber(valA - valB)} ${unit}`;
  } else if (valB > valA) {
    note = ratio && Number(ratio) >= 1.2
      ? `${nameB} ${ratio}× lebih besar`
      : `${nameB} unggul +${formatNumber(valB - valA)} ${unit}`;
  }

  return `
    <div class="cmp-meter">
      <div class="cmp-meter-top">
        <span class="cmp-meter-label">${escapeHtml(title)}</span>
        <span class="cmp-meter-note">${escapeHtml(note)}</span>
      </div>
      <div class="cmp-meter-track">
        <div class="cmp-meter-a" style="width: ${pctA}%"></div>
        <div class="cmp-meter-b" style="width: ${pctB}%"></div>
      </div>
      <div class="cmp-meter-sub">
        <span>${escapeHtml(nameA)}: <strong>${formatNumber(valA)}</strong> ${unit} (${pctA}%)</span>
        <span>${escapeHtml(nameB)}: <strong>${formatNumber(valB)}</strong> ${unit} (${pctB}%)</span>
      </div>
    </div>
  `;
}

function renderComparisonSummary(countryA, countryB) {
  if (!countryA || !countryB) return '';

  const a = getStats(countryA);
  const b = getStats(countryB);

  const bars = [
    renderRatioBar('Populasi Penduduk', a.pop, b.pop, 'jiwa', countryA.name, countryB.name),
    renderRatioBar('Luas Wilayah', a.area, b.area, 'km²', countryA.name, countryB.name),
    renderRatioBar('Kepadatan Penduduk', a.density, b.density, 'jiwa/km²', countryA.name, countryB.name),
  ].filter(Boolean).join('');

  if (!bars) return '';

  return `
    <section class="cmp-summary">
      <div class="cmp-summary-head">
        <h3>Ringkasan Selisih & Proporsi</h3>
        <span class="cmp-legend">
          <i class="dot-a"></i> ${escapeHtml(countryA.name)}
          <i class="dot-b"></i> ${escapeHtml(countryB.name)}
        </span>
      </div>

      <div class="cmp-meters">
        ${bars}
      </div>
    </section>
  `;
}

export function compareHtml(countries = [], countryA = null, countryB = null, selectedKeyA = '', selectedKeyB = '') {
  const sorted = [...countries].sort((a, b) => (a.name || '').localeCompare(b.name || '', 'id'));
  const presets = buildDynamicPresets(sorted);

  const presetsHtml = presets.length > 0
    ? `
      <div class="cmp-presets">
        <span>Coba cepat:</span>
        ${presets
          .map(
            (p) =>
              `<button type="button" class="cmp-chip-btn" data-key-a="${escapeHtml(p.keyA)}" data-key-b="${escapeHtml(p.keyB)}">${escapeHtml(p.label)}</button>`,
          )
          .join('')}
      </div>
    `
    : '';

  return `
    <div class="cmp-container">
      <div class="cmp-header">
        <div>
          <a href="#/daftar" id="compare-back-btn" class="cmp-back">← Kembali ke Daftar Negara</a>
          <h2 class="cmp-title">Bandingkan 2 Negara</h2>
          <p class="cmp-subtitle">Pilih dua negara untuk membandingkan populasi, luas wilayah, kepadatan, dan profilnya secara langsung.</p>
        </div>

        <div class="cmp-quick-actions">
          <button type="button" id="compare-random-btn" class="cmp-btn">🎲 Acak Negara</button>
          <button type="button" id="compare-reset-btn" class="cmp-btn cmp-btn--muted">Reset</button>
        </div>
      </div>

      ${presetsHtml}

      <div class="cmp-controls">
        ${renderPickerBox('A', sorted, countryA, selectedKeyA, 'is-a', 'Negara 1')}

        <button type="button" id="compare-swap-btn" class="cmp-swap" title="Tukar posisi negara" aria-label="Tukar posisi negara">⇄</button>

        ${renderPickerBox('B', sorted, countryB, selectedKeyB, 'is-b', 'Negara 2')}
      </div>

      <div class="cmp-grid">
        ${renderCountryColumn(countryA, 'Negara 1', countryB)}
        ${renderCountryColumn(countryB, 'Negara 2', countryA)}
      </div>

      ${renderComparisonSummary(countryA, countryB)}
    </div>
  `;
}