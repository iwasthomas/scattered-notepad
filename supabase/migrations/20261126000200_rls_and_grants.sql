-- RLS와 권한. 이 프로젝트는 새 테이블에 anon·authenticated 기본 권한이 없으므로 명시합니다.

alter table public.folders enable row level security;
alter table public.memos enable row level security;
alter table public.classification_events enable row level security;
alter table public.system_status enable row level security;

create policy folders_own on public.folders
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy memos_own on public.memos
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy classification_events_own on public.classification_events
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- 읽기만. 쓰기는 security definer인 keepalive()가 합니다.
create policy system_status_read on public.system_status
  for select to authenticated
  using (true);

grant select, insert, update, delete
  on public.folders, public.memos, public.classification_events
  to authenticated;
grant select on public.system_status to authenticated;
-- anon에게는 어떤 테이블에도 주지 않습니다.
