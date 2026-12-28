-- Controle financeiro pessoal. Valores sempre em centavos (inteiros).

-- Dono único do app: só o usuário registrado aqui lê ou grava qualquer coisa.
create schema if not exists private;
create table private.app_owner (
  singleton boolean primary key default true check (singleton),
  user_id uuid not null references auth.users(id) on delete cascade
);

create function public.is_owner() returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from private.app_owner where user_id = (select auth.uid())) $$;
revoke all on function public.is_owner() from public, anon;
grant execute on function public.is_owner() to authenticated;

create table public.accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (length(btrim(name)) between 1 and 60),
  initial_balance_cents bigint not null default 0 check (abs(initial_balance_cents) <= 100000000000),
  created_at timestamptz not null default now(),
  unique (id, user_id)
);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (length(btrim(name)) between 1 and 40),
  kind text not null check (kind in ('income','expense')),
  created_at timestamptz not null default now(),
  unique (user_id, kind, name),
  unique (id, user_id, kind)
);

create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind text not null check (kind in ('income','expense','transfer')),
  description text not null check (length(btrim(description)) between 1 and 120),
  amount_cents bigint not null check (amount_cents > 0 and amount_cents <= 100000000000),
  date date not null check (date between '1970-01-01' and '2100-12-31'),
  category_id uuid,
  account_id uuid not null,
  to_account_id uuid,
  notes text not null default '' check (length(notes) <= 1000),
  created_at timestamptz not null default now(),
  foreign key (account_id, user_id) references public.accounts(id, user_id),
  foreign key (to_account_id, user_id) references public.accounts(id, user_id),
  foreign key (category_id, user_id, kind) references public.categories(id, user_id, kind),
  check (
    (kind = 'transfer' and to_account_id is not null and to_account_id <> account_id and category_id is null)
    or (kind <> 'transfer' and to_account_id is null and category_id is not null)
  )
);
create index on public.transactions (user_id, date desc);

create table public.investments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (length(btrim(name)) between 1 and 80),
  type text not null check (length(btrim(type)) between 1 and 40),
  institution text not null default '' check (length(institution) <= 80),
  yield_info text not null default '' check (length(yield_info) <= 80),
  notes text not null default '' check (length(notes) <= 1000),
  created_at timestamptz not null default now(),
  unique (id, user_id)
);

-- aporte e resgate movem dinheiro; "valor" é o saldo atual informado manualmente.
create table public.investment_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  investment_id uuid not null,
  kind text not null check (kind in ('aporte','resgate','valor')),
  amount_cents bigint not null check (amount_cents >= 0 and amount_cents <= 100000000000),
  date date not null check (date between '1970-01-01' and '2100-12-31'),
  account_id uuid,
  created_at timestamptz not null default now(),
  foreign key (investment_id, user_id) references public.investments(id, user_id) on delete cascade,
  foreign key (account_id, user_id) references public.accounts(id, user_id),
  check (kind = 'valor' or amount_cents > 0),
  check (kind <> 'valor' or account_id is null)
);
create index on public.investment_events (user_id, date);

do $$
declare t text;
begin
  foreach t in array array['accounts','categories','transactions','investments','investment_events'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format($p$create policy owner_only on public.%I for all to authenticated
      using (user_id = (select auth.uid()) and (select public.is_owner()))
      with check (user_id = (select auth.uid()) and (select public.is_owner()))$p$, t);
  end loop;
end $$;

-- Categorias e conta iniciais, criadas no primeiro acesso do dono.
create function public.seed_defaults() returns void
language plpgsql security invoker set search_path = ''
as $$
begin
  if not public.is_owner() then raise exception 'not owner'; end if;
  perform pg_advisory_xact_lock(727274);
  if not exists (select 1 from public.categories) then
    insert into public.categories (name, kind)
    select n, 'expense' from unnest(array['Moradia','Alimentação','Mercado','Transporte','Saúde','Lazer','Educação','Assinaturas','Compras','Outros']) n;
    insert into public.categories (name, kind)
    select n, 'income' from unnest(array['Salário','Renda extra','Presentes','Outros']) n;
    if not exists (select 1 from public.accounts) then
      insert into public.accounts (name) values ('Conta principal');
    end if;
  end if;
end $$;
revoke all on function public.seed_defaults() from public, anon;
grant execute on function public.seed_defaults() to authenticated;

-- Restauração de backup: substitui tudo numa única transação (falhou, nada muda).
create function public.restore_backup(payload jsonb) returns void
language plpgsql security invoker set search_path = ''
as $$
declare uid uuid := auth.uid();
begin
  if not public.is_owner() then raise exception 'not owner'; end if;
  delete from public.transactions where user_id = uid;
  delete from public.investment_events where user_id = uid;
  delete from public.investments where user_id = uid;
  delete from public.categories where user_id = uid;
  delete from public.accounts where user_id = uid;
  insert into public.accounts select * from jsonb_populate_recordset(null::public.accounts,
    (select coalesce(jsonb_agg(x || jsonb_build_object('user_id', uid)), '[]') from jsonb_array_elements(payload->'accounts') x));
  insert into public.categories select * from jsonb_populate_recordset(null::public.categories,
    (select coalesce(jsonb_agg(x || jsonb_build_object('user_id', uid)), '[]') from jsonb_array_elements(payload->'categories') x));
  insert into public.investments select * from jsonb_populate_recordset(null::public.investments,
    (select coalesce(jsonb_agg(x || jsonb_build_object('user_id', uid)), '[]') from jsonb_array_elements(payload->'investments') x));
  insert into public.transactions select * from jsonb_populate_recordset(null::public.transactions,
    (select coalesce(jsonb_agg(x || jsonb_build_object('user_id', uid)), '[]') from jsonb_array_elements(payload->'transactions') x));
  insert into public.investment_events select * from jsonb_populate_recordset(null::public.investment_events,
    (select coalesce(jsonb_agg(x || jsonb_build_object('user_id', uid)), '[]') from jsonb_array_elements(payload->'investment_events') x));
end $$;
revoke all on function public.restore_backup(jsonb) from public, anon;
grant execute on function public.restore_backup(jsonb) to authenticated;
