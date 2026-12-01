-- 인기 TOP 5를 조작할 수 없게 바꾸기
-- Supabase → SQL Editor → New query → 전부 붙여넣고 Run

-- 1) 인기 순위를 bookmarks 표에서 직접 세는 함수
--    security definer: 다른 사람 북마크 줄은 RLS 때문에 못 보지만, 이 함수는 "포즈별 개수"만 세서 돌려줌
--    (누가 저장했는지는 밖으로 나가지 않음)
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

-- 2) 숫자를 마음대로 +1/-1 하던 함수와 표 없애기 (이제 안 씀)
drop function if exists public.change_count;
drop table if exists public.pose_stats;
