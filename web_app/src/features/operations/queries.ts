import "server-only";
import { database } from "@/lib/supabase";
export async function loadWorkspace(org: string) {
  const client = await database();
  const [
    companies,
    contacts,
    campaigns,
    evidence,
    messages,
    replies,
    opportunities,
    payments,
    audit,
    enrollments,
    jobs,
    attempts,
  ] = await Promise.all([
    client
      .from("companies")
      .select("*")
      .eq("organization_id", org)
      .order("created_at", { ascending: false })
      .limit(1000),
    client
      .from("contacts")
      .select("*")
      .eq("organization_id", org)
      .order("created_at", { ascending: false })
      .limit(1000),
    client
      .from("campaigns")
      .select("*")
      .eq("organization_id", org)
      .order("created_at")
      .limit(100),
    client
      .from("research_observations")
      .select("*")
      .eq("organization_id", org)
      .order("created_at", { ascending: false })
      .limit(5000),
    client
      .from("messages")
      .select("*")
      .eq("organization_id", org)
      .order("created_at", { ascending: false })
      .limit(1000),
    client
      .from("replies")
      .select("*")
      .eq("organization_id", org)
      .order("created_at", { ascending: false })
      .limit(1000),
    client
      .from("opportunities")
      .select("*")
      .eq("organization_id", org)
      .order("created_at", { ascending: false })
      .limit(1000),
    client
      .from("payments")
      .select("*")
      .eq("organization_id", org)
      .order("created_at", { ascending: false })
      .limit(5000),
    client
      .from("audit_logs")
      .select("*")
      .eq("organization_id", org)
      .order("created_at", { ascending: false })
      .limit(30),
    client
      .from("sequence_enrollments")
      .select("*")
      .eq("organization_id", org)
      .order("created_at", { ascending: false })
      .limit(1000),
    client
      .from("job_runs")
      .select(
        "id,organization_id,enrollment_id,message_id,step,delay_days,kind,status,due_at,available_at,attempts,max_attempts,lease_expires_at,started_at,completed_at,last_error_code,result,created_at",
      )
      .eq("organization_id", org)
      .order("created_at", { ascending: false })
      .limit(4000),
    client
      .from("job_attempts")
      .select("*")
      .eq("organization_id", org)
      .order("started_at", { ascending: false })
      .limit(10000),
  ]);
  if (
    [
      companies,
      contacts,
      campaigns,
      evidence,
      messages,
      replies,
      opportunities,
      payments,
      audit,
      enrollments,
      jobs,
      attempts,
    ].some((r) => r.error)
  )
    throw new Error("Database query failed. Check migration and membership.");
  return {
    companies: companies.data ?? [],
    contacts: contacts.data ?? [],
    campaigns: campaigns.data ?? [],
    evidence: evidence.data ?? [],
    messages: messages.data ?? [],
    replies: replies.data ?? [],
    opportunities: opportunities.data ?? [],
    payments: payments.data ?? [],
    audit: audit.data ?? [],
    enrollments: enrollments.data ?? [],
    jobs: jobs.data ?? [],
    attempts: attempts.data ?? [],
    observedAt: new Date().toISOString(),
  };
}
export type WorkspaceData = Awaited<ReturnType<typeof loadWorkspace>>;
