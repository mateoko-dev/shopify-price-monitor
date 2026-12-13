import dotenv from 'dotenv';
dotenv.config({ override: true }); // .env wins over stale shell variables
import { STORES, ALERT_DROP_PCT } from './stores.js';
import { fetchCatalog } from './shopify.js';
import { db, lastPrices, saveRun } from './db.js';
import { telegram, pushToSheet } from './notify.js';

const DRY = process.env.DRY_RUN === '1';
const runAt = new Date().toISOString();
const client = DRY ? null : db();

const sheetRows = [];
const drops = [];

for (const store of STORES) {
  const { currency, rows } = await fetchCatalog(store);
  console.log(`${store.domain}: ${rows.length} variants, currency=${currency}`);

  const prev = DRY ? new Map() : await lastPrices(client, store.domain);

  for (const r of rows) {
    const p = prev.get(r.variant_id);
    // Compare only like with like: a currency switch is not a price change.
    const comparable = p && p.price && r.price && p.currency === r.currency;
    const changePct = comparable ? ((r.price - p.price) / p.price) * 100 : null;
    if (changePct !== null && changePct <= -ALERT_DROP_PCT) drops.push({ ...r, oldPrice: p.price, changePct });

    sheetRows.push({
      store: r.store,
      title: r.title,
      variant: r.variant_title,
      sku: r.sku,
      price: r.price,
      compare_at_price: r.compare_at_price,
      currency: r.currency,
      change_pct: changePct === null ? '' : Number(changePct.toFixed(1)),
      available: r.available,
      url: r.url,
    });
  }

  if (!DRY) await saveRun(client, rows, runAt);
}

if (DRY) {
  console.log(`DRY RUN: ${sheetRows.length} rows. Sample:`, sheetRows.slice(0, 3));
  process.exit(0);
}

const failed = (e) => {
  console.error(e.message);
  process.exitCode = 1;
};

await pushToSheet(sheetRows, runAt).catch(failed);

if (drops.length) {
  // Telegram HTML mode rejects raw &, <, > (e.g. "Dropper & Lever Bundle").
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const lines = drops
    .sort((a, b) => a.changePct - b.changePct)
    .slice(0, 20)
    .map((d) => `• <a href="${esc(d.url)}">${esc(d.title)}${d.variant_title ? ' — ' + esc(d.variant_title) : ''}</a> (${esc(d.store)}): ${d.oldPrice} → ${d.price} ${d.currency} (${d.changePct.toFixed(1)}%)`);
  await telegram(`📉 Price drops ≥${ALERT_DROP_PCT}%: ${drops.length}\n\n${lines.join('\n')}`).catch(failed);
}

console.log(`Done: ${sheetRows.length} variants, ${drops.length} drops.`);
