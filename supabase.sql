create table public.clients (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null,
  phone text,
  notes text,
  created_at timestamptz not null default now()
);
alter table public.clients enable row level security;
create policy "own clients" on public.clients for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
