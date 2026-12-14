"use client";

import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type FormEvent,
  type ReactNode,
} from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  Archive,
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  Check,
  Clipboard,
  Download,
  ExternalLink,
  FolderOpen,
  LoaderCircle,
  MessageSquare,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  Upload,
  X,
} from "lucide-react";
import {
  freshnessFilters,
  freshnessLabels,
  opportunityAge,
  type Freshness,
  applyDeskCommand,
  agreedProposal,
  depositFor,
  deskAmount,
  deskMoney,
  deskStages,
  deskToday,
  deskDailyActions,
  emptyDesk,
  followupBucket,
  latestProposal,
  mergeDeskBackup,
  moneyInputValue,
  proposalDocument,
  readDeskState,
  receivedFor,
  type DeskCommand,
  type DeskLead,
  type DeskState,
  type DeskDailyAction,
} from "@outreach/core";
import { deskStorage } from "./desk-storage";
import s from "./client-desk.module.css";
import { DailyActions } from "./daily-actions";
import { ProposalFields, readProposalFields } from "./proposal-fields";

type RecordState = { data: DeskState; revision: number };
type Editor = {
  kind:
    | "lead"
    | "note"
    | "outreach"
    | "contact"
    | "reply"
    | "followup"
    | "proposal"
    | "accept"
    | "receipt";
  leadId?: string;
  revision: number;
};
const stageLabels: Record<DeskLead["stage"], string> = {
  new: "New",
  contacted: "Contacted",
  replied: "Replied",
  proposal: "Proposal sent",
  negotiating: "Negotiating",
  won: "Won",
  lost: "Lost",
};
function subscribeView(listener: () => void) {
  window.addEventListener("popstate", listener);
  window.addEventListener("desk-view", listener);
  return () => {
    window.removeEventListener("popstate", listener);
    window.removeEventListener("desk-view", listener);
  };
}
function errorText(error: unknown) {
  return error instanceof Error && error.name !== "ZodError"
    ? error.message
    : "Check the form: use a valid source URL, complete the required fields and keep amounts within the supported limits.";
}
function download(name: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = name;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function Modal({
  title,
  children,
  close,
  busy,
}: {
  title: string;
  children: ReactNode;
  close: () => void;
  busy: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className={s.dialog}
      onCancel={(event) => {
        if (busy) event.preventDefault();
        else close();
      }}
      aria-labelledby="desk-dialog-title"
    >
      <div className={s.dialogHeading}>
        <h2 id="desk-dialog-title">{title}</h2>
        <button
          disabled={busy}
          type="button"
          aria-label="Close form"
          onClick={close}
        >
          <X size={19} />
        </button>
      </div>
      {children}
    </dialog>
  );
}

export function ClientDesk() {
  const routeParams = useSearchParams();
  const search = useSyncExternalStore(
    subscribeView,
    () => window.location.search,
    () => `?${routeParams.toString()}`,
  );
  const params = new URLSearchParams(search);
  const tab = ["today", "followups", "proposals", "pipeline"].includes(
    params.get("tab") ?? "",
  )
    ? params.get("tab")!
    : "leads";
  const query = params.get("q") ?? "";
  const stage = params.get("stage") ?? "all";
  const archived = params.get("archived") === "1";
  const freshness: Freshness = freshnessFilters.includes(
    params.get("age") as Freshness,
  )
    ? (params.get("age") as Freshness)
    : "all";
  const budgetFilter = params.get("budget") ?? "all";
  const [record, setRecord] = useState<RecordState | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [editor, setEditor] = useState<Editor | null>(null);
  const [formError, setFormError] = useState("");
  const [backup, setBackup] = useState<DeskState | null>(null);
  const [backupRevision, setBackupRevision] = useState(0);
  const fileInput = useRef<HTMLInputElement>(null);
  const [now, setNow] = useState("");
  useEffect(() => {
    let active = true;
    const load = () =>
      deskStorage
        .read()
        .then((stored) => {
          if (!active) return;
          if (
            stored &&
            (!Number.isSafeInteger(stored.revision) || stored.revision < 1)
          )
            throw new Error(
              "Stored workspace revision is invalid. Export a recovery backup before changing anything.",
            );
          setRecord(
            stored
              ? { data: readDeskState(stored.data), revision: stored.revision }
              : { data: emptyDesk, revision: 0 },
          );
          setNow(new Date().toISOString());
          setLoading(false);
        })
        .catch(() => {
          if (active) {
            setError(
              "Your browser workspace could not be loaded. Existing data has not been replaced. Try refreshing, or download a recovery backup.",
            );
            setLoading(false);
          }
        });
    void load();
    const focus = () => {
      if (document.visibilityState === "visible") void load();
    };
    window.addEventListener("focus", focus);
    document.addEventListener("visibilitychange", focus);
    const clock = window.setInterval(
      () => setNow(new Date().toISOString()),
      60_000,
    );
    return () => {
      active = false;
      window.removeEventListener("focus", focus);
      document.removeEventListener("visibilitychange", focus);
      window.clearInterval(clock);
    };
  }, []);
  const today = now ? deskToday(now) : "";
  const leads = record?.data.leads ?? [];
  const matching = leads.filter(
    (lead) =>
      lead.archived === archived &&
      (freshness === "all" ||
        opportunityAge(lead.publishedAt, now) === freshness) &&
      (budgetFilter === "all" ||
        (lead.budgetMinor !== null &&
          (budgetFilter !== "2000" || lead.budgetMinor >= 200_000))) &&
      (stage === "all" || lead.stage === stage) &&
      `${lead.name} ${lead.business} ${lead.request}`
        .toLowerCase()
        .includes(query.toLowerCase()),
  );
  const visible =
    tab === "followups"
      ? matching
          .filter((lead) => followupBucket(lead, today) !== "none")
          .sort((a, b) => a.nextDate.localeCompare(b.nextDate))
      : tab === "proposals"
        ? matching.filter((lead) => lead.proposals.length > 0)
        : matching;
  const selected =
    visible.find((lead) => lead.id === params.get("lead")) ?? visible[0];
  const dailyActions = deskDailyActions(matching, today);
  const editedLead = editor?.leadId
    ? leads.find((lead) => lead.id === editor.leadId)
    : undefined;
  const proposal = selected ? latestProposal(selected) : undefined;
  const financialProposal = selected
    ? (agreedProposal(selected) ?? proposal)
    : undefined;
  const totalReceived = leads.reduce((sum, lead) => sum + receivedFor(lead), 0);
  const due = leads.filter((lead) =>
    ["today", "overdue"].includes(followupBucket(lead, today)),
  ).length;
  function navigate(changes: Record<string, string | null>) {
    const next = new URLSearchParams(window.location.search);
    for (const [key, value] of Object.entries(changes))
      if (value) next.set(key, value);
      else next.delete(key);
    window.history.replaceState(
      null,
      "",
      `/dashboard-preview${next.size ? `?${next}` : ""}`,
    );
    window.dispatchEvent(new Event("desk-view"));
  }
  function open(kind: Editor["kind"], leadId?: string) {
    if (!record) return;
    setFormError("");
    setEditor({ kind, leadId, revision: record.revision });
  }
  function actOnDaily(action: DeskDailyAction) {
    const lead = leads.find((item) => item.id === action.leadId);
    if (!lead) return;
    navigate({
      tab:
        ["proposal", "deposit"].includes(action.kind) && latestProposal(lead)
          ? "proposals"
          : "leads",
      lead: lead.id,
      q: null,
      stage: null,
      budget: null,
      archived: null,
    });
    if (action.kind === "verify") open("lead", lead.id);
    else if (action.kind === "message") open("outreach", lead.id);
    else if (action.kind === "proposal" && !latestProposal(lead))
      open("proposal", lead.id);
    else if (action.kind === "schedule") open("followup", lead.id);
    else
      requestAnimationFrame(() =>
        document
          .getElementById(
            action.kind === "deposit" ? "client-payments" : "client-detail",
          )
          ?.scrollIntoView({
            behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
              ? "instant"
              : "smooth",
            block: "start",
          }),
      );
  }
  async function persist(data: DeskState, expectedRevision: number) {
    const validated = readDeskState(data);
    const revision = await deskStorage.write(expectedRevision, validated);
    setRecord({ data: validated, revision });
    setNow(new Date().toISOString());
  }
  async function mutate(
    command: DeskCommand,
    expectedRevision = record?.revision ?? 0,
  ) {
    if (!record || busy) return false;
    setBusy(true);
    setError("");
    setNotice("");
    setFormError("");
    try {
      const next = applyDeskCommand(record.data, command, {
        id: crypto.randomUUID(),
        now: new Date().toISOString(),
      });
      await persist(next, expectedRevision);
      if (command.type === "add")
        navigate({
          tab: "leads",
          lead: next.leads[0].id,
          stage: null,
          archived: null,
          q: null,
          budget: null,
        });
      setNotice("Saved in this browser.");
      return true;
    } catch (caught) {
      const message = errorText(caught);
      setError(message);
      setFormError(message);
      try {
        const stored = await deskStorage.read();
        if (stored)
          setRecord({
            data: readDeskState(stored.data),
            revision: stored.revision,
          });
      } catch {
        /* Preserve the visible state and error; never reset storage. */
      }
      return false;
    } finally {
      setBusy(false);
    }
  }
  async function submitEditor(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editor || !record) return;
    const values = new FormData(event.currentTarget);
    const text = (name: string) => String(values.get(name) ?? "");
    let command: DeskCommand;
    try {
      if (editor.kind === "lead") {
        const input = {
          name: text("name"),
          business: text("business"),
          sourceUrl: text("sourceUrl"),
          publishedAt: text("publishedAt")
            ? new Date(`${text("publishedAt")}Z`).toISOString()
            : null,
          contactRoute: text("contactRoute"),
          request: text("request"),
          budgetMinor: text("budget").trim()
            ? deskAmount(text("budget"))
            : null,
          verified: values.has("verified"),
          deadline: text("deadline"),
          nextDate: editedLead?.nextDate ?? "",
          nextAction: editedLead?.nextAction ?? "",
        };
        command = editedLead
          ? { type: "edit", leadId: editedLead.id, input }
          : { type: "add", input };
      } else {
        if (!editor.leadId) throw new Error("Select a lead first.");
        const leadId = editor.leadId;
        if (editor.kind === "outreach")
          command = { type: "outreach_draft", leadId, text: text("text") };
        else if (["note", "contact", "reply"].includes(editor.kind))
          command = {
            type: editor.kind as "note" | "contact" | "reply",
            leadId,
            text: text("text"),
          };
        else if (editor.kind === "followup")
          command = {
            type: "followup",
            leadId,
            nextDate: text("nextDate"),
            nextAction: text("nextAction"),
          };
        else if (editor.kind === "proposal")
          command = {
            type: "proposal",
            leadId,
            ...readProposalFields(values),
          };
        else if (editor.kind === "accept")
          command = {
            type: "proposal_accepted",
            leadId,
            contractReference: text("contractReference"),
          };
        else
          command = {
            type: "receipt",
            leadId,
            amountMinor: deskAmount(text("amount")),
            reference: text("reference"),
            collectedAt: new Date().toISOString(),
          };
      }
      if (await mutate(command, editor.revision)) setEditor(null);
    } catch (caught) {
      setFormError(errorText(caught));
    }
  }
  async function copyProposal() {
    if (!selected || !proposal) return;
    try {
      await navigator.clipboard.writeText(proposalDocument(selected, proposal));
      setNotice("Proposal copied. Nothing was sent.");
    } catch {
      setError("Clipboard unavailable. Download the proposal text instead.");
    }
  }
  async function readBackup(file: File | undefined) {
    if (!file || !record) return;
    try {
      if (file.size > 2_000_000)
        throw new Error("Backup must be 2 MB or smaller.");
      const parsed = readDeskState(JSON.parse(await file.text()));
      mergeDeskBackup(record.data, parsed);
      setBackup(parsed);
      setBackupRevision(record.revision);
      setError("");
    } catch (caught) {
      setError(errorText(caught));
    }
    if (fileInput.current) fileInput.current.value = "";
  }
  async function mergeBackup() {
    if (!record || !backup) return;
    setBusy(true);
    try {
      await persist(mergeDeskBackup(record.data, backup), backupRevision);
      setBackup(null);
      setNotice("Backup merged. Existing matching records were kept.");
    } catch (caught) {
      setError(errorText(caught));
    } finally {
      setBusy(false);
    }
  }
  async function recovery() {
    try {
      download(
        "kodastra-recovery.json",
        JSON.stringify(await deskStorage.read(), null, 2),
        "application/json",
      );
    } catch {
      setError(
        "Storage access is blocked. Allow browser storage, then refresh. No data has been overwritten.",
      );
    }
  }
  const editorTitle =
    editor?.kind === "lead"
      ? editedLead
        ? "Edit lead"
        : "Add a lead"
      : editor?.kind === "proposal"
        ? "Build a proposal"
        : editor?.kind === "receipt"
          ? "Record received payment"
          : editor?.kind === "accept"
            ? "Record proposal acceptance"
            : editor?.kind === "followup"
              ? "Set next action"
              : editor?.kind === "contact"
                ? "Record a message you sent"
                : editor?.kind === "reply"
                  ? "Record a buyer reply"
                  : editor?.kind === "outreach"
                    ? "Compose a message"
                    : "Add a note";
  return (
    <div className={s.desk}>
      <div className={s.heading}>
        <div>
          <span>THE KODASTRA WORKSPACE</span>
          <h1>
            {tab === "today" ? (
              <>
                A focused day. <em>A clear next step.</em>
              </>
            ) : tab === "followups" ? (
              <>
                Every next step, <em>in view.</em>
              </>
            ) : tab === "proposals" ? (
              <>
                A clear offer. <em>Ready to share.</em>
              </>
            ) : tab === "pipeline" ? (
              <>
                From conversation <em>to client.</em>
              </>
            ) : (
              <>
                Your next client <em>starts here.</em>
              </>
            )}
          </h1>
          <p>Lead → qualify → propose → follow up → collect.</p>
        </div>
        <button
          className={s.primary}
          disabled={!record || busy}
          onClick={() => open("lead")}
        >
          <Plus size={16} />
          Add lead
        </button>
      </div>
      <div className={s.localNotice}>
        <ShieldCheck size={16} />
        <span>
          <strong>Local workspace.</strong> Saved in this browser on this
          device. No cloud sync or automatic sending. Export a backup before
          clearing browser data.
        </span>
        <Link href="/dashboard-preview/examples">
          View examples
          <ArrowUpRight size={13} />
        </Link>
      </div>
      {error && (
        <div className={s.error} role="alert">
          {error}
          {!record && (
            <button className={s.secondary} onClick={recovery}>
              Download recovery backup
            </button>
          )}
        </div>
      )}
      {notice && (
        <div className={s.success} role="status">
          <Check size={15} />
          {notice}
          <button aria-label="Dismiss notice" onClick={() => setNotice("")}>
            <X size={14} />
          </button>
        </div>
      )}
      <section className={s.metrics} aria-label="Your pipeline summary">
        <div>
          <span>Active leads</span>
          <strong>
            {
              leads.filter(
                (lead) =>
                  !lead.archived && !["won", "lost"].includes(lead.stage),
              ).length
            }
          </strong>
          <small>Your own records, no examples</small>
        </div>
        <button
          onClick={() =>
            navigate({ tab: "followups", archived: null, stage: null })
          }
        >
          <span>Due today or overdue</span>
          <strong>{due}</strong>
          <small>Next actions · Manila dates</small>
        </button>
        <div>
          <span>Proposals prepared</span>
          <strong>
            {leads.filter((lead) => lead.proposals.length > 0).length}
          </strong>
          <small>Sending is recorded manually</small>
        </div>
        <div className={s.collected}>
          <span>Received · USD</span>
          <strong>{deskMoney(totalReceived)}</strong>
          <small>Manually recorded receipts only</small>
        </div>
      </section>
      <div className={s.toolbar}>
        <div className={s.tabs} aria-label="Workspace views">
          {[
            ["today", "Today"],
            ["leads", "Lead desk"],
            ["followups", "Follow-ups"],
            ["proposals", "Proposals"],
            ["pipeline", "Pipeline"],
          ].map(([value, label]) => (
            <button
              key={value}
              aria-pressed={tab === value}
              onClick={() => navigate({ tab: value, lead: null })}
            >
              {label}
            </button>
          ))}
        </div>
        <div className={s.backups}>
          <button
            disabled={!record}
            onClick={() => {
              if (record)
                download(
                  `kodastra-backup-${today}.json`,
                  JSON.stringify(record.data, null, 2),
                  "application/json",
                );
            }}
          >
            <Download size={14} />
            Export backup
          </button>
          <button
            disabled={!record || busy}
            onClick={() => fileInput.current?.click()}
          >
            <Upload size={14} />
            Import backup
          </button>
          <input
            ref={fileInput}
            type="file"
            accept="application/json,.json"
            hidden
            onChange={(event) => void readBackup(event.target.files?.[0])}
            aria-label="Import backup file"
          />
        </div>
      </div>
      <div className={s.filters}>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            navigate({
              q: String(new FormData(event.currentTarget).get("q") ?? ""),
              lead: null,
            });
          }}
        >
          <Search size={15} />
          <input
            key={query}
            name="q"
            defaultValue={query}
            placeholder="Search buyers, businesses or requests…"
            aria-label="Search your leads"
          />
          <button type="submit">Search</button>
          {query && (
            <button
              type="button"
              onClick={() => navigate({ q: null, lead: null })}
            >
              Clear
            </button>
          )}
        </form>
        <label>
          <span>Freshness</span>
          <select
            aria-label="Filter saved leads by freshness"
            value={freshness}
            onChange={(event) =>
              navigate({
                age: event.target.value === "all" ? null : event.target.value,
                lead: null,
              })
            }
          >
            {freshnessFilters.map((value) => (
              <option key={value} value={value}>
                {freshnessLabels[value]}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span>Stage</span>
          <select
            aria-label="Filter by stage"
            value={stage}
            onChange={(event) =>
              navigate({ stage: event.target.value, lead: null })
            }
          >
            <option value="all">All stages</option>
            {deskStages.map((value) => (
              <option key={value} value={value}>
                {stageLabels[value]}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span>Budget</span>
          <select
            aria-label="Filter by stated budget"
            value={budgetFilter}
            onChange={(event) =>
              navigate({
                budget:
                  event.target.value === "all" ? null : event.target.value,
                lead: null,
              })
            }
          >
            <option value="all">Any budget</option>
            <option value="stated">Budget stated</option>
            <option value="2000">$2,000+ stated</option>
          </select>
        </label>
        <label className={s.check}>
          <input
            type="checkbox"
            checked={archived}
            onChange={(event) =>
              navigate({
                archived: event.target.checked ? "1" : null,
                lead: null,
              })
            }
          />
          Archived
        </label>
      </div>
      {loading ? (
        <div className={s.empty} role="status">
          <LoaderCircle size={24} />
          <h2>Opening your workspace…</h2>
          <p>Reading saved records from this browser.</p>
        </div>
      ) : !record ? (
        <div className={s.empty}>
          <h2>Workspace storage unavailable</h2>
          <p>
            Allow browser storage and reload. No empty workspace has been saved
            over your data.
          </p>
        </div>
      ) : tab === "today" ? (
        <DailyActions
          actions={dailyActions}
          leads={leads}
          busy={busy}
          onAction={actOnDaily}
        />
      ) : (
        <>
          {tab === "pipeline" && visible.length > 0 && (
            <section className={s.pipeline} aria-label="Deal pipeline">
              {deskStages.map((value) => (
                <div key={value}>
                  <h2>
                    {stageLabels[value]}
                    <span>
                      {visible.filter((lead) => lead.stage === value).length}
                    </span>
                  </h2>
                  {visible
                    .filter((lead) => lead.stage === value)
                    .map((lead) => (
                      <button
                        key={lead.id}
                        onClick={() => navigate({ lead: lead.id })}
                      >
                        <strong>{lead.name}</strong>
                        <span>{lead.business}</span>
                        <small>
                          {latestProposal(lead)
                            ? deskMoney(latestProposal(lead)!.priceMinor)
                            : "No proposal yet"}
                        </small>
                      </button>
                    ))}
                </div>
              ))}
            </section>
          )}
          <div className={`${s.layout} ${!selected ? s.single : ""}`}>
            <section className={s.list} aria-label="Your leads">
              <div className={s.listTitle}>
                <h2>
                  {tab === "followups"
                    ? "Next actions"
                    : tab === "proposals"
                      ? "Proposal records"
                      : "Your leads"}
                  <span>{visible.length}</span>
                </h2>
              </div>
              {visible.length === 0 ? (
                <div className={s.empty}>
                  <FolderOpen size={29} />
                  <h2>
                    {leads.length === 0
                      ? "Start with one real request."
                      : "Nothing in this view yet."}
                  </h2>
                  <p>
                    {leads.length === 0
                      ? "Add the buyer, the original source and what they need. An email address can come later."
                      : tab === "followups"
                        ? "Set a next action and date on an active lead to see it here."
                        : "Try another stage, clear the search or check your archived leads."}
                  </p>
                  {leads.length === 0 && (
                    <div className={s.actions}>
                      <button
                        className={s.primary}
                        onClick={() => open("lead")}
                      >
                        <Plus size={15} />
                        Add your first lead
                      </button>
                      <Link
                        className={s.secondary}
                        href="/dashboard-preview/examples"
                      >
                        Choose a researched request
                        <ArrowRight size={14} />
                      </Link>
                    </div>
                  )}
                </div>
              ) : (
                visible.map((lead) => (
                  <button
                    key={lead.id}
                    className={`${s.row} ${selected?.id === lead.id ? s.selected : ""}`}
                    aria-pressed={selected?.id === lead.id}
                    onClick={() => {
                      navigate({ lead: lead.id });
                      if (matchMedia("(max-width: 950px)").matches)
                        requestAnimationFrame(() =>
                          document
                            .getElementById("client-detail")
                            ?.scrollIntoView({
                              behavior: matchMedia(
                                "(prefers-reduced-motion: reduce)",
                              ).matches
                                ? "instant"
                                : "smooth",
                            }),
                        );
                    }}
                  >
                    <span className={s.avatar}>
                      {lead.name.slice(0, 2).toUpperCase()}
                    </span>
                    <span>
                      <strong>{lead.name}</strong>
                      <small>{lead.business}</small>
                      <em>
                        {tab === "followups"
                          ? `${lead.nextDate} · ${lead.nextAction}`
                          : new URL(lead.sourceUrl).hostname}
                      </em>
                    </span>
                    <span className={s.rowEnd}>
                      <span className={s.badge}>{stageLabels[lead.stage]}</span>
                      <small>
                        {tab === "proposals"
                          ? latestProposal(lead)?.status
                          : lead.budgetMinor === null
                            ? "Budget unknown"
                            : `${deskMoney(lead.budgetMinor)} stated`}
                      </small>
                      {["today", "overdue"].includes(
                        followupBucket(lead, today),
                      ) && (
                        <em className={s.due}>
                          {followupBucket(lead, today) === "today"
                            ? "Due today"
                            : "Overdue"}
                        </em>
                      )}
                    </span>
                  </button>
                ))
              )}
            </section>
            {selected && (
              <aside
                className={s.detail}
                id="client-detail"
                aria-label="Client lead detail"
              >
                <div className={s.detailHeading}>
                  <div>
                    <span className={s.eyebrow}>
                      {selected.verified
                        ? "SOURCE REVIEWED BY YOU"
                        : "SOURCE CHECK NEEDED"}
                    </span>
                    <h2>{selected.name}</h2>
                    <p>{selected.business}</p>
                  </div>
                  <button
                    className={s.iconButton}
                    disabled={busy || selected.archived}
                    aria-label="Edit lead"
                    onClick={() => open("lead", selected.id)}
                  >
                    <Pencil size={16} />
                  </button>
                </div>
                <div className={s.stageField}>
                  <label>
                    Deal stage
                    <select
                      aria-label="Deal stage"
                      disabled={busy || selected.archived}
                      value={selected.stage}
                      onChange={(event) =>
                        void mutate({
                          type: "stage",
                          leadId: selected.id,
                          stage: event.target.value as DeskLead["stage"],
                        })
                      }
                    >
                      {deskStages.map((value) => (
                        <option key={value} value={value}>
                          {stageLabels[value]}
                        </option>
                      ))}
                    </select>
                  </label>
                  <button
                    className={s.secondary}
                    disabled={busy}
                    onClick={() =>
                      void mutate({
                        type: "archive",
                        leadId: selected.id,
                        archived: !selected.archived,
                      })
                    }
                  >
                    <Archive size={14} />
                    {selected.archived ? "Restore" : "Archive"}
                  </button>
                </div>
                <section className={s.section}>
                  <h3>What they need</h3>
                  <p className={s.prewrap}>{selected.request}</p>
                  <div className={s.facts}>
                    <span>
                      Stated budget
                      <strong>
                        {selected.budgetMinor === null
                          ? "Not stated"
                          : deskMoney(selected.budgetMinor)}
                      </strong>
                    </span>
                    <span>
                      Buyer deadline
                      <strong>{selected.deadline || "Not confirmed"}</strong>
                    </span>
                  </div>
                  <p>
                    Contact route: {selected.contactRoute || "Not recorded"}
                  </p>
                  <a
                    href={selected.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={s.source}
                  >
                    Read original request
                    <ExternalLink size={14} />
                  </a>
                </section>
                {!selected.archived && (
                  <section className={s.section}>
                    <div className={s.sectionTitle}>
                      <h3>Next action</h3>
                      <button
                        className={s.textButton}
                        disabled={
                          busy || ["won", "lost"].includes(selected.stage)
                        }
                        onClick={() => open("followup", selected.id)}
                      >
                        {selected.nextDate ? "Edit" : "Set date"}
                        <CalendarDays size={14} />
                      </button>
                    </div>
                    <p>
                      {selected.nextDate
                        ? `${selected.nextDate} · ${selected.nextAction}`
                        : ["won", "lost"].includes(selected.stage)
                          ? "Closed lead. Pending follow-ups are cleared."
                          : "No follow-up scheduled."}
                    </p>
                    <div className={s.actions}>
                      <button
                        className={s.secondary}
                        disabled={
                          busy || ["won", "lost"].includes(selected.stage)
                        }
                        onClick={() => open("contact", selected.id)}
                      >
                        Record sent message
                      </button>
                      <button
                        className={s.secondary}
                        disabled={busy}
                        onClick={() => open("reply", selected.id)}
                      >
                        <MessageSquare size={14} />
                        Record reply
                      </button>
                      <button
                        className={s.secondary}
                        disabled={busy}
                        onClick={() => open("outreach", selected.id)}
                      >
                        Compose message
                      </button>
                    </div>
                    <small>
                      Manual records only. A reply clears the pending follow-up.
                    </small>
                    {selected.messageDraft && (
                      <details className={s.disclosure}>
                        <summary>Saved outreach draft</summary>
                        <pre>{selected.messageDraft}</pre>
                        <button
                          className={s.secondary}
                          onClick={async () => {
                            try {
                              await navigator.clipboard.writeText(
                                selected.messageDraft,
                              );
                              setNotice(
                                "Message draft copied. Nothing was sent.",
                              );
                            } catch {
                              setError(
                                "Clipboard unavailable. Select and copy the draft text manually.",
                              );
                            }
                          }}
                        >
                          Copy message draft
                        </button>
                      </details>
                    )}
                  </section>
                )}
                <section className={s.section}>
                  <div className={s.sectionTitle}>
                    <h3>Proposal</h3>
                    <button
                      className={s.textButton}
                      disabled={
                        busy ||
                        selected.archived ||
                        ["won", "lost"].includes(selected.stage)
                      }
                      onClick={() => open("proposal", selected.id)}
                    >
                      <Plus size={14} />
                      {proposal ? "New version" : "Build proposal"}
                    </button>
                  </div>
                  {proposal ? (
                    <>
                      <div className={s.facts}>
                        <span>
                          v{proposal.version} · {proposal.status}
                          <strong>{deskMoney(proposal.priceMinor)}</strong>
                        </span>
                        <span>
                          Starting payment · {proposal.depositPercent}%
                          <strong>{deskMoney(depositFor(proposal))}</strong>
                        </span>
                      </div>
                      <p>
                        {proposal.timelineDays} days after payment, content and
                        access.
                      </p>
                      <details
                        className={s.disclosure}
                        open={tab === "proposals"}
                      >
                        <summary>Read proposal</summary>
                        <pre>{proposalDocument(selected, proposal)}</pre>
                      </details>
                      <div className={s.actions}>
                        <button className={s.secondary} onClick={copyProposal}>
                          <Clipboard size={14} />
                          Copy proposal
                        </button>
                        <button
                          className={s.secondary}
                          onClick={() =>
                            download(
                              `kodastra-proposal-v${proposal.version}.txt`,
                              proposalDocument(selected, proposal),
                              "text/plain",
                            )
                          }
                        >
                          <Download size={14} />
                          Download text
                        </button>
                        {proposal.status === "draft" && (
                          <button
                            className={s.secondary}
                            disabled={busy || selected.archived}
                            onClick={() =>
                              void mutate({
                                type: "proposal_sent",
                                leadId: selected.id,
                              })
                            }
                          >
                            Mark sent manually
                          </button>
                        )}
                        {proposal.status === "sent" && (
                          <button
                            className={s.secondary}
                            disabled={busy || selected.archived}
                            onClick={() => open("accept", selected.id)}
                          >
                            Record acceptance
                          </button>
                        )}
                      </div>
                      <small>
                        Copying and marking sent do not deliver a message.
                      </small>
                      {selected.proposals.length > 1 && (
                        <details className={s.disclosure}>
                          <summary>
                            Earlier versions ({selected.proposals.length - 1})
                          </summary>
                          {selected.proposals.slice(0, -1).map((item) => (
                            <details key={item.id}>
                              <summary>
                                v{item.version} · {deskMoney(item.priceMinor)} ·{" "}
                                {item.status}
                              </summary>
                              <pre>{proposalDocument(selected, item)}</pre>
                            </details>
                          ))}
                        </details>
                      )}
                    </>
                  ) : (
                    <p>
                      Prepare a scope, price, starting payment, timeline and
                      exclusions.
                    </p>
                  )}
                </section>
                <section className={s.section} id="client-payments">
                  <div className={s.sectionTitle}>
                    <h3>Payments · USD</h3>
                    <button
                      className={s.textButton}
                      disabled={
                        busy || selected.archived || !agreedProposal(selected)
                      }
                      onClick={() => open("receipt", selected.id)}
                    >
                      <Plus size={14} />
                      Record receipt
                    </button>
                  </div>
                  <div className={s.facts}>
                    <span>
                      Received
                      <strong>{deskMoney(receivedFor(selected))}</strong>
                    </span>
                    <span>
                      {agreedProposal(selected)
                        ? "Remaining agreed balance"
                        : "Unagreed quote balance"}
                      <strong>
                        {financialProposal
                          ? deskMoney(
                              financialProposal.priceMinor -
                                receivedFor(selected),
                            )
                          : "No proposal"}
                      </strong>
                    </span>
                  </div>
                  {financialProposal && (
                    <p>
                      {receivedFor(selected) >= depositFor(financialProposal)
                        ? "Starting payment covered by recorded receipts."
                        : `${deskMoney(Math.max(0, depositFor(financialProposal) - receivedFor(selected)))} of the starting payment remains unrecorded.`}
                    </p>
                  )}
                  <small>
                    Accept the proposal with a signed-contract reference before
                    recording a received payment. Deal stages never create
                    revenue.
                  </small>
                  {selected.receipts.map((receipt) => (
                    <p key={receipt.id} className={s.receipt}>
                      {deskMoney(receipt.amountMinor)}
                      <span>
                        {receipt.reference} · {deskToday(receipt.collectedAt)}
                      </span>
                    </p>
                  ))}
                </section>
                <section className={s.section}>
                  <div className={s.sectionTitle}>
                    <h3>Notes & activity</h3>
                    <button
                      className={s.textButton}
                      disabled={busy || selected.archived}
                      onClick={() => open("note", selected.id)}
                    >
                      <Plus size={14} />
                      Add note
                    </button>
                  </div>
                  <ol className={s.activity}>
                    {selected.activity.map((item, index) => (
                      <li key={`${item.id}-${index}`}>
                        <span>
                          {item.kind} · {deskToday(item.at)}
                        </span>
                        <p>{item.text}</p>
                      </li>
                    ))}
                  </ol>
                </section>
              </aside>
            )}
          </div>
        </>
      )}
      {backup && (
        <Modal
          title="Merge workspace backup"
          busy={busy}
          close={() => setBackup(null)}
        >
          <p>
            {backup.leads.length} lead records validated. Matching records will
            be skipped; conflicting records block the entire import.
          </p>
          <p>Existing data will not be replaced.</p>
          <button className={s.primary} disabled={busy} onClick={mergeBackup}>
            Merge backup
          </button>
        </Modal>
      )}
      {editor && (
        <Modal title={editorTitle} busy={busy} close={() => setEditor(null)}>
          <form
            onSubmit={submitEditor}
            key={`${editor.kind}-${editor.leadId ?? "new"}`}
          >
            {editor.kind === "lead" ? (
              <>
                {editedLead && !editedLead.verified && (
                  <p>
                    Review the original request and confirm it is still open
                    before marking it reviewed.{" "}
                    <a
                      className={s.source}
                      href={editedLead.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Open original request
                      <ExternalLink size={14} />
                    </a>
                  </p>
                )}
                <div className={s.fieldGrid}>
                  <label>
                    Buyer name
                    <input
                      name="name"
                      minLength={2}
                      maxLength={200}
                      required
                      defaultValue={editedLead?.name}
                    />
                  </label>
                  <label>
                    Business / project
                    <input
                      name="business"
                      minLength={2}
                      maxLength={200}
                      required
                      defaultValue={editedLead?.business}
                    />
                  </label>
                </div>
                <label>
                  Original request URL
                  <input
                    name="sourceUrl"
                    type="url"
                    maxLength={2000}
                    required
                    defaultValue={editedLead?.sourceUrl}
                    placeholder="https://…"
                  />
                </label>
                <label>
                  Original posted at · UTC (optional)
                  <input
                    name="publishedAt"
                    type="datetime-local"
                    step="1"
                    defaultValue={editedLead?.publishedAt?.slice(0, 19)}
                  />
                  <small>
                    Use the original request date. Leave blank if unknown;
                    adding a lead does not make it fresh.
                  </small>
                </label>
                <label>
                  Contact route
                  <input
                    name="contactRoute"
                    maxLength={300}
                    defaultValue={editedLead?.contactRoute}
                    placeholder="Email address, profile or contact page · optional"
                  />
                </label>
                <label>
                  What does the buyer need?
                  <textarea
                    name="request"
                    minLength={10}
                    maxLength={6000}
                    required
                    rows={4}
                    defaultValue={editedLead?.request}
                  />
                </label>
                <div className={s.fieldGrid}>
                  <label>
                    Stated budget · USD
                    <input
                      name="budget"
                      inputMode="decimal"
                      defaultValue={
                        editedLead?.budgetMinor == null
                          ? ""
                          : moneyInputValue(editedLead.budgetMinor)
                      }
                      placeholder="Leave blank if unknown"
                    />
                  </label>
                  <label>
                    Buyer deadline
                    <input
                      type="date"
                      name="deadline"
                      defaultValue={editedLead?.deadline}
                    />
                  </label>
                </div>
                <label className={s.check}>
                  <input
                    type="checkbox"
                    name="verified"
                    defaultChecked={editedLead?.verified}
                  />
                  I reviewed the original source.
                </label>
              </>
            ) : editor.kind === "proposal" ? (
              <>
                <p>New versions keep earlier proposals intact. USD only.</p>
                <ProposalFields
                  values={
                    (editedLead && latestProposal(editedLead)) ||
                    record!.data.proposalDefaults
                  }
                />
              </>
            ) : editor.kind === "followup" ? (
              <>
                <label>
                  Next action
                  <input
                    name="nextAction"
                    maxLength={500}
                    defaultValue={editedLead?.nextAction}
                    placeholder="Ask for content, follow up on proposal…"
                  />
                </label>
                <label>
                  Due date · Manila calendar
                  <input
                    name="nextDate"
                    type="date"
                    defaultValue={editedLead?.nextDate}
                  />
                </label>
                <p>
                  Leave the date blank to clear the pending action. Nothing will
                  send automatically.
                </p>
              </>
            ) : editor.kind === "accept" ? (
              <>
                <label>
                  Signed-contract reference
                  <input
                    name="contractReference"
                    maxLength={300}
                    required
                    placeholder="Your signed agreement reference"
                  />
                </label>
                <label className={s.check}>
                  <input type="checkbox" required />I confirmed the buyer
                  accepted this version and the agreement is signed.
                </label>
              </>
            ) : editor.kind === "receipt" ? (
              <>
                <label>
                  Amount received · USD
                  <input
                    name="amount"
                    inputMode="decimal"
                    required
                    placeholder="1000.00"
                  />
                </label>
                <label>
                  Unique receipt / transfer reference
                  <input name="reference" maxLength={200} required />
                </label>
                <label className={s.check}>
                  <input type="checkbox" required />I checked the payment was
                  received. This records it; it does not charge the client.
                </label>
              </>
            ) : (
              <>
                <label>
                  {editor.kind === "outreach"
                    ? "Message draft"
                    : editor.kind === "reply"
                      ? "Buyer’s reply / summary"
                      : editor.kind === "contact"
                        ? "Channel and message / summary"
                        : "Note"}
                  <textarea
                    name="text"
                    aria-label={
                      editor.kind === "outreach"
                        ? "Message draft"
                        : editor.kind === "reply"
                          ? "Buyer’s reply / summary"
                          : editor.kind === "contact"
                            ? "Channel and message / summary"
                            : "Note"
                    }
                    rows={5}
                    required
                    maxLength={6000}
                    defaultValue={
                      editor.kind === "outreach"
                        ? editedLead?.messageDraft ||
                          `Hi ${editedLead?.name}, I saw your website request for ${editedLead?.business}. I run Kodastra: https://kodastra.com/. Could you share the required pages, budget and launch deadline?`
                        : undefined
                    }
                  />
                </label>
                {editor.kind === "contact" && (
                  <label className={s.check}>
                    <input type="checkbox" required />I already sent this
                    message myself.
                  </label>
                )}
                {editor.kind === "reply" && (
                  <p>
                    This records a reply and clears the pending follow-up date.
                  </p>
                )}
              </>
            )}
            {formError && (
              <p className={s.error} role="alert">
                {formError}
              </p>
            )}
            <div className={s.dialogActions}>
              <button
                type="button"
                className={s.secondary}
                disabled={busy}
                onClick={() => setEditor(null)}
              >
                Cancel
              </button>
              <button className={s.primary} type="submit" disabled={busy}>
                {busy
                  ? "Saving…"
                  : editor.kind === "proposal"
                    ? "Save proposal draft"
                    : "Save"}
                <ArrowRight size={14} />
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
