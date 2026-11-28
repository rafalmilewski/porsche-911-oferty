// Łączenie dzisiejszych wyników z poprzednimi: nowe oferty, zmiany cen, oferty zniknięte.
import { EXCISE_RATE, IMPORT_FIXED_PLN } from './config.mjs';

const REMOVED_KEEP_DAYS = 14;

export function toPLN(price, currency, rates) {
  if (price == null) return null;
  if (currency === 'PLN') return price;
  const r = rates[currency];
  return r ? Math.round(price * r) : null;
}

/** Szacunkowy koszt auta w PL dla ofert z UE (cena + akcyza + opłaty). Spoza UE: null. */
export function importEstimate(l) {
  if (l.market !== 'EU' || l.pricePLN == null) return null;
  return Math.round(l.pricePLN * (1 + EXCISE_RATE) + IMPORT_FIXED_PLN);
}

/** Oznacza oferty Otomoto, które wyglądają na te same auta co w Porsche Finder PL. */
export function markDuplicates(listings) {
  const finderPL = listings.filter((l) => l.source === 'Porsche Finder' && l.country === 'pl');
  for (const o of listings.filter((l) => l.source === 'Otomoto')) {
    const match = finderPL.find((f) =>
      f.mileage != null && o.mileage != null && Math.abs(f.mileage - o.mileage) <= 500 &&
      f.pricePLN && o.pricePLN && Math.abs(f.pricePLN - o.pricePLN) / f.pricePLN <= 0.03 &&
      f.body === o.body);
    if (match) o.duplicateOf = match.id;
  }
}

export function merge(prev, today, { okSources, rates, now }) {
  const date = now.slice(0, 10);
  const prevById = new Map((prev?.listings || []).map((l) => [l.id, l]));
  const result = [];
  for (const l of today) {
    const old = prevById.get(l.id);
    l.pricePLN = toPLN(l.price, l.currency, rates);
    l.importPLN = importEstimate(l);
    l.firstSeen = old?.firstSeen || date;
    l.priceHistory = old?.priceHistory ? [...old.priceHistory] : [];
    const last = l.priceHistory.at(-1);
    if (!last || last.price !== l.price) l.priceHistory.push({ date, price: l.price });
    l.lastSeen = date;
    result.push(l);
    prevById.delete(l.id);
  }
  // Oferty, których dziś nie ma: jeśli źródło działało — zniknęły; jeśli nie — zostają bez zmian.
  const removed = (prev?.removed || []).filter((r) => daysBetween(r.removedAt, date) <= REMOVED_KEEP_DAYS);
  for (const old of prevById.values()) {
    const srcKey = sourceKey(old);
    if (okSources.has(srcKey)) {
      removed.push({ ...old, removedAt: date });
    } else {
      old.pricePLN = toPLN(old.price, old.currency, rates);
      old.importPLN = importEstimate(old);
      old.stale = true;
      result.push(old);
    }
  }
  for (const l of result) if (!okSources.has(sourceKey(l))) l.stale = true; else delete l.stale;
  markDuplicates(result);
  const activeIds = new Set(result.map((l) => l.id));
  return { listings: result, removed: removed.filter((r) => !activeIds.has(r.id)) };
}

export function sourceKey(l) {
  return l.source === 'Otomoto' ? 'otomoto' : `finder-${l.country}`;
}

function daysBetween(a, b) {
  return Math.round((Date.parse(b) - Date.parse(a)) / 86400000);
}
