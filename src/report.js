// Builds a static dashboard (docs/index.html) from Supabase data.
// No keys reach the browser: the page is plain HTML, published with GitHub Pages.
import dotenv from 'dotenv';
dotenv.config({ override: true });
import { mkdirSync, writeFileSync } from 'node:fs';
import { db } from './db.js';

const client = db();
const DAYS = 30;

async function fetchAll(table, columns, build = (q) => q) {
  const out = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await build(client.from(table).select(columns)).range(from, from + 999);
    if (error) throw error;
    out.push(...data);
    if (data.length < 1000) break;
  }
  return out;
}

const since = new Date(Date.now() - DAYS * 864e5).toISOString();
const allVariants = await fetchAll('variants', 'variant_id, store, title, variant_title, url, image, price, compare_at_price, available, currency, last_seen_at', (q) => q.order('variant_id'));
// Products removed from a store stay in the database: keep only those seen in its latest run.
const latest = {};
for (const v of allVariants) if (!latest[v.store] || v.last_seen_at > latest[v.store]) latest[v.store] = v.last_seen_at;
const variants = allVariants.filter((v) => v.last_seen_at === latest[v.store]);
const history = await fetchAll('price_history', 'variant_id, price, currency, captured_at', (q) => q.gte('captured_at', since).order('captured_at').order('id'));

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const money = (n, cur) => (n == null ? '—' : `${Number(n).toLocaleString('en-US', { maximumFractionDigits: 2 })} ${cur ?? ''}`);
const byId = new Map(variants.map((v) => [v.variant_id, v]));

// Per-variant history: first and last price in the window.
const series = new Map();
for (const h of history) {
  if (!series.has(h.variant_id)) series.set(h.variant_id, []);
  series.get(h.variant_id).push(h);
}

const changes = [];
for (const [id, all] of series) {
  const v = byId.get(id);
  if (!v) continue;
  const pts = all.filter((p) => p.currency === v.currency && Number(p.price) > 0);
  if (pts.length < 2) continue;
  const first = Number(pts[0].price), last = Number(pts[pts.length - 1].price);
  if (!first || first === last) continue;
  changes.push({ v, first, last, pct: ((last - first) / first) * 100, pts });
}
changes.sort((a, b) => a.pct - b.pct);

// Store summary.
const stores = {};
for (const v of variants) {
  const s = (stores[v.store] ??= { n: 0, inStock: 0, onSale: 0, discSum: 0, currency: v.currency });
  s.n++;
  if (v.available) s.inStock++;
  if (v.compare_at_price && v.price && Number(v.compare_at_price) > Number(v.price)) {
    s.onSale++;
    s.discSum += (1 - v.price / v.compare_at_price) * 100;
  }
}

// Free gifts bundled with a purchase show up as price 0 with a "value" compare-at price.
// They are not discounts, so only paid variants are ranked.
const deepest = variants
  .filter((v) => v.available && Number(v.price) > 0 && v.compare_at_price && Number(v.compare_at_price) > Number(v.price))
  .map((v) => ({ v, disc: (1 - v.price / v.compare_at_price) * 100 }))
  .sort((a, b) => b.disc - a.disc)
  .slice(0, 15);

function spark(pts) {
  const w = 120, h = 32, ys = pts.map((p) => Number(p.price));
  const min = Math.min(...ys), max = Math.max(...ys), span = max - min || 1;
  const d = ys.map((y, i) => `${((i / (ys.length - 1)) * w).toFixed(1)},${(h - 2 - ((y - min) / span) * (h - 4)).toFixed(1)}`).join(' ');
  return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><polyline points="${d}" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>`;
}

const updated = variants.reduce((m, v) => (v.last_seen_at > m ? v.last_seen_at : m), '');
const name = (v) => esc(v.title) + (v.variant_title ? `<span class="muted"> — ${esc(v.variant_title)}</span>` : '');

const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Competitor Price Monitor — Bikes</title>
<style>
:root{--bg:#fafaf9;--fg:#1c1917;--muted:#78716c;--line:#e7e5e4;--down:#15803d;--up:#b91c1c;--card:#fff}
@media (prefers-color-scheme:dark){:root{--bg:#0c0a09;--fg:#f5f5f4;--muted:#a8a29e;--line:#292524;--down:#4ade80;--up:#f87171;--card:#1c1917}}
*{box-sizing:border-box}body{margin:0;font:15px/1.5 system-ui,-apple-system,sans-serif;background:var(--bg);color:var(--fg)}
main{max-width:1100px;margin:0 auto;padding:32px 20px 64px}h1{font-size:26px;margin:0 0 4px}h2{font-size:17px;margin:40px 0 12px}
.muted{color:var(--muted)}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px;margin-top:20px}
.card{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:14px 16px}.big{font-size:24px;font-weight:600}
table{width:100%;border-collapse:collapse;background:var(--card);border:1px solid var(--line);border-radius:10px;overflow:hidden}
th,td{text-align:left;padding:9px 12px;border-bottom:1px solid var(--line);vertical-align:middle}th{font-size:12px;text-transform:uppercase;letter-spacing:.04em;color:var(--muted)}
td.num{text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}a{color:inherit}.down{color:var(--down)}.up{color:var(--up)}
.empty{padding:16px;border:1px dashed var(--line);border-radius:10px}
</style></head><body><main>
<h1>Competitor Price Monitor</h1>
<div class="muted">Demo: ${Object.keys(stores).length} e-bike &amp; bicycle stores on Shopify · ${variants.length.toLocaleString('en-US')} variants tracked daily · updated ${esc(updated.slice(0, 16).replace('T', ' '))} UTC</div>

<div class="grid">${Object.entries(stores).map(([n, s]) => `
<div class="card"><div class="muted">${esc(n)}</div><div class="big">${s.n.toLocaleString('en-US')}</div>
<div class="muted">${s.inStock} in stock · ${s.onSale} on sale${s.onSale ? ` · avg −${(s.discSum / s.onSale).toFixed(0)}%` : ''}</div></div>`).join('')}
</div>

<h2>Price changes, last ${DAYS} days</h2>
${changes.length ? `<table><tr><th>Product</th><th>Store</th><th>Trend</th><th class="num">Was</th><th class="num">Now</th><th class="num">Change</th></tr>
${changes.slice(0, 25).map((c) => `<tr><td><a href="${esc(c.v.url)}">${name(c.v)}</a></td><td>${esc(c.v.store)}</td>
<td class="${c.pct < 0 ? 'down' : 'up'}">${spark(c.pts)}</td><td class="num">${money(c.first, c.v.currency)}</td><td class="num">${money(c.last, c.v.currency)}</td>
<td class="num ${c.pct < 0 ? 'down' : 'up'}">${c.pct > 0 ? '+' : ''}${c.pct.toFixed(1)}%</td></tr>`).join('')}</table>`
  : `<div class="empty muted">No price changes yet. History builds up with every daily run.</div>`}

<h2>Deepest current discounts</h2>
<table><tr><th>Product</th><th>Store</th><th class="num">Regular</th><th class="num">Sale</th><th class="num">Discount</th></tr>
${deepest.map((d) => `<tr><td><a href="${esc(d.v.url)}">${name(d.v)}</a></td><td>${esc(d.v.store)}</td>
<td class="num">${money(d.v.compare_at_price, d.v.currency)}</td><td class="num">${money(d.v.price, d.v.currency)}</td><td class="num down">−${d.disc.toFixed(0)}%</td></tr>`).join('')}</table>

<p class="muted" style="margin-top:40px">Public catalog data only. Built with Node.js, Supabase, GitHub Actions. Source: this repository.</p>
</main></body></html>`;

mkdirSync('docs', { recursive: true });
writeFileSync('docs/index.html', html);
console.log(`docs/index.html: ${variants.length} variants, ${changes.length} changes, ${deepest.length} discounts`);
