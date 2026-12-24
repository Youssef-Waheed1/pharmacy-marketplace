-- Run this in the Supabase SQL editor (or psql) after migrations.
-- It prevents the public Data API (anon/authenticated roles) from reading our tables.
-- The backend connects as the table owner / service_role and is not affected.

do $$
declare
    t text;
begin
    for t in
        select tablename from pg_tables where schemaname = 'public'
    loop
        execute format('alter table public.%I enable row level security', t);
        execute format('revoke all on table public.%I from anon, authenticated', t);
    end loop;
end $$;
