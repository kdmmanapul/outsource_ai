import type {
  Contact,
  SequenceEnrollment,
  JobRun,
  JobAttempt,
  Message,
} from "@outreach/database";
import { SequenceForm } from "./sequence-form";
export function SequencePanel({
  org,
  contacts,
  enrollments,
  jobs,
  attempts,
  messages,
}: {
  org: string;
  contacts: Contact[];
  enrollments: SequenceEnrollment[];
  jobs: Omit<JobRun, "lease_token">[];
  attempts: JobAttempt[];
  messages: Message[];
}) {
  return (
    <>
      <p className="notice">
        Persistent dry-run sequences · No delivery provider is installed. Jobs
        run only when the separate development worker is configured. Completed
        dry runs are simulations, not delivered messages. Refresh this view to
        inspect worker progress.
      </p>
      {!enrollments.length && (
        <section className="empty">
          <h2>No sequences scheduled</h2>
          <p>
            Open a lead, approve its messages in Campaigns, then schedule its
            dry-run sequence.
          </p>
        </section>
      )}
      {enrollments.map((e) => (
        <section className="panel" key={e.id}>
          <div className="toolbar">
            <h2>
              {contacts.find((c) => c.id === e.contact_id)?.name ?? "Contact"}{" "}
              <span className="badge">{e.status}</span>
            </h2>
            <small>
              {e.timezone} · {e.window_start}:00–{e.window_end}:00
            </small>
          </div>
          {e.stop_reason && <p>Reason: {e.stop_reason.replaceAll("_", " ")}</p>}
          <div className="sequence-actions">
            {e.status === "active" && (
              <SequenceForm org={org} operation="pause" label="Pause sequence">
                <input type="hidden" name="enrollmentId" value={e.id} />
              </SequenceForm>
            )}
            {e.status === "paused" && (
              <SequenceForm
                org={org}
                operation="resume"
                label="Resume sequence"
              >
                <input type="hidden" name="enrollmentId" value={e.id} />
              </SequenceForm>
            )}
            {["active", "paused"].includes(e.status) && (
              <SequenceForm
                org={org}
                operation="cancel"
                label="Cancel pending steps"
              >
                <input type="hidden" name="enrollmentId" value={e.id} />
              </SequenceForm>
            )}
          </div>
          {jobs
            .filter((j) => j.enrollment_id === e.id)
            .sort((a, b) => a.step - b.step)
            .map((j) => (
              <article key={j.id} className="message">
                <div className="toolbar">
                  <b>
                    {j.step}.{" "}
                    {messages.find((m) => m.id === j.message_id)?.subject ??
                      "Message"}
                  </b>
                  <span className="badge">
                    {j.status === "succeeded"
                      ? "Simulated · no delivery"
                      : j.status}
                  </span>
                </div>
                <p>
                  Day {j.delay_days} · Due {new Date(j.due_at).toLocaleString()}{" "}
                  · Attempts {j.attempts}/{j.max_attempts}
                </p>
                <small>
                  Next eligible attempt:{" "}
                  {new Date(j.available_at).toLocaleString()} · Job{" "}
                  {j.id.slice(0, 8)}
                </small>
                {j.last_error_code && (
                  <p className="error">
                    {j.last_error_code.replaceAll("_", " ")}. Inspect attempt
                    history before retrying.
                  </p>
                )}
                {j.status === "failed" &&
                  j.attempts < 5 &&
                  ["active", "paused"].includes(e.status) && (
                    <SequenceForm
                      org={org}
                      operation="retry_job"
                      label="Queue manual retry"
                    >
                      <input type="hidden" name="jobId" value={j.id} />
                    </SequenceForm>
                  )}
                <details>
                  <summary>Attempt history</summary>
                  {attempts
                    .filter((a) => a.job_id === j.id)
                    .sort((a, b) => a.attempt - b.attempt)
                    .map((a) => (
                      <p key={a.id}>
                        #{a.attempt} · {a.outcome.replaceAll("_", " ")} ·{" "}
                        {new Date(a.started_at).toLocaleString()}
                        {a.finished_at &&
                          ` → ${new Date(a.finished_at).toLocaleString()}`}
                      </p>
                    ))}
                  {!attempts.some((a) => a.job_id === j.id) && (
                    <p>Not started.</p>
                  )}
                </details>
              </article>
            ))}
        </section>
      ))}
    </>
  );
}
