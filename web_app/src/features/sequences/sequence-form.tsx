"use client";
import { useActionState, type ReactNode } from "react";
import { sequenceAction } from "./actions";
import { Button } from "@/components/ui/button";
export function SequenceForm({
  org,
  operation,
  label,
  children,
}: {
  org: string;
  operation: "create" | "pause" | "resume" | "cancel" | "retry_job";
  label: string;
  children: ReactNode;
}) {
  const [state, action, pending] = useActionState(sequenceAction, {
    ok: false,
    message: "",
  });
  return (
    <form action={action} className="stack">
      <input type="hidden" name="org" value={org} />
      <input type="hidden" name="operation" value={operation} />
      {children}
      <Button disabled={pending}>{pending ? "Saving…" : label}</Button>
      {state.message && (
        <p role="status" className={state.ok ? "success" : "error"}>
          {state.message}
        </p>
      )}
    </form>
  );
}
