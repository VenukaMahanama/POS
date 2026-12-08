-- Scheduled copy to Google Sheets (see functions/pos/index.ts). Both calls do nothing until the shop runs on Supabase.
create extension if not exists pg_cron;
create extension if not exists pg_net;
-- every 10 minutes: send any changes still waiting in pos_outbox
select cron.schedule('pos-sheets-flush', '*/10 * * * *', $$
  select net.http_post(
    url := 'https://ntgzyrotctfcotaevtac.supabase.co/functions/v1/pos',
    headers := '{"Content-Type":"application/json"}'::jsonb,
    body := jsonb_build_object('action','mirrorFlush','payload',jsonb_build_object('robotKey',(select value from public.pos_props where key='ROBOT_KEY'))),
    timeout_milliseconds := 120000)
  where exists (select 1 from public.pos_props where key = 'liveSince')
$$);
-- every night 01:30 Sri Lanka time (20:00 UTC): copy every sheet in full
select cron.schedule('pos-sheets-nightly', '0 20 * * *', $$
  select net.http_post(
    url := 'https://ntgzyrotctfcotaevtac.supabase.co/functions/v1/pos',
    headers := '{"Content-Type":"application/json"}'::jsonb,
    body := jsonb_build_object('action','mirrorFull','payload',jsonb_build_object('robotKey',(select value from public.pos_props where key='ROBOT_KEY'))),
    timeout_milliseconds := 150000)
  where exists (select 1 from public.pos_props where key = 'liveSince')
$$);
