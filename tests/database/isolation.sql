begin;
-- Requires migration applied to a dedicated managed TEST project. All fixtures roll back.
insert into auth.users(id) values ('10000000-0000-4000-8000-000000000001'),('10000000-0000-4000-8000-000000000002');
insert into public.organizations(id,name) values ('20000000-0000-4000-8000-000000000001','Test A'),('20000000-0000-4000-8000-000000000002','Test B');
insert into public.organization_members values ('20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001'),('20000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000002');
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
do $$ begin
 if (select count(*) from public.organizations)<>1 then raise exception 'RLS leak'; end if;
 if public.is_member('20000000-0000-4000-8000-000000000002') then raise exception 'Cross-org membership'; end if;
 begin
  perform public.acquisition_command('20000000-0000-4000-8000-000000000002','controls','{"stopped":false,"budget":10}');
  raise exception 'Cross-org command accepted';
 exception when insufficient_privilege then null; end;
 begin
  insert into public.companies(organization_id,name,domain) values ('20000000-0000-4000-8000-000000000001','Forbidden','forbidden.example');
  raise exception 'Direct write accepted';
 exception when insufficient_privilege then null; end;
end $$;
select public.acquisition_command('20000000-0000-4000-8000-000000000001','import','{"rows":[{"name":"Fixture","email":"fixture@example.test","company":"Fixture","domain":"example.test"},{"name":"Duplicate","email":"fixture@example.test","company":"Fixture","domain":"example.test"}]}');
do $$ declare c uuid; camp uuid; e uuid; m uuid; begin
 if (select count(*) from public.contacts)<>1 then raise exception 'Contact deduplication failed'; end if;
 if (select count(*) from public.companies)<>1 then raise exception 'Company deduplication failed'; end if;
 select id into c from public.contacts limit 1;
 select (public.acquisition_command('20000000-0000-4000-8000-000000000001','campaign','{"name":"Test","offer":"Test offer","min":0,"max":10}')->>'id')::uuid into camp;
 perform public.acquisition_command('20000000-0000-4000-8000-000000000001','assign',jsonb_build_object('contactId',c,'campaignId',camp));
 perform public.acquisition_command('20000000-0000-4000-8000-000000000001','evidence',jsonb_build_object('contactId',c,'signal','developer','observation','Looking for a developer','sourceUrl','https://example.test','quote','Looking for a developer','confidence',0.9,'verified',true,'retrievedAt',now()));
 select id into e from public.research_observations where contact_id=c;
 select (public.acquisition_command('20000000-0000-4000-8000-000000000001','draft',jsonb_build_object('contactId',c,'subject','Test subject','body','Test message with enough detail.','rationale','Evidence','evidenceIds',jsonb_build_array(e)))->>'id')::uuid into m;
 -- A paused campaign cannot approve. Exercise all state transitions in SQL.
 begin
  perform public.acquisition_command('20000000-0000-4000-8000-000000000001','approve',jsonb_build_object('messageId',m));
  raise exception 'Paused campaign approved a draft';
 exception when raise_exception then
  if sqlerrm<>'Activate campaign before approval' then raise; end if;
 end;
 perform public.acquisition_command('20000000-0000-4000-8000-000000000001','campaign',jsonb_build_object('id',camp,'name','Test','offer','Test offer','min',0,'max',10,'status','active','dailyLimit',10,'weights','{"developer":30}'::jsonb));
 perform public.acquisition_command('20000000-0000-4000-8000-000000000001','approve',jsonb_build_object('messageId',m));
 perform public.review_command('20000000-0000-4000-8000-000000000001','edit_message',jsonb_build_object('messageId',m,'subject','Edited subject','body','Edited message with enough detail.','rationale','Changed by operator'));
 if (select status from public.messages where id=m)<>'draft' or (select approved_at from public.messages where id=m) is not null then raise exception 'Edit retained approval'; end if;
 perform public.acquisition_command('20000000-0000-4000-8000-000000000001','approve',jsonb_build_object('messageId',m));
 perform public.acquisition_command('20000000-0000-4000-8000-000000000001','controls','{"stopped":true,"budget":0}');
 if (select status from public.messages where id=m)<>'cancelled' then raise exception 'Kill switch failed to cancel'; end if;
 perform public.acquisition_command('20000000-0000-4000-8000-000000000001','reply',jsonb_build_object('contactId',c,'eventId','event-1','body','Interested','classification','interested'));
 perform public.acquisition_command('20000000-0000-4000-8000-000000000001','reply',jsonb_build_object('contactId',c,'eventId','event-1','body','Interested','classification','interested'));
 if (select count(*) from public.replies)<>1 or (select count(*) from public.opportunities)<>1 then raise exception 'Reply/opportunity idempotency failed'; end if;
 if (select status from public.messages where id=m)<>'cancelled' then raise exception 'Reply did not cancel outreach'; end if;
 perform public.acquisition_command('20000000-0000-4000-8000-000000000001','reply',jsonb_build_object('contactId',c,'eventId','event-2','body','Unsubscribe','classification','unsubscribe'));
 if not (select suppressed from public.contacts where id=c) then raise exception 'Unsubscribe failed'; end if;
 begin
  perform public.acquisition_command('20000000-0000-4000-8000-000000000001','draft',jsonb_build_object('contactId',c,'subject','Blocked','body','Test message with enough detail.','rationale','Evidence','evidenceIds',jsonb_build_array(e)));
  raise exception 'Suppressed contact accepted a draft';
 exception when raise_exception then
  if sqlerrm<>'Contact cannot enter outreach' then raise; end if;
 end;
end $$;
do $$ declare o uuid; c uuid; begin
 select id,contact_id into o,c from public.opportunities limit 1;
 begin
  perform public.acquisition_command('20000000-0000-4000-8000-000000000001','payment',jsonb_build_object('opportunityId',o,'amount',500,'currency','USD','reference','receipt-1','collectedAt',now()));
  raise exception 'Uncontracted payment accepted';
 exception when raise_exception then
  if sqlerrm<>'Record the signed contract reference first' then raise; end if;
 end;
 perform public.acquisition_command('20000000-0000-4000-8000-000000000001','opportunity',jsonb_build_object('id',o,'stage','contract_signed','value',99900,'currency','USD','nextAction','Review receipt','contract','fixture-contract'));
 perform public.acquisition_command('20000000-0000-4000-8000-000000000001','payment',jsonb_build_object('opportunityId',o,'amount',49950,'currency','USD','reference','receipt-1','collectedAt',now()));
 begin
  perform public.acquisition_command('20000000-0000-4000-8000-000000000001','payment',jsonb_build_object('opportunityId',o,'amount',49950,'currency','USD','reference','receipt-1','collectedAt',now()));
  raise exception 'Duplicate payment accepted';
 exception when unique_violation then null; end;
 if (select sum(amount_minor) from public.payments)<>49950 then raise exception 'Cash accounting mismatch'; end if;
 perform public.review_command('20000000-0000-4000-8000-000000000001','erase_contact',jsonb_build_object('contactId',c));
 if exists(select 1 from public.contacts where email='fixture@example.test') or exists(select 1 from public.research_observations) then raise exception 'Privacy erasure incomplete'; end if;
 if exists(select 1 from public.messages where body<>'Content removed at operator request.' or cardinality(evidence_ids)>0) then raise exception 'Message content retained'; end if;
 perform public.acquisition_command('20000000-0000-4000-8000-000000000001','import','{"rows":[{"name":"Reimport","email":"fixture@example.test","company":"Fixture","domain":"example.test"}]}');
 if (select count(*) from public.contacts)<>1 then raise exception 'Erased contact reimported'; end if;
 if (select count(*) from public.payments)<>1 then raise exception 'Erasure removed accounting record'; end if;
end $$;
-- A second operator must not see any of the first organization's domain records.
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
do $$ declare t text; n integer; begin
 foreach t in array array['companies','contacts','campaigns','research_observations','messages','replies','opportunities','payments','audit_logs'] loop
  execute format('select count(*) from public.%I',t) into n;
  if n<>0 then raise exception 'Cross-organization rows visible in %',t; end if;
 end loop;
end $$;
rollback;
