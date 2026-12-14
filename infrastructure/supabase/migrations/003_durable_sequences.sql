-- Persistent dry-run sequences. This migration deliberately adds no email sender.
create table public.sequence_enrollments (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id),
 contact_id uuid not null, campaign_id uuid not null, created_by uuid not null references auth.users(id),
 status text not null default 'active' check(status in ('active','paused','cancelled','completed')),
 timezone text not null, window_start integer not null check(window_start between 0 and 23),
 window_end integer not null check(window_end between 1 and 24 and window_end>window_start),
 weekdays integer[] not null check(cardinality(weekdays) between 1 and 7 and weekdays <@ array[1,2,3,4,5,6,7]),
 start_at timestamptz not null, request_hash text not null,
 stop_reason text, created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 unique(organization_id,id), unique(organization_id,request_hash),
 foreign key(organization_id,contact_id) references public.contacts(organization_id,id),
 foreign key(organization_id,campaign_id) references public.campaigns(organization_id,id)
);
create unique index one_open_sequence_per_contact on public.sequence_enrollments(organization_id,contact_id) where status in ('active','paused');
create table public.job_runs (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id),
 enrollment_id uuid not null, message_id uuid not null, step integer not null check(step between 1 and 4),
 delay_days integer not null check(delay_days between 0 and 90), kind text not null default 'dry_run' check(kind='dry_run'),
 status text not null default 'queued' check(status in ('queued','running','succeeded','failed','cancelled')),
 due_at timestamptz not null, available_at timestamptz not null,
 attempts integer not null default 0 check(attempts between 0 and 5), max_attempts integer not null default 3 check(max_attempts between 1 and 5),
 lease_token uuid, lease_expires_at timestamptz, started_at timestamptz, completed_at timestamptz,
 last_error_code text check(last_error_code in ('lease_expired','transient_failure','permanent_failure')),
 result text check(result='simulated_no_delivery'), created_at timestamptz not null default now(),
 unique(organization_id,id), unique(organization_id,enrollment_id,step),
 foreign key(organization_id,enrollment_id) references public.sequence_enrollments(organization_id,id),
 foreign key(organization_id,message_id) references public.messages(organization_id,id),
 check((status='running')=(lease_token is not null and lease_expires_at is not null))
);
create unique index one_unfinished_job_per_message on public.job_runs(organization_id,message_id) where status<>'cancelled';
create index due_jobs on public.job_runs(available_at,organization_id) where status='queued';
create index expired_jobs on public.job_runs(lease_expires_at,organization_id) where status='running';
create index sequence_org on public.sequence_enrollments(organization_id);
create index job_org on public.job_runs(organization_id);
create table public.job_attempts (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id), job_id uuid not null,
 attempt integer not null, outcome text not null check(outcome in ('running','succeeded','transient_failure','permanent_failure','lease_expired','cancelled')),
 started_at timestamptz not null default now(), finished_at timestamptz,
 unique(organization_id,job_id,attempt), foreign key(organization_id,job_id) references public.job_runs(organization_id,id)
);
create index attempt_org on public.job_attempts(organization_id);
do $$ declare t text; begin
 foreach t in array array['sequence_enrollments','job_runs','job_attempts'] loop
 execute format('alter table public.%I enable row level security',t);
 execute format('revoke all on public.%I from anon,authenticated',t);
 execute format('grant select on public.%I to authenticated',t);
 execute format('create policy member_read on public.%I for select to authenticated using(public.is_member(organization_id))',t);
 end loop;
end $$;

create function public.sequence_window(candidate timestamptz, zone text, start_hour integer, end_hour integer, days integer[])
returns timestamptz language plpgsql stable set search_path='' as $$
declare local_time timestamp; day_offset integer; local_day date; candidate_time timestamptz;
begin
 if zone is null or not exists(select 1 from pg_catalog.pg_timezone_names where name=zone)
 or start_hour is null or end_hour is null or start_hour<0 or end_hour>24 or start_hour>=end_hour
 or days is null or cardinality(days) not between 1 and 7 or not days <@ array[1,2,3,4,5,6,7] then raise exception 'Invalid sending window'; end if;
 local_time:=candidate at time zone zone;
 for day_offset in 0..7 loop
  local_day:=local_time::date+day_offset;
  if extract(isodow from local_day)::integer=any(days) then
   candidate_time:=(local_day::timestamp+make_interval(hours=>start_hour)) at time zone zone;
   if day_offset=0 and local_time<local_day::timestamp+make_interval(hours=>end_hour) then return greatest(candidate,candidate_time); end if;
   if day_offset>0 then return candidate_time; end if;
  end if;
 end loop;
 raise exception 'No eligible sending window';
end $$;
revoke all on function public.sequence_window(timestamptz,text,integer,integer,integer[]) from public,anon,authenticated;

-- Call only while holding the organization's lock. Used by both commands and
-- triggers, so existing reply/privacy/campaign controls also stop queued work.
create function public.cancel_sequence_work(org uuid, enrollment uuid, reason text) returns void
language plpgsql security definer set search_path='' as $$
begin
 update public.sequence_enrollments set status='cancelled',stop_reason=reason,updated_at=now()
 where organization_id=org and id=enrollment and status in ('active','paused');
 update public.job_attempts set outcome='cancelled',finished_at=now()
 where organization_id=org and outcome='running' and job_id in (select id from public.job_runs where organization_id=org and enrollment_id=enrollment);
 update public.job_runs set status='cancelled',lease_token=null,lease_expires_at=null,completed_at=now()
 where organization_id=org and enrollment_id=enrollment and status in ('queued','running','failed');
end $$;
revoke all on function public.cancel_sequence_work(uuid,uuid,text) from public,anon,authenticated;

create function public.cancel_changed_sequences() returns trigger language plpgsql security definer set search_path='' as $$
declare e record; org uuid; reason text;
begin
 if tg_table_name='contacts' then
  if not (new.suppressed or new.replied_at is not null or new.campaign_id is distinct from old.campaign_id) then return new; end if;
  org:=new.organization_id; reason:=case when new.suppressed then 'contact_suppressed' when new.replied_at is not null then 'reply_received' else 'campaign_changed' end;
  for e in select id from public.sequence_enrollments where organization_id=org and contact_id=new.id and status in ('active','paused') loop perform public.cancel_sequence_work(org,e.id,reason); end loop;
 elsif tg_table_name='campaigns' then
  if new.status<>'paused' then return new; end if;
  org:=new.organization_id;
  for e in select id from public.sequence_enrollments where organization_id=org and campaign_id=new.id and status in ('active','paused') loop perform public.cancel_sequence_work(org,e.id,'campaign_paused'); end loop;
 elsif tg_table_name='organizations' then
  if not new.outbound_stopped then return new; end if;
  org:=new.id;
  for e in select id from public.sequence_enrollments where organization_id=org and status in ('active','paused') loop perform public.cancel_sequence_work(org,e.id,'global_stop'); end loop;
 elsif tg_table_name='messages' then
  if new.status not in ('draft','cancelled') then return new; end if;
  org:=new.organization_id;
  for e in select enrollment_id as id from public.job_runs where organization_id=org and message_id=new.id and status in ('queued','running','failed') loop perform public.cancel_sequence_work(org,e.id,'message_changed'); end loop;
 end if;
 return new;
end $$;
revoke all on function public.cancel_changed_sequences() from public,anon,authenticated;
create trigger cancel_contact_sequences after update on public.contacts for each row execute function public.cancel_changed_sequences();
create trigger cancel_campaign_sequences after update of status on public.campaigns for each row execute function public.cancel_changed_sequences();
create trigger cancel_org_sequences after update of outbound_stopped on public.organizations for each row execute function public.cancel_changed_sequences();
create trigger cancel_message_sequences after update of status,body,subject on public.messages for each row execute function public.cancel_changed_sequences();

create function public.guard_scheduled_message() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.status='dry_run' and exists(select 1 from public.job_runs where organization_id=new.organization_id and message_id=new.id and status in ('queued','running','failed') and id::text is distinct from current_setting('outreach.dry_run_job',true)) then raise exception 'Use scheduled worker for enrolled messages'; end if;
 return new;
end $$;
revoke all on function public.guard_scheduled_message() from public,anon,authenticated;
create trigger guard_scheduled_message before update of status on public.messages for each row execute function public.guard_scheduled_message();

create function public.sequence_command(org uuid, operation text, payload jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare c public.contacts; e public.sequence_enrollments; j public.job_runs; m public.messages; item jsonb; idx integer:=0; previous_delay integer:=-1; delay integer; due timestamptz; resource uuid; request_digest text; zone text; start_hour integer; end_hour integer; days integer[]; starts timestamptz;
begin
 if not public.is_member(org) then raise exception 'Organization access denied' using errcode='42501'; end if;
 perform 1 from public.organizations where id=org for update;
 if payload is null or octet_length(payload::text)>20000 then raise exception 'Invalid sequence request'; end if;
 if (select count(*) from public.audit_logs where organization_id=org and actor_id=auth.uid() and created_at>now()-interval '1 minute')>=60 then raise exception 'Rate limit: try again in a minute'; end if;
 if operation='create' then
  request_digest:=encode(sha256(convert_to(payload::text,'UTF8')),'hex');
  select * into e from public.sequence_enrollments where organization_id=org and request_hash=request_digest;
  if found then return jsonb_build_object('id',e.id,'existing',true); end if;
  select * into c from public.contacts where organization_id=org and id=(payload->>'contactId')::uuid;
  if not found or c.suppressed or c.replied_at is not null or c.campaign_id is null then raise exception 'Contact cannot enter outreach'; end if;
  if (select outbound_stopped from public.organizations where id=org) then raise exception 'Outbound stopped'; end if;
  if not exists(select 1 from public.campaigns where organization_id=org and id=c.campaign_id and status='active') then raise exception 'Campaign paused'; end if;
  if jsonb_typeof(payload->'steps') is distinct from 'array' or jsonb_array_length(payload->'steps') not between 1 and 4 then raise exception 'Choose 1-4 approved messages'; end if;
  zone:=payload->>'timezone'; start_hour:=(payload->>'windowStart')::integer; end_hour:=(payload->>'windowEnd')::integer;
  days:=array(select value::integer from jsonb_array_elements_text(payload->'weekdays'));
  if cardinality(days)<>(select count(distinct d) from unnest(days) d) then raise exception 'Invalid sending window'; end if;
  starts:=(payload->>'startAt')::timestamptz;
  if starts is null or starts<now()-interval '5 minutes' or starts>now()+interval '1 year' then raise exception 'Choose a start within the next year'; end if;
  perform public.sequence_window(starts,zone,start_hour,end_hour,days);
  insert into public.sequence_enrollments(organization_id,contact_id,campaign_id,created_by,timezone,window_start,window_end,weekdays,start_at,request_hash)
  values(org,c.id,c.campaign_id,auth.uid(),zone,start_hour,end_hour,days,starts,request_digest) returning id into resource;
  for item in select * from jsonb_array_elements(payload->'steps') loop
   idx:=idx+1; delay:=(item->>'delayDays')::integer;
   if delay is null or delay<=previous_delay or delay>90 or (idx=1 and delay<>0) then raise exception 'Step delays must start at zero and increase to at most 90 days'; end if;
   previous_delay:=delay;
   select * into m from public.messages where organization_id=org and id=(item->>'messageId')::uuid;
   if not found or m.status<>'approved' or m.approved_by is null or m.contact_id<>c.id or m.campaign_id<>c.campaign_id then raise exception 'Choose approved messages from this contact and campaign'; end if;
   due:=public.sequence_window(((starts at time zone zone)+make_interval(days=>delay)) at time zone zone,zone,start_hour,end_hour,days);
   insert into public.job_runs(organization_id,enrollment_id,message_id,step,delay_days,due_at,available_at) values(org,resource,m.id,idx,delay,due,due);
  end loop;
 elsif operation in ('pause','resume','cancel') then
  select * into e from public.sequence_enrollments where organization_id=org and id=(payload->>'enrollmentId')::uuid;
  if not found or e.status not in ('active','paused') then raise exception 'No open sequence found'; end if;
  resource:=e.id;
  if operation='cancel' then perform public.cancel_sequence_work(org,e.id,'operator_cancelled');
  elsif operation='pause' then
   update public.sequence_enrollments set status='paused',stop_reason='operator_paused',updated_at=now() where id=e.id;
   update public.job_attempts set outcome='cancelled',finished_at=now() where organization_id=org and outcome='running' and job_id in(select id from public.job_runs where enrollment_id=e.id and organization_id=org);
   update public.job_runs set status='queued',lease_token=null,lease_expires_at=null where organization_id=org and enrollment_id=e.id and status='running';
  else
   select * into c from public.contacts where organization_id=org and id=e.contact_id;
   if c.suppressed or c.replied_at is not null or c.campaign_id is distinct from e.campaign_id or (select outbound_stopped from public.organizations where id=org) or not exists(select 1 from public.campaigns where id=e.campaign_id and organization_id=org and status='active') then raise exception 'Sequence controls prevent resume'; end if;
   if exists(select 1 from public.job_runs where organization_id=org and enrollment_id=e.id and status='failed') then raise exception 'Retry or cancel the failed job first'; end if;
   update public.sequence_enrollments set status='active',stop_reason=null,updated_at=now() where id=e.id;
  end if;
 elsif operation='retry_job' then
  select * into j from public.job_runs where organization_id=org and id=(payload->>'jobId')::uuid;
  if not found or j.status<>'failed' or j.attempts>=5 then raise exception 'Job cannot be retried'; end if;
  select * into e from public.sequence_enrollments where organization_id=org and id=j.enrollment_id;
  select * into c from public.contacts where organization_id=org and id=e.contact_id;
  if e.status not in ('active','paused') or c.suppressed or c.replied_at is not null or c.campaign_id is distinct from e.campaign_id or (select outbound_stopped from public.organizations where id=org) or not exists(select 1 from public.campaigns where id=e.campaign_id and organization_id=org and status='active') then raise exception 'Sequence controls prevent retry'; end if;
  if not exists(select 1 from public.messages where organization_id=org and id=j.message_id and status='approved') then raise exception 'Approval required'; end if;
  update public.job_runs set status='queued',max_attempts=greatest(max_attempts,attempts+1),available_at=now(),completed_at=null where id=j.id;
  -- Retain the paused state. Resuming after inspection is an explicit decision.
  resource:=j.id;
 else raise exception 'Unsupported sequence command'; end if;
 insert into public.audit_logs(organization_id,actor_id,action,resource_id) values(org,auth.uid(),'sequence_'||operation,resource);
 return jsonb_build_object('id',resource);
end $$;
revoke all on function public.sequence_command(uuid,text,jsonb) from public,anon;
grant execute on function public.sequence_command(uuid,text,jsonb) to authenticated;
