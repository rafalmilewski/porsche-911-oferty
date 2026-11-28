// Ustawienia wyszukiwania. Zmień tutaj, jeśli chcesz inne wersje lub kraje.

// Porsche Finder blokuje ruch automatyczny z serwerów (Vercel Security Checkpoint),
// dlatego domyślnie jest wyłączony. Strona pokazuje zamiast tego gotowe linki do wyszukiwań.
export const FINDER_ENABLED = process.env.FINDER_ENABLED === '1';

// Wersje 911 w Porsche Finder (parametr "category" w adresie wyszukiwania).
export const FINDER_CATEGORIES = [
  '911-carrera-4-coupe',
  '911-carrera-4s-coupe',
];

// Kraje Porsche Finder: [kod kraju, locale, nazwa po polsku, rynek]
export const FINDER_COUNTRIES = [
  ['pl', 'pl-PL', 'Polska', 'PL'],
  ['de', 'de-DE', 'Niemcy', 'EU'],
  ['at', 'de-AT', 'Austria', 'EU'],
  ['ch', 'de-CH', 'Szwajcaria', 'CH'],
  ['nl', 'nl-NL', 'Holandia', 'EU'],
  ['be', 'fr-BE', 'Belgia', 'EU'],
  ['lu', 'fr-LU', 'Luksemburg', 'EU'],
  ['fr', 'fr-FR', 'Francja', 'EU'],
  ['it', 'it-IT', 'Włochy', 'EU'],
  ['es', 'es-ES', 'Hiszpania', 'EU'],
];

// Otomoto: wszystkie 911 bez uszkodzeń, od najnowszych; wersję wybiera filtr poniżej.
export const OTOMOTO_URL =
  'https://www.otomoto.pl/osobowe/porsche/911?search%5Bfilter_enum_damaged%5D=0&search%5Border%5D=created_at_first%3Adesc';

// Tylko coupé Carrera 4 i Carrera 4S ("Carrera 4", "Carrera 4S", "Carrera 4 S", wersja "4"/"4S").
export const IS_C4 = /(carrera\s*4\s?s?\b|\bC4\s?S?\b|^4\s?s?$)/i;
// Wykluczenia: inne wersje i nadwozia.
export const EXCLUDE_VARIANTS = /(GTS|Turbo|GT\s?[23]|Targa|Cabrio|Convertible|Speedster|Sport Classic|Dakar|\bT\b)/i;

// Słowa sugerujące szkodę w tytule/opisie (oferta jest pomijana).
export const DAMAGE_WORDS = /(uszkodz|po kolizji|po wypadku|do naprawy|powypadk|salvage|odzysk|copart|iaai)/i;

// Limity bezpieczeństwa i grzeczności wobec serwisów.
export const MAX_PAGES_PER_SOURCE = 40;
export const DELAY_MS = [2500, 5000]; // losowa przerwa między stronami

// Orientacyjne koszty sprowadzenia (tylko szacunek, nie porada podatkowa).
export const EXCISE_RATE = 0.186; // akcyza dla silnika > 2,0 l
export const IMPORT_FIXED_PLN = 6000; // transport, opłaty, rejestracja (zgrubnie)
