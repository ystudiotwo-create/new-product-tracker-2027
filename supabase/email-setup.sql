-- 專案進度網站：Email 提醒排程（貼到 Supabase → SQL Editor → Run，可以重複執行）
-- 1) 編輯紀錄只有管理者能讀、沒有人能改或刪（上一版的設定，重複執行沒關係）
drop policy if exists docs_read on public.docs;
drop policy if exists docs_update on public.docs;
drop policy if exists docs_delete on public.docs;
create policy docs_read on public.docs for select to authenticated using (
  public.is_member() and (collection <> 'audit' or public.is_admin()));
create policy docs_update on public.docs for update to authenticated
  using (public.is_member() and collection <> 'audit'
    and (collection not in ('people','reminderLog') or public.is_admin())
    and (collection <> 'claims' or id = auth.uid()::text or public.is_admin()))
  with check (public.is_member() and collection <> 'audit'
    and (collection not in ('people','reminderLog') or public.is_admin())
    and (collection <> 'claims' or id = auth.uid()::text or public.is_admin()));
create policy docs_delete on public.docs for delete to authenticated using (
  public.is_member() and collection <> 'audit'
  and (collection not in ('people','reminderLog') or public.is_admin())
  and (collection <> 'claims' or id = auth.uid()::text or public.is_admin()));

-- 2) 每天台灣時間 8:45（= UTC 00:45）呼叫寄信功能 daily-reminders
--    寄不寄、寄給誰由網站上的「寄送狀態」決定（關閉 / 測試 / 正式）；同一天只會寄一次。
create extension if not exists pg_cron;
create extension if not exists pg_net;
select cron.unschedule(jobid) from cron.job where jobname = 'daily-reminders';
select cron.schedule('daily-reminders', '45 0 * * *', $job$
  select net.http_post(
    url := 'https://glkximdughubrfzhlfex.supabase.co/functions/v1/daily-reminders',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      -- the public anon key (same as config.js): lets the call through the function gateway
      'Authorization', 'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imdsa3hpbWR1Z2h1YnJmemhsZmV4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTE4NzM5MDUsImV4cCI6MjEwNzQ0OTkwNX0.2aMQyx07G39WXHrmzCnoo1p6IogI_DHl0vjny8fL1R0'),
    body := '{}'::jsonb,
    timeout_milliseconds := 120000);
$job$);
