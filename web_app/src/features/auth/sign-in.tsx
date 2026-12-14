"use client";
import { useActionState } from "react";
import { signIn } from "./actions";
export function SignIn() {
  const [state, action, pending] = useActionState(signIn, { error: "" });
  return (
    <form action={action} className="stack">
      <label>
        Email
        <input name="email" type="email" autoComplete="username" required />
      </label>
      <label>
        Password
        <input
          name="password"
          type="password"
          autoComplete="current-password"
          required
        />
      </label>
      <button disabled={pending}>{pending ? "Signing in…" : "Sign in"}</button>
      <p role="alert">{state.error}</p>
      <small>
        Private workspace. Ask an administrator to provision your account.
      </small>
    </form>
  );
}
