-- Run this AFTER the original supabase.sql in Supabase SQL Editor.
-- Legacy manually-entered headlines stay visible. AI items start pending unless corroborated.
alter table public.headlines add column if not exists status text not null default 'published';
alter table public.headlines add column if not exists is_ai boolean not null default false;
alter table public.headlines add column if not exists story_key text;
alter table public.headlines add column if not exists source_urls jsonb not null default '[]'::jsonb;
alter table public.headlines add column if not exists confidence numeric;
alter table public.headlines add column if not exists category text;
alter table public.headlines add column if not exists created_at timestamptz not null default now();
alter table public.headlines add column if not exists approved_at timestamptz;
alter table public.headlines alter column status set default 'pending';
update public.headlines set status='published' where status is null;
create unique index if not exists headlines_story_key_unique on public.headlines(story_key) where story_key is not null;

-- Public visitors can see published headlines only. Admins can still see/manage all rows.
drop policy if exists r on public.headlines;
create policy r on public.headlines for select using (status='published' or is_admin());

-- Enable scheduler extensions (if available on this Supabase project).
create extension if not exists pg_cron;
create extension if not exists pg_net;
create extension if not exists supabase_vault;

-- Replace these placeholders with your real values before running.
-- Function URL format: https://YOUR_PROJECT_REF.supabase.co/functions/v1/ai-news
select vault.create_secret('https://YOUR_PROJECT_REF.supabase.co/functions/v1/ai-news', 'bbo_ai_news_url');
select vault.create_secret('REPLACE_WITH_THE_SAME_LONG_RANDOM_CRON_SECRET', 'bbo_ai_news_cron_secret');

-- Run once. Every 15 minutes, Supabase calls the Edge Function securely.
select cron.schedule(
  'bbo-ai-news-every-15-minutes',
  '*/15 * * * *',
  $$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name='bbo_ai_news_url'),
    headers := jsonb_build_object(
      'Content-Type','application/json',
      'x-cron-secret',(select decrypted_secret from vault.decrypted_secrets where name='bbo_ai_news_cron_secret')
    ),
    body := '{}'::jsonb
  );
  $$
);
