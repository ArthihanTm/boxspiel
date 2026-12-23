-- Spielstand. Guthaben ändern sich nur zusammen mit einer Zeile im ledger.
create table player (
  id uuid primary key default gen_random_uuid(),
  user_id text not null unique references "user" (id) on delete cascade,
  coins integer not null default 0 check (coins >= 0),
  gems integer not null default 0 check (gems >= 0),
  trophies integer not null default 0 check (trophies >= 0),
  loadout text[] not null default '{}',
  worn jsonb not null default '{}',
  imported_at timestamptz,
  created_at timestamptz not null default now()
);

create table player_weapon (
  player uuid not null references player on delete cascade,
  weapon text not null,
  at timestamptz not null default now(),
  primary key (player, weapon)
);

create table player_perk (
  player uuid not null references player on delete cascade,
  perk text not null,
  level smallint not null check (level between 1 and 3),
  primary key (player, perk)
);

create table ledger (
  id bigint generated always as identity primary key,
  player uuid not null references player on delete cascade,
  currency text not null check (currency in ('coins', 'gems', 'trophies')),
  amount integer not null check (amount <> 0),
  reason text not null,
  reference text not null,
  offline boolean not null default false, -- aus einem Bot-Kampf im Browser, zählt zum Tageslimit
  at timestamptz not null default now(),
  unique (player, currency, reason, reference)
);
create index ledger_offline on ledger (player, at) where offline;

-- Abgerechnete Kämpfe, auch solche ohne Lohn
create table settled (
  player uuid not null references player on delete cascade,
  match text not null,
  at timestamptz not null default now(),
  primary key (player, match)
);

create table player_quest (
  player uuid not null references player on delete cascade,
  day date not null,
  quest text not null,
  have double precision not null default 0 check (have >= 0),
  primary key (player, day, quest)
);

-- Zähler gegen zu viele Anfragen, für alle Serverinstanzen gemeinsam
create table request_count (
  key text not null,
  slot bigint not null,
  n integer not null,
  until timestamptz not null,
  primary key (key, slot)
);
create index request_count_until on request_count (until);
