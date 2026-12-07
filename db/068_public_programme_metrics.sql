-- 068 · Public headline numbers for the external progress dashboard (progress-dashboard repo).
-- Returns ONLY aggregate counts: the certified-teacher total and certified teachers per week (IST, weeks start Monday).
-- No teacher, school or partner details. Callable with the publishable (anon) key, so the Friday job needs no secret.
-- Reads the stored results (056), so it is as fresh as the last data load.

begin;

create or replace function public.public_programme_metrics() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'teachers_certified', (select teachers_certified from private.mv_dashboard_summary limit 1),
    'refreshed_at', (select max(refreshed_at) from public.dashboard_refresh),
    'certified_by_week', coalesce((
      select jsonb_agg(jsonb_build_object('week', week, 'teachers', n) order by week)
      from (select week, sum(teachers)::int as n from private.mv_certified_by_week group by week) w
    ), '[]'::jsonb)
  )
$$;
revoke all on function public.public_programme_metrics() from public;
grant execute on function public.public_programme_metrics() to anon, authenticated;

commit;
