-- Diaspora Connect: database schema for Supabase.
--
-- Run this once in the Supabase SQL editor (Database > SQL editor > New query),
-- then run seed.sql to load the existing data. Safe to re-run.
--
-- Each collection the app uses is a table of JSON records. The `data` column
-- holds the record exactly as the app uses it; `member_id` records which member
-- owns it, so the access rules below can check ownership.

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array[
    'members', 'professionals', 'jobs', 'businesses', 'consular_cases', 'referrals',
    'events', 'news', 'youth_posts', 'staff', 'chat_messages', 'reports',
    'audit_log', 'broadcasts', 'site_settings', 'alerts', 'job_applications'
  ] loop
    execute format(
      'create table if not exists public.%I (
         id text primary key,
         data jsonb not null default ''{}''::jsonb,
         member_id text,
         created_at timestamptz not null default now(),
         updated_at timestamptz not null default now()
       )', t);
    execute format('alter table public.%I enable row level security', t);
    execute format('create index if not exists %I on public.%I (member_id)', t || '_member_id_idx', t);
  end loop;
end $$;

-- Members and staff are linked to their Supabase Auth login.
alter table public.members add column if not exists auth_uid uuid unique references auth.users (id) on delete set null;
alter table public.staff add column if not exists auth_uid uuid unique references auth.users (id) on delete set null;
alter table public.professionals add column if not exists auth_uid uuid unique references auth.users (id) on delete set null;
create index if not exists professionals_email_idx on public.professionals (lower(data ->> 'email'));
create index if not exists members_email_idx on public.members (lower(data ->> 'email'));
create index if not exists staff_email_idx on public.staff (lower(data ->> 'email'));

-- ---------------------------------------------------------------------------
-- Who is signed in?
-- ---------------------------------------------------------------------------
create or replace function public.current_member_id() returns text
language sql stable security definer set search_path = public as $$
  select id from members where auth_uid = auth.uid() limit 1
$$;

create or replace function public.member_is_active() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from members
    where auth_uid = auth.uid()
      and coalesce(data ->> 'status', 'active') not in ('suspended', 'removed')
  )
$$;

create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from staff
    where auth_uid = auth.uid() and coalesce((data ->> 'active')::boolean, true)
  )
$$;

-- Commission desk staff, plus master admins (who can also use the desk).
create or replace function public.is_commission() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from staff
    where auth_uid = auth.uid() and coalesce((data ->> 'active')::boolean, true)
      and (data ->> 'area' = 'commission' or data ->> 'role' = 'Master admin')
  )
$$;

create or replace function public.is_master_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from staff
    where auth_uid = auth.uid() and coalesce((data ->> 'active')::boolean, true)
      and data ->> 'role' = 'Master admin'
  )
$$;

-- True when the change comes from the SQL editor or a service key rather than
-- a signed-in browser. The guards below leave those changes alone.
create or replace function public.is_backend_session() returns boolean
language sql stable as $$
  select coalesce(auth.role(), '') not in ('authenticated', 'anon')
      -- Set only inside the referral functions below, which do their own checks.
      or coalesce(current_setting('app.trusted', true), '') = 'on'
$$;

-- Professionals (lawyers, doctors and so on) have their own logins.
create or replace function public.current_professional_id() returns text
language sql stable security definer set search_path = public as $$
  select id from professionals where auth_uid = auth.uid() limit 1
$$;

create or replace function public.is_verified_professional() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from professionals
    where auth_uid = auth.uid() and data ->> 'verificationStatus' = 'verified'
  )
$$;

-- What the app needs to know about the person signed in.
create or replace function public.my_identity() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'memberId', (select id from members where auth_uid = auth.uid()),
    'memberStatus', (select coalesce(data ->> 'status', 'active') from members where auth_uid = auth.uid()),
    'staffId', (select id from staff where auth_uid = auth.uid() and coalesce((data ->> 'active')::boolean, true)),
    'staffArea', (select data ->> 'area' from staff where auth_uid = auth.uid()),
    'staffRole', (select data ->> 'role' from staff where auth_uid = auth.uid()),
    'professionalId', (select id from professionals where auth_uid = auth.uid()),
    'professionalStatus', (select data ->> 'verificationStatus' from professionals where auth_uid = auth.uid())
  )
$$;

-- Names and cities of other members, for chat, the youth board and so on.
-- Contact details and ID numbers are never included, and professionals can't
-- use it (so a confidential request can't be traced back to a name).
create or replace function public.member_directory() returns table (id text, data jsonb)
language sql stable security definer set search_path = public as $$
  select m.id, jsonb_build_object(
    'id', m.id,
    'fullName', m.data -> 'fullName',
    'city', m.data -> 'city',
    'isYouth', m.data -> 'isYouth',
    'status', m.data -> 'status',
    'verificationStatus', m.data -> 'verificationStatus',
    'joinedAt', m.data -> 'joinedAt',
    'photo', m.data -> 'photo'
  )
  from members m
  where public.current_member_id() is not null or public.is_staff()
$$;

-- Referral settings (from site settings, with defaults).
create or replace function public.pro_bono_per_year() returns int
language sql stable security definer set search_path = public as $$
  select coalesce((select (data ->> 'proBonoPerYear')::int from site_settings where id = 'site'), 5)
$$;

create or replace function public.service_fee_percent() returns numeric
language sql stable security definer set search_path = public as $$
  select coalesce((select (data ->> 'serviceFeePercent')::numeric from site_settings where id = 'site'), 20)
$$;

-- Pro bono cases a professional has taken on this calendar year.
create or replace function public.pro_bono_used(p_professional text) returns int
language sql stable security definer set search_path = public as $$
  select count(*)::int from referrals
  where data ->> 'matchedProfessionalId' = p_professional
    and coalesce((data ->> 'proBono')::boolean, false)
    and data ->> 'status' <> 'Withdrawn'
    and date_part('year', coalesce((data ->> 'matchedAt')::timestamptz, created_at)) = date_part('year', now())
$$;

-- Verified professionals as members see them when searching: profile, city,
-- fees and pro bono availability, but no email or phone number.
create or replace function public.professional_directory() returns table (id text, data jsonb)
language sql stable security definer set search_path = public as $$
  select p.id, (p.data - 'email' - 'phone') || jsonb_build_object(
    'proBonoUsed', public.pro_bono_used(p.id),
    'proBonoPerYear', public.pro_bono_per_year()
  )
  from professionals p
  where p.data ->> 'verificationStatus' = 'verified'
    and auth.uid() is not null
$$;

revoke execute on function public.member_directory() from anon;

-- Copy the listed keys from `src` over `dst` (removing them if `src` lacks them).
create or replace function public.keep_keys(dst jsonb, src jsonb, keys text[]) returns jsonb
language plpgsql immutable as $$
declare k text;
begin
  foreach k in array keys loop
    dst := dst - k;
    if src ? k then dst := dst || jsonb_build_object(k, src -> k); end if;
  end loop;
  return dst;
end $$;

-- ---------------------------------------------------------------------------
-- Guards: what members may change on their own records
-- ---------------------------------------------------------------------------
create or replace function public.touch_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

create or replace function public.guard_members() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if public.is_backend_session() or public.is_staff() then return new; end if;
  -- A member may edit their phone, city and Youth Connection choice, nothing else.
  new.auth_uid := old.auth_uid;
  new.member_id := old.member_id;
  new.data := public.keep_keys(new.data, old.data, array[
    'id', 'email', 'idRef', 'idDoc', 'verificationStatus', 'status', 'statusNote',
    'chatMuted', 'warnings', 'joinedAt', 'isProfessional', 'fullName', 'reminders'
  ]);
  return new;
end $$;

create or replace function public.guard_consular_cases() returns trigger
language plpgsql security definer set search_path = public as $$
declare me text := public.current_member_id();
begin
  if public.is_backend_session() or public.is_commission() then return new; end if;
  if tg_op = 'INSERT' then
    new.member_id := me;
    new.data := (new.data - 'issuedDocuments' - 'issued') || jsonb_build_object('memberId', me, 'status', 'Submitted');
    return new;
  end if;
  new.member_id := old.member_id;
  -- Documents and details the Commission issues are the Commission's alone.
  new.data := public.keep_keys(new.data, old.data, array['issuedDocuments', 'issued', 'declaration']);
  new.data := new.data || jsonb_build_object('memberId', old.data -> 'memberId', 'id', old.data -> 'id', 'caseRef', old.data -> 'caseRef', 'type', old.data -> 'type');
  -- Members can only withdraw; every other status change is the Commission's.
  if new.data ->> 'status' is distinct from old.data ->> 'status' and new.data ->> 'status' <> 'Withdrawn' then
    new.data := jsonb_set(new.data, '{status}', old.data -> 'status');
  end if;
  -- Fees are non-refundable: members can't change payment details.
  new.data := public.keep_keys(new.data, old.data, array['payment']);
  return new;
end $$;

-- Verified, available professionals a request goes to: same profession and
-- country, and the same city unless the member chose "any city".
create or replace function public.matching_professionals(p_category text, p_country text, p_city text)
returns setof public.professionals
language sql stable security definer set search_path = public as $$
  select * from professionals p
  where p.data ->> 'verificationStatus' = 'verified'
    and coalesce(p.data ->> 'availability', 'available') <> 'unavailable'
    and p.data ->> 'category' = p_category
    and (coalesce(p_country, '') = '' or p.data ->> 'country' = p_country)
    and (coalesce(p_city, '') = '' or p.data ->> 'city' = p_city)
$$;

create or replace function public.guard_referrals() returns trigger
language plpgsql security definer set search_path = public as $$
declare me text := public.current_member_id();
begin
  if public.is_backend_session() or public.is_commission() then return new; end if;
  if tg_op = 'INSERT' then
    new.member_id := me;
    new.data := new.data || jsonb_build_object(
      'memberId', me, 'status', 'Open', 'offers', '[]'::jsonb, 'declinedBy', '[]'::jsonb,
      'matchedProfessionalId', null, 'matchedAt', null, 'professionalContact', null,
      'payment', null, 'proBono', false,
      'sentTo', (select count(*) from public.matching_professionals(
        new.data ->> 'category', new.data ->> 'country', new.data ->> 'city'))
    );
    return new;
  end if;
  -- Offers, matching and payment only change through the referral functions below.
  new.member_id := old.member_id;
  new.data := public.keep_keys(new.data, old.data, array[
    'id', 'memberId', 'category', 'otherCategory', 'country', 'city', 'hardship', 'offers', 'declinedBy',
    'matchedProfessionalId', 'matchedAt', 'professionalContact', 'payment', 'proBono', 'sentTo'
  ]);
  if new.data ->> 'status' is distinct from old.data ->> 'status' and new.data ->> 'status' <> 'Withdrawn' then
    new.data := jsonb_set(new.data, '{status}', old.data -> 'status');
  end if;
  return new;
end $$;

-- Professionals edit their own profile, but not who they are or their status.
create or replace function public.guard_professionals() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if public.is_backend_session() or public.is_staff() then return new; end if;
  new.auth_uid := old.auth_uid;
  new.data := public.keep_keys(new.data, old.data, array[
    'id', 'email', 'verificationStatus', 'category', 'country', 'regulator', 'registrationNumber', 'joinedAt'
  ]);
  return new;
end $$;

-- Jobs and businesses posted by members wait for review.
create or replace function public.guard_listings() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  me text := public.current_member_id();
  apps jsonb;
begin
  if public.is_backend_session() or public.is_staff() then return new; end if;
  if tg_op = 'INSERT' then
    new.member_id := me;
    new.data := new.data || jsonb_build_object('postedBy', me, 'status', 'pending');
    if tg_table_name = 'jobs' then new.data := new.data || '{"applicants": []}'::jsonb; end if;
    return new;
  end if;
  -- On a job, a member may only add themselves to the applicants.
  apps := coalesce(old.data -> 'applicants', '[]'::jsonb);
  if tg_table_name = 'jobs' and me is not null
     and coalesce(new.data -> 'applicants', '[]'::jsonb) @> to_jsonb(me)
     and not apps @> to_jsonb(me) then
    apps := apps || to_jsonb(me);
  end if;
  new.member_id := old.member_id;
  new.data := case when tg_table_name = 'jobs' then old.data || jsonb_build_object('applicants', apps) else old.data end;
  return new;
end $$;

create or replace function public.guard_owned_insert() returns trigger
language plpgsql security definer set search_path = public as $$
declare me text := public.current_member_id();
begin
  if public.is_backend_session() or public.is_staff() then return new; end if;
  new.member_id := me;
  if tg_table_name = 'youth_posts' then
    new.data := new.data || jsonb_build_object('memberId', me);
  elsif tg_table_name = 'reports' then
    new.data := new.data || jsonb_build_object('byMemberId', me, 'status', 'open');
  end if;
  return new;
end $$;

-- Chat: posts are checked against the banned-words list on the server too.
create or replace function public.guard_chat_messages() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  me text := public.current_member_id();
  hits text[];
begin
  if public.is_backend_session() or public.is_staff() then return new; end if;
  if tg_op = 'INSERT' then
    if not public.member_is_active()
       or coalesce((select (data ->> 'chatMuted')::boolean from members where id = me), false) then
      raise exception 'You cannot post in community chat at the moment.';
    end if;
    new.member_id := me;
    new.data := (new.data - 'flagged' - 'flagSource' - 'flagReason' - 'modStatus' - 'reportedBy' - 'handledAt'
                          - 'pinned' - 'pinnedAt' - 'pinnedBy')
      || jsonb_build_object('memberId', me);
    -- A member may ask for their message to be a must-see; staff decide.
    if new.data ->> 'pinRequest' = 'pending' then
      new.data := new.data || jsonb_build_object('pinRequestedAt', now());
    else
      new.data := new.data - 'pinRequest' - 'pinRequestedAt';
    end if;
    select array_agg(w) into hits
    from jsonb_array_elements_text(coalesce((select data -> 'bannedWords' from site_settings where id = 'site'), '[]'::jsonb)) as w
    where length(trim(w)) > 0 and position(lower(trim(w)) in lower(new.data ->> 'text')) > 0;
    if hits is not null then
      new.data := new.data || jsonb_build_object(
        'flagged', true, 'flagSource', 'auto', 'modStatus', 'open',
        'flagReason', 'Matched banned phrases: ' || array_to_string(hits, ', '));
    end if;
    return new;
  end if;
  new.member_id := old.member_id;
  -- The author may ask for a must-see pin (once; staff approve or reject it).
  if old.member_id = me and new.data ->> 'pinRequest' = 'pending'
     and coalesce(old.data ->> 'pinRequest', '') not in ('pending', 'approved')
     and not coalesce((old.data ->> 'pinned')::boolean, false) then
    new.data := old.data || jsonb_build_object('pinRequest', 'pending', 'pinRequestedAt', now());
    return new;
  end if;
  -- Otherwise members can only report a message; moderators decide what happens to it.
  new.data := old.data || jsonb_build_object(
    'flagged', true,
    'flagSource', coalesce(old.data -> 'flagSource', '"report"'::jsonb),
    'flagReason', coalesce(old.data -> 'flagReason', new.data -> 'flagReason', '"Reported by a member"'::jsonb),
    'reportedBy', coalesce(old.data -> 'reportedBy', to_jsonb(me)),
    'modStatus', case when old.data ->> 'modStatus' = 'removed' then '"removed"'::jsonb else '"open"'::jsonb end
  );
  return new;
end $$;

create or replace function public.guard_staff() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if public.is_backend_session() then return new; end if;
  -- The login link is set only by sign-up, never from the browser.
  if tg_op = 'UPDATE' then new.auth_uid := old.auth_uid; else new.auth_uid := null; end if;
  return new;
end $$;

do $$
declare t text;
begin
  foreach t in array array[
    'members', 'professionals', 'jobs', 'businesses', 'consular_cases', 'referrals',
    'events', 'news', 'youth_posts', 'staff', 'chat_messages', 'reports',
    'audit_log', 'broadcasts', 'site_settings', 'alerts', 'job_applications'
  ] loop
    execute format('drop trigger if exists touch_updated_at on public.%I', t);
    execute format('create trigger touch_updated_at before update on public.%I for each row execute function public.touch_updated_at()', t);
  end loop;
end $$;

-- Alerts: a member's report is always theirs and always starts hidden ("pending").
create or replace function public.guard_alerts() returns trigger
language plpgsql security definer set search_path = public as $$
declare me text := public.current_member_id();
begin
  if public.is_backend_session() or public.is_staff() then return new; end if;
  if tg_op = 'INSERT' then
    if me is null or not public.member_is_active() then
      raise exception 'Only active members can report an alert';
    end if;
    new.member_id := me;
    new.data := (new.data - 'approvedAt' - 'approvedBy' - 'reviewedAt' - 'reviewedBy' - 'rejectReason' - 'expiresAt' - 'endedAt')
      || jsonb_build_object('id', new.id, 'memberId', me, 'status', 'pending', 'submittedAt', now());
    return new;
  end if;
  -- Members can't edit an alert after sending it.
  return old;
end $$;

-- Job applications: always the applicant's own; the job's poster may only change the status.
create or replace function public.guard_job_applications() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  me text := public.current_member_id();
  poster text;
begin
  if public.is_backend_session() or public.is_staff() then return new; end if;
  if tg_op = 'INSERT' then
    if me is null or not public.member_is_active() then
      raise exception 'Only active members can apply';
    end if;
    new.member_id := me;
    new.data := (new.data - 'statusAt') || jsonb_build_object('id', new.id, 'memberId', me, 'status', 'Submitted', 'submittedAt', now());
    return new;
  end if;
  select j.member_id into poster from jobs j where j.id = old.data ->> 'jobId';
  if poster is not null and poster = me then
    new.member_id := old.member_id;
    new.data := old.data || jsonb_build_object('status', new.data -> 'status', 'statusAt', now());
    return new;
  end if;
  return old;
end $$;

drop trigger if exists guard on public.members;
create trigger guard before update on public.members for each row execute function public.guard_members();
drop trigger if exists guard on public.consular_cases;
create trigger guard before insert or update on public.consular_cases for each row execute function public.guard_consular_cases();
drop trigger if exists guard on public.referrals;
create trigger guard before insert or update on public.referrals for each row execute function public.guard_referrals();
drop trigger if exists guard on public.jobs;
create trigger guard before insert or update on public.jobs for each row execute function public.guard_listings();
drop trigger if exists guard on public.businesses;
create trigger guard before insert or update on public.businesses for each row execute function public.guard_listings();
drop trigger if exists guard on public.youth_posts;
create trigger guard before insert on public.youth_posts for each row execute function public.guard_owned_insert();
drop trigger if exists guard on public.reports;
create trigger guard before insert on public.reports for each row execute function public.guard_owned_insert();
drop trigger if exists guard on public.chat_messages;
create trigger guard before insert or update on public.chat_messages for each row execute function public.guard_chat_messages();
drop trigger if exists guard on public.staff;
create trigger guard before insert or update on public.staff for each row execute function public.guard_staff();
drop trigger if exists guard on public.alerts;
create trigger guard before insert or update on public.alerts for each row execute function public.guard_alerts();
drop trigger if exists guard on public.job_applications;
create trigger guard before insert or update on public.job_applications for each row execute function public.guard_job_applications();
drop trigger if exists guard on public.professionals;
create trigger guard before update on public.professionals for each row execute function public.guard_professionals();

-- ---------------------------------------------------------------------------
-- Access rules (row-level security)
-- ---------------------------------------------------------------------------
do $$
declare r record;
begin
  -- Start clean so re-running this file never leaves old rules behind.
  for r in select policyname, tablename from pg_policies where schemaname = 'public' loop
    execute format('drop policy if exists %I on public.%I', r.policyname, r.tablename);
  end loop;
end $$;

-- Members: your own record; staff see everyone.
create policy "read own or staff" on public.members for select to authenticated
  using (auth_uid = auth.uid() or public.is_staff());
create policy "update own or staff" on public.members for update to authenticated
  using (auth_uid = auth.uid() or public.is_staff());
create policy "staff create" on public.members for insert to authenticated with check (public.is_staff());
create policy "staff delete" on public.members for delete to authenticated using (public.is_staff());

-- Consular cases and referrals: the member who made them, and Commission staff.
create policy "read own or commission" on public.consular_cases for select to authenticated
  using (member_id = public.current_member_id() or public.is_commission());
create policy "members create own" on public.consular_cases for insert to authenticated
  with check (public.is_commission() or (public.current_member_id() is not null and public.member_is_active()));
create policy "update own or commission" on public.consular_cases for update to authenticated
  using (member_id = public.current_member_id() or public.is_commission());
create policy "commission delete" on public.consular_cases for delete to authenticated using (public.is_commission());

create policy "read own or commission" on public.referrals for select to authenticated
  using (member_id = public.current_member_id() or public.is_commission());
create policy "members create own" on public.referrals for insert to authenticated
  with check (public.is_commission() or (public.current_member_id() is not null and public.member_is_active()));
create policy "update own or commission" on public.referrals for update to authenticated
  using (member_id = public.current_member_id() or public.is_commission());
create policy "commission delete" on public.referrals for delete to authenticated using (public.is_commission());

-- Verified professionals: signed-in members can see them; staff manage them.
-- Professionals: full records for staff and for the professional themselves.
-- Members search through professional_directory(), which hides contact details.
create policy "own or staff read" on public.professionals for select to authenticated
  using (auth_uid = auth.uid() or public.is_staff());
create policy "own or staff update" on public.professionals for update to authenticated
  using (auth_uid = auth.uid() or public.is_staff());
create policy "staff create" on public.professionals for insert to authenticated with check (public.is_staff());
create policy "staff delete" on public.professionals for delete to authenticated using (public.is_staff());

-- Jobs and businesses: published ones for everyone signed in, your own, or staff.
create policy "read published, own or staff" on public.jobs for select to authenticated
  using (data ->> 'status' = 'published' or member_id = public.current_member_id() or public.is_staff());
create policy "members post" on public.jobs for insert to authenticated
  with check (public.is_staff() or (public.current_member_id() is not null and public.member_is_active()));
create policy "apply or staff" on public.jobs for update to authenticated
  using (public.is_staff() or (data ->> 'status' = 'published' and public.member_is_active()));
create policy "staff delete" on public.jobs for delete to authenticated using (public.is_staff());

create policy "read published, own or staff" on public.businesses for select to authenticated
  using (data ->> 'status' = 'published' or member_id = public.current_member_id() or public.is_staff());
create policy "members post" on public.businesses for insert to authenticated
  with check (public.is_staff() or (public.current_member_id() is not null and public.member_is_active()));
create policy "staff update" on public.businesses for update to authenticated using (public.is_staff());
create policy "staff delete" on public.businesses for delete to authenticated using (public.is_staff());

-- Events, news and site settings are public; staff edit them.
create policy "public read" on public.events for select to anon, authenticated using (true);
create policy "staff write" on public.events for all to authenticated using (public.is_staff()) with check (public.is_staff());
create policy "public read" on public.news for select to anon, authenticated using (true);
create policy "staff write" on public.news for all to authenticated using (public.is_staff()) with check (public.is_staff());
create policy "public read" on public.site_settings for select to anon, authenticated using (true);
create policy "staff write" on public.site_settings for all to authenticated using (public.is_staff()) with check (public.is_staff());

-- Youth board.
create policy "signed in read" on public.youth_posts for select to authenticated using (true);
create policy "members post" on public.youth_posts for insert to authenticated
  with check (public.is_staff() or (public.current_member_id() is not null and public.member_is_active()));
create policy "staff update" on public.youth_posts for update to authenticated using (public.is_staff());
create policy "own or staff delete" on public.youth_posts for delete to authenticated
  using (member_id = public.current_member_id() or public.is_staff());

-- Community chat.
create policy "signed in read" on public.chat_messages for select to authenticated using (true);
create policy "members post" on public.chat_messages for insert to authenticated
  with check (public.is_staff() or public.current_member_id() is not null);
create policy "report or moderate" on public.chat_messages for update to authenticated
  using (public.is_staff() or public.current_member_id() is not null);
create policy "staff delete" on public.chat_messages for delete to authenticated using (public.is_staff());

-- Reports from members.
create policy "own or staff read" on public.reports for select to authenticated
  using (member_id = public.current_member_id() or public.is_staff());
create policy "members report" on public.reports for insert to authenticated
  with check (public.is_staff() or public.current_member_id() is not null);
create policy "staff update" on public.reports for update to authenticated using (public.is_staff());
create policy "staff delete" on public.reports for delete to authenticated using (public.is_staff());

-- Broadcasts: members read them; staff send them.
create policy "signed in read" on public.broadcasts for select to authenticated using (true);
create policy "staff write" on public.broadcasts for all to authenticated using (public.is_staff()) with check (public.is_staff());

-- Alerts: members see confirmed alerts and their own reports; staff see and decide everything.
create policy "confirmed, own or staff" on public.alerts for select to authenticated
  using (public.is_staff() or member_id = public.current_member_id()
         or (data ->> 'status' = 'approved' and public.current_member_id() is not null));
create policy "members report" on public.alerts for insert to authenticated
  with check (public.is_staff() or public.current_member_id() is not null);
create policy "staff decide" on public.alerts for update to authenticated using (public.is_staff());
create policy "staff delete" on public.alerts for delete to authenticated using (public.is_staff());

-- Job applications: the applicant, the member who posted the job, and staff.
create policy "own, poster or staff read" on public.job_applications for select to authenticated
  using (public.is_staff() or member_id = public.current_member_id()
         or exists (select 1 from jobs j where j.id = job_applications.data ->> 'jobId' and j.member_id = public.current_member_id()));
create policy "members apply" on public.job_applications for insert to authenticated
  with check (public.is_staff() or public.current_member_id() is not null);
create policy "poster or staff update" on public.job_applications for update to authenticated
  using (public.is_staff() or exists (select 1 from jobs j where j.id = job_applications.data ->> 'jobId' and j.member_id = public.current_member_id()));
create policy "staff delete" on public.job_applications for delete to authenticated using (public.is_staff());

-- Staff accounts: visible to staff; only master admins change them.
create policy "staff read" on public.staff for select to authenticated using (public.is_staff());
create policy "master admin write" on public.staff for all to authenticated
  using (public.is_master_admin()) with check (public.is_master_admin());

-- Audit log: staff add entries and read them; nobody edits or deletes them.
create policy "staff read" on public.audit_log for select to authenticated using (public.is_staff());
create policy "staff add" on public.audit_log for insert to authenticated with check (public.is_staff());

-- ---------------------------------------------------------------------------
-- New logins: create or link the member / staff record
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  existing text;
  new_id text;
begin
  if meta ->> 'kind' = 'staff' then
    update staff set auth_uid = new.id
    where lower(data ->> 'email') = lower(new.email) and auth_uid is null
      and coalesce((data ->> 'active')::boolean, true);
    if not found then
      raise exception 'STAFF_NOT_INVITED';
    end if;
    return new;
  end if;

  if meta ->> 'kind' = 'professional' then
    -- Link an existing professional profile with this email, or create a new
    -- one waiting for the Commission to verify it.
    update professionals set auth_uid = new.id
    where lower(data ->> 'email') = lower(new.email) and auth_uid is null;
    if found then return new; end if;
    new_id := 'pro_' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 12);
    insert into professionals (id, auth_uid, data) values (
      new_id, new.id,
      jsonb_build_object(
        'id', new_id,
        'fullName', coalesce(meta ->> 'fullName', split_part(new.email, '@', 1)),
        'email', new.email,
        'phone', coalesce(meta ->> 'phone', ''),
        'category', coalesce(meta ->> 'category', 'Other'),
        'specialisms', coalesce(meta -> 'specialisms', '[]'::jsonb),
        'firm', coalesce(meta ->> 'firm', ''),
        'city', coalesce(meta ->> 'city', ''),
        'country', coalesce(meta ->> 'country', 'United Kingdom'),
        'bio', coalesce(meta ->> 'bio', ''),
        'regulator', coalesce(meta ->> 'regulator', ''),
        'registrationNumber', coalesce(meta ->> 'registrationNumber', ''),
        'yearsExperience', coalesce((meta ->> 'yearsExperience')::int, 0),
        'languages', coalesce(meta -> 'languages', '["English"]'::jsonb),
        'standardFee', coalesce((meta ->> 'standardFee')::numeric, 0),
        'platformFee', coalesce((meta ->> 'platformFee')::numeric, 0),
        'feeUnit', coalesce(meta ->> 'feeUnit', 'per consultation'),
        'availability', 'available',
        'verificationStatus', 'pending',
        'joinedAt', to_jsonb(now())
      )
    );
    return new;
  end if;

  -- An existing member record with this email (for example from the original
  -- data) is linked to the new login instead of creating a duplicate.
  select id into existing from members
  where lower(data ->> 'email') = lower(new.email) and auth_uid is null
  limit 1;
  if existing is not null then
    update members set auth_uid = new.id where id = existing;
    return new;
  end if;

  new_id := 'mem_' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 12);
  insert into members (id, auth_uid, member_id, data) values (
    new_id, new.id, new_id,
    jsonb_build_object(
      'id', new_id,
      'fullName', coalesce(meta ->> 'fullName', split_part(new.email, '@', 1)),
      'email', new.email,
      'city', coalesce(meta ->> 'city', ''),
      'phone', coalesce(meta ->> 'phone', ''),
      'isYouth', coalesce((meta ->> 'isYouth')::boolean, false),
      'isProfessional', false,
      'verificationStatus', 'pending',
      'joinedAt', to_jsonb(now()),
      'idRef', coalesce(meta ->> 'idRef', ''),
      'idDoc', jsonb_build_object(
        'type', case when upper(coalesce(meta ->> 'idRef', '')) like '%NID%' then 'National ID' else 'Passport' end,
        'number', coalesce(meta ->> 'idRef', ''),
        'nameOnId', coalesce(meta ->> 'fullName', ''),
        'expiry', '',
        'photoClear', true
      )
    )
  );
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Uploaded documents (passport scans, photos): a private storage bucket
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('documents', 'documents', false, 10485760, array['application/pdf', 'image/jpeg', 'image/png'])
on conflict (id) do update set public = false, file_size_limit = 10485760,
  allowed_mime_types = array['application/pdf', 'image/jpeg', 'image/png'];

drop policy if exists "members upload own documents" on storage.objects;
drop policy if exists "members replace own documents" on storage.objects;
drop policy if exists "own or commission read documents" on storage.objects;

-- Files live under documents/<member id>/...
create policy "members upload own documents" on storage.objects for insert to authenticated
  with check (bucket_id = 'documents' and (storage.foldername(name))[1] = public.current_member_id());
create policy "members replace own documents" on storage.objects for update to authenticated
  using (bucket_id = 'documents' and (storage.foldername(name))[1] = public.current_member_id());
create policy "own or commission read documents" on storage.objects for select to authenticated
  using (bucket_id = 'documents' and ((storage.foldername(name))[1] = public.current_member_id() or public.is_commission()));

-- CVs sent with job applications (documents/<member id>/jobs/<application id>/...) can be read by the job's poster.
drop policy if exists "job posters read applicants' CVs" on storage.objects;
create policy "job posters read applicants' CVs" on storage.objects for select to authenticated
  using (bucket_id = 'documents' and (storage.foldername(name))[2] = 'jobs'
         and exists (select 1 from public.job_applications a join public.jobs j on j.id = a.data ->> 'jobId'
                     where a.id = (storage.foldername(name))[3] and j.member_id = public.current_member_id()));

-- Finished documents (certificates, letters) the Commission issues go in an "issued" folder.
drop policy if exists "commission upload issued documents" on storage.objects;
drop policy if exists "commission remove issued documents" on storage.objects;
create policy "commission upload issued documents" on storage.objects for insert to authenticated
  with check (bucket_id = 'documents' and (storage.foldername(name))[3] = 'issued' and public.is_commission());
create policy "commission remove issued documents" on storage.objects for delete to authenticated
  using (bucket_id = 'documents' and (storage.foldername(name))[3] = 'issued' and public.is_commission());

-- ---------------------------------------------------------------------------
-- Referral marketplace
-- ---------------------------------------------------------------------------
-- A member's request goes to every matching verified professional. They see an
-- anonymous summary, make an offer (in-platform price or pro bono) or decline.
-- The member chooses one offer; only then do both sides get contact details.
-- These functions are the only way offers and matches change.

-- A referral as a professional sees it: never the member's identity, except
-- the client's contact details once that professional has been chosen.
create or replace function public.referral_for_professional(r public.referrals, p_pro text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'id', r.id,
    'category', r.data -> 'category',
    'otherCategory', r.data -> 'otherCategory',
    'country', r.data -> 'country',
    'city', r.data -> 'city',
    'urgency', r.data -> 'urgency',
    'hardship', coalesce(r.data -> 'hardship', 'false'::jsonb),
    'description', r.data -> 'description',
    'submittedAt', r.data -> 'submittedAt',
    'status', case
      when r.data ->> 'matchedProfessionalId' = p_pro then r.data -> 'status'
      when r.data ->> 'matchedProfessionalId' is not null then '"Closed"'::jsonb
      when r.data ->> 'status' in ('Withdrawn', 'Closed') then '"Closed"'::jsonb
      else r.data -> 'status' end,
    'myOffer', (select o from jsonb_array_elements(coalesce(r.data -> 'offers', '[]'::jsonb)) o
                where o ->> 'professionalId' = p_pro limit 1),
    'matchedToMe', r.data ->> 'matchedProfessionalId' = p_pro,
    'matchedAt', case when r.data ->> 'matchedProfessionalId' = p_pro then r.data -> 'matchedAt' end,
    'proBono', case when r.data ->> 'matchedProfessionalId' = p_pro then r.data -> 'proBono' end,
    'payment', case when r.data ->> 'matchedProfessionalId' = p_pro then
      jsonb_build_object('amount', r.data -> 'payment' -> 'amount', 'serviceFee', r.data -> 'payment' -> 'serviceFee',
                         'payout', r.data -> 'payment' -> 'payout', 'status', r.data -> 'payment' -> 'status') end,
    'client', case when r.data ->> 'matchedProfessionalId' = p_pro then
      (select jsonb_build_object('fullName', m.data -> 'fullName', 'email', m.data -> 'email',
                                 'phone', m.data -> 'phone', 'city', m.data -> 'city')
       from members m where m.id = r.member_id) end
  )
$$;

-- Requests the signed-in professional can respond to, plus ones they've answered.
create or replace function public.professional_requests() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  pro text := public.current_professional_id();
  p public.professionals;
begin
  if pro is null or not public.is_verified_professional() then return '[]'::jsonb; end if;
  select * into p from professionals where id = pro;
  return coalesce((
    select jsonb_agg(public.referral_for_professional(r, pro) order by r.created_at desc)
    from referrals r
    where coalesce(r.data ->> 'matchedProfessionalId', '') <> pro
      and (
        exists (select 1 from jsonb_array_elements(coalesce(r.data -> 'offers', '[]'::jsonb)) o
                where o ->> 'professionalId' = pro)
        or (
          r.data ->> 'status' in ('Open', 'Offers received')
          and r.data ->> 'category' = p.data ->> 'category'
          and (coalesce(r.data ->> 'country', '') = '' or r.data ->> 'country' = p.data ->> 'country')
          and (coalesce(r.data ->> 'city', '') = '' or r.data ->> 'city' = p.data ->> 'city')
          and not coalesce(r.data -> 'declinedBy', '[]'::jsonb) @> to_jsonb(pro)
        )
      )
  ), '[]'::jsonb);
end $$;

-- Clients who chose the signed-in professional, with their contact details.
create or replace function public.my_clients() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare pro text := public.current_professional_id();
begin
  if pro is null then return '[]'::jsonb; end if;
  return coalesce((
    select jsonb_agg(public.referral_for_professional(r, pro) order by coalesce((r.data ->> 'matchedAt')::timestamptz, r.created_at) desc)
    from referrals r where r.data ->> 'matchedProfessionalId' = pro
  ), '[]'::jsonb);
end $$;

-- Hourly offers: the total is the rate times the estimated hours.
drop function if exists public.offer_referral(text, numeric, boolean, text);
create or replace function public.offer_referral(p_referral text, p_price numeric, p_pro_bono boolean, p_note text,
                                                 p_hours numeric default null, p_rate numeric default null)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  pro text := public.current_professional_id();
  p public.professionals;
  r public.referrals;
  v_price numeric := coalesce(p_price, 0);
  v_offer jsonb;
  v_offers jsonb;
begin
  if pro is null or not public.is_verified_professional() then raise exception 'NOT_A_VERIFIED_PROFESSIONAL'; end if;
  select * into p from professionals where id = pro;
  select * into r from referrals where id = p_referral for update;
  if r.id is null or r.data ->> 'status' not in ('Open', 'Offers received') then raise exception 'REQUEST_CLOSED'; end if;
  if r.data ->> 'category' <> p.data ->> 'category'
     or (coalesce(r.data ->> 'country', '') <> '' and r.data ->> 'country' <> p.data ->> 'country')
     or (coalesce(r.data ->> 'city', '') <> '' and r.data ->> 'city' <> p.data ->> 'city') then
    raise exception 'NOT_FOR_YOU';
  end if;
  if coalesce(p_pro_bono, false) then
    if public.pro_bono_used(pro) >= public.pro_bono_per_year() then raise exception 'PRO_BONO_LIMIT'; end if;
    v_price := 0;
  else
    if p_hours is not null or p_rate is not null then
      if coalesce(p_hours, 0) <= 0 or coalesce(p_rate, 0) <= 0 or p_hours > 500 then raise exception 'PRICE_REQUIRED'; end if;
      v_price := round(p_rate * p_hours, 2);
    end if;
    if v_price <= 0 then raise exception 'PRICE_REQUIRED'; end if;
  end if;
  v_offer := jsonb_build_object(
    'professionalId', pro, 'at', now(), 'price', v_price, 'proBono', coalesce(p_pro_bono, false),
    'hours', case when coalesce(p_pro_bono, false) then null else p_hours end,
    'rate', case when coalesce(p_pro_bono, false) then null else p_rate end,
    'note', left(coalesce(p_note, ''), 500), 'status', 'pending',
    'fullName', p.data -> 'fullName', 'firm', p.data -> 'firm', 'city', p.data -> 'city',
    'yearsExperience', p.data -> 'yearsExperience', 'regulator', p.data -> 'regulator',
    'standardFee', p.data -> 'standardFee', 'feeUnit', p.data -> 'feeUnit', 'photo', p.data -> 'photo'
  );
  select coalesce(jsonb_agg(o), '[]'::jsonb) into v_offers
  from jsonb_array_elements(coalesce(r.data -> 'offers', '[]'::jsonb)) o where o ->> 'professionalId' <> pro;
  perform set_config('app.trusted', 'on', true);
  update referrals set data = data || jsonb_build_object(
    'offers', v_offers || v_offer,
    'declinedBy', (select coalesce(jsonb_agg(d), '[]'::jsonb) from jsonb_array_elements(coalesce(data -> 'declinedBy', '[]'::jsonb)) d where d #>> '{}' <> pro),
    'status', 'Offers received',
    'timeline', coalesce(data -> 'timeline', '[]'::jsonb) || jsonb_build_object(
      'status', 'Offers received', 'at', now(),
      'note', (p.data ->> 'fullName') || ' accepted your request' ||
              case when coalesce(p_pro_bono, false) then ' and offered to help pro bono (free).'
                   else ' for £' || trim(to_char(v_price, 'FM999999990.00')) || '.' end)
  ) where id = p_referral returning * into r;
  perform set_config('app.trusted', 'off', true);
  return public.referral_for_professional(r, pro);
end $$;

create or replace function public.decline_referral(p_referral text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  pro text := public.current_professional_id();
  r public.referrals;
  v_offers jsonb;
begin
  if pro is null then raise exception 'NOT_A_VERIFIED_PROFESSIONAL'; end if;
  select * into r from referrals where id = p_referral for update;
  if r.id is null or r.data ->> 'status' not in ('Open', 'Offers received') then raise exception 'REQUEST_CLOSED'; end if;
  select coalesce(jsonb_agg(o), '[]'::jsonb) into v_offers
  from jsonb_array_elements(coalesce(r.data -> 'offers', '[]'::jsonb)) o where o ->> 'professionalId' <> pro;
  perform set_config('app.trusted', 'on', true);
  update referrals set data = data || jsonb_build_object(
    'offers', v_offers,
    'declinedBy', coalesce(data -> 'declinedBy', '[]'::jsonb) || to_jsonb(pro),
    'status', case when jsonb_array_length(v_offers) = 0 then 'Open' else 'Offers received' end
  ) where id = p_referral returning * into r;
  perform set_config('app.trusted', 'off', true);
  return public.referral_for_professional(r, pro);
end $$;

-- The member picks one offer. Paid offers need the (simulated) payment record.
create or replace function public.choose_offer(p_referral text, p_professional text, p_payment jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  me text := public.current_member_id();
  r public.referrals;
  p public.professionals;
  v_offer jsonb;
  v_pro_bono boolean;
  v_price numeric;
  v_fee numeric;
  v_payment jsonb := null;
begin
  select * into r from referrals where id = p_referral for update;
  if r.id is null or me is null or r.member_id <> me then raise exception 'NOT_YOUR_REQUEST'; end if;
  if r.data ->> 'status' not in ('Open', 'Offers received') then raise exception 'REQUEST_CLOSED'; end if;
  select o into v_offer from jsonb_array_elements(coalesce(r.data -> 'offers', '[]'::jsonb)) o
  where o ->> 'professionalId' = p_professional and o ->> 'status' = 'pending' limit 1;
  if v_offer is null then raise exception 'OFFER_NOT_FOUND'; end if;
  select * into p from professionals where id = p_professional;
  v_pro_bono := coalesce((v_offer ->> 'proBono')::boolean, false);
  v_price := coalesce((v_offer ->> 'price')::numeric, 0);
  if v_pro_bono then
    if public.pro_bono_used(p_professional) >= public.pro_bono_per_year() then raise exception 'PRO_BONO_LIMIT'; end if;
  else
    if coalesce(p_payment ->> 'status', '') not in ('Paid', 'Awaiting confirmation')
       or coalesce((p_payment ->> 'amount')::numeric, -1) <> v_price then
      raise exception 'PAYMENT_REQUIRED';
    end if;
    v_fee := round(v_price * public.service_fee_percent() / 100, 2);
    v_payment := p_payment || jsonb_build_object(
      'serviceFeePercent', public.service_fee_percent(), 'serviceFee', v_fee, 'payout', v_price - v_fee);
  end if;
  perform set_config('app.trusted', 'on', true);
  update referrals set data = data || jsonb_build_object(
    'status', 'Matched',
    'matchedProfessionalId', p_professional,
    'matchedAt', now(),
    'proBono', v_pro_bono,
    'payment', v_payment,
    'offers', (select jsonb_agg(o || jsonb_build_object('status',
                 case when o ->> 'professionalId' = p_professional then 'chosen' else 'not chosen' end))
               from jsonb_array_elements(data -> 'offers') o),
    'professionalContact', jsonb_build_object(
      'fullName', p.data -> 'fullName', 'firm', p.data -> 'firm', 'email', p.data -> 'email',
      'phone', p.data -> 'phone', 'city', p.data -> 'city'),
    'timeline', coalesce(data -> 'timeline', '[]'::jsonb) || jsonb_build_object(
      'status', 'Matched', 'at', now(),
      'note', 'You chose ' || (p.data ->> 'fullName') ||
              case when v_pro_bono then ' (pro bono)' else '' end ||
              '. Contact details are now shared with both of you.')
  ) where id = p_referral returning * into r;
  perform set_config('app.trusted', 'off', true);
  return r.data;
end $$;

-- The chosen professional, or the member, marks the work as done.
create or replace function public.complete_referral(p_referral text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  pro text := public.current_professional_id();
  me text := public.current_member_id();
  r public.referrals;
begin
  select * into r from referrals where id = p_referral for update;
  if r.id is null or r.data ->> 'status' <> 'Matched'
     or not ((pro is not null and r.data ->> 'matchedProfessionalId' = pro) or (me is not null and r.member_id = me)) then
    raise exception 'NOT_ALLOWED';
  end if;
  perform set_config('app.trusted', 'on', true);
  update referrals set data = data || jsonb_build_object(
    'status', 'Completed',
    'timeline', coalesce(data -> 'timeline', '[]'::jsonb) || jsonb_build_object(
      'status', 'Completed', 'at', now(),
      'note', case when pro is not null then 'Marked as completed by the professional.' else 'Marked as completed by you.' end)
  ) where id = p_referral returning * into r;
  perform set_config('app.trusted', 'off', true);
  return case when pro is not null then public.referral_for_professional(r, pro) else r.data end;
end $$;

-- ---------------------------------------------------------------------------
-- Chat photos, short videos and files: a private bucket for signed-in users
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('chat-media', 'chat-media', false, 31457280, array[
  'image/jpeg', 'image/png', 'image/webp', 'image/gif',
  'video/mp4', 'video/webm', 'video/quicktime',
  'application/pdf', 'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'text/plain'
])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "members upload chat media" on storage.objects;
drop policy if exists "members read chat media" on storage.objects;
drop policy if exists "own or staff delete chat media" on storage.objects;

-- Files live under chat-media/<member id>/...
create policy "members upload chat media" on storage.objects for insert to authenticated
  with check (bucket_id = 'chat-media' and (storage.foldername(name))[1] = public.current_member_id()
              and public.member_is_active());
create policy "members read chat media" on storage.objects for select to authenticated
  using (bucket_id = 'chat-media' and (public.current_member_id() is not null or public.is_staff()));
create policy "own or staff delete chat media" on storage.objects for delete to authenticated
  using (bucket_id = 'chat-media' and ((storage.foldername(name))[1] = public.current_member_id() or public.is_staff()));

-- ---------------------------------------------------------------------------
-- Profile photos (optional): a private bucket, one folder per signed-in user
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', false, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "users upload own photo" on storage.objects;
drop policy if exists "signed-in users see photos" on storage.objects;
drop policy if exists "own or staff delete photo" on storage.objects;

-- Photos live under avatars/<auth user id>/...
create policy "users upload own photo" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "signed-in users see photos" on storage.objects for select to authenticated
  using (bucket_id = 'avatars');
create policy "own or staff delete photo" on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_staff()));

-- ---------------------------------------------------------------------------
-- Business photos (gallery): members upload into their own folder; anyone can view
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('business-photos', 'business-photos', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "members upload business photos" on storage.objects;
drop policy if exists "anyone sees business photos" on storage.objects;
drop policy if exists "own or staff delete business photos" on storage.objects;

-- Photos live under business-photos/<member id>/<business id>/...
create policy "members upload business photos" on storage.objects for insert to authenticated
  with check (bucket_id = 'business-photos'
              and (public.is_staff() or ((storage.foldername(name))[1] = public.current_member_id() and public.member_is_active())));
create policy "anyone sees business photos" on storage.objects for select to anon, authenticated
  using (bucket_id = 'business-photos');
create policy "own or staff delete business photos" on storage.objects for delete to authenticated
  using (bucket_id = 'business-photos' and ((storage.foldername(name))[1] = public.current_member_id() or public.is_staff()));

-- ---------------------------------------------------------------------------
-- Event flyers: public like the events themselves; only staff add or remove them
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('event-flyers', 'event-flyers', true, 10485760, array['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "staff upload flyers" on storage.objects;
drop policy if exists "anyone sees flyers" on storage.objects;
drop policy if exists "staff delete flyers" on storage.objects;

create policy "staff upload flyers" on storage.objects for insert to authenticated
  with check (bucket_id = 'event-flyers' and public.is_staff());
create policy "anyone sees flyers" on storage.objects for select to anon, authenticated
  using (bucket_id = 'event-flyers');
create policy "staff delete flyers" on storage.objects for delete to authenticated
  using (bucket_id = 'event-flyers' and public.is_staff());

-- ---------------------------------------------------------------------------
-- API access
-- ---------------------------------------------------------------------------
-- Let the website's keys reach the tables and functions. What each person can
-- actually read or change is still decided by the access rules above. Needed
-- when "Grant API access to new tables automatically" is off in Supabase.
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to anon, authenticated;
grant execute on all functions in schema public to anon, authenticated;
-- Functions are also executable by PUBLIC by default; these are for signed-in people only.
revoke execute on function public.member_directory() from public, anon;
revoke execute on function public.professional_directory() from public, anon;
revoke execute on function public.professional_requests() from public, anon;
revoke execute on function public.my_clients() from public, anon;
revoke execute on function public.offer_referral(text, numeric, boolean, text, numeric, numeric) from public, anon;
revoke execute on function public.decline_referral(text) from public, anon;
revoke execute on function public.choose_offer(text, text, jsonb) from public, anon;
revoke execute on function public.complete_referral(text) from public, anon;

-- ---------------------------------------------------------------------------
-- Live updates (chat, case progress, moderation queues)
-- ---------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array[
    'members', 'jobs', 'businesses', 'consular_cases', 'referrals', 'events', 'news',
    'youth_posts', 'chat_messages', 'reports', 'broadcasts', 'site_settings', 'audit_log', 'staff', 'professionals', 'alerts', 'job_applications'
  ] loop
    begin
      execute format('alter publication supabase_realtime add table public.%I', t);
    exception when duplicate_object then null;
    end;
  end loop;
end $$;
