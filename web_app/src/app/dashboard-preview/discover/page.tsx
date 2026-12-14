import { notFound } from "next/navigation";
import { cookies } from "next/headers";
import { AcquisitionPreview } from "@/features/dashboard/acquisition-preview";
import { Discovery } from "@/features/discovery/discovery";
export const dynamic = "force-dynamic";
export default async function DiscoverPage() {
  if (process.env.NODE_ENV !== "development") notFound();
  const preference = (await cookies()).get("outreach-preview-theme")?.value;
  return (
    <AcquisitionPreview
      initialTheme={preference === "light" ? "light" : "dark"}
      pageName="Discover"
    >
      <Discovery />
    </AcquisitionPreview>
  );
}
