# Porsche 911 4S – oferty

Strona z codziennie odświeżaną listą ofert Porsche 911 **Carrera 4 i Carrera 4S coupé, bez uszkodzeń** (bez Targi i kabrioletów; nowe od ręki i używane):

- **Otomoto** – tylko oferty oznaczone jako nieuszkodzone, pobierane automatycznie codziennie,
- **Porsche Finder** (Polska i 9 krajów Europy Zachodniej) – gotowe linki do wyszukiwań Carrera 4 i 4S coupé. Porsche Finder blokuje automatyczne pobieranie z serwerów (Vercel Security Checkpoint), więc ten kod jest wyłączony (`FINDER_ENABLED=1` go włącza, np. do uruchomienia lokalnie).

## Jak to działa

- `scraper/` – skrypt (Node + Playwright) czyta publiczne strony wyników wyszukiwania, raz dziennie, z przerwami między stronami. Wynik trafia do `docs/data/listings.json`.
- `docs/` – statyczna strona (GitHub Pages) z filtrami, cenami w PLN (kurs NBP), oznaczeniami nowych ofert, zmian cen i ofert, które zniknęły.
- `.github/workflows/update.yml` – codzienne uruchomienie (ok. 5:15 czasu polskiego) i zapis danych do repozytorium.

Gdy jakieś źródło nie zadziała, jego oferty z poprzedniego dnia zostają na stronie z dopiskiem, a reszta się aktualizuje.

## Zmiana kryteriów

Wersje, kraje i limity są w `scraper/config.mjs`.

## Uruchomienie lokalne

```bash
npm ci
npx playwright install chromium
npm test
npm run scrape            # wszystkie źródła
ONLY_SOURCES=finder-pl,otomoto npm run scrape
npx serve docs            # podgląd strony
```

## Jednorazowa konfiguracja GitHub Pages

Settings → Pages → Build and deployment → Source: **Deploy from a branch**, Branch: **main**, folder **/docs**.
