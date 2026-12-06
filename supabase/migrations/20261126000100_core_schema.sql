-- 핵심 스키마: 분류철, 메모, 분류 이력, 접속 유지 상태, 검색 정규화.
-- 설계: docs/designs/scattered-notepad.md "데이터 모델", 파일 1.

-- pg_trgm은 extensions 스키마에 둡니다(시험 2026-11-23과 같은 방식).
create extension if not exists pg_trgm with schema extensions;

-- 검색 정규화 규칙의 유일한 정의: 소문자, NFC, 모든 공백 제거.
create or replace function public.norm_text(t text)
returns text
language sql
immutable
set search_path = ''
as $$
  select regexp_replace(lower(normalize(t, NFC)), '\s+', '', 'g');
$$;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create table public.folders (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  space       text not null check (space in ('company', 'personal')),
  name        text not null check (btrim(name) <> ''),
  is_todo     boolean not null default false,
  sort_order  integer not null default 0,
  archived_at timestamptz,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  -- 메모의 복합 외래 키 대상
  unique (id, user_id, space),
  -- 할일 분류철은 보관할 수 없음
  check (not (is_todo and archived_at is not null))
);

-- 탭마다 할일 분류철은 하나만
create unique index folders_one_todo_per_space
  on public.folders (user_id, space) where is_todo;
-- 보관하지 않은 분류철의 이름은 탭 안에서 고유
create unique index folders_active_name_unique
  on public.folders (user_id, space, lower(name)) where archived_at is null;

create trigger folders_set_updated_at
  before update on public.folders
  for each row execute function public.set_updated_at();

create table public.memos (
  id                uuid primary key, -- 기본값 없음: 브라우저가 만들어 보냄
  user_id           uuid not null references auth.users (id) on delete cascade,
  space             text not null check (space in ('company', 'personal')),
  folder_id         uuid, -- null이면 미분류
  body              text not null check (btrim(body) <> ''),
  body_norm         text generated always as (public.norm_text(body)) stored,
  written_at        timestamptz,
  written_at_source text not null default 'none'
                      check (written_at_source in ('original', 'estimated', 'none')),
  completed_at      timestamptz,
  archived_at       timestamptz,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  -- folder_id가 null이면 검사하지 않음(미분류). 다른 탭·다른 사용자의 분류철은 거부.
  -- on delete 기본(no action): 메모가 든 분류철은 삭제 거부.
  foreign key (folder_id, user_id, space)
    references public.folders (id, user_id, space),
  check (written_at is not null or written_at_source = 'none')
);

create trigger memos_set_updated_at
  before update on public.memos
  for each row execute function public.set_updated_at();

create table public.classification_events (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references auth.users (id) on delete cascade,
  memo_id        uuid not null references public.memos (id) on delete cascade,
  from_folder_id uuid,
  to_folder_id   uuid,
  created_at     timestamptz not null default now()
);

-- 분류철이 바뀔 때마다 같은 트랜잭션 안에서 이력을 남깁니다.
-- 앱 코드에는 이 기록이 보이지 않으므로 여기에 적어 둡니다.
-- insert에서는 동작하지 않음(처음부터 분류철을 지정한 가져오기는 이력 없음).
create or replace function public.log_folder_change()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.folder_id is distinct from new.folder_id then
    insert into public.classification_events (user_id, memo_id, from_folder_id, to_folder_id)
    values (new.user_id, new.id, old.folder_id, new.folder_id);
  end if;
  return new;
end;
$$;

create trigger memos_log_folder_change
  after update of folder_id on public.memos
  for each row execute function public.log_folder_change();

-- 접속 유지 결과 한 줄. user_id 없음(서비스 전체 상태).
create table public.system_status (
  key        text primary key,
  last_ok_at timestamptz,
  updated_at timestamptz not null default now()
);

insert into public.system_status (key, last_ok_at, updated_at)
values ('keepalive', null, now());

create index memos_body_norm_trgm
  on public.memos using gin (body_norm extensions.gin_trgm_ops);
create index memos_user_space_folder_created
  on public.memos (user_id, space, folder_id, created_at desc);
create index memos_user_completed
  on public.memos (user_id, completed_at) where completed_at is not null;
create index classification_events_user_memo
  on public.classification_events (user_id, memo_id);
