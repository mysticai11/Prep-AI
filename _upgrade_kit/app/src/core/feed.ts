// Pure: no React Native / Expo imports, matching src/core rules.
import { z } from 'zod';

export const FeedItem = z.object({
  id: z.string().min(1),
  topic: z.string(),
  headline: z.string(),
  summary: z.string(),
  question: z.string(),
  options: z.array(z.string()).length(4),
  answerIndex: z.number().int().min(0).max(3),
  explanation: z.string(),
  sourceUrl: z.string().regex(/^https?:\/\//),
});
export const Pack = z.object({ schema: z.literal(1), date: z.string(), items: z.array(FeedItem) });
export const Manifest = z.object({
  schema: z.literal(1),
  generatedAt: z.string(),
  lastContentDate: z.string().nullable(),
  packs: z.array(z.object({ id: z.string(), path: z.string().regex(/^packs\/[\w-]+\.json$/), hash: z.string() })),
  retracted: z.array(z.string()),
  exams: z.array(z.looseObject({ id: z.string() })),
});
export type Manifest = z.infer<typeof Manifest>;

export const packsToFetch = (m: Manifest, have: Map<string, string>) =>
  m.packs.filter((p) => have.get(p.id) !== p.hash);

export const isFeedStale = (lastContentDate: string | null, now: Date, days = 3) =>
  !lastContentDate || now.getTime() - Date.parse(`${lastContentDate}T00:00:00+05:30`) > days * 86_400_000;
