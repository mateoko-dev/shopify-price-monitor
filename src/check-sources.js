// Quick health check: is each store a public Shopify catalog, and which currency does it serve?
import { STORES, CANDIDATES } from './stores.js';
import { detectCurrency } from './shopify.js';

const list = process.argv.includes('--candidates') ? CANDIDATES : STORES;

for (const s of list) {
  try {
    const res = await fetch(`https://${s.domain}/products.json?limit=1`);
    const ok = res.ok && (await res.json()).products?.length > 0;
    const currency = await detectCurrency(s);
    const want = s.currency || 'USD';
    const note = currency && currency !== want ? `  (asked ${want}, market cookie ignored)` : '';
    console.log(`${ok ? 'OK  ' : 'FAIL'} ${s.domain}  currency=${currency ?? 'unknown'}${note}`);
  } catch (e) {
    console.log(`FAIL ${s.domain}  ${e.message}`);
  }
}
