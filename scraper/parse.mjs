// Parsowanie kart ofert Porsche Finder (tekst karty w różnych językach) i ofert Otomoto.
import { IS_C4, EXCLUDE_VARIANTS, DAMAGE_WORDS } from './config.mjs';

const NO_ACCIDENT = [
  'unfallfrei', 'keine unfälle', 'brak wypadków', "pas d'accident", 'pas d’accident',
  'nessun incidente', 'sin accidentes', 'geen ongevallen', 'schadevrij', 'no accidents',
  'accident-free', 'aucun accident',
];

const NEW_WORDS = /^(nowy pojazd|neuwagen|nieuw voertuig|véhicule neuf|veicolo nuovo|nuovo|vehículo nuevo|new vehicle)/i;

export function parseNumber(s) {
  if (s == null) return null;
  // usuń wszystko poza cyframi i separatorami, potem odetnij grosze/centy
  let t = String(s).replace(/[^\d.,'  ]/g, '').trim();
  const m = t.match(/^(.*?)[.,](\d{1,2})$/); // końcówka dziesiętna, np. 186.750,18
  if (m) t = m[1];
  const n = parseInt(t.replace(/[^\d]/g, ''), 10);
  return Number.isFinite(n) ? n : null;
}

export function generationFromTitle(title) {
  const m = title.match(/\((\d{3})\s*(I{1,2})?\)/);
  if (!m) return null;
  return m[2] ? `${m[1]}.${m[2].length}` : m[1];
}

export function generationFromYear(y) {
  if (!y) return null;
  if (y <= 2004) return '996';
  if (y <= 2008) return '997.1';
  if (y <= 2011) return '997.2';
  if (y === 2012) return '991.1?';
  if (y <= 2015) return '991.1';
  if (y <= 2018) return '991.2';
  if (y === 2019) return '991.2/992.1?';
  if (y <= 2023) return '992.1';
  if (y === 2024) return '992.1/992.2?';
  return '992.2';
}

export function bodyFromTitle(t) {
  if (/targa/i.test(t)) return 'Targa';
  if (/cabrio/i.test(t)) return 'Cabriolet';
  return 'Coupe';
}

export function variantFromTitle(t) {
  return /4\s?S\b/i.test(t) ? 'Carrera 4S' : 'Carrera 4';
}

function gearboxNorm(s) {
  if (!s) return null;
  if (/pdk|automat|automatik|automatico|automática|automaat/i.test(s)) return 'PDK';
  if (/manu|schalt|handgesch|manual/i.test(s)) return 'manualna';
  return s;
}

/** Parsuje tekst jednej karty z wyników Porsche Finder. */
export function parseFinderCard(text, { href, img, country, countryName, market, locale }) {
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
  const ti = lines.findIndex((l) => /Porsche 911/i.test(l));
  if (ti < 0) return null;
  let title = lines[ti];
  let modelYear = null;
  const ym = title.match(/^(\d{4})\s+(.*)$/);
  if (ym) { modelYear = +ym[1]; title = ym[2]; }
  const condLine = lines[ti + 1] || '';
  const condition = NEW_WORDS.test(condLine) ? 'new' : /approved/i.test(condLine) ? 'approved' : 'used';
  const colorExt = lines[ti + 2] || null;
  const colorInt = lines[ti + 3] || null;

  const kmIdx = lines.findIndex((l) => /^[\d.,'  ]+\s?km$/i.test(l));
  const mileage = kmIdx >= 0 ? parseNumber(lines[kmIdx]) : (condition === 'new' ? 0 : null);
  const regIdx = lines.findIndex((l) => /^(ER\s)?\d{2}\/\d{4}$/.test(l));
  const firstReg = regIdx >= 0 ? lines[regIdx].replace(/^ER\s/, '') : null;
  let owners = null; let accident = null;
  if (regIdx >= 0) {
    const ow = lines[regIdx + 1] || '';
    const om = ow.match(/^(\d+)\s/);
    if (om) {
      owners = +om[1];
      const acc = lines[regIdx + 2] || '';
      if (!/\d\s?(kW|PS|KM|hp|ch|cv|pk)\b/.test(acc)) {
        const a = acc.toLowerCase();
        accident = /(nicht|niet|not |non |co najmniej|mindestens|au moins|almeno|al menos|minstens|at least|wypadek|unfall(?!frei))/.test(a)
          || !NO_ACCIDENT.some((w) => a.includes(w));
      }
    }
  }
  const powerLine = lines.find((l) => /\d+\s?kW/.test(l)) || '';
  const kw = powerLine.match(/(\d+)\s?kW/);
  const gearLine = lines.find((l) => /PDK|Manu|Schalt|Handgesch|Manual/i.test(l));
  const priceIdx = lines.findIndex((l) => /(€|zł|CHF)/.test(l) && /\d/.test(l) && !/l\/100/.test(l));
  const priceLine = priceIdx >= 0 ? lines[priceIdx] : '';
  const currency = /zł/.test(priceLine) ? 'PLN' : /CHF/.test(priceLine) ? 'CHF' : 'EUR';
  const price = parseNumber(priceLine);
  const vatLine = priceIdx >= 0 ? lines[priceIdx + 1] || '' : '';
  const vat = /(MwSt|MWST|TVA|IVA|BTW|VAT|NoVA)/i.test(vatLine) ? vatLine : null;
  const vatDeductible = vat ? !/(nicht|non|niet|no\s|não)/i.test(vat) && /(ausweisbar|déductible|aftrekbaar|deducible|esposta|odlicz|vat)/i.test(vat) : null;
  const dealer = [...lines].reverse().find((l) =>
    /(Zentrum|Centrum|Centre|Centro|Center|Porsche)/i.test(l) && !/911|WLTP|Approved|Porsche\s*$/i.test(l)) || null;

  const id = 'pf-' + (href.match(/-([A-Z0-9]{6})(?:[/?]|$)/)?.[1] || href);
  const year = modelYear || (firstReg ? +firstReg.slice(3) : null);
  return {
    id,
    source: 'Porsche Finder',
    country, countryName, market,
    url: `https://finder.porsche.com${href}`,
    title: `Porsche ${title.replace(/^Porsche\s+/, '')}`,
    variant: variantFromTitle(title),
    body: bodyFromTitle(title),
    generation: generationFromTitle(title) || generationFromYear(year),
    year,
    firstReg,
    mileage,
    price, currency,
    vat, vatDeductible,
    condition,
    colorExt, colorInt,
    gearbox: gearboxNorm(gearLine),
    powerKw: kw ? +kw[1] : null,
    owners,
    accident,
    dealer: dealer ? dealer.replace(/\.$/, '') : null,
    location: null,
    img: img || null,
    flags: [],
  };
}

/** Zamienia ogłoszenie z danych Otomoto (__NEXT_DATA__) na wspólny format; null, jeśli to nie Carrera 4/4S coupé lub szkoda. */
export function parseOtomotoNode(node) {
  const p = Object.fromEntries((node.parameters || []).map((x) => [x.key, x]));
  const version = p.version?.displayValue || '';
  const title = node.title || '';
  const desc = node.shortDescription || '';
  const name = `${title.replace(/^Porsche\s+911\s*/i, '')} | ${version}`;
  if (!(IS_C4.test(title) || IS_C4.test(version.trim()))) return null;
  if (EXCLUDE_VARIANTS.test(name)) return null;
  if (DAMAGE_WORDS.test(`${title} ${desc}`)) return null;
  const year = p.year ? +p.year.value : null;
  const flags = [];
  const origin = p.country_origin?.value;
  if (origin === 'us' || origin === 'usa' || /USA|US\b|Kanad/i.test(desc)) flags.push('import z USA/Kanady');
  if (/anglik|UK\b|RHD/i.test(`${title} ${desc}`)) flags.push('możliwe RHD');
  const isNew = p.new_used?.value === 'new' || (p.mileage && +p.mileage.value < 100 && year >= new Date().getFullYear());
  const seller = node.sellerLink?.name || null;
  return {
    id: 'oto-' + node.id,
    source: 'Otomoto',
    country: 'pl', countryName: 'Polska', market: 'PL',
    url: node.url,
    title: `${title}${version && !title.includes(version) ? ` (${version})` : ''}`,
    variant: variantFromTitle(`${title} ${version}`),
    body: bodyFromTitle(`${title} ${version}`),
    generation: generationFromYear(year),
    year,
    firstReg: null,
    mileage: p.mileage ? +p.mileage.value : null,
    price: node.price?.amount?.units ?? parseNumber(node.price?.amount?.value),
    currency: node.price?.amount?.currencyCode || 'PLN',
    vat: (node.price?.badges || []).includes('INVOICE_ISSUED') ? 'faktura VAT' : null,
    vatDeductible: (node.price?.badges || []).includes('INVOICE_ISSUED') ? true : null,
    condition: isNew ? 'new' : 'used',
    colorExt: null, colorInt: null,
    gearbox: gearboxNorm(p.gearbox?.displayValue),
    powerKw: p.engine_power ? Math.round(+p.engine_power.value / 1.36) : null,
    owners: null,
    accident: false,
    dealer: seller || (node.seller?.__typename === 'PrivateSeller' ? 'osoba prywatna' : null),
    location: [node.location?.city?.name, node.location?.region?.name].filter(Boolean).join(', ') || null,
    img: node.thumbnail?.x2 || node.thumbnail?.x1 || null,
    listedAt: node.createdAt || null,
    origin: p.country_origin?.displayValue || null,
    note: desc || null,
    flags,
  };
}
