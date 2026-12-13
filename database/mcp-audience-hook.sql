-- Edit both configuration values before applying this in the Supabase SQL editor.
-- Enable this Postgres function as the Custom Access Token Hook after installation.
begin;

create or replace function public.buildora_mcp_audience(event jsonb)
returns jsonb
language plpgsql
stable
set search_path = ''
as $$
declare
  claude_client_id constant text := 'REPLACE_WITH_REGISTERED_CLAUDE_CLIENT_ID';
  mcp_resource constant text := 'https://REPLACE_WITH_PUBLIC_HOST/mcp';
begin
  if event #>> '{claims,client_id}' = claude_client_id then
    return pg_catalog.jsonb_set(event, '{claims,aud}', pg_catalog.to_jsonb(mcp_resource), false);
  end if;
  return event;
end;
$$;

revoke execute on function public.buildora_mcp_audience(jsonb) from public, anon, authenticated;
grant execute on function public.buildora_mcp_audience(jsonb) to supabase_auth_admin;

commit;
