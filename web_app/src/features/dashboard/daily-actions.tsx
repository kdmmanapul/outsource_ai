"use client";
import Link from "next/link";
import {
  ArrowRight,
  CalendarDays,
  Check,
  FileText,
  ShieldCheck,
} from "lucide-react";
import type { DeskDailyAction, DeskLead } from "@outreach/core";
import s from "./daily-actions.module.css";

const labels: Record<DeskDailyAction["kind"], string> = {
  verify: "Check request",
  followup: "Review next step",
  proposal: "Review proposal",
  deposit: "Review payment",
  message: "Compose message",
  schedule: "Set next action",
};
export function DailyActions({
  actions,
  leads,
  busy,
  onAction,
}: {
  actions: DeskDailyAction[];
  leads: DeskLead[];
  busy: boolean;
  onAction: (action: DeskDailyAction) => void;
}) {
  const checks = actions.filter((action) => action.kind === "verify").length;
  const proposals = actions.filter(
    (action) => action.kind === "proposal",
  ).length;
  const due = actions.filter((action) => action.kind === "followup").length;
  return (
    <section className={s.panel} aria-label="Daily action queue">
      <div className={s.heading}>
        <div>
          <span>TODAY’S FOCUS</span>
          <h2>One clear next step.</h2>
          <p>One task per active lead. Due dates use the Manila calendar.</p>
        </div>
        <strong>
          {actions.length}
          <small>{actions.length === 1 ? "action" : "actions"}</small>
        </strong>
      </div>
      <div className={s.summary}>
        <span>
          <CalendarDays size={14} />
          {due} due or overdue
        </span>
        <span>
          <ShieldCheck size={14} />
          {checks} source {checks === 1 ? "check" : "checks"}
        </span>
        <span>
          <FileText size={14} />
          {proposals} {proposals === 1 ? "proposal" : "proposals"} to review
        </span>
      </div>
      {actions.length ? (
        <ol className={s.list}>
          {actions.map((action) => {
            const lead = leads.find((item) => item.id === action.leadId)!;
            return (
              <li key={action.leadId}>
                <span
                  className={`${s.number} ${action.priority < 2 ? s.due : ""}`}
                >
                  {action.priority < 2 ? (
                    <CalendarDays size={16} />
                  ) : action.kind === "verify" ? (
                    <ShieldCheck size={16} />
                  ) : (
                    <ArrowRight size={16} />
                  )}
                </span>
                <div>
                  <small>
                    {lead.name} · {lead.business}
                  </small>
                  <h3>
                    {action.title}
                    {action.dueDate && action.kind === "followup" && (
                      <span>{action.dueDate}</span>
                    )}
                  </h3>
                  <p>{action.detail}</p>
                </div>
                <button disabled={busy} onClick={() => onAction(action)}>
                  {labels[action.kind]}
                  <ArrowRight size={14} />
                </button>
              </li>
            );
          })}
        </ol>
      ) : (
        <div className={s.empty}>
          <Check size={25} />
          <h3>No pending actions in this view.</h3>
          <p>
            Future dated actions stay in Follow-ups. Closed and archived leads
            do not create tasks.
          </p>
          <Link href="/dashboard-preview/examples">
            Browse researched requests
            <ArrowRight size={14} />
          </Link>
        </div>
      )}
      <footer className={s.footer}>
        These are suggestions and manual tasks. No messages, reminders or
        charges are triggered.
      </footer>
    </section>
  );
}
