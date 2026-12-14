import { z } from "zod";
export const weights = {
  developer: 30,
  challenge: 25,
  launch: 20,
  funding: 20,
  hiring: 15,
  decision_maker: 10,
  website: 15,
  no_need: -30,
};
export type Signal = keyof typeof weights;
export const evidenceSchema = z.object({
  signal: z.enum([
    "developer",
    "challenge",
    "launch",
    "funding",
    "hiring",
    "decision_maker",
    "website",
    "no_need",
  ]),
  observation: z.string().trim().min(10).max(2000),
  sourceUrl: z
    .url()
    .refine((v) => ["https:", "http:"].includes(new URL(v).protocol)),
  quote: z.string().trim().min(10).max(4000),
  confidence: z.number().min(0).max(1),
  retrievedAt: z.iso.datetime(),
  verified: z.boolean(),
});
export type Evidence = z.infer<typeof evidenceSchema> & { id: string };
export function qualify(
  evidence: Evidence[],
  custom: Partial<Record<Signal, number>> = {},
) {
  const selected = new Map<Signal, Evidence>();
  for (const item of evidence) {
    if (!item.verified || item.confidence < 0.7) continue;
    const previous = selected.get(item.signal);
    if (!previous || previous.confidence < item.confidence)
      selected.set(item.signal, item);
  }
  const factors = [...selected.values()].map((item) => ({
    signal: item.signal,
    evidenceId: item.id,
    points: custom[item.signal] ?? weights[item.signal],
  }));
  const score = Math.min(
    100,
    Math.max(
      0,
      factors.reduce((sum, f) => sum + f.points, 0),
    ),
  );
  return {
    score,
    classification:
      score >= 80
        ? "High priority"
        : score >= 60
          ? "Qualified"
          : score >= 40
            ? "Requires review"
            : "Low priority",
    factors,
  };
}
