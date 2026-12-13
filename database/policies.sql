begin;
alter table public.profiles enable row level security;
alter table public.projects enable row level security;
alter table public.project_versions enable row level security;
alter table public.catalog_items enable row level security;
alter table public.model_assets enable row level security;
alter table public.video_exports enable row level security;

revoke all on public.profiles, public.projects, public.project_versions,
  public.catalog_items, public.model_assets, public.video_exports from anon, authenticated;

grant select, insert, update(display_name) on public.profiles to authenticated;
create policy own_profile on public.profiles for all to authenticated
  using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

grant select on public.projects, public.project_versions, public.catalog_items, public.model_assets,
  public.video_exports to authenticated;
create policy own_projects on public.projects for select to authenticated
  using ((select auth.uid()) = owner_id);
create policy own_versions on public.project_versions for select to authenticated
  using (exists (select 1 from public.projects where id = project_id));
create policy read_catalog on public.catalog_items for select to authenticated using (true);
create policy read_models on public.model_assets for select to authenticated using (true);
create policy own_video_exports on public.video_exports for select to authenticated
  using (exists (select 1 from public.projects where id = project_id));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('buildora-videos', 'buildora-videos', false, 104857600, array['video/webm'])
on conflict (id) do nothing;

commit;
