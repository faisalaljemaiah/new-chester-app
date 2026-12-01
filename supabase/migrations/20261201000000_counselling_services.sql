-- MindWell is a counselling and psychotherapy clinic, with no psychiatry. Practitioners now
-- offer one or more counselling services instead of belonging to a discipline, and each
-- booking records which service the session is for.

alter table public.practitioners
  add column services text[] not null default '{individual}'
    check (cardinality(services) >= 1 and services <@ array['individual', 'psychologist', 'family', 'child']);
alter table public.practitioners drop column discipline;

-- Practitioners (or an admin) choose which services they offer.
grant update (services) on public.practitioners to authenticated;

alter table public.appointments
  add column service text not null default 'individual'
    check (service in ('individual', 'psychologist', 'family', 'child'));

drop function public.book_appointment(uuid, date, text, text);
create function public.book_appointment(
  p_practitioner uuid, p_date date, p_time text, p_mode text default 'video', p_service text default null
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_patient public.patients;
  v_pract public.practitioners;
  v_service text;
  v_start timestamptz;
  v_id uuid;
begin
  if public.my_role() is distinct from 'patient' then raise exception 'Only patients can book sessions'; end if;
  if p_time !~ '^\d{2}:\d{2}$' then raise exception 'Invalid time'; end if;
  if p_mode not in ('video', 'audio', 'chat') then raise exception 'Invalid session type'; end if;

  select * into v_patient from public.patients where id = auth.uid();
  select * into v_pract from public.practitioners where id = p_practitioner and active;
  if v_patient.id is null then raise exception 'Finish creating your account first'; end if;
  if v_pract.id is null then raise exception 'This specialist is not taking bookings'; end if;
  if v_patient.primary_practitioner_id is not null and v_patient.primary_practitioner_id <> v_pract.id then
    raise exception 'You can book only with your own practitioner. To see someone else, request a change of practitioner.';
  end if;
  v_service := coalesce(p_service, v_pract.services[1]);
  if not v_service = any (v_pract.services) then raise exception 'This practitioner doesn''t offer that service'; end if;
  if not public.is_offered_slot(v_pract, p_date, p_time) then raise exception 'That time is not available'; end if;

  v_start := (p_date + p_time::time) at time zone v_pract.time_zone;
  if v_start <= now() then raise exception 'That time has passed'; end if;

  begin
    insert into public.appointments (patient_id, patient_name, practitioner_id, practitioner_name, start_at, end_at, mode, service)
    values (v_patient.id, v_patient.display_name, v_pract.id, v_pract.display_name, v_start,
            v_start + make_interval(mins => v_pract.session_minutes), p_mode, v_service)
    returning id into v_id;
  exception when unique_violation then
    raise exception 'That time was just taken. Please pick another.';
  end;

  -- The first booking makes this the patient's practitioner.
  insert into public.care_team (patient_id, practitioner_id) values (v_patient.id, v_pract.id) on conflict do nothing;
  update public.patients set primary_practitioner_id = v_pract.id
    where id = v_patient.id and primary_practitioner_id is null;
  insert into public.conversations (patient_id, practitioner_id) values (v_patient.id, v_pract.id) on conflict do nothing;
  return v_id;
end $$;

drop function public.promote_to_practitioner(text, text, text, text, boolean);
create function public.promote_to_practitioner(
  p_email text, p_display_name text, p_title text, p_services text[] default '{individual}',
  p_make_admin boolean default false
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_id uuid;
begin
  -- No signed-in user means the SQL editor or another trusted connection (that's how the
  -- first admin is set up). Apps always call this as a signed-in user.
  if auth.uid() is not null and not public.is_admin() then
    raise exception 'Only admins can add practitioners';
  end if;
  select id into v_id from auth.users where lower(email) = lower(trim(p_email));
  if v_id is null then
    raise exception 'No account with that email yet. Invite them first from Supabase (Authentication > Users > Invite).';
  end if;
  update public.profiles
    set role = case when p_make_admin then 'admin' else 'practitioner' end, display_name = p_display_name
    where id = v_id;
  insert into public.practitioners (id, display_name, services, title, weekly_hours)
  values (v_id, p_display_name, p_services, p_title,
          -- Sunday to Thursday, 16:00 to 22:00. Practitioners adjust this in the dashboard.
          '{"0":[{"start":"16:00","end":"22:00"}],"1":[{"start":"16:00","end":"22:00"}],"2":[{"start":"16:00","end":"22:00"}],"3":[{"start":"16:00","end":"22:00"}],"4":[{"start":"16:00","end":"22:00"}]}')
  on conflict (id) do update set display_name = excluded.display_name, services = excluded.services,
    title = excluded.title, active = true;
  -- Staff don't need a patient file unless they already have sessions as a patient.
  delete from public.patients p where p.id = v_id
    and not exists (select 1 from public.appointments where patient_id = v_id);
  return v_id;
end $$;

revoke execute on function public.book_appointment(uuid, date, text, text, text) from public, anon;
revoke execute on function public.promote_to_practitioner(text, text, text, text[], boolean) from public, anon;
grant execute on function
  public.book_appointment(uuid, date, text, text, text),
  public.promote_to_practitioner(text, text, text, text[], boolean)
to authenticated;
