// Pobieranie stron wyników w przeglądarce (Playwright), bo oba serwisy renderują część treści w JS.
import { FINDER_CATEGORIES, FINDER_COUNTRIES, OTOMOTO_URL, MAX_PAGES_PER_SOURCE, DELAY_MS } from './config.mjs';
import { parseFinderCard, parseOtomotoNode } from './parse.mjs';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const politeDelay = () => sleep(DELAY_MS[0] + Math.random() * (DELAY_MS[1] - DELAY_MS[0]));

function finderUrl(cc, locale, page) {
  const cats = FINDER_CATEGORIES.map((c) => `&category=${c}`).join('');
  return `https://finder.porsche.com/${cc}/${locale}/search/911?model=911${cats}&page=${page}`;
}

/** Zbiera oferty z jednego kraju Porsche Finder. */
export async function scrapeFinderCountry(page, [cc, locale, countryName, market], log) {
  const out = new Map();
  let pages = 0;
  for (let p = 1; p <= MAX_PAGES_PER_SOURCE; p++) {
    await page.goto(finderUrl(cc, locale, p), { waitUntil: 'domcontentloaded', timeout: 45000 });
    const hasCards = await page.locator('[data-testid="searchlistitem-card"]').first()
      .waitFor({ timeout: 15000 }).then(() => true).catch(() => false);
    pages++;
    if (!hasCards) {
      if (p === 1) {
        const diag = await page.evaluate(() => ({ title: document.title, url: location.href, text: document.body?.innerText?.slice(0, 400) }));
        log(`Porsche Finder ${cc}: brak ofert na 1. stronie; tytuł="${diag.title}" url=${diag.url} treść="${(diag.text || '').replace(/\s+/g, ' ')}"`);
        await page.screenshot({ path: `debug-finder-${cc}.png` }).catch(() => {});
        const looksLikeSearch = /911/.test(diag.title + diag.text) && /(Filt|Sort)/i.test(diag.text || '');
        if (!looksLikeSearch) throw new Error('strona wyników nie wczytała się (możliwa blokada)');
      }
      break;
    }
    const cards = await page.evaluate(() => {
      const seen = new Set(); const res = [];
      for (const c of document.querySelectorAll('[data-testid="searchlistitem-card"]')) {
        const a = c.querySelector('a[href*="/details/"]');
        if (!a) continue;
        const href = a.getAttribute('href').split('?')[0];
        if (seen.has(href)) continue;
        seen.add(href);
        const src = c.querySelector('picture source[type="image/jpeg"]');
        res.push({ href, img: src ? src.getAttribute('srcset').split(' ')[0] : null, text: c.innerText });
      }
      return res;
    });
    let added = 0;
    for (const c of cards) {
      const l = parseFinderCard(c.text, { href: c.href, img: c.img, country: cc, countryName, market, locale });
      if (l && !out.has(l.id)) { out.set(l.id, l); added++; }
    }
    if (added === 0) break;
    const hasNext = await page.locator(`nav a[href*="page=${p + 1}"]`).count();
    if (!hasNext) break;
    await politeDelay();
  }
  log(`Porsche Finder ${cc}: ${out.size} ofert, ${pages} stron`);
  return [...out.values()];
}

/** Zbiera oferty 4S z Otomoto (wszystkie 911 nieuszkodzone, filtr 4S lokalnie). */
export async function scrapeOtomoto(page, log) {
  const out = new Map();
  let total = null; let pages = 0; let seen = 0;
  for (let p = 1; p <= MAX_PAGES_PER_SOURCE; p++) {
    await page.goto(`${OTOMOTO_URL}&page=${p}`, { waitUntil: 'domcontentloaded', timeout: 45000 });
    await page.waitForSelector('#__NEXT_DATA__', { state: 'attached', timeout: 20000 });
    const data = await page.evaluate(() => {
      const nd = JSON.parse(document.querySelector('#__NEXT_DATA__').textContent);
      const u = nd.props?.pageProps?.urqlState || {};
      for (const k of Object.keys(u)) {
        const d = u[k]?.data;
        if (typeof d === 'string' && d.includes('advertSearch')) {
          const j = JSON.parse(d).advertSearch;
          if (j?.edges) return { total: j.totalCount, pageSize: j.pageInfo?.pageSize, nodes: j.edges.map((e) => e.node) };
        }
      }
      return null;
    });
    pages++;
    if (!data) throw new Error('Otomoto: brak danych wyszukiwania na stronie ' + p);
    total = data.total;
    if (!data.nodes.length) break;
    seen += data.nodes.length;
    for (const n of data.nodes) {
      const l = parseOtomotoNode(n);
      if (l && !out.has(l.id)) out.set(l.id, l);
    }
    if (seen >= total || p >= Math.ceil(total / (data.pageSize || 32))) break;
    await politeDelay();
  }
  log(`Otomoto: ${out.size} ofert 4S z ${total} ogłoszeń 911, ${pages} stron`);
  return [...out.values()];
}

export { FINDER_COUNTRIES };
