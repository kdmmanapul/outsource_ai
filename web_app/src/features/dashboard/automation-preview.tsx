"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Check,
  CirclePause,
  Clock3,
  FlaskConical,
  LockKeyhole,
  Mail,
  Settings2,
  ShieldCheck,
  Workflow,
} from "lucide-react";
import { previewPlanSchema, type PreviewPlan } from "./preview-plan";
import s from "./control-pages.module.css";

export function AutomationPreview({
  initialPlan,
}: {
  initialPlan: PreviewPlan;
}) {
  const [plan, setPlan] = useState(initialPlan);
  const [fixture, setFixture] = useState(false);
  const [result, setResult] = useState<{
    channel: PreviewPlan["channel"];
    offsets: number[];
    eligible: boolean;
  } | null>(null);
  const [notice, setNotice] = useState("");
  function edit<K extends keyof PreviewPlan>(key: K, value: PreviewPlan[K]) {
    setPlan({ ...plan, [key]: value });
    setResult(null);
    setNotice("");
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = previewPlanSchema.safeParse(plan);
    if (!parsed.success) {
      setNotice(
        "Use a daily limit of 1–50 and follow-up gaps of 1–30 whole days.",
      );
      return;
    }
    const operation = (
      event.nativeEvent as SubmitEvent
    ).submitter?.getAttribute("value");
    if (operation === "save") {
      document.cookie = `outreach-preview-plan=${encodeURIComponent(JSON.stringify(parsed.data))}; Path=/dashboard-preview; Max-Age=31536000; SameSite=Lax${location.protocol === "https:" ? "; Secure" : ""}`;
      setNotice(
        "Plan saved in this browser. This does not schedule jobs or enable sending.",
      );
      return;
    }
    setResult({
      channel: plan.channel,
      eligible: fixture && plan.channel === "email",
      offsets: plan.followups
        ? [0, plan.firstDelay, plan.firstDelay + plan.secondDelay]
        : [0],
    });
    setNotice("");
  }
  return (
    <>
      <div className={s.heading}>
        <div className={s.eyebrow}>
          <Workflow size={14} />
          AUTOMATION
        </div>
        <h1>
          A little less <em>manual.</em>
        </h1>
        <p>Plan the routine. Keep control of every first impression.</p>
      </div>
      <div className={s.statusBanner}>
        <CirclePause size={21} />
        <div>
          <strong>Live sending is disabled</strong>
          <p>
            No sending service is selected or connected. This page runs local
            rehearsals only.
          </p>
        </div>
        <Link href="/dashboard-preview/settings">
          Set up accounts
          <ArrowRight size={15} />
        </Link>
      </div>
      <div className={s.steps} aria-label="Planned outreach workflow">
        {[
          { icon: Mail, label: "Prepare draft", note: "Use verified evidence" },
          {
            icon: ShieldCheck,
            label: "Review & approve",
            note: "You make the decision",
          },
          {
            icon: Clock3,
            label: "Send & follow up",
            note: "Requires live integration",
          },
        ].map((step, index) => (
          <div key={step.label}>
            <span>0{index + 1}</span>
            <step.icon size={20} />
            <strong>{step.label}</strong>
            <small>{step.note}</small>
          </div>
        ))}
      </div>
      <div className={s.columns}>
        <form className={s.card} onSubmit={submit}>
          <div className={s.cardHeading}>
            <div>
              <h2>Your outreach plan</h2>
              <p>Saved locally for preview. No real jobs are created.</p>
            </div>
            <span className={s.badge}>PREVIEW PLAN</span>
          </div>
          <div className={s.fieldGrid}>
            <label>
              Channel
              <select
                value={plan.channel}
                onChange={(event) =>
                  edit("channel", event.target.value as PreviewPlan["channel"])
                }
              >
                <option value="email">Email</option>
                <option value="reddit">Reddit · manual</option>
                <option value="facebook">Facebook · manual</option>
              </select>
            </label>
            <label>
              Daily email limit
              <input
                type="number"
                min={1}
                max={50}
                required
                value={Number.isNaN(plan.dailyLimit) ? "" : plan.dailyLimit}
                disabled={plan.channel !== "email"}
                onChange={(event) =>
                  edit("dailyLimit", event.target.valueAsNumber)
                }
              />
              <small>Proposed cap; live enforcement is not connected.</small>
            </label>
          </div>
          {plan.channel !== "email" && (
            <div className={s.info}>
              This channel uses manual replies. Open the original request,
              review your draft and send it yourself. Account login does not
              enable automated messages.
            </div>
          )}
          <div className={s.rule}>
            <div>
              <strong>Review before the first message</strong>
              <p>Only approved messages can enter a future live sequence.</p>
            </div>
            <span className={s.locked}>
              <LockKeyhole size={13} />
              Required
            </span>
          </div>
          <div className={s.rule}>
            <div>
              <strong>Stop when the buyer replies</strong>
              <p>
                Required for live sending; automatic reply sync is not
                connected.
              </p>
            </div>
            <span className={s.locked}>
              <LockKeyhole size={13} />
              Required
            </span>
          </div>
          <div className={s.rule}>
            <div>
              <strong>Include two follow-ups</strong>
              <p>Keep space between each message.</p>
            </div>
            <button
              type="button"
              className={s.switch}
              role="switch"
              aria-label="Include follow-ups"
              aria-checked={plan.followups}
              onClick={() => edit("followups", !plan.followups)}
            >
              <span />
            </button>
          </div>
          {plan.followups && (
            <div className={s.fieldGrid}>
              <label>
                First follow-up gap
                <input
                  type="number"
                  min={1}
                  max={30}
                  required
                  value={Number.isNaN(plan.firstDelay) ? "" : plan.firstDelay}
                  onChange={(event) =>
                    edit("firstDelay", event.target.valueAsNumber)
                  }
                />
                <small>Days after the first message.</small>
              </label>
              <label>
                Second follow-up gap
                <input
                  type="number"
                  min={1}
                  max={30}
                  required
                  value={Number.isNaN(plan.secondDelay) ? "" : plan.secondDelay}
                  onChange={(event) =>
                    edit("secondDelay", event.target.valueAsNumber)
                  }
                />
                <small>Days after the first follow-up.</small>
              </label>
            </div>
          )}
          <label className={s.fixture}>
            <input
              type="checkbox"
              checked={fixture}
              onChange={(event) => {
                setFixture(event.target.checked);
                setResult(null);
              }}
            />
            <span>
              Use a fictional, verified and approved email recipient
              <small>A test fixture only. No recipient address is used.</small>
            </span>
          </label>
          {notice && (
            <p className={s.info} role="status">
              {notice}
            </p>
          )}
          <div className={s.actions}>
            <button
              className={s.primary}
              type="submit"
              name="action"
              value="rehearse"
            >
              <FlaskConical size={16} />
              Run local rehearsal
            </button>
            <button
              className={s.secondary}
              type="submit"
              name="action"
              value="save"
            >
              Save local plan
            </button>
          </div>
        </form>
        <aside className={s.card} aria-label="Rehearsal results">
          <div className={s.cardHeading}>
            <div>
              <h2>Before anything sends</h2>
              <p>Connection and approval checks stay visible.</p>
            </div>
          </div>
          <ul className={s.checklist}>
            <li>
              <span className={s.pending}>1</span>
              <div>
                <strong>Connect a sending account</strong>
                <p>Choose a service in Accounts & settings.</p>
              </div>
            </li>
            <li>
              <span className={s.pending}>2</span>
              <div>
                <strong>Verify recipient and evidence</strong>
                <p>
                  A public post alone does not supply a verified email address.
                </p>
              </div>
            </li>
            <li>
              <span className={s.pending}>3</span>
              <div>
                <strong>Approve the message</strong>
                <p>Confirm the claim, scope and recipient before scheduling.</p>
              </div>
            </li>
            <li>
              <span className={s.pending}>4</span>
              <div>
                <strong>Complete the sending integration</strong>
                <p>
                  Test delivery, reply handling, opt-outs and sending limits.
                </p>
              </div>
            </li>
          </ul>
          <button className={s.disabled} disabled>
            <LockKeyhole size={15} />
            Enable live sending
          </button>
          <small className={s.caption}>
            Unavailable until a live integration is implemented and verified.
          </small>
          {result && (
            <section className={s.result} aria-live="polite">
              <span className={s.badge}>LOCAL REHEARSAL</span>
              <h3>
                {result.channel !== "email"
                  ? "Manual channel · 0 emails sent"
                  : !result.eligible
                    ? "Blocked · 0 emails sent"
                    : `${result.offsets.length} simulated steps · 0 emails sent`}
              </h3>
              {result.channel !== "email" ? (
                <p>
                  Review and copy the draft in the lead desk, then reply on the
                  original platform.
                </p>
              ) : !result.eligible ? (
                <p>
                  No real lead has been checked for an approved message and
                  verified email here. Select the fictional fixture to inspect a
                  sample sequence.
                </p>
              ) : (
                <ol>
                  {result.offsets.map((offset, index) => (
                    <li key={index}>
                      <Check size={13} />
                      <span>
                        {index === 0 ? "First message" : `Follow-up ${index}`}
                        <small>
                          {offset === 0
                            ? "Day 0 · simulated"
                            : `Day ${offset} · simulated`}
                        </small>
                      </span>
                    </li>
                  ))}
                </ol>
              )}
              <p>No provider was called. No jobs were scheduled.</p>
            </section>
          )}
        </aside>
      </div>
      <div className={s.bottomNote}>
        <Settings2 size={15} />
        <span>
          The private workspace already supports approved-message dry-run
          schedules. <Link href="/">Open workspace setup</Link> to configure
          that separate persisted workflow.
        </span>
      </div>
    </>
  );
}
