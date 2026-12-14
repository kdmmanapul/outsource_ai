"use client";
import { useEffect, useState } from "react";
import {
  ArrowUpRight,
  RefreshCw,
  Clock3,
  PauseCircle,
  ShieldCheck,
} from "lucide-react";
import { VirtualOffice } from "./office-scene";
import Link from "next/link";
import {
  workroomModel,
  type WorkroomInput,
  type DeskId,
  type WorkroomDestination,
} from "./model";
export function Workroom({
  data,
  onOpen,
  onRefresh,
  preview = false,
}: {
  data: WorkroomInput;
  onOpen?: (destination: WorkroomDestination) => void;
  onRefresh?: () => void;
  preview?: boolean;
}) {
  const [selected, setSelected] = useState<DeskId>("prospects");
  const [autoRefresh, setAutoRefresh] = useState(false);
  useEffect(() => {
    if (!autoRefresh || !onRefresh) return;
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") onRefresh();
    }, 15000);
    return () => clearInterval(timer);
  }, [autoRefresh, onRefresh]);
  const model = workroomModel(data);
  const desk = model.desks.find((d) => d.id === selected)!;
  const timestamp =
    new Date(data.observedAt).toISOString().replace("T", " ").slice(0, 19) +
    " UTC";
  const jobs = [
    ...model.recovering,
    ...model.failed,
    ...model.running,
    ...model.queued,
  ].slice(0, 8);
  return (
    <section className="workroom" aria-label="Acquisition workroom">
      <div className="workroom-heading">
        <div>
          <span className="workroom-eyebrow">
            KODASTRA · ACQUISITION OPERATIONS
          </span>
          <h2>Virtual office</h2>
          <p>One shared room for your acquisition workflow.</p>
        </div>
        {onRefresh && (
          <div className="workroom-refresh">
            <label className="check">
              <input
                type="checkbox"
                checked={autoRefresh}
                onChange={(e) => setAutoRefresh(e.target.checked)}
              />
              Refresh every 15s
            </label>
            <button className="secondary" onClick={onRefresh}>
              <RefreshCw size={14} /> Refresh
            </button>
          </div>
        )}
      </div>
      <div className="workroom-disclosure">
        <ShieldCheck size={16} />
        <span>
          {preview
            ? "Empty development preview. No organization data is loaded."
            : "Practice schedules only. Emails are never sent."}{" "}
          Select an avatar to see its queue and next action.
        </span>
        {preview && (
          <Link className="setup-link" href="/">
            Connect workspace <ArrowUpRight size={14} />
          </Link>
        )}
      </div>
      <div className="workroom-body">
        <VirtualOffice
          desks={model.desks}
          selected={selected}
          onSelect={setSelected}
          running={model.running.length}
        />
        <aside className="station-detail" aria-label="Selected station">
          <span className="workroom-eyebrow">STATION DETAILS</span>
          <h3>{desk.label}</h3>
          <span className={`station-status station-status-${desk.tone}`}>
            {desk.state}
          </span>
          <p>{desk.description}</p>
          <div className="station-number">
            {desk.count}
            <small>{desk.unit}</small>
          </div>
          <details className="station-technical">
            <summary>Technical details</summary>
            {desk.id === "runner" && (
              <dl className="worker-breakdown">
                <div>
                  <dt>Due for eligibility check</dt>
                  <dd>{model.due.length}</dd>
                </div>
                <div>
                  <dt>Queued in total</dt>
                  <dd>{model.queued.length}</dd>
                </div>
                <div>
                  <dt>Expired / invalid leases</dt>
                  <dd>{model.recovering.length}</dd>
                </div>
                <div>
                  <dt>Failed jobs</dt>
                  <dd>{model.failed.length}</dd>
                </div>
                <div>
                  <dt>Completed simulations</dt>
                  <dd>{model.simulated}</dd>
                </div>
              </dl>
            )}
            <p className="station-help">
              <Clock3 size={13} /> Updated: {timestamp}. This is a snapshot of
              loaded records. A job lease is not a worker health heartbeat.
            </p>
          </details>
          {onOpen ? (
            <button
              className="secondary"
              onClick={() => onOpen(desk.destination)}
            >
              Open {desk.destination.toLowerCase()} <ArrowUpRight size={14} />
            </button>
          ) : (
            <p className="station-help">
              Connect the private workspace to open operator controls.
            </p>
          )}
        </aside>
      </div>
      <details
        className="workroom-activity"
        open={
          model.failed.length > 0 || model.recovering.length > 0 || undefined
        }
      >
        <summary>
          Task history{jobs.length ? ` (${jobs.length} shown)` : ""}
        </summary>
        <div className="toolbar">
          <h3>Practice runs</h3>
          <span>
            {preview
              ? "No records loaded"
              : "Loaded records only · no delivery is represented here"}
          </span>
        </div>
        {jobs.length ? (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Job</th>
                  <th>State</th>
                  <th>Attempt</th>
                  <th>Next eligible time</th>
                </tr>
              </thead>
              <tbody>
                {jobs.map((j) => (
                  <tr key={j.id}>
                    <td>
                      Dry run · {j.id.slice(0, 8)}
                      <small className="workroom-job-step">Step {j.step}</small>
                    </td>
                    <td>
                      {model.recovering.some((r) => r.id === j.id)
                        ? "Lease needs recovery"
                        : j.status === "running"
                          ? "Running at snapshot"
                          : j.status}
                    </td>
                    <td>
                      {j.attempts}/{j.max_attempts}
                    </td>
                    <td>
                      {new Date(j.available_at)
                        .toISOString()
                        .replace("T", " ")
                        .slice(0, 16)}{" "}
                      UTC
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="workroom-empty">
            <PauseCircle size={22} />
            <div>
              <b>No pending or running jobs in this snapshot</b>
              <p>
                Schedule an approved dry-run sequence and run the independent
                worker to observe real job transitions. Avatar presence and
                visitor movement do not indicate active agent sessions.
              </p>
            </div>
          </div>
        )}
      </details>
    </section>
  );
}
