import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { database } from "@/lib/supabase";
import { loadWorkspace } from "@/features/operations/queries";
export async function GET(request: NextRequest) {
  const org = z.uuid().safeParse(request.nextUrl.searchParams.get("org"));
  if (!org.success)
    return NextResponse.json(
      { error: "Invalid organization" },
      { status: 400 },
    );
  const client = await database();
  const {
    data: { user },
  } = await client.auth.getUser();
  if (!user)
    return NextResponse.json(
      { error: "Authentication required" },
      { status: 401 },
    );
  const { data, error } = await client
    .from("organizations")
    .select("id")
    .eq("id", org.data)
    .single();
  if (error || !data)
    return NextResponse.json({ error: "Access denied" }, { status: 403 });
  const records = await loadWorkspace(org.data);
  return new NextResponse(
    JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        scope:
          "Current operator view; bounded record limits apply. Request a database export for a complete archive.",
        ...records,
      },
      null,
      2,
    ),
    {
      headers: {
        "Content-Type": "application/json",
        "Content-Disposition":
          'attachment; filename="outreachai-operator-view.json"',
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    },
  );
}
