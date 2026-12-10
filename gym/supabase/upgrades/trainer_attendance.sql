begin;

-- Trainer teaching attendance stays separate from member GymAttendance.
create table public."TrainerAttendance" (
  "attendanceID" uuid primary key default gen_random_uuid(),
  "trainerID" uuid not null references public."Trainer"("trainerID") on delete cascade,
  "scheduleID" uuid not null references public."ClassSchedule"("scheduleID") on delete cascade,
  "checkInTime" timestamptz not null default now(),
  "checkOutTime" timestamptz,
  unique ("scheduleID", "trainerID"),
  check ("checkOutTime" is null or "checkOutTime" >= "checkInTime")
);
create index trainer_attendance_trainer_idx on public."TrainerAttendance"("trainerID");

-- A private writer fixes server timestamps and authorises only the assigned trainer.
create schema if not exists pulse_private;
create or replace function pulse_private.record_trainer_attendance(schedule uuid, direction text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $fn$
declare uid uuid := auth.uid(); c public."ClassSchedule"; v public."TrainerAttendance";
begin
  if uid is null or public.profile_role() <> 'trainer' or not exists(select 1 from public.profiles where id=uid and account_status='Active') then
    raise exception 'Active trainer account required';
  end if;
  if direction is null or direction not in ('in','out') then raise exception 'Invalid attendance direction'; end if;
  select * into c from public."ClassSchedule" where "scheduleID"=schedule for update;
  if not found or c."trainerID" is distinct from uid then raise exception 'Only the assigned trainer can check in or out'; end if;
  select * into v from public."TrainerAttendance" where "scheduleID"=schedule and "trainerID"=uid for update;
  if direction='in' then
    if v."attendanceID" is not null then return to_jsonb(v); end if;
    if c."classStatus" <> 'Active' then raise exception 'Only active classes can be checked in'; end if;
    if now() < c."startsAt" - interval '30 minutes' or now() >= c."endsAt" then
      raise exception 'Check-in opens 30 minutes before class and closes when class ends';
    end if;
    insert into public."TrainerAttendance"("trainerID","scheduleID","checkInTime") values(uid,schedule,now()) returning * into v;
  else
    if v."attendanceID" is null then raise exception 'Check in before checking out'; end if;
    if v."checkOutTime" is not null then return to_jsonb(v); end if;
    if now() < c."endsAt" then raise exception 'Check-out is available after the class finishes'; end if;
    update public."TrainerAttendance" set "checkOutTime"=now() where "attendanceID"=v."attendanceID" returning * into v;
  end if;
  return to_jsonb(v);
end;
$fn$;
create or replace function public.record_trainer_attendance(schedule uuid, direction text)
returns jsonb language sql security invoker set search_path = public, pg_temp
as $fn$ select pulse_private.record_trainer_attendance(schedule,direction) $fn$;

alter table public."TrainerAttendance" enable row level security;
revoke all on public."TrainerAttendance" from public, anon, authenticated;
grant select on public."TrainerAttendance" to authenticated;
grant all on public."TrainerAttendance" to service_role;
create policy trainer_attendance_read on public."TrainerAttendance" for select to authenticated
  using (exists(select 1 from public.profiles where id=(select auth.uid()) and account_status='Active') and ("trainerID"=(select auth.uid()) or public.is_staff()));
revoke all on function pulse_private.record_trainer_attendance(uuid,text) from public,anon,authenticated;
grant usage on schema pulse_private to authenticated;
grant execute on function pulse_private.record_trainer_attendance(uuid,text) to authenticated;
revoke all on function public.record_trainer_attendance(uuid,text) from public,anon,authenticated;
grant execute on function public.record_trainer_attendance(uuid,text) to authenticated;

notify pgrst, 'reload schema';
commit;
