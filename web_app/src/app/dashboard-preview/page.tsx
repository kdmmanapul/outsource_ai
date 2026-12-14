import { notFound } from "next/navigation";
import { cookies } from "next/headers";
import { AcquisitionPreview } from "@/features/dashboard/acquisition-preview";
import { ClientDesk } from "@/features/dashboard/client-desk";

export const dynamic = "force-dynamic";

export default async function DashboardPreviewPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  if (process.env.NODE_ENV !== "development") notFound();
  const preference = (await cookies()).get("outreach-preview-theme")?.value;
  return (
    <AcquisitionPreview
      initialTheme={preference === "light" ? "light" : "dark"}
      pageName="Client workspace"
      workspaceTab={(await searchParams).tab ?? "leads"}
    >
      <ClientDesk />
    </AcquisitionPreview>
  );
}
