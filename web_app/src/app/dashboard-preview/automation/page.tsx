import { notFound } from "next/navigation";
import { cookies } from "next/headers";
import { AcquisitionPreview } from "@/features/dashboard/acquisition-preview";
import { AutomationPreview } from "@/features/dashboard/automation-preview";
import { readPreviewPlan } from "@/features/dashboard/preview-plan";

export const dynamic = "force-dynamic";

export default async function AutomationPage() {
  if (process.env.NODE_ENV !== "development") notFound();
  const cookieStore = await cookies();
  const preference = cookieStore.get("outreach-preview-theme")?.value;
  const plan = readPreviewPlan(cookieStore.get("outreach-preview-plan")?.value);
  return (
    <AcquisitionPreview
      pageName="Automation"
      initialTheme={preference === "light" ? "light" : "dark"}
    >
      <AutomationPreview initialPlan={plan} />
    </AcquisitionPreview>
  );
}
