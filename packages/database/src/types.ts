// Hand-maintained migration contract. Regenerate from the configured managed DB
// before production; no database has been provisioned in this workspace.
export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

// Adapter contract for a browser-local document. Kept separate from organization SQL records.
export interface VersionedDocumentStore<T> {
  read(): Promise<{ revision: number; data: T } | null>;
  write(expectedRevision: number, data: T): Promise<number>;
}
export type Organization = {
  id: string;
  name: string;
  outbound_stopped: boolean;
  daily_budget_minor: number;
  created_at: string;
};
export type Company = {
  id: string;
  organization_id: string;
  name: string;
  domain: string;
  created_at: string;
};
export type Campaign = {
  id: string;
  organization_id: string;
  name: string;
  offer: string;
  status: "active" | "paused";
  min_price_minor: number;
  max_price_minor: number;
  currency: string;
  daily_limit: number;
  weights: Json;
  created_at: string;
};
export type Contact = {
  id: string;
  organization_id: string;
  company_id: string;
  campaign_id: string | null;
  name: string;
  email: string;
  role: string;
  country: string;
  source: string;
  email_verified: boolean;
  suppressed: boolean;
  replied_at: string | null;
  created_at: string;
};
export type Observation = {
  id: string;
  organization_id: string;
  contact_id: string;
  signal:
    | "developer"
    | "challenge"
    | "launch"
    | "funding"
    | "hiring"
    | "decision_maker"
    | "website"
    | "no_need";
  observation: string;
  source_url: string;
  quote: string;
  confidence: number;
  verified: boolean;
  retrieved_at: string;
  created_at: string;
};
export type Message = {
  id: string;
  organization_id: string;
  contact_id: string;
  campaign_id: string;
  subject: string;
  body: string;
  status: "draft" | "approved" | "cancelled" | "dry_run";
  evidence_ids: string[];
  rationale: string;
  approved_by: string | null;
  approved_at: string | null;
  created_at: string;
};
export type Reply = {
  id: string;
  organization_id: string;
  contact_id: string;
  external_event_id: string;
  body: string;
  classification: string;
  created_at: string;
};
export type Opportunity = {
  id: string;
  organization_id: string;
  contact_id: string;
  campaign_id: string | null;
  stage: string;
  value_minor: number;
  currency: string;
  next_action: string;
  contract_reference: string | null;
  created_at: string;
};
export type Payment = {
  id: string;
  organization_id: string;
  opportunity_id: string;
  amount_minor: number;
  currency: string;
  reference: string;
  status: string;
  collected_at: string;
  created_at: string;
};
export type Audit = {
  id: string;
  organization_id: string;
  actor_id: string;
  action: string;
  resource_id: string | null;
  created_at: string;
};
type Table<T> = { Row: T; Insert: never; Update: never; Relationships: [] };
export type SequenceEnrollment = {
  id: string;
  organization_id: string;
  contact_id: string;
  campaign_id: string;
  created_by: string;
  status: "active" | "paused" | "cancelled" | "completed";
  timezone: string;
  window_start: number;
  window_end: number;
  weekdays: number[];
  start_at: string;
  request_hash: string;
  stop_reason: string | null;
  created_at: string;
  updated_at: string;
};
export type JobRun = {
  id: string;
  organization_id: string;
  enrollment_id: string;
  message_id: string;
  step: number;
  delay_days: number;
  kind: "dry_run";
  status: "queued" | "running" | "succeeded" | "failed" | "cancelled";
  due_at: string;
  available_at: string;
  attempts: number;
  max_attempts: number;
  lease_token: string | null;
  lease_expires_at: string | null;
  started_at: string | null;
  completed_at: string | null;
  last_error_code:
    "lease_expired" | "transient_failure" | "permanent_failure" | null;
  result: "simulated_no_delivery" | null;
  created_at: string;
};
export type JobAttempt = {
  id: string;
  organization_id: string;
  job_id: string;
  attempt: number;
  outcome:
    | "running"
    | "succeeded"
    | "transient_failure"
    | "permanent_failure"
    | "lease_expired"
    | "cancelled";
  started_at: string;
  finished_at: string | null;
};
export type Database = {
  public: {
    Tables: {
      organizations: Table<Organization>;
      organization_members: Table<{ organization_id: string; user_id: string }>;
      companies: Table<Company>;
      contacts: Table<Contact>;
      campaigns: Table<Campaign>;
      research_observations: Table<Observation>;
      messages: Table<Message>;
      replies: Table<Reply>;
      opportunities: Table<Opportunity>;
      payments: Table<Payment>;
      audit_logs: Table<Audit>;
      sequence_enrollments: Table<SequenceEnrollment>;
      job_runs: Table<JobRun>;
      job_attempts: Table<JobAttempt>;
    };
    Views: Record<string, never>;
    Functions: {
      sequence_command: {
        Args: { org: string; operation: string; payload: Json };
        Returns: Json;
      };
      claim_dry_run_jobs: { Args: { batch_limit: number }; Returns: Json };
      finish_dry_run_job: {
        Args: { org: string; job: string; token: string; outcome: string };
        Returns: Json;
      };
      acquisition_command: {
        Args: { org: string; operation: string; payload: Json };
        Returns: Json;
      };
      review_command: {
        Args: { org: string; operation: string; payload: Json };
        Returns: Json;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
