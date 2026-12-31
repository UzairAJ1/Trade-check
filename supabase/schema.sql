-- Trade Check schema. Paste into Supabase: SQL Editor -> New query -> Run.

-- Every buy/sell you make. Prices and fees are in USDT.
create table if not exists public.trades (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  symbol      text not null check (symbol = upper(symbol)),          -- 'BTC'
  side        text not null check (side in ('buy', 'sell')),
  quantity    numeric not null check (quantity > 0),
  price       numeric not null check (price > 0),                     -- USDT per coin
  fee         numeric not null default 0 check (fee >= 0),            -- USDT
  executed_at timestamptz not null default now(),
  wallet      text not null default 'Exodus',
  notes       text,
  created_at  timestamptz not null default now()
);
create index if not exists trades_user_time on public.trades (user_id, executed_at);

-- Take-profit / stop-loss per coin, drawn as the green / red zones on the chart.
create table if not exists public.targets (
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  symbol      text not null,
  take_profit numeric check (take_profit > 0),
  stop_loss   numeric check (stop_loss > 0),
  updated_at  timestamptz not null default now(),
  primary key (user_id, symbol)
);

-- Let signed-in users reach the tables through the API (newer Supabase projects don't grant this
-- automatically). Anonymous visitors get nothing. The row level security below then limits each
-- user to their own rows.
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.trades, public.targets to authenticated;
revoke all on public.trades, public.targets from anon;

-- Row level security: each user can only see and change their own rows.
alter table public.trades  enable row level security;
alter table public.targets enable row level security;

drop policy if exists "own trades" on public.trades;
create policy "own trades" on public.trades
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "own targets" on public.targets;
create policy "own targets" on public.targets
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Notes: free-form trading notes, optionally tagged with a coin.
create table if not exists public.notes (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  symbol     text check (symbol is null or symbol = upper(symbol)),
  body       text not null check (length(body) between 1 and 5000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists notes_user_time on public.notes (user_id, created_at desc);

grant select, insert, update, delete on public.notes to authenticated;
revoke all on public.notes from anon;
alter table public.notes enable row level security;
drop policy if exists "own notes" on public.notes;
create policy "own notes" on public.notes
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Withdrawals: USDT you took out of the account (e.g. to your bank). Paid from cash left after selling.
create table if not exists public.withdrawals (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  amount      numeric not null check (amount > 0),                        -- USDT
  note        text,
  executed_at timestamptz not null default now(),
  created_at  timestamptz not null default now()
);
create index if not exists withdrawals_user_time on public.withdrawals (user_id, executed_at desc);

grant select, insert, update, delete on public.withdrawals to authenticated;
revoke all on public.withdrawals from anon;
alter table public.withdrawals enable row level security;
drop policy if exists "own withdrawals" on public.withdrawals;
create policy "own withdrawals" on public.withdrawals
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Investments: money you put into the account (deposits). Amount is USDT; amount_pkr is what you
-- typed if you entered it in rupees, so the PKR figure doesn't drift when the rate changes.
create table if not exists public.investments (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  amount      numeric not null check (amount > 0),                        -- USDT
  amount_pkr  numeric check (amount_pkr > 0),
  note        text,
  executed_at timestamptz not null default now(),
  created_at  timestamptz not null default now()
);
create index if not exists investments_user_time on public.investments (user_id, executed_at desc);

grant select, insert, update, delete on public.investments to authenticated;
revoke all on public.investments from anon;
alter table public.investments enable row level security;
drop policy if exists "own investments" on public.investments;
create policy "own investments" on public.investments
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
