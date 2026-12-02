-- Run once in Supabase SQL Editor.

create table if not exists variants (
  variant_id       text primary key,
  product_id       text not null,
  store            text not null,
  domain           text not null,
  sku              text,
  title            text not null,
  variant_title    text,
  vendor           text,
  product_type     text,
  url              text not null,
  image            text,
  price            numeric,
  compare_at_price numeric,
  available        boolean,
  currency         text,
  last_seen_at     timestamptz not null default now()
);
create index if not exists variants_domain_idx on variants (domain);

create table if not exists price_history (
  id               bigint generated always as identity primary key,
  variant_id       text not null references variants (variant_id) on delete cascade,
  price            numeric,
  compare_at_price numeric,
  available        boolean,
  currency         text,
  captured_at      timestamptz not null default now()
);
create index if not exists price_history_variant_time_idx on price_history (variant_id, captured_at desc);

-- The scraper writes with the service key (server-side only).
-- RLS on, no public policies: the anon key cannot read or write these tables.
alter table variants enable row level security;
alter table price_history enable row level security;
