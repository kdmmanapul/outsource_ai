import { z } from "zod";
function isPublicKey(value: string) {
  if (value.startsWith("sb_secret_")) return false;
  const parts = value.split(".");
  if (parts.length !== 3) return value.startsWith("sb_publishable_");
  try {
    return (
      JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8")).role ===
      "anon"
    );
  } catch {
    return false;
  }
}
const schema = z.object({
  APP_ENV: z.enum(["development", "test", "production"]),
  SUPABASE_URL: z
    .url()
    .refine((v) => new URL(v).protocol === "https:", "Supabase requires HTTPS"),
  SUPABASE_PUBLISHABLE_KEY: z
    .string()
    .trim()
    .min(20)
    .refine(
      isPublicKey,
      "Use a publishable or legacy anon key, never a secret/service-role key",
    ),
});
export function readEnvironment(input: Record<string, string | undefined>) {
  const parsed = schema.parse(input);
  if (input.NODE_ENV !== "production" && parsed.APP_ENV === "production")
    throw new Error(
      "Development processes cannot use production configuration",
    );
  return parsed;
}
