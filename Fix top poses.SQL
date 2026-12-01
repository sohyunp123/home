-- 인기 TOP 5를 조작할 수 없게 바꾸기
-- Supabase → SQL Editor → New query → 전부 붙여넣고 Run


create or replace function public.get_top_poses(lim int default 5)
returns table (pose_id text, count bigint)
language sql
stable
security definer
set search_path = public
as $$
  select b.pose_id::text, count(*) as count
  from public.bookmarks b
  group by b.pose_id
  order by count desc
  limit least(greatest(lim, 1), 50);
$$;

grant execute on function public.get_top_poses(int) to anon, authenticated;


drop function if exists public.change_count;
drop table if exists public.pose_stats;
