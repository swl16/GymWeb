-- Add a category to every class type.
alter table public."ClassType"
  add column if not exists category text not null default 'Other';

alter table public."ClassType"
  drop constraint if exists class_type_category_check;

alter table public."ClassType"
  add constraint class_type_category_check
  check (category in ('Strength','Yoga','HIIT','Cardio','Dance','Mobility','Other'));

create or replace view public."class_types" with(security_invoker=true) as
select
  "classID" as id,
  "className" as name,
  fee,
  description,
  "defaultCapacity" as default_capacity,
  archived,
  category
from public."ClassType";

create or replace function public.gym_action_v16(action text, payload jsonb default '{}'::jsonb)
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
declare uid uuid:=auth.uid(); w numeric;h numeric; result jsonb; rid uuid;
begin
 if uid is null or not exists(select 1 from profiles where id=uid and account_status='Active') then raise exception 'Active sign-in required';end if;
 if action='save_class_type' then
  if not public.is_staff() then raise exception 'Staff access required';end if;
  if payload->>'category' not in ('Strength','Yoga','HIIT','Cardio','Dance','Mobility','Other') then raise exception 'Select a valid class category';end if;
  payload:=jsonb_set(payload,'{description}',to_jsonb(coalesce(payload->>'description','')));
  if nullif(payload->>'id','') is null then
   insert into public."ClassType"("className",category,fee,description,"defaultCapacity")
   values(trim(payload->>'name'),payload->>'category',(payload->>'fee')::numeric,trim(payload->>'description'),(payload->>'default_capacity')::int)
   returning "classID" into rid;
  else
   update public."ClassType"
   set "className"=trim(payload->>'name'),category=payload->>'category',fee=(payload->>'fee')::numeric,description=trim(payload->>'description'),"defaultCapacity"=(payload->>'default_capacity')::int
   where "classID"=(payload->>'id')::uuid and not archived
   returning "classID" into rid;
   if rid is null then raise exception 'Class type not found';end if;
  end if;
  return jsonb_build_object('id',rid);
 end if;
 if action='delete_class_type' then
  if not public.is_staff() then raise exception 'Staff access required';end if;
  if exists(select 1 from public.class_schedules where class_id=(payload->>'id')::uuid and status='Active' and starts_at>now()) then
   raise exception 'Delete all upcoming active classes before deleting this class type';
  end if;
  update public."ClassType" set archived=true where "classID"=(payload->>'id')::uuid and not archived;
  if not found then raise exception 'Class type unavailable';end if;
  return jsonb_build_object('id',(payload->>'id')::uuid);
 end if;
 if action in ('update_profile','set_measurements') and public.profile_role()='member' then
  w:=nullif(payload->>'weight','')::numeric;h:=nullif(payload->>'height','')::numeric;
  if w is not null and not(w>30 and w<300) then raise exception 'Weight must be greater than 30 and less than 300 kg';end if;
  if h is not null and not(h>1.30 and h<2.50) then raise exception 'Height must be greater than 1.30 and less than 2.50 meters';end if;
 end if;
 if action='save_class' then
  result:=public.gym_action_v5(action,payload);
  update public."ClassSchedule"
  set "classNameSnapshot"=trim(payload->>'name'),description=coalesce(payload->>'description','')
  where "scheduleID"=(result->>'id')::uuid;
  return result;
 end if;
 return public.gym_action_v5(action,payload);
end $function$;

create or replace function public.gym_action(action text, payload jsonb default '{}'::jsonb)
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
declare result jsonb; path text;
begin
 if action='save_class' then
  result:=public.gym_action_v16(action,payload);
  update public."ClassSchedule"
  set "classNameSnapshot"=trim(payload->>'name'),description=coalesce(payload->>'description','')
  where "scheduleID"=(result->>'id')::uuid;
  return result;
 end if;
 if action<>'save_class_type' then return public.gym_action_v16(action,payload);end if;
 if auth.uid() is null or not public.is_staff() then raise exception 'Staff access required';end if;
 if payload ? 'image_path' then
  path:=nullif(payload->>'image_path','');
  if path is not null then
   if path !~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(jpg|png|webp)$' then raise exception 'Choose a valid uploaded class picture';end if;
   if not exists(select 1 from storage.objects where bucket_id='class-type-images' and name=path) then raise exception 'Picture upload is unavailable. Upload it again.';end if;
  end if;
 end if;
 result:=public.gym_action_v16(action,payload);
 if payload ? 'image_path' then
  update public."ClassType" set "imagePath"=path where "classID"=(result->>'id')::uuid;
 end if;
 return result;
end $function$;
