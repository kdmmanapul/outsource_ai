"use client";
import { useEffect, useState, type FormEvent } from "react";
import {
  applyDeskCommand,
  emptyDesk,
  readDeskState,
  type DeskState,
} from "@outreach/core";
import { FileText, Save } from "lucide-react";
import { deskStorage } from "./desk-storage";
import { ProposalFields, readProposalFields } from "./proposal-fields";
import s from "./proposal-defaults.module.css";

export function ProposalDefaultsPanel() {
  const [record, setRecord] = useState<{
    data: DeskState;
    revision: number;
  } | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function load() {
    setError("");
    setMessage("");
    try {
      const stored = await deskStorage.read();
      if (
        stored &&
        (!Number.isSafeInteger(stored.revision) || stored.revision < 1)
      )
        throw new Error("Stored workspace revision is invalid.");
      setRecord(
        stored
          ? { data: readDeskState(stored.data), revision: stored.revision }
          : { data: emptyDesk, revision: 0 },
      );
    } catch {
      setError(
        "Saved defaults could not be read. Existing workspace data is unchanged. Open the working desk for recovery.",
      );
    }
  }
  useEffect(() => {
    let active = true;
    deskStorage
      .read()
      .then((stored) => {
        if (!active) return;
        if (
          stored &&
          (!Number.isSafeInteger(stored.revision) || stored.revision < 1)
        )
          throw new Error("Invalid workspace revision");
        setRecord(
          stored
            ? { data: readDeskState(stored.data), revision: stored.revision }
            : { data: emptyDesk, revision: 0 },
        );
      })
      .catch(() => {
        if (active)
          setError(
            "Saved defaults could not be read. Existing workspace data is unchanged. Open the working desk for recovery.",
          );
      });
    return () => {
      active = false;
    };
  }, []);
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!record || busy) return;
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const next = applyDeskCommand(
        record.data,
        { type: "proposal_defaults", input: readProposalFields(form) },
        { id: crypto.randomUUID(), now: new Date().toISOString() },
      );
      const revision = await deskStorage.write(record.revision, next);
      setRecord({ data: next, revision });
      setMessage(
        "Proposal defaults saved in this browser. Existing proposals were not changed.",
      );
    } catch (caught) {
      setError(
        caught instanceof Error && caught.name !== "ZodError"
          ? caught.message
          : "Check scope, price, percentage, timeline and payment terms.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <section
      className={s.panel}
      id="proposal-defaults"
      aria-label="Proposal defaults"
    >
      <div className={s.heading}>
        <FileText size={21} />
        <div>
          <h2>Proposal defaults</h2>
          <p>Your usual offer, ready for the next proposal.</p>
        </div>
        <span>USD · LOCAL WORKSPACE</span>
      </div>
      <p className={s.note}>
        Saved with your browser workspace and included in backups. New proposals
        start from these defaults; existing versions keep their own terms.
      </p>
      {error && (
        <p className={s.error} role="alert">
          {error}
        </p>
      )}
      {record ? (
        <details className={s.disclosure}>
          <summary>Customize proposal defaults</summary>
          <form key={record.revision} onSubmit={save}>
            <ProposalFields values={record.data.proposalDefaults} />
            <div className={s.actions}>
              <button type="submit" disabled={busy}>
                <Save size={15} />
                {busy ? "Saving…" : "Save proposal defaults"}
              </button>
              <button type="button" disabled={busy} onClick={load}>
                Reload saved defaults
              </button>
            </div>
          </form>
        </details>
      ) : (
        !error && <p className={s.note}>Loading saved defaults…</p>
      )}
      {message && (
        <p className={s.success} role="status">
          {message}
        </p>
      )}
    </section>
  );
}
