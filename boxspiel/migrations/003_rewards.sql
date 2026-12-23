-- Trophäenstraße, Tagesgeschenk, Figuren, Skins und Käufe
alter table player
  add gifts integer not null default 0 check (gifts >= 0), -- abgeholte Tagesgeschenke
  add gift_day date, -- letzter Tag, an dem eines abgeholt wurde
  add start_weapon text, -- Startwaffe in Battle Royale
  add coats text[] not null default '{}', -- angelegte Skins
  add pay_block boolean not null default false; -- nach einer Rückzahlung fehlen Edelsteine

create table player_road (
  player uuid not null references player on delete cascade,
  step integer not null, -- Trophäen dieser Belohnung
  at timestamptz not null default now(),
  primary key (player, step)
);
create table player_fighter (
  player uuid not null references player on delete cascade,
  fighter text not null,
  at timestamptz not null default now(),
  primary key (player, fighter)
);
create table player_skin (
  player uuid not null references player on delete cascade,
  skin text not null,
  at timestamptz not null default now(),
  primary key (player, skin)
);

-- Käufe bleiben ohne Bezug zum Spieler stehen, wenn das Konto gelöscht wird: für Buchhaltung und späte Rückzahlungen
create table purchase (
  id uuid primary key default gen_random_uuid(),
  player uuid references player on delete set null,
  pack text not null,
  gems integer not null check (gems > 0),
  price integer not null check (price > 0), -- in Rappen
  currency text not null,
  mode text not null check (mode in ('test', 'live')),
  state text not null default 'open' check (state in ('open', 'waiting', 'paid', 'failed', 'cancelled')),
  payment text, -- Kennung der Zahlung bei Stripe
  credited integer not null default 0 check (credited >= 0), -- so viele Edelsteine daraus sind gerade gutgeschrieben
  moves integer not null default 0, -- Nummer der nächsten Buchung
  problem text, -- für die Betreiber
  at timestamptz not null default now()
);
create index purchase_player on purchase (player, at);
create index purchase_payment on purchase (payment);

-- Rückzahlungen und Einsprüche, je Kennung bei Stripe eine Zeile. Sie können vor der Zahlung eintreffen.
create table purchase_claim (
  id text primary key,
  payment text not null,
  kind text not null check (kind in ('refund', 'dispute')),
  amount integer not null,
  active boolean not null, -- zählt gerade gegen den Kauf
  final boolean not null default false,
  said timestamptz not null -- Zeit der letzten Nachricht dazu
);
create index purchase_claim_payment on purchase_claim (payment);

create table payment_event ( -- jede Nachricht von Stripe wirkt einmal
  id text primary key,
  type text not null,
  at timestamptz not null default now()
);

create table fact (key text primary key, value text not null); -- merkt sich zum Beispiel, dass dies die echte Datenbank ist
