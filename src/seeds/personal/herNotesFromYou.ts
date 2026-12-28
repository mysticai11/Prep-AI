// Edit these 15 notes in your own words before building her APK.
// Keep them short, warm, and natural — one note is picked deterministically per day.
// Pure TypeScript (zero RN / Expo imports).

export const HER_PERSONAL_NOTES: readonly string[] = [
  'Even one quiet hour counts today. Take your time with it.',
  'Don’t rush the pages that feel heavy — slow reading sticks better.',
  'Proud of how steadily you keep showing up, even on tiring days.',
  'Take a proper break for water and a stretch before the next unit.',
  'You don’t need a perfect day. A calm, finished page is more than enough.',
  'When your mind feels full, close the notebook for ten minutes and breathe.',
  'Every small topic you tick off makes exam week lighter.',
  'Rest is part of studying too. Sleep well tonight.',
  'If a chapter feels confusing today, come back to it fresh tomorrow.',
  'You handle a lot more gracefully than you give yourself credit for.',
  'Go easy on yourself after long college days. Whatever you finish is good.',
  'One step at a time — no need to carry the whole semester in one afternoon.',
  'Always cheering for you quietly from over here.',
  'Hope today gives you a little peace along with your study time.',
  'Close the books when you’re done and enjoy the rest of your evening.',
];

/**
 * Deterministic daily note picker using StudyDate (YYYY-MM-DD).
 */
export function getDailyNoteIndex(dateIso: string, total = HER_PERSONAL_NOTES.length): number {
  if (total <= 0) return 0;
  let hash = 0;
  for (let i = 0; i < dateIso.length; i++) {
    hash = (hash * 31 + dateIso.charCodeAt(i)) >>> 0;
  }
  return hash % total;
}
