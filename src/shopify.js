import { REQUEST_DELAY_MS, MAX_PAGES } from './stores.js';

const UA = 'Mozilla/5.0 (compatible; price-monitor/0.1; +https://github.com/)';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Shopify Markets picks the currency by visitor IP. The `localization` and
// `cart_currency` cookies ask the store for a fixed market, so a run from Vietnam
// and a run from GitHub Actions (US) return the same currency.
function marketCookie(store) {
  const country = store.country || 'US';
  const currency = store.currency || 'USD';
  return `localization=${country}; cart_currency=${currency}`;
}

async function getJson(url, store) {
  const headers = { 'User-Agent': UA, Accept: 'application/json' };
  if (store) headers.Cookie = marketCookie(store);
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(url, { headers }).catch((e) => ({ ok: false, status: 0, statusText: e.message }));
    if (res.ok) return res.json();
    const retryable = res.status === 0 || res.status === 429 || res.status >= 500;
    if (!retryable || attempt === 3) throw new Error(`${res.status} ${res.statusText} for ${url}`);
    await sleep(attempt * 5000);
  }
}

// /cart.js reports the currency the store actually served to this request.
// Every run records it, so a store that ignores the market cookie is visible
// instead of silently mixing currencies.
export async function detectCurrency(store) {
  try {
    const cart = await getJson(`https://${store.domain}/cart.js`, store);
    return cart.currency || null;
  } catch {
    return null;
  }
}

// Prices in /products.json are strings. Most currencies use decimals ("65.45"),
// zero-decimal currencies such as VND come as integers ("6545000").
function toNumber(v) {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

export async function fetchCatalog(store) {
  const currency = await detectCurrency(store);
  const rows = [];

  for (let page = 1; page <= MAX_PAGES; page++) {
    const url = `https://${store.domain}/products.json?limit=250&page=${page}`;
    const data = await getJson(url, store);
    const products = data.products || [];
    if (products.length === 0) break;

    for (const p of products) {
      for (const v of p.variants || []) {
        rows.push({
          store: store.name,
          domain: store.domain,
          product_id: String(p.id),
          variant_id: String(v.id),
          sku: v.sku || null,
          title: p.title,
          variant_title: v.title === 'Default Title' ? null : v.title,
          vendor: p.vendor || null,
          product_type: p.product_type || null,
          url: `https://${store.domain}/products/${p.handle}?variant=${v.id}`,
          image: p.images?.[0]?.src || null,
          price: toNumber(v.price),
          compare_at_price: toNumber(v.compare_at_price),
          available: Boolean(v.available),
          currency,
        });
      }
    }

    if (products.length < 250) break;
    await sleep(REQUEST_DELAY_MS);
  }

  const unique = [...new Map(rows.map((r) => [r.variant_id, r])).values()];
  return { currency, rows: unique };
}
