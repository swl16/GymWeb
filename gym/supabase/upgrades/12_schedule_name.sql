-- Persist the staff-entered schedule name directly on the underlying table.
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
  set "classNameSnapshot"=trim(payload->>'name'),
      description=coalesce(payload->>'description','')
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
