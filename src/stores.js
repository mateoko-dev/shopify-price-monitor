// Competitor stores to monitor. Only public Shopify catalogs (/products.json), no login.
// country/currency: the market to request; defaults to US / USD.
export const STORES = [
  { name: 'State Bicycle Co.', domain: 'www.statebicycle.com' },
  { name: 'Aventon', domain: 'www.aventon.com' },
  { name: 'Lectric eBikes', domain: 'lectricebikes.com' },
];

// Bike stores that may run on Shopify. Not verified yet:
// run `npm run check -- --candidates`, move the ones marked OK into STORES.
export const CANDIDATES = [
  // Checked 2026-12-02: ride1up.com is not a public Shopify catalog.
  { name: 'Brooklyn Bicycle Co.', domain: 'www.brooklynbicycleco.com' },
  { name: 'Priority Bicycles', domain: 'www.prioritybicycles.com' },
];

// Polite crawling: pause between page requests, cap pages per store.
export const REQUEST_DELAY_MS = 1500;
export const MAX_PAGES = 20; // 250 products per page -> up to 5000 products per store

// Alert when a variant price drops by at least this share vs the previous run.
export const ALERT_DROP_PCT = 5;
