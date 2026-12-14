"use client";
import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, Plus } from "lucide-react";
import {
  applyDeskCommand,
  emptyDesk,
  readDeskState,
  sourceIdentity,
} from "@outreach/core";
import { deskStorage } from "./desk-storage";
import s from "./research-import.module.css";

type ResearchedLead = {
  name: string;
  business: string;
  request: string;
  url: string;
  verification: string;
  publishedBudget: string;
  projectBudgetMinor?: number;
  publishedAt?: string | null;
  discovered?: boolean;
};
export function ResearchImportButton({ lead }: { lead: ResearchedLead }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<{
    id: string;
    archived: boolean;
    duplicate: boolean;
  } | null>(null);
  async function add() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const stored = await deskStorage.read();
      if (
        stored &&
        (!Number.isSafeInteger(stored.revision) || stored.revision < 1)
      )
        throw new Error(
          "Saved workspace revision is invalid. Open the working desk for recovery; nothing was changed.",
        );
      const current = stored ? readDeskState(stored.data) : emptyDesk;
      const duplicate = current.leads.find(
        (item) => sourceIdentity(item.sourceUrl) === sourceIdentity(lead.url),
      );
      if (duplicate) {
        setResult({
          id: duplicate.id,
          archived: duplicate.archived,
          duplicate: true,
        });
        return;
      }
      const id = crypto.randomUUID();
      const data = applyDeskCommand(
        current,
        {
          type: "add",
          input: {
            name: lead.name.slice(0, 200),
            business: lead.business.slice(0, 200),
            sourceUrl: lead.url,
            contactRoute: "",
            publishedAt: lead.publishedAt ?? undefined,
            request: `${lead.request.slice(0, 4000)}\n\nPublished budget: ${lead.publishedBudget}\n\nResearch note: ${lead.verification}\n\n${lead.discovered ? "Discovered from a public feed. Not verified at import." : "Carried from the earlier conversation. Not rechecked at import."}`,
            budgetMinor: lead.projectBudgetMinor ?? null,
            verified: false,
            deadline: "",
            nextDate: "",
            nextAction: "",
          },
        },
        { id, now: new Date().toISOString() },
      );
      await deskStorage.write(stored?.revision ?? 0, data);
      setResult({ id, archived: false, duplicate: false });
    } catch (caught) {
      setError(
        caught instanceof Error && caught.name !== "ZodError"
          ? caught.message
          : "This request could not be imported. No records were changed.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className={s.importBox} aria-label="Import researched lead">
      {result ? (
        <>
          <p role="status">
            <Check size={15} />
            {result.duplicate
              ? "Already in your leads. No duplicate added."
              : "Added to your working leads."}
          </p>
          <Link
            className={s.button}
            href={`/dashboard-preview?lead=${encodeURIComponent(result.id)}${result.archived ? "&archived=1" : ""}`}
          >
            Open saved lead
            <ArrowRight size={15} />
          </Link>
        </>
      ) : (
        <>
          <button className={s.button} onClick={add} disabled={busy}>
            <Plus size={16} />
            {busy ? "Adding…" : "Add to my leads"}
          </button>
          <small>
            Saves the request and research notes. Starts unverified; sample
            stages and messages are not copied.
          </small>
        </>
      )}
      {error && (
        <p className={s.error} role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
