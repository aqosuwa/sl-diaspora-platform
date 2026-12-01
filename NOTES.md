# Backend setup (Supabase)

Diaspora Connect stores its data, logins and uploaded documents in
[Supabase](https://supabase.com). The site itself stays on GitHub Pages.

Until the two keys below are set, the site runs on in-browser data exactly as
before, so nothing breaks while you set this up.

## 1. Create the project

1. Sign up at supabase.com and create a new project.
   Pick the **London (eu-west-2)** region so member data stays in the UK.
2. Save the database password somewhere safe. The app never needs it.

## 2. Create the tables and load the existing data

In Supabase, open **SQL Editor → New query**, then:

1. Paste all of `supabase/schema.sql` and press **Run**.
2. Paste all of `supabase/seed.sql` and press **Run**.

This loads everything the site has today: 6 members, 8 professionals, 4 jobs,
3 businesses, the consular case, the referral, 5 events, 2 news posts, the youth
board, community chat, reports, 6 staff accounts and the site content.

Both files are safe to run again. Nothing already in the database is overwritten.
If you change the starting data in `src/data`, rebuild the seed with
`npm run db:seed`.

## 3. Make yourself the master admin

The starting data has a master admin with a placeholder email. Before you sign
in, put your own email on it (SQL Editor, replace the address):

```sql
update public.staff
set data = jsonb_set(data, '{email}', to_jsonb('you@example.org'::text))
where id = 'staff_master';
```

Then open the site's **/master/login** page, choose **First time? Set your
password**, and use that email. Do the same for any other staff email you want to
use for real (each staff member sets their own password the first time).

New staff added later in **Master admin → Staff and roles** set their password
the same way, from `/admin/login` (Commission staff) or `/master/login`.

## 4. Sign-in settings

In **Authentication → URL Configuration**:

- **Site URL:** `https://aqosuwa.github.io/sl-diaspora-platform/`
- **Redirect URLs:** add the same address, plus `http://localhost:5173/` for local work.

In **Authentication → Providers → Email**:

- Keep **Confirm email** switched on. It stops anyone claiming an account with an
  address they don't own.
- Set **Minimum password length** to 8.

Supabase's built-in email sender only sends a few emails an hour. Before real
members sign up, add your own email service under **Authentication → Emails →
SMTP settings** (for example Resend, Postmark or Mailgun).

## 5. Connect the site

In Supabase, **Project Settings → API**, copy the **Project URL** and the
**anon public** key. The anon key is meant to be public: the database rules
decide what it can do.

- **Live site:** in GitHub, **Settings → Secrets and variables → Actions →
  Variables**, add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`, then re-run
  the **Deploy to GitHub Pages** workflow (Actions tab → Run workflow).
- **On your computer:** copy `.env.example` to `.env.local`, fill in both values,
  and restart `npm run dev`.

## How it works

- **Logins:** email and password through Supabase Auth. New members confirm their
  email, then start as *pending verification*. Signing up with an email that is
  already in the starting data links to that member rather than creating a copy.
- **Who sees what** is enforced by the database (`supabase/schema.sql`), not just
  the screens:
  - Members see their own record, cases, referrals and documents, plus names of
    other members (never their email, phone or ID number).
  - Members cannot verify themselves, change a case's status (except to withdraw
    it), approve their own job or business listing, or post in chat while muted or
    suspended. Banned words in chat are flagged by the server.
  - Commission staff and master admins see casework. Other master-console roles
    (verifier, moderator, content editor) see members but not consular cases.
  - Only master admins manage staff accounts. Audit log entries can't be edited
    or deleted.
- **Documents** (passport scans, photos) go to a private storage bucket and open
  through links that expire after two minutes.
- **Live updates:** chat, case progress and moderation queues update without a
  refresh.
- **Payments** are still recorded without moving money. Real Orange Money,
  Afrimoney, card or bank payments need merchant accounts in the High Commission's
  name first.

## Checking the rules

`npm run test:db` runs the schema and seed in a throwaway in-memory Postgres,
signs in as members, Commission staff and master admins, and checks what each can
see and change. Run it after editing `supabase/schema.sql`.

## Limits to know about

- Staff permissions in the database are broader than the menus: any active staff
  account can edit members and site content through the API. Casework and staff
  management are limited to the right roles.
- The starting members use `example.com` addresses, which can't receive email, so
  nobody can sign in as them. Remove them when you no longer need them:
  `delete from public.members where data ->> 'email' like '%@example.com';`
