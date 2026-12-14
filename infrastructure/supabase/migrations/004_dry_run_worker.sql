-- Provision a separate development login in this NOLOGIN group. It can execute
-- worker functions but has no direct access to business tables.
do $$ begin
 if not exists(select 1 from pg_catalog.pg_roles where rolname='outreach_worker') then create role outreach_worker nologin nosuperuser nobypassrls; end if;
end $$;
grant usage on schema public to outreach_worker;
create function public.claim_dry_run_jobs(batch_limit integer default 10) returns jsonb
language plpgsql security definer set search_path='' as $$
declare o public.organizations; e public.sequence_enrollments; c public.contacts; j public.job_runs; previous_job public.job_runs; token uuid; next_window timestamptz; earliest timestamptz; claims jsonb:='[]'; cap integer; used integer; utc_day timestamptz;
begin
 if batch_limit is null or batch_limit not between 1 and 25 then raise exception 'Batch limit must be 1-25'; end if;
 utc_day:=date_trunc('day',now() at time zone 'UTC') at time zone 'UTC';
 -- Match the operator lock order: organization first, then its domain rows.
 for o in select * from public.organizations org where exists(
  select 1 from public.job_runs pending join public.sequence_enrollments enrollment on enrollment.id=pending.enrollment_id and enrollment.organization_id=pending.organization_id where pending.organization_id=org.id and ((pending.status='queued' and pending.available_at<=now() and enrollment.status='active') or (pending.status='running' and pending.lease_expires_at<=now()))
 ) order by id limit 100 for update skip locked loop
  for j in select * from public.job_runs where organization_id=o.id and status='running' and lease_expires_at<=now() loop
   update public.job_attempts set outcome='lease_expired',finished_at=now() where organization_id=o.id and job_id=j.id and outcome='running';
   update public.job_runs set status=case when attempts>=max_attempts then 'failed' else 'queued' end,lease_token=null,lease_expires_at=null,last_error_code='lease_expired',available_at=now()+make_interval(secs=>least(900,30*power(2,attempts-1)::integer)),completed_at=case when attempts>=max_attempts then now() else null end where id=j.id;
   if j.attempts>=j.max_attempts then update public.sequence_enrollments set status='paused',stop_reason='job_failed',updated_at=now() where id=j.enrollment_id and status='active'; end if;
  end loop;
  for j in select pending.* from public.job_runs pending join public.sequence_enrollments enrollment on enrollment.id=pending.enrollment_id and enrollment.organization_id=pending.organization_id where pending.organization_id=o.id and pending.status='queued' and pending.available_at<=now() and enrollment.status='active' order by pending.due_at,pending.step,pending.id limit 100 loop
   select * into e from public.sequence_enrollments where organization_id=o.id and id=j.enrollment_id;
   if e.status<>'active' then continue; end if;
   select * into c from public.contacts where organization_id=o.id and id=e.contact_id;
   if o.outbound_stopped or c.suppressed or c.replied_at is not null or c.campaign_id is distinct from e.campaign_id or not exists(select 1 from public.campaigns where organization_id=o.id and id=e.campaign_id and status='active') or not exists(select 1 from public.organization_members where organization_id=o.id and user_id=e.created_by) or not exists(select 1 from public.messages where organization_id=o.id and id=j.message_id and status='approved') then
    perform public.cancel_sequence_work(o.id,e.id,'dispatch_controls_changed'); continue;
   end if;
   if exists(select 1 from public.job_runs where organization_id=o.id and enrollment_id=e.id and step<j.step and status<>'succeeded') then continue; end if;
   earliest:=greatest(j.due_at,j.available_at);
   if j.step>1 then
    select * into previous_job from public.job_runs where organization_id=o.id and enrollment_id=e.id and step=j.step-1;
    -- A delayed first step must not compress several follow-ups into a burst.
    earliest:=greatest(earliest,((previous_job.completed_at at time zone e.timezone)+make_interval(days=>j.delay_days-previous_job.delay_days)) at time zone e.timezone);
   end if;
   if earliest>now() then update public.job_runs set available_at=public.sequence_window(earliest,e.timezone,e.window_start,e.window_end,e.weekdays) where id=j.id; continue; end if;
   if j.attempts>=j.max_attempts then
    update public.job_runs set status='failed',last_error_code='permanent_failure',completed_at=now() where id=j.id;
    update public.sequence_enrollments set status='paused',stop_reason='job_failed',updated_at=now() where id=e.id;
    continue;
   end if;
   next_window:=public.sequence_window(now(),e.timezone,e.window_start,e.window_end,e.weekdays);
   select daily_limit into cap from public.campaigns where organization_id=o.id and id=e.campaign_id;
   select count(*) into used from public.job_runs jobs join public.sequence_enrollments seq on seq.id=jobs.enrollment_id and seq.organization_id=jobs.organization_id where jobs.organization_id=o.id and seq.campaign_id=e.campaign_id and ((jobs.status='succeeded' and jobs.completed_at>=utc_day) or jobs.status='running');
   if used>=cap then next_window:=public.sequence_window(utc_day+interval '1 day',e.timezone,e.window_start,e.window_end,e.weekdays); end if;
   if next_window>now() then update public.job_runs set available_at=next_window where id=j.id; continue; end if;
   token:=gen_random_uuid();
   update public.job_runs set status='running',attempts=attempts+1,lease_token=token,lease_expires_at=now()+interval '2 minutes',started_at=coalesce(started_at,now()),completed_at=null where id=j.id;
   insert into public.job_attempts(organization_id,job_id,attempt,outcome) values(o.id,j.id,j.attempts+1,'running');
   claims:=claims||jsonb_build_array(jsonb_build_object('id',j.id,'organizationId',o.id,'leaseToken',token,'attempt',j.attempts+1));
   if jsonb_array_length(claims)>=batch_limit then return claims; end if;
  end loop;
 end loop;
 return claims;
end $$;

create function public.finish_dry_run_job(org uuid, job uuid, token uuid, outcome text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare j public.job_runs; e public.sequence_enrollments; c public.contacts; eligible_at timestamptz; used integer; cap integer; utc_day timestamptz;
begin
 if outcome is null or outcome not in ('succeeded','transient_failure','permanent_failure') then raise exception 'Invalid worker outcome'; end if;
 perform 1 from public.organizations where id=org for update;
 select * into j from public.job_runs where organization_id=org and id=job;
 if not found or j.status<>'running' or j.lease_token is distinct from token or j.lease_expires_at<=now() then return jsonb_build_object('status','stale'); end if;
 select * into e from public.sequence_enrollments where organization_id=org and id=j.enrollment_id;
 select * into c from public.contacts where organization_id=org and id=e.contact_id;
 -- Completion and cancellation serialize under the same organization lock.
 if e.status<>'active' or c.suppressed or c.replied_at is not null or c.campaign_id is distinct from e.campaign_id or (select outbound_stopped from public.organizations where id=org) or not exists(select 1 from public.campaigns where id=e.campaign_id and organization_id=org and status='active') or not exists(select 1 from public.organization_members where organization_id=org and user_id=e.created_by) or not exists(select 1 from public.messages where organization_id=org and id=j.message_id and status='approved') then
  perform public.cancel_sequence_work(org,e.id,'dispatch_controls_changed');
  return jsonb_build_object('status','cancelled');
 end if;
 if outcome='succeeded' then
  eligible_at:=public.sequence_window(now(),e.timezone,e.window_start,e.window_end,e.weekdays);
  utc_day:=date_trunc('day',now() at time zone 'UTC') at time zone 'UTC';
  select daily_limit into cap from public.campaigns where organization_id=org and id=e.campaign_id;
  select count(*) into used from public.job_runs jobs join public.sequence_enrollments seq on seq.id=jobs.enrollment_id and seq.organization_id=jobs.organization_id where jobs.organization_id=org and seq.campaign_id=e.campaign_id and ((jobs.status='succeeded' and jobs.completed_at>=utc_day) or jobs.status='running');
  if used>cap then eligible_at:=public.sequence_window(utc_day+interval '1 day',e.timezone,e.window_start,e.window_end,e.weekdays); end if;
  if eligible_at>now() then
   update public.job_attempts set outcome='cancelled',finished_at=now() where organization_id=org and job_id=j.id and attempt=j.attempts;
   update public.job_runs set status='queued',lease_token=null,lease_expires_at=null,available_at=eligible_at where id=j.id;
   return jsonb_build_object('status','queued');
  end if;
  perform set_config('outreach.dry_run_job',j.id::text,true);
  update public.messages set status='dry_run' where organization_id=org and id=j.message_id;
  update public.job_runs set status='succeeded',result='simulated_no_delivery',lease_token=null,lease_expires_at=null,last_error_code=null,completed_at=now() where id=j.id;
  update public.job_attempts set outcome='succeeded',finished_at=now() where organization_id=org and job_id=j.id and attempt=j.attempts;
  if not exists(select 1 from public.job_runs where organization_id=org and enrollment_id=e.id and status<>'succeeded') then update public.sequence_enrollments set status='completed',stop_reason=null,updated_at=now() where id=e.id; end if;
 else
  update public.job_attempts set outcome=finish_dry_run_job.outcome,finished_at=now() where organization_id=org and job_id=j.id and attempt=j.attempts;
  update public.job_runs set status=case when outcome='permanent_failure' or attempts>=max_attempts then 'failed' else 'queued' end,lease_token=null,lease_expires_at=null,last_error_code=outcome,available_at=now()+make_interval(secs=>least(900,30*power(2,attempts-1)::integer)),completed_at=case when outcome='permanent_failure' or attempts>=max_attempts then now() else null end where id=j.id;
  if outcome='permanent_failure' or j.attempts>=j.max_attempts then update public.sequence_enrollments set status='paused',stop_reason='job_failed',updated_at=now() where id=e.id; end if;
 end if;
 return jsonb_build_object('status',(select status from public.job_runs where id=j.id));
end $$;
revoke all on function public.claim_dry_run_jobs(integer) from public,anon,authenticated;
revoke all on function public.finish_dry_run_job(uuid,uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.claim_dry_run_jobs(integer) to outreach_worker;
grant execute on function public.finish_dry_run_job(uuid,uuid,uuid,text) to outreach_worker;
