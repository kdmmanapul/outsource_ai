import { parse } from "csv-parse/browser/esm/sync";
import { z } from "zod";

export function normalizeDomain(value: string): string {
  const url = new URL(value.includes("://") ? value : `https://${value}`);
  if (
    !["http:", "https:"].includes(url.protocol) ||
    url.username ||
    url.password ||
    !url.hostname.includes(".") ||
    url.hostname.endsWith(".local") ||
    url.hostname === "localhost" ||
    /^[\d.]+$/.test(url.hostname) ||
    url.hostname.includes(":")
  )
    throw new Error("Use a public company domain");
  return url.hostname
    .toLowerCase()
    .replace(/^www\./, "")
    .replace(/\.$/, "");
}
export const prospectSchema = z.object({
  email: z.email().transform((v) => v.trim().toLowerCase()),
  name: z.string().trim().min(1).max(200),
  company: z.string().trim().min(1).max(200),
  domain: z.string().trim().transform(normalizeDomain),
  role: z.string().trim().max(200).default(""),
  country: z.string().trim().max(100).default(""),
});
export type Prospect = z.infer<typeof prospectSchema>;
export function previewCsv(csv: string) {
  if (new TextEncoder().encode(csv).length > 1_000_000)
    throw new Error("CSV exceeds 1 MB");
  const records: unknown[] = parse(csv, {
    columns: (headers: string[]) => {
      const names = headers.map((h) => h.trim().toLowerCase());
      if (new Set(names).size !== names.length)
        throw new Error("Duplicate CSV headers");
      return names;
    },
    bom: true,
    skip_empty_lines: true,
    trim: true,
    max_record_size: 10_000,
  });
  if (records.length > 500 || !records.length)
    throw new Error("Import between 1 and 500 rows");
  const rows: Prospect[] = [];
  const errors: string[] = [];
  const seen = new Set<string>();
  let duplicates = 0;
  records.forEach((record, i) => {
    try {
      const row = prospectSchema.parse(record);
      if (seen.has(row.email)) {
        duplicates++;
        return;
      }
      seen.add(row.email);
      rows.push(row);
    } catch {
      errors.push(
        `Row ${i + 2}: provide valid email, name, company and public domain.`,
      );
    }
  });
  return { rows, errors, duplicates };
}
