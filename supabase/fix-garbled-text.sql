-- One-off repair: characters garbled when sample data was pasted with the wrong
-- text encoding (e.g. a long dash or pound sign showing as odd letters).
-- Written with character codes so it can't be garbled itself. Safe to run again.
do $$
declare
  t text;
  pairs text[][] := array[
    array[U&'\00E2\20AC\201D', U&'\2014'],  -- long dash
    array[U&'\00E2\20AC\201C', U&'\2013'],  -- short dash
    array[U&'\00E2\20AC\2122', U&'\2019'],  -- closing quote / apostrophe
    array[U&'\00E2\20AC\02DC', U&'\2018'],  -- opening single quote
    array[U&'\00E2\20AC\0153', U&'\201C'],  -- opening double quote
    array[U&'\00E2\20AC\009D', U&'\201D'],  -- closing double quote
    array[U&'\00E2\20AC\00A6', U&'\2026'],  -- ellipsis
    array[U&'\00E2\20AC\00A2', U&'\2022'],  -- bullet
    array[U&'\00C2\00A3', U&'\00A3'],       -- pound sign
    array[U&'\00C2\00B7', U&'\00B7'],       -- middle dot
    array[U&'\00C2\00A0', ' '],             -- non-breaking space
    array[U&'\00C3\00A9', U&'\00E9'],       -- e acute
    array[U&'\00C3\00A8', U&'\00E8'],       -- e grave
    array[U&'\00C3\00A1', U&'\00E1'],       -- a acute
    array[U&'\00C3\00B3', U&'\00F3'],       -- o acute
    array[U&'\00C3\00AB', U&'\00EB'],       -- e diaeresis
    array[U&'\00C3\00AF', U&'\00EF']        -- i diaeresis
  ];
  i int;
  expr text;
begin
  foreach t in array array[
    'members', 'professionals', 'jobs', 'businesses', 'consular_cases', 'referrals',
    'events', 'news', 'youth_posts', 'staff', 'chat_messages', 'reports',
    'audit_log', 'broadcasts', 'site_settings', 'alerts', 'job_applications'
  ] loop
    expr := 'data::text';
    for i in 1 .. array_length(pairs, 1) loop
      expr := format('replace(%s, %L, %L)', expr, pairs[i][1], pairs[i][2]);
    end loop;
    perform set_config('app.trusted', 'on', true);
    execute format('update public.%I set data = (%s)::jsonb where data::text ~ %L', t, expr, U&'[\00E2\00C2\00C3]');
  end loop;
end $$;
