"use client";
import { useActionState, type ReactNode } from "react";
import { command } from "./actions";
import { Button } from "@/components/ui/button";
export function CommandForm({
  org,
  operation,
  children,
  label = "Save",
  className = "stack",
}: {
  org: string;
  operation: string;
  children?: ReactNode;
  label?: string;
  className?: string;
}) {
  const [state, action, pending] = useActionState(command, {
    ok: false,
    message: "",
  });
  return (
    <form action={action} className={className}>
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
