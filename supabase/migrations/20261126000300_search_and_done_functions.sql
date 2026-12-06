-- 검색, 완료 목록, keepalive 재정의. 검색 함수는 security invoker(호출자의 RLS 적용).

create or replace function public.search_memos(
  p_query            text,
  p_space            text default null,
  p_include_archived boolean default true
)
returns setof public.memos
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  q text := public.norm_text(p_query);
begin
  if q = '' then
    return;
  end if;
  -- LIKE 특수 문자 이스케이프(\ 먼저)
  q := replace(replace(replace(q, '\', '\\'), '%', '\%'), '_', '\_');
  return query
    select m.*
    from public.memos m
    where m.body_norm ilike '%' || q || '%'
      and (p_space is null or m.space = p_space)
      and (p_include_archived or m.archived_at is null)
    order by m.created_at desc
    limit 200;
end;
$$;

create or replace function public.completed_memos(
  p_period text,
  p_anchor date default ((now() at time zone 'Asia/Seoul')::date),
  p_space  text default null
)
returns setof public.memos
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  s timestamptz;
  e timestamptz;
begin
  if p_period not in ('day', 'week', 'month') then
    raise exception 'invalid period: %', p_period using errcode = '22023';
  end if;
  -- KST 벽시계 값에서 기간을 더한 뒤 변환(timestamptz에 더하면 UTC 기준이라 월말이 빠짐)
  s := date_trunc(p_period, p_anchor::timestamp) at time zone 'Asia/Seoul';
  e := (date_trunc(p_period, p_anchor::timestamp) + ('1 ' || p_period)::interval)
         at time zone 'Asia/Seoul';
  return query
    select m.*
    from public.memos m
    where m.completed_at >= s and m.completed_at < e
      and (p_space is null or m.space = p_space)
    order by m.completed_at desc;
end;
$$;

revoke all on function public.search_memos(text, text, boolean) from public, anon;
revoke all on function public.completed_memos(text, date, text) from public, anon;
grant execute on function public.search_memos(text, text, boolean) to authenticated;
grant execute on function public.completed_memos(text, date, text) to authenticated;

-- 시그니처 동일. system_status에 기록하고 그 시각을 돌려줍니다.
-- anon, authenticated 실행 권한 유지(cron이 anon 키로 호출).
create or replace function public.keepalive()
returns timestamptz
language sql
security definer
set search_path = ''
as $$
  update public.system_status
  set last_ok_at = now(), updated_at = now()
  where key = 'keepalive'
  returning last_ok_at;
$$;

revoke all on function public.keepalive() from public;
grant execute on function public.keepalive() to anon, authenticated;
