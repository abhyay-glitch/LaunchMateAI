-- LaunchMate AI security migration.
-- Run AFTER supabase/schema.sql, once, in Supabase > SQL Editor. Safe to re-run.

-- 1) Length limits so one user cannot store oversized rows.
alter table public.inquiries drop constraint if exists inquiries_message_len;
alter table public.inquiries add constraint inquiries_message_len check (char_length(message) between 1 and 5000);
alter table public.inquiries drop constraint if exists inquiries_name_len;
alter table public.inquiries add constraint inquiries_name_len check (customer_name is null or char_length(customer_name) <= 120);

alter table public.knowledge_items drop constraint if exists knowledge_title_len;
alter table public.knowledge_items add constraint knowledge_title_len check (char_length(title) between 1 and 200);
alter table public.knowledge_items drop constraint if exists knowledge_content_len;
alter table public.knowledge_items add constraint knowledge_content_len check (char_length(content) between 1 and 10000);

alter table public.ai_generations drop constraint if exists generations_input_len;
alter table public.ai_generations add constraint generations_input_len check (input_text is null or char_length(input_text) <= 6000);
alter table public.ai_generations drop constraint if exists generations_output_len;
alter table public.ai_generations add constraint generations_output_len check (char_length(output_text) <= 20000);

-- 2) Keep updated_at accurate.
create or replace function public.touch_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end; $$;

drop trigger if exists touch_inquiries on public.inquiries;
create trigger touch_inquiries before update on public.inquiries for each row execute procedure public.touch_updated_at();
drop trigger if exists touch_knowledge on public.knowledge_items;
create trigger touch_knowledge before update on public.knowledge_items for each row execute procedure public.touch_updated_at();
drop trigger if exists touch_businesses on public.businesses;
create trigger touch_businesses before update on public.businesses for each row execute procedure public.touch_updated_at();
drop trigger if exists touch_profiles on public.profiles;
create trigger touch_profiles before update on public.profiles for each row execute procedure public.touch_updated_at();

-- 3) Per-user AI rate limit (30 generations per rolling hour).
create index if not exists usage_user_created_idx on public.usage_logs(user_id, created_at desc);

drop policy if exists "usage own insert" on public.usage_logs;
create policy "usage own insert" on public.usage_logs for insert to authenticated with check (user_id = auth.uid());
grant insert on public.usage_logs to authenticated;

create or replace function public.consume_ai_credit(p_action text default 'ai')
returns void language plpgsql security invoker set search_path = '' as $$
declare
  recent_count integer;
begin
  if auth.uid() is null then
    raise exception 'not_authenticated';
  end if;
  if p_action not in ('reply', 'content') then
    raise exception 'invalid_action';
  end if;
  select count(*) into recent_count
    from public.usage_logs
    where user_id = auth.uid() and created_at > now() - interval '1 hour';
  if recent_count >= 30 then
    raise exception 'rate_limited';
  end if;
  insert into public.usage_logs (user_id, action) values (auth.uid(), p_action);
end; $$;

revoke all on function public.consume_ai_credit(text) from public, anon;
grant execute on function public.consume_ai_credit(text) to authenticated;
