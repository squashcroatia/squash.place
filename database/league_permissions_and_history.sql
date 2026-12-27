-- Limit direct RPC access. Existing is_admin() checks remain in place.
revoke execute on function public.delete_league_player(bigint), public.edit_league_player(bigint,text,text,text), public.remove_draft_player(bigint,bigint), public.is_admin() from public, anon;
grant execute on function public.delete_league_player(bigint), public.edit_league_player(bigint,text,text,text), public.remove_draft_player(bigint,bigint), public.is_admin() to authenticated, service_role;
revoke all on table public.admin_users from anon, authenticated;
revoke all on table public.player_contacts from anon;
revoke insert, update, delete, truncate, references, trigger on table public.matches, public.months, public.entries, public.players from anon;
revoke truncate, references, trigger on table public.matches, public.months, public.entries, public.players, public.player_contacts from authenticated;

create schema league_history;
revoke all on schema league_history from public, anon, authenticated;
create table league_history.changes (
  event_id bigint generated always as identity primary key,
  occurred_at timestamptz not null default clock_timestamp(),
  actor uuid, operation text not null, relation text not null,
  previous jsonb, current_row jsonb
);
alter table league_history.changes enable row level security;
revoke all on league_history.changes from public, anon, authenticated;
create function league_history.capture() returns trigger
language plpgsql security definer set search_path='' as $$
declare
  before_row jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) end;
  after_row jsonb := case when tg_op <> 'DELETE' then to_jsonb(new) end;
begin
  if before_row is not distinct from after_row then return null; end if;
  insert into league_history.changes(actor,operation,relation,previous,current_row)
  values(auth.uid(),tg_op,tg_table_name,before_row,after_row);
  return null;
end $$;
revoke execute on function league_history.capture() from public,anon,authenticated;
create trigger audit_changes after insert or update or delete on public.months for each row execute function league_history.capture();
create trigger audit_changes after insert or update or delete on public.entries for each row execute function league_history.capture();
create trigger audit_changes after insert or update or delete on public.matches for each row execute function league_history.capture();
