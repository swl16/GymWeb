-- Existing rows keep their previous card-label category; staff can edit it explicitly.
begin;
alter table public."ClassType" add column category text;
update public."ClassType" set category=case when "className" like '%Yoga%' then 'Yoga' when "className" like '%HIIT%' then 'HIIT' else 'Strength' end;
alter table public."ClassType" alter column category set default 'Other';
alter table public."ClassType" alter column category set not null;
alter table public."ClassType" add constraint "ClassType_category_check" check (category in ('Strength','Yoga','HIIT','Other'));
create or replace view public.class_types with (security_invoker=true) as
select "classID" as id,"className" as name,fee,description,"defaultCapacity" as default_capacity,archived,category from public."ClassType";
-- public.gym_action(text,jsonb)
CREATE OR REPLACE FUNCTION public.gym_action(action text, payload jsonb DEFAULT '{}'::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare result jsonb; path text;
begin
 if action<>'save_class_type' then return public.gym_action_v16(action,payload);end if;
 if auth.uid() is null or not public.is_staff() then raise exception 'Staff access required';end if;
 if payload->>'category' is null or payload->>'category' not in ('Strength','Yoga','HIIT','Other') then raise exception 'Select a valid class category';end if;
 if payload ? 'image_path' then
  path:=nullif(payload->>'image_path','');
  if path is not null then
   if path !~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(jpg|png|webp)$' then raise exception 'Choose a valid uploaded class picture';end if;
   if not exists(select 1 from storage.objects where bucket_id='class-type-images' and name=path) then raise exception 'Picture upload is unavailable. Upload it again.';end if;
  end if;
 end if;
 result:=public.gym_action_v16(action,payload);
 update public."ClassType" set category=payload->>'category' where "classID"=(result->>'id')::uuid;
 if payload ? 'image_path' then
  update public."ClassType" set "imagePath"=path where "classID"=(result->>'id')::uuid;
 end if;
 return result;
end $function$
;

notify pgrst, 'reload schema';
commit;
