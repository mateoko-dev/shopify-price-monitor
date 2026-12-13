import { createClient } from '@supabase/supabase-js';

export function db() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_KEY;
  if (!url || !key) throw new Error('SUPABASE_URL and SUPABASE_SERVICE_KEY are required');
  return createClient(url, key, { auth: { persistSession: false } });
}

const PAGE = 1000; // Supabase's default row limit per request

const chunk = (arr, n) => Array.from({ length: Math.ceil(arr.length / n) }, (_, i) => arr.slice(i * n, i * n + n));

// Latest known price per variant, used to detect changes.
export async function lastPrices(client, domain) {
  const data = [];
  for (let from = 0; ; from += PAGE) {
    const { data: page, error } = await client
      .from('variants')
      .select('variant_id, price, currency')
      .eq('domain', domain)
      .order('variant_id')
      .range(from, from + PAGE - 1);
    if (error) throw error;
    data.push(...page);
    if (page.length < PAGE) break;
  }
  return new Map(data.map((r) => [r.variant_id, r]));
}

export async function saveRun(client, rows, runAt) {
  for (const part of chunk(rows, 500)) {
    const variants = part.map((r) => ({ ...r, last_seen_at: runAt }));
    const { error: e1 } = await client.from('variants').upsert(variants, { onConflict: 'variant_id' });
    if (e1) throw e1;

    const history = part.map((r) => ({
      variant_id: r.variant_id,
      price: r.price,
      compare_at_price: r.compare_at_price,
      available: r.available,
      currency: r.currency,
      captured_at: runAt,
    }));
    const { error: e2 } = await client.from('price_history').insert(history);
    if (e2) throw e2;
  }
}
