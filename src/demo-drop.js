// Demo helper: raises the stored "last price" of a few variants by 15%,
// so the next `npm run run` sees a price drop and sends a Telegram alert.
// Touches only the `variants` table (last known price); price_history is not changed.
import dotenv from 'dotenv';
dotenv.config({ override: true }); // .env wins over stale shell variables
import { db } from './db.js';

const client = db();
const COUNT = Number(process.argv[2] || 3);

const { data, error } = await client
  .from('variants')
  .select('variant_id, title, variant_title, price, currency')
  .eq('available', true)
  .not('price', 'is', null)
  .gt('price', 100)
  .order('price', { ascending: false })
  .limit(COUNT);
if (error) throw error;

for (const v of data) {
  const fake = Math.round(v.price * 1.15 * 100) / 100;
  const { error: e } = await client.from('variants').update({ price: fake }).eq('variant_id', v.variant_id);
  if (e) throw e;
  console.log(`${v.title}${v.variant_title ? ' — ' + v.variant_title : ''}: stored ${v.price} → ${fake} ${v.currency}`);
}
console.log(`\nDone. Run \`npm run run\` now: these ${data.length} items will show as ~13% price drops.`);
