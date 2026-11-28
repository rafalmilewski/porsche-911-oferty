// Główny skrypt: pobiera oferty, kursy NBP i zapisuje docs/data/listings.json.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';
import { FINDER_COUNTRIES, scrapeFinderCountry, scrapeOtomoto } from './sources.mjs';
import { FINDER_ENABLED } from './config.mjs';
import { merge } from './merge.mjs';

const OUT = new URL('../docs/data/listings.json', import.meta.url);
const log = (m) => console.log(`[${new Date().toISOString().slice(11, 19)}] ${m}`);

async function getRates() {
  const res = await fetch('https://api.nbp.pl/api/exchangerates/tables/A/?format=json');
  if (!res.ok) throw new Error('NBP: ' + res.status);
  const [t] = await res.json();
  const pick = (c) => t.rates.find((r) => r.code === c)?.mid;
  return { EUR: pick('EUR'), CHF: pick('CHF'), date: t.effectiveDate, table: t.no };
}

async function main() {
  const prev = await readFile(OUT, 'utf8').then(JSON.parse).catch(() => null);
  let rates;
  try { rates = await getRates(); } catch (e) {
    log('Kursy NBP niedostępne, używam poprzednich: ' + e.message);
    rates = prev?.rates || { EUR: 4.25, CHF: 4.55, date: null };
  }
  log(`Kursy NBP ${rates.date}: EUR ${rates.EUR}, CHF ${rates.CHF}`);

  const browser = await chromium.launch();
  const ctx = await browser.newContext({
    locale: 'pl-PL',
    userAgent: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    viewport: { width: 1366, height: 900 },
  });
  const page = await ctx.newPage();
  const today = [];
  const status = {};
  const okSources = new Set();

  const only = process.env.ONLY_SOURCES ? process.env.ONLY_SOURCES.split(',') : null;
  const jobs = [
    ...(FINDER_ENABLED ? FINDER_COUNTRIES : []).map((c) => [`finder-${c[0]}`, () => scrapeFinderCountry(page, c, log)]),
    ['otomoto', () => scrapeOtomoto(page, log)],
  ].filter(([k]) => !only || only.includes(k));

  for (const [key, fn] of jobs) {
    try {
      const items = await fn();
      today.push(...items);
      status[key] = { ok: true, count: items.length };
      okSources.add(key);
    } catch (e) {
      log(`BŁĄD ${key}: ${e.message}`);
      status[key] = { ok: false, error: String(e.message).slice(0, 200) };
      await page.screenshot({ path: `debug-${key}.png` }).catch(() => {});
    }
  }
  await browser.close();

  if (okSources.size === 0) {
    console.error('Żadne źródło nie zadziałało — nie nadpisuję danych.');
    process.exit(1);
  }

  const now = new Date().toISOString();
  const { listings, removed } = merge(prev, today, { okSources, rates, now });
  const data = { updatedAt: now, rates, status, listings, removed };
  await mkdir(new URL('.', OUT), { recursive: true });
  await writeFile(OUT, JSON.stringify(data, null, 1));
  log(`Zapisano ${listings.length} ofert (zniknęło w ostatnich dniach: ${removed.length}).`);
}

main().catch((e) => { console.error(e); process.exit(1); });
