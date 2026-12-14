alter table public.messages drop constraint messages_evidence_ids_check;
alter table public.messages add constraint messages_evidence_required check(status='cancelled' or cardinality(evidence_ids)>0);
-- Keep privileges narrow: edit/cancel/privacy commands use a separate boundary,
-- preserving the same organization lock as the acquisition command.
create function public.review_command(org uuid, operation text, payload jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare c public.contacts; m public.messages;
begin
 if not public.is_member(org) then raise exception 'Organization access denied' using errcode='42501'; end if;
 perform 1 from public.organizations where id=org for update;
 if octet_length(payload::text)>20000 then raise exception 'Payload too large'; end if;
 if operation in ('edit_message','cancel_message') then
  select * into m from public.messages where organization_id=org and id=(payload->>'messageId')::uuid for update;
  if not found then raise exception 'Message not found'; end if;
  if operation='cancel_message' then
   update public.messages set status='cancelled' where id=m.id;
  else
   if m.status not in ('draft','approved') then raise exception 'Message cannot be edited'; end if;
   select * into c from public.contacts where organization_id=org and id=m.contact_id;
   if c.suppressed or c.replied_at is not null or c.campaign_id is distinct from m.campaign_id then raise exception 'Contact cannot enter outreach'; end if;
   update public.messages set subject=payload->>'subject',body=payload->>'body',rationale=payload->>'rationale',status='draft',approved_by=null,approved_at=null where id=m.id;
  end if;
 elsif operation='erase_contact' then
  select * into c from public.contacts where organization_id=org and id=(payload->>'contactId')::uuid for update;
  if not found then raise exception 'Contact not found'; end if;
  -- Retain a hashed tombstone so the same email cannot be reimported. No raw email
  -- is stored after erasure. Import guard below compares hashes.
  insert into public.erasure_tombstones(organization_id,email_hash) values(org,encode(sha256(convert_to(c.email,'UTF8')),'hex')) on conflict do nothing;
  update public.contacts set name='Deleted contact',email=c.id::text||'@deleted.invalid',role='',country='',suppressed=true where id=c.id;
  delete from public.research_observations where organization_id=org and contact_id=c.id;
  update public.messages set subject='Deleted',body='Content removed at operator request.',rationale='',status='cancelled',evidence_ids='{}'::uuid[] where organization_id=org and contact_id=c.id;
  update public.replies set body='Content removed at operator request.' where organization_id=org and contact_id=c.id;
  update public.opportunities set next_action='' where organization_id=org and contact_id=c.id;
 else raise exception 'Unsupported command'; end if;
 insert into public.audit_logs(organization_id,actor_id,action,resource_id) values(org,auth.uid(),operation,coalesce(m.id,c.id));
 return jsonb_build_object('ok',true);
end $$;
create table public.erasure_tombstones (
 organization_id uuid not null references public.organizations(id),email_hash text not null,created_at timestamptz not null default now(),primary key(organization_id,email_hash)
);
alter table public.erasure_tombstones enable row level security;
revoke all on public.erasure_tombstones from anon,authenticated;
-- Prevent erased contacts from returning through future imports.
create function public.prevent_erased_import() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if exists(select 1 from public.erasure_tombstones where organization_id=new.organization_id and email_hash=encode(sha256(convert_to(new.email,'UTF8')),'hex')) then return null; end if;
 return new;
end $$;
create trigger skip_erased_contact before insert on public.contacts for each row execute function public.prevent_erased_import();
revoke all on function public.prevent_erased_import() from public,anon,authenticated;
revoke all on function public.review_command(uuid,text,jsonb) from public,anon;
grant execute on function public.review_command(uuid,text,jsonb) to authenticated;
