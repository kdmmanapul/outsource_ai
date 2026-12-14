import { notFound } from "next/navigation";
import { cookies } from "next/headers";
import { readEnvironment } from "@outreach/config";
import { AcquisitionPreview } from "@/features/dashboard/acquisition-preview";
import { AccountsPreview } from "@/features/dashboard/accounts-preview";

export const dynamic = "force-dynamic";

export default async function AccountsPage() {
  if (process.env.NODE_ENV !== "development") notFound();
  const preference = (await cookies()).get("outreach-preview-theme")?.value;
  let workspaceConfigured = false;
  try {
    readEnvironment(process.env);
    workspaceConfigured = true;
  } catch {
    /* Return status only; never serialize configuration or validation errors. */
  }
  return (
    <AcquisitionPreview
      pageName="Accounts & settings"
      initialTheme={preference === "light" ? "light" : "dark"}
    >
      <AccountsPreview workspaceConfigured={workspaceConfigured} />
    </AcquisitionPreview>
  );
}
