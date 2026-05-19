
-- Tighten always-true policies to require an authenticated user explicitly
drop policy if exists "beds_update_any_auth" on public.beds;
create policy "beds_update_auth" on public.beds for update to authenticated
  using (auth.uid() is not null) with check (auth.uid() is not null);

drop policy if exists "waitlist_all_auth" on public.waitlist;
create policy "waitlist_select_all" on public.waitlist for select to authenticated using (true);
create policy "waitlist_insert_auth" on public.waitlist for insert to authenticated with check (auth.uid() is not null);
create policy "waitlist_update_auth" on public.waitlist for update to authenticated using (auth.uid() is not null) with check (auth.uid() is not null);
create policy "waitlist_delete_auth" on public.waitlist for delete to authenticated using (auth.uid() is not null);

drop policy if exists "audit_insert_auth" on public.audit_logs;
create policy "audit_insert_auth" on public.audit_logs for insert to authenticated
  with check (auth.uid() is not null and (user_id is null or user_id = auth.uid()));

-- Lock down trigger function so it is callable only by Postgres / definer
revoke all on function public.handle_new_user() from public, anon, authenticated;
-- has_role is intentionally callable by authenticated (used in policies); revoke from anon
revoke all on function public.has_role(uuid, public.app_role) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated;
