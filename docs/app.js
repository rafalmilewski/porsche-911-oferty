(() => {
  const $ = (id) => document.getElementById(id);
  const fmt = new Intl.NumberFormat('pl-PL');
  const money = (v, cur) => v == null ? '—' : `${fmt.format(v)} ${cur === 'PLN' ? 'zł' : cur === 'EUR' ? '€' : cur}`;
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const COND = { new: 'Nowy', approved: 'Porsche Approved', used: 'Używany' };
  const FILTER_IDS = ['f-market', 'f-country', 'f-source', 'f-cond', 'f-gen', 'f-body', 'f-gear', 'f-price', 'f-km', 'f-year', 'f-sort', 'f-onlynew', 'f-dups'];
  const STORE = 'p911-c4-filters';
  let data = null;

  function daysAgo(dateStr) {
    if (!dateStr) return Infinity;
    return Math.floor((Date.now() - Date.parse(dateStr + 'T00:00:00Z')) / 86400000);
  }

  function priceChange(l) {
    const h = l.priceHistory || [];
    if (h.length < 2) return null;
    const prev = h[h.length - 2].price, cur = h[h.length - 1].price;
    if (prev == null || cur == null || prev === cur) return null;
    return { prev, cur, dir: cur < prev ? 'down' : 'up', date: h[h.length - 1].date };
  }

  function readFilters() {
    const f = {};
    for (const id of FILTER_IDS) { const el = $(id); f[id] = el.type === 'checkbox' ? el.checked : el.value; }
    return f;
  }
  function saveFilters() { try { localStorage.setItem(STORE, JSON.stringify(readFilters())); } catch (e) {} }
  function loadFilters() {
    let f = null;
    try { f = JSON.parse(localStorage.getItem(STORE) || 'null'); } catch (e) {}
    if (!f) return;
    for (const id of FILTER_IDS) {
      const el = $(id); if (!el || !(id in f)) continue;
      if (el.type === 'checkbox') el.checked = !!f[id]; else el.value = f[id];
    }
  }

  function apply() {
    const f = readFilters();
    const maxP = +f['f-price'] || Infinity, maxKm = +f['f-km'] || Infinity, minY = +f['f-year'] || 0;
    let list = data.listings.filter((l) => {
      if (f['f-market'] === 'ABROAD' ? l.market === 'PL' : f['f-market'] && l.market !== f['f-market']) return false;
      if (f['f-country'] && l.country !== f['f-country']) return false;
      if (f['f-source'] && l.source !== f['f-source']) return false;
      if (f['f-cond'] === 'usedall' ? l.condition === 'new' : f['f-cond'] && l.condition !== f['f-cond']) return false;
      if (f['f-gen'] && !String(l.generation || '').startsWith(f['f-gen'])) return false;
      if (f['f-body'] && l.variant !== f['f-body']) return false;
      if (f['f-gear'] && l.gearbox !== f['f-gear']) return false;
      if ((l.pricePLN ?? 0) > maxP) return false;
      if ((l.mileage ?? 0) > maxKm) return false;
      if (minY && (l.year ?? 0) < minY) return false;
      if (f['f-onlynew'] && daysAgo(l.firstSeen) > 1) return false;
      if (l.accident === true) return false;
      if (l.body && l.body !== 'Coupe') return false;
      if (l.variant !== 'Carrera 4' && l.variant !== 'Carrera 4S') return false;
      if (!f['f-dups'] && l.duplicateOf) return false;
      return true;
    });
    const s = f['f-sort'];
    const by = {
      'new': (a, b) => (b.firstSeen || '').localeCompare(a.firstSeen || '') || (b.listedAt || '').localeCompare(a.listedAt || '') || (b.year || 0) - (a.year || 0),
      'price-asc': (a, b) => (a.pricePLN ?? 1e12) - (b.pricePLN ?? 1e12),
      'price-desc': (a, b) => (b.pricePLN ?? -1) - (a.pricePLN ?? -1),
      'km-asc': (a, b) => (a.mileage ?? 1e9) - (b.mileage ?? 1e9),
      'year-desc': (a, b) => (b.year || 0) - (a.year || 0) || (a.mileage ?? 0) - (b.mileage ?? 0),
    }[s];
    list.sort(by);
    render(list);
    saveFilters();
  }

  function card(l) {
    const badges = [];
    if (daysAgo(l.firstSeen) <= 1 && data.firstRun !== l.firstSeen) badges.push('<span class="badge new">Nowa oferta</span>');
    const pc = priceChange(l);
    if (pc) badges.push(`<span class="badge ${pc.dir}">${pc.dir === 'down' ? 'Cena ↓' : 'Cena ↑'}</span>`);
    badges.push(`<span class="badge">${esc(COND[l.condition] || '')}</span>`);
    if (l.accident) badges.push('<span class="badge flag">Po wypadku</span>');
    for (const fl of l.flags || []) badges.push(`<span class="badge flag">${esc(fl)}</span>`);
    if (l.duplicateOf) badges.push('<span class="badge">Też w Porsche Finder</span>');

    const specs = [
      l.year && `${l.year}`,
      l.generation && `gen. ${l.generation}`,
      l.mileage != null && `${fmt.format(l.mileage)} km`,
      l.firstReg && `rej. ${l.firstReg}`,
      l.variant,
      l.gearbox,
      l.powerKw && `${Math.round(l.powerKw * 1.36)} KM`,
      l.colorExt,
      l.colorInt && `wnętrze: ${l.colorInt}`,
      l.owners != null && `właściciele: ${l.owners}`,
      l.accident === false && 'bez wypadków',
      l.vat,
    ].filter(Boolean).map((x) => `<span>${esc(x)}</span>`).join('');

    const orig = l.currency !== 'PLN' ? `<span class="orig">${money(l.price, l.currency)}</span>` : '';
    const old = pc ? `<span class="old">${money(pc.prev, l.currency)}</span>` : '';
    const imp = l.importPLN ? `<span class="imp" title="Cena + akcyza 18,6% + ok. 6 000 zł opłat; szacunek">z akcyzą ~${money(Math.round(l.importPLN / 1000) * 1000, 'PLN')}</span>` : '';
    const img = l.img ? `<img src="${esc(l.img)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : '<div class="noimg">brak zdjęcia</div>';
    const place = [l.dealer, l.location].filter(Boolean).join(' · ');
    return `<article class="car">
      <a class="ph" href="${esc(l.url)}" target="_blank" rel="noopener" tabindex="-1">${img}<div class="badges">${badges.join('')}</div></a>
      <div class="body">
        <h3><a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.title)}</a></h3>
        <div class="price"><b>${money(l.pricePLN, 'PLN')}</b>${orig}${old}${imp}</div>
        <div class="specs">${specs}</div>
        <div class="where"><span class="src">${esc(l.source)}</span> · ${esc(l.countryName)}${place ? ' · ' + esc(place) : ''}<br>
          w zestawieniu od ${esc(l.firstSeen)}${l.stale ? ' · <span class="stale">źródło nie odświeżyło się dziś</span>' : ''}</div>
      </div>
    </article>`;
  }

  function render(list) {
    $('count').textContent = `Pokazano ${list.length} z ${data.listings.filter((l) => !l.accident && !l.duplicateOf && l.body === 'Coupe').length} ofert`;
    $('list').innerHTML = list.length ? list.map(card).join('') : '<p class="empty">Brak ofert spełniających filtry.</p>';
  }

  function stats() {
    const L = data.listings.filter((l) => !l.accident && !l.duplicateOf && l.body === 'Coupe');
    const pl = L.filter((l) => l.market === 'PL');
    const ab = L.filter((l) => l.market !== 'PL');
    const prices = L.map((l) => l.pricePLN).filter(Boolean).sort((a, b) => a - b);
    const fresh = L.filter((l) => daysAgo(l.firstSeen) <= 1 && data.firstRun !== l.firstSeen).length;
    const drops = L.filter((l) => priceChange(l)?.dir === 'down').length;
    const k = (v) => fmt.format(Math.round(v / 1000));
    const max = Math.max(L.length, 1);
    const dials = [
      [pl.length, 'ofert', 'w Polsce', pl.length / max],
      ...(ab.length ? [[ab.length, 'ofert', 'za granicą', ab.length / max]] : []),
      [prices.length ? k(prices[0]) : '—', 'tys. zł', 'najtaniej', 0.25],
      [prices.length ? k(prices[prices.length - 1]) : '—', 'tys. zł', 'najdrożej', 0.9],
      [fresh, 'nowych', 'od wczoraj', Math.min(fresh / max * 3, 1)],
      [drops, 'obniżek', 'cen', Math.min(drops / max * 3, 1)],
    ];
    $('stats').innerHTML = dials.map(([v, u, t, f]) =>
      `<div class="dial" style="--f:${Math.max(0.04, f).toFixed(3)}"><div class="face"><b>${v}</b><span class="u">${u}</span></div><span class="t">${t}</span></div>`).join('');
  }

  function removed() {
    const R = (data.removed || []).slice().sort((a, b) => b.removedAt.localeCompare(a.removedAt));
    $('removed-count').textContent = `(${R.length})`;
    $('removed').innerHTML = R.length ? `<div class="tbl"><table><thead><tr><th>Zniknęła</th><th>Oferta</th><th>Cena</th><th>Przebieg</th><th>Kraj</th></tr></thead><tbody>${
      R.map((r) => `<tr><td>${esc(r.removedAt)}</td><td><a href="${esc(r.url)}" target="_blank" rel="noopener">${esc(r.title)}</a></td><td>${money(r.price, r.currency)}</td><td>${r.mileage != null ? fmt.format(r.mileage) + ' km' : '—'}</td><td>${esc(r.countryName)}</td></tr>`).join('')
    }</tbody></table></div>` : '<p>Brak.</p>';
  }

  function fillSelects() {
    const countries = [...new Map(data.listings.map((l) => [l.country, l.countryName])).entries()].sort((a, b) => a[1].localeCompare(b[1], 'pl'));
    $('f-country').insertAdjacentHTML('beforeend', countries.map(([c, n]) => `<option value="${esc(c)}">${esc(n)}</option>`).join(''));
    const gens = [...new Set(data.listings.map((l) => String(l.generation || '').replace(/[?/].*$/, '')).filter(Boolean))].sort().reverse();
    $('f-gen').insertAdjacentHTML('beforeend', gens.map((g) => `<option>${esc(g)}</option>`).join(''));
  }

  function hideUseless() {
    // Ukryj filtry, które nic nie zmieniają (np. gdy wszystkie oferty są z jednego kraju i źródła).
    const uniq = (f) => new Set(data.listings.map(f)).size;
    const hide = (id, cond) => { const el = $(id); el.closest('label').hidden = cond; if (cond) { if (el.type === 'checkbox') el.checked = false; else el.value = ''; } };
    hide('f-country', uniq((l) => l.country) < 2);
    hide('f-market', uniq((l) => l.market) < 2);
    hide('f-source', uniq((l) => l.source) < 2);
    hide('f-cond', uniq((l) => l.condition) < 2);
    hide('f-dups', !data.listings.some((l) => l.duplicateOf));
  }

  function meta() {
    const d = new Date(data.updatedAt);
    const bad = Object.entries(data.status || {}).filter(([, s]) => !s.ok).map(([k]) => k.replace('finder-', 'Finder ').replace('otomoto', 'Otomoto'));
    $('meta').textContent = `Ostatnie odświeżenie: ${d.toLocaleString('pl-PL', { dateStyle: 'long', timeStyle: 'short' })}` +
      (bad.length ? ` · nie udało się odświeżyć: ${bad.join(', ')}` : '');
    const r = data.rates || {};
    $('rates').textContent = `EUR ${r.EUR ?? '?'} zł, CHF ${r.CHF ?? '?'} zł${r.date ? `, ${r.date}` : ''}`;
  }

  fetch('data/listings.json', { cache: 'no-store' })
    .then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then((d) => {
      data = d;
      // przy pierwszym przebiegu wszystkie oferty są "nowe" — nie oznaczaj ich
      data.firstRun = data.listings.length && data.listings.every((l) => l.firstSeen === data.listings[0].firstSeen) ? data.listings[0].firstSeen : null;
      meta(); fillSelects(); loadFilters(); hideUseless(); stats(); removed(); apply();
      for (const id of FILTER_IDS) $(id).addEventListener(['f-price', 'f-km', 'f-year'].includes(id) ? 'input' : 'change', apply);
      $('f-reset').addEventListener('click', () => {
        for (const id of FILTER_IDS) { const el = $(id); if (el.type === 'checkbox') el.checked = false; else el.value = el.tagName === 'SELECT' ? el.options[0].value : ''; }
        apply();
      });
    })
    .catch((e) => { $('meta').textContent = 'Nie udało się wczytać danych (' + e.message + '). Pierwsze odświeżenie mogło się jeszcze nie odbyć.'; });
})();
