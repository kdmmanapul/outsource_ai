-- Apply only to a new, isolated managed development database.
create table public.organizations (
 id uuid primary key default gen_random_uuid(), name text not null,
 outbound_stopped boolean not null default true,
 daily_budget_minor integer not null default 0 check(daily_budget_minor>=0),
 created_at timestamptz not null default now()
);
create table public.organization_members (
 organization_id uuid not null references public.organizations(id),
 user_id uuid not null references auth.users(id), primary key(organization_id,user_id)
);
create function public.is_member(org uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.organization_members where organization_id=org and user_id=auth.uid());
$$;
create table public.companies (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id),
 name text not null check(length(name) between 1 and 200), domain text not null check(domain=lower(domain)),
 created_at timestamptz not null default now(), unique(organization_id,domain), unique(organization_id,id)
);
create table public.campaigns (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id),
 name text not null check(length(name) between 1 and 200), offer text not null,
 status text not null default 'paused' check(status in ('active','paused')),
 min_price_minor integer not null check(min_price_minor>=0), max_price_minor integer not null check(max_price_minor>=min_price_minor),
 currency text not null default 'USD' check(currency ~ '^[A-Z]{3}$'),
 weights jsonb not null default '{"developer":30,"challenge":25,"launch":20,"funding":20,"hiring":15,"decision_maker":10,"website":15,"no_need":-30}',
 daily_limit integer not null default 10 check(daily_limit between 1 and 100),
 created_at timestamptz not null default now(), unique(organization_id,id)
);
create table public.contacts (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id),
 company_id uuid not null, campaign_id uuid, name text not null, email text not null check(email=lower(email) and email like '%@%'),
 role text not null default '', country text not null default '', source text not null default 'csv',
 email_verified boolean not null default false, suppressed boolean not null default false, replied_at timestamptz,
 created_at timestamptz not null default now(), unique(organization_id,email), unique(organization_id,id),
 foreign key(organization_id,company_id) references public.companies(organization_id,id),
 foreign key(organization_id,campaign_id) references public.campaigns(organization_id,id)
);
create table public.research_observations (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id), contact_id uuid not null,
 signal text not null check(signal in ('developer','challenge','launch','funding','hiring','decision_maker','website','no_need')),
 observation text not null check(length(observation) between 10 and 2000), source_url text not null check(source_url ~ '^https?://'),
 quote text not null check(length(quote) between 10 and 4000), confidence double precision not null check(confidence between 0 and 1),
 verified boolean not null default false, retrieved_at timestamptz not null, created_at timestamptz not null default now(),
 unique(organization_id,contact_id,signal,source_url,quote), unique(organization_id,id),
 foreign key(organization_id,contact_id) references public.contacts(organization_id,id)
);
create table public.messages (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id), contact_id uuid not null, campaign_id uuid not null,
 subject text not null check(length(subject) between 1 and 200), body text not null check(length(body) between 20 and 4000),
 status text not null default 'draft' check(status in ('draft','approved','cancelled','dry_run')),
 evidence_ids uuid[] not null check(cardinality(evidence_ids)>0), rationale text not null,
 approved_by uuid references auth.users(id), approved_at timestamptz, created_at timestamptz not null default now(),
 unique(organization_id,id), foreign key(organization_id,contact_id) references public.contacts(organization_id,id),
 foreign key(organization_id,campaign_id) references public.campaigns(organization_id,id)
);
create table public.replies (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id), contact_id uuid not null,
 external_event_id text not null, body text not null check(length(body) between 1 and 10000),
 classification text not null check(classification in ('interested','meeting_requested','pricing_inquiry','needs_information','follow_up_later','referral','not_interested','unsubscribe','out_of_office','automated','review')),
 created_at timestamptz not null default now(), unique(organization_id,external_event_id),
 foreign key(organization_id,contact_id) references public.contacts(organization_id,id)
);
create table public.opportunities (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id), contact_id uuid not null, campaign_id uuid,
 stage text not null default 'interested' check(stage in ('interested','discovery_scheduled','discovery_completed','proposal_sent','negotiation','contract_signed','payment_received','closed_lost')),
 value_minor integer not null default 0 check(value_minor>=0), currency text not null default 'USD' check(currency ~ '^[A-Z]{3}$'),
 next_action text not null default '', contract_reference text, created_at timestamptz not null default now(),
 unique(organization_id,contact_id), unique(organization_id,id),
 foreign key(organization_id,contact_id) references public.contacts(organization_id,id),
 foreign key(organization_id,campaign_id) references public.campaigns(organization_id,id)
);
create table public.payments (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id), opportunity_id uuid not null,
 amount_minor integer not null check(amount_minor>0), currency text not null check(currency ~ '^[A-Z]{3}$'),
 reference text not null check(length(reference) between 1 and 200), status text not null default 'collected' check(status='collected'),
 collected_at timestamptz not null, created_at timestamptz not null default now(), unique(organization_id,reference),
 foreign key(organization_id,opportunity_id) references public.opportunities(organization_id,id)
);
create table public.audit_logs (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id),
 actor_id uuid not null references auth.users(id), action text not null, resource_id uuid, created_at timestamptz not null default now()
);
do $$ declare t text; begin
 foreach t in array array['organizations','organization_members','companies','campaigns','contacts','research_observations','messages','replies','opportunities','payments','audit_logs'] loop
 execute format('alter table public.%I enable row level security',t);
 execute format('revoke all on public.%I from anon, authenticated',t);
 execute format('grant select on public.%I to authenticated',t);
 if t='organizations' then
 execute format('create policy member_read on public.%I for select to authenticated using(public.is_member(id))',t);
 else
 execute format('create policy member_read on public.%I for select to authenticated using(public.is_member(organization_id))',t);
 execute format('create index on public.%I (organization_id)',t);
 end if;
 end loop;
end $$;

-- A single transactional command boundary. All organization mutations serialize on
-- the same row, including approval, suppression and pause. No direct client writes.
create function public.acquisition_command(org uuid, operation text, payload jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare c public.contacts; m public.messages; item jsonb; company uuid; resource uuid; count_rows integer:=0; o public.opportunities;
begin
 if not public.is_member(org) then raise exception 'Organization access denied' using errcode='42501'; end if;
 perform 1 from public.organizations where id=org for update;
 if octet_length(payload::text)>1500000 then raise exception 'Payload too large'; end if;
 if (select count(*) from public.audit_logs where organization_id=org and actor_id=auth.uid() and created_at > now()-interval '1 minute')>=60 then raise exception 'Rate limit: try again in a minute'; end if;
 if operation='import' then
   if jsonb_array_length(payload->'rows') not between 1 and 500 then raise exception 'Import 1-500 rows'; end if;
   for item in select * from jsonb_array_elements(payload->'rows') loop
     insert into public.companies(organization_id,name,domain) values(org,item->>'company',item->>'domain') on conflict(organization_id,domain) do update set domain=excluded.domain returning id into company;
     insert into public.contacts(organization_id,company_id,name,email,role,country) values(org,company,item->>'name',lower(item->>'email'),coalesce(item->>'role',''),coalesce(item->>'country','')) on conflict(organization_id,email) do nothing returning id into resource;
     if found then count_rows:=count_rows+1; end if;
   end loop;
 elsif operation='campaign' then
   if payload->>'id' is null then
     insert into public.campaigns(organization_id,name,offer,min_price_minor,max_price_minor) values(org,payload->>'name',payload->>'offer',(payload->>'min')::integer,(payload->>'max')::integer) returning id into resource;
   else
     update public.campaigns set name=payload->>'name',offer=payload->>'offer',status=payload->>'status',daily_limit=(payload->>'dailyLimit')::integer,weights=payload->'weights', min_price_minor=(payload->>'min')::integer,max_price_minor=(payload->>'max')::integer where organization_id=org and id=(payload->>'id')::uuid returning id into resource;
     if not found then raise exception 'Campaign not found'; end if;
     if payload->>'status'='paused' then update public.messages set status='cancelled' where organization_id=org and campaign_id=resource and status='approved'; end if;
   end if;
 elsif operation='controls' then
   update public.organizations set outbound_stopped=(payload->>'stopped')::boolean, daily_budget_minor=(payload->>'budget')::integer where id=org;
   if (payload->>'stopped')::boolean then update public.messages set status='cancelled' where organization_id=org and status='approved'; end if;
 elsif operation in ('assign','evidence','draft','suppress','reply') then
   select * into c from public.contacts where organization_id=org and id=(payload->>'contactId')::uuid for update;
   if not found then raise exception 'Contact not found'; end if;
   resource:=c.id;
   if operation='assign' then
     update public.contacts set campaign_id=(payload->>'campaignId')::uuid where id=c.id;
     update public.messages set status='cancelled' where organization_id=org and contact_id=c.id and status in ('draft','approved');
   elsif operation='evidence' then
     insert into public.research_observations(organization_id,contact_id,signal,observation,source_url,quote,confidence,verified,retrieved_at) values(org,c.id,payload->>'signal',payload->>'observation',payload->>'sourceUrl',payload->>'quote',(payload->>'confidence')::double precision,(payload->>'verified')::boolean,(payload->>'retrievedAt')::timestamptz) on conflict do nothing;
   elsif operation='suppress' then
     update public.contacts set suppressed=true where id=c.id;
     update public.messages set status='cancelled' where organization_id=org and contact_id=c.id and status in ('draft','approved');
   elsif operation='draft' then
     if c.suppressed or c.replied_at is not null or c.campaign_id is null then raise exception 'Contact cannot enter outreach'; end if;
     if exists(select 1 from jsonb_array_elements_text(payload->'evidenceIds') e where not exists(select 1 from public.research_observations r where r.organization_id=org and r.contact_id=c.id and r.id=e::uuid and r.verified)) then raise exception 'Use verified evidence belonging to this contact'; end if;
     insert into public.messages(organization_id,contact_id,campaign_id,subject,body,evidence_ids,rationale) values(org,c.id,c.campaign_id,payload->>'subject',payload->>'body',array(select v::uuid from jsonb_array_elements_text(payload->'evidenceIds') v),payload->>'rationale') returning id into resource;
   elsif operation='reply' then
     insert into public.replies(organization_id,contact_id,external_event_id,body,classification) values(org,c.id,payload->>'eventId',payload->>'body',payload->>'classification') on conflict do nothing;
     if found then
       update public.contacts set replied_at=now(),suppressed=suppressed or payload->>'classification'='unsubscribe' where id=c.id;
       update public.messages set status='cancelled' where organization_id=org and contact_id=c.id and status in ('draft','approved');
       if payload->>'classification' in ('interested','meeting_requested','pricing_inquiry') then insert into public.opportunities(organization_id,contact_id,campaign_id) values(org,c.id,c.campaign_id) on conflict do nothing; end if;
     end if;
   end if;
 elsif operation in ('approve','dry_run') then
   select * into m from public.messages where organization_id=org and id=(payload->>'messageId')::uuid for update;
   if not found then raise exception 'Message not found'; end if;
   select * into c from public.contacts where id=m.contact_id and organization_id=org;
   if c.suppressed or c.replied_at is not null then raise exception 'Contact stopped outreach'; end if;
   if operation='approve' then
     if m.status<>'draft' then raise exception 'Only drafts can be approved'; end if;
     if not exists(select 1 from public.campaigns where id=m.campaign_id and organization_id=org and status='active') then raise exception 'Activate campaign before approval'; end if;
     update public.messages set status='approved',approved_by=auth.uid(),approved_at=now() where id=m.id;
   else
     if m.status<>'approved' then raise exception 'Approval required for dry run'; end if;
     update public.messages set status='dry_run' where id=m.id;
   end if;
   resource:=m.id;
 elsif operation='opportunity' then
   update public.opportunities set stage=payload->>'stage',value_minor=(payload->>'value')::integer,currency=payload->>'currency',next_action=payload->>'nextAction',contract_reference=nullif(payload->>'contract','') where organization_id=org and id=(payload->>'id')::uuid returning id into resource;
   if not found then raise exception 'Opportunity not found'; end if;
 elsif operation='payment' then
   select * into o from public.opportunities where organization_id=org and id=(payload->>'opportunityId')::uuid;
   if not found or o.contract_reference is null then raise exception 'Record the signed contract reference first'; end if;
   if o.currency<>payload->>'currency' then raise exception 'Payment currency must match contract'; end if;
   insert into public.payments(organization_id,opportunity_id,amount_minor,currency,reference,collected_at) values(org,o.id,(payload->>'amount')::integer,payload->>'currency',payload->>'reference',(payload->>'collectedAt')::timestamptz) returning id into resource;
 else raise exception 'Unsupported command'; end if;
 insert into public.audit_logs(organization_id,actor_id,action,resource_id) values(org,auth.uid(),operation,resource);
 return jsonb_build_object('id',resource,'imported',count_rows);
end $$;
revoke all on function public.acquisition_command(uuid,text,jsonb) from public, anon;
grant execute on function public.acquisition_command(uuid,text,jsonb) to authenticated;
revoke all on function public.is_member(uuid) from public, anon;
grant execute on function public.is_member(uuid) to authenticated;
