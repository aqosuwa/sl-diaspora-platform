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
    'audit_log', 'broadcasts', 'site_settings'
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
$$;

-- What the app needs to know about the person signed in.
create or replace function public.my_identity() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'memberId', (select id from members where auth_uid = auth.uid()),
    'memberStatus', (select coalesce(data ->> 'status', 'active') from members where auth_uid = auth.uid()),
    'staffId', (select id from staff where auth_uid = auth.uid() and coalesce((data ->> 'active')::boolean, true)),
    'staffArea', (select data ->> 'area' from staff where auth_uid = auth.uid()),
    'staffRole', (select data ->> 'role' from staff where auth_uid = auth.uid())
  )
$$;

-- Names and cities of other members, for chat, the youth board and so on.
-- Contact details and ID numbers are never included.
create or replace function public.member_directory() returns table (id text, data jsonb)
language sql stable security definer set search_path = public as $$
  select m.id, jsonb_build_object(
    'id', m.id,
    'fullName', m.data -> 'fullName',
    'city', m.data -> 'city',
    'isYouth', m.data -> 'isYouth',
    'status', m.data -> 'status',
    'verificationStatus', m.data -> 'verificationStatus',
    'joinedAt', m.data -> 'joinedAt'
  )
  from members m
  where auth.uid() is not null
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
    'chatMuted', 'warnings', 'joinedAt', 'isProfessional', 'fullName'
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
    new.data := new.data || jsonb_build_object('memberId', me, 'status', 'Submitted');
    return new;
  end if;
  new.member_id := old.member_id;
  new.data := new.data || jsonb_build_object('memberId', old.data -> 'memberId', 'id', old.data -> 'id', 'caseRef', old.data -> 'caseRef', 'type', old.data -> 'type');
  -- Members can only withdraw; every other status change is the Commission's.
  if new.data ->> 'status' is distinct from old.data ->> 'status' and new.data ->> 'status' <> 'Withdrawn' then
    new.data := jsonb_set(new.data, '{status}', old.data -> 'status');
  end if;
  -- Payment can only move from Paid to Refund pending (when withdrawing).
  if new.data -> 'payment' is distinct from old.data -> 'payment'
     and not (old.data -> 'payment' ->> 'status' = 'Paid' and new.data -> 'payment' ->> 'status' = 'Refund pending') then
    new.data := public.keep_keys(new.data, old.data, array['payment']);
  end if;
  return new;
end $$;

create or replace function public.guard_referrals() returns trigger
language plpgsql security definer set search_path = public as $$
declare me text := public.current_member_id();
begin
  if public.is_backend_session() or public.is_commission() then return new; end if;
  if tg_op = 'INSERT' then
    new.member_id := me;
    new.data := new.data || jsonb_build_object('memberId', me, 'status', 'Submitted', 'matchedProfessionalId', null);
    return new;
  end if;
  new.member_id := old.member_id;
  new.data := public.keep_keys(new.data, old.data, array['id', 'memberId', 'matchedProfessionalId', 'category', 'country']);
  if new.data ->> 'status' is distinct from old.data ->> 'status' and new.data ->> 'status' <> 'Withdrawn' then
    new.data := jsonb_set(new.data, '{status}', old.data -> 'status');
  end if;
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
    new.data := (new.data - 'flagged' - 'flagSource' - 'flagReason' - 'modStatus' - 'reportedBy' - 'handledAt')
      || jsonb_build_object('memberId', me);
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
  -- Members can only report a message; moderators decide what happens to it.
  new.member_id := old.member_id;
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
    'audit_log', 'broadcasts', 'site_settings'
  ] loop
    execute format('drop trigger if exists touch_updated_at on public.%I', t);
    execute format('create trigger touch_updated_at before update on public.%I for each row execute function public.touch_updated_at()', t);
  end loop;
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
create policy "signed in read" on public.professionals for select to authenticated using (true);
create policy "staff write" on public.professionals for all to authenticated using (public.is_staff()) with check (public.is_staff());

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
values ('documents', 'documents', false, 2097152, array['application/pdf', 'image/jpeg', 'image/png'])
on conflict (id) do update set public = false, file_size_limit = 2097152,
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

-- ---------------------------------------------------------------------------
-- API access
-- ---------------------------------------------------------------------------
-- Let the website's keys reach the tables and functions. What each person can
-- actually read or change is still decided by the access rules above. Needed
-- when "Grant API access to new tables automatically" is off in Supabase.
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to anon, authenticated;
grant execute on all functions in schema public to anon, authenticated;
revoke execute on function public.member_directory() from anon;

-- ---------------------------------------------------------------------------
-- Live updates (chat, case progress, moderation queues)
-- ---------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array[
    'members', 'jobs', 'businesses', 'consular_cases', 'referrals', 'events', 'news',
    'youth_posts', 'chat_messages', 'reports', 'broadcasts', 'site_settings', 'audit_log', 'staff', 'professionals'
  ] loop
    begin
      execute format('alter publication supabase_realtime add table public.%I', t);
    exception when duplicate_object then null;
    end;
  end loop;
end $$;
