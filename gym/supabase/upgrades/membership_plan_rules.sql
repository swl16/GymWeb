-- Run once after the existing PULSE schema/upgrades. Safe to rerun.
-- Names stay unique even when an unused plan has been removed from sale.
begin;
lock table public."MembershipPlan" in share row exclusive mode;

do $$
begin
  if exists (
    select 1 from public."MembershipPlan"
    group by lower(btrim(regexp_replace("planName", '[[:space:]]+', ' ', 'g')))
    having count(*) > 1
  ) then
    raise exception 'Duplicate membership plan names already exist. Rename them before applying this upgrade.';
  end if;
end $$;

create unique index if not exists membership_plan_name_unique
on public."MembershipPlan" (lower(btrim(regexp_replace("planName", '[[:space:]]+', ' ', 'g'))));

-- Preserve plan-name constraint errors through the legacy RPC exception handler.
-- Read the current definition so unrelated customizations remain unchanged.
do $upgrade$
declare definition text;
  old_handler text := 'when unique_violation then raise exception ''This record already exists (duplicate booking, payment, username or open visit)'';';
  new_handler text := 'when unique_violation then if action = ''save_plan'' then raise; end if; raise exception ''This record already exists (duplicate booking, payment, username or open visit)'';';
begin
  definition := pg_get_functiondef('public.gym_action_v5(text,jsonb)'::regprocedure);
  if position(new_handler in definition) > 0 then return; end if;
  if position(old_handler in definition) = 0 then
    raise exception 'Membership plan upgrade: legacy RPC exception handler has changed. Review it before applying.';
  end if;
  execute replace(definition, old_handler, new_handler);
end $upgrade$;

create or replace function public.validate_membership_plan_name()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  new."planName" := btrim(regexp_replace(new."planName", '[[:space:]]+', ' ', 'g'));
  if new."planName" is null or length(new."planName") = 0 then
    raise exception 'Enter a membership plan name.';
  end if;
  if exists (
    select 1 from public."MembershipPlan" p
    where p."planID" <> new."planID"
      and lower(btrim(regexp_replace(p."planName", '[[:space:]]+', ' ', 'g'))) = lower(new."planName")
  ) then
    raise exception using
      errcode = '23505',
      constraint = 'membership_plan_name_unique',
      message = 'A membership plan with this name already exists. Please choose another name.';
  end if;
  return new;
end $$;
revoke all on function public.validate_membership_plan_name() from public, anon, authenticated;
drop trigger if exists membership_plan_validate_name on public."MembershipPlan";
create trigger membership_plan_validate_name
before insert or update of "planName" on public."MembershipPlan"
for each row execute function public.validate_membership_plan_name();

create or replace function public.prevent_used_membership_plan_removal()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  if tg_op = 'UPDATE' then
    if not (new.archived and not old.archived) then return new; end if;
  end if;
  if exists (select 1 from public."UserSubscription" s where s."planID" = old."planID") then
    raise exception 'This membership plan cannot be deleted because a member has subscribed to it.';
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end $$;
revoke all on function public.prevent_used_membership_plan_removal() from public, anon, authenticated;
drop trigger if exists membership_plan_protect_subscriptions on public."MembershipPlan";
create trigger membership_plan_protect_subscriptions
before delete or update of archived on public."MembershipPlan"
for each row execute function public.prevent_used_membership_plan_removal();

notify pgrst, 'reload schema';
commit;
