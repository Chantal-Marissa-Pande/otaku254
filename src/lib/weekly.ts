/*
 * The weekly community thread. A new thread opens every Monday (Nairobi time)
 * with the next topic in this list, so nobody has to post it by hand.
 * Reorder or add topics here; replies are kept per week in
 * weeklyThreads/{weekId}/replies.
 */
export const WEEKLY_TOPICS = [
  { emoji: "📺", title: "What are you watching this week?", prompt: "Currently watching, just finished, or dropped? Tell us, and drop a reaction video if you filmed one." },
  { emoji: "🛍️", title: "Show off your haul", prompt: "Manga, figures, posters, albums, lightsticks: show us what you picked up. A quick video tour counts!" },
  { emoji: "📸", title: "Cosplay check", prompt: "Finished cosplay or work in progress, share it. Budget builds very welcome." },
  { emoji: "💃", title: "Dance cover week", prompt: "Learning a K-pop or anime opening choreo? Upload your cover, practice clips count too." },
  { emoji: "🔥", title: "Hot take week", prompt: "Your most controversial anime, manga or K-pop opinion. Be spicy, be kind." },
  { emoji: "📖", title: "Manga and manhwa you can't put down", prompt: "What are you reading right now, and who should read it next?" },
  { emoji: "🎵", title: "Song on repeat", prompt: "The opening, ending or K-pop track you can't stop playing this week, and why." },
  { emoji: "🏠", title: "Setup and shelf tour", prompt: "Show your watch corner, shelf or collection. Video tours are perfect for this one." },
] as const;

/** Monday 00:00 Nairobi (UTC+3) of the week containing `date`, as YYYY-MM-DD. */
function mondayOf(date: Date) {
  const nairobi = new Date(date.getTime() + 3 * 3600 * 1000);
  const day = (nairobi.getUTCDay() + 6) % 7; // Monday = 0
  nairobi.setUTCDate(nairobi.getUTCDate() - day);
  return nairobi.toISOString().slice(0, 10);
}

export interface WeeklyThread { id: string; startsOn: string; emoji: string; title: string; prompt: string; }

export function weeklyThread(weeksAgo = 0, now = new Date()): WeeklyThread {
  const startsOn = mondayOf(new Date(now.getTime() - weeksAgo * 7 * 86400 * 1000));
  // Weeks since the first thread (Monday 14 December 2026), which opened with topic 1.
  const weekNumber = Math.round((Date.parse(`${startsOn}T00:00:00Z`) - Date.parse("2026-12-14T00:00:00Z")) / (7 * 86400 * 1000));
  const topic = WEEKLY_TOPICS[((weekNumber % WEEKLY_TOPICS.length) + WEEKLY_TOPICS.length) % WEEKLY_TOPICS.length];
  return { id: startsOn, startsOn, ...topic };
}
