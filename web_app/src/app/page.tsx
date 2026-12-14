import { database } from "@/lib/supabase";
import { SignIn } from "@/features/auth/sign-in";
import { loadWorkspace } from "@/features/operations/queries";
import { Workspace } from "@/features/operations/workspace";
import Link from "next/link";
import { signOut } from "@/features/auth/actions";
export const dynamic = "force-dynamic";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ org?: string }>;
}) {
  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_PUBLISHABLE_KEY)
    return (
      <main className="welcome">
        <div className="wordmark">
          ◈ OutreachAI <span>Kodastra</span>
        </div>
        <h1>Connect your private workspace</h1>
        <p>
          The application is installed. A managed development database is
          required before prospect data can be saved.
        </p>
        <ol>
          <li>
            Create a Supabase development project and disable public sign-ups.
          </li>
          <li>
            Fill <code>web_app/.env.local</code> using{" "}
            <code>web_app/.env.example</code>. Keep database administration
            credentials in the separate root <code>.env</code>.
          </li>
          <li>
            Apply the migration and provision an operator using the setup
            runbook.
          </li>
          <li>Restart the application and sign in.</li>
        </ol>
        <p className="notice">
          Outbound email is disabled. No provider is configured.
        </p>
        {process.env.NODE_ENV === "development" && (
          <p>
            <Link href="/workroom-preview">Preview the empty workroom →</Link>
          </p>
        )}
      </main>
    );
  const client = await database();
  const {
    data: { user },
  } = await client.auth.getUser();
  if (!user)
    return (
      <main className="welcome">
        <div className="wordmark">
          ◈ OutreachAI <span>Kodastra</span>
        </div>
        <h1>Acquisition operations</h1>
        <p>Sign in to your private organization workspace.</p>
        <SignIn />
      </main>
    );
  const { data: organizations, error } = await client
    .from("organizations")
    .select("*")
    .order("name");
  if (error)
    throw new Error("Unable to load organizations. Check database setup.");
  const requested = (await searchParams).org;
  const org =
    organizations?.find((o) => o.id === requested) ?? organizations?.[0];
  if (!org)
    return (
      <main className="welcome">
        <h1>Organization access required</h1>
        <p>
          Your account is signed in but has no organization membership. Ask the
          administrator to complete the setup runbook.
        </p>
        <form action={signOut}>
          <button className="secondary">Sign out</button>
        </form>
      </main>
    );
  return (
    <Workspace
      key={org.id}
      org={org}
      organizations={organizations ?? []}
      data={await loadWorkspace(org.id)}
    />
  );
}
