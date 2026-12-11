-- Run after the existing PULSE schema. Returns aggregate counts only.
begin;
create or replace function pulse_private.membership_plan_popularity()
returns table(plan_id uuid, buyer_count bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not exists (
    select 1 from public.profiles where id = auth.uid() and account_status = 'Active'
  ) then raise exception 'Active sign-in required'; end if;
  return query
  select p."planID", count(distinct s."userID") filter (
    where exists (
      select 1 from public."Payment" pay
      where pay."subID" = s."subID" and pay."userID" = s."userID"
        and pay."workflowStatus" = 'Verified'
    )
  )
  from public."MembershipPlan" p
  left join public."UserSubscription" s on s."planID" = p."planID"
  where not p.archived
  group by p."planID";
end $$;
revoke all on function pulse_private.membership_plan_popularity() from public, anon, authenticated;
grant usage on schema pulse_private to authenticated;
grant execute on function pulse_private.membership_plan_popularity() to authenticated;

create or replace function public.membership_plan_popularity()
returns table(plan_id uuid, buyer_count bigint)
language sql stable security invoker set search_path = '' as $$
  select * from pulse_private.membership_plan_popularity();
$$;
revoke all on function public.membership_plan_popularity() from public, anon, authenticated;
grant execute on function public.membership_plan_popularity() to authenticated;
notify pgrst, 'reload schema';
commit;
