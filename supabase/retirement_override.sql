-- Retirement dates set by hand in the app. One row per Sl No; a null date clears it.
-- Closed to direct access like service_status; the server goes through these functions.
create table if not exists public.retirement_override (
  slno integer primary key,
  retire date not null,
  changed_at timestamptz not null default now(),
  changed_by text
);
alter table public.retirement_override enable row level security;

create or replace function public.list_retirement_overrides(p_token text)
returns setof public.retirement_override
language plpgsql security definer set search_path to ''
as $$
begin
  if not exists (select 1 from private.app_token where token = p_token) then
    raise exception 'forbidden';
  end if;
  return query select * from public.retirement_override;
end $$;

create or replace function public.set_retirement_date(p_token text, p_slno integer, p_retire date, p_email text, p_name text)
returns void
language plpgsql security definer set search_path to ''
as $$
begin
  if not exists (select 1 from private.app_token where token = p_token) then
    raise exception 'forbidden';
  end if;
  if p_retire is null then
    delete from public.retirement_override where slno = p_slno;
  else
    insert into public.retirement_override (slno, retire, changed_at, changed_by)
    values (p_slno, p_retire, now(), lower(p_email))
    on conflict (slno) do update set retire = excluded.retire,
      changed_at = excluded.changed_at, changed_by = excluded.changed_by;
  end if;
  insert into public.activity_log (email, name, action, detail)
  values (lower(p_email), p_name,
    case when p_retire is null then 'reset_retirement_date' else 'set_retirement_date' end,
    jsonb_build_object('slno', p_slno, 'retire', p_retire));
end $$;
