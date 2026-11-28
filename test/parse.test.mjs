import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseFinderCard, parseOtomotoNode, parseNumber } from '../scraper/parse.mjs';
import { merge } from '../scraper/merge.mjs';

const ctx = (country, market = 'EU') => ({ country, countryName: country, market, locale: 'x' });

test('parseNumber', () => {
  assert.equal(parseNumber('169.990 €'), 169990);
  assert.equal(parseNumber('186.750,18 €'), 186750);
  assert.equal(parseNumber("CHF 128'900"), 128900);
  assert.equal(parseNumber('1 099 877 zł'), 1099877);
  assert.equal(parseNumber('€ 248.294,21'), 248294);
  assert.equal(parseNumber('84 790 km'), 84790);
});

test('Finder DE używany z wypadkiem', () => {
  const t = 'Video\nSound\nPorsche 911 Carrera 4S Cabriolet (992 I)\nPorsche Approved Gebrauchtwagen\nKarminrot\nSchwarz\nBenzin\n3.250 km\n07/2021\n1 Vorbesitzer\nNicht unfallfrei\n331 kW / 450 PS\nAllradantrieb\nPDK (Automatik)\n140.389 €\ninkl. MwSt. (nicht ausweisbar)\nRate berechnen:\nFinanzierung\nDetails anzeigen\nSpeichern\nPorsche Zentrum Karlsruhe';
  const l = parseFinderCard(t, { href: '/de/de-DE/details/porsche-911-carrera-4s-cabriolet-gebraucht-500M39', ...ctx('de') });
  assert.equal(l.id, 'pf-500M39');
  assert.equal(l.generation, '992.1');
  assert.equal(l.body, 'Cabriolet');
  assert.equal(l.mileage, 3250);
  assert.equal(l.firstReg, '07/2021');
  assert.equal(l.year, 2021);
  assert.equal(l.owners, 1);
  assert.equal(l.accident, true);
  assert.equal(l.condition, 'approved');
  assert.equal(l.price, 140389);
  assert.equal(l.currency, 'EUR');
  assert.equal(l.vatDeductible, false);
  assert.equal(l.dealer, 'Porsche Zentrum Karlsruhe');
  assert.equal(l.gearbox, 'PDK');
});

test('Finder PL nowy', () => {
  const t = 'Dźwięk\n2026 Porsche 911 Targa 4S (992 II)\nNowy pojazd\nCrayon\nBrązowy\nBenzyna\n353 kW / 480 KM\nNapęd na wszystkie koła\nPDK (automatyczna)\n1 099 877 zł\nPokaż szczegóły\nZapisz\nPorsche Centrum Sopot\nZużycie paliwa w cyklu mieszanym (WLTP): 10,9 l/100 km · Emisja CO₂ w cyklu mieszanym (WLTP): 247 g/km';
  const l = parseFinderCard(t, { href: '/pl/pl-PL/details/porsche-911-targa-4s-nowy-V9P6LR', ...ctx('pl', 'PL') });
  assert.equal(l.condition, 'new');
  assert.equal(l.year, 2026);
  assert.equal(l.generation, '992.2');
  assert.equal(l.price, 1099877);
  assert.equal(l.currency, 'PLN');
  assert.equal(l.mileage, 0);
  assert.equal(l.dealer, 'Porsche Centrum Sopot');
  assert.equal(l.variant, 'Carrera 4S');
});

test('Finder NL bez linii o wypadku, CH waluta, FR/ES', () => {
  const nl = parseFinderCard('Video\nPorsche 911 Carrera 4S Coupe (993 II)\nOccasion\nPolarzilver Metallic\nBlauw\nBenzine\n114.806 km\nER 03/1996\n0 eerdere eigenaren\n210 kW / 285 pk\nVierwielaandrijving\nHandgeschakeld\n€ 174.900\nBTW niet aftrekbaar\nVerkoopprijs incl. BTW, BPM, rijklaarmaakkosten en leges\nToon details\nOpslaan\nPorsche Classic Center Gelderland', { href: '/nl/nl-NL/details/porsche-911-carrera-4s-coupe-occasion-L63VGZ', ...ctx('nl') });
  assert.equal(nl.accident, null);
  assert.equal(nl.firstReg, '03/1996');
  assert.equal(nl.gearbox, 'manualna');
  assert.equal(nl.price, 174900);
  assert.equal(nl.condition, 'used');
  assert.equal(nl.dealer, 'Porsche Classic Center Gelderland');

  const ch = parseFinderCard("Sound\n2021 Porsche 911 Carrera 4S (992 I)\nPorsche Approved Gebrauchtwagen\nTiefschwarzmetallic\nSchwarz\nBenzin\n49'280 km\n05/2021\n3 Vorbesitzer\nKeine Unfälle\n450 PS / 331 kW\nAllradantrieb\nPDK (Automatik)\nCHF 128'900\ninkl. MWST\nRate berechnen:\nLeasing\nDetails anzeigen\nSpeichern\nCentre Porsche Genève\nKraftstoffverbrauch kombiniert (WLTP): 10.7 l/100 km · CO₂-Emissionen kombiniert (WLTP): 242 g/km", { href: '/ch/de-CH/details/porsche-911-carrera-4s-gebraucht-D40RLE', ...ctx('ch', 'CH') });
  assert.equal(ch.currency, 'CHF');
  assert.equal(ch.price, 128900);
  assert.equal(ch.mileage, 49280);
  assert.equal(ch.accident, false);
  assert.equal(ch.dealer, 'Centre Porsche Genève');

  const es = parseFinderCard('Vídeo\nSonido\nPorsche 911 Carrera 4S (992 II)\nVehículo de Reestreno Porsche Approved\nNegro Jet Metalizado\nRojo\nGasolina\n10.777 km\n03/2026\n1 propietario anterior\nSin accidentes\n353 kW / 480 hp\nTracción integral\nTransmisión PDK (automática)\n189.900 €\nIVA incluido no deducible\nPVP con entrega...\nPersonalizar cuota financiera:\nPorsche Election\nPorsche Credit\nDetalles del vehículo\nGuardar\nCentro Porsche Barcelona\nConsumo de combustible combinado (WLTP): 10,7 l/100 km', { href: '/es/es-ES/details/porsche-911-carrera-4s-usado-ZOMKN4', ...ctx('es') });
  assert.equal(es.accident, false);
  assert.equal(es.dealer, 'Centro Porsche Barcelona');
  assert.equal(es.vatDeductible, false);

  const fr = parseFinderCard("Vidéo\nSon\nPorsche 911 Carrera 4S (991 II)\nVéhicule d’occasion Porsche Approved\nArgent Gt Métallisé\nNoir\nEssence\n84 790 km\n05/2016\n1 propriétaire précédent\nPas d'accidents\n420 ch / 309 kW\nTransmission intégrale\nPDK (automatique)\n105 900 €\nTVA non-déductible\nPersonnaliser votre financement :\nFinancement\nDétails du véhicule\nEnregistrer\nCentre Service Porsche Saint-Etienne", { href: '/fr/fr-FR/details/porsche-911-carrera-4s-doccasion-K53DPG', ...ctx('fr') });
  assert.equal(fr.accident, false);
  assert.equal(fr.mileage, 84790);
  assert.equal(fr.generation, '991.2');
  assert.equal(fr.powerKw, 309);
});

const otoNode = (over = {}) => ({
  id: '1', title: 'Porsche 911 Carrera 4S', createdAt: '2026-11-28T15:02:21Z', shortDescription: 'Salon PL, ASO',
  url: 'https://www.otomoto.pl/osobowe/oferta/x.html', location: { city: { name: 'Warszawa' }, region: { name: 'Mazowieckie' } },
  thumbnail: { x1: 'a', x2: 'b' }, price: { amount: { units: 549000, currencyCode: 'PLN' }, badges: ['INVOICE_ISSUED'] },
  parameters: [
    { key: 'version', displayValue: 'Carrera 4S', value: 'ver-carrera-4s' },
    { key: 'year', displayValue: '2021', value: '2021' },
    { key: 'mileage', displayValue: '30000 km', value: '30000' },
    { key: 'gearbox', displayValue: 'Automatyczna', value: 'automatic' },
    { key: 'country_origin', displayValue: 'Polska', value: 'pl' },
  ],
  sellerLink: { name: 'Porsche Centrum Warszawa' },
  ...over,
});

test('Otomoto: tylko Carrera 4 / 4S coupé', () => {
  const v = (title, version) => parseOtomotoNode(otoNode({ title, parameters: [{ key: 'version', displayValue: version, value: 'x' }, ...otoNode().parameters.slice(1)] }));
  assert.equal(v('Porsche 911 Carrera 4', 'Carrera 4')?.variant, 'Carrera 4');
  assert.equal(v('Porsche 911 Carrera 4S PDK', 'Carrera 4S')?.variant, 'Carrera 4S');
  assert.equal(v('Porsche 911 Carrera 4 S Tiptronic', '')?.variant, 'Carrera 4S');
  assert.equal(v('Porsche 911 992 C4S', '4S')?.variant, 'Carrera 4S');
  assert.equal(v('Porsche 911 Targa 4S', 'Targa 4S'), null);
  assert.equal(v('Porsche 911 Carrera 4S Cabriolet', 'Carrera 4S'), null);
  assert.equal(v('Porsche 911 Carrera 4 GTS', 'Carrera 4 GTS'), null);
  assert.equal(v('Porsche 911 Carrera T', 'Carrera T'), null);
  assert.equal(v('Porsche 911 Carrera S', 'Carrera S'), null);
  assert.equal(v('Porsche 911 Turbo S', 'Turbo S'), null);
});

test('Otomoto: 4S przechodzi, GTS i szkoda odpadają', () => {
  const l = parseOtomotoNode(otoNode());
  assert.equal(l.id, 'oto-1');
  assert.equal(l.price, 549000);
  assert.equal(l.mileage, 30000);
  assert.equal(l.generation, '992.1');
  assert.equal(l.location, 'Warszawa, Mazowieckie');
  assert.equal(parseOtomotoNode(otoNode({ title: 'Porsche 911 Carrera T-Hybrid 4 GTS', parameters: [{ key: 'version', displayValue: 'Carrera 4 GTS', value: 'x' }] })), null);
  assert.equal(parseOtomotoNode(otoNode({ shortDescription: 'lekko uszkodzony przód' })), null);
  const us = parseOtomotoNode(otoNode({ parameters: [...otoNode().parameters.slice(0, 4), { key: 'country_origin', displayValue: 'Stany Zjednoczone', value: 'us' }] }));
  assert.deepEqual(us.flags, ['import z USA/Kanady']);
});

test('merge: nowe, zmiana ceny, zniknięte, źródło z błędem', () => {
  const rates = { EUR: 4.25, CHF: 4.5 };
  const a = { id: 'pf-A', source: 'Porsche Finder', country: 'de', market: 'EU', price: 100000, currency: 'EUR' };
  const b = { id: 'pf-B', source: 'Porsche Finder', country: 'de', market: 'EU', price: 90000, currency: 'EUR' };
  const c = { id: 'oto-C', source: 'Otomoto', country: 'pl', market: 'PL', price: 500000, currency: 'PLN' };
  const d1 = merge(null, [structuredClone(a), structuredClone(b), structuredClone(c)], { okSources: new Set(['finder-de', 'otomoto']), rates, now: '2026-11-27T05:00:00Z' });
  assert.equal(d1.listings.length, 3);
  assert.equal(d1.listings[0].pricePLN, 425000);
  assert.equal(d1.listings[0].importPLN, Math.round(425000 * 1.186 + 6000));
  // dzień 2: A tańsze, B znika, Otomoto nie działa (C zostaje jako stale)
  const d2 = merge(d1, [{ ...structuredClone(a), price: 95000 }], { okSources: new Set(['finder-de']), rates, now: '2026-11-28T05:00:00Z' });
  const A = d2.listings.find((l) => l.id === 'pf-A');
  assert.equal(A.firstSeen, '2026-11-27');
  assert.deepEqual(A.priceHistory.map((p) => p.price), [100000, 95000]);
  assert.equal(d2.removed.map((r) => r.id).join(), 'pf-B');
  assert.equal(d2.listings.find((l) => l.id === 'oto-C').stale, true);
  // dzień 3: B wraca — nie powinno go być na liście zniknięć
  const d3 = merge(d2, [structuredClone(a), structuredClone(b)], { okSources: new Set(['finder-de']), rates, now: '2026-11-29T05:00:00Z' });
  assert.equal(d3.removed.length, 0);
});
