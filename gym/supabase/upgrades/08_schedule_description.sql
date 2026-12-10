-- Add a description to each class schedule, separate from the class type description.
alter table public."ClassSchedule"
  add column if not exists description text not null default ''::text;

create or replace view public."class_schedules" with(security_invoker=true) as
select
  "scheduleID" as id,
  "classNameSnapshot" as name,
  "startsAt" as starts_at,
  "endsAt" as ends_at,
  "trainerNameSnapshot" as trainer,
  room::text as room,
  fee,
  "maxCapacity" as capacity,
  "classStatus" as status,
  "trainerID" as trainer_id,
  "classID" as class_id,
  "scheduleDate" as schedule_date,
  "startTime" as start_time,
  "endTime" as end_time,
  "currentBooked" as current_booked,
  description
from public."ClassSchedule";

create or replace function public.write_compatible_schedule()
returns trigger
language plpgsql
set search_path to ''
as $function$
begin
 if TG_OP='DELETE' then delete from public."ClassSchedule" where "scheduleID"=OLD.id;return OLD;end if;
 if NEW.room is null or trim(NEW.room)!~*'^(room[[:space:]]*)?(0?[1-9]|10)$' then raise exception 'Select a room from 1 to 10';end if;
 if TG_OP='INSERT' then
  NEW.id:=coalesce(NEW.id,gen_random_uuid());
  insert into public."ClassSchedule"("scheduleID","classNameSnapshot",description,"startsAt","endsAt","trainerNameSnapshot",room,fee,"maxCapacity","classStatus","trainerID","classID","currentBooked")
  values(NEW.id,NEW.name,coalesce(NEW.description,''),NEW.starts_at,NEW.ends_at,NEW.trainer,regexp_replace(NEW.room,'[^0-9]','','g')::integer,NEW.fee,NEW.capacity,coalesce(NEW.status,'Active'),NEW.trainer_id,NEW.class_id,coalesce(NEW.current_booked,0));
 else
  update public."ClassSchedule"
  set "classNameSnapshot"=NEW.name,description=coalesce(NEW.description,''),"startsAt"=NEW.starts_at,"endsAt"=NEW.ends_at,"trainerNameSnapshot"=NEW.trainer,room=regexp_replace(NEW.room,'[^0-9]','','g')::integer,fee=NEW.fee,"maxCapacity"=NEW.capacity,"classStatus"=NEW.status,"trainerID"=NEW.trainer_id,"classID"=NEW.class_id,"currentBooked"=NEW.current_booked
  where "scheduleID"=OLD.id;
 end if;
 return NEW;
end $function$;

create or replace function public.gym_action_v16(action text, payload jsonb default '{}'::jsonb)
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
declare uid uuid:=auth.uid(); w numeric;h numeric; result jsonb;
begin
 if uid is null or not exists(select 1 from profiles where id=uid and account_status='Active') then raise exception 'Active sign-in required';end if;
 if action='save_class_type' then
  if not public.is_staff() then raise exception 'Staff access required';end if;
  payload:=jsonb_set(payload,'{description}',to_jsonb(coalesce(payload->>'description','')));
 end if;
 if action in ('update_profile','set_measurements') and public.profile_role()='member' then
  w:=nullif(payload->>'weight','')::numeric;h:=nullif(payload->>'height','')::numeric;
  if w is not null and not(w>30 and w<300) then raise exception 'Weight must be greater than 30 and less than 300 kg';end if;
  if h is not null and not(h>1.30 and h<2.50) then raise exception 'Height must be greater than 1.30 and less than 2.50 meters';end if;
 end if;
 if action='save_class' then
  result:=public.gym_action_v5(action,payload);
  update public.class_schedules set description=coalesce(payload->>'description','') where id=(result->>'id')::uuid;
  return result;
 end if;
 return public.gym_action_v5(action,payload);
end $function$;
