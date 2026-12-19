alter table public.ambassadors add column if not exists questions_paused boolean not null default false;
