begin;
insert into auth.users(id) values ('10000000-0000-4000-8000-000000000001'),('10000000-0000-4000-8000-000000000002');
insert into public.organizations(id,name,outbound_stopped) values ('20000000-0000-4000-8000-000000000001','Sequence fixture',false),('20000000-0000-4000-8000-000000000002','Other tenant',false);
insert into public.organization_members values ('20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001'),('20000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000002');
insert into public.companies(id,organization_id,name,domain) values ('30000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','Fixture','fixture.test');
insert into public.campaigns(id,organization_id,name,offer,status,min_price_minor,max_price_minor) values ('40000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','Fixture','Test offer','active',0,0);
insert into public.contacts(id,organization_id,company_id,campaign_id,name,email) values ('50000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000001','Fixture','sequence@fixture.test');
insert into public.messages(id,organization_id,contact_id,campaign_id,subject,body,status,evidence_ids,rationale,approved_by,approved_at)
select ('60000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,'20000000-0000-4000-8000-000000000001','50000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000001','Fixture','Test message with enough detail.','approved',array[gen_random_uuid()],'Fixture only','10000000-0000-4000-8000-000000000001',now() from generate_series(1,4) n;
-- Calendar-based delays preserve local wall-clock time across DST. Windows are
-- half-open, skip non-workdays and support a fully open window for test runs.
do $$ begin
 if public.sequence_window('2026-12-11T18:00:00Z','UTC',9,17,array[1,2,3,4,5])<>'2026-12-14T09:00:00Z'::timestamptz then raise exception 'Weekend window failed'; end if;
 if public.sequence_window('2026-12-11T17:00:00Z','UTC',9,17,array[1,2,3,4,5])<>'2026-12-14T09:00:00Z'::timestamptz then raise exception 'End boundary failed'; end if;
 if public.sequence_window('2026-03-06T14:00:00Z','America/New_York',9,17,array[1,2,3,4,5])<>'2026-03-06T14:00:00Z'::timestamptz then raise exception 'Pre-DST window failed'; end if;
 if public.sequence_window('2026-03-09T12:00:00Z','America/New_York',9,17,array[1,2,3,4,5])<>'2026-03-09T13:00:00Z'::timestamptz then raise exception 'Post-DST window failed'; end if;
 begin perform public.sequence_window(now(),'Not/AZone',9,17,array[1]); raise exception 'Invalid zone accepted'; exception when raise_exception then if sqlerrm<>'Invalid sending window' then raise; end if; end;
end $$;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
do $$ declare config jsonb; first_id uuid; second_id uuid; begin
 config:=jsonb_build_object('contactId','50000000-0000-4000-8000-000000000001','startAt',now(),'timezone','UTC','windowStart',0,'windowEnd',24,'weekdays',array[1,2,3,4,5,6,7],'steps',jsonb_build_array(jsonb_build_object('messageId','60000000-0000-4000-8000-000000000001','delayDays',0),jsonb_build_object('messageId','60000000-0000-4000-8000-000000000002','delayDays',3)));
 first_id:=(public.sequence_command('20000000-0000-4000-8000-000000000001','create',config)->>'id')::uuid;
 second_id:=(public.sequence_command('20000000-0000-4000-8000-000000000001','create',config)->>'id')::uuid;
 if first_id<>second_id or (select count(*) from public.job_runs)<>2 then raise exception 'Schedule idempotency failed'; end if;
 if (select due_at from public.job_runs where step=2)<>(now()+interval '3 days') then raise exception 'Step delay mismatch'; end if;
 begin perform public.claim_dry_run_jobs(10);raise exception 'Member claimed worker jobs';exception when insufficient_privilege then null;end;
 begin perform public.finish_dry_run_job('20000000-0000-4000-8000-000000000001',gen_random_uuid(),gen_random_uuid(),'succeeded');raise exception 'Member completed worker job';exception when insufficient_privilege then null;end;
 begin perform public.acquisition_command('20000000-0000-4000-8000-000000000001','dry_run','{"messageId":"60000000-0000-4000-8000-000000000001"}');raise exception 'Scheduled message bypassed queue';exception when raise_exception then if sqlerrm<>'Use scheduled worker for enrolled messages' then raise; end if;end;
 begin perform public.sequence_command('20000000-0000-4000-8000-000000000002','create',config);raise exception 'Cross-tenant schedule accepted';exception when insufficient_privilege then null;end;
end $$;
reset role;
do $$ declare claim jsonb; result jsonb; begin
 claim:=public.claim_dry_run_jobs(10);
 if jsonb_array_length(claim)<>1 then raise exception 'Claimed a future/dependent step'; end if;
 if public.claim_dry_run_jobs(10)<>'[]'::jsonb then raise exception 'Duplicate claim accepted'; end if;
 result:=public.finish_dry_run_job((claim->0->>'organizationId')::uuid,(claim->0->>'id')::uuid,(claim->0->>'leaseToken')::uuid,'succeeded');
 if result->>'status'<>'succeeded' then raise exception 'Dry run did not complete'; end if;
 if (select jobs.result from public.job_runs jobs where step=1)<>'simulated_no_delivery' then raise exception 'Dry run result missing'; end if;
 if public.finish_dry_run_job((claim->0->>'organizationId')::uuid,(claim->0->>'id')::uuid,(claim->0->>'leaseToken')::uuid,'succeeded')->>'status'<>'stale' then raise exception 'Duplicate completion accepted'; end if;
 if (select status from public.messages where id='60000000-0000-4000-8000-000000000001')<>'dry_run' then raise exception 'Message dry-run status missing'; end if;
end $$;
-- Late work never compresses the required gap between follow-ups.
update public.job_runs set available_at=now() where step=2;
do $$ begin
 if public.claim_dry_run_jobs(10)<>'[]'::jsonb then raise exception 'Late sequence compressed follow-up delay'; end if;
end $$;
-- Fixture-only timestamps make the next step due without sleeping.
update public.job_runs set completed_at=now()-interval '3 days' where step=1;
update public.job_runs set available_at=now(),due_at=now() where step=2;
do $$ declare claim jsonb; token uuid; job uuid; begin
 claim:=public.claim_dry_run_jobs(1);job:=(claim->0->>'id')::uuid;token:=(claim->0->>'leaseToken')::uuid;
 if job is null then raise exception 'Second step not claimable'; end if;
 if public.finish_dry_run_job('20000000-0000-4000-8000-000000000001',job,token,'transient_failure')->>'status'<>'queued' then raise exception 'Transient failure not queued'; end if;
 if (select available_at from public.job_runs where id=job)<=now() then raise exception 'Retry has no backoff'; end if;
 update public.job_runs set available_at=now() where id=job;
 claim:=public.claim_dry_run_jobs(1);
 update public.job_runs set lease_expires_at=now()-interval '1 second' where id=job;
 if public.finish_dry_run_job('20000000-0000-4000-8000-000000000001',job,(claim->0->>'leaseToken')::uuid,'succeeded')->>'status'<>'stale' then raise exception 'Expired lease completed'; end if;
 perform public.claim_dry_run_jobs(1);
 if (select last_error_code from public.job_runs where id=job)<>'lease_expired' then raise exception 'Expired lease not recovered'; end if;
 update public.job_runs set available_at=now() where id=job;
 claim:=public.claim_dry_run_jobs(1);
 if public.finish_dry_run_job('20000000-0000-4000-8000-000000000001',job,(claim->0->>'leaseToken')::uuid,'transient_failure')->>'status'<>'failed' then raise exception 'Attempt limit not enforced'; end if;
 if (select status from public.sequence_enrollments limit 1)<>'paused' then raise exception 'Exhausted sequence not paused'; end if;
 if (select count(*) from public.job_attempts where job_id=job)<>3 then raise exception 'Attempt history lost'; end if;
end $$;
set local role authenticated;
do $$ declare job uuid; enrollment uuid; begin
 select id,enrollment_id into job,enrollment from public.job_runs where step=2;
 perform public.sequence_command('20000000-0000-4000-8000-000000000001','retry_job',jsonb_build_object('jobId',job));
 if (select status from public.sequence_enrollments where id=enrollment)<>'paused' then raise exception 'Retry silently resumed'; end if;
 perform public.sequence_command('20000000-0000-4000-8000-000000000001','resume',jsonb_build_object('enrollmentId',enrollment));
end $$;
reset role;
-- A reply that arrives after claim invalidates the lease before completion.
do $$ declare claim jsonb; begin
 claim:=public.claim_dry_run_jobs(1);
 perform public.acquisition_command('20000000-0000-4000-8000-000000000001','reply','{"contactId":"50000000-0000-4000-8000-000000000001","eventId":"sequence-reply","body":"Interested","classification":"interested"}');
 if public.finish_dry_run_job('20000000-0000-4000-8000-000000000001',(claim->0->>'id')::uuid,(claim->0->>'leaseToken')::uuid,'succeeded')->>'status'<>'stale' then raise exception 'Reply race completed cancelled work'; end if;
 if (select status from public.job_runs where step=2)<>'cancelled' then raise exception 'Reply did not cancel scheduled work'; end if;
 if (select status from public.sequence_enrollments limit 1)<>'cancelled' then raise exception 'Reply did not cancel enrollment'; end if;
end $$;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
do $$ begin
 if exists(select 1 from public.sequence_enrollments) or exists(select 1 from public.job_runs) or exists(select 1 from public.job_attempts) then raise exception 'Worker history tenant leak'; end if;
end $$;
reset role;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
-- More control transitions use the remaining approved messages. Fixture-only
-- clock changes below avoid sleeps and do not alter application clock APIs.
update public.contacts set replied_at=null where id='50000000-0000-4000-8000-000000000001';
update public.messages set status='approved' where id in ('60000000-0000-4000-8000-000000000003','60000000-0000-4000-8000-000000000004');
update public.job_runs set completed_at=now() where step=1;
create function pg_temp.open_sequence(message_no integer, salt integer) returns uuid language plpgsql as $$
declare config jsonb; enrollment uuid; begin
 config:=jsonb_build_object('contactId','50000000-0000-4000-8000-000000000001','startAt',now()+make_interval(secs=>salt),'timezone','UTC','windowStart',0,'windowEnd',24,'weekdays',array[1,2,3,4,5,6,7],'steps',jsonb_build_array(jsonb_build_object('messageId','60000000-0000-4000-8000-'||lpad(message_no::text,12,'0'),'delayDays',0)));
 enrollment:=(public.sequence_command('20000000-0000-4000-8000-000000000001','create',config)->>'id')::uuid;
 update public.job_runs set available_at=now(),due_at=now() where enrollment_id=enrollment;
 return enrollment;
end $$;
do $$ declare enrollment uuid; claim jsonb; begin
 enrollment:=pg_temp.open_sequence(3,1);
 update public.campaigns set daily_limit=1 where id='40000000-0000-4000-8000-000000000001';
 if public.claim_dry_run_jobs(10)<>'[]'::jsonb then raise exception 'Daily cap did not reserve completed dry run'; end if;
 if exists(select 1 from public.job_runs where enrollment_id=enrollment and available_at<=now()) then raise exception 'Cap did not defer to another day'; end if;
 update public.campaigns set daily_limit=10 where id='40000000-0000-4000-8000-000000000001';
 update public.job_runs set available_at=now() where enrollment_id=enrollment;
 claim:=public.claim_dry_run_jobs(10);
 perform public.sequence_command('20000000-0000-4000-8000-000000000001','pause',jsonb_build_object('enrollmentId',enrollment));
 if public.finish_dry_run_job('20000000-0000-4000-8000-000000000001',(claim->0->>'id')::uuid,(claim->0->>'leaseToken')::uuid,'succeeded')->>'status'<>'stale' then raise exception 'Paused lease completed'; end if;
 if public.claim_dry_run_jobs(10)<>'[]'::jsonb then raise exception 'Paused sequence claimed'; end if;
 perform public.sequence_command('20000000-0000-4000-8000-000000000001','resume',jsonb_build_object('enrollmentId',enrollment));
 claim:=public.claim_dry_run_jobs(10);
 perform public.finish_dry_run_job('20000000-0000-4000-8000-000000000001',(claim->0->>'id')::uuid,(claim->0->>'leaseToken')::uuid,'succeeded');
 if (select status from public.sequence_enrollments where id=enrollment)<>'completed' then raise exception 'Completed sequence left open'; end if;
end $$;
do $$ declare enrollment uuid; claim jsonb; begin
 enrollment:=pg_temp.open_sequence(4,2);
 claim:=public.claim_dry_run_jobs(10);
 perform public.acquisition_command('20000000-0000-4000-8000-000000000001','controls','{"stopped":true,"budget":0}');
 if (select status from public.sequence_enrollments where id=enrollment)<>'cancelled' then raise exception 'Global stop retained sequence'; end if;
 if public.finish_dry_run_job('20000000-0000-4000-8000-000000000001',(claim->0->>'id')::uuid,(claim->0->>'leaseToken')::uuid,'succeeded')->>'status'<>'stale' then raise exception 'Global stop race completed'; end if;
 update public.organizations set outbound_stopped=false where id='20000000-0000-4000-8000-000000000001';
 update public.messages set status='approved' where id='60000000-0000-4000-8000-000000000004';
 enrollment:=pg_temp.open_sequence(4,3);
 update public.campaigns set status='paused' where id='40000000-0000-4000-8000-000000000001';
 if (select status from public.sequence_enrollments where id=enrollment)<>'cancelled' then raise exception 'Campaign pause retained sequence'; end if;
 update public.campaigns set status='active' where id='40000000-0000-4000-8000-000000000001';
 enrollment:=pg_temp.open_sequence(4,4);
 perform public.review_command('20000000-0000-4000-8000-000000000001','edit_message','{"messageId":"60000000-0000-4000-8000-000000000004","subject":"Edited","body":"Edited fixture text long enough.","rationale":"Edited fixture"}');
 if (select status from public.sequence_enrollments where id=enrollment)<>'cancelled' then raise exception 'Message edit retained scheduled approval'; end if;
 update public.messages set status='approved',approved_by='10000000-0000-4000-8000-000000000001' where id='60000000-0000-4000-8000-000000000004';
 enrollment:=pg_temp.open_sequence(4,5);
 delete from public.organization_members where organization_id='20000000-0000-4000-8000-000000000001';
 if public.claim_dry_run_jobs(10)<>'[]'::jsonb then raise exception 'Revoked operator sequence claimed'; end if;
 if (select status from public.sequence_enrollments where id=enrollment)<>'cancelled' then raise exception 'Revoked operator sequence retained'; end if;
end $$;
set local role outreach_worker;
do $$ begin
 perform public.claim_dry_run_jobs(1);
 if public.finish_dry_run_job('20000000-0000-4000-8000-000000000001',gen_random_uuid(),gen_random_uuid(),'succeeded')->>'status'<>'stale' then raise exception 'Worker permission contract failed'; end if;
 begin perform 1 from public.contacts;raise exception 'Worker can directly read contacts';exception when insufficient_privilege then null;end;
 begin update public.messages set status='dry_run';raise exception 'Worker can directly mutate messages';exception when insufficient_privilege then null;end;
 begin perform public.acquisition_command('20000000-0000-4000-8000-000000000001','controls','{"stopped":false,"budget":0}');raise exception 'Worker can operate application controls';exception when insufficient_privilege then null;end;
end $$;
rollback;
