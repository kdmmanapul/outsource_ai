import { notFound } from "next/navigation";
import { cookies } from "next/headers";
import { readEnvironment } from "@outreach/config";
import { AcquisitionPreview } from "@/features/dashboard/acquisition-preview";
import { SetupGuide } from "@/features/dashboard/setup-guide";
export const dynamic = "force-dynamic";
export default async function GuidePage() {
  if (process.env.NODE_ENV !== "development") notFound();
  const preference = (await cookies()).get("outreach-preview-theme")?.value;
  let workspaceConfigured = false;
  try {
    readEnvironment(process.env);
    workspaceConfigured = true;
  } catch {
    /* Pass a boolean only, never credentials or validation errors. */
  }
  return (
    <AcquisitionPreview
      pageName="Accounts & settings"
      initialTheme={preference === "light" ? "light" : "dark"}
    >
      <SetupGuide workspaceConfigured={workspaceConfigured} />
    </AcquisitionPreview>
  );
}
