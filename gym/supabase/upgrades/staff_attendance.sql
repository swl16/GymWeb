begin;

-- Staff-only pass inspection and assisted member attendance. QR payload remains opaque.
create or replace function pulse_private.staff_booking_attendance(booking uuid, direction text default null)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $fn$
declare b public.class_bookings; c public.class_schedules; v public.gym_attendance; m public.profiles; result jsonb := '{}'::jsonb;
begin
 if auth.uid() is null or not public.is_staff() or not exists(select 1 from public.profiles where id=auth.uid() and account_status='Active') then raise exception 'Active staff access required'; end if;
 if direction is not null and direction not in ('in','out') then raise exception 'Choose check in or check out';end if;
 select * into b from public.class_bookings where id=booking;
 if not found then raise exception 'Booking unavailable';end if;
 if direction is not null then
   select * into c from public.class_schedules where id=b.schedule_id for update;
   if direction='out' and now()<c.ends_at then raise exception 'Staff check-out is available after the class finishes';end if;
   result:=pulse_private.record_booking_attendance(booking,direction);
   if direction='in' then update public.booking_passes set redeemed_at=coalesce(redeemed_at,now()) where booking_id=booking;end if;
 else
   select * into c from public.class_schedules where id=b.schedule_id;
 end if;
 select * into m from public.profiles where id=b.user_id;
 select * into v from public.gym_attendance where booking_id=booking;
 return result || jsonb_build_object(
  'booking_id',b.id,'member_id',b.user_id,'member_name',m.name,'username',m.username,
  'class_name',c.name,'schedule_id',c.id,'starts_at',c.starts_at,'ends_at',c.ends_at,'room',c.room,
  'booking_status',b.status,'class_status',c.status,'check_in',v.check_in,'check_out',v.check_out,
  'attendance_status',case when v.check_out is not null then 'Checked out' when v.id is not null then 'Checked in' else 'Not checked in' end,
  'can_check_in',v.id is null and b.status='Booked' and c.status='Active' and now()>=c.starts_at-interval '30 minutes' and now()<=c.ends_at+interval '1 hour',
  'can_check_out',v.id is not null and v.check_out is null and now()>=c.ends_at
 );
end;
$fn$;
create or replace function pulse_private.inspect_booking_pass(pass_token uuid)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $fn$
declare bid uuid;
begin
 if auth.uid() is null or not public.is_staff() then raise exception 'Staff access required';end if;
 select booking_id into bid from public.booking_passes where token=pass_token;
 if bid is null then raise exception 'Invalid attendance pass';end if;
 return pulse_private.staff_booking_attendance(bid,null);
end;
$fn$;
create or replace function public.inspect_booking_pass(pass_token uuid)
returns jsonb language sql security invoker set search_path=public,pg_temp
as $fn$ select pulse_private.inspect_booking_pass(pass_token) $fn$;
create or replace function public.staff_booking_attendance(booking uuid, direction text)
returns jsonb language sql security invoker set search_path=public,pg_temp
as $fn$ select pulse_private.staff_booking_attendance(booking,direction) $fn$;

revoke all on function pulse_private.staff_booking_attendance(uuid,text) from public,anon,authenticated;
revoke all on function pulse_private.inspect_booking_pass(uuid) from public,anon,authenticated;
grant usage on schema pulse_private to authenticated;
grant execute on function pulse_private.staff_booking_attendance(uuid,text), pulse_private.inspect_booking_pass(uuid) to authenticated;
revoke all on function public.inspect_booking_pass(uuid), public.staff_booking_attendance(uuid,text) from public,anon,authenticated;
grant execute on function public.inspect_booking_pass(uuid), public.staff_booking_attendance(uuid,text) to authenticated;

notify pgrst, 'reload schema';
commit;
