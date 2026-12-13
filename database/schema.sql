begin;

create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  display_name text,
  created_at timestamptz not null default now()
);

create table public.projects (
  id uuid primary key,
  owner_id uuid not null references auth.users on delete cascade default auth.uid(),
  revision integer not null default 1 check (revision > 0),
  updated_at timestamptz not null default now(),
  document jsonb not null check (jsonb_typeof(document) = 'object' and document ? 'info' and document ? 'design')
);

create index projects_owner_updated on public.projects (owner_id, updated_at desc);

create table public.project_versions (
  project_id uuid not null references public.projects on delete cascade,
  revision integer not null check (revision > 0),
  created_at timestamptz not null default now(),
  document jsonb not null,
  primary key (project_id, revision)
);

create function public.prepare_project_revision() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' then
    new.revision := old.revision + 1;
  else
    new.revision := 1;
  end if;
  new.updated_at := now();
  return new;
end;
$$;

create function public.snapshot_project_revision() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.project_versions (project_id, revision, document)
  values (new.id, new.revision, new.document);
  return null;
end;
$$;

create trigger prepare_revision before insert or update on public.projects
for each row execute function public.prepare_project_revision();
create trigger snapshot_revision after insert or update on public.projects
for each row execute function public.snapshot_project_revision();

create table public.catalog_items (
  id text primary key,
  name text not null,
  category text not null,
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  unit_price numeric(14,2) not null check (unit_price >= 0),
  illustrative boolean not null default true,
  details jsonb not null default '{}'
);

create table public.model_assets (
  id uuid primary key default gen_random_uuid(),
  catalog_id text not null references public.catalog_items on delete cascade,
  storage_path text not null unique,
  created_at timestamptz not null default now()
);

create table public.video_exports (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects on delete cascade,
  storage_path text not null unique,
  created_at timestamptz not null default now()
);

commit;
